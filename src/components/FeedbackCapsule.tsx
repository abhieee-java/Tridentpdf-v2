import React, { useState, useEffect, useRef } from 'react';
import { MessageSquare, CheckCircle2, X } from 'lucide-react';

export const FeedbackCapsule: React.FC = () => {
  const [isVisible, setIsVisible] = useState<boolean>(false);
  const [isExiting, setIsExiting] = useState<boolean>(false);
  const [downloadFileName, setDownloadFileName] = useState<string>('');
  
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const exitTimerRef = useRef<NodeJS.Timeout | null>(null);
  const lastShownTimeRef = useRef<number>(0);

  const dismissCapsule = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
    setIsExiting(true);
    setTimeout(() => {
      setIsVisible(false);
      setIsExiting(false);
    }, 220);
  };

  const handleOpenFeedback = () => {
    // Dismiss capsule instantly
    if (timerRef.current) clearTimeout(timerRef.current);
    if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
    setIsVisible(false);
    setIsExiting(false);

    // Open global feedback dialog
    window.dispatchEvent(new CustomEvent('open-feedback-modal'));
  };

  useEffect(() => {
    const handleDownloadComplete = (e: Event) => {
      const customEvent = e as CustomEvent<{ filename?: string; timestamp?: number }>;
      const now = Date.now();

      // Don't spam if shown in the last 30 seconds
      if (now - lastShownTimeRef.current < 30000) {
        return;
      }
      lastShownTimeRef.current = now;

      const filename = customEvent.detail?.filename || 'Document';
      setDownloadFileName(filename);

      // Clear existing timers
      if (timerRef.current) clearTimeout(timerRef.current);
      if (exitTimerRef.current) clearTimeout(exitTimerRef.current);

      setIsExiting(false);
      setIsVisible(true);

      // Auto-disappear quickly (total visible time 4.2 seconds) so the screen stays clean
      timerRef.current = setTimeout(() => {
        setIsExiting(true);
        exitTimerRef.current = setTimeout(() => {
          setIsVisible(false);
          setIsExiting(false);
        }, 220);
      }, 4000);
    };

    window.addEventListener('trident-file-downloaded', handleDownloadComplete);

    return () => {
      window.removeEventListener('trident-file-downloaded', handleDownloadComplete);
      if (timerRef.current) clearTimeout(timerRef.current);
      if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
    };
  }, []);

  if (!isVisible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-[90] pointer-events-auto max-w-[calc(100vw-2rem)] select-none ${
        isExiting ? 'animate-capsule-out' : 'animate-capsule-in'
      }`}
    >
      <div className="flex items-center gap-2.5 px-3.5 py-2 sm:px-4 sm:py-2.5 rounded-full bg-[#111118]/95 dark:bg-[#181824]/95 text-white border border-white/15 dark:border-zinc-700/80 shadow-[0_8px_30px_rgb(0,0,0,0.35)] backdrop-blur-md transition-all text-xs">
        {/* Success check badge */}
        <span className="flex items-center justify-center w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 shrink-0 border border-emerald-500/30">
          <CheckCircle2 className="w-3.5 h-3.5" />
        </span>

        {/* Micro copy */}
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="font-semibold text-white truncate max-w-[130px] sm:max-w-[180px]">
            Downloaded
          </span>
          <span className="text-white/40">·</span>
          <span className="text-zinc-300 hidden xs:inline">
            Help us improve?
          </span>
        </div>

        {/* Feedback pill CTA */}
        <button
          type="button"
          onClick={handleOpenFeedback}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-600 hover:bg-blue-500 active:scale-95 text-white font-bold text-[11px] transition-all cursor-pointer shadow-xs shrink-0"
        >
          <MessageSquare className="w-3 h-3" />
          <span>Give Feedback</span>
        </button>

        {/* Fast dismiss button */}
        <button
          type="button"
          onClick={dismissCapsule}
          aria-label="Dismiss feedback reminder"
          className="p-1 -mr-1 rounded-full text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
