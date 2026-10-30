import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { flushSync } from 'react-dom';

type ThemeMode = 'dark' | 'light' | 'system';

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

  const isTransitioningRef = useRef<boolean>(false);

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
  };

  const executeThemeTransition = (
    newTheme: ThemeMode,
    nextDark: boolean,
    e?: React.MouseEvent | MouseEvent
  ) => {
    // Prevent overlapping transitions
    if (isTransitioningRef.current) {
      applyThemeToDom(newTheme, nextDark);
      return;
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const docWithVT = typeof document !== 'undefined' ? (document as any) : null;
    const supportsViewTransition =
      docWithVT && typeof docWithVT.startViewTransition === 'function';

    if (!supportsViewTransition || prefersReducedMotion) {
      applyThemeToDom(newTheme, nextDark);
      return;
    }

    // Determine circular expansion epicenter coordinates (x, y)
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    let x = viewportWidth - 54;
    let y = 32;

    if (e && 'clientX' in e && typeof e.clientX === 'number' && e.clientX > 0) {
      x = e.clientX;
      y = e.clientY;
    } else if (typeof document !== 'undefined') {
      const toggleEl =
        document.getElementById('theme-toggle-btn') ||
        document.querySelector('button[aria-label*="Theme"]');
      if (toggleEl) {
        const rect = toggleEl.getBoundingClientRect();
        x = rect.left + rect.width / 2;
        y = rect.top + rect.height / 2;
      }
    }

    const maxRadius = Math.hypot(
      Math.max(x, viewportWidth - x),
      Math.max(y, viewportHeight - y)
    );

    isTransitioningRef.current = true;
    document.documentElement.dataset.themeTransition = 'active';

    const cleanup = () => {
      isTransitioningRef.current = false;
      delete document.documentElement.dataset.themeTransition;
    };

    try {
      const transition = docWithVT.startViewTransition(() => {
        try {
          flushSync(() => {
            applyThemeToDom(newTheme, nextDark);
          });
        } catch {
          applyThemeToDom(newTheme, nextDark);
        }
      });

      if (transition && typeof transition.finished?.finally === 'function') {
        transition.finished.finally(cleanup).catch(() => {});
      } else {
        cleanup();
      }

      if (transition && transition.ready && typeof transition.ready.then === 'function') {
        transition.ready
          .then(() => {
            document.documentElement.animate(
              {
                clipPath: [
                  `circle(0px at ${x}px ${y}px)`,
                  `circle(${maxRadius}px at ${x}px ${y}px)`,
                ],
              },
              {
                duration: 380,
                easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
                pseudoElement: '::view-transition-new(root)',
              }
            );
          })
          .catch(() => {});
      }
    } catch {
      cleanup();
      applyThemeToDom(newTheme, nextDark);
    }
  };

  const setTheme = (newTheme: ThemeMode, e?: React.MouseEvent | MouseEvent) => {
    const mediaQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    const systemDark = mediaQuery ? mediaQuery.matches : true;
    const nextDark = newTheme === 'dark' || (newTheme === 'system' && systemDark);
    executeThemeTransition(newTheme, nextDark, e);
  };

  const toggleTheme = (e?: React.MouseEvent | MouseEvent) => {
    const nextDark = !isDark;
    const nextTheme: ThemeMode = nextDark ? 'dark' : 'light';
    executeThemeTransition(nextTheme, nextDark, e);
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
