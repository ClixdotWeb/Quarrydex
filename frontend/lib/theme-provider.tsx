'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';

export type ThemeMode =
  | 'light'
  | 'dark'
  | 'midnight'
  | 'slate'
  | 'graphite'
  | 'warm'
  | 'high-contrast';

export type AccentColor =
  | 'quarry-green'
  | 'deep-blue'
  | 'teal'
  | 'indigo'
  | 'amber'
  | 'graphite';

export type DensityMode = 'comfortable' | 'compact';

interface ThemeContextType {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  accent: AccentColor;
  setAccent: (accent: AccentColor) => void;
  density: DensityMode;
  setDensity: (density: DensityMode) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebar: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>('light');
  const [accent, setAccentState] = useState<AccentColor>('quarry-green');
  const [density, setDensityState] = useState<DensityMode>('comfortable');
  const [sidebarCollapsed, setSidebarCollapsedState] = useState<boolean>(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const savedTheme = (localStorage.getItem('quarrydex_theme') as ThemeMode) || 'light';
    const savedAccent = 'graphite';
    const savedDensity = (localStorage.getItem('quarrydex_density') as DensityMode) || 'comfortable';
    const savedSidebar = localStorage.getItem('quarrydex_sidebar') === 'true';

    setThemeState(savedTheme);
    setAccentState(savedAccent);
    setDensityState(savedDensity);
    setSidebarCollapsedState(savedSidebar);

    applyToDom(savedTheme, savedAccent, savedDensity);
  }, []);

  const applyToDom = (t: ThemeMode, a: AccentColor, d: DensityMode) => {
    const root = document.documentElement;
    root.setAttribute('data-theme', t);
    root.setAttribute('data-accent', a);
    root.setAttribute('data-density', d);
  };

  const setTheme = (newTheme: ThemeMode) => {
    setThemeState(newTheme);
    localStorage.setItem('quarrydex_theme', newTheme);
    applyToDom(newTheme, accent, density);
  };

  const setAccent = (newAccent: AccentColor) => {
    setAccentState(newAccent);
    localStorage.setItem('quarrydex_accent', newAccent);
    applyToDom(theme, newAccent, density);
  };

  const setDensity = (newDensity: DensityMode) => {
    setDensityState(newDensity);
    localStorage.setItem('quarrydex_density', newDensity);
    applyToDom(theme, accent, newDensity);
  };

  const setSidebarCollapsed = (collapsed: boolean) => {
    setSidebarCollapsedState(collapsed);
    localStorage.setItem('quarrydex_sidebar', String(collapsed));
  };

  const toggleSidebar = () => {
    setSidebarCollapsed(!sidebarCollapsed);
  };

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        accent,
        setAccent,
        density,
        setDensity,
        sidebarCollapsed,
        setSidebarCollapsed,
        toggleSidebar,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
