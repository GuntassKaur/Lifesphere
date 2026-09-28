import { DocumentData } from '@/store/useDocumentStore';
import { PhotoData } from '@/store/usePhotoStore';
import { MemoryCapsuleData } from '@/store/useTimelineStore';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

// Clean abstract service layer separating UI presentation from backend API requests
export const apiService = {
  async fetchDocuments(userId?: string): Promise<DocumentData[]> {
    const url = userId 
      ? `${API_BASE_URL}/documents?user_id=${encodeURIComponent(userId)}`
      : `${API_BASE_URL}/documents`;
    const res = await fetch(url, { method: 'GET' });
    if (!res.ok) throw new Error('API_FETCH_ERROR_DOCUMENTS');
    return res.json();
  },

  async fetchPhotos(userId?: string): Promise<PhotoData[]> {
    const url = userId 
      ? `${API_BASE_URL}/photos?user_id=${encodeURIComponent(userId)}`
      : `${API_BASE_URL}/photos`;
    const res = await fetch(url, { method: 'GET' });
    if (!res.ok) throw new Error('API_FETCH_ERROR_PHOTOS');
    return res.json();
  },

  async fetchTimeline(userId?: string): Promise<MemoryCapsuleData[]> {
    const url = userId 
      ? `${API_BASE_URL}/timeline?user_id=${encodeURIComponent(userId)}`
      : `${API_BASE_URL}/timeline`;
    const res = await fetch(url, { method: 'GET' });
    if (!res.ok) throw new Error('API_FETCH_ERROR_TIMELINE');
    return res.json();
  },

  async fetchDashboardSummary(userId?: string) {
    const url = userId 
      ? `${API_BASE_URL}/dashboard?user_id=${encodeURIComponent(userId)}`
      : `${API_BASE_URL}/dashboard`;
    const res = await fetch(url, { method: 'GET' });
    if (!res.ok) throw new Error('API_FETCH_ERROR_DASHBOARD');
    return res.json();
  },

  async analyzeSentiment(text: string) {
    const url = `${API_BASE_URL}/sentiment/analyze`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text })
    });
    if (!res.ok) throw new Error('API_FETCH_ERROR_SENTIMENT_ANALYZE');
    return res.json();
  },

  async fetchSentimentTrends(userId?: string) {
    const url = userId 
      ? `${API_BASE_URL}/sentiment/trends?user_id=${encodeURIComponent(userId)}`
      : `${API_BASE_URL}/sentiment/trends`;
    const res = await fetch(url, { method: 'GET' });
    if (!res.ok) throw new Error('API_FETCH_ERROR_SENTIMENT_TRENDS');
    return res.json();
  }
};
