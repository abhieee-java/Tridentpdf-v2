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
  Sparkles,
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
    // Check if user has already recorded preferences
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
      // 1. Persist to cookie
      const consentType = prefs.preferences && prefs.telemetry ? 'all' : (prefs.preferences ? 'preferences' : 'essential');
      document.cookie = `trident_cookie_consent=${consentType}; path=/; max-age=31536000; SameSite=Lax`;

      // 2. Persist local cookie preference
      localStorage.setItem(
        COOKIE_STORAGE_KEY,
        JSON.stringify({
          essential: true,
          preferences: prefs.preferences,
          telemetry: prefs.telemetry,
          timestamp: new Date().toISOString(),
        })
      );

      // 3. Persist to DPDP compliance system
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
      aria-label="Cookie & Privacy Preferences Governance Bar"
      className="fixed bottom-3 right-3 left-3 sm:left-auto sm:max-w-2xl z-50 transition-all duration-300 ease-out"
      style={{ contain: 'layout paint' }}
    >
      <div className="bg-white/95 dark:bg-[#0c0c14]/95 backdrop-blur-2xl border border-zinc-200/90 dark:border-zinc-800/90 hover:border-zinc-300 dark:hover:border-zinc-700 shadow-2xl rounded-2xl p-4 sm:p-5 text-slate-900 dark:text-zinc-100 flex flex-col gap-3.5 transition-all">
        
        {/* Top Header: Badge, Heading & Close Button */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800/80 flex items-center justify-center shrink-0 shadow-xs">
              <Cookie className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-bold text-sm text-slate-900 dark:text-white tracking-tight">
                  Cookie &amp; Privacy Preferences
                </h3>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                  <ShieldCheck className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                  <span>Zero Server Uploads</span>
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                Full transparency under S&amp;P, Privacy Policy &amp; DPDP Act 2023.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleAllowEssentialOnly}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:text-zinc-500 dark:hover:text-zinc-200 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
            title="Accept essential only and close"
            aria-label="Accept essential only and close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Clear Guarantee Statement: NOTHING IS EVER SAVED OR UPLOADED */}
        <div className="p-2.5 sm:p-3 rounded-xl bg-slate-50 dark:bg-zinc-900/70 border border-slate-200/80 dark:border-zinc-800/80 text-xs text-slate-700 dark:text-zinc-300 space-y-1.5">
          <div className="flex items-start gap-2">
            <Lock className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong className="text-slate-900 dark:text-white font-semibold">
                Your documents are never saved, stored, or uploaded.
              </strong>{' '}
              All document operations run 100% locally inside your device RAM via WebAssembly. Files never touch any remote server and are wiped the instant you close or refresh this tab.
            </p>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-zinc-400 pl-6 leading-relaxed">
            We use strictly local browser cookies and device storage to operate. You have full control over the 3 storage categories below:
          </p>
        </div>

        {/* The 3 Cookie / Storage Categories (Expandable or Inline) */}
        {isExpanded && (
          <div className="space-y-2 pt-1 border-t border-slate-200 dark:border-zinc-800 animate-in fade-in duration-200">
            {/* Category 1: Essential Local Processing (Always Active) */}
            <div className="p-2.5 rounded-xl bg-slate-100/70 dark:bg-zinc-900/50 border border-slate-200/60 dark:border-zinc-800/60 flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-xs text-slate-900 dark:text-white">
                    1. Essential Storage &amp; WebAssembly
                  </span>
                  <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800/40">
                    Always Active
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
                  Required for client-side document rendering, in-browser cryptographic signatures, and execution security. Zero tracking.
                </p>
              </div>
              <div className="shrink-0 pt-0.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              </div>
            </div>

            {/* Category 2: Functional & Preferences (S&P) */}
            <label className="p-2.5 rounded-xl bg-slate-50 dark:bg-zinc-900/50 border border-slate-200/60 dark:border-zinc-800/60 flex items-start justify-between gap-3 cursor-pointer hover:bg-slate-100/80 dark:hover:bg-zinc-800/50 transition-colors">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-xs text-slate-900 dark:text-white">
                    2. Preferences &amp; Theme (S&amp;P)
                  </span>
                  <span className="text-[10px] font-medium text-blue-700 dark:text-cyan-400 bg-blue-50 dark:bg-blue-950/60 px-1.5 py-0.5 rounded-md border border-blue-200 dark:border-blue-800/40">
                    Functional
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
                  Saves your Dark/Light theme mode, recent tool shortcuts, and viewer zoom preferences in local browser storage.
                </p>
              </div>
              <input
                type="checkbox"
                checked={allowPreferences}
                onChange={(e) => setAllowPreferences(e.target.checked)}
                className="w-4 h-4 rounded text-blue-600 dark:text-cyan-400 focus:ring-blue-500 mt-1 cursor-pointer shrink-0"
              />
            </label>

            {/* Category 3: Anonymous Performance Telemetry */}
            <label className="p-2.5 rounded-xl bg-slate-50 dark:bg-zinc-900/50 border border-slate-200/60 dark:border-zinc-800/60 flex items-start justify-between gap-3 cursor-pointer hover:bg-slate-100/80 dark:hover:bg-zinc-800/50 transition-colors">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-xs text-slate-900 dark:text-white">
                    3. Anonymous Performance &amp; Crash Telemetry
                  </span>
                  <span className="text-[10px] font-medium text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 px-1.5 py-0.5 rounded-md border border-amber-200 dark:border-amber-800/40">
                    Diagnostics
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
                  Anonymous client crash reports to help us fix failed code chunks and improve stability. Zero personal or document data.
                </p>
              </div>
              <input
                type="checkbox"
                checked={allowTelemetry}
                onChange={(e) => setAllowTelemetry(e.target.checked)}
                className="w-4 h-4 rounded text-blue-600 dark:text-cyan-400 focus:ring-blue-500 mt-1 cursor-pointer shrink-0"
              />
            </label>
          </div>
        )}

        {/* Global Policy & S&P Links Hub */}
        <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-zinc-400 flex-wrap pt-0.5">
          <button
            type="button"
            onClick={() => onOpenComplianceCenter('notice')}
            className="text-blue-600 dark:text-cyan-400 hover:underline font-semibold cursor-pointer inline-flex items-center gap-1"
          >
            <span>Privacy Policy</span>
            <ExternalLink className="w-2.5 h-2.5" />
          </button>
          <span>&bull;</span>
          <button
            type="button"
            onClick={() => onOpenComplianceCenter('rights')}
            className="text-blue-600 dark:text-cyan-400 hover:underline font-semibold cursor-pointer inline-flex items-center gap-1"
          >
            <span>S&amp;P (Security &amp; Privacy)</span>
            <ExternalLink className="w-2.5 h-2.5" />
          </button>
          <span>&bull;</span>
          <button
            type="button"
            onClick={() => onOpenComplianceCenter('notice')}
            className="text-blue-600 dark:text-cyan-400 hover:underline font-semibold cursor-pointer inline-flex items-center gap-1"
          >
            <span>DPDP Statutory Notice</span>
            <ExternalLink className="w-2.5 h-2.5" />
          </button>
          <span>&bull;</span>
          <button
            type="button"
            onClick={() => onOpenComplianceCenter('grievance')}
            className="text-blue-600 dark:text-cyan-400 hover:underline font-semibold cursor-pointer inline-flex items-center gap-1"
          >
            <span>DPO Desk</span>
            <ExternalLink className="w-2.5 h-2.5" />
          </button>
        </div>

        {/* Action Controls: Allow Essential Only, Customize, Allow All */}
        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1.5"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>{isExpanded ? 'Hide Options' : 'Customize (3 Options)'}</span>
            {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>

          <div className="flex items-center gap-2">
            {/* Primary Action 1: ALLOW ESSENTIAL ONLY */}
            <button
              type="button"
              onClick={handleAllowEssentialOnly}
              className="flex-1 sm:flex-initial px-3.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-zinc-200 hover:text-slate-900 dark:hover:text-white bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 border border-slate-300/80 dark:border-zinc-700 rounded-xl transition-all cursor-pointer text-center"
              title="Reject all optional cookies and allow only strictly essential processing"
            >
              Allow Essential Only
            </button>

            {/* Primary Action 2: ALLOW ALL / SAVE CHOICES */}
            {isExpanded ? (
              <button
                type="button"
                onClick={handleSaveCustomChoices}
                className="flex-1 sm:flex-initial px-4 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 dark:bg-cyan-600 dark:hover:bg-cyan-500 active:scale-95 rounded-xl transition-all cursor-pointer shadow-xs flex items-center justify-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Save Choices</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleAllowAll}
                className="flex-1 sm:flex-initial px-4 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 active:scale-95 rounded-xl transition-all cursor-pointer shadow-xs flex items-center justify-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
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
