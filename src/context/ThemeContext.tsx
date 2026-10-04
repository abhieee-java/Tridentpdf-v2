import React, { createContext, useContext, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';

type ThemeMode = 'dark' | 'light' | 'system';

interface ThemeContextType {
  theme: ThemeMode;
  isDark: boolean;
  setTheme: (theme: ThemeMode, e?: React.MouseEvent | MouseEvent) => void;
  toggleTheme: (e?: React.MouseEvent | MouseEvent) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const THEME_STORAGE_KEY = 'rav_pdf_studio_theme';

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem(THEME_STORAGE_KEY) as ThemeMode | null;
      if (stored === 'light' || stored === 'dark' || stored === 'system') {
        return stored;
      }
    }
    return 'system';
  });

  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    if (theme === 'dark') return true;
    if (theme === 'light') return false;
    return window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)').matches : true;
  });

  useEffect(() => {
    const root = document.documentElement;
    const mediaQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

    const applyTheme = () => {
      const systemDark = mediaQuery ? mediaQuery.matches : true;
      const nextDark = theme === 'dark' || (theme === 'system' && systemDark);

      setIsDark(nextDark);
      if (nextDark) {
        root.classList.add('dark');
        root.style.colorScheme = 'dark';
      } else {
        root.classList.remove('dark');
        root.style.colorScheme = 'light';
      }
    };

    applyTheme();

    if (mediaQuery) {
      const handler = () => {
        if (theme === 'system') {
          applyTheme();
        }
      };
      mediaQuery.addEventListener('change', handler);
      return () => mediaQuery.removeEventListener('change', handler);
    }
  }, [theme]);

  const executeThemeTransition = (
    newTheme: ThemeMode,
    nextDark: boolean
  ) => {
    const root = document.documentElement;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const docWithVT = document as unknown as {
      startViewTransition?: (callback: () => void) => { ready: Promise<void> };
    };

    const applyStateAndDOM = () => {
      setThemeState(newTheme);
      try {
        localStorage.setItem(THEME_STORAGE_KEY, newTheme);
      } catch {}
      setIsDark(nextDark);
      if (nextDark) {
        root.classList.add('dark');
        root.style.colorScheme = 'dark';
      } else {
        root.classList.remove('dark');
        root.style.colorScheme = 'light';
      }
    };

    if (
      typeof document !== 'undefined' &&
      docWithVT.startViewTransition &&
      !prefersReducedMotion
    ) {
      // Clean, hardware-accelerated, high-performance native cross-fade transition
      docWithVT.startViewTransition(() => {
        try {
          flushSync(applyStateAndDOM);
        } catch {
          applyStateAndDOM();
        }
      });
    } else {
      // Immediate state apply for browsers/devices that prefer reduced motion or do not support View Transitions
      applyStateAndDOM();
    }
  };

  const setTheme = (newTheme: ThemeMode) => {
    const mediaQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    const systemDark = mediaQuery ? mediaQuery.matches : true;
    const nextDark = newTheme === 'dark' || (newTheme === 'system' && systemDark);
    executeThemeTransition(newTheme, nextDark);
  };

  const toggleTheme = () => {
    const nextDark = !isDark;
    const nextTheme: ThemeMode = nextDark ? 'dark' : 'light';
    executeThemeTransition(nextTheme, nextDark);
  };

  return (
    <ThemeContext.Provider value={{ theme, isDark, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
