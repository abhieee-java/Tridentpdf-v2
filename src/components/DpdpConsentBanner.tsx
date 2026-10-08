import React, { useState, useEffect } from 'react';
import { ShieldCheck, Check, X, Sliders, ExternalLink } from 'lucide-react';
import {
  hasRecordedDpdpConsent,
  saveDpdpConsentPreferences,
} from '../utils/dpdpCompliance';

interface DpdpConsentBannerProps {
  onOpenComplianceCenter: (tab?: 'notice' | 'consent' | 'rights' | 'grievance' | 'nomination' | 'children') => void;
}

export const DpdpConsentBanner: React.FC<DpdpConsentBannerProps> = ({
  onOpenComplianceCenter,
}) => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    try {
      if (!hasRecordedDpdpConsent()) {
        const timer = setTimeout(() => {
          setIsVisible(true);
        }, 1200);
        return () => clearTimeout(timer);
      }
    } catch {
      // ignore
    }
  }, []);

  if (!isVisible) return null;

  const handleAcceptAll = () => {
    saveDpdpConsentPreferences({
      essentialLocalProcessing: true,
      localSessionPreferences: true,
      clientCrashTelemetry: false,
      webpageRemoteRendering: true,
      childSafetyConsent: true,
    });
    setIsVisible(false);
  };

  const handleDismiss = () => {
    // Record transient consent
    saveDpdpConsentPreferences({
      essentialLocalProcessing: true,
      localSessionPreferences: false,
      clientCrashTelemetry: false,
      webpageRemoteRendering: true,
      childSafetyConsent: true,
    });
    setIsVisible(false);
  };

  return (
    <aside
      aria-label="DPDP Act 2023 Statutory Privacy Notice"
      className="fixed bottom-3 right-3 left-3 sm:left-auto sm:max-w-lg z-40 transition-opacity duration-300"
      style={{ contain: 'layout paint' }}
    >
      <div className="bg-white/95 dark:bg-[#0c0c14]/95 backdrop-blur-md border border-emerald-300 dark:border-emerald-800/80 hover:border-emerald-500 dark:hover:border-emerald-600 shadow-xl rounded-2xl p-3 sm:p-4 text-[#111827] dark:text-zinc-200 flex flex-col gap-2.5">
        {/* Shield Icon + Main Copy */}
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/90 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/80 flex items-center justify-center shrink-0 mt-0.5">
            <ShieldCheck className="w-5 h-5" />
          </div>

          <div className="min-w-0 flex-1 text-xs leading-normal">
            <div className="flex items-center gap-1.5 font-bold text-[#111827] dark:text-white flex-wrap">
              <span>DPDP Act 2023 Compliant</span>
              <span className="w-1 h-1 rounded-full bg-emerald-500 dark:bg-emerald-400" />
              <span className="text-emerald-700 dark:text-emerald-400 font-semibold text-[11px]">100% In-Browser RAM</span>
            </div>
            <p className="text-[#4B5563] dark:text-zinc-400 text-[11px] mt-1 leading-relaxed">
              In accordance with Section 5 &amp; 6 of DPDP Act 2023, documents are processed 100% locally in device RAM with zero server retention.{' '}
              <button
                type="button"
                onClick={() => onOpenComplianceCenter('notice')}
                className="text-blue-600 dark:text-cyan-400 hover:underline font-semibold cursor-pointer inline-flex items-center gap-0.5"
              >
                <span>Read Section 5 Notice</span>
                <ExternalLink className="w-2.5 h-2.5" />
              </button>
            </p>
          </div>

          <button
            type="button"
            onClick={handleDismiss}
            className="p-1 text-[#6B7280] dark:text-zinc-400 hover:text-[#111827] dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
            title="Dismiss banner"
            aria-label="Dismiss banner"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Action Controls */}
        <div className="flex items-center justify-end gap-2 pt-1 border-t border-[#E5E7EB] dark:border-zinc-800/80">
          <button
            type="button"
            onClick={() => onOpenComplianceCenter('consent')}
            className="px-3 py-1.5 text-xs font-semibold text-[#4B5563] dark:text-zinc-300 hover:text-[#111827] dark:hover:text-white bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 rounded-xl transition-all cursor-pointer flex items-center gap-1.5"
          >
            <Sliders className="w-3 h-3" />
            <span>Customize</span>
          </button>

          <button
            type="button"
            onClick={handleAcceptAll}
            className="px-4 py-1.5 text-xs font-bold text-white bg-emerald-700 dark:bg-emerald-700 hover:bg-emerald-800 dark:hover:bg-emerald-800 active:scale-95 rounded-xl transition-all cursor-pointer shadow-xs flex items-center gap-1.5"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Accept &amp; Continue</span>
          </button>
        </div>
      </div>
    </aside>
  );
};
