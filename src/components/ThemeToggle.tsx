import React from 'react';
import { Sun, Moon, Laptop } from 'lucide-react';
import { useTheme, type ThemeMode } from '../context/ThemeContext';
import { GlassButton, GlassTabs, type GlassTabOption } from '@/components/liquid-glass';

interface ThemeToggleProps {
  variant?: 'icon' | 'segmented';
  className?: string;
  size?: number;
}

const THEME_OPTIONS: readonly GlassTabOption<ThemeMode>[] = [
  { value: 'light', label: 'Light', icon: <Sun className="w-3.5 h-3.5" />, 'aria-label': 'Light Mode' },
  { value: 'dark', label: 'Dark', icon: <Moon className="w-3.5 h-3.5" />, 'aria-label': 'Dark Mode' },
  { value: 'system', label: 'Auto', icon: <Laptop className="w-3.5 h-3.5" />, 'aria-label': 'System Sync' },
];

const THEME_GLASS_SLACK = { x: 24, y: 240, fixedWidth: true } as const;

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  variant = 'icon',
  className = '',
}) => {
  const { theme, isDark, setTheme } = useTheme();

  if (variant === 'segmented') {
    return (
      <GlassTabs<ThemeMode>
        aria-label="Theme selector"
        size="sm"
        options={THEME_OPTIONS}
        value={theme}
        onValueChange={(nextTheme) => setTheme(nextTheme)}
        highlightClassName="bg-white dark:bg-zinc-800 shadow-xs"
        className={className}
      />
    );
  }

  return (
    <GlassButton
      id="theme-toggle-btn"
      material="clear"
      size="md"
      tint={0.14}
      pull={true}
      slack={THEME_GLASS_SLACK}
      tempo="quick"
      aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      onClick={(event) => setTheme(isDark ? 'light' : 'dark', event)}
      className={`w-10 !px-0 text-[var(--app-ink)] ${className}`}
    >
      {isDark ? <Sun size={19} /> : <Moon size={19} />}
    </GlassButton>
  );
};
