import { useState, useRef, useCallback, useEffect } from 'react';

/**
 * Custom hook to manage smooth hover states with a 30ms transition window 
 * orchestrated via requestAnimationFrame to eliminate layout jitter during rapid cursor movements.
 */
export function useRafHover(delayMs: number = 30) {
  const [isHovered, setIsHovered] = useState(false);
  const rafIdRef = useRef<number | null>(null);
  const timeoutIdRef = useRef<number | null>(null);

  const clearPending = useCallback(() => {
    if (timeoutIdRef.current !== null) {
      clearTimeout(timeoutIdRef.current);
      timeoutIdRef.current = null;
    }
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
  }, []);

  const handleMouseEnter = useCallback(() => {
    clearPending();
    timeoutIdRef.current = window.setTimeout(() => {
      rafIdRef.current = requestAnimationFrame(() => {
        setIsHovered(true);
      });
    }, delayMs);
  }, [clearPending, delayMs]);

  const handleMouseLeave = useCallback(() => {
    clearPending();
    rafIdRef.current = requestAnimationFrame(() => {
      setIsHovered(false);
    });
  }, [clearPending]);

  useEffect(() => {
    return () => {
      clearPending();
    };
  }, [clearPending]);

  return {
    isHovered,
    handleMouseEnter,
    handleMouseLeave,
  };
}
