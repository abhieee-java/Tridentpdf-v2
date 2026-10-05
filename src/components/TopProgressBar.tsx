import React, { useState, useEffect, useRef } from 'react';
import { Loader2, Zap } from 'lucide-react';
import { ProcessingProgressEventDetail } from '../utils/processingProgress';

export function TopProgressBar() {
  const [active, setActive] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [label, setLabel] = useState<string>('');
  const [isVisible, setIsVisible] = useState<boolean>(false);

  const completionTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const handleProgressEvent = (e: Event) => {
      const customEvent = e as CustomEvent<ProcessingProgressEventDetail>;
      if (!customEvent.detail) return;

      const { active: isProcessing, progress: currentPct, label: currentLabel } = customEvent.detail;

      if (currentLabel) {
        setLabel(currentLabel);
      }

      if (isProcessing) {
        if (completionTimeoutRef.current) {
          clearTimeout(completionTimeoutRef.current);
          completionTimeoutRef.current = null;
        }
        setIsVisible(true);
        setActive(true);
        setProgress((prev) => Math.max(prev, currentPct));
      } else {
        // Complete smoothly to 100% then fade out
        setProgress(100);
        setActive(false);
        if (completionTimeoutRef.current) {
          clearTimeout(completionTimeoutRef.current);
        }
        completionTimeoutRef.current = setTimeout(() => {
          setIsVisible(false);
          // Reset progress after fade out completes
          setTimeout(() => setProgress(0), 200);
        }, 350);
      }
    };

    window.addEventListener('app-processing-progress', handleProgressEvent);
    return () => {
      window.removeEventListener('app-processing-progress', handleProgressEvent);
      if (completionTimeoutRef.current) {
        clearTimeout(completionTimeoutRef.current);
      }
    };
  }, []);

  if (!isVisible && progress === 0) return null;

  return (
    <div className="fixed top-0 left-0 right-0 z-[9999] pointer-events-none select-none">
      <div
        className={`w-full relative transition-all duration-200 ${
          isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-1'
        }`}
      >
        {/* Dark track background */}
        <div className="h-1 sm:h-1.5 w-full bg-zinc-950/80 backdrop-blur-md overflow-hidden relative border-b border-cyan-500/10">
          {/* Progress Fill Bar */}
          <div
            className="h-full bg-gradient-to-r from-blue-600 via-cyan-400 to-indigo-500 relative shadow-[0_0_12px_rgba(56,189,248,0.8)] transition-[width] duration-200 ease-out"
            style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
          >
            {/* Glowing leading pulse dot */}
            <div className="absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-r from-transparent to-white/90 blur-[1px] animate-pulse" />
          </div>
        </div>

        {/* Floating Status Label Pill */}
        {label && (
          <div
            className={`absolute right-4 top-2 sm:right-6 sm:top-2.5 z-50 flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-900/90 text-zinc-200 border border-cyan-500/30 text-[11px] font-semibold tracking-wide shadow-xl backdrop-blur-md transition-all duration-200 ${
              isVisible ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
            }`}
          >
            <div className="flex items-center gap-1.5">
              {active ? (
                <Loader2 className="w-3 h-3 text-cyan-400 animate-spin" />
              ) : (
                <Zap className="w-3 h-3 text-emerald-400 fill-emerald-400/20" />
              )}
              <span className="text-zinc-300 max-w-[200px] sm:max-w-[280px] truncate">{label}</span>
            </div>
            <span className="text-cyan-400 font-mono text-xs pl-1 border-l border-zinc-700/80">
              {Math.round(progress)}%
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
