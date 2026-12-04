import { DocumentData } from '@/store/useDocumentStore';
import { PhotoData } from '@/store/usePhotoStore';
import { MemoryCapsuleData } from '@/store/useTimelineStore';

const rawApiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
const API_BASE_URL = rawApiUrl.replace(/\/+$/, '');

const getAuthOnlyHeaders = (): Record<string, string> => {
  const headers: Record<string, string> = {};
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('token');
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }
  return headers;
};

const getAuthHeaders = (): Record<string, string> => {
  return { 'Content-Type': 'application/json', ...getAuthOnlyHeaders() };
};

// Clean abstract service layer separating UI presentation from backend API requests
export const apiService = {
  async login(email: string, password: string) {
    const url = `${API_BASE_URL}/auth/login`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || 'API_FETCH_ERROR_LOGIN');
    }
    return res.json();
  },

  async register(fullName: string, email: string, password: string) {
    const url = `${API_BASE_URL}/auth/register`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ full_name: fullName, email, password }),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || 'API_FETCH_ERROR_REGISTER');
    }
    return res.json();
  },

  async getMe() {
    const url = `${API_BASE_URL}/auth/me`;
    const res = await fetch(url, { method: 'GET', headers: getAuthHeaders() });
    if (!res.ok) throw new Error('API_FETCH_ERROR_GET_ME');
    return res.json();
  },

  async fetchDocuments(_userId?: string): Promise<any[]> {
    const url = `${API_BASE_URL}/documents`;
    const res = await fetch(url, { method: 'GET', headers: getAuthHeaders() });
    if (!res.ok) throw new Error('API_FETCH_ERROR_DOCUMENTS');
    return res.json();
  },

  async deleteDocument(documentId: string) {
    const res = await fetch(`${API_BASE_URL}/documents/${documentId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`API_DELETE_DOC_ERROR_${res.status}`);
    return res.json();
  },

  async downloadDocument(documentId: string, fallbackFilename?: string): Promise<string> {
    const res = await fetch(`${API_BASE_URL}/documents/${documentId}/download`, {
      method: 'GET',
      headers: getAuthOnlyHeaders(),
    });
    if (!res.ok) {
      let detail = `Download failed (${res.status}).`;
      try {
        const errBody = await res.json();
        if (errBody?.detail) detail = errBody.detail;
      } catch {
        // Ignore non-JSON error body
      }
      throw new Error(detail);
    }

    const blob = await res.blob();
    if (!blob || blob.size === 0) {
      throw new Error('Downloaded file is empty or corrupted.');
    }

    const disposition = res.headers.get('content-disposition') || '';
    let filename = fallbackFilename || 'document';
    const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i);
    const asciiMatch = disposition.match(/filename="?([^";]+)"?/i);
    if (utf8Match?.[1]) {
      try {
        filename = decodeURIComponent(utf8Match[1].trim());
      } catch {
        filename = utf8Match[1].trim();
      }
    } else if (asciiMatch?.[1]) {
      filename = asciiMatch[1].trim();
    }

    const objectUrl = URL.createObjectURL(blob);
    try {
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    }

    return filename;
  },

  async fetchPhotos(_userId?: string): Promise<any[]> {
    const url = `${API_BASE_URL}/photos`;
    const res = await fetch(url, { method: 'GET', headers: getAuthHeaders() });
    if (!res.ok) throw new Error('API_FETCH_ERROR_PHOTOS');
    return res.json();
  },

  async deletePhoto(photoId: string) {
    const res = await fetch(`${API_BASE_URL}/photos/${photoId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`API_DELETE_PHOTO_ERROR_${res.status}`);
    return res.json();
  },

  async fetchTimeline(_userId?: string): Promise<any> {
    const url = `${API_BASE_URL}/timeline`;
    const res = await fetch(url, { method: 'GET', headers: getAuthHeaders() });
    if (!res.ok) throw new Error('API_FETCH_ERROR_TIMELINE');
    return res.json();
  },

  async fetchDashboardSummary(_userId?: string) {
    const url = `${API_BASE_URL}/dashboard`;
    const res = await fetch(url, { method: 'GET', headers: getAuthHeaders() });
    if (!res.ok) throw new Error('API_FETCH_ERROR_DASHBOARD');
    return res.json();
  },

  async analyzeSentiment(text: string) {
    const url = `${API_BASE_URL}/sentiment/analyze`;
    const res = await fetch(url, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ text })
    });
    if (!res.ok) throw new Error('API_FETCH_ERROR_SENTIMENT_ANALYZE');
    return res.json();
  },

  async fetchSentimentTrends() {
    const url = `${API_BASE_URL}/sentiment/trends`;
    const res = await fetch(url, { method: 'GET', headers: getAuthHeaders() });
    if (!res.ok) throw new Error('API_FETCH_ERROR_SENTIMENT_TRENDS');
    return res.json();
  },

  async queryChat(query: string, conversationId?: string | null) {
    const url = `${API_BASE_URL}/chat/query`;
    const payload: Record<string, unknown> = { query };
    if (conversationId) payload.conversation_id = conversationId;
    const res = await fetch(url, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => null);
      const detail = errBody?.detail ? `: ${errBody.detail}` : '';
      throw new Error(`API_FETCH_ERROR_CHAT_QUERY_${res.status}${detail}`);
    }
    return res.json();
  },

  async listChatConversations() {
    const res = await fetch(`${API_BASE_URL}/chat/conversations`, {
      method: 'GET',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`API_LIST_CHATS_ERROR_${res.status}`);
    return res.json();
  },

  async createChatConversation(title?: string) {
    const res = await fetch(`${API_BASE_URL}/chat/conversations`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ title: title || 'Orbit Conversation' }),
    });
    if (!res.ok) throw new Error(`API_CREATE_CHAT_ERROR_${res.status}`);
    return res.json();
  },

  async getChatConversation(conversationId: string) {
    const res = await fetch(`${API_BASE_URL}/chat/conversations/${conversationId}`, {
      method: 'GET',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`API_GET_CHAT_ERROR_${res.status}`);
    return res.json();
  },

  async deleteChatConversation(conversationId: string) {
    const res = await fetch(`${API_BASE_URL}/chat/conversations/${conversationId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`API_DELETE_CHAT_ERROR_${res.status}`);
    return res.json();
  },

  // ── LIFEGRID — Adaptive Household Twin & GRIDMIND Energy APIs ──────────
  async fetchLifeGridPresets() {
    const url = `${API_BASE_URL}/lifegrid/presets`;
    const res = await fetch(url, { method: 'GET', headers: getAuthHeaders() });
    if (!res.ok) throw new Error('API_FETCH_ERROR_LIFEGRID_PRESETS');
    return res.json();
  },

  async fetchLifeGridOverview(presetKey?: string, tariffCode?: string) {
    const params = new URLSearchParams();
    if (presetKey) params.set('preset_key', presetKey);
    if (tariffCode) params.set('tariff_code', tariffCode);
    const qs = params.toString();
    const url = `${API_BASE_URL}/lifegrid/overview${qs ? `?${qs}` : ''}`;
    const res = await fetch(url, { method: 'GET', headers: getAuthHeaders() });
    if (!res.ok) throw new Error('API_FETCH_ERROR_LIFEGRID_OVERVIEW');
    return res.json();
  },

  async simulateLifeGridWhatIf(payload: Record<string, unknown>) {
    const url = `${API_BASE_URL}/lifegrid/simulate`;
    const res = await fetch(url, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('API_FETCH_ERROR_LIFEGRID_SIMULATE');
    return res.json();
  },

  async calibrateLifeGridTwin(payload: Record<string, unknown>) {
    const url = `${API_BASE_URL}/lifegrid/calibrate`;
    const res = await fetch(url, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('API_FETCH_ERROR_LIFEGRID_CALIBRATE');
    return res.json();
  },

  async optimizeLifeGridSchedule(payload: Record<string, unknown>) {
    const url = `${API_BASE_URL}/lifegrid/optimize`;
    const res = await fetch(url, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('API_FETCH_ERROR_LIFEGRID_OPTIMIZE');
    return res.json();
  },

  async explainLifeGridSimulation(question: string, simulationSummary: Record<string, unknown>) {
    const url = `${API_BASE_URL}/lifegrid/explain`;
    const res = await fetch(url, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ question, simulation_summary: simulationSummary }),
    });
    if (!res.ok) throw new Error('API_FETCH_ERROR_LIFEGRID_EXPLAIN');
    return res.json();
  },

  async updateLifeGridHousehold(payload: Record<string, unknown>) {
    const res = await fetch(`${API_BASE_URL}/lifegrid/household`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`API_UPDATE_HOUSEHOLD_ERROR_${res.status}`);
    return res.json();
  },

  async createLifeGridRoom(payload: Record<string, unknown>) {
    const res = await fetch(`${API_BASE_URL}/lifegrid/rooms`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`API_CREATE_ROOM_ERROR_${res.status}`);
    return res.json();
  },

  async deleteLifeGridRoom(roomId: string) {
    const res = await fetch(`${API_BASE_URL}/lifegrid/rooms/${roomId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`API_DELETE_ROOM_ERROR_${res.status}`);
    return res.json();
  },

  async createLifeGridAppliance(payload: Record<string, unknown>) {
    const res = await fetch(`${API_BASE_URL}/lifegrid/appliances`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`API_CREATE_APPLIANCE_ERROR_${res.status}`);
    return res.json();
  },

  async updateLifeGridAppliance(applianceId: string, payload: Record<string, unknown>) {
    const res = await fetch(`${API_BASE_URL}/lifegrid/appliances/${applianceId}`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`API_UPDATE_APPLIANCE_ERROR_${res.status}`);
    return res.json();
  },

  async deleteLifeGridAppliance(applianceId: string) {
    const res = await fetch(`${API_BASE_URL}/lifegrid/appliances/${applianceId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`API_DELETE_APPLIANCE_ERROR_${res.status}`);
    return res.json();
  },

  async getUtilityRecords(utilityType?: string) {
    const qs = utilityType ? `?utility_type=${encodeURIComponent(utilityType)}` : '';
    const res = await fetch(`${API_BASE_URL}/lifegrid/utilities${qs}`, {
      method: 'GET',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`API_FETCH_UTILITIES_ERROR_${res.status}`);
    return res.json();
  },

  async createUtilityRecord(payload: Record<string, unknown>) {
    const res = await fetch(`${API_BASE_URL}/lifegrid/utilities`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`API_CREATE_UTILITY_ERROR_${res.status}`);
    return res.json();
  },

  async uploadUtilityBill(file: File, utilityType?: string) {
    const formData = new FormData();
    formData.append('file', file);
    if (utilityType) formData.append('utility_type', utilityType);
    const res = await fetch(`${API_BASE_URL}/lifegrid/utilities/upload`, {
      method: 'POST',
      headers: getAuthOnlyHeaders(),
      body: formData,
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => null);
      const detail = errBody?.detail ? `: ${errBody.detail}` : '';
      throw new Error(`API_UPLOAD_UTILITY_ERROR_${res.status}${detail}`);
    }
    return res.json();
  },

  async deleteUtilityRecord(recordId: string) {
    const res = await fetch(`${API_BASE_URL}/lifegrid/utilities/${recordId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`API_DELETE_UTILITY_ERROR_${res.status}`);
    return res.json();
  },

  async getSafeToSaveIntelligence(params?: {
    monthly_income_inr?: number;
    emergency_buffer_months?: number;
    current_emergency_fund_inr?: number;
    extra_discretionary_delta_inr?: number;
    apply_gridmind_optimisation?: boolean;
  }) {
    const qs = new URLSearchParams();
    if (params?.monthly_income_inr !== undefined) qs.set('monthly_income_inr', String(params.monthly_income_inr));
    if (params?.emergency_buffer_months !== undefined) qs.set('emergency_buffer_months', String(params.emergency_buffer_months));
    if (params?.current_emergency_fund_inr !== undefined) qs.set('current_emergency_fund_inr', String(params.current_emergency_fund_inr));
    if (params?.extra_discretionary_delta_inr !== undefined) qs.set('extra_discretionary_delta_inr', String(params.extra_discretionary_delta_inr));
    if (params?.apply_gridmind_optimisation !== undefined) qs.set('apply_gridmind_optimisation', String(params.apply_gridmind_optimisation));
    const queryStr = qs.toString();
    const url = `${API_BASE_URL}/lifegrid/safe-to-save${queryStr ? `?${queryStr}` : ''}`;
    const res = await fetch(url, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error(`API_FETCH_ERROR_SAFE_TO_SAVE_${res.status}`);
    return res.json();
  },

  async getFinancialProfile() {
    const res = await fetch(`${API_BASE_URL}/lifegrid/safe-to-save/profile`, {
      method: 'GET',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`API_FETCH_FIN_PROFILE_ERROR_${res.status}`);
    return res.json();
  },

  async updateFinancialProfile(payload: Record<string, unknown>) {
    const res = await fetch(`${API_BASE_URL}/lifegrid/safe-to-save/profile`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`API_UPDATE_FIN_PROFILE_ERROR_${res.status}`);
    return res.json();
  },

  async createSavingsGoal(payload: Record<string, unknown>) {
    const res = await fetch(`${API_BASE_URL}/lifegrid/safe-to-save/goals`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`API_CREATE_GOAL_ERROR_${res.status}`);
    return res.json();
  },

  async deleteSavingsGoal(goalId: string) {
    const res = await fetch(`${API_BASE_URL}/lifegrid/safe-to-save/goals/${goalId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`API_DELETE_GOAL_ERROR_${res.status}`);
    return res.json();
  },

  async getSpaceInventory() {
    const url = `${API_BASE_URL}/lifegrid/space-inventory`;
    const res = await fetch(url, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error(`API_FETCH_ERROR_SPACE_INVENTORY_${res.status}`);
    return res.json();
  },

  async createSpaceItem(payload: Record<string, unknown>) {
    const res = await fetch(`${API_BASE_URL}/lifegrid/space-inventory/items`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`API_CREATE_SPACE_ITEM_ERROR_${res.status}`);
    return res.json();
  },

  async updateSpaceItem(itemId: string, payload: Record<string, unknown>) {
    const res = await fetch(`${API_BASE_URL}/lifegrid/space-inventory/items/${itemId}`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`API_UPDATE_SPACE_ITEM_ERROR_${res.status}`);
    return res.json();
  },

  async deleteSpaceItem(itemId: string) {
    const res = await fetch(`${API_BASE_URL}/lifegrid/space-inventory/items/${itemId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`API_DELETE_SPACE_ITEM_ERROR_${res.status}`);
    return res.json();
  },

  async getConnectState() {
    const url = `${API_BASE_URL}/lifegrid/connect-state`;
    const res = await fetch(url, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error(`API_FETCH_ERROR_CONNECT_STATE_${res.status}`);
    return res.json();
  },

  async sendConnectMessage(circleId: string, payload: Record<string, unknown>) {
    const res = await fetch(`${API_BASE_URL}/lifegrid/connect/threads/${circleId}/messages`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`API_SEND_CONNECT_MSG_ERROR_${res.status}`);
    return res.json();
  },

  async saveConnectMessageToTimeline(messageId: string) {
    const res = await fetch(`${API_BASE_URL}/lifegrid/connect/messages/${messageId}/save-memory`, {
      method: 'POST',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`API_SAVE_CONNECT_MEMORY_ERROR_${res.status}`);
    return res.json();
  },

  async getRehomeListings() {
    const url = `${API_BASE_URL}/lifegrid/rehome-listings`;
    const res = await fetch(url, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error(`API_FETCH_ERROR_REHOME_LISTINGS_${res.status}`);
    return res.json();
  },

  async createRehomeListing(payload: Record<string, unknown>) {
    const res = await fetch(`${API_BASE_URL}/lifegrid/rehome-listings`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`API_CREATE_REHOME_ERROR_${res.status}`);
    return res.json();
  },

  async updateRehomeListingStatus(listingId: string, status: string) {
    const res = await fetch(`${API_BASE_URL}/lifegrid/rehome-listings/${listingId}`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ status }),
    });
    if (!res.ok) throw new Error(`API_UPDATE_REHOME_ERROR_${res.status}`);
    return res.json();
  },

  async deleteRehomeListing(listingId: string) {
    const res = await fetch(`${API_BASE_URL}/lifegrid/rehome-listings/${listingId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`API_DELETE_REHOME_ERROR_${res.status}`);
    return res.json();
  },

  async getReminders(status?: string) {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    const res = await fetch(`${API_BASE_URL}/reminders${qs}`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error(`API_FETCH_ERROR_REMINDERS_${res.status}`);
    return res.json();
  },

  async createReminder(payload: {
    title: string;
    reminder_type: string;
    due_date: string;
    status?: string;
    document_id?: string;
  }) {
    const res = await fetch(`${API_BASE_URL}/reminders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`API_CREATE_REMINDER_ERROR_${res.status}`);
    return res.json();
  },

  async updateReminder(
    id: string,
    payload: { title?: string; due_date?: string; status?: string; reminder_type?: string }
  ) {
    const res = await fetch(`${API_BASE_URL}/reminders/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`API_UPDATE_REMINDER_ERROR_${res.status}`);
    return res.json();
  },

  async deleteReminder(id: string) {
    const res = await fetch(`${API_BASE_URL}/reminders/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`API_DELETE_REMINDER_ERROR_${res.status}`);
    return true;
  },

  async searchVault(query: string, limit = 15) {
    const qs = new URLSearchParams({ query, limit: String(limit) }).toString();
    const res = await fetch(`${API_BASE_URL}/search?${qs}`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error(`API_SEARCH_ERROR_${res.status}`);
    return res.json();
  },

  async uploadDocument(file: File) {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch(`${API_BASE_URL}/documents/upload`, {
      method: 'POST',
      headers: getAuthOnlyHeaders(),
      body: formData,
    });
    if (!res.ok) throw new Error(`API_UPLOAD_DOC_ERROR_${res.status}`);
    return res.json();
  },

  async processDocument(documentId: string) {
    const res = await fetch(`${API_BASE_URL}/documents/${documentId}/process`, {
      method: 'POST',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`API_PROCESS_DOC_ERROR_${res.status}`);
    return res.json();
  },

  async analyzeDocument(documentId: string) {
    const res = await fetch(`${API_BASE_URL}/documents/${documentId}/analyze`, {
      method: 'POST',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`API_ANALYZE_DOC_ERROR_${res.status}`);
    return res.json();
  },

  async embedDocument(documentId: string) {
    const res = await fetch(`${API_BASE_URL}/documents/${documentId}/embed`, {
      method: 'POST',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`API_EMBED_DOC_ERROR_${res.status}`);
    return res.json();
  },

  async uploadPhoto(file: File) {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch(`${API_BASE_URL}/photos/upload`, {
      method: 'POST',
      headers: getAuthOnlyHeaders(),
      body: formData,
    });
    if (!res.ok) throw new Error(`API_UPLOAD_PHOTO_ERROR_${res.status}`);
    return res.json();
  },

  async analyzePhoto(photoId: string) {
    const res = await fetch(`${API_BASE_URL}/photos/${photoId}/analyze`, {
      method: 'POST',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`API_ANALYZE_PHOTO_ERROR_${res.status}`);
    return res.json();
  },

  async createTimelineEvent(payload: {
    title: string;
    description?: string;
    event_date?: string;
    city?: string;
    country?: string;
  }) {
    const res = await fetch(`${API_BASE_URL}/timeline`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`API_CREATE_TIMELINE_ERROR_${res.status}`);
    return res.json();
  },

  async deleteTimelineEvent(eventId: string) {
    const res = await fetch(`${API_BASE_URL}/timeline/${eventId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`API_DELETE_TIMELINE_ERROR_${res.status}`);
    return res.json();
  },

  async fetchAnalyticsDashboard() {
    const res = await fetch(`${API_BASE_URL}/analytics/dashboard`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error(`API_ANALYTICS_ERROR_${res.status}`);
    return res.json();
  },

  async getKnowledgeGraph(limit = 60, category?: string) {
    const qs = new URLSearchParams({ limit: String(limit) });
    if (category && category !== 'all') qs.set('category', category);
    const res = await fetch(`${API_BASE_URL}/graph?${qs.toString()}`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`API_GRAPH_ERROR_${res.status}`);
    return res.json();
  },

  async getSubscriptions() {
    const res = await fetch(`${API_BASE_URL}/subscriptions`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error(`API_SUBSCRIPTIONS_ERROR_${res.status}`);
    return res.json();
  },

  async createSubscription(payload: {
    name: string;
    category?: string;
    monthly_amount: number;
    billing_cycle: 'monthly' | 'yearly';
    renewal_date?: string;
    last_used_days_ago?: number;
  }) {
    const res = await fetch(`${API_BASE_URL}/subscriptions`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`API_CREATE_SUBSCRIPTION_ERROR_${res.status}`);
    return res.json();
  },

  async updateSubscription(
    id: string,
    payload: { status?: 'active' | 'cancelled' | 'paused'; last_used_days_ago?: number }
  ) {
    const res = await fetch(`${API_BASE_URL}/subscriptions/${id}`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`API_UPDATE_SUBSCRIPTION_ERROR_${res.status}`);
    return res.json();
  },

  async deleteSubscription(id: string) {
    const res = await fetch(`${API_BASE_URL}/subscriptions/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`API_DELETE_SUBSCRIPTION_ERROR_${res.status}`);
    return res.json();
  },

  async getCircles() {
    const res = await fetch(`${API_BASE_URL}/circles`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error(`API_CIRCLES_ERROR_${res.status}`);
    return res.json();
  },

  async createCircle(payload: {
    name: string;
    description?: string;
    category?: string;
    privacy?: string;
  }) {
    const res = await fetch(`${API_BASE_URL}/circles`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`API_CREATE_CIRCLE_ERROR_${res.status}`);
    return res.json();
  },

  async inviteCircleMember(circleId: string, payload: { invite_email: string; display_name?: string }) {
    const res = await fetch(`${API_BASE_URL}/circles/${circleId}/invite`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || `API_INVITE_CIRCLE_ERROR_${res.status}`);
    }
    return res.json();
  },

  async getPendingCircleInvitations() {
    const res = await fetch(`${API_BASE_URL}/circles/invitations/pending`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`API_PENDING_INVITES_ERROR_${res.status}`);
    return res.json();
  },

  async acceptCircleInvitation(memberId: string) {
    const res = await fetch(`${API_BASE_URL}/circles/invitations/${memberId}/accept`, {
      method: 'POST',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`API_ACCEPT_INVITE_ERROR_${res.status}`);
    return res.json();
  },

  async declineCircleInvitation(memberId: string) {
    const res = await fetch(`${API_BASE_URL}/circles/invitations/${memberId}/decline`, {
      method: 'POST',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`API_DECLINE_INVITE_ERROR_${res.status}`);
    return res.json();
  },

  async deleteCircle(circleId: string) {
    const res = await fetch(`${API_BASE_URL}/circles/${circleId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`API_DELETE_CIRCLE_ERROR_${res.status}`);
    return res.json();
  },

  // ── Memory Book & Personal Journal (Phase 4B) ─────────────────────────────
  async listJournalEntries(chapter?: string, search?: string) {
    const params = new URLSearchParams();
    if (chapter && chapter !== 'All') params.set('chapter', chapter);
    if (search && search.trim()) params.set('search', search.trim());
    const qs = params.toString() ? `?${params.toString()}` : '';
    const res = await fetch(`${API_BASE_URL}/journal${qs}`, {
      method: 'GET',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`API_JOURNAL_LIST_ERROR_${res.status}`);
    return res.json();
  },

  async createJournalEntry(payload: {
    title: string;
    entry_date: string;
    chapter?: string;
    content: string;
    tags?: string[];
  }) {
    const res = await fetch(`${API_BASE_URL}/journal`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => null);
      throw new Error(errBody?.detail || `API_JOURNAL_CREATE_ERROR_${res.status}`);
    }
    return res.json();
  },

  async uploadJournalPage(file: File, entryDate?: string, chapter?: string) {
    const formData = new FormData();
    formData.append('file', file);
    if (entryDate) formData.append('entry_date', entryDate);
    if (chapter) formData.append('chapter', chapter);
    const res = await fetch(`${API_BASE_URL}/journal/upload`, {
      method: 'POST',
      headers: getAuthOnlyHeaders(),
      body: formData,
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => null);
      throw new Error(errBody?.detail || `API_JOURNAL_UPLOAD_ERROR_${res.status}`);
    }
    return res.json();
  },

  async updateJournalEntry(
    entryId: string,
    payload: {
      title?: string;
      entry_date?: string;
      chapter?: string;
      content?: string;
      tags?: string[];
    }
  ) {
    const res = await fetch(`${API_BASE_URL}/journal/${entryId}`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => null);
      throw new Error(errBody?.detail || `API_JOURNAL_UPDATE_ERROR_${res.status}`);
    }
    return res.json();
  },

  async deleteJournalEntry(entryId: string) {
    const res = await fetch(`${API_BASE_URL}/journal/${entryId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`API_JOURNAL_DELETE_ERROR_${res.status}`);
    return res.json();
  },

  async reprocessJournalEntry(entryId: string) {
    const res = await fetch(`${API_BASE_URL}/journal/${entryId}/reprocess`, {
      method: 'POST',
      headers: getAuthHeaders(),
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => null);
      throw new Error(errBody?.detail || `API_JOURNAL_REPROCESS_ERROR_${res.status}`);
    }
    return res.json();
  },

  async getOnThisDay(month?: number, day?: number, tzOffsetMinutes?: number) {
    const params = new URLSearchParams();
    if (month) params.set('month', String(month));
    if (day) params.set('day', String(day));
    if (typeof tzOffsetMinutes === 'number') params.set('tz_offset_minutes', String(tzOffsetMinutes));
    const qs = params.toString() ? `?${params.toString()}` : '';
    const res = await fetch(`${API_BASE_URL}/journal/on-this-day${qs}`, {
      method: 'GET',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`API_ON_THIS_DAY_ERROR_${res.status}`);
    return res.json();
  },
};
