import { useState, useEffect } from 'react';

/**
 * Lightweight, zero-dependency responsive media query hook.
 * Synchronously computes matches from window.matchMedia on initial client mount,
 * and attaches a listener for responsive viewport changes.
 */
export function useMediaQuery(query: string, defaultValue = false): boolean {
  const [matches, setMatches] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      try {
        return window.matchMedia(query).matches;
      } catch {
        return defaultValue;
      }
    }
    return defaultValue;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    try {
      const media = window.matchMedia(query);
      setMatches(media.matches);

      const listener = (e: MediaQueryListEvent) => setMatches(e.matches);
      media.addEventListener('change', listener);
      return () => media.removeEventListener('change', listener);
    } catch {
      // Fallback if matchMedia is not supported
    }
  }, [query]);

  return matches;
}
