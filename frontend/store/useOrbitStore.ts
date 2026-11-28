import { create } from 'zustand';
import { apiService } from '@/services/apiService';

const ACTIVE_CHAT_KEY = 'lifesphere_active_chat_id';

export interface OrbitSimulationCard {
  scenarioTitle: string;
  baselineKwh: number;
  baselineCostInr: number;
  modifiedKwh: number;
  modifiedCostInr: number;
  recommendedKwh: number;
  recommendedCostInr: number;
  monthlySavingsInr: number;
  deltaCostInr: number;
  tariffName: string;
  dataOrigin: string;
  evidence: string[];
}

export interface OrbitSourceItem {
  document_id: string;
  document_title: string;
  content: string;
  chunk_index?: number;
  navigation_target?: string;
}

export interface OrbitMessage {
  id: string;
  sender: 'user' | 'orbit';
  text: string;
  timestamp: string;
  groundingStatus?: string;
  isAiGenerated?: boolean;
  sentimentSignal?: {
    sentiment: string;
    confidence: number;
  };
  sources?: OrbitSourceItem[];
  simulationCard?: OrbitSimulationCard;
  actionCard?: {
    type: 'navigation' | 'highlight' | 'analytics' | 'reminder';
    title: string;
    description: string;
    payload?: Record<string, unknown>;
  };
}

export interface ConversationSummary {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
  message_count: number;
}

const WELCOME_MESSAGE: OrbitMessage = {
  id: 'welcome',
  sender: 'orbit',
  text: 'LifeSphere Orbit AI Assistant online. Ask me about your uploaded documents, memories, knowledge graph relationships, or Household Digital Twin simulations.',
  timestamp: 'Ready',
  isAiGenerated: false,
};

function saveActiveChatId(id: string | null) {
  if (typeof window === 'undefined') return;
  try {
    if (id) window.localStorage.setItem(ACTIVE_CHAT_KEY, id);
    else window.localStorage.removeItem(ACTIVE_CHAT_KEY);
  } catch {
    // Ignore storage quota errors
  }
}

function getSavedActiveChatId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(ACTIVE_CHAT_KEY);
  } catch {
    return null;
  }
}

interface OrbitStore {
  isOpen: boolean;
  isThinking: boolean;
  conversationId: string | null;
  conversations: ConversationSummary[];
  messages: OrbitMessage[];
  setIsOpen: (open: boolean) => void;
  loadHistory: () => Promise<void>;
  selectConversation: (conversationId: string) => Promise<void>;
  startNewConversation: () => void;
  sendMessage: (text: string, setActiveTab: (tab: string) => void) => Promise<void>;
  clearMessages: () => void;
}

export const useOrbitStore = create<OrbitStore>((set, get) => ({
  isOpen: false,
  isThinking: false,
  conversationId: null,
  conversations: [],
  messages: [WELCOME_MESSAGE],
  setIsOpen: (isOpen) => set({ isOpen }),

  loadHistory: async () => {
    try {
      const convs: ConversationSummary[] = await apiService.listChatConversations();
      set({ conversations: Array.isArray(convs) ? convs : [] });

      const savedId = getSavedActiveChatId();
      const targetId =
        (savedId && convs.some((c) => c.id === savedId) ? savedId : null) ||
        (convs.length > 0 ? convs[0].id : null);

      if (targetId) {
        await get().selectConversation(targetId);
      }
    } catch {
      // Unauthenticated or empty history
    }
  },

  selectConversation: async (conversationId: string) => {
    try {
      const detail = await apiService.getChatConversation(conversationId);
      saveActiveChatId(conversationId);
      const mapped: OrbitMessage[] = (detail.messages || []).map((m: any) => ({
        id: m.id,
        sender: m.role === 'user' ? 'user' : 'orbit',
        text: m.content,
        timestamp: m.created_at ? new Date(m.created_at).toLocaleTimeString('en-US', { hour12: false }) : '',
        groundingStatus: m.grounding_status,
        isAiGenerated: m.is_ai_generated,
        sentimentSignal: m.sentiment_signal,
        sources: m.sources || [],
      }));
      set({
        conversationId,
        messages: mapped.length > 0 ? mapped : [WELCOME_MESSAGE],
      });
    } catch {
      // Ignore missing conversation
    }
  },

  startNewConversation: () => {
    saveActiveChatId(null);
    set({
      conversationId: null,
      messages: [WELCOME_MESSAGE],
    });
  },

  sendMessage: async (text) => {
    const trimmed = text.trim();
    if (!trimmed || get().isThinking) return;

    const userMsg: OrbitMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: trimmed,
      timestamp: new Date().toLocaleTimeString('en-US', { hour12: false }),
      isAiGenerated: false,
    };

    set((state) => ({
      messages: state.messages[0]?.id === 'welcome' && state.messages.length === 1
        ? [userMsg]
        : [...state.messages, userMsg],
      isThinking: true,
    }));

    const command = trimmed.toLowerCase();
    const isExplicitTwinSim =
      (command.includes('simulate') || command.includes('what happens if') || command.includes('extra hour')) &&
      (command.includes('ac') || command.includes('kwh') || command.includes('tariff') || command.includes('twin'));

    let orbitText = '';
    let actionCard: OrbitMessage['actionCard'] = undefined;
    let sentimentSignal: OrbitMessage['sentimentSignal'] = undefined;
    let sources: OrbitSourceItem[] = [];
    let simulationCard: OrbitSimulationCard | undefined = undefined;
    let groundingStatus: string | undefined = undefined;
    let isAiGenerated = true;

    try {
      if (isExplicitTwinSim) {
        let acDelta = 0;
        if (command.includes('two') || command.includes('2 ') || command.includes('+2')) acDelta = 2.0;
        else if (command.includes('three') || command.includes('3 ')) acDelta = 3.0;
        else if (command.includes('reduce') || command.includes('less')) acDelta = -1.5;

        const simRes = await apiService.simulateLifeGridWhatIf({
          preset_key: 'user_household',
          ac_daily_hours_delta: acDelta,
        });
        const explainRes = await apiService.explainLifeGridSimulation(trimmed, simRes);
        orbitText = explainRes.explanation || 'Simulation completed.';
        groundingStatus = 'GROUNDED_IN_TWIN';
        simulationCard = {
          scenarioTitle: acDelta !== 0 ? `What-If Simulation: ${acDelta > 0 ? '+' : ''}${acDelta}h/day AC` : 'Household Digital Twin Evaluation',
          baselineKwh: simRes.baseline.total_monthly_kwh,
          baselineCostInr: simRes.baseline.total_monthly_cost_inr,
          modifiedKwh: simRes.modified.total_monthly_kwh,
          modifiedCostInr: simRes.modified.total_monthly_cost_inr,
          recommendedKwh: simRes.recommended.total_monthly_kwh,
          recommendedCostInr: simRes.recommended.total_monthly_cost_inr,
          monthlySavingsInr: simRes.monthly_savings_vs_modified_inr,
          deltaCostInr: simRes.delta_cost_inr,
          tariffName: simRes.tariff.name,
          dataOrigin: simRes.modified.data_origin,
          evidence: explainRes.evidence_used || [],
        };
        actionCard = {
          type: 'navigation',
          title: 'Open Interactive Digital Twin',
          description: 'Adjust sliders and inspect 2D/3D rooms.',
          payload: { tab: 'twin' },
        };
      } else {
        const res = await apiService.queryChat(trimmed, get().conversationId);
        if (res.conversation_id) {
          saveActiveChatId(res.conversation_id);
          set({ conversationId: res.conversation_id });
        }
        orbitText = res.answer;
        sentimentSignal = res.sentiment_signal || undefined;
        sources = Array.isArray(res.sources) ? res.sources : [];
        groundingStatus = res.grounding_status;
        isAiGenerated = Boolean(res.is_ai_generated);

        // Refresh conversation list in background
        apiService.listChatConversations()
          .then((convs) => {
            if (Array.isArray(convs)) set({ conversations: convs });
          })
          .catch(() => {});
      }
    } catch (err: any) {
      isAiGenerated = false;
      const msg = String(err?.message || '');
      if (msg.includes('401')) {
        orbitText = 'Please sign in to query your personal LifeSphere vault and persist conversations.';
      } else if (msg.includes('429')) {
        orbitText = 'Orbit AI rate limit reached. Please wait a minute before sending another message.';
      } else if (msg.includes(': ')) {
        orbitText = `Orbit AI error: ${msg.split(': ').slice(1).join(': ')}`;
      } else {
        orbitText = 'Orbit AI is temporarily unavailable. Please try again shortly.';
      }
    }

    const orbitMsg: OrbitMessage = {
      id: `o-${Date.now()}`,
      sender: 'orbit',
      text: orbitText,
      timestamp: new Date().toLocaleTimeString('en-US', { hour12: false }),
      groundingStatus,
      isAiGenerated,
      sentimentSignal,
      sources,
      simulationCard,
      actionCard,
    };

    set((state) => ({
      messages: [...state.messages, orbitMsg],
      isThinking: false,
    }));
  },

  clearMessages: () => {
    saveActiveChatId(null);
    set({ conversationId: null, messages: [WELCOME_MESSAGE] });
  },
}));
