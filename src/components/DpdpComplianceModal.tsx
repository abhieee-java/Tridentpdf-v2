import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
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

      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') onClose();
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => {
        document.body.style.overflow = prevOverflow;
        window.removeEventListener('keydown', handleKeyDown);
      };
    }
  }, [isOpen, onClose]);

  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);

  if (!isOpen) return null;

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

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="DPDP Act 2023 Compliance Center"
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-black/60 dark:bg-black/80 backdrop-blur-sm animate-backdrop-in"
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
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="bg-white dark:bg-[#0c0c14] border border-[#E2E6EA] dark:border-zinc-800 rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden text-[#111827] dark:text-zinc-200 animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        
        {/* MODAL HEADER */}
        <div className="p-4 sm:p-6 bg-[#F8F9FA] dark:bg-gradient-to-r dark:from-emerald-950/40 dark:via-zinc-900 dark:to-[#0c0c14] border-b border-[#E2E6EA] dark:border-zinc-800 flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 flex items-center justify-center text-white shadow-lg shadow-emerald-600/20 shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-black text-[#111827] dark:text-white tracking-tight">
                  DPDP Act, 2023 Compliance Center
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                  Act No. 22 of 2023
                </span>
              </div>
              <p className="text-xs text-[#4B5563] dark:text-zinc-400 mt-0.5">
                Digital Personal Data Protection Act &bull; Statutory Data Fiduciary Governance
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-[#6B7280] dark:text-zinc-400 hover:text-[#111827] dark:hover:text-white rounded-xl hover:bg-[#E5E7EB] dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              aria-label="Close DPDP Compliance Center"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* NAVIGATION TABS */}
        <div className="flex items-center gap-1 overflow-x-auto px-4 sm:px-6 py-2 bg-[#F8F9FA] dark:bg-[#09090f] border-b border-[#E2E6EA] dark:border-zinc-800 shrink-0 text-xs font-bold no-scrollbar">
          <button
            type="button"
            onClick={() => setActiveTab('notice')}
            className={`px-3 py-1.5 rounded-xl whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'notice'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-[#4B5563] dark:text-zinc-400 hover:text-[#111827] dark:hover:text-zinc-200 hover:bg-[#E5E7EB] dark:hover:bg-zinc-800/60'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Notice (Sec. 5)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('rights')}
            className={`px-3 py-1.5 rounded-xl whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'rights'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-[#4B5563] dark:text-zinc-400 hover:text-[#111827] dark:hover:text-zinc-200 hover:bg-[#E5E7EB] dark:hover:bg-zinc-800/60'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>Principal Rights (Sec. 11-12)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('consent')}
            className={`px-3 py-1.5 rounded-xl whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'consent'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-[#4B5563] dark:text-zinc-400 hover:text-[#111827] dark:hover:text-zinc-200 hover:bg-[#E5E7EB] dark:hover:bg-zinc-800/60'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Consent Manager (Sec. 6)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('grievance')}
            className={`px-3 py-1.5 rounded-xl whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'grievance'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-[#4B5563] dark:text-zinc-400 hover:text-[#111827] dark:hover:text-zinc-200 hover:bg-[#E5E7EB] dark:hover:bg-zinc-800/60'
            }`}
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Grievance & DPO (Sec. 13)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('nomination')}
            className={`px-3 py-1.5 rounded-xl whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'nomination'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-[#4B5563] dark:text-zinc-400 hover:text-[#111827] dark:hover:text-zinc-200 hover:bg-[#E5E7EB] dark:hover:bg-zinc-800/60'
            }`}
          >
            <Building className="w-3.5 h-3.5" />
            <span>Nomination (Sec. 14)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('children')}
            className={`px-3 py-1.5 rounded-xl whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'children'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-[#4B5563] dark:text-zinc-400 hover:text-[#111827] dark:hover:text-zinc-200 hover:bg-[#E5E7EB] dark:hover:bg-zinc-800/60'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Child Protection (Sec. 9)</span>
          </button>
        </div>

        {/* TAB CONTENTS (SCROLLABLE BODY) */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-6 flex-1 text-xs sm:text-sm">
          
          {/* TAB 1: SECTION 5 STATUTORY NOTICE */}
          {activeTab === 'notice' && (
            <div className="space-y-5 animate-in fade-in duration-200">
              {/* Language Selection Header (8th Schedule of Indian Constitution) */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-900 border border-[#E2E6EA] dark:border-zinc-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-bold text-[#111827] dark:text-white">
                  <Globe className="w-4 h-4 text-blue-600 dark:text-cyan-400 shrink-0" />
                  <span>Section 5(3) Multilingual Notice Access:</span>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {DPDP_SUPPORTED_LANGUAGES.map((lang) => (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => setLanguage(lang.code)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        language === lang.code
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'bg-white dark:bg-zinc-800 text-[#4B5563] dark:text-zinc-300 border border-[#E2E6EA] dark:border-zinc-700 hover:text-[#111827]'
                      }`}
                    >
                      {lang.nativeLabel}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/60 space-y-1">
                <h3 className="text-sm sm:text-base font-bold text-[#111827] dark:text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>{notice.title}</span>
                </h3>
                <p className="text-xs text-[#4B5563] dark:text-blue-200/80">
                  {notice.subtitle}
                </p>
              </div>

              {/* Technical Privacy-by-Design Callout */}
              <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/60 flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                  <Lock className="w-4 h-4" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-xs font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider">
                    Statutory Data Minimization: 100% Client-Side In-Memory Execution
                  </h4>
                  <p className="text-xs text-[#111827] dark:text-zinc-300 leading-relaxed">
                    Under Section 8(7) of the DPDP Act 2023, data minimization and purpose limitation are non-negotiable. All PDFs, images, signatures, OCR matrices, and conversion outputs are processed exclusively inside your browser via WebAssembly and HTML5 Canvas. Zero bytes of your documents are ever transmitted to or retained on remote servers.
                  </p>
                </div>
              </div>

              {/* Itemized Notice Breakdown */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {notice.items.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl bg-[#F8F9FA] dark:bg-zinc-900/60 border border-[#E2E6EA] dark:border-zinc-800 hover:border-blue-300 dark:hover:border-zinc-700 transition-colors space-y-1.5"
                  >
                    <h5 className="font-bold text-blue-700 dark:text-cyan-300 text-xs sm:text-sm">
                      {item.title}
                    </h5>
                    <p className="text-xs text-[#4B5563] dark:text-zinc-400 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                ))}
              </div>

              {/* Statutory Fiduciary Metadata Footer */}
              <div className="p-3.5 rounded-xl bg-[#F8F9FA] dark:bg-[#090910] border border-[#E2E6EA] dark:border-zinc-800 text-[11px] text-[#4B5563] dark:text-zinc-400 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span>Data Fiduciary: <strong>{DPDP_CONSTANTS.DATA_FIDUCIARY}</strong> ({DPDP_CONSTANTS.FIDUCIARY_REGISTRATION})</span>
                <span>Jurisdiction: <strong>{DPDP_CONSTANTS.JURISDICTION}</strong></span>
              </div>
            </div>
          )}

          {/* TAB 2: DATA PRINCIPAL RIGHTS PORTAL (SECTIONS 11 & 12) */}
          {activeTab === 'rights' && (
            <div className="space-y-5 animate-in fade-in duration-200">
              <div>
                <h3 className="text-base font-bold text-[#111827] dark:text-white">Data Principal Rights Portal</h3>
                <p className="text-xs text-[#4B5563] dark:text-zinc-400 mt-0.5">
                  Exercise your statutory rights under Section 11 (Access & Information) and Section 12 (Correction & Erasure) of the DPDP Act, 2023.
                </p>
              </div>

              {/* Status & Storage Audit Card */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-4 rounded-2xl bg-[#F8F9FA] dark:bg-zinc-900/80 border border-[#E2E6EA] dark:border-zinc-800 space-y-1">
                  <span className="text-[11px] text-[#4B5563] dark:text-zinc-400 font-bold uppercase tracking-wider">Your Principal ID</span>
                  <p className="text-xs sm:text-sm font-mono font-bold text-blue-600 dark:text-cyan-300 truncate">
                    {prefs.dataPrincipalId}
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-[#F8F9FA] dark:bg-zinc-900/80 border border-[#E2E6EA] dark:border-zinc-800 space-y-1">
                  <span className="text-[11px] text-[#4B5563] dark:text-zinc-400 font-bold uppercase tracking-wider">Local Storage Items</span>
                  <p className="text-xs sm:text-sm font-bold text-[#111827] dark:text-white">
                    {storageItemsCount} records stored
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-[#F8F9FA] dark:bg-zinc-900/80 border border-[#E2E6EA] dark:border-zinc-800 space-y-1">
                  <span className="text-[11px] text-[#4B5563] dark:text-zinc-400 font-bold uppercase tracking-wider">Cloud Server Storage</span>
                  <p className="text-xs sm:text-sm font-bold text-emerald-600 dark:text-emerald-400">
                    0 Bytes (Zero server retention)
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* Right to Access (JSON Export) */}
                <div className="p-4 rounded-2xl bg-[#F8F9FA] dark:bg-zinc-900/50 border border-[#E2E6EA] dark:border-zinc-800 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                        <Download className="w-4 h-4" />
                      </div>
                      <h4 className="text-xs sm:text-sm font-bold text-[#111827] dark:text-white">
                        Right to Access (Sec. 11)
                      </h4>
                    </div>
                    <p className="text-xs text-[#4B5563] dark:text-zinc-400 leading-relaxed">
                      Download a machine-readable JSON digest summarizing all active local preferences, consent tokens, and identifiers.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleDownloadAudit}
                    className="w-full py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download JSON Summary</span>
                  </button>
                </div>

                {/* Printable Certificate */}
                <div className="p-4 rounded-2xl bg-[#F8F9FA] dark:bg-zinc-900/50 border border-[#E2E6EA] dark:border-zinc-800 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                        <Printer className="w-4 h-4" />
                      </div>
                      <h4 className="text-xs sm:text-sm font-bold text-[#111827] dark:text-white">
                        Statutory Certificate
                      </h4>
                    </div>
                    <p className="text-xs text-[#4B5563] dark:text-zinc-400 leading-relaxed">
                      Generate and print an official Certificate of Data Sovereignty with cryptographic timestamp and statutory ID.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={openPrintableDataPrincipalCertificate}
                    className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Print Certificate</span>
                  </button>
                </div>

                {/* Right to Erasure / Revocation */}
                <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/40 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-rose-100 dark:bg-rose-950 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                        <Trash2 className="w-4 h-4" />
                      </div>
                      <h4 className="text-xs sm:text-sm font-bold text-rose-700 dark:text-rose-300">
                        Right to Erasure (Sec. 12)
                      </h4>
                    </div>
                    <p className="text-xs text-[#4B5563] dark:text-zinc-400 leading-relaxed">
                      Permanently wipe all locally cached documents, recent tool memories, custom preferences, and consent tokens.
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isPurging}
                    onClick={handleExecuteErasure}
                    className="w-full py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>{isPurging ? 'Purging Records...' : 'Execute Full Erasure'}</span>
                  </button>
                </div>
              </div>

              {purgeSuccess && (
                <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2 animate-in fade-in duration-200">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>{purgeSuccess}</span>
                </div>
              )}

              {/* Personal Data Breach Safeguard Log (Section 8(6)) */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-900 border border-[#E2E6EA] dark:border-zinc-800 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-[#111827] dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Section 8(6) Personal Data Breach Transparency Register</span>
                  </h4>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                    Status: All Systems Secure (0 Incidents)
                  </span>
                </div>
                <p className="text-xs text-[#4B5563] dark:text-zinc-400 leading-relaxed">
                  Under Section 8(6) of the Act, in the event of any personal data breach, prompt intimation must be provided to the Data Protection Board of India and affected principals. Since TridentPDF processes all documents 100% in transient browser RAM with zero remote database persistence, zero personal data breaches have occurred.
                </p>
              </div>
            </div>
          )}

          {/* TAB 3: CONSENT MANAGER (SECTION 6) */}
          {activeTab === 'consent' && (
            <div className="space-y-5 animate-in fade-in duration-200">
              <div>
                <h3 className="text-base font-bold text-[#111827] dark:text-white">Consent Management & Withdrawal</h3>
                <p className="text-xs text-[#4B5563] dark:text-zinc-400 mt-0.5">
                  Under Section 6 of the DPDP Act 2023, consent must be free, specific, informed, unconditional, and unambiguous. You retain the absolute right to modify or withdraw consent at any time.
                </p>
              </div>

              <div className="space-y-3">
                {/* Essential Processing */}
                <div className="p-4 rounded-2xl bg-[#F8F9FA] dark:bg-zinc-900/80 border border-[#E2E6EA] dark:border-zinc-800 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs sm:text-sm font-bold text-[#111827] dark:text-white">
                        Essential Client-Side Execution (Non-Negotiable)
                      </h4>
                      <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 border border-blue-300 dark:border-blue-800">
                        Strictly Required
                      </span>
                    </div>
                    <p className="text-xs text-[#4B5563] dark:text-zinc-400 leading-relaxed">
                      Enables in-browser WebAssembly, HTML5 canvas rendering, and PDF-Lib vector compilation. Required for any PDF feature to work. Zero remote servers are contacted.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={true}
                    disabled={true}
                    className="w-5 h-5 accent-blue-600 rounded cursor-not-allowed mt-1 shrink-0"
                  />
                </div>

                {/* Session Preferences */}
                <div className="p-4 rounded-2xl bg-[#F8F9FA] dark:bg-zinc-900/80 border border-[#E2E6EA] dark:border-zinc-800 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <h4 className="text-xs sm:text-sm font-bold text-[#111827] dark:text-white">
                      Local Session & Tool Preferences
                    </h4>
                    <p className="text-xs text-[#4B5563] dark:text-zinc-400 leading-relaxed">
                      Remembers your preferred color theme (Dark/Light), active tool category filter, and recent tool selections within your current browser.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={prefs.localSessionPreferences}
                    onChange={() => handleTogglePref('localSessionPreferences')}
                    className="w-5 h-5 accent-blue-600 rounded cursor-pointer mt-1 shrink-0"
                  />
                </div>

                {/* Webpage PDF Conversion Permission */}
                <div className="p-4 rounded-2xl bg-[#F8F9FA] dark:bg-zinc-900/80 border border-[#E2E6EA] dark:border-zinc-800 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <h4 className="text-xs sm:text-sm font-bold text-[#111827] dark:text-white">
                      Webpage &rarr; PDF Remote Rendering Permission
                    </h4>
                    <p className="text-xs text-[#4B5563] dark:text-zinc-400 leading-relaxed">
                      Allows sending a public URL to our isolated headless Chromium snapshot engine when using the Webpage &rarr; PDF tool.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={prefs.webpageRemoteRendering}
                    onChange={() => handleTogglePref('webpageRemoteRendering')}
                    className="w-5 h-5 accent-blue-600 rounded cursor-pointer mt-1 shrink-0"
                  />
                </div>

                {/* Local Crash Telemetry */}
                <div className="p-4 rounded-2xl bg-[#F8F9FA] dark:bg-zinc-900/80 border border-[#E2E6EA] dark:border-zinc-800 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <h4 className="text-xs sm:text-sm font-bold text-[#111827] dark:text-white">
                      Local Error Diagnostics (Opt-In)
                    </h4>
                    <p className="text-xs text-[#4B5563] dark:text-zinc-400 leading-relaxed">
                      Keeps a transient log of rendering exceptions in local console memory to help troubleshoot corrupted PDFs. Disabled by default.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={prefs.clientCrashTelemetry}
                    onChange={() => handleTogglePref('clientCrashTelemetry')}
                    className="w-5 h-5 accent-blue-600 rounded cursor-pointer mt-1 shrink-0"
                  />
                </div>
              </div>

              {/* Ease of Withdrawal Guarantee */}
              <div className="p-4 rounded-xl bg-[#F8F9FA] dark:bg-zinc-900/50 border border-[#E2E6EA] dark:border-zinc-800 text-xs text-[#4B5563] dark:text-zinc-400 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <span className="leading-relaxed">
                  <strong>Section 6(4) Statutory Guarantee:</strong> Withdrawing consent is as straightforward as giving consent. Withdrawing consent will erase all stored local preferences immediately.
                </span>
                <button
                  type="button"
                  onClick={handleExecuteErasure}
                  className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-zinc-800 hover:bg-rose-50 dark:hover:bg-zinc-700 text-rose-700 dark:text-rose-300 font-bold text-xs border border-rose-200 dark:border-rose-900/50 transition-colors cursor-pointer shrink-0"
                >
                  Withdraw All Consent
                </button>
              </div>
            </div>
          )}

          {/* TAB 4: GRIEVANCE REDRESSAL & DPO (SECTION 8 & 13) */}
          {activeTab === 'grievance' && (
            <div className="space-y-5 animate-in fade-in duration-200">
              <div>
                <h3 className="text-base font-bold text-[#111827] dark:text-white">Grievance Redressal & Data Protection Officer</h3>
                <p className="text-xs text-[#4B5563] dark:text-zinc-400 mt-0.5">
                  In compliance with Section 8(9) and Section 13 of the DPDP Act 2023, you have a statutory right to immediate grievance redressal.
                </p>
              </div>

              {/* DPO Official Contact Card */}
              <div className="p-4 rounded-2xl bg-[#F8F9FA] dark:bg-zinc-900/80 border border-[#E2E6EA] dark:border-zinc-800 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <span className="font-bold text-[#111827] dark:text-white">{DPDP_CONSTANTS.DPO_NAME}</span>
                  </div>
                  <p className="text-[#4B5563] dark:text-zinc-400">{DPDP_CONSTANTS.DPO_DESIGNATION}</p>
                  <p className="text-blue-600 dark:text-cyan-400 font-mono flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5" />
                    <span>{DPDP_CONSTANTS.DPO_EMAIL}</span>
                  </p>
                </div>
                <div className="space-y-2">
                  <p className="text-[#4B5563] dark:text-zinc-400 flex items-start gap-1.5">
                    <Building className="w-3.5 h-3.5 text-[#6B7280] dark:text-zinc-500 shrink-0 mt-0.5" />
                    <span>{DPDP_CONSTANTS.DPO_ADDRESS}</span>
                  </p>
                  <p className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Statutory SLA: Resolution within {DPDP_CONSTANTS.SLA_HOURS} business hours</span>
                  </p>
                </div>
              </div>

              {/* Interactive Grievance Filing Form */}
              <div className="p-5 rounded-2xl bg-[#F8F9FA] dark:bg-zinc-900/60 border border-[#E2E6EA] dark:border-zinc-800 space-y-4">
                <h4 className="text-xs sm:text-sm font-bold text-[#111827] dark:text-white flex items-center gap-2">
                  <Send className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <span>Submit a Formal Data Privacy Grievance</span>
                </h4>

                <form onSubmit={handleFileGrievance} className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-[#4B5563] dark:text-zinc-400 uppercase tracking-wider">Category</label>
                      <select
                        value={grievanceCategory}
                        onChange={(e) => setGrievanceCategory(e.target.value as any)}
                        className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-[#E2E6EA] dark:border-zinc-700 rounded-xl text-xs text-[#111827] dark:text-white focus:outline-none focus:border-blue-500"
                      >
                        <option value="access">Access Request (Section 11)</option>
                        <option value="erasure">Erasure / Deletion (Section 12)</option>
                        <option value="correction">Correction / Updating (Section 12)</option>
                        <option value="nomination">Nominee Inquiries (Section 14)</option>
                        <option value="child_data">Child Privacy Inquiries (Section 9)</option>
                        <option value="breach_inquiry">Security Safeguard Inquiry (Section 8)</option>
                        <option value="general">General DPDP Compliance Inquiry</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-[#4B5563] dark:text-zinc-400 uppercase tracking-wider">Your Contact Email</label>
                      <input
                        type="email"
                        required
                        value={grievanceEmail}
                        onChange={(e) => setGrievanceEmail(e.target.value)}
                        placeholder="you@domain.com"
                        className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-[#E2E6EA] dark:border-zinc-700 rounded-xl text-xs text-[#111827] dark:text-white placeholder-[#9CA3AF] dark:placeholder-zinc-500 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-[#4B5563] dark:text-zinc-400 uppercase tracking-wider">Description of Grievance</label>
                    <textarea
                      required
                      rows={3}
                      value={grievanceDesc}
                      onChange={(e) => setGrievanceDesc(e.target.value)}
                      placeholder="Please specify your query or grievance in detail..."
                      className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-[#E2E6EA] dark:border-zinc-700 rounded-xl text-xs text-[#111827] dark:text-white placeholder-[#9CA3AF] dark:placeholder-zinc-500 focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>Lodge Statutory Grievance</span>
                  </button>
                </form>

                {activeTicket && (
                  <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 space-y-1 animate-in fade-in duration-200">
                    <div className="flex items-center gap-2 font-bold">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>Grievance Logged Successfully: Ticket #{activeTicket.ticketId}</span>
                    </div>
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-200">
                      Our Data Protection Officer will review and respond to {activeTicket.contactEmail} within {DPDP_CONSTANTS.SLA_HOURS} hours.
                    </p>
                  </div>
                )}
              </div>

              {/* Filed Tickets List */}
              {ticketsList.length > 0 && (
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-[#111827] dark:text-white uppercase tracking-wider">
                    Your Lodged Grievance Tickets ({ticketsList.length})
                  </h4>
                  <div className="space-y-2">
                    {ticketsList.map((t) => (
                      <div
                        key={t.ticketId}
                        className="p-3.5 rounded-xl bg-[#F8F9FA] dark:bg-zinc-900 border border-[#E2E6EA] dark:border-zinc-800 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-blue-600 dark:text-cyan-400">
                            #{t.ticketId}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                            Status: Logged (SLA: 72h)
                          </span>
                        </div>
                        <p className="text-[#111827] dark:text-zinc-200">{t.description}</p>
                        <p className="text-[11px] text-[#4B5563] dark:text-zinc-400">
                          Contact: {t.contactEmail} &bull; Filed: {new Date(t.timestamp).toLocaleString()}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Data Protection Board of India Escalation Note */}
              <div className="p-4 rounded-xl bg-[#F8F9FA] dark:bg-[#0b0b12] border border-[#E2E6EA] dark:border-zinc-800 text-xs text-[#4B5563] dark:text-zinc-400 space-y-1">
                <span className="font-bold text-[#111827] dark:text-zinc-300">
                  Escalation under Section 13(3) to Appellate Authority:
                </span>
                <p className="leading-relaxed">
                  If the Data Fiduciary does not respond within the stipulated 72-hour period or you are unsatisfied with the resolution, you may formally file a complaint with the <strong>{DPDP_CONSTANTS.BOARD_NAME}</strong> under Section 13(3) via the official government portal:{' '}
                  <a
                    href={DPDP_CONSTANTS.BOARD_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 dark:text-cyan-400 hover:underline font-semibold inline-flex items-center gap-0.5"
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
                <h3 className="text-base font-bold text-[#111827] dark:text-white">Right of Nomination (Section 14)</h3>
                <p className="text-xs text-[#4B5563] dark:text-zinc-400 mt-0.5">
                  Section 14 of the DPDP Act 2023 grants you the legal right to nominate any individual to exercise your rights under this Act in the event of death or incapacity.
                </p>
              </div>

              {hasExistingNominee && (
                <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>Active Nominee Registered under Section 14</span>
                    </span>
                    <button
                      type="button"
                      onClick={handleRemoveNominee}
                      className="text-rose-600 hover:text-rose-700 text-xs font-bold hover:underline cursor-pointer"
                    >
                      Revoke Nomination
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-[#111827] dark:text-zinc-200">
                    <div><strong>Name:</strong> {nominee.nomineeName}</div>
                    <div><strong>Relationship:</strong> {nominee.relationship}</div>
                    <div><strong>Email:</strong> {nominee.contactEmail}</div>
                  </div>
                </div>
              )}

              <form onSubmit={handleSaveNominee} className="p-5 rounded-2xl bg-[#F8F9FA] dark:bg-zinc-900/60 border border-[#E2E6EA] dark:border-zinc-800 space-y-4">
                <h4 className="text-xs font-bold text-[#111827] dark:text-white uppercase tracking-wider">
                  {hasExistingNominee ? 'Update Nominee Details' : 'Designate a New Nominee'}
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-[#4B5563] dark:text-zinc-400 uppercase tracking-wider">Nominee Full Name</label>
                    <input
                      type="text"
                      required
                      value={nominee.nomineeName}
                      onChange={(e) => setNominee({ ...nominee, nomineeName: e.target.value })}
                      placeholder="e.g. Priya Sharma"
                      className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-[#E2E6EA] dark:border-zinc-700 rounded-xl text-xs text-[#111827] dark:text-white placeholder-[#9CA3AF] dark:placeholder-zinc-500 focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-[#4B5563] dark:text-zinc-400 uppercase tracking-wider">Relationship to Principal</label>
                    <select
                      value={nominee.relationship}
                      onChange={(e) => setNominee({ ...nominee, relationship: e.target.value })}
                      className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-[#E2E6EA] dark:border-zinc-700 rounded-xl text-xs text-[#111827] dark:text-white focus:outline-none focus:border-blue-500"
                    >
                      <option value="Spouse">Spouse</option>
                      <option value="Child">Child</option>
                      <option value="Parent">Parent</option>
                      <option value="Sibling">Sibling</option>
                      <option value="Legal Heir / Authorized Agent">Legal Heir / Authorized Agent</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-[#4B5563] dark:text-zinc-400 uppercase tracking-wider">Nominee Official Email</label>
                    <input
                      type="email"
                      required
                      value={nominee.contactEmail}
                      onChange={(e) => setNominee({ ...nominee, contactEmail: e.target.value })}
                      placeholder="nominee@domain.com"
                      className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-[#E2E6EA] dark:border-zinc-700 rounded-xl text-xs text-[#111827] dark:text-white placeholder-[#9CA3AF] dark:placeholder-zinc-500 focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-[#4B5563] dark:text-zinc-400 uppercase tracking-wider">Nominee Phone Number (Optional)</label>
                    <input
                      type="tel"
                      value={nominee.contactPhone || ''}
                      onChange={(e) => setNominee({ ...nominee, contactPhone: e.target.value })}
                      placeholder="+91 98765 43210"
                      className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-[#E2E6EA] dark:border-zinc-700 rounded-xl text-xs text-[#111827] dark:text-white placeholder-[#9CA3AF] dark:placeholder-zinc-500 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs transition-all cursor-pointer"
                  >
                    {hasExistingNominee ? 'Update Nominee Record' : 'Record Nominee Designation'}
                  </button>

                  {nomineeSaved && (
                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 animate-in fade-in duration-200">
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
                <h3 className="text-base font-bold text-[#111827] dark:text-white">Protection of Personal Data of Children (Section 9)</h3>
                <p className="text-xs text-[#4B5563] dark:text-zinc-400 mt-0.5">
                  Statutory obligations under Section 9 of the DPDP Act 2023 regarding minors and individuals under 18 years of age.
                </p>
              </div>

              <div className="space-y-3.5">
                <div className="p-4 rounded-2xl bg-[#F8F9FA] dark:bg-zinc-900/70 border border-[#E2E6EA] dark:border-zinc-800 space-y-2">
                  <h4 className="font-bold text-blue-700 dark:text-cyan-300 text-xs sm:text-sm">
                    1. Prohibition on Tracking & Behavioral Monitoring (Section 9(3))
                  </h4>
                  <p className="text-xs text-[#4B5563] dark:text-zinc-400 leading-relaxed">
                    TridentPDF strictly complies with Section 9(3). We do not conduct any behavioral tracking, personality profiling, or targeted advertising directed at any user, including children. Zero analytics cookies or tracking beacons exist in this software.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-[#F8F9FA] dark:bg-zinc-900/70 border border-[#E2E6EA] dark:border-zinc-800 space-y-2">
                  <h4 className="font-bold text-blue-700 dark:text-cyan-300 text-xs sm:text-sm">
                    2. Verifiable Parental Consent Policy (Section 9(1))
                  </h4>
                  <p className="text-xs text-[#4B5563] dark:text-zinc-400 leading-relaxed">
                    Individuals under the age of 18 must use this studio under the supervision and verifiable consent of a parent or lawful guardian.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-[#F8F9FA] dark:bg-zinc-900/70 border border-[#E2E6EA] dark:border-zinc-800 space-y-2">
                  <h4 className="font-bold text-blue-700 dark:text-cyan-300 text-xs sm:text-sm">
                    3. No Harmful Effects on Wellbeing (Section 9(2))
                  </h4>
                  <p className="text-xs text-[#4B5563] dark:text-zinc-400 leading-relaxed">
                    As an in-browser utility for document editing and vector compilation, this software strictly processes documents in transient memory without automated decision-making that could adversely affect any child.
                  </p>
                </div>

                {/* Verifiable Parental Consent Mode Form */}
                <form onSubmit={handleSaveChildProtection} className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-900 border border-[#E2E6EA] dark:border-zinc-800 space-y-3">
                  <h4 className="text-xs font-bold text-[#111827] dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Verifiable Parent / Lawful Guardian Declaration Mode</span>
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-[#4B5563] dark:text-zinc-400 uppercase tracking-wider">Parent/Guardian Name</label>
                      <input
                        type="text"
                        value={parentName}
                        onChange={(e) => setParentName(e.target.value)}
                        placeholder="e.g. Ramesh Sharma"
                        className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-[#E2E6EA] dark:border-zinc-700 rounded-xl text-xs text-[#111827] dark:text-white placeholder-[#9CA3AF] dark:placeholder-zinc-500 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-[#4B5563] dark:text-zinc-400 uppercase tracking-wider">Parent/Guardian Email</label>
                      <input
                        type="email"
                        value={parentEmail}
                        onChange={(e) => setParentEmail(e.target.value)}
                        placeholder="parent@domain.com"
                        className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-[#E2E6EA] dark:border-zinc-700 rounded-xl text-xs text-[#111827] dark:text-white placeholder-[#9CA3AF] dark:placeholder-zinc-500 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>

                  <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={parentalConsentAffirmed}
                      onChange={(e) => setParentalConsentAffirmed(e.target.checked)}
                      className="w-4 h-4 accent-emerald-600 rounded mt-0.5 shrink-0"
                    />
                    <span className="text-xs text-[#4B5563] dark:text-zinc-300 leading-relaxed">
                      I affirm as parent/lawful guardian that I consent to the client-side document processing for the minor in accordance with Section 9 of the DPDP Act 2023.
                    </span>
                  </label>

                  <div className="flex items-center gap-3 pt-1">
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition-all cursor-pointer"
                    >
                      Record Parental Consent
                    </button>
                    {childSavedSuccess && (
                      <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 animate-in fade-in duration-200">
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
        <div className="p-4 bg-[#F8F9FA] dark:bg-[#09090f] border-t border-[#E2E6EA] dark:border-zinc-800 flex items-center justify-between text-xs shrink-0">
          <div className="flex items-center gap-2 text-[#4B5563] dark:text-zinc-400">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span className="hidden sm:inline">DPDP Act 2023 Statutory Compliance &bull; 100% In-Browser Privacy</span>
            <span className="sm:hidden">DPDP 2023 Compliant</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-blue-600 dark:bg-zinc-800 hover:bg-blue-700 dark:hover:bg-zinc-700 text-white font-bold text-xs transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>

      </div>
    </div>,
    document.body
  );
};
