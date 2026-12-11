'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

type Theme = 'light' | 'dark';
type ThemePreference = 'system' | Theme;

type ThemeContextValue = {
  theme: Theme;
  /** The chosen preference — the profile stores this one. */
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

const STORAGE_KEY = 'wortspiel:theme';

/**
 * The theme the system asks for.
 */
function readSystemTheme(): Theme {
  if (typeof window === 'undefined') {
    return 'light';
  }

  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

function readInitialTheme(): Theme {
  if (typeof window === 'undefined') {
    return 'light';
  }

  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (stored === 'light' || stored === 'dark') {
    return stored;
  }

  return readSystemTheme();
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>('light');
  const [preference, setPreferenceState] = useState<ThemePreference>('system');

  // Apply the persisted theme before paint on the client to avoid a flash.
  useEffect(() => {
    const initial = readInitialTheme();
    setThemeState(initial);
    document.documentElement.classList.toggle('dark', initial === 'dark');
  }, []);

  // Follow the system while the preference is "system".
  useEffect(() => {
    if (preference !== 'system' || typeof window === 'undefined') {
      return;
    }

    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const next = readSystemTheme();
      setThemeState(next);
      document.documentElement.classList.toggle('dark', next === 'dark');
    };

    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [preference]);

  const setTheme = useCallback((next: Theme) => {
    setThemeState(next);
    setPreferenceState(next);
    document.documentElement.classList.toggle('dark', next === 'dark');
    window.localStorage.setItem(STORAGE_KEY, next);
  }, []);

  /**
   * Store the preference and apply it.
   */
  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);

    if (next === 'system') {
      window.localStorage.removeItem(STORAGE_KEY);
      const resolved = readSystemTheme();
      setThemeState(resolved);
      document.documentElement.classList.toggle('dark', resolved === 'dark');
      return;
    }

    setThemeState(next);
    document.documentElement.classList.toggle('dark', next === 'dark');
    window.localStorage.setItem(STORAGE_KEY, next);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [setTheme, theme]);

  const value = useMemo(
    () => ({ theme, preference, setPreference, setTheme, toggleTheme }),
    [theme, preference, setPreference, setTheme, toggleTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used inside a ThemeProvider');
  }
  return context;
}
