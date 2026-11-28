'use client';

import React, { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/useAuthStore';

const PUBLIC_PATHS = new Set(['/', '/login', '/about', '/dashboard', '/twin']);

export default function AuthProvider({ children }: { children: React.ReactNode }) {
  const initAuth = useAuthStore((state) => state.initAuth);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isLoading = useAuthStore((state) => state.isLoading);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    initAuth();
  }, [initAuth]);

  useEffect(() => {
    if (isLoading || !pathname) return;
    const isPublic = PUBLIC_PATHS.has(pathname) || pathname.startsWith('/login');
    if (!isPublic && !isAuthenticated) {
      router.replace('/login');
    }
  }, [isLoading, isAuthenticated, pathname, router]);

  const isPublic =
    !pathname || PUBLIC_PATHS.has(pathname) || pathname.startsWith('/login');

  if (!isPublic && (isLoading || !isAuthenticated)) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#080D16',
          color: '#C2CCDA',
          fontSize: 14,
          fontFamily: 'var(--font-sans)',
        }}
      >
        Verifying session…
      </div>
    );
  }

  return <>{children}</>;
}
