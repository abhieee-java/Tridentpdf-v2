import React, { useState, useEffect } from 'react';
import {
  Cookie,
  ShieldCheck,
  Check,
  X,
  Sliders,
  ChevronDown,
  ChevronUp,
  Lock,
  ExternalLink,
  CheckCircle2
} from 'lucide-react';
import {
  hasRecordedDpdpConsent,
  getDpdpConsentPreferences,
  saveDpdpConsentPreferences,
} from '../utils/dpdpCompliance';

interface CookieConsentBarProps {
  onOpenComplianceCenter: (
    tab?: 'notice' | 'consent' | 'rights' | 'grievance' | 'nomination' | 'children'
  ) => void;
}

const COOKIE_STORAGE_KEY = 'trident_cookie_consent_v1';

export const CookieConsentBar: React.FC<CookieConsentBarProps> = ({
  onOpenComplianceCenter,
}) => {
  const [isVisible, setIsVisible] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  // 3 categories: Essential (locked true), Functional/Preferences (default true), Telemetry (default false)
  const [allowPreferences, setAllowPreferences] = useState(true);
  const [allowTelemetry, setAllowTelemetry] = useState(false);

  useEffect(() => {
    try {
      const hasStoredCookieConsent = localStorage.getItem(COOKIE_STORAGE_KEY);
      if (!hasStoredCookieConsent && !hasRecordedDpdpConsent()) {
        const timer = setTimeout(() => {
          setIsVisible(true);
        }, 900);
        return () => clearTimeout(timer);
      } else {
        const current = getDpdpConsentPreferences();
        setAllowPreferences(current.localSessionPreferences ?? true);
        setAllowTelemetry(current.clientCrashTelemetry ?? false);
      }
    } catch {
      // ignore
    }
  }, []);

  // Listen for global custom event to re-open cookie preferences from footer or settings
  useEffect(() => {
    const handleOpen = () => {
      setIsVisible(true);
      setIsExpanded(true);
    };
    window.addEventListener('open-cookie-preferences', handleOpen);
    return () => window.removeEventListener('open-cookie-preferences', handleOpen);
  }, []);

  if (!isVisible) return null;

  const persistConsent = (prefs: { preferences: boolean; telemetry: boolean }) => {
    try {
      const consentType = prefs.preferences && prefs.telemetry ? 'all' : (prefs.preferences ? 'preferences' : 'essential');
      document.cookie = `trident_cookie_consent=${consentType}; path=/; max-age=31536000; SameSite=Lax`;

      localStorage.setItem(
        COOKIE_STORAGE_KEY,
        JSON.stringify({
          essential: true,
          preferences: prefs.preferences,
          telemetry: prefs.telemetry,
          timestamp: new Date().toISOString(),
        })
      );

      saveDpdpConsentPreferences({
        essentialLocalProcessing: true,
        localSessionPreferences: prefs.preferences,
        clientCrashTelemetry: prefs.telemetry,
        webpageRemoteRendering: true,
        childSafetyConsent: true,
      });
    } catch (e) {
      console.warn('Error saving cookie preferences:', e);
    }
    setIsVisible(false);
  };

  const handleAllowEssentialOnly = () => {
    setAllowPreferences(false);
    setAllowTelemetry(false);
    persistConsent({ preferences: false, telemetry: false });
  };

  const handleAllowAll = () => {
    setAllowPreferences(true);
    setAllowTelemetry(true);
    persistConsent({ preferences: true, telemetry: true });
  };

  const handleSaveCustomChoices = () => {
    persistConsent({ preferences: allowPreferences, telemetry: allowTelemetry });
  };

  return (
    <aside
      role="region"
      aria-label="Cookie & Privacy Preferences"
      className="fixed bottom-2 left-2 right-2 sm:bottom-4 sm:right-4 sm:left-auto sm:max-w-md md:max-w-lg z-50 transition-all duration-300 ease-out"
      style={{ contain: 'layout paint' }}
    >
      <div className="bg-white/95 dark:bg-[#0c0c14]/95 backdrop-blur-2xl border border-zinc-200/90 dark:border-zinc-800/90 shadow-2xl rounded-2xl p-3 sm:p-4 text-slate-900 dark:text-zinc-100 flex flex-col gap-2.5 max-h-[85vh] overflow-y-auto">
        
        {/* Top Header: Icon, Title, Badge & Dismiss Button */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800/80 flex items-center justify-center shrink-0">
              <Cookie className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex items-center gap-1.5 flex-wrap">
              <span className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white tracking-tight truncate">
                Privacy &amp; Cookies
              </span>
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 shrink-0">
                <ShieldCheck className="w-2.5 h-2.5 text-emerald-600 dark:text-emerald-400" />
                <span>Zero Uploads</span>
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleAllowEssentialOnly}
            className="p-1 text-slate-400 hover:text-slate-700 dark:text-zinc-500 dark:hover:text-zinc-200 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
            title="Accept essential only and close"
            aria-label="Accept essential only and close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Clear Guarantee Statement: NOTHING IS SAVED */}
        <p className="text-[11px] sm:text-xs text-slate-600 dark:text-zinc-300 leading-snug">
          <strong className="text-slate-900 dark:text-white font-semibold">
            Nothing is ever saved or uploaded.
          </strong>{' '}
          All document processing runs 100% in your device RAM via WebAssembly. Files are wiped the instant you close or refresh this tab.
        </p>

        {/* Expanded 3 Cookie / Storage Categories */}
        {isExpanded && (
          <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-zinc-800 animate-in fade-in duration-150">
            {/* Category 1: Essential Local Processing */}
            <div className="p-2 sm:p-2.5 rounded-xl bg-slate-100/70 dark:bg-zinc-900/50 border border-slate-200/60 dark:border-zinc-800/60 flex items-start justify-between gap-2.5 text-left">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-semibold text-[11px] sm:text-xs text-slate-900 dark:text-white">
                    1. Essential Storage (WebAssembly)
                  </span>
                  <span className="text-[9px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-1 py-0.5 rounded border border-emerald-200 dark:border-emerald-800/40">
                    Always Active
                  </span>
                </div>
                <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5 leading-tight">
                  Required for local in-browser document processing and cryptography. Zero tracking.
                </p>
              </div>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            </div>

            {/* Category 2: Functional & Preferences */}
            <label className="p-2 sm:p-2.5 rounded-xl bg-slate-50 dark:bg-zinc-900/50 border border-slate-200/60 dark:border-zinc-800/60 flex items-start justify-between gap-2.5 cursor-pointer hover:bg-slate-100/80 dark:hover:bg-zinc-800/50 transition-colors text-left">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-semibold text-[11px] sm:text-xs text-slate-900 dark:text-white">
                    2. Preferences &amp; Theme (S&amp;P)
                  </span>
                  <span className="text-[9px] font-medium text-blue-700 dark:text-cyan-400 bg-blue-50 dark:bg-blue-950/60 px-1 py-0.5 rounded border border-blue-200 dark:border-blue-800/40">
                    Functional
                  </span>
                </div>
                <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5 leading-tight">
                  Remembers Dark/Light theme, recent tools, and zoom settings in local browser storage.
                </p>
              </div>
              <input
                type="checkbox"
                checked={allowPreferences}
                onChange={(e) => setAllowPreferences(e.target.checked)}
                className="w-4 h-4 rounded text-blue-600 dark:text-cyan-400 focus:ring-blue-500 mt-0.5 cursor-pointer shrink-0"
              />
            </label>

            {/* Category 3: Anonymous Diagnostics */}
            <label className="p-2 sm:p-2.5 rounded-xl bg-slate-50 dark:bg-zinc-900/50 border border-slate-200/60 dark:border-zinc-800/60 flex items-start justify-between gap-2.5 cursor-pointer hover:bg-slate-100/80 dark:hover:bg-zinc-800/50 transition-colors text-left">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-semibold text-[11px] sm:text-xs text-slate-900 dark:text-white">
                    3. Anonymous Crash Diagnostics
                  </span>
                  <span className="text-[9px] font-medium text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 px-1 py-0.5 rounded border border-amber-200 dark:border-amber-800/40">
                    Diagnostics
                  </span>
                </div>
                <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5 leading-tight">
                  Reports failed code chunks and crashes to help fix bugs. Zero personal data or document content.
                </p>
              </div>
              <input
                type="checkbox"
                checked={allowTelemetry}
                onChange={(e) => setAllowTelemetry(e.target.checked)}
                className="w-4 h-4 rounded text-blue-600 dark:text-cyan-400 focus:ring-blue-500 mt-0.5 cursor-pointer shrink-0"
              />
            </label>
          </div>
        )}

        {/* Global Policy & S&P Links (Compact) */}
        <div className="flex items-center gap-2 text-[10px] sm:text-[11px] text-slate-500 dark:text-zinc-400 flex-wrap">
          <button
            type="button"
            onClick={() => onOpenComplianceCenter('notice')}
            className="text-blue-600 dark:text-cyan-400 hover:underline font-semibold cursor-pointer"
          >
            Privacy Policy
          </button>
          <span>&bull;</span>
          <button
            type="button"
            onClick={() => onOpenComplianceCenter('rights')}
            className="text-blue-600 dark:text-cyan-400 hover:underline font-semibold cursor-pointer"
          >
            S&amp;P Security
          </button>
          <span>&bull;</span>
          <button
            type="button"
            onClick={() => onOpenComplianceCenter('notice')}
            className="text-blue-600 dark:text-cyan-400 hover:underline font-semibold cursor-pointer"
          >
            DPDP Notice
          </button>
          <span>&bull;</span>
          <button
            type="button"
            onClick={() => onOpenComplianceCenter('grievance')}
            className="text-blue-600 dark:text-cyan-400 hover:underline font-semibold cursor-pointer"
          >
            DPO
          </button>
        </div>

        {/* Bottom Action Controls: Ergonomic, Stackable & Thumb-Friendly */}
        <div className="flex items-center justify-between gap-1.5 pt-1.5 border-t border-slate-200 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="px-2 sm:px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 rounded-lg transition-colors cursor-pointer flex items-center gap-1 shrink-0"
          >
            <Sliders className="w-3 h-3" />
            <span>{isExpanded ? 'Less' : 'Options'}</span>
            {isExpanded ? <ChevronUp className="w-2.5 h-2.5" /> : <ChevronDown className="w-2.5 h-2.5" />}
          </button>

          <div className="flex items-center gap-1.5 min-w-0">
            {/* Primary Action 1: ALLOW ESSENTIAL ONLY */}
            <button
              type="button"
              onClick={handleAllowEssentialOnly}
              className="px-2.5 sm:px-3 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-zinc-200 hover:text-slate-900 dark:hover:text-white bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 border border-slate-300/80 dark:border-zinc-700 rounded-lg transition-all cursor-pointer whitespace-nowrap"
              title="Reject all optional cookies and allow only strictly essential processing"
            >
              Essential Only
            </button>

            {/* Primary Action 2: ALLOW ALL / SAVE CHOICES */}
            {isExpanded ? (
              <button
                type="button"
                onClick={handleSaveCustomChoices}
                className="px-3 sm:px-3.5 py-1.5 text-[11px] font-bold text-white bg-blue-600 hover:bg-blue-700 dark:bg-cyan-600 dark:hover:bg-cyan-500 active:scale-95 rounded-lg transition-all cursor-pointer shadow-xs flex items-center gap-1 whitespace-nowrap"
              >
                <Check className="w-3 h-3" />
                <span>Save</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleAllowAll}
                className="px-3 sm:px-3.5 py-1.5 text-[11px] font-bold text-white bg-blue-600 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 active:scale-95 rounded-lg transition-all cursor-pointer shadow-xs flex items-center gap-1 whitespace-nowrap"
              >
                <Check className="w-3 h-3" />
                <span>Allow All</span>
              </button>
            )}
          </div>
        </div>

      </div>
    </aside>
  );
};

export default CookieConsentBar;
