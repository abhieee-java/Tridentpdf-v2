import React, { createContext, useContext, useEffect, useState } from 'react';

export type ThemeMode = 'dark' | 'light' | 'system';

interface ThemeContextType {
  theme: ThemeMode;
  isDark: boolean;
  setTheme: (theme: ThemeMode, e?: React.MouseEvent | MouseEvent) => void;
  toggleTheme: (e?: React.MouseEvent | MouseEvent) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const THEME_STORAGE_KEY = 'trident_pdf_theme';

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


  let glassMeasureTimer = 0;
  const broadcastGlassMeasure = () => {
    requestAnimationFrame(() => {
      document.querySelectorAll('[data-glass-host]').forEach((host) => {
        host.dispatchEvent(new Event('glass-measure'));
      });
    });

    clearTimeout(glassMeasureTimer);
    glassMeasureTimer = window.setTimeout(() => {
      document.querySelectorAll('[data-glass-host]').forEach((host) => {
        host.dispatchEvent(new Event('glass-measure'));
      });
    }, 260);
  };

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

      broadcastGlassMeasure();
    };

    applyTheme();

    if (mediaQuery) {
      const handler = () => {
        if (theme === 'system') {
          applyTheme();
        }
      };
      mediaQuery.addEventListener('change', handler);
      return () => {
        clearTimeout(glassMeasureTimer);
        mediaQuery.removeEventListener('change', handler);
      };
    }
    return () => {
      clearTimeout(glassMeasureTimer);
    };
  }, [theme]);

  const applyThemeToDom = (targetTheme: ThemeMode, targetDark: boolean) => {
    const root = document.documentElement;
    if (targetDark) {
      root.classList.add('dark');
      root.style.colorScheme = 'dark';
    } else {
      root.classList.remove('dark');
      root.style.colorScheme = 'light';
    }

    try {
      localStorage.setItem(THEME_STORAGE_KEY, targetTheme);
    } catch {}

    setThemeState(targetTheme);
    setIsDark(targetDark);

    broadcastGlassMeasure();
  };

  const setTheme = (newTheme: ThemeMode, e?: React.MouseEvent | MouseEvent) => {
    const mediaQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    const systemDark = mediaQuery ? mediaQuery.matches : true;
    const nextDark = newTheme === 'dark' || (newTheme === 'system' && systemDark);
    applyThemeToDom(newTheme, nextDark);
  };

  const toggleTheme = (e?: React.MouseEvent | MouseEvent) => {
    const nextDark = !isDark;
    const nextTheme: ThemeMode = nextDark ? 'dark' : 'light';
    applyThemeToDom(nextTheme, nextDark);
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
