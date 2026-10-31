import React, { useRef } from 'react';
import { Sun, Moon, Laptop } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { SunMoonThemeToggle } from '@/components/ui/sun-moon-theme-toggle';

interface ThemeToggleProps {
  variant?: 'icon' | 'segmented';
  className?: string;
  size?: number;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  variant = 'icon',
  className = '',
  size = 36,
}) => {
  const { theme, isDark, setTheme } = useTheme();
  const lastClickRef = useRef<React.MouseEvent<HTMLButtonElement> | null>(null);

  if (variant === 'segmented') {
    return (
      <div
        className={`inline-flex items-center p-0.5 rounded-xl bg-[#FAFAFB] dark:bg-[#12121c] border border-[#E6E6EA] dark:border-zinc-800 ${className}`}
        role="group"
        aria-label="Theme selector"
      >
        <button
          type="button"
          onClick={(e) => setTheme('light', e)}
          className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg transition-all duration-150 cursor-pointer active:scale-95 ${
            theme === 'light'
              ? 'bg-white text-blue-600 shadow-xs border border-[#E6E6EA] dark:bg-zinc-800 dark:text-blue-400 dark:border-zinc-700'
              : 'text-zinc-600 dark:text-zinc-400 hover:text-[#1F1F24] dark:hover:text-zinc-200'
          }`}
          title="Light Mode"
        >
          <Sun className="w-3.5 h-3.5" />
          <span>Light</span>
        </button>

        <button
          type="button"
          onClick={(e) => setTheme('dark', e)}
          className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg transition-all duration-150 cursor-pointer active:scale-95 ${
            theme === 'dark'
              ? 'bg-[#1F1F24] text-white shadow-xs dark:bg-zinc-800 dark:text-blue-400 dark:border dark:border-zinc-700'
              : 'text-zinc-600 dark:text-zinc-400 hover:text-[#1F1F24] dark:hover:text-zinc-200'
          }`}
          title="Dark Mode"
        >
          <Moon className="w-3.5 h-3.5" />
          <span>Dark</span>
        </button>

        <button
          type="button"
          onClick={(e) => setTheme('system', e)}
          className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg transition-all duration-150 cursor-pointer active:scale-95 ${
            theme === 'system'
              ? 'bg-white text-blue-600 shadow-xs border border-[#E6E6EA] dark:bg-zinc-800 dark:text-blue-400 dark:border-zinc-700'
              : 'text-zinc-600 dark:text-zinc-400 hover:text-[#1F1F24] dark:hover:text-zinc-200'
          }`}
          title="System Sync"
        >
          <Laptop className="w-3.5 h-3.5" />
          <span>Auto</span>
        </button>
      </div>
    );
  }

  return (
    <SunMoonThemeToggle
      id="theme-toggle-btn"
      theme={isDark ? 'dark' : 'light'}
      onClick={(e) => {
        lastClickRef.current = e;
      }}
      onThemeChange={(nextTheme) => {
        setTheme(nextTheme, lastClickRef.current ?? undefined);
      }}
      size={size}
      duration={600}
      sky={true}
      syncDocument={false}
      className={`shadow-2xs hover:shadow-xs active:scale-[0.94] transition-all cursor-pointer shrink-0 border-[#D4CFE8] dark:border-zinc-700/80 ${className}`}
      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
    />
  );
};
