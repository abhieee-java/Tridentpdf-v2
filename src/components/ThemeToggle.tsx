import React from 'react';
import { Sun, Moon, Laptop } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

interface ThemeToggleProps {
  variant?: 'icon' | 'segmented';
  className?: string;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  variant = 'icon',
  className = '',
}) => {
  const { theme, isDark, toggleTheme, setTheme } = useTheme();
  const [isPulsing, setIsPulsing] = React.useState(false);

  const handleToggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    setIsPulsing(true);
    toggleTheme(e);
    setTimeout(() => setIsPulsing(false), 320);
  };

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
          className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
            theme === 'light'
              ? 'bg-white text-blue-600 shadow-xs border border-[#E6E6EA] dark:bg-zinc-800 dark:text-blue-400 dark:border-zinc-700'
              : 'text-[#6B6B76] dark:text-zinc-400 hover:text-[#1F1F24] dark:hover:text-zinc-200'
          }`}
          title="Light Mode"
        >
          <Sun className="w-3.5 h-3.5" />
          <span>Light</span>
        </button>

        <button
          type="button"
          onClick={(e) => setTheme('dark', e)}
          className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
            theme === 'dark'
              ? 'bg-[#1F1F24] text-white shadow-xs dark:bg-zinc-800 dark:text-blue-400 dark:border dark:border-zinc-700'
              : 'text-[#6B6B76] dark:text-zinc-400 hover:text-[#1F1F24] dark:hover:text-zinc-200'
          }`}
          title="Dark Mode"
        >
          <Moon className="w-3.5 h-3.5" />
          <span>Dark</span>
        </button>

        <button
          type="button"
          onClick={(e) => setTheme('system', e)}
          className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
            theme === 'system'
              ? 'bg-white text-blue-600 shadow-xs border border-[#E6E6EA] dark:bg-zinc-800 dark:text-blue-400 dark:border-zinc-700'
              : 'text-[#6B6B76] dark:text-zinc-400 hover:text-[#1F1F24] dark:hover:text-zinc-200'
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
      type="button"
      onClick={handleToggle}
      className={`group relative w-9 h-9 rounded-xl border border-[#D4CFE8] dark:border-zinc-700/80 bg-white dark:bg-zinc-800/90 text-[#0F0E1A] dark:text-zinc-200 hover:bg-[#F0EDFA] dark:hover:bg-zinc-700 active:scale-90 transition-all duration-300 shadow-2xs hover:shadow-xs flex items-center justify-center cursor-pointer shrink-0 overflow-hidden ${className}`}
      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
    >
      {/* Dynamic ambient hover glow */}
      <span
        className={`absolute inset-0 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none ${
          isDark
            ? 'bg-gradient-to-tr from-indigo-500/10 via-purple-500/15 to-cyan-500/10'
            : 'bg-gradient-to-tr from-amber-500/10 via-orange-500/15 to-yellow-500/10'
        }`}
      />

      {/* Ripple ring on theme toggle */}
      {isPulsing && (
        <span
          className={`absolute w-10 h-10 rounded-full animate-ping pointer-events-none opacity-40 ${
            isDark ? 'bg-indigo-400' : 'bg-amber-400'
          }`}
          style={{ animationDuration: '320ms' }}
        />
      )}

      {/* Icon Container with fluid Spring rotation and glowing drop-shadows */}
      <div className="relative w-4 h-4 flex items-center justify-center pointer-events-none">
        <Sun
          className={`w-4 h-4 text-amber-500 absolute transition-all duration-300 ease-[cubic-bezier(0.2,0.9,0.1,1)] transform ${
            isDark
              ? 'rotate-[140deg] opacity-0 scale-0 -translate-y-2'
              : 'rotate-0 opacity-100 scale-100 translate-y-0 filter drop-shadow-[0_0_6px_rgba(245,158,11,0.5)]'
          }`}
        />
        <Moon
          className={`w-4 h-4 text-indigo-400 dark:text-indigo-300 absolute transition-all duration-300 ease-[cubic-bezier(0.2,0.9,0.1,1)] transform ${
            isDark
              ? 'rotate-0 opacity-100 scale-100 translate-y-0 filter drop-shadow-[0_0_6px_rgba(129,140,248,0.6)]'
              : '-rotate-[140deg] opacity-0 scale-0 translate-y-2'
          }`}
        />
      </div>
    </button>
  );
};
