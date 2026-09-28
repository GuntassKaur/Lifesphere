'use client';

import { useQuery } from '@tanstack/react-query';
import { apiService } from '@/services/apiService';
import { DocumentData } from '@/store/useDocumentStore';
import { PhotoData } from '@/store/usePhotoStore';
import { MemoryCapsuleData } from '@/store/useTimelineStore';

// React Query hooks separating data-fetching state from rendering concerns
export function useDocumentsQuery(fallbackData: DocumentData[], userId?: string) {
  return useQuery<DocumentData[]>({
    queryKey: ['documents', userId],
    queryFn: () => apiService.fetchDocuments(userId),
    initialData: fallbackData,
    staleTime: 1000 * 60 * 5, // 5 minutes cache validity
    retry: 1,
  });
}

export function usePhotosQuery(fallbackData: PhotoData[], userId?: string) {
  return useQuery<PhotoData[]>({
    queryKey: ['photos', userId],
    queryFn: () => apiService.fetchPhotos(userId),
    initialData: fallbackData,
    staleTime: 1000 * 60 * 5,
    retry: 1,
  });
}

export function useTimelineQuery(fallbackData: MemoryCapsuleData[], userId?: string) {
  return useQuery<MemoryCapsuleData[]>({
    queryKey: ['timeline', userId],
    queryFn: () => apiService.fetchTimeline(userId),
    initialData: fallbackData,
    staleTime: 1000 * 60 * 5,
    retry: 1,
  });
}

export interface SentimentTrendsData {
  overall_sentiment: string;
  recent_distribution: {
    positive: number;
    neutral: number;
    negative: number;
  };
  emotion_distribution: Record<string, number>;
  trend: string;
  recent_insight: string;
  wellbeing_signal: string;
  recent_signals?: Array<{
    date: string;
    text: string;
    sentiment: string;
    emotion: string;
    confidence: number;
    intensity: number;
  }>;
}

export const FALLBACK_SENTIMENT_TRENDS: SentimentTrendsData = {
  overall_sentiment: 'positive',
  recent_distribution: { positive: 5, neutral: 3, negative: 1 },
  emotion_distribution: { joy: 4, calm: 3, stress: 1, mixed: 1 },
  trend: 'improving',
  recent_insight: 'Your recent life entries show a more positive emotional pattern compared with earlier entries. Joy and calm are your most frequent signals.',
  wellbeing_signal: 'stable',
  recent_signals: [
    { date: '2026-09-26', text: 'Goa beach sunset was calm and refreshing.', sentiment: 'positive', emotion: 'calm', confidence: 0.92, intensity: 0.8 },
    { date: '2026-09-24', text: 'Completed final year project demo setup successfully.', sentiment: 'positive', emotion: 'joy', confidence: 0.95, intensity: 0.9 },
    { date: '2026-09-20', text: 'Heavy workload and multiple upcoming deadlines today.', sentiment: 'negative', emotion: 'stress', confidence: 0.88, intensity: 0.7 },
  ]
};

export function useSentimentTrendsQuery(userId?: string) {
  return useQuery<SentimentTrendsData>({
    queryKey: ['sentiment-trends', userId],
    queryFn: () => apiService.fetchSentimentTrends(userId),
    initialData: FALLBACK_SENTIMENT_TRENDS,
    staleTime: 1000 * 60 * 5,
    retry: 1,
  });
}
