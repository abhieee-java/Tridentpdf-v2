import React, { useState, useEffect } from 'react';
import {
  Cookie,
  ShieldCheck,
  Check,
  X,
  Sliders,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  ExternalLink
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
        }, 800);
        return () => clearTimeout(timer);
      } else {
        const current = getDpdpConsentPreferences();
        setAllowPreferences(current.localSessionPreferences ?? true);
        setAllowTelemetry(current.clarityAnalytics === true);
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
        clarityAnalytics: prefs.telemetry,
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
      aria-label="Cookie and Privacy Preferences"
      className="fixed bottom-3 left-3 right-3 sm:left-auto sm:right-6 sm:bottom-6 sm:w-[380px] z-50 transition-all duration-300 ease-out pointer-events-auto"
      style={{ contain: 'layout paint' }}
    >
      <div className="bg-white/95 dark:bg-[#0e0e16]/95 backdrop-blur-2xl border border-zinc-200/90 dark:border-zinc-800/90 shadow-[0_20px_50px_rgba(0,0,0,0.2)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.6)] rounded-3xl p-5 sm:p-6 text-slate-900 dark:text-zinc-100 flex flex-col gap-4 max-h-[88vh] overflow-y-auto">
        
        {/* Top Header: Icon + Title + Close Button */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-zinc-800 text-blue-600 dark:text-cyan-400 border border-blue-100 dark:border-zinc-700/80 flex items-center justify-center shrink-0 shadow-2xs">
              <Cookie className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-slate-900 dark:text-white tracking-tight leading-tight">
                Privacy &amp; Cookies
              </h3>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                  Zero Server Uploads
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleAllowEssentialOnly}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:text-zinc-500 dark:hover:text-zinc-200 rounded-full hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
            title="Accept essential only and close"
            aria-label="Close and keep essential cookies only"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Minimal Text: Clear and Reassuring */}
        <p className="text-xs text-slate-600 dark:text-zinc-300 leading-relaxed">
          Your documents are processed <strong>100% locally in device RAM</strong> via WebAssembly. Nothing is ever saved or uploaded to servers. Choose your cookie preferences:
        </p>

        {/* Expanded 3 Category Options */}
        {isExpanded && (
          <div className="space-y-2.5 pt-1 border-t border-slate-100 dark:border-zinc-800/80 animate-in fade-in duration-200">
            {/* Category 1: Essential Local Processing (Always Active) */}
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-zinc-900/60 border border-slate-200/70 dark:border-zinc-800 flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-xs text-slate-900 dark:text-white">
                    1. Essential Storage
                  </span>
                  <span className="text-[9px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/80 px-1.5 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800/50">
                    Always Active
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1 leading-snug">
                  Core client-side WebAssembly execution, cryptographic signatures, and memory cleanup.
                </p>
              </div>
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            </div>

            {/* Category 2: Preferences & Theme */}
            <label className="p-3 rounded-2xl bg-slate-50 dark:bg-zinc-900/60 border border-slate-200/70 dark:border-zinc-800 flex items-start justify-between gap-3 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-zinc-800/50 transition-colors">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-xs text-slate-900 dark:text-white">
                    2. Preferences &amp; Theme
                  </span>
                  <span className="text-[9px] font-medium text-blue-700 dark:text-cyan-400 bg-blue-50 dark:bg-blue-950/80 px-1.5 py-0.5 rounded-md border border-blue-200 dark:border-blue-800/50">
                    Functional
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1 leading-snug">
                  Remembers Dark/Light theme mode, recent tools, and document zoom settings in local storage.
                </p>
              </div>
              <input
                type="checkbox"
                checked={allowPreferences}
                onChange={(e) => setAllowPreferences(e.target.checked)}
                className="w-5 h-5 rounded-md text-blue-600 dark:text-cyan-400 focus:ring-blue-500 mt-0.5 cursor-pointer shrink-0"
              />
            </label>

            {/* Category 3: Anonymous Diagnostics */}
            <label className="p-3 rounded-2xl bg-slate-50 dark:bg-zinc-900/60 border border-slate-200/70 dark:border-zinc-800 flex items-start justify-between gap-3 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-zinc-800/50 transition-colors">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-xs text-slate-900 dark:text-white">
                    3. Diagnostics and Microsoft Clarity
                  </span>
                  <span className="text-[9px] font-medium text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/80 px-1.5 py-0.5 rounded-md border border-amber-200 dark:border-amber-800/50">
                    Diagnostics
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1 leading-snug">
                  Allow local error diagnostics and Microsoft Clarity usage analytics, including session recordings.
                </p>
              </div>
              <input
                type="checkbox"
                checked={allowTelemetry}
                onChange={(e) => setAllowTelemetry(e.target.checked)}
                className="w-5 h-5 rounded-md text-blue-600 dark:text-cyan-400 focus:ring-blue-500 mt-0.5 cursor-pointer shrink-0"
              />
            </label>
          </div>
        )}

        {/* Big Vertical Options: Standard Modern App Stack */}
        <div className="flex flex-col gap-2.5 w-full pt-1">
          {isExpanded ? (
            <>
              {/* Save Custom Choices */}
              <button
                type="button"
                onClick={handleSaveCustomChoices}
                className="w-full h-11 sm:h-12 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 dark:bg-cyan-600 dark:hover:bg-cyan-500 active:scale-[0.98] rounded-2xl transition-all cursor-pointer shadow-md flex items-center justify-center gap-2"
              >
                <Check className="w-4 h-4" />
                <span>Save Preferences</span>
              </button>

              {/* Allow Essential Only */}
              <button
                type="button"
                onClick={handleAllowEssentialOnly}
                className="w-full h-11 sm:h-12 text-sm font-semibold text-slate-800 dark:text-zinc-100 bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 border border-slate-200/80 dark:border-zinc-700 active:scale-[0.98] rounded-2xl transition-all cursor-pointer flex items-center justify-center"
              >
                <span>Allow Essential Only</span>
              </button>

              {/* Collapse details */}
              <button
                type="button"
                onClick={() => setIsExpanded(false)}
                className="w-full h-9 text-xs font-medium text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-white transition-colors cursor-pointer flex items-center justify-center gap-1"
              >
                <span>Hide Options</span>
                <ChevronUp className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            <>
              {/* 1. Primary Big Button: Accept All */}
              <button
                type="button"
                onClick={handleAllowAll}
                className="w-full h-11 sm:h-12 text-sm font-bold text-white bg-slate-900 hover:bg-black dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-100 active:scale-[0.98] rounded-2xl transition-all cursor-pointer shadow-md flex items-center justify-center gap-2"
              >
                <Check className="w-4 h-4" />
                <span>Accept All</span>
              </button>

              {/* 2. Secondary Big Button: Allow Essential Only */}
              <button
                type="button"
                onClick={handleAllowEssentialOnly}
                className="w-full h-11 sm:h-12 text-sm font-semibold text-slate-800 dark:text-zinc-100 bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 border border-slate-200/80 dark:border-zinc-700 active:scale-[0.98] rounded-2xl transition-all cursor-pointer flex items-center justify-center"
              >
                <span>Allow Essential Only</span>
              </button>

              {/* 3. Tertiary Manage Button: Customize (3 Options) */}
              <button
                type="button"
                onClick={() => setIsExpanded(true)}
                className="w-full h-9 text-xs font-semibold text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-zinc-800/40 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Manage Preferences (3 Options)</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>

        {/* Minimal Footer Links */}
        <div className="flex items-center justify-center gap-2 text-[11px] text-slate-400 dark:text-zinc-500 pt-1 border-t border-slate-100 dark:border-zinc-800/70">
          <button
            type="button"
            onClick={() => onOpenComplianceCenter('notice')}
            className="hover:text-blue-600 dark:hover:text-cyan-400 hover:underline cursor-pointer"
          >
            Privacy Policy
          </button>
          <span>&bull;</span>
          <button
            type="button"
            onClick={() => onOpenComplianceCenter('rights')}
            className="hover:text-blue-600 dark:hover:text-cyan-400 hover:underline cursor-pointer"
          >
            S&amp;P Security
          </button>
          <span>&bull;</span>
          <button
            type="button"
            onClick={() => onOpenComplianceCenter('notice')}
            className="hover:text-blue-600 dark:hover:text-cyan-400 hover:underline cursor-pointer"
          >
            DPDP Notice
          </button>
        </div>

      </div>
    </aside>
  );
};

export default CookieConsentBar;
