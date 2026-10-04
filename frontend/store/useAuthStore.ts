import { create } from 'zustand';
import { apiService } from '@/services/apiService';

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  created_at?: string;
}

interface AuthStore {
  user: UserProfile | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<boolean>;
  register: (fullName: string, email: string, password: string) => Promise<boolean>;
  logout: () => void;
  initAuth: () => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthStore>((set) => ({
  user: null,
  token: null,
  isAuthenticated: false,
  isLoading: true,
  error: null,

  initAuth: async () => {
    set({ isLoading: true });
    if (typeof window === 'undefined') {
      set({ isLoading: false });
      return;
    }

    const token = localStorage.getItem('token');
    if (!token) {
      set({ user: null, token: null, isAuthenticated: false, isLoading: false });
      return;
    }

    try {
      const user = await apiService.getMe();
      set({ user, token, isAuthenticated: true, isLoading: false, error: null });
    } catch (err) {
      console.warn('[Auth] Stored token invalid or expired. Clearing token.');
      localStorage.removeItem('token');
      set({ user: null, token: null, isAuthenticated: false, isLoading: false });
    }
  },

  login: async (email: string, password: string) => {
    set({ isLoading: true, error: null });
    try {
      const res = await apiService.login(email, password);
      const { access_token, user } = res;
      
      if (typeof window !== 'undefined') {
        localStorage.setItem('token', access_token);
      }

      set({
        user,
        token: access_token,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      });
      return true;
    } catch (err: any) {
      console.error('[Auth Login Error]', err);
      set({
        isLoading: false,
        error: err.message || 'Invalid email or password',
      });
      return false;
    }
  },

  register: async (fullName: string, email: string, password: string) => {
    set({ isLoading: true, error: null });
    try {
      const res = await apiService.register(fullName, email, password);
      const { access_token, user } = res;

      if (typeof window !== 'undefined') {
        localStorage.setItem('token', access_token);
      }

      set({
        user,
        token: access_token,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      });
      return true;
    } catch (err: any) {
      console.error('[Auth Register Error]', err);
      set({
        isLoading: false,
        error: err.message || 'Registration failed',
      });
      return false;
    }
  },

  logout: () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('token');
    }
    set({ user: null, token: null, isAuthenticated: false, isLoading: false, error: null });
  },

  clearError: () => set({ error: null }),
}));
