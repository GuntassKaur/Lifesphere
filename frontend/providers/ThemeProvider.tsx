'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';

type Theme = 'light'; // Life Atlas uses Warm Canvas (#F3F1E8) as primary surface

const ThemeContext = createContext<{ theme: Theme }>({ theme: 'light' });

export default function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme] = useState<Theme>('light');

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove('dark');
    root.style.colorScheme = 'light';
  }, []);

  return (
    <ThemeContext.Provider value={{ theme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
