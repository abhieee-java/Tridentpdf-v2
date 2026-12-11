import React, { useState, useEffect } from 'react';
import {
  GlassButton,
  GlassTabs,
} from '@/components/liquid-glass';
import {
  GlassDialog,
  GlassDialogContent,
  GlassDialogTitle,
  GlassDialogFooter,
  GlassDialogClose,
} from '@/components/liquid-glass/glass-dialog';
import { GlassInput } from '@/components/liquid-glass/glass-input';
import { GlassSelect } from '@/components/liquid-glass/glass-select';
import { Switch } from '@/components/liquid-glass/controls/Switch';
import { Checkbox } from '@/components/liquid-glass/controls/Checkbox';
import {
  ShieldCheck,
  Lock,
  FileText,
  UserCheck,
  AlertTriangle,
  Download,
  Trash2,
  CheckCircle2,
  X,
  ExternalLink,
  RefreshCw,
  Mail,
  Building,
  Clock,
  Send,
  Globe,
  HelpCircle,
  Printer,
  ChevronRight,
  ShieldAlert,
  Sparkles,
  Check
} from 'lucide-react';
import {
  DPDP_CONSTANTS,
  DPDP_NOTICE_TEXT,
  DPDP_SUPPORTED_LANGUAGES,
  DpdpLanguageCode,
  DpdpConsentPreferences,
  DataPrincipalNominee,
  DpdpGrievanceTicket,
  ChildProtectionRecord,
  getDpdpConsentPreferences,
  saveDpdpConsentPreferences,
  executeDpdpErasureAndRevocation,
  generateDataPrincipalExport,
  saveNomineeRecord,
  getNomineeRecord,
  removeNomineeRecord,
  fileGrievanceTicket,
  getGrievanceTickets,
  saveChildProtectionRecord,
  getChildProtectionRecord,
  openPrintableDataPrincipalCertificate,
} from '../utils/dpdpCompliance';

interface DpdpComplianceModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTab?: 'notice' | 'rights' | 'consent' | 'grievance' | 'nomination' | 'children';
}

export const DpdpComplianceModal: React.FC<DpdpComplianceModalProps> = ({
  isOpen,
  onClose,
  defaultTab = 'notice',
}) => {
  const [activeTab, setActiveTab] = useState<'notice' | 'rights' | 'consent' | 'grievance' | 'nomination' | 'children'>(defaultTab);
  const [language, setLanguage] = useState<DpdpLanguageCode>('en');
  const [prefs, setPrefs] = useState<DpdpConsentPreferences>(getDpdpConsentPreferences());
  const [nominee, setNominee] = useState<DataPrincipalNominee>(() => getNomineeRecord() || {
    nomineeName: '',
    relationship: 'Family Member',
    contactEmail: '',
    contactPhone: '',
    dateRecorded: '',
    notes: '',
  });
  const [hasExistingNominee, setHasExistingNominee] = useState(false);
  const [nomineeSaved, setNomineeSaved] = useState(false);

  // Child protection state (Section 9)
  const [childRecord, setChildRecord] = useState<ChildProtectionRecord>(() => getChildProtectionRecord() || {
    isMinor: false,
    parentalConsentGiven: true,
  });
  const [parentName, setParentName] = useState('');
  const [parentEmail, setParentEmail] = useState('');
  const [parentalConsentAffirmed, setParentalConsentAffirmed] = useState(false);
  const [childSavedSuccess, setChildSavedSuccess] = useState(false);

  // Grievance form state
  const [grievanceCategory, setGrievanceCategory] = useState<DpdpGrievanceTicket['category']>('access');
  const [grievanceDesc, setGrievanceDesc] = useState('');
  const [grievanceEmail, setGrievanceEmail] = useState('');
  const [activeTicket, setActiveTicket] = useState<DpdpGrievanceTicket | null>(null);
  const [ticketsList, setTicketsList] = useState<DpdpGrievanceTicket[]>([]);

  // Local storage audit state
  const [storageItemsCount, setStorageItemsCount] = useState(0);
  const [isPurging, setIsPurging] = useState(false);
  const [purgeSuccess, setPurgeSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setPrefs(getDpdpConsentPreferences());
      setTicketsList(getGrievanceTickets());
      const existingNominee = getNomineeRecord();
      if (existingNominee) {
        setNominee(existingNominee);
        setHasExistingNominee(true);
      } else {
        setHasExistingNominee(false);
      }
      const existingChild = getChildProtectionRecord();
      if (existingChild) {
        setChildRecord(existingChild);
        if (existingChild.parentGuardianName) setParentName(existingChild.parentGuardianName);
        if (existingChild.parentGuardianEmail) setParentEmail(existingChild.parentGuardianEmail);
        setParentalConsentAffirmed(existingChild.parentalConsentGiven);
      }
      try {
        setStorageItemsCount(localStorage.length);
      } catch {
        setStorageItemsCount(0);
      }
      setPurgeSuccess(null);
    }
  }, [isOpen]);

  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);

  const tabOptions = [
    { value: 'notice' as const, label: 'Notice (Sec. 5)', icon: <FileText className="w-3.5 h-3.5" /> },
    { value: 'rights' as const, label: 'Principal Rights (Sec. 11-12)', icon: <UserCheck className="w-3.5 h-3.5" /> },
    { value: 'consent' as const, label: 'Consent Manager (Sec. 6)', icon: <Lock className="w-3.5 h-3.5" /> },
    { value: 'grievance' as const, label: 'Privacy support', icon: <Mail className="w-3.5 h-3.5" /> },
    { value: 'nomination' as const, label: 'Nomination (Sec. 14)', icon: <Building className="w-3.5 h-3.5" /> },
    { value: 'children' as const, label: 'Child Protection (Sec. 9)', icon: <HelpCircle className="w-3.5 h-3.5" /> },
  ];

  const grievanceOptions = [
    { value: 'access', label: 'Access Request (Section 11)' },
    { value: 'erasure', label: 'Erasure / Deletion (Section 12)' },
    { value: 'correction', label: 'Correction / Updating (Section 12)' },
    { value: 'nomination', label: 'Nominee Inquiries (Section 14)' },
    { value: 'child_data', label: 'Child Privacy Inquiries (Section 9)' },
    { value: 'breach_inquiry', label: 'Security Safeguard Inquiry (Section 8)' },
    { value: 'general', label: 'General DPDP Compliance Inquiry' },
  ];

  const relationshipOptions = [
    { value: 'Spouse', label: 'Spouse' },
    { value: 'Child', label: 'Child' },
    { value: 'Parent', label: 'Parent' },
    { value: 'Sibling', label: 'Sibling' },
    { value: 'Legal Heir / Authorized Agent', label: 'Legal Heir / Authorized Agent' },
    { value: 'Other', label: 'Other' },
  ];

  const handleTogglePref = (key: keyof DpdpConsentPreferences) => {
    if (key === 'essentialLocalProcessing') return; // Cannot disable essential WASM
    const updated = saveDpdpConsentPreferences({
      [key]: !prefs[key],
    });
    setPrefs(updated);
  };

  const handleSaveNominee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nominee.nomineeName || !nominee.contactEmail) return;
    const toSave: DataPrincipalNominee = {
      ...nominee,
      dateRecorded: new Date().toISOString(),
    };
    saveNomineeRecord(toSave);
    setNominee(toSave);
    setHasExistingNominee(true);
    setNomineeSaved(true);
    setTimeout(() => setNomineeSaved(false), 3000);
  };

  const handleRemoveNominee = () => {
    removeNomineeRecord();
    setNominee({
      nomineeName: '',
      relationship: 'Family Member',
      contactEmail: '',
      contactPhone: '',
      dateRecorded: '',
      notes: '',
    });
    setHasExistingNominee(false);
  };

  const handleSaveChildProtection = (e: React.FormEvent) => {
    e.preventDefault();
    const updated: ChildProtectionRecord = {
      isMinor: childRecord.isMinor,
      parentGuardianName: parentName,
      parentGuardianEmail: parentEmail,
      parentalConsentGiven: parentalConsentAffirmed,
      verificationTimestamp: new Date().toISOString(),
    };
    saveChildProtectionRecord(updated);
    setChildRecord(updated);
    setChildSavedSuccess(true);
    setTimeout(() => setChildSavedSuccess(false), 3000);
  };

  const handleFileGrievance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grievanceDesc || !grievanceEmail) return;
    const ticket = fileGrievanceTicket(grievanceCategory, grievanceDesc, grievanceEmail);
    setActiveTicket(ticket);
    setTicketsList(getGrievanceTickets());
    setGrievanceDesc('');

    // Asynchronously notify server DPO desk endpoint
    try {
      await fetch('/api/dpdp/grievance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: grievanceCategory,
          description: ticket.description,
          contactEmail: ticket.contactEmail,
          dataPrincipalId: prefs.dataPrincipalId,
        }),
      });
    } catch {
      // Local ticket is already safely preserved in client storage
    }
  };

  const handleDownloadAudit = () => {
    const data = generateDataPrincipalExport();
    const jsonStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(data, null, 2));
    const dlAnchor = document.createElement('a');
    dlAnchor.setAttribute('href', jsonStr);
    dlAnchor.setAttribute('download', `DPDP_Data_Principal_Summary_${prefs.dataPrincipalId}.json`);
    document.body.appendChild(dlAnchor);
    dlAnchor.click();
    dlAnchor.remove();
  };

  const handleExecuteErasure = async () => {
    setIsPurging(true);
    const res = await executeDpdpErasureAndRevocation();
    setIsPurging(false);
    setPurgeSuccess(res.message);
    setStorageItemsCount(0);
    setPrefs(getDpdpConsentPreferences());
    setHasExistingNominee(false);
  };

  const notice = DPDP_NOTICE_TEXT[language] || DPDP_NOTICE_TEXT.en;

  return (
    <GlassDialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <GlassDialogContent
        aria-label="Privacy and data controls"
        className="w-[min(56rem,calc(100%-2rem))] max-h-[92vh] text-[#111827] dark:text-zinc-200 p-0! gap-0!"
      >
        {/* MODAL HEADER */}
        <div className="p-4 sm:p-6 bg-[#F5F5F7]/80 dark:bg-[#1C1C1E]/80 border-b border-black/[0.08] dark:border-white/[0.10] flex items-start justify-between gap-3 shrink-0 rounded-t-[38px]">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-emerald-600 flex items-center justify-center text-white shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <GlassDialogTitle className="text-base sm:text-lg font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] tracking-tight">
                  Privacy and data controls
                </GlassDialogTitle>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-medium uppercase bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                  Act No. 22 of 2023
                </span>
              </div>
              <p className="text-xs text-[#6E6E73] dark:text-[#98989D] mt-0.5">
                Privacy information and browser records &bull; No legal certification
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <GlassButton
              type="button"
              material="tinted"
              size="sm"
              pull={false}
              onClick={onClose}
              className="bg-black/[0.05] dark:bg-white/[0.09] text-[#1D1D1F] dark:text-[#F5F5F7] px-2.5"
              aria-label="Close privacy controls"
            >
              <X className="w-4 h-4" />
            </GlassButton>
          </div>
        </div>

        {/* NAVIGATION TABS */}
        <div className="overflow-x-auto px-4 sm:px-6 py-2 bg-[#F5F5F7]/50 dark:bg-[#141416]/70 border-b border-black/[0.08] dark:border-white/[0.10] shrink-0 no-scrollbar">
          <GlassTabs<'notice' | 'rights' | 'consent' | 'grievance' | 'nomination' | 'children'>
            aria-label="Privacy and data control sections"
            size="sm"
            options={tabOptions}
            value={activeTab}
            onValueChange={setActiveTab}
          />
        </div>

        {/* TAB CONTENTS (SCROLLABLE BODY) */}
        <div className="p-4 sm:p-6 min-h-0 flex-1 overflow-y-auto space-y-6 text-xs sm:text-sm">
          
          {/* TAB 1: SECTION 5 STATUTORY NOTICE */}
          {activeTab === 'notice' && (
            <div className="space-y-5 animate-in fade-in duration-200">
              {/* Language Selection Header (8th Schedule of Indian Constitution) */}
              <div className="p-3.5 rounded-2xl bg-[#F5F5F7] dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  <Globe className="w-4 h-4 text-[#0071E3] dark:text-[#0A84FF] shrink-0" />
                  <span>Section 5(3) Multilingual Notice Access:</span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {DPDP_SUPPORTED_LANGUAGES.map((lang) => (
                    <GlassButton
                      key={lang.code}
                      type="button"
                      material="tinted"
                      size="sm"
                      pull={false}
                      onClick={() => setLanguage(lang.code)}
                      className={`text-xs font-semibold ${
                        language === lang.code
                          ? 'bg-[#0071E3] dark:bg-[#0A84FF] text-white'
                          : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#48484A] dark:text-[#AEAEB2]'
                      }`}
                    >
                      {lang.nativeLabel}
                    </GlassButton>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#0071E3]/[0.06] dark:bg-[#0A84FF]/[0.10] border border-[#0071E3]/15 dark:border-[#0A84FF]/20 space-y-1">
                <h3 className="text-sm sm:text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>{notice.title}</span>
                </h3>
                <p className="text-xs text-[#6E6E73] dark:text-[#AEAEB2]">
                  {notice.subtitle}
                </p>
              </div>

              {/* Technical Privacy-by-Design Callout */}
              <div className="p-4 rounded-2xl bg-emerald-500/[0.06] dark:bg-emerald-500/[0.08] border border-emerald-500/20 flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                  <Lock className="w-4 h-4" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider">
                    Local and remote processing
                  </h4>
                  <p className="text-xs text-[#1D1D1F] dark:text-[#AEAEB2] leading-relaxed">
                    Many PDF tools run in your browser. AI requests send extracted text to a server and AI provider; optional remote OCR sends page images, and webpage rendering sends URLs to a remote service. Active documents may be cached locally in IndexedDB. Provider retention is not independently verified.
                  </p>
                </div>
              </div>

              {/* Itemized Notice Breakdown */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {notice.items.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl bg-[#F5F5F7] dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.08] hover:border-[#0071E3]/40 dark:hover:border-white/[0.16] transition-colors space-y-1.5"
                  >
                    <h5 className="font-semibold text-[#0071E3] dark:text-[#0A84FF] text-xs sm:text-sm">
                      {item.title}
                    </h5>
                    <p className="text-xs text-[#6E6E73] dark:text-[#98989D] leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                ))}
              </div>

              {/* Statutory Fiduciary Metadata Footer */}
              <div className="p-3.5 rounded-xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] text-[11px] text-[#6E6E73] dark:text-[#98989D] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span>Service: <strong className="text-[#1D1D1F] dark:text-[#F5F5F7]">{DPDP_CONSTANTS.DATA_FIDUCIARY}</strong></span>
                <span>Jurisdiction: <strong className="text-[#1D1D1F] dark:text-[#F5F5F7]">{DPDP_CONSTANTS.JURISDICTION}</strong></span>
              </div>
            </div>
          )}

          {/* TAB 2: DATA PRINCIPAL RIGHTS PORTAL (SECTIONS 11 & 12) */}
          {activeTab === 'rights' && (
            <div className="space-y-5 animate-in fade-in duration-200">
              <div>
                <h3 className="text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">Data Principal Rights Portal</h3>
                <p className="text-xs text-[#6E6E73] dark:text-[#98989D] mt-0.5">
                  Exercise your statutory rights under Section 11 (Access & Information) and Section 12 (Correction & Erasure) of the DPDP Act, 2023.
                </p>
              </div>

              {/* Status & Storage Audit Card */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-4 rounded-2xl bg-[#F5F5F7] dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.08] space-y-1">
                  <span className="text-[11px] text-[#6E6E73] dark:text-[#98989D] font-semibold uppercase tracking-wider">Your Principal ID</span>
                  <p className="text-xs sm:text-sm font-mono font-semibold text-[#0071E3] dark:text-[#0A84FF] truncate">
                    {prefs.dataPrincipalId}
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-[#F5F5F7] dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.08] space-y-1">
                  <span className="text-[11px] text-[#6E6E73] dark:text-[#98989D] font-semibold uppercase tracking-wider">Local Storage Items</span>
                  <p className="text-xs sm:text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] tabular-nums">
                    {storageItemsCount} records stored
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-[#F5F5F7] dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.08] space-y-1">
                  <span className="text-[11px] text-[#6E6E73] dark:text-[#98989D] font-semibold uppercase tracking-wider">Cloud Server Storage</span>
                  <p className="text-xs sm:text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                    Remote retention not verified
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* Right to Access (JSON Export) */}
                <div className="p-4 rounded-2xl bg-[#F5F5F7] dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.08] flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 text-[#0071E3] dark:text-[#0A84FF] flex items-center justify-center shrink-0">
                        <Download className="w-4 h-4" />
                      </div>
                      <h4 className="text-xs sm:text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                        Right to Access (Sec. 11)
                      </h4>
                    </div>
                    <p className="text-xs text-[#6E6E73] dark:text-[#98989D] leading-relaxed">
                      Download a machine-readable JSON digest summarizing all active local preferences, consent tokens, and identifiers.
                    </p>
                  </div>

                  <GlassButton
                    type="button"
                    material="tinted"
                    size="md"
                    pull={false}
                    onClick={handleDownloadAudit}
                    icon={<Download className="w-4 h-4" />}
                    className="w-full bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#1E8EFF] text-white font-semibold text-xs"
                  >
                    Download JSON Summary
                  </GlassButton>
                </div>

                {/* Printable Certificate */}
                <div className="p-4 rounded-2xl bg-[#F5F5F7] dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.08] flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                        <Printer className="w-4 h-4" />
                      </div>
                      <h4 className="text-xs sm:text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                        Local privacy summary
                      </h4>
                    </div>
                    <p className="text-xs text-[#6E6E73] dark:text-[#98989D] leading-relaxed">
                      Print a self-generated summary of browser preferences. It is not an official certificate or evidence of legal compliance.
                    </p>
                  </div>

                  <GlassButton
                    type="button"
                    material="tinted"
                    size="md"
                    pull={false}
                    onClick={openPrintableDataPrincipalCertificate}
                    icon={<Printer className="w-4 h-4" />}
                    className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs"
                  >
                    Print summary
                  </GlassButton>
                </div>

                {/* Right to Erasure / Revocation */}
                <div className="p-4 rounded-2xl bg-rose-500/[0.06] dark:bg-rose-500/[0.08] border border-rose-500/20 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-rose-500/12 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                        <Trash2 className="w-4 h-4" />
                      </div>
                      <h4 className="text-xs sm:text-sm font-semibold text-rose-700 dark:text-rose-300">
                        Right to Erasure (Sec. 12)
                      </h4>
                    </div>
                    <p className="text-xs text-[#6E6E73] dark:text-[#98989D] leading-relaxed">
                      Request cleanup of supported local browser records. Downloaded files and remote records are not deleted.
                    </p>
                  </div>

                  <GlassButton
                    type="button"
                    material="tinted"
                    size="md"
                    pull={false}
                    disabled={isPurging}
                    onClick={handleExecuteErasure}
                    icon={<Trash2 className="w-4 h-4" />}
                    className="w-full bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs"
                  >
                    {isPurging ? 'Purging Records...' : 'Execute Full Erasure'}
                  </GlassButton>
                </div>
              </div>

              {purgeSuccess && (
                <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2 animate-in fade-in duration-200">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>{purgeSuccess}</span>
                </div>
              )}

              {/* Personal Data Breach Safeguard Log (Section 8(6)) */}
              <div className="p-4 rounded-2xl bg-[#F5F5F7] dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.08] space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h4 className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] uppercase tracking-wider flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Security information</span>
                  </h4>
                  <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                    No independent security audit claimed
                  </span>
                </div>
                <p className="text-xs text-[#6E6E73] dark:text-[#98989D] leading-relaxed">
                  If you suspect a security or privacy issue, contact support. Local processing alone cannot establish that no incidents have occurred.
                </p>
              </div>
            </div>
          )}

          {/* TAB 3: CONSENT MANAGER (SECTION 6) */}
          {activeTab === 'consent' && (
            <div className="space-y-5 animate-in fade-in duration-200">
              <div>
                <h3 className="text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">Consent Management & Withdrawal</h3>
                <p className="text-xs text-[#6E6E73] dark:text-[#98989D] mt-0.5">
                  Under Section 6 of the DPDP Act 2023, consent must be free, specific, informed, unconditional, and unambiguous. You retain the absolute right to modify or withdraw consent at any time.
                </p>
              </div>

              <div className="space-y-3">
                {/* Essential Processing */}
                <div className="p-4 rounded-2xl bg-[#F5F5F7] dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.08] space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 text-[#0071E3] dark:text-[#0A84FF] border border-[#0071E3]/20 dark:border-[#0A84FF]/25">
                      Strictly Required
                    </span>
                  </div>
                  <Switch
                    checked={true}
                    disabled={true}
                    size="sm"
                    color="#0A84FF"
                    labelSide="left"
                    label="Essential Client-Side Execution (Non-Negotiable)"
                    description="Enables browser processing and storage. Some tools and supporting services require network requests."
                  />
                </div>

                {/* Session Preferences */}
                <div className="p-4 rounded-2xl bg-[#F5F5F7] dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.08]">
                  <Switch
                    checked={prefs.localSessionPreferences}
                    onChange={() => handleTogglePref('localSessionPreferences')}
                    size="sm"
                    color="#0A84FF"
                    labelSide="left"
                    label="Local Session & Tool Preferences"
                    description="Remembers your preferred color theme (Dark/Light), active tool category filter, and recent tool selections within your current browser."
                  />
                </div>

                {/* Webpage PDF Conversion Permission */}
                <div className="p-4 rounded-2xl bg-[#F5F5F7] dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.08]">
                  <Switch
                    checked={prefs.webpageRemoteRendering}
                    onChange={() => handleTogglePref('webpageRemoteRendering')}
                    size="sm"
                    color="#0A84FF"
                    labelSide="left"
                    label="Webpage → PDF Remote Rendering Permission"
                    description="Webpage rendering sends a public URL and settings to the server and configured rendering service."
                  />
                </div>

                {/* Local Crash Telemetry */}
                <div className="p-4 rounded-2xl bg-[#F5F5F7] dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.08]">
                  <Switch
                    checked={prefs.clientCrashTelemetry}
                    onChange={() => handleTogglePref('clientCrashTelemetry')}
                    size="sm"
                    color="#0A84FF"
                    labelSide="left"
                    label="Error diagnostics"
                    description="Error reports may be sent to the server for troubleshooting. This preference does not establish that every remote diagnostic is disabled."
                  />
                </div>
              </div>

              {/* Ease of Withdrawal Guarantee */}
              <div className="p-4 rounded-xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] text-xs text-[#6E6E73] dark:text-[#98989D] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <span className="leading-relaxed">
                  <strong className="text-[#1D1D1F] dark:text-[#F5F5F7]">Local controls:</strong> You can change preferences and request browser cleanup. Remote records and downloaded files are not erased.
                </span>
                <GlassButton
                  type="button"
                  material="tinted"
                  size="sm"
                  pull={false}
                  onClick={handleExecuteErasure}
                  className="bg-rose-500/12 text-rose-700 dark:text-rose-300 font-semibold text-xs shrink-0"
                >
                  Withdraw All Consent
                </GlassButton>
              </div>
            </div>
          )}

          {/* TAB 4: GRIEVANCE REDRESSAL & DPO (SECTION 8 & 13) */}
          {activeTab === 'grievance' && (
            <div className="space-y-5 animate-in fade-in duration-200">
              <div>
                <h3 className="text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">Grievance Redressal & Data Protection Officer</h3>
                <p className="text-xs text-[#6E6E73] dark:text-[#98989D] mt-0.5">
                  Use this form or email support for privacy questions. The local record does not establish receipt by support.
                </p>
              </div>

              {/* DPO Official Contact Card */}
              <div className="p-4 rounded-2xl bg-[#F5F5F7] dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.08] grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-[#0071E3] dark:text-[#0A84FF]" />
                    <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">{DPDP_CONSTANTS.DPO_NAME}</span>
                  </div>
                  <p className="text-[#6E6E73] dark:text-[#98989D]">{DPDP_CONSTANTS.DPO_DESIGNATION}</p>
                  <p className="text-[#0071E3] dark:text-[#0A84FF] font-mono flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5" />
                    <span>{DPDP_CONSTANTS.DPO_EMAIL}</span>
                  </p>
                </div>
                <div className="space-y-2">
                  <p className="text-[#6E6E73] dark:text-[#98989D] flex items-start gap-1.5">
                    <Building className="w-3.5 h-3.5 text-[#6E6E73] dark:text-[#98989D] shrink-0 mt-0.5" />
                    <span>{DPDP_CONSTANTS.DPO_ADDRESS}</span>
                  </p>
                  <p className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    <span>No guaranteed response deadline</span>
                  </p>
                </div>
              </div>

              {/* Interactive Grievance Filing Form */}
              <div className="p-5 rounded-2xl bg-[#F5F5F7] dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.08] space-y-4">
                <h4 className="text-xs sm:text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] flex items-center gap-2">
                  <Send className="w-4 h-4 text-[#0071E3] dark:text-[#0A84FF]" />
                  <span>Submit a Formal Data Privacy Grievance</span>
                </h4>

                <form onSubmit={handleFileGrievance} className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                    <GlassSelect
                      label={<span className="text-[11px] font-semibold text-[#6E6E73] dark:text-[#98989D] uppercase tracking-wider">Category</span>}
                      value={grievanceCategory}
                      onValueChange={(val) => { if (val) setGrievanceCategory(val as any); }}
                      options={grievanceOptions}
                      className="w-full"
                    />

                    <div className="space-y-2">
                      <label htmlFor="dpdp-grievance-email" className="text-[11px] font-semibold text-[#6E6E73] dark:text-[#98989D] uppercase tracking-wider block">
                        Your Contact Email
                      </label>
                      <GlassInput
                        id="dpdp-grievance-email"
                        type="email"
                        required
                        size="lg"
                        material="tinted"
                        value={grievanceEmail}
                        onValueChange={setGrievanceEmail}
                        placeholder="you@domain.com"
                        className="w-full bg-white dark:bg-[#141416] text-[#1D1D1F] dark:text-[#F5F5F7]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[#6E6E73] dark:text-[#98989D] uppercase tracking-wider">Description of Grievance</label>
                    <textarea
                      required
                      rows={3}
                      value={grievanceDesc}
                      onChange={(e) => setGrievanceDesc(e.target.value)}
                      placeholder="Please specify your query or grievance in detail..."
                      className="w-full px-3 py-2 bg-white dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.10] rounded-xl text-xs text-[#1D1D1F] dark:text-[#F5F5F7] placeholder-[#86868B] dark:placeholder-[#6E6E73] focus:outline-none focus:border-[#0071E3] dark:focus:border-[#0A84FF]"
                    />
                  </div>

                  <GlassButton
                    type="submit"
                    material="tinted"
                    size="md"
                    pull={false}
                    icon={<Send className="w-4 h-4" />}
                    className="bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#1E8EFF] text-white font-semibold text-xs px-5"
                  >
                    Submit privacy request
                  </GlassButton>
                </form>

                {activeTicket && (
                  <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-800 dark:text-emerald-300 space-y-1 animate-in fade-in duration-200">
                    <div className="flex items-center gap-2 font-semibold">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>Local request saved: #{activeTicket.ticketId}</span>
                    </div>
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-200">
                      Delivery is not confirmed by this local record. Contact support by email if needed.
                    </p>
                  </div>
                )}
              </div>

              {/* Filed Tickets List */}
              {ticketsList.length > 0 && (
                <div className="space-y-3">
                  <h4 className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] uppercase tracking-wider">
                    Your Lodged Grievance Tickets ({ticketsList.length})
                  </h4>
                  <div className="space-y-2">
                    {ticketsList.map((t) => (
                      <div
                        key={t.ticketId}
                        className="p-3.5 rounded-xl bg-[#F5F5F7] dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.08] text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-semibold text-[#0071E3] dark:text-[#0A84FF]">
                            #{t.ticketId}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-500/12 text-amber-800 dark:text-amber-300 border border-amber-500/20">
                            Status: saved locally
                          </span>
                        </div>
                        <p className="text-[#1D1D1F] dark:text-[#F5F5F7]">{t.description}</p>
                        <p className="text-[11px] text-[#6E6E73] dark:text-[#98989D]">
                          Contact: {t.contactEmail} &bull; Filed: {new Date(t.timestamp).toLocaleString()}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Data Protection Board of India Escalation Note */}
              <div className="p-4 rounded-xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] text-xs text-[#6E6E73] dark:text-[#98989D] space-y-1">
                <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Escalation under Section 13(3) to Appellate Authority:
                </span>
                <p className="leading-relaxed">
                  For information about applicable privacy complaint procedures, consult the <strong className="text-[#1D1D1F] dark:text-[#F5F5F7]">{DPDP_CONSTANTS.BOARD_NAME}</strong> under Section 13(3) via the official government portal:{' '}
                  <a
                    href={DPDP_CONSTANTS.BOARD_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#0071E3] dark:text-[#0A84FF] hover:underline font-semibold inline-flex items-center gap-0.5"
                  >
                    <span>{DPDP_CONSTANTS.BOARD_URL}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </p>
              </div>
            </div>
          )}

          {/* TAB 5: RIGHT TO NOMINATE (SECTION 14) */}
          {activeTab === 'nomination' && (
            <div className="space-y-5 animate-in fade-in duration-200">
              <div>
                <h3 className="text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">Right of Nomination (Section 14)</h3>
                <p className="text-xs text-[#6E6E73] dark:text-[#98989D] mt-0.5">
                  You can record nominee details locally. This is not an official registration or proof of a valid legal nomination.
                </p>
              </div>

              {hasExistingNominee && (
                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-xs space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>Nominee details saved in this browser</span>
                    </span>
                    <GlassButton
                      type="button"
                      material="tinted"
                      size="sm"
                      pull={false}
                      onClick={handleRemoveNominee}
                      className="bg-rose-500/12 text-rose-700 dark:text-rose-300 text-xs font-semibold"
                    >
                      Revoke Nomination
                    </GlassButton>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-[#1D1D1F] dark:text-[#F5F5F7]">
                    <div><strong>Name:</strong> {nominee.nomineeName}</div>
                    <div><strong>Relationship:</strong> {nominee.relationship}</div>
                    <div><strong>Email:</strong> {nominee.contactEmail}</div>
                  </div>
                </div>
              )}

              <form onSubmit={handleSaveNominee} className="p-5 rounded-2xl bg-[#F5F5F7] dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.08] space-y-4">
                <h4 className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] uppercase tracking-wider">
                  {hasExistingNominee ? 'Update Nominee Details' : 'Designate a New Nominee'}
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-end">
                  <div className="space-y-2">
                    <label htmlFor="dpdp-nominee-name" className="text-[11px] font-semibold text-[#6E6E73] dark:text-[#98989D] uppercase tracking-wider block">
                      Nominee Full Name
                    </label>
                    <GlassInput
                      id="dpdp-nominee-name"
                      type="text"
                      required
                      size="lg"
                      material="tinted"
                      value={nominee.nomineeName}
                      onValueChange={(val) => setNominee({ ...nominee, nomineeName: val })}
                      placeholder="e.g. Priya Sharma"
                      className="w-full bg-white dark:bg-[#141416] text-[#1D1D1F] dark:text-[#F5F5F7]"
                    />
                  </div>

                  <GlassSelect
                    label={<span className="text-[11px] font-semibold text-[#6E6E73] dark:text-[#98989D] uppercase tracking-wider">Relationship to Principal</span>}
                    value={nominee.relationship}
                    onValueChange={(val) => { if (val) setNominee({ ...nominee, relationship: val }); }}
                    options={relationshipOptions}
                    className="w-full"
                  />

                  <div className="space-y-2">
                    <label htmlFor="dpdp-nominee-email" className="text-[11px] font-semibold text-[#6E6E73] dark:text-[#98989D] uppercase tracking-wider block">
                      Nominee Official Email
                    </label>
                    <GlassInput
                      id="dpdp-nominee-email"
                      type="email"
                      required
                      size="lg"
                      material="tinted"
                      value={nominee.contactEmail}
                      onValueChange={(val) => setNominee({ ...nominee, contactEmail: val })}
                      placeholder="nominee@domain.com"
                      className="w-full bg-white dark:bg-[#141416] text-[#1D1D1F] dark:text-[#F5F5F7]"
                    />
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="dpdp-nominee-phone" className="text-[11px] font-semibold text-[#6E6E73] dark:text-[#98989D] uppercase tracking-wider block">
                      Nominee Phone Number (Optional)
                    </label>
                    <GlassInput
                      id="dpdp-nominee-phone"
                      type="tel"
                      size="lg"
                      material="tinted"
                      value={nominee.contactPhone || ''}
                      onValueChange={(val) => setNominee({ ...nominee, contactPhone: val })}
                      placeholder="+91 98765 43210"
                      className="w-full bg-white dark:bg-[#141416] text-[#1D1D1F] dark:text-[#F5F5F7]"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <GlassButton
                    type="submit"
                    material="tinted"
                    size="md"
                    pull={false}
                    className="bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#1E8EFF] text-white font-semibold text-xs px-5"
                  >
                    {hasExistingNominee ? 'Update Nominee Record' : 'Record Nominee Designation'}
                  </GlassButton>

                  {nomineeSaved && (
                    <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 animate-in fade-in duration-200">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Nominee Saved under Section 14</span>
                    </span>
                  )}
                </div>
              </form>
            </div>
          )}

          {/* TAB 6: CHILD PRIVACY PROTECTION (SECTION 9) */}
          {activeTab === 'children' && (
            <div className="space-y-5 animate-in fade-in duration-200">
              <div>
                <h3 className="text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">Protection of Personal Data of Children (Section 9)</h3>
                <p className="text-xs text-[#6E6E73] dark:text-[#98989D] mt-0.5">
                  Statutory obligations under Section 9 of the DPDP Act 2023 regarding minors and individuals under 18 years of age.
                </p>
              </div>

              <div className="space-y-3.5">
                <div className="p-4 rounded-2xl bg-[#F5F5F7] dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.08] space-y-2">
                  <h4 className="font-semibold text-[#0071E3] dark:text-[#0A84FF] text-xs sm:text-sm">
                    1. Analytics and advertising
                  </h4>
                  <p className="text-xs text-[#6E6E73] dark:text-[#98989D] leading-relaxed">
                    The site can use analytics, including optional Microsoft Clarity, and advertising services. The local declaration does not establish age verification, disable all tracking or demonstrate legal compliance.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-[#F5F5F7] dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.08] space-y-2">
                  <h4 className="font-semibold text-[#0071E3] dark:text-[#0A84FF] text-xs sm:text-sm">
                    2. Parent or guardian review
                  </h4>
                  <p className="text-xs text-[#6E6E73] dark:text-[#98989D] leading-relaxed">
                    A parent or guardian should review the processing and privacy information before a child uses the service. This form is a local declaration, not verified consent.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-[#F5F5F7] dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.08] space-y-2">
                  <h4 className="font-semibold text-[#0071E3] dark:text-[#0A84FF] text-xs sm:text-sm">
                    3. Remote processing
                  </h4>
                  <p className="text-xs text-[#6E6E73] dark:text-[#98989D] leading-relaxed">
                    AI, remote OCR and webpage services may process information remotely. Avoid sharing children's personal information with those tools.
                  </p>
                </div>

                {/* Verifiable Parental Consent Mode Form */}
                <form onSubmit={handleSaveChildProtection} className="p-4 rounded-2xl bg-[#F5F5F7] dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.08] space-y-3">
                  <h4 className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] uppercase tracking-wider flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Local parent / guardian declaration</span>
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label htmlFor="dpdp-parent-name" className="text-[11px] font-semibold text-[#6E6E73] dark:text-[#98989D] uppercase tracking-wider block">
                        Parent/Guardian Name
                      </label>
                      <GlassInput
                        id="dpdp-parent-name"
                        type="text"
                        size="md"
                        material="tinted"
                        value={parentName}
                        onValueChange={setParentName}
                        placeholder="e.g. Ramesh Sharma"
                        className="w-full bg-white dark:bg-[#141416] text-[#1D1D1F] dark:text-[#F5F5F7]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="dpdp-parent-email" className="text-[11px] font-semibold text-[#6E6E73] dark:text-[#98989D] uppercase tracking-wider block">
                        Parent/Guardian Email
                      </label>
                      <GlassInput
                        id="dpdp-parent-email"
                        type="email"
                        size="md"
                        material="tinted"
                        value={parentEmail}
                        onValueChange={setParentEmail}
                        placeholder="parent@domain.com"
                        className="w-full bg-white dark:bg-[#141416] text-[#1D1D1F] dark:text-[#F5F5F7]"
                      />
                    </div>
                  </div>

                  <div className="pt-1">
                    <Checkbox
                      size="sm"
                      color="#059669"
                      checked={Boolean(parentalConsentAffirmed)}
                      onChange={setParentalConsentAffirmed}
                      label="I affirm as parent/lawful guardian that I consent to the client-side document processing for the minor in accordance with Section 9 of the DPDP Act 2023."
                    />
                  </div>

                  <div className="flex items-center gap-3 pt-1">
                    <GlassButton
                      type="submit"
                      material="tinted"
                      size="md"
                      pull={false}
                      className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs px-5"
                    >
                      Record Parental Consent
                    </GlassButton>
                    {childSavedSuccess && (
                      <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 animate-in fade-in duration-200">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Section 9 Consent Registered</span>
                      </span>
                    )}
                  </div>
                </form>
              </div>
            </div>
          )}

        </div>

        {/* MODAL FOOTER */}
        <GlassDialogFooter className="mx-0! mt-0! px-4 sm:px-6 py-4 bg-[#F5F5F7]/80 dark:bg-[#141416]/80 border-t border-black/[0.08] dark:border-white/[0.10] flex items-center justify-between text-xs shrink-0 rounded-b-[38px]">
          <div className="flex items-center gap-2 text-[#6E6E73] dark:text-[#98989D] grow-0! basis-auto!">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span className="hidden sm:inline">Privacy information &bull; Local and remote processing</span>
            <span className="sm:hidden">Privacy information</span>
          </div>

          <GlassDialogClose
            variant="solid"
            onClick={onClose}
            className="grow-0! basis-auto! h-10! px-6! text-xs! font-semibold!"
          >
            Done
          </GlassDialogClose>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  );
};
