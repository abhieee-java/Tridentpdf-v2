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
        {/* Track background */}
        <div className="h-1 w-full bg-black/[0.06] dark:bg-white/[0.08] overflow-hidden relative">
          {/* Progress Fill Bar */}
          <div
            className="h-full bg-[#0071E3] dark:bg-[#0A84FF] relative transition-[width] duration-200 ease-out"
            style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
          />
        </div>

        {/* Floating Status Label Pill */}
        {label && (
          <div
            className={`absolute right-4 top-2 sm:right-6 sm:top-2.5 z-50 flex items-center gap-2 px-3 py-1 rounded-full bg-white/95 dark:bg-[#1C1C1E]/95 text-[#1D1D1F] dark:text-[#F5F5F7] border border-black/[0.08] dark:border-white/[0.10] text-[11px] font-semibold tracking-wide shadow-md backdrop-blur-xl transition-all duration-200 ${
              isVisible ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
            }`}
          >
            <div className="flex items-center gap-1.5">
              {active ? (
                <Loader2 className="w-3 h-3 text-[#0071E3] dark:text-[#0A84FF] animate-spin" />
              ) : (
                <Zap className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
              )}
              <span className="text-[#1D1D1F] dark:text-[#F5F5F7] max-w-[200px] sm:max-w-[280px] truncate">{label}</span>
            </div>
            <span className="text-[#0071E3] dark:text-[#0A84FF] font-mono tabular-nums text-xs pl-1.5 border-l border-black/[0.08] dark:border-white/[0.10]">
              {Math.round(progress)}%
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
