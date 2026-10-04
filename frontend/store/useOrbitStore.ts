import { create } from 'zustand';
import { apiService } from '@/services/apiService';
import { useGraphStore } from './useGraphStore';
import { useLifeDataStore } from './useLifeDataStore';

export interface OrbitMessage {
  id: string;
  sender: 'user' | 'orbit';
  text: string;
  timestamp: string;
  sentimentSignal?: {
    sentiment: string;
    confidence: number;
  };
  sources?: Array<{
    document_title: string;
    content: string;
  }>;
  actionCard?: {
    type: 'navigation' | 'highlight' | 'analytics' | 'reminder';
    title: string;
    description: string;
    payload?: Record<string, unknown>;
  };
}

interface OrbitStore {
  isOpen: boolean;
  messages: OrbitMessage[];
  setIsOpen: (open: boolean) => void;
  sendMessage: (text: string, setActiveTab: (tab: string) => void) => Promise<void>;
  clearMessages: () => void;
}

export const useOrbitStore = create<OrbitStore>((set, get) => ({
  isOpen: false,
  messages: [
    {
      id: 'welcome',
      sender: 'orbit',
      text: 'Connected to your LifeSphere network. I can answer questions about your connected memories, documents, photos, expenses, and upcoming obligations.',
      timestamp: new Date().toLocaleTimeString('en-US', { hour12: false }),
    }
  ],
  setIsOpen: (isOpen) => set({ isOpen }),
  sendMessage: async (text, setActiveTab) => {
    const userMsg: OrbitMessage = {
      id: Math.random().toString(),
      sender: 'user',
      text,
      timestamp: new Date().toLocaleTimeString('en-US', { hour12: false }),
    };

    set((state) => ({ messages: [...state.messages, userMsg] }));

    const command = text.toLowerCase();
    const lifeData = useLifeDataStore.getState();
    const graphStore = useGraphStore.getState();

    let orbitText = '';
    let actionCard: OrbitMessage['actionCard'] = undefined;
    let sentimentSignal: OrbitMessage['sentimentSignal'] = undefined;
    let sources: OrbitMessage['sources'] = undefined;

    try {
      // Execute backend chat/RAG pipeline with SentimentService integration
      const res = await apiService.queryChat(text);
      orbitText = res.answer;
      if (res.sentiment_signal) {
        sentimentSignal = res.sentiment_signal;
      }
      if (res.sources && res.sources.length > 0) {
        sources = res.sources;
      }

      // Determine navigation action card based on response content or user query context
      if (command.includes('feel') || command.includes('mood') || command.includes('stress') || command.includes('wellbeing') || command.includes('sentiment')) {
        actionCard = {
          type: 'analytics',
          title: 'Emotional Wellbeing Dashboard',
          description: 'View your aggregated mood trends and AI sentiment signals.',
          payload: { tab: 'analytics' },
        };
      } else if (command.includes('map') || command.includes('graph') || command.includes('network')) {
        setActiveTab('graph');
        graphStore.setViewMode('relations');
        actionCard = {
          type: 'navigation',
          title: 'Memory Constellation Map',
          description: 'Interactive node graph of your life network.',
          payload: { tab: 'graph' },
        };
      } else if (command.includes('document') || command.includes('vault') || command.includes('passport')) {
        actionCard = {
          type: 'navigation',
          title: 'Document Archive',
          description: 'View extracted OCR metadata, warranties and passports.',
          payload: { tab: 'documents' },
        };
      } else if (command.includes('goa') || command.includes('trip') || command.includes('spend')) {
        actionCard = {
          type: 'navigation',
          title: 'Timeline Story',
          description: 'View connected memories, timeline, and receipts.',
          payload: { tab: 'timeline' },
        };
      }
    } catch (err) {
      console.error('[Orbit AI Error] Failed to connect to Gemini backend chat endpoint:', err);
      orbitText = 'Orbit AI service is currently unavailable. Please verify your backend server connection and credentials.';
    }

    const orbitMsg: OrbitMessage = {
      id: Math.random().toString(),
      sender: 'orbit',
      text: orbitText,
      timestamp: new Date().toLocaleTimeString('en-US', { hour12: false }),
      sentimentSignal,
      sources,
      actionCard,
    };

    set((state) => ({ messages: [...state.messages, orbitMsg] }));
  },
  clearMessages: () => set({ messages: [] }),
}));
