import React from 'react';
import { Sun, Moon, Laptop } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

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


  if (variant === 'segmented') {
    return (
      <div
        className={`inline-flex items-center p-0.5 rounded-xl bg-[#FAFAFB] dark:bg-[#12121c] border border-[#E6E6EA] dark:border-zinc-800 ${className}`}
        role="group"
        aria-label="Theme selector"
      >
        <button
          type="button"
          aria-pressed={theme === 'light'}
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
          aria-pressed={theme === 'dark'}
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
          aria-pressed={theme === 'system'}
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
    <button
      id="theme-toggle-btn"
      type="button"
      aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      onClick={event => setTheme(isDark ? 'light' : 'dark', event)}
      className={`appearance-button ${className}`}
      style={{ minWidth: size, minHeight: size }}
    >
      {isDark ? <Sun size={19} /> : <Moon size={19} />}
    </button>
  );
};
