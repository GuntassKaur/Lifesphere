import { DocumentData } from '@/store/useDocumentStore';
import { PhotoData } from '@/store/usePhotoStore';
import { MemoryCapsuleData } from '@/store/useTimelineStore';

const rawApiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
const API_BASE_URL = rawApiUrl.replace(/\/+$/, '');

const getAuthHeaders = (): Record<string, string> => {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('token');
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }
  return headers;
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

  async fetchDocuments(userId?: string): Promise<DocumentData[]> {
    const url = userId 
      ? `${API_BASE_URL}/documents?user_id=${encodeURIComponent(userId)}`
      : `${API_BASE_URL}/documents`;
    const res = await fetch(url, { method: 'GET', headers: getAuthHeaders() });
    if (!res.ok) throw new Error('API_FETCH_ERROR_DOCUMENTS');
    return res.json();
  },

  async fetchPhotos(userId?: string): Promise<PhotoData[]> {
    const url = userId 
      ? `${API_BASE_URL}/photos?user_id=${encodeURIComponent(userId)}`
      : `${API_BASE_URL}/photos`;
    const res = await fetch(url, { method: 'GET', headers: getAuthHeaders() });
    if (!res.ok) throw new Error('API_FETCH_ERROR_PHOTOS');
    return res.json();
  },

  async fetchTimeline(userId?: string): Promise<MemoryCapsuleData[]> {
    const url = userId 
      ? `${API_BASE_URL}/timeline?user_id=${encodeURIComponent(userId)}`
      : `${API_BASE_URL}/timeline`;
    const res = await fetch(url, { method: 'GET', headers: getAuthHeaders() });
    if (!res.ok) throw new Error('API_FETCH_ERROR_TIMELINE');
    return res.json();
  },

  async fetchDashboardSummary(userId?: string) {
    const url = userId 
      ? `${API_BASE_URL}/dashboard?user_id=${encodeURIComponent(userId)}`
      : `${API_BASE_URL}/dashboard`;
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

  async queryChat(query: string) {
    const url = `${API_BASE_URL}/chat/query`;
    const res = await fetch(url, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ query })
    });
    if (!res.ok) throw new Error('API_FETCH_ERROR_CHAT_QUERY');
    return res.json();
  }
};
