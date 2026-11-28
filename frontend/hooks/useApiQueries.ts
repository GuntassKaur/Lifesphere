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

export interface SentimentSignalItemData {
  id: string;
  date: string;
  source_title: string;
  sentiment: string;
  emotion: string;
  wellbeing_signal: string;
  snippet: string;
}

export interface SentimentTrendsData {
  overall_sentiment: string;
  primary_emotion: string;
  wellbeing_signal: string;
  recent_distribution: {
    positive: number;
    neutral: number;
    negative: number;
  };
  emotion_distribution: Record<string, number>;
  trend: string;
  recent_insight: string;
  recent_signals?: SentimentSignalItemData[];
}

export function useSentimentTrendsQuery() {
  return useQuery<SentimentTrendsData>({
    queryKey: ['sentiment-trends'],
    queryFn: () => apiService.fetchSentimentTrends(),
    enabled: typeof window !== 'undefined' && Boolean(localStorage.getItem('token')),
    staleTime: 1000 * 60 * 2,
    retry: 1,
  });
}
