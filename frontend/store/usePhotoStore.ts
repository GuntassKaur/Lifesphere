import { create } from 'zustand';

export interface PhotoData {
  id: string;
  title: string;
  category: 'trip' | 'people' | 'places' | 'receipts' | 'nature';
  date: string;
  location: string;
  confidenceScore: number;
  summary: string;
  caption?: string;
  latitude?: number | null;
  longitude?: number | null;
  exif?: {
    camera: string;
    aperture: string;
    exposure: string;
    iso: string;
  };
  detectedObjects: string[];
  people?: string[];
  gradient?: string; // Background gradient fallback
  imageUrl?: string;
  connectedMemoryId?: string;
  connectedDocIds?: string[];
}

interface PhotoStore {
  activeCategory: string;
  setActiveCategory: (category: string) => void;
  selectedPhoto: PhotoData | null;
  setSelectedPhoto: (photo: PhotoData | null) => void;
  openedPhoto: PhotoData | null;
  setOpenedPhoto: (photo: PhotoData | null) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
}

export const usePhotoStore = create<PhotoStore>((set) => ({
  activeCategory: 'all',
  setActiveCategory: (activeCategory) => set({ activeCategory }),
  selectedPhoto: null,
  setSelectedPhoto: (selectedPhoto) => set({ selectedPhoto }),
  openedPhoto: null,
  setOpenedPhoto: (openedPhoto) => set({ openedPhoto }),
  searchQuery: '',
  setSearchQuery: (searchQuery) => set({ searchQuery }),
}));
