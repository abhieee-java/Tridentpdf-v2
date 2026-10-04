import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  HelpCircle,
  X,
  ShieldCheck,
  Zap,
  Cpu,
  ArrowRight,
  Sparkles,
  Info,
  BookOpen
} from 'lucide-react';

interface OnboardingExplainerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLaunchExplainer: () => void;
}

export const OnboardingExplainerModal: React.FC<OnboardingExplainerModalProps> = ({
  isOpen,
  onClose,
  onLaunchExplainer
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 dark:bg-black/80 backdrop-blur-xs animate-backdrop-in"
      onClick={onClose}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: '100vw',
        height: '100vh',
        zIndex: 9999,
        margin: 0,
      }}
    >
      <div
        className="bg-white dark:bg-[#0c0d14] border-2 border-blue-500/30 dark:border-zinc-800 rounded-3xl shadow-2xl w-full max-w-md p-6 sm:p-7 relative animate-modal-in overflow-hidden mx-auto shrink-0"
        onClick={(e) => e.stopPropagation()}
        style={{ maxHeight: 'min(90vh, 720px)' }}
      >
        {/* Soft Background Accent Glows */}
        <div className="absolute -top-24 -left-24 w-48 h-48 bg-blue-500/10 dark:bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-48 h-48 bg-purple-500/10 dark:bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 transition-colors cursor-pointer"
          aria-label="Close onboarding guide"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Modal Header */}
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 dark:text-cyan-400 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-mono font-bold tracking-widest text-blue-600 dark:text-cyan-400 uppercase">
                First-Time Welcome Guide
              </span>
              <h2 id="onboarding-title" className="text-lg font-black text-[#111827] dark:text-white leading-tight">
                Welcome to TridentPDF!
              </h2>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-900/60 border border-slate-200/50 dark:border-zinc-800/80 text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed flex gap-3">
            <ShieldCheck className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
            <p>
              <strong>100% Private local sandbox:</strong> Your documents are processed entirely inside your device RAM. They are <strong>never uploaded to a server</strong>, ensuring total security and DPDP compliance.
            </p>
          </div>
        </div>

        {/* Interactive Steps */}
        <div className="space-y-3.5 mt-5">
          <h3 className="text-xs font-black text-[#111827] dark:text-white uppercase tracking-wider">
            Quick Start Guide — How It Works
          </h3>

          <div className="space-y-3">
            <div className="flex gap-3 text-xs leading-normal">
              <div className="w-5 h-5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-cyan-400 font-mono font-bold flex items-center justify-center shrink-0">
                1
              </div>
              <div>
                <p className="font-bold text-[#111827] dark:text-white">Choose a PDF</p>
                <p className="text-zinc-500 dark:text-zinc-400 text-[11px]">Click or drag any document into our secure dropzone.</p>
              </div>
            </div>

            <div className="flex gap-3 text-xs leading-normal">
              <div className="w-5 h-5 rounded-full bg-cyan-100 dark:bg-cyan-950 text-cyan-600 dark:text-cyan-400 font-mono font-bold flex items-center justify-center shrink-0">
                2
              </div>
              <div>
                <p className="font-bold text-[#111827] dark:text-white">Select Any Tool</p>
                <p className="text-zinc-500 dark:text-zinc-400 text-[11px]">Choose from over 14+ tools (Split, Compress, OCR, Batch Sign) in our responsive grid.</p>
              </div>
            </div>

            <div className="flex gap-3 text-xs leading-normal">
              <div className="w-5 h-5 rounded-full bg-purple-100 dark:bg-purple-950 text-purple-600 dark:text-purple-400 font-mono font-bold flex items-center justify-center shrink-0">
                3
              </div>
              <div>
                <p className="font-bold text-[#111827] dark:text-white">Instantly Save</p>
                <p className="text-zinc-500 dark:text-zinc-400 text-[11px]">WASM modules parse and transform local arrays instantly. Click Download to save.</p>
              </div>
            </div>
          </div>
        </div>

        {/* The Action Button: Tap this button to lead inside the menu explaining every tool/button */}
        <div className="pt-6 border-t border-slate-100 dark:border-zinc-800/80 mt-5 space-y-2.5">
          <button
            type="button"
            onClick={onLaunchExplainer}
            className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-700 hover:to-purple-750 text-white font-bold text-xs shadow-md transition-all active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer group"
          >
            <BookOpen className="w-4.5 h-4.5 group-hover:scale-110 transition-transform" />
            <span>🔍 Tap Here: Learn What Every Button & Tool Does</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 text-center text-xs font-semibold text-zinc-500 hover:text-[#111827] dark:text-zinc-400 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-zinc-900 rounded-xl transition-colors cursor-pointer"
          >
            Got it, thanks!
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
