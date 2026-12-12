import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  GlassButton,
  GlassTabs,
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupText,
} from '@/components/liquid-glass';
import { GlassInput } from '@/components/liquid-glass/glass-input';
import {
  GitCompare,
  FileText,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Download,
  X,
  Plus,
  Minus,
  AlertCircle,
  Eye,
  Type,
  Layers,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  ArrowRight,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Maximize2,
  FileCheck,
  FilePlus,
  FileMinus,
  Sparkles,
  ArrowUpDown,
  Trash2,
  Lock
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { AppTool, CompareMode, PageCompareResult, PdfCompareSummary } from '../types';
import { formatFileSize, inspectPdfQuickly, triggerFileDownload, isPdfFileOrBlob } from '../utils/pdfHelper';
import {
  comparePdfDocuments,
  generateComparisonPdfReport,
} from '../utils/compareEngine';
import { setActiveDocument, getActiveDocument } from '../utils/activeDocumentStore';
import { revealElement, scrollToUploadArea } from '../utils/scrollHelper';

interface PdfCompareToolProps {
  initialPdfBytes?: Uint8Array;
  initialDocName?: string;
  onSwitchTool: (tool: AppTool) => void;
  onOpenUploader?: () => void;
  onLoadGlobalDocument?: (bytes: Uint8Array, name: string) => void;
}

interface UploadedPdfState {
  bytes: Uint8Array;
  name: string;
  size: number;
  totalPages: number;
}

export const PdfCompareTool: React.FC<PdfCompareToolProps> = ({
  initialPdfBytes,
  initialDocName,
  onSwitchTool,
  onOpenUploader,
  onLoadGlobalDocument,
}) => {
  const fileInputARef = useRef<HTMLInputElement | null>(null);
  const fileInputBRef = useRef<HTMLInputElement | null>(null);

  // Upload States
  const [docA, setDocA] = useState<UploadedPdfState | null>(null);
  const [docB, setDocB] = useState<UploadedPdfState | null>(null);
  const [isDraggingA, setIsDraggingA] = useState<boolean>(false);
  const [isDraggingB, setIsDraggingB] = useState<boolean>(false);

  // Password States
  const [passwordA, setPasswordA] = useState<string>('');
  const [passwordB, setPasswordB] = useState<string>('');
  const [showPasswordA, setShowPasswordA] = useState<boolean>(false);
  const [showPasswordB, setShowPasswordB] = useState<boolean>(false);

  // Settings
  const [compareMode, setCompareMode] = useState<CompareMode>('both');
  const [viewMode, setViewMode] = useState<'side-by-side' | 'overlay'>('side-by-side');

  // Processing & Progress
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [progressText, setProgressText] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Comparison Results
  const [summary, setSummary] = useState<PdfCompareSummary | null>(null);

  // Reveal comparison result card when finished
  useEffect(() => {
    if (summary) {
      revealElement('#compare-result-card', { offset: 80, onlyIfNotVisible: false, focus: true });
    }
  }, [summary]);
  const [selectedPageIndex, setSelectedPageIndex] = useState<number>(0);
  const [zoomLevel, setZoomLevel] = useState<number>(1.0);
  const [isGeneratingReport, setIsGeneratingReport] = useState<boolean>(false);

  // Load initial document into Doc A if provided or from global active store
  useEffect(() => {
    if (initialPdfBytes && initialDocName) {
      if (!docA || docA.name !== initialDocName) {
        loadDocA(initialPdfBytes, initialDocName, false);
      }
    } else if (!initialPdfBytes && docA) {
      setDocA(null);
      setSummary(null);
    }
  }, [initialPdfBytes, initialDocName]);

  const loadDocA = async (bytes: Uint8Array, name: string, notifyGlobal = true) => {
    setErrorMessage(null);
    try {
      const cleanBytes = new Uint8Array(bytes.slice(0));
      const info = await inspectPdfQuickly(cleanBytes, false);
      setDocA({
        bytes: cleanBytes,
        name,
        size: cleanBytes.length,
        totalPages: info.totalPages,
      });
      setSummary(null);

      if (notifyGlobal) {
        if (onLoadGlobalDocument) {
          onLoadGlobalDocument(cleanBytes, name);
        } else {
          setActiveDocument(
            {
              name,
              type: 'pdf',
              pdfBytes: cleanBytes,
              totalPages: info.totalPages,
              fileSize: cleanBytes.length,
            },
            []
          );
        }
      }
    } catch (err: any) {
      console.error('Error loading Doc A:', err);
      setErrorMessage(`Original PDF Error: ${err?.message || 'Invalid or encrypted PDF.'}`);
    }
  };

  const loadDocB = async (bytes: Uint8Array, name: string) => {
    setErrorMessage(null);
    try {
      const cleanBytes = new Uint8Array(bytes.slice(0));
      const info = await inspectPdfQuickly(cleanBytes, false);
      setDocB({
        bytes: cleanBytes,
        name,
        size: cleanBytes.length,
        totalPages: info.totalPages,
      });
      setSummary(null);
    } catch (err: any) {
      console.error('Error loading Doc B:', err);
      setErrorMessage(`New PDF Error: ${err?.message || 'Invalid or encrypted PDF.'}`);
    }
  };

  const handleFileDrop = async (file: File, target: 'A' | 'B') => {
    if (!(await isPdfFileOrBlob(file))) {
      setErrorMessage('Please upload a valid PDF document (.pdf).');
      return;
    }
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    if (target === 'A') {
      await loadDocA(bytes, file.name, true);
    } else {
      await loadDocB(bytes, file.name);
    }
  };

  const handleStartCompare = async () => {
    if (!docA) {
      setErrorMessage('Please upload the Original PDF before comparing.');
      return;
    }
    if (!docB) {
      setErrorMessage('Please upload the New PDF to compare against.');
      return;
    }

    setIsProcessing(true);
    setErrorMessage(null);
    setProgressPercent(5);
    setProgressText('Initiating comparison...');

    try {
      const result = await comparePdfDocuments(
        docA.bytes,
        docA.name,
        docB.bytes,
        docB.name,
        compareMode,
        (pct, text) => {
          setProgressPercent(pct);
          setProgressText(text);
        },
        passwordA,
        passwordB
      );

      setSummary(result);
      revealElement('#compare-result-card', { offset: 80, onlyIfNotVisible: true, focus: true });
      // Auto-select first changed page if available, else first page
      const firstChangedIdx = result.pageResults.findIndex((p) => p.status !== 'unchanged');
      setSelectedPageIndex(firstChangedIdx !== -1 ? firstChangedIdx : 0);
      setZoomLevel(1.0);

      try {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.7 },
          colors: ['#06b6d4', '#3b82f6', '#10b981'],
        });
      } catch {}
    } catch (err: any) {
      console.error('PDF Comparison failed:', err);
      const msg = err?.message || 'Comparison failed. The PDF structure may be unsupported.';
      if (msg.includes('Original PDF') && msg.toLowerCase().includes('password')) {
        setShowPasswordA(true);
      }
      if (msg.includes('New PDF') && msg.toLowerCase().includes('password')) {
        setShowPasswordB(true);
      }
      setErrorMessage(msg);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleResetAll = () => {
    setDocA(null);
    setDocB(null);
    setSummary(null);
    setErrorMessage(null);
    setSelectedPageIndex(0);
    setZoomLevel(1.0);
    if (fileInputARef.current) fileInputARef.current.value = '';
    if (fileInputBRef.current) fileInputBRef.current.value = '';
    scrollToUploadArea();
  };

  const handleDownloadReport = async () => {
    if (!summary) return;
    setIsGeneratingReport(true);
    try {
      const reportBytes = await generateComparisonPdfReport(summary);
      const cleanA = summary.docAName.replace(/\.pdf$/i, '');
      const cleanB = summary.docBName.replace(/\.pdf$/i, '');
      const reportFileName = `Comparison-Report-${cleanA}-vs-${cleanB}.pdf`;
      triggerFileDownload(reportBytes, reportFileName);
    } catch (err: any) {
      console.error('Failed to generate PDF report:', err);
      setErrorMessage('Failed to compile PDF report: ' + (err?.message || 'Unknown error'));
    } finally {
      setIsGeneratingReport(false);
    }
  };

  const selectedResult: PageCompareResult | undefined = summary?.pageResults[selectedPageIndex];

  // Difference Navigation Helper
  const navigateDifference = (direction: 'prev' | 'next') => {
    if (!summary) return;
    const changedIndices = summary.pageResults
      .map((p, idx) => (p.status !== 'unchanged' ? idx : -1))
      .filter((idx) => idx !== -1);

    if (changedIndices.length === 0) return;

    if (direction === 'next') {
      const nextIdx = changedIndices.find((idx) => idx > selectedPageIndex);
      if (nextIdx !== undefined) {
        setSelectedPageIndex(nextIdx);
      } else {
        setSelectedPageIndex(changedIndices[0]);
      }
    } else {
      const prevIndices = changedIndices.filter((idx) => idx < selectedPageIndex);
      if (prevIndices.length > 0) {
        setSelectedPageIndex(prevIndices[prevIndices.length - 1]);
      } else {
        setSelectedPageIndex(changedIndices[changedIndices.length - 1]);
      }
    }
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      {/* Hidden File Inputs */}
      <input
        ref={fileInputARef}
        type="file"
        accept=".pdf,application/pdf"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files[0]) {
            handleFileDrop(e.target.files[0], 'A');
          }
        }}
      />
      <input
        ref={fileInputBRef}
        type="file"
        accept=".pdf,application/pdf"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files[0]) {
            handleFileDrop(e.target.files[0], 'B');
          }
        }}
      />

      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.08] dark:border-white/[0.10] shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.08] text-[#0071E3] dark:text-[#0A84FF] flex items-center justify-center shrink-0">
            <GitCompare className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-semibold text-[#1D1D1F] dark:text-white tracking-tight">
                PDF Compare
              </h2>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-300 border border-black/[0.06] dark:border-white/[0.08]">
                Visual & Text Diff
              </span>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Compare two PDF files and find what changed.
            </p>
          </div>
        </div>
      </div>

      {/* Error Notice */}
      {errorMessage && (
        <div className="p-4 bg-rose-950/60 border border-rose-500/30 text-rose-200 text-xs rounded-2xl flex items-start gap-3 animate-in fade-in">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div className="flex-1 space-y-1">
            <span className="font-semibold block">Notice</span>
            <p>{errorMessage}</p>
          </div>
          <GlassButton
            type="button"
            size="sm"
            material="tinted"
            aria-label="Dismiss error"
            onClick={() => setErrorMessage(null)}
            className="bg-rose-500/15 hover:bg-rose-500/25 text-rose-200"
          >
            <X className="w-4 h-4" />
          </GlassButton>
        </div>
      )}

      {/* WORKSPACE AREA */}
      <div className="bg-[#1C1C1E] border border-white/[0.10] rounded-2xl p-4 xs:p-6 sm:p-8 space-y-6">
        {/* STEP 1: TWO UPLOAD SLOTS (BEFORE COMPARISON) */}
        {!summary && (
          <div data-upload-area="true" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* SLOT 1: ORIGINAL PDF */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#0A84FF]" />
                    Original PDF (Document A)
                  </span>
                  {docA && (
                    <span className="text-[11px] text-zinc-500 font-mono">
                      {docA.totalPages} {docA.totalPages === 1 ? 'Page' : 'Pages'}
                    </span>
                  )}
                </div>

                {!docA ? (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingA(true);
                    }}
                    onDragLeave={(e) => {
                      e.preventDefault();
                      setIsDraggingA(false);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDraggingA(false);
                      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                        handleFileDrop(e.dataTransfer.files[0], 'A');
                      }
                    }}
                    onClick={() => fileInputARef.current?.click()}
                    className={`cursor-pointer border border-dashed rounded-2xl p-7 text-center transition-all group min-h-[170px] flex flex-col items-center justify-center ${
                      isDraggingA
                        ? 'border-[#0A84FF]/70 bg-[#0A84FF]/10'
                        : 'border-white/[0.16] hover:border-[#0A84FF]/50 bg-[#141416] hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="w-10 h-10 mb-2.5 rounded-xl bg-white/[0.06] border border-white/[0.08] text-[#0A84FF] flex items-center justify-center group-hover:scale-105 transition-transform">
                      <FileText className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-semibold text-white mb-1">
                      Drop Original PDF
                    </span>
                    <span className="text-[11px] text-zinc-400">
                      or <span className="text-[#0A84FF] underline font-semibold">Browse</span>
                    </span>
                  </div>
                ) : (
                  <div className="p-4 rounded-2xl bg-[#141416] border border-white/[0.08] space-y-3 min-h-[170px]">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-white/[0.06] text-[#0A84FF] border border-white/[0.08] flex items-center justify-center shrink-0 mt-0.5">
                          <FileText className="w-5 h-5" />
                        </div>
                        <div className="min-w-0 space-y-1">
                          <div className="text-xs font-semibold text-white truncate max-w-[130px] xs:max-w-[200px]" title={docA.name}>
                            {docA.name}
                          </div>
                          <div className="text-[11px] text-zinc-400 font-mono">
                            {formatFileSize(docA.size)} • {docA.totalPages} {docA.totalPages === 1 ? 'Page' : 'Pages'}
                          </div>
                          <div className="text-[10px] text-emerald-400 font-semibold flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> Ready for Comparison
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col gap-2 shrink-0">
                        <GlassButton
                          type="button"
                          size="sm"
                          material="tinted"
                          onClick={() => fileInputARef.current?.click()}
                          className="bg-black/[0.05] dark:bg-white/[0.08] hover:bg-black/[0.10] dark:hover:bg-white/[0.12] text-[11px] font-semibold text-[#1D1D1F] dark:text-zinc-200"
                        >
                          Replace
                        </GlassButton>
                        <GlassButton
                          type="button"
                          size="sm"
                          material="tinted"
                          onClick={() => {
                            setDocA(null);
                            setPasswordA('');
                            setShowPasswordA(false);
                          }}
                          className="bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 text-[11px] font-semibold"
                          title="Remove Document A"
                        >
                          <Trash2 className="w-3 h-3 text-rose-400" />
                          <span>Remove</span>
                        </GlassButton>
                      </div>
                    </div>

                    {showPasswordA && (
                      <div className="pt-2 border-t border-white/[0.08] space-y-1.5 animate-in fade-in">
                        <label className="text-[11px] font-semibold text-amber-400 flex items-center gap-1.5">
                          <Lock className="w-3.5 h-3.5 text-amber-400" /> Document A Password:
                        </label>
                        <GlassInput
                          size="sm"
                          material="tinted"
                          clearable={false}
                          type="password"
                          value={passwordA}
                          onValueChange={setPasswordA}
                          placeholder="Enter password to decrypt Original PDF"
                          className="w-full bg-black/[0.05] dark:bg-white/[0.06] text-[#1D1D1F] dark:text-white"
                          inputClassName="text-xs text-[#1D1D1F] dark:text-white placeholder:text-zinc-500 font-mono"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* SLOT 2: NEW PDF */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                    New PDF (Document B)
                  </span>
                  {docB && (
                    <span className="text-[11px] text-zinc-500 font-mono">
                      {docB.totalPages} {docB.totalPages === 1 ? 'Page' : 'Pages'}
                    </span>
                  )}
                </div>

                {!docB ? (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingB(true);
                    }}
                    onDragLeave={(e) => {
                      e.preventDefault();
                      setIsDraggingB(false);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDraggingB(false);
                      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                        handleFileDrop(e.dataTransfer.files[0], 'B');
                      }
                    }}
                    onClick={() => fileInputBRef.current?.click()}
                    className={`cursor-pointer border border-dashed rounded-2xl p-7 text-center transition-all group min-h-[170px] flex flex-col items-center justify-center ${
                      isDraggingB
                        ? 'border-emerald-400/70 bg-emerald-500/10'
                        : 'border-white/[0.16] hover:border-emerald-400/50 bg-[#141416] hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="w-10 h-10 mb-2.5 rounded-xl bg-white/[0.06] border border-white/[0.08] text-emerald-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                      <FileText className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-semibold text-white mb-1">
                      Drop New PDF
                    </span>
                    <span className="text-[11px] text-zinc-400">
                      or <span className="text-emerald-400 underline font-semibold">Browse</span>
                    </span>
                  </div>
                ) : (
                  <div className="p-4 rounded-2xl bg-[#141416] border border-white/[0.08] space-y-3 min-h-[170px]">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-white/[0.06] text-emerald-400 border border-white/[0.08] flex items-center justify-center shrink-0 mt-0.5">
                          <FileText className="w-5 h-5" />
                        </div>
                        <div className="min-w-0 space-y-1">
                          <div className="text-xs font-semibold text-white truncate max-w-[130px] xs:max-w-[200px]" title={docB.name}>
                            {docB.name}
                          </div>
                          <div className="text-[11px] text-zinc-400 font-mono">
                            {formatFileSize(docB.size)} • {docB.totalPages} {docB.totalPages === 1 ? 'Page' : 'Pages'}
                          </div>
                          <div className="text-[10px] text-emerald-400 font-semibold flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> Ready for Comparison
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col gap-2 shrink-0">
                        <GlassButton
                          type="button"
                          size="sm"
                          material="tinted"
                          onClick={() => fileInputBRef.current?.click()}
                          className="bg-black/[0.05] dark:bg-white/[0.08] hover:bg-black/[0.10] dark:hover:bg-white/[0.12] text-[11px] font-semibold text-[#1D1D1F] dark:text-zinc-200"
                        >
                          Replace
                        </GlassButton>
                        <GlassButton
                          type="button"
                          size="sm"
                          material="tinted"
                          onClick={() => {
                            setDocB(null);
                            setPasswordB('');
                            setShowPasswordB(false);
                          }}
                          className="bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 text-[11px] font-semibold"
                          title="Remove Document B"
                        >
                          <Trash2 className="w-3 h-3 text-rose-400" />
                          <span>Remove</span>
                        </GlassButton>
                      </div>
                    </div>

                    {showPasswordB && (
                      <div className="pt-2 border-t border-white/[0.08] space-y-1.5 animate-in fade-in">
                        <label className="text-[11px] font-semibold text-amber-400 flex items-center gap-1.5">
                          <Lock className="w-3.5 h-3.5 text-amber-400" /> Document B Password:
                        </label>
                        <GlassInput
                          size="sm"
                          material="tinted"
                          clearable={false}
                          type="password"
                          value={passwordB}
                          onValueChange={setPasswordB}
                          placeholder="Enter password to decrypt New PDF"
                          className="w-full bg-black/[0.05] dark:bg-white/[0.06] text-[#1D1D1F] dark:text-white"
                          inputClassName="text-xs text-[#1D1D1F] dark:text-white placeholder:text-zinc-500 font-mono"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* COMPARISON MODE SELECTOR */}
            <div className="p-4 bg-[#141416] border border-white/[0.08] rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-xs font-semibold text-white block">Comparison Mode</span>
                <span className="text-[11px] text-zinc-400">
                  Select whether to compare layout visuals, extracted text, or both.
                </span>
              </div>

              <GlassTabs<CompareMode>
                aria-label="Comparison mode"
                size="sm"
                value={compareMode}
                onValueChange={setCompareMode}
                highlightClassName="bg-[#0A84FF] text-white"
                className="self-start sm:self-auto"
                options={[
                  { value: 'visual', label: 'Visual', icon: <Eye className="w-3.5 h-3.5" /> },
                  { value: 'text', label: 'Text', icon: <Type className="w-3.5 h-3.5" /> },
                  { value: 'both', label: 'Both', icon: <Layers className="w-3.5 h-3.5" /> },
                ]}
              />
            </div>

            {/* COMPARE ACTION BUTTON */}
            <div className="pt-2">
              <GlassButton
                type="button"
                size="xl"
                material="tinted"
                disabled={!docA || !docB || isProcessing}
                onClick={handleStartCompare}
                className="w-full bg-[#0A84FF] hover:bg-[#1E8EFF] text-white font-semibold text-sm"
              >
                {isProcessing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>{progressText || 'Comparing Documents...'} ({progressPercent}%)</span>
                  </>
                ) : (
                  <>
                    <GitCompare className="w-4 h-4" />
                    <span>Compare PDFs →</span>
                  </>
                )}
              </GlassButton>
            </div>
          </div>
        )}

        {/* STEP 2: COMPARISON RESULTS DASHBOARD */}
        {summary && (
          <div
            id="compare-result-card"
            data-result-area="true"
            className="space-y-6 animate-in fade-in"
          >
            {/* Top Summary Banner */}
            <div className="p-4 xs:p-5 sm:p-6 rounded-2xl bg-[#141416] border border-white/[0.08] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/12 border border-emerald-500/25 text-emerald-400 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-white flex items-center gap-2">
                      <span>✓ Comparison Complete</span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/[0.06] text-zinc-300 border border-white/[0.08]">
                        {summary.mode.toUpperCase()} MODE
                      </span>
                    </h3>
                    <p className="text-xs text-zinc-400 mt-0.5 truncate max-w-lg font-mono">
                      {summary.docAName} vs {summary.docBName}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-auto flex-wrap">
                  <GlassButton
                    type="button"
                    size="md"
                    material="tinted"
                    disabled={isGeneratingReport}
                    onClick={handleDownloadReport}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs"
                  >
                    {isGeneratingReport ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Download className="w-3.5 h-3.5" />
                    )}
                    <span>Download Report</span>
                  </GlassButton>

                  <GlassButton
                    type="button"
                    size="md"
                    material="tinted"
                    onClick={handleResetAll}
                    className="bg-black/[0.05] dark:bg-white/[0.08] hover:bg-black/[0.10] dark:hover:bg-white/[0.12] text-xs font-semibold text-[#1D1D1F] dark:text-zinc-200"
                  >
                    Compare Another
                  </GlassButton>
                </div>
              </div>

              {/* Compact Summary Metrics (5 boxes) */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2">
                <div className="bg-[#1C1C1E] p-3 rounded-xl border border-white/[0.08]">
                  <span className="text-[10px] text-zinc-400 font-semibold block">Pages Compared</span>
                  <span className="text-sm font-semibold text-white font-mono tabular-nums">
                    {summary.totalPagesCompared}
                  </span>
                </div>

                <div className="bg-[#1C1C1E] p-3 rounded-xl border border-white/[0.08]">
                  <span className="text-[10px] text-emerald-400 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Unchanged
                  </span>
                  <span className="text-sm font-semibold text-emerald-300 font-mono tabular-nums">
                    {summary.unchangedCount}
                  </span>
                </div>

                <div className="bg-[#1C1C1E] p-3 rounded-xl border border-white/[0.08]">
                  <span className="text-[10px] text-amber-400 font-semibold flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> Changed
                  </span>
                  <span className="text-sm font-semibold text-amber-300 font-mono tabular-nums">
                    {summary.changedCount}
                  </span>
                </div>

                <div className="bg-[#1C1C1E] p-3 rounded-xl border border-white/[0.08]">
                  <span className="text-[10px] text-[#0A84FF] font-semibold flex items-center gap-1">
                    <FilePlus className="w-3 h-3" /> Added
                  </span>
                  <span className="text-sm font-semibold text-[#0A84FF] font-mono tabular-nums">
                    {summary.addedCount}
                  </span>
                </div>

                <div className="bg-[#1C1C1E] p-3 rounded-xl border border-white/[0.08]">
                  <span className="text-[10px] text-rose-400 font-semibold flex items-center gap-1">
                    <FileMinus className="w-3 h-3" /> Removed
                  </span>
                  <span className="text-sm font-semibold text-rose-300 font-mono tabular-nums">
                    {summary.removedCount}
                  </span>
                </div>
              </div>
            </div>

            {/* MAIN COMPARISON WORKSPACE: LEFT PAGE LIST + RIGHT DIFF VIEWER */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-1">
              {/* LEFT: PAGE-BY-PAGE RESULT LIST (4 cols) */}
              <div className="lg:col-span-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-white">Pages Breakdown</span>
                  <span className="text-zinc-500 font-mono text-[11px] tabular-nums">
                    {summary.pageResults.length} {summary.pageResults.length === 1 ? 'Page' : 'Pages'}
                  </span>
                </div>

                <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
                  {summary.pageResults.map((pageRes, idx) => {
                    const isSelected = selectedPageIndex === idx;
                    let badgeClass = 'bg-emerald-500/12 text-emerald-300 border-emerald-500/25';
                    let icon = <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />;
                    let label = 'Unchanged';

                    if (pageRes.status === 'modified') {
                      badgeClass = 'bg-amber-500/12 text-amber-300 border-amber-500/25';
                      icon = <AlertCircle className="w-3.5 h-3.5 text-amber-400" />;
                      label = 'Changed';
                    } else if (pageRes.status === 'added') {
                      badgeClass = 'bg-[#0A84FF]/12 text-[#409CFF] border-[#0A84FF]/25';
                      icon = <Plus className="w-3.5 h-3.5 text-[#0A84FF]" />;
                      label = 'Added';
                    } else if (pageRes.status === 'removed') {
                      badgeClass = 'bg-rose-500/12 text-rose-300 border-rose-500/25';
                      icon = <Minus className="w-3.5 h-3.5 text-rose-400" />;
                      label = 'Removed';
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setSelectedPageIndex(idx)}
                        className={`w-full p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2.5 ${
                          isSelected
                            ? 'bg-[#0A84FF]/12 border-[#0A84FF]/45'
                            : 'bg-[#141416] border-white/[0.08] hover:border-white/[0.14] hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {icon}
                          <div className="min-w-0">
                            <span className="text-xs font-semibold text-white block">
                              Page {idx + 1}
                            </span>
                            <span className="text-[10px] text-zinc-400 font-mono block">
                              A:{pageRes.pageNumberA ?? '—'} | B:{pageRes.pageNumberB ?? '—'}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${badgeClass}`}>
                            {label}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* RIGHT: COMPARISON VIEWER (8 cols) */}
              <div className="lg:col-span-8 space-y-4">
                {selectedResult && (
                  <div className="p-4 sm:p-5 rounded-2xl bg-[#141416] border border-white/[0.08] space-y-4">
                    {/* Viewer Header & Controls */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/[0.08]">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-semibold text-white">
                            Page {selectedPageIndex + 1} Inspection
                          </h4>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                              selectedResult.status === 'unchanged'
                                ? 'bg-emerald-500/12 text-emerald-400 border-emerald-500/25'
                                : selectedResult.status === 'modified'
                                ? 'bg-amber-500/12 text-amber-400 border-amber-500/25'
                                : selectedResult.status === 'added'
                                ? 'bg-[#0A84FF]/12 text-[#0A84FF] border-[#0A84FF]/25'
                                : 'bg-rose-500/12 text-rose-400 border-rose-500/25'
                            }`}
                          >
                            {selectedResult.status.toUpperCase()}
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-400 mt-0.5">
                          {selectedResult.status === 'unchanged'
                            ? 'Both documents have identical layout and text on this page.'
                            : selectedResult.status === 'added'
                            ? 'This page exists only in the New Document (Document B).'
                            : selectedResult.status === 'removed'
                            ? 'This page was removed and only exists in the Original Document (Document A).'
                            : `Differences: ${selectedResult.diffCount} item(s) • ${selectedResult.textDiffScore}% text diff`}
                        </p>
                      </div>

                      {/* View Mode & Difference Navigation */}
                      <div className="flex flex-wrap items-center gap-2 self-end sm:self-auto">
                        {/* Difference Navigation buttons */}
                        <GlassButtonGroup size="sm" material="tinted" aria-label="Difference navigation" className="bg-black/[0.05] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-zinc-200">
                          <GlassButtonGroupItem
                            type="button"
                            onClick={() => navigateDifference('prev')}
                            title="Previous Difference"
                            className="text-[11px] font-semibold"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Prev Diff</span>
                          </GlassButtonGroupItem>
                          <GlassButtonGroupItem
                            type="button"
                            onClick={() => navigateDifference('next')}
                            title="Next Difference"
                            className="text-[11px] font-semibold"
                          >
                            <span className="hidden sm:inline">Next Diff</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </GlassButtonGroupItem>
                        </GlassButtonGroup>

                        {/* Side by Side vs Overlay Toggle */}
                        <GlassTabs<'side-by-side' | 'overlay'>
                          aria-label="Diff view mode"
                          size="sm"
                          value={viewMode}
                          onValueChange={setViewMode}
                          highlightClassName="bg-[#0A84FF] text-white"
                          options={[
                            { value: 'side-by-side', label: 'Side-by-Side' },
                            { value: 'overlay', label: 'Overlay' },
                          ]}
                        />

                        {/* Zoom Controls */}
                        <GlassButtonGroup size="sm" material="tinted" aria-label="Zoom controls" className="bg-black/[0.05] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-zinc-300">
                          <GlassButtonGroupItem
                            type="button"
                            onClick={() => setZoomLevel((z) => Math.max(0.6, z - 0.2))}
                            aria-label="Zoom Out"
                            title="Zoom Out"
                          >
                            <ZoomOut className="w-3.5 h-3.5" />
                          </GlassButtonGroupItem>
                          <GlassButtonGroupText className="text-[10px] font-mono text-zinc-600 dark:text-zinc-300">
                            {Math.round(zoomLevel * 100)}%
                          </GlassButtonGroupText>
                          <GlassButtonGroupItem
                            type="button"
                            onClick={() => setZoomLevel((z) => Math.min(2.0, z + 0.2))}
                            aria-label="Zoom In"
                            title="Zoom In"
                          >
                            <ZoomIn className="w-3.5 h-3.5" />
                          </GlassButtonGroupItem>
                        </GlassButtonGroup>
                      </div>
                    </div>

                    {/* VISUAL COMPARISON CANVAS DISPLAY */}
                    {viewMode === 'side-by-side' ? (
                      /* SIDE BY SIDE VIEW */
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Doc A Column */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-semibold text-[#0A84FF] flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#0A84FF]" />
                              Original (Doc A)
                            </span>
                            <span className="text-zinc-500 font-mono">
                              {selectedResult.pageNumberA ? `Page ${selectedResult.pageNumberA}` : 'Omitted'}
                            </span>
                          </div>
                          <div className="bg-[#0D0D0F] border border-white/[0.08] rounded-xl p-3 flex items-center justify-center min-h-[300px] overflow-auto">
                            {selectedResult.previewUrlA ? (
                              <img
                                src={selectedResult.previewUrlA}
                                alt="Original PDF Page"
                                style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'top center' }}
                                className="max-w-full h-auto rounded shadow transition-transform"
                              />
                            ) : (
                              <div className="text-center p-6 text-zinc-600 text-xs">
                                <FileMinus className="w-8 h-8 mx-auto mb-2 opacity-40" />
                                <span>Page does not exist in Original PDF</span>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Doc B Column */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-semibold text-emerald-400 flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                              New (Doc B)
                            </span>
                            <span className="text-zinc-500 font-mono">
                              {selectedResult.pageNumberB ? `Page ${selectedResult.pageNumberB}` : 'Omitted'}
                            </span>
                          </div>
                          <div className="bg-[#0D0D0F] border border-white/[0.08] rounded-xl p-3 flex items-center justify-center min-h-[300px] overflow-auto">
                            {selectedResult.previewUrlB ? (
                              <img
                                src={selectedResult.previewUrlB}
                                alt="New PDF Page"
                                style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'top center' }}
                                className="max-w-full h-auto rounded shadow transition-transform"
                              />
                            ) : (
                              <div className="text-center p-6 text-zinc-600 text-xs">
                                <FilePlus className="w-8 h-8 mx-auto mb-2 opacity-40" />
                                <span>Page removed from New PDF</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : (
                      /* OVERLAY / DIFFERENCE MASK VIEW */
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-semibold text-rose-400 flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-rose-500" />
                            Visual Difference Heatmap (Red = Pixel Changes)
                          </span>
                          <span className="text-zinc-400 font-mono">
                            {selectedResult.visualDiffScore}% Pixel Delta
                          </span>
                        </div>

                        <div className="bg-[#0D0D0F] border border-white/[0.08] rounded-xl p-4 flex items-center justify-center min-h-[360px] overflow-auto">
                          {selectedResult.visualDiffDataUrl ? (
                            <img
                              src={selectedResult.visualDiffDataUrl}
                              alt="Visual Difference Heatmap"
                              style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'top center' }}
                              className="max-w-full h-auto rounded shadow transition-transform"
                            />
                          ) : (
                            <div className="text-center p-6 text-zinc-500 text-xs">
                              No visual difference data available for this page.
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* TEXT DIFFERENCES INLINE INSPECTION */}
                    {selectedResult.textDiffChunks && selectedResult.textDiffChunks.length > 0 && (
                      <div className="space-y-2 pt-3 border-t border-white/[0.08]">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-white flex items-center gap-1.5">
                            <Type className="w-4 h-4 text-[#0A84FF]" />
                            <span>Granular Text Differences</span>
                          </span>

                          <div className="flex items-center gap-3 text-[11px]">
                            <span className="flex items-center gap-1 text-emerald-400">
                              <span className="w-2 h-2 rounded bg-emerald-500" />
                              <span>+ Added Text</span>
                            </span>
                            <span className="flex items-center gap-1 text-rose-400">
                              <span className="w-2 h-2 rounded bg-rose-500" />
                              <span>− Removed Text</span>
                            </span>
                          </div>
                        </div>

                        <div className="p-4 rounded-xl bg-[#0D0D0F] border border-white/[0.08] font-mono text-xs leading-relaxed max-h-[220px] overflow-y-auto whitespace-pre-wrap select-text">
                          {selectedResult.textDiffChunks.map((chunk, cIdx) => {
                            if (chunk.type === 'added') {
                              return (
                                <span
                                  key={cIdx}
                                  className="bg-emerald-950/80 text-emerald-300 border-b border-emerald-500 px-1 py-0.5 rounded mx-0.5 font-semibold"
                                  title="Added in New Document"
                                >
                                  {chunk.value}
                                </span>
                              );
                            }
                            if (chunk.type === 'removed') {
                              return (
                                <span
                                  key={cIdx}
                                  className="bg-rose-950/80 text-rose-300 line-through border-b border-rose-500 px-1 py-0.5 rounded mx-0.5 opacity-80"
                                  title="Removed from Original Document"
                                >
                                  {chunk.value}
                                </span>
                              );
                            }
                            return (
                              <span key={cIdx} className="text-zinc-300">
                                {chunk.value}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Trust Banner */}
      <div className="p-4 rounded-2xl bg-[#141416] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-zinc-400">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>
            <strong className="text-zinc-200 font-semibold">Private:</strong> Both PDFs stay on your device and are never modified.
          </span>
        </div>
      </div>
    </div>
  );
};
