import React, { useState, useEffect, useRef } from 'react';
import { MessageSquare, CheckCircle2, X } from 'lucide-react';
import { GlassButton } from '@/components/liquid-glass';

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
      <div className="flex items-center gap-2.5 px-3.5 py-2 sm:px-4 sm:py-2.5 rounded-full bg-[#1C1C1E]/95 text-white border border-white/[0.10] shadow-lg backdrop-blur-md transition-all text-xs">
        {/* Success check badge */}
        <span className="flex items-center justify-center w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 shrink-0">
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
        <GlassButton
          material="tinted"
          size="sm"
          onClick={handleOpenFeedback}
          className="bg-[#0A84FF] hover:bg-[#2E96FF] text-white font-semibold text-xs"
        >
          <MessageSquare className="w-3 h-3" />
          <span>Give Feedback</span>
        </GlassButton>

        {/* Fast dismiss button */}
        <GlassButton
          material="tinted"
          size="sm"
          onClick={dismissCapsule}
          aria-label="Dismiss feedback reminder"
          className="w-8 !px-0 -mr-1 bg-black/[0.05] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-zinc-300 hover:text-black dark:hover:text-white"
        >
          <X className="w-3.5 h-3.5" />
        </GlassButton>
      </div>
    </div>
  );
};
