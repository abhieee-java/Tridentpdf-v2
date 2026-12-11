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
import { GlassButton } from '@/components/liquid-glass';
import { Switch } from '@/components/liquid-glass/controls/Switch';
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
      <div className="bg-white/95 dark:bg-[#1C1C1E]/95 backdrop-blur-2xl border border-black/[0.08] dark:border-white/[0.10] shadow-md rounded-3xl p-5 sm:p-6 text-[#1D1D1F] dark:text-[#F5F5F7] flex flex-col gap-4 max-h-[88vh] overflow-y-auto">
        
        {/* Top Header: Icon + Title + Close Button */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 text-[#0071E3] dark:text-[#0A84FF] flex items-center justify-center shrink-0">
              <Cookie className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-base text-[#1D1D1F] dark:text-[#F5F5F7] tracking-tight leading-tight">
                Privacy &amp; Cookies
              </h3>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                  Choose privacy preferences
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleAllowEssentialOnly}
            className="p-1.5 text-[#8E8E93] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] rounded-full hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors cursor-pointer shrink-0"
            title="Accept essential only and close"
            aria-label="Close and keep essential cookies only"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Minimal Text: Clear and Reassuring */}
        <p className="text-xs text-[#6E6E73] dark:text-[#98989D] leading-relaxed">
          Accept all to allow Microsoft Clarity usage analytics and session recordings. You can also use the PDF tools with essential cookies only.
        </p>

        {/* Expanded 3 Category Options */}
        {isExpanded && (
          <div className="space-y-2.5 pt-1 border-t border-black/[0.08] dark:border-white/[0.08] animate-in fade-in duration-200">
            {/* Category 1: Essential Local Processing (Always Active) */}
            <div className="p-3 rounded-2xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-xs text-[#1D1D1F] dark:text-[#F5F5F7]">
                    1. Essential Storage
                  </span>
                  <span className="text-[9px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 dark:bg-emerald-500/15 px-1.5 py-0.5 rounded-md border border-emerald-500/25">
                    Always Active
                  </span>
                </div>
                <p className="text-[11px] text-[#6E6E73] dark:text-[#98989D] mt-1 leading-snug">
                  Core client-side WebAssembly execution, cryptographic signatures, and memory cleanup.
                </p>
              </div>
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            </div>

            {/* Category 2: Preferences & Theme */}
            <div className="p-3 rounded-2xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[9px] font-medium text-[#0071E3] dark:text-[#0A84FF] bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 px-1.5 py-0.5 rounded-md">
                  Functional
                </span>
              </div>
              <Switch
                size="sm"
                color="#0071E3"
                labelSide="left"
                label="2. Preferences & Theme"
                description="Remembers Dark/Light theme mode, recent tools, and document zoom settings in local storage."
                checked={allowPreferences}
                onChange={setAllowPreferences}
              />
            </div>

            {/* Category 3: Anonymous Diagnostics */}
            <div className="p-3 rounded-2xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[9px] font-medium text-amber-700 dark:text-amber-400 bg-amber-500/10 dark:bg-amber-500/15 px-1.5 py-0.5 rounded-md border border-amber-500/25">
                  Diagnostics
                </span>
              </div>
              <Switch
                size="sm"
                color="#0071E3"
                labelSide="left"
                label="3. Diagnostics and Microsoft Clarity"
                description="Allow local error diagnostics and Microsoft Clarity usage analytics, including session recordings."
                checked={allowTelemetry}
                onChange={setAllowTelemetry}
              />
            </div>
          </div>
        )}

        {/* Big Vertical Options: Standard Modern App Stack */}
        <div className="flex flex-col gap-2.5 w-full pt-1">
          {isExpanded ? (
            <>
              {/* Save Custom Choices */}
              <GlassButton
                material="tinted"
                size="lg"
                onClick={handleSaveCustomChoices}
                className="w-full font-semibold text-white bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#1E8EFF] rounded-2xl"
              >
                <Check className="w-4 h-4" />
                <span>Save Preferences</span>
              </GlassButton>

              {/* Allow Essential Only */}
              <GlassButton
                material="tinted"
                size="lg"
                onClick={handleAllowEssentialOnly}
                className="w-full font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] bg-black/[0.05] hover:bg-black/[0.08] dark:bg-white/[0.09] dark:hover:bg-white/[0.14] rounded-2xl"
              >
                <span>Allow Essential Only</span>
              </GlassButton>

              {/* Collapse details */}
              <button
                type="button"
                onClick={() => setIsExpanded(false)}
                className="w-full h-9 text-xs font-medium text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] transition-colors cursor-pointer flex items-center justify-center gap-1"
              >
                <span>Hide Options</span>
                <ChevronUp className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            <>
              {/* 1. Primary Big Button: Accept All */}
              <GlassButton
                material="tinted"
                size="lg"
                onClick={handleAllowAll}
                className="w-full font-semibold text-white bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#1E8EFF] rounded-2xl"
              >
                <Check className="w-4 h-4" />
                <span>Accept All</span>
              </GlassButton>

              {/* 2. Secondary Big Button: Allow Essential Only */}
              <GlassButton
                material="tinted"
                size="lg"
                onClick={handleAllowEssentialOnly}
                className="w-full font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] bg-black/[0.05] hover:bg-black/[0.08] dark:bg-white/[0.09] dark:hover:bg-white/[0.14] rounded-2xl"
              >
                <span>Allow Essential Only</span>
              </GlassButton>

              {/* 3. Tertiary Manage Button: Customize (3 Options) */}
              <button
                type="button"
                onClick={() => setIsExpanded(true)}
                className="w-full h-9 text-xs font-semibold text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Manage Preferences (3 Options)</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>

        {/* Minimal Footer Links */}
        <div className="flex items-center justify-center gap-2 text-[11px] text-[#8E8E93] dark:text-[#98989D] pt-1 border-t border-black/[0.08] dark:border-white/[0.08]">
          <button
            type="button"
            onClick={() => onOpenComplianceCenter('notice')}
            className="hover:text-[#0071E3] dark:hover:text-[#0A84FF] hover:underline cursor-pointer"
          >
            Privacy Policy
          </button>
          <span>&bull;</span>
          <button
            type="button"
            onClick={() => onOpenComplianceCenter('rights')}
            className="hover:text-[#0071E3] dark:hover:text-[#0A84FF] hover:underline cursor-pointer"
          >
            S&amp;P Security
          </button>
          <span>&bull;</span>
          <button
            type="button"
            onClick={() => onOpenComplianceCenter('notice')}
            className="hover:text-[#0071E3] dark:hover:text-[#0A84FF] hover:underline cursor-pointer"
          >
            DPDP Notice
          </button>
        </div>

      </div>
    </aside>
  );
};

export default CookieConsentBar;
