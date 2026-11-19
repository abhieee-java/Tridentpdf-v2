import React, { useState, useMemo, useEffect } from 'react';
import {
  Scissors,
  Download,
  AlertTriangle,
  AlertOctagon,
  FileText,
  Layers,
  Sparkles,
  Archive,
  CheckCircle2,
  HelpCircle,
  FolderDown,
  ArrowRight,
  Eye,
  Plus,
  Minus,
  RefreshCw,
  Sliders,
  FileCheck2,
  Copy,
  Info,
  Trash2
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { DocumentInfo, DocumentPage, SplitMode, SplitPartPlan } from '../types';
import {
  validateSplitIntoParts,
  calculateSplitPartsPlan,
  parseRangeString,
  executeSplitPdf,
  createZipFromSplitParts,
  triggerFileDownload
} from '../utils/pdfHelper';
import { revealElement } from '../utils/scrollHelper';

interface PdfSplitterToolProps {
  documentInfo: DocumentInfo;
  pages: DocumentPage[];
  onOpenUploader: () => void;
  onSwitchTool: (tool: 'home' | 'split' | 'sign' | 'merge' | 'organize') => void;
}

export const PdfSplitterTool: React.FC<PdfSplitterToolProps> = ({
  documentInfo,
  pages,
  onOpenUploader,
  onSwitchTool,
}) => {
  const totalPages = pages.length;

  // Split configurations
  const [splitMode, setSplitMode] = useState<SplitMode>('parts');
  const [numParts, setNumParts] = useState<number>(() => Math.min(2, Math.max(1, totalPages)));
  const [customRanges, setCustomRanges] = useState<string>('');
  const [everyNCount, setEveryNCount] = useState<number>(1);
  const [selectedExtractPages, setSelectedExtractPages] = useState<number[]>([1]);

  // Processing & Export states
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [processingStatus, setProcessingStatus] = useState<string>('');
  const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [previewPart, setPreviewPart] = useState<SplitPartPlan | null>(null);

  // Initialize sensible defaults when document changes
  useEffect(() => {
    if (totalPages >= 2) {
      setNumParts(2);
      const half = Math.ceil(totalPages / 2);
      setCustomRanges(`1-${half}, ${half + 1}-${totalPages}`);
    } else {
      setNumParts(1);
      setCustomRanges('1');
    }
  }, [totalPages]);

  // Auto-dismiss success notification & reveal result banner
  useEffect(() => {
    if (downloadSuccess) {
      revealElement('#split-success-banner', { offset: 80, onlyIfNotVisible: false, focus: true });
      const timer = setTimeout(() => setDownloadSuccess(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [downloadSuccess]);

  // Auto-dismiss error notification
  useEffect(() => {
    if (downloadError) {
      const timer = setTimeout(() => setDownloadError(null), 6000);
      return () => clearTimeout(timer);
    }
  }, [downloadError]);

  /* =========================================================================
     VALIDATION & PLAN CALCULATION
     ========================================================================= */

  const { validation, activePlans } = useMemo(() => {
    if (splitMode === 'parts') {
      const val = validateSplitIntoParts(totalPages, numParts);
      if (!val.isValid) {
        return {
          validation: val,
          activePlans: [],
        };
      }
      const plans = calculateSplitPartsPlan(totalPages, numParts, documentInfo.name, pages);
      return {
        validation: val,
        activePlans: plans,
      };
    }

    if (splitMode === 'ranges') {
      const parsed = parseRangeString(customRanges, totalPages, documentInfo.name, pages);
      return {
        validation: parsed.validation,
        activePlans: parsed.plans,
      };
    }

    if (splitMode === 'every-n') {
      if (everyNCount < 1) {
        return {
          validation: {
            isValid: false,
            errorMessage: 'Pages per split must be at least 1.',
            warningMessage: null,
            canFix: true,
            suggestedFixLabel: 'Set to 1 page',
          },
          activePlans: [],
        };
      }

      if (everyNCount > totalPages) {
        return {
          validation: {
            isValid: false,
            errorMessage: `Cannot split every ${everyNCount} pages: Document only has ${totalPages} page${totalPages === 1 ? '' : 's'}.`,
            warningMessage: null,
            canFix: true,
            suggestedFixLabel: `Set to max ${totalPages} pages`,
          },
          activePlans: [],
        };
      }

      const calculatedNumParts = Math.ceil(totalPages / everyNCount);
      const plans: SplitPartPlan[] = [];
      const cleanBaseName = documentInfo.name.replace(/\.[^/.]+$/, '');

      for (let i = 0; i < calculatedNumParts; i++) {
        const startPage = i * everyNCount + 1;
        const endPage = Math.min((i + 1) * everyNCount, totalPages);
        const pageNumbers: number[] = [];
        const thumbnailUris: string[] = [];

        for (let p = startPage; p <= endPage; p++) {
          pageNumbers.push(p);
          const matched = pages.find((pg) => pg.pageNumber === p);
          if (matched) thumbnailUris.push(matched.imageUri);
        }

        plans.push({
          partIndex: i + 1,
          name: `${cleanBaseName}_part_${i + 1}_(pg${startPage}-${endPage}).pdf`,
          startPage,
          endPage,
          pageNumbers,
          pageCount: pageNumbers.length,
          thumbnailUris,
        });
      }

      return {
        validation: {
          isValid: true,
          errorMessage: null,
          warningMessage: null,
          canFix: false,
        },
        activePlans: plans,
      };
    }

    if (splitMode === 'extract') {
      if (selectedExtractPages.length === 0) {
        return {
          validation: {
            isValid: false,
            errorMessage: 'Please select at least 1 page to extract.',
            warningMessage: null,
            canFix: false,
          },
          activePlans: [],
        };
      }

      const sortedPages = [...selectedExtractPages].sort((a, b) => a - b);
      const cleanBaseName = documentInfo.name.replace(/\.[^/.]+$/, '');
      const thumbnailUris: string[] = [];

      sortedPages.forEach((p) => {
        const matched = pages.find((pg) => pg.pageNumber === p);
        if (matched) thumbnailUris.push(matched.imageUri);
      });

      const plans: SplitPartPlan[] = [
        {
          partIndex: 1,
          name: `${cleanBaseName}_extracted_${sortedPages.length}_pages.pdf`,
          startPage: sortedPages[0],
          endPage: sortedPages[sortedPages.length - 1],
          pageNumbers: sortedPages,
          pageCount: sortedPages.length,
          thumbnailUris,
        },
      ];

      return {
        validation: {
          isValid: true,
          errorMessage: null,
          warningMessage: null,
          canFix: false,
        },
        activePlans: plans,
      };
    }

    return {
      validation: { isValid: false, errorMessage: 'Unknown mode', warningMessage: null, canFix: false },
      activePlans: [],
    };
  }, [splitMode, numParts, totalPages, customRanges, everyNCount, selectedExtractPages, documentInfo.name, pages]);

  /* =========================================================================
     EXPORT ACTIONS
     ========================================================================= */

  const handleDownloadAllPdfs = async () => {
    if (!validation.isValid || activePlans.length === 0) return;
    if (!documentInfo.pdfBytes) {
      setDownloadError('Original PDF data is not available.');
      return;
    }

    try {
      setIsProcessing(true);
      setDownloadError(null);
      setProcessingStatus(`Generating ${activePlans.length} PDF files...`);

      const splitResults = await executeSplitPdf(documentInfo.pdfBytes, activePlans);

      for (let i = 0; i < splitResults.length; i++) {
        const item = splitResults[i];
        setProcessingStatus(`Downloading Part ${i + 1} of ${splitResults.length} (${item.plan.name})...`);
        triggerFileDownload(item.pdfBytes, item.plan.name, 'application/pdf');
        if (i < splitResults.length - 1) {
          // Stagger download triggers so browser handles them smoothly
          await new Promise((resolve) => setTimeout(resolve, 350));
        }
      }

      confetti({
        particleCount: 60,
        spread: 60,
        origin: { y: 0.8 },
      });

      setDownloadSuccess(
        activePlans.length === 1
          ? `Successfully downloaded ${activePlans[0].name} as PDF!`
          : `Successfully downloaded all ${activePlans.length} parts as PDF files!`
      );
      revealElement('#split-success-banner', { offset: 80, onlyIfNotVisible: true, focus: true });
    } catch (err: any) {
      console.error(err);
      setDownloadError('Failed to split PDF: ' + (err?.message || 'Unknown error'));
      revealElement('#split-error-banner', { offset: 80, onlyIfNotVisible: true, focus: true });
    } finally {
      setIsProcessing(false);
      setProcessingStatus('');
    }
  };

  const handleExportAllZip = async () => {
    if (!validation.isValid || activePlans.length === 0) return;
    if (!documentInfo.pdfBytes) {
      setDownloadError('Original PDF data is not available.');
      return;
    }

    try {
      setIsProcessing(true);
      setDownloadError(null);
      setProcessingStatus(`Splitting PDF into ${activePlans.length} parts...`);

      const splitResults = await executeSplitPdf(documentInfo.pdfBytes, activePlans);
      setProcessingStatus(`Archiving into ZIP container...`);

      const cleanBaseName = documentInfo.name.replace(/\.[^/.]+$/, '');
      const zipBlob = await createZipFromSplitParts(
        splitResults,
        `${cleanBaseName}_split_${activePlans.length}_parts.zip`
      );

      triggerFileDownload(
        zipBlob,
        `${cleanBaseName}_split_${activePlans.length}_parts.zip`,
        'application/zip'
      );

      confetti({
        particleCount: 60,
        spread: 60,
        origin: { y: 0.8 },
      });

      setDownloadSuccess(`Successfully downloaded ${activePlans.length} split parts as ZIP!`);
      revealElement('#split-success-banner', { offset: 80, onlyIfNotVisible: true, focus: true });
    } catch (err: any) {
      console.error(err);
      setDownloadError('Failed to split PDF: ' + (err?.message || 'Unknown error'));
      revealElement('#split-error-banner', { offset: 80, onlyIfNotVisible: true, focus: true });
    } finally {
      setIsProcessing(false);
      setProcessingStatus('');
    }
  };

  const handleDownloadSinglePart = async (plan: SplitPartPlan) => {
    if (!documentInfo.pdfBytes) return;

    try {
      setIsProcessing(true);
      setDownloadError(null);
      setProcessingStatus(`Generating ${plan.name}...`);

      const results = await executeSplitPdf(documentInfo.pdfBytes, [plan]);
      if (results.length > 0) {
        triggerFileDownload(results[0].pdfBytes, plan.name, 'application/pdf');
        setDownloadSuccess(`Downloaded ${plan.name}`);
      }
    } catch (err: any) {
      console.error(err);
      setDownloadError('Download error: ' + (err?.message || 'Unknown error'));
    } finally {
      setIsProcessing(false);
      setProcessingStatus('');
    }
  };

  // Quick preset helper
  const handleSetPartCount = (count: number) => {
    setNumParts(Math.max(1, count));
  };

  const toggleExtractPage = (pageNum: number) => {
    setSelectedExtractPages((prev) =>
      prev.includes(pageNum) ? prev.filter((p) => p !== pageNum) : [...prev, pageNum]
    );
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Header Card */}
      <div className="bg-white dark:bg-[#0e0e14] border border-slate-200 dark:border-zinc-800/90 rounded-2xl p-4 xs:p-5 sm:p-6 shadow-xs dark:shadow-xl relative overflow-hidden transition-colors">
        <div className="absolute top-0 right-0 w-80 h-80 bg-blue-500/10 dark:bg-blue-600/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative z-10">
          <div className="flex items-start sm:items-center gap-3 xs:gap-3.5">
            <div className="w-11 h-11 xs:w-12 xs:h-12 rounded-2xl bg-gradient-to-tr from-cyan-500 to-blue-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-cyan-500/20">
              <Scissors className="w-5.5 h-5.5 xs:w-6 xs:h-6" />
            </div>
            <div>
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                <h2 className="text-base xs:text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                  PDF Splitter Studio
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] xs:text-xs font-bold bg-cyan-50 dark:bg-cyan-950/70 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800/80">
                  Exact Vector Separation
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mt-0.5 max-w-xl break-words leading-relaxed">
                Split <strong className="text-slate-700 dark:text-zinc-200 font-semibold break-all">{documentInfo.name}</strong> ({totalPages} Pages) into 2, 3, or any custom number of parts with zero quality loss.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto self-start lg:self-center flex-wrap sm:flex-nowrap">
            <button
              type="button"
              onClick={onOpenUploader}
              className="flex-1 sm:flex-initial justify-center px-3 sm:px-3.5 py-2 text-xs font-semibold text-rose-800 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/60 border border-rose-200 dark:border-rose-800/80 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 active:scale-95"
              title="Remove or select another PDF file"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Change / Remove</span>
            </button>
            <button
              type="button"
              onClick={() => onSwitchTool('sign')}
              className="flex-1 sm:flex-initial justify-center px-3 sm:px-3.5 py-2 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/50 border border-blue-200 dark:border-blue-800/70 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 active:scale-95"
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              <span>Signer</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Configuration Controls (5 cols) */}
        <div className="lg:col-span-5 space-y-5">
          {/* Split Mode Selector */}
          <div className="bg-white dark:bg-[#111118] border border-slate-200/80 dark:border-zinc-800 rounded-2xl p-5 shadow-xs dark:shadow-lg space-y-4 transition-colors">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400 flex items-center gap-2">
                <Sliders className="w-3.5 h-3.5 text-blue-500 dark:text-blue-400" />
                Split Mode
              </label>
              <span className="text-[11px] text-slate-400 dark:text-zinc-500 font-medium">
                Total Pages: <span className="text-slate-800 dark:text-zinc-300 font-bold">{totalPages}</span>
              </span>
            </div>

            {/* Mode Pills */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSplitMode('parts')}
                className={`flex items-center justify-center gap-2 p-3 rounded-xl text-xs font-bold transition-all cursor-pointer border text-left active:scale-95 ${
                  splitMode === 'parts'
                    ? 'bg-blue-600 text-white border-blue-500 shadow-md shadow-blue-600/30'
                    : 'bg-[#FAFAFB] hover:bg-blue-50/50 dark:bg-[#111118] dark:hover:bg-zinc-800/60 text-slate-700 dark:text-zinc-400 hover:text-blue-700 dark:hover:text-blue-400 border-[#E6E6EA] dark:border-zinc-800/80 hover:border-blue-300 dark:hover:border-blue-900/50'
                }`}
              >
                <Scissors className="w-4 h-4 shrink-0" />
                <span>N Equal Parts</span>
              </button>

              <button
                type="button"
                onClick={() => setSplitMode('ranges')}
                className={`flex items-center justify-center gap-2 p-3 rounded-xl text-xs font-bold transition-all cursor-pointer border text-left active:scale-95 ${
                  splitMode === 'ranges'
                    ? 'bg-blue-600 text-white border-blue-500 shadow-md shadow-blue-600/30'
                    : 'bg-[#FAFAFB] hover:bg-blue-50/50 dark:bg-[#111118] dark:hover:bg-zinc-800/60 text-slate-700 dark:text-zinc-400 hover:text-blue-700 dark:hover:text-blue-400 border-[#E6E6EA] dark:border-zinc-800/80 hover:border-blue-300 dark:hover:border-blue-900/50'
                }`}
              >
                <Layers className="w-4 h-4 shrink-0" />
                <span>Page Ranges</span>
              </button>

              <button
                type="button"
                onClick={() => setSplitMode('every-n')}
                className={`flex items-center justify-center gap-2 p-3 rounded-xl text-xs font-bold transition-all cursor-pointer border text-left active:scale-95 ${
                  splitMode === 'every-n'
                    ? 'bg-blue-600 text-white border-blue-500 shadow-md shadow-blue-600/30'
                    : 'bg-[#FAFAFB] hover:bg-blue-50/50 dark:bg-[#111118] dark:hover:bg-zinc-800/60 text-slate-700 dark:text-zinc-400 hover:text-blue-700 dark:hover:text-blue-400 border-[#E6E6EA] dark:border-zinc-800/80 hover:border-blue-300 dark:hover:border-blue-900/50'
                }`}
              >
                <FileText className="w-4 h-4 shrink-0" />
                <span>Every X Pages</span>
              </button>

              <button
                type="button"
                onClick={() => setSplitMode('extract')}
                className={`flex items-center justify-center gap-2 p-3 rounded-xl text-xs font-bold transition-all cursor-pointer border text-left active:scale-95 ${
                  splitMode === 'extract'
                    ? 'bg-blue-600 text-white border-blue-500 shadow-md shadow-blue-600/30'
                    : 'bg-[#FAFAFB] hover:bg-blue-50/50 dark:bg-[#111118] dark:hover:bg-zinc-800/60 text-slate-700 dark:text-zinc-400 hover:text-blue-700 dark:hover:text-blue-400 border-[#E6E6EA] dark:border-zinc-800/80 hover:border-blue-300 dark:hover:border-blue-900/50'
                }`}
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>Extract Pages</span>
              </button>
            </div>

            {/* MODE 1: SPLIT INTO N PARTS */}
            {splitMode === 'parts' && (
              <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-zinc-800/80">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-800 dark:text-zinc-300">
                      Number of Split Parts
                    </label>
                    <span className="text-xs text-slate-500 dark:text-zinc-400 font-mono">
                      {numParts} {numParts === 1 ? 'part' : 'parts'}
                    </span>
                  </div>

                  {/* Quick Preset Buttons */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[2, 3, 4, 5].map((count) => {
                      const isExcessive = count > totalPages;
                      return (
                        <button
                          key={count}
                          type="button"
                          onClick={() => handleSetPartCount(count)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer border active:scale-95 ${
                            numParts === count
                              ? 'bg-cyan-50 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border-cyan-300 dark:border-cyan-500/60 shadow-xs'
                              : isExcessive
                              ? 'bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300/80 border-rose-200 dark:border-rose-900/40 hover:bg-rose-100 dark:hover:bg-rose-900/40'
                              : 'bg-slate-100 dark:bg-zinc-800/80 text-slate-700 dark:text-zinc-300 border-slate-200 dark:border-zinc-700/60 hover:bg-slate-200 dark:hover:bg-zinc-700'
                          }`}
                          title={isExcessive ? `Exceeds total document pages (${totalPages})` : `Split into ${count} parts`}
                        >
                          {count} Parts {isExcessive && '⚠️'}
                        </button>
                      );
                    })}
                    {totalPages > 1 && (
                      <button
                        type="button"
                        onClick={() => handleSetPartCount(totalPages)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer border active:scale-95 ${
                          numParts === totalPages
                            ? 'bg-blue-50 dark:bg-blue-600/30 text-blue-700 dark:text-blue-300 border-blue-300 dark:border-blue-500'
                            : 'bg-slate-100 dark:bg-zinc-800/80 text-slate-700 dark:text-zinc-300 border-slate-200 dark:border-zinc-700/60 hover:bg-slate-200 dark:hover:bg-zinc-700'
                        }`}
                      >
                        1 Page Each ({totalPages} Parts)
                      </button>
                    )}
                  </div>

                  {/* Stepper + Input */}
                  <div className="flex items-center gap-3 pt-1">
                    <button
                      type="button"
                      aria-label="Decrease number of parts"
                      onClick={() => setNumParts((p) => Math.max(1, p - 1))}
                      disabled={numParts <= 1}
                      className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 disabled:opacity-30 disabled:pointer-events-none text-slate-700 dark:text-zinc-200 flex items-center justify-center border border-slate-200 dark:border-zinc-700 transition-all cursor-pointer active:scale-95"
                    >
                      <Minus className="w-4 h-4" />
                    </button>

                    <input
                      type="number"
                      min={1}
                      max={100}
                      aria-label="Number of split parts"
                      value={numParts}
                      onChange={(e) => setNumParts(parseInt(e.target.value, 10) || 1)}
                      className={`flex-1 text-center py-2.5 px-3 rounded-xl border text-sm font-bold font-mono focus:outline-none transition-colors ${
                        numParts > totalPages
                          ? 'border-rose-500 text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/20'
                          : 'border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white focus:border-blue-500'
                      }`}
                    />

                    <button
                      type="button"
                      aria-label="Increase number of parts"
                      onClick={() => setNumParts((p) => p + 1)}
                      className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 flex items-center justify-center border border-slate-200 dark:border-zinc-700 transition-all cursor-pointer active:scale-95"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Mathematical distribution preview note */}
                {validation.isValid && activePlans.length > 0 && (
                  <div className="p-3 bg-slate-50 dark:bg-zinc-900/90 rounded-xl border border-slate-200 dark:border-zinc-800/80 text-xs text-slate-600 dark:text-zinc-400 space-y-1">
                    <div className="flex items-center gap-1.5 text-slate-800 dark:text-zinc-300 font-semibold">
                      <Sparkles className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                      <span>Distribution Strategy</span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-zinc-400">
                      Splits {totalPages} pages into {numParts} parts:{' '}
                      {activePlans.map((p, i) => (
                        <span key={i} className="text-slate-900 dark:text-zinc-200">
                          Part {p.partIndex} ({p.pageCount} pg{p.pageCount > 1 ? 's' : ''}){i < activePlans.length - 1 ? ', ' : ''}
                        </span>
                      ))}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* MODE 2: CUSTOM RANGES */}
            {splitMode === 'ranges' && (
              <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-zinc-800/80">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold text-slate-800 dark:text-zinc-300">
                      Enter Page Ranges
                    </label>
                    <span className="text-[11px] text-slate-400 dark:text-zinc-500">
                      1 to {totalPages}
                    </span>
                  </div>
                  <input
                    type="text"
                    value={customRanges}
                    onChange={(e) => setCustomRanges(e.target.value)}
                    placeholder="e.g. 1-2, 3-5, 6"
                    className="w-full py-2.5 px-3 bg-slate-50 dark:bg-zinc-900 rounded-xl border border-slate-300 dark:border-zinc-700 text-sm text-slate-900 dark:text-white font-mono placeholder:text-slate-400 dark:placeholder:text-zinc-600 focus:outline-none focus:border-blue-500"
                  />
                </div>

                {/* Helper chips */}
                <div className="space-y-1.5">
                  <span className="text-[11px] text-slate-500 dark:text-zinc-400 block">Quick Range Templates:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {totalPages >= 2 && (
                      <button
                        type="button"
                        onClick={() => {
                          const half = Math.ceil(totalPages / 2);
                          setCustomRanges(`1-${half}, ${half + 1}-${totalPages}`);
                        }}
                        className="px-2.5 py-1 rounded-lg text-[11px] bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 dark:hover:bg-zinc-700 border border-slate-200 dark:border-zinc-700 cursor-pointer active:scale-95"
                      >
                        Split in Half (1-{Math.ceil(totalPages / 2)}, {Math.ceil(totalPages / 2) + 1}-{totalPages})
                      </button>
                    )}
                    {totalPages >= 3 && (
                      <button
                        type="button"
                        onClick={() => {
                          const p1 = Math.ceil(totalPages / 3);
                          const p2 = Math.ceil((totalPages * 2) / 3);
                          setCustomRanges(`1-${p1}, ${p1 + 1}-${p2}, ${p2 + 1}-${totalPages}`);
                        }}
                        className="px-2.5 py-1 rounded-lg text-[11px] bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 dark:hover:bg-zinc-700 border border-slate-200 dark:border-zinc-700 cursor-pointer active:scale-95"
                      >
                        Split in 3 Thirds
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setCustomRanges(`1, ${totalPages}`)}
                      className="px-2.5 py-1 rounded-lg text-[11px] bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 dark:hover:bg-zinc-700 border border-slate-200 dark:border-zinc-700 cursor-pointer active:scale-95"
                    >
                      First & Last Page (1, {totalPages})
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* MODE 3: EVERY X PAGES */}
            {splitMode === 'every-n' && (
              <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-zinc-800/80">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800 dark:text-zinc-300">
                    Split Every N Pages
                  </label>
                  <span className="text-xs text-slate-500 dark:text-zinc-400 font-mono">
                    {everyNCount} {everyNCount === 1 ? 'page per file' : 'pages per file'}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setEveryNCount((c) => Math.max(1, c - 1))}
                    disabled={everyNCount <= 1}
                    className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 disabled:opacity-30 disabled:pointer-events-none text-slate-700 dark:text-zinc-200 flex items-center justify-center border border-slate-200 dark:border-zinc-700 transition-all cursor-pointer active:scale-95"
                  >
                    <Minus className="w-4 h-4" />
                  </button>

                  <input
                    type="number"
                    min={1}
                    max={totalPages}
                    value={everyNCount}
                    onChange={(e) => setEveryNCount(parseInt(e.target.value, 10) || 1)}
                    className="flex-1 text-center py-2.5 px-3 bg-slate-50 dark:bg-zinc-900 rounded-xl border border-slate-300 dark:border-zinc-700 text-sm font-bold font-mono text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                  />

                  <button
                    type="button"
                    onClick={() => setEveryNCount((c) => Math.min(totalPages, c + 1))}
                    disabled={everyNCount >= totalPages}
                    className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 disabled:opacity-30 disabled:pointer-events-none text-slate-700 dark:text-zinc-200 flex items-center justify-center border border-slate-200 dark:border-zinc-700 transition-all cursor-pointer active:scale-95"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-[11px] text-slate-500 dark:text-zinc-500">
                  Will create {Math.ceil(totalPages / (everyNCount || 1))} separate PDF files.
                </p>
              </div>
            )}

            {/* MODE 4: EXTRACT SPECIFIC PAGES */}
            {splitMode === 'extract' && (
              <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-zinc-800/80">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800 dark:text-zinc-300">
                    Select Pages to Extract
                  </label>
                  <span className="text-xs text-blue-600 dark:text-blue-400 font-bold font-mono">
                    {selectedExtractPages.length} selected
                  </span>
                </div>

                {/* Page checkbox selector chips */}
                <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-2 bg-slate-50 dark:bg-zinc-900/80 rounded-xl border border-slate-200 dark:border-zinc-800">
                  {pages.map((p) => {
                    const isSelected = selectedExtractPages.includes(p.pageNumber);
                    return (
                      <button
                        key={p.pageNumber}
                        type="button"
                        onClick={() => toggleExtractPage(p.pageNumber)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer border active:scale-95 ${
                          isSelected
                            ? 'bg-blue-600 text-white border-blue-500'
                            : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400 border-slate-200 dark:border-zinc-700 hover:text-slate-900 dark:hover:text-zinc-200'
                        }`}
                      >
                        Page {p.pageNumber}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedExtractPages(pages.map((p) => p.pageNumber))}
                    className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    Select All
                  </button>
                  <span className="text-slate-300 dark:text-zinc-600">•</span>
                  <button
                    type="button"
                    onClick={() => setSelectedExtractPages([])}
                    className="text-[11px] text-slate-500 dark:text-zinc-400 hover:underline cursor-pointer"
                  >
                    Clear Selection
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* CRITICAL REQUIREMENT: STRICT ERROR DISPLAY WHEN PAGES < NUM_PARTS */}
          {!validation.isValid && validation.errorMessage && (
            <div className="bg-rose-50 dark:bg-rose-950/80 border-2 border-rose-500/90 rounded-2xl p-4 sm:p-5 shadow-sm dark:shadow-xl text-rose-900 dark:text-rose-100 space-y-3 animate-in shake duration-200">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-md">
                  <AlertOctagon className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-sm font-extrabold text-rose-900 dark:text-white tracking-tight flex items-center gap-1.5">
                    Split Configuration Error
                  </h4>
                  <p className="text-xs text-rose-800 dark:text-rose-200/90 leading-relaxed font-medium">
                    {validation.errorMessage}
                  </p>
                </div>
              </div>

              {/* Instant 1-Click Fix Button */}
              {validation.canFix && (
                <div className="pt-2 border-t border-rose-200 dark:border-rose-900/60 flex items-center justify-between gap-3">
                  <span className="text-[11px] text-rose-700 dark:text-rose-300">
                    Fix mathematically:
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (splitMode === 'parts') {
                        setNumParts(totalPages);
                      } else if (splitMode === 'every-n') {
                        setEveryNCount(1);
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 active:scale-95 text-white text-xs font-bold transition-all shadow-md cursor-pointer flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {validation.suggestedFixLabel || 'Fix Automatically'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Warnings (if any) */}
          {validation.warningMessage && (
            <div className="bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-600/70 rounded-2xl p-3.5 text-amber-900 dark:text-amber-200 text-xs flex items-center gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>{validation.warningMessage}</span>
            </div>
          )}

          {/* Master Actions: PDF and ZIP */}
          <div className="space-y-2.5">
            {/* Primary Action: Download as PDF */}
            <button
              type="button"
              disabled={!validation.isValid || activePlans.length === 0 || isProcessing}
              onClick={handleDownloadAllPdfs}
              className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 disabled:opacity-40 disabled:pointer-events-none text-white font-extrabold text-sm shadow-xl shadow-blue-600/25 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              {isProcessing && processingStatus.includes('PDF') ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>{processingStatus || 'Generating PDF...'}</span>
                </>
              ) : (
                <>
                  <FileText className="w-4 h-4 text-white" />
                  <span>
                    {activePlans.length === 1
                      ? 'Download Split PDF'
                      : `Download All ${activePlans.length} Parts as PDF Files`}
                  </span>
                </>
              )}
            </button>

            {/* Secondary Action: Download as ZIP */}
            <button
              type="button"
              disabled={!validation.isValid || activePlans.length === 0 || isProcessing}
              onClick={handleExportAllZip}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800/90 dark:hover:bg-zinc-700/90 border border-slate-200 dark:border-zinc-700 text-slate-800 dark:text-zinc-200 disabled:opacity-40 disabled:pointer-events-none font-bold text-xs shadow-xs active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              {isProcessing && processingStatus.includes('ZIP') ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>{processingStatus || 'Archiving ZIP...'}</span>
                </>
              ) : (
                <>
                  <Archive className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400" />
                  <span>Download All {activePlans.length} Parts as ZIP (.zip)</span>
                </>
              )}
            </button>

            <p className="text-[11px] text-center text-slate-500 dark:text-zinc-500 flex items-center justify-center gap-1 pt-0.5">
              <Info className="w-3 h-3 text-slate-400 dark:text-zinc-400" />
              Split files preserve page content. Document attachments, editable forms and original metadata may be lost.
            </p>
          </div>

          {/* Success Alert */}
          {downloadSuccess && (
            <div
              id="split-success-banner"
              data-result-area="true"
              className="p-3.5 bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-300 dark:border-emerald-600/80 rounded-2xl text-emerald-800 dark:text-emerald-200 text-xs font-medium flex items-center gap-2 animate-in fade-in"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{downloadSuccess}</span>
            </div>
          )}

          {/* Error Alert */}
          {downloadError && (
            <div
              id="split-error-banner"
              data-error-banner="true"
              className="p-3.5 bg-rose-50 dark:bg-rose-950/70 border border-rose-300 dark:border-rose-600/80 rounded-2xl text-rose-800 dark:text-rose-200 text-xs font-medium flex items-center gap-2 animate-in fade-in"
            >
              <Info className="w-4 h-4 text-rose-800 dark:text-rose-400 shrink-0" />
              <span>{downloadError}</span>
            </div>
          )}
        </div>

        {/* Right Column: Visual Part Breakdown & Page Thumbnails (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between px-1">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Layers className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                Live Part Breakdown Preview
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Visualizing output files before split execution
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border border-slate-200 dark:border-zinc-700">
              {activePlans.length} {activePlans.length === 1 ? 'Output File' : 'Output Files'}
            </span>
          </div>

          {/* When in Error State: Show placeholder explaining problem */}
          {!validation.isValid ? (
            <div className="bg-slate-50 dark:bg-[#101017] border border-dashed border-rose-300 dark:border-rose-900/60 rounded-2xl p-10 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-950/50 text-rose-800 dark:text-rose-400 flex items-center justify-center mx-auto border border-rose-200 dark:border-rose-900/80">
                <AlertOctagon className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Part Breakdown Paused
              </h4>
              <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-sm mx-auto">
                {validation.errorMessage || 'Please resolve the split configuration error on the left to see the part breakdown.'}
              </p>
            </div>
          ) : (
            /* Part Cards Grid */
            <div className="space-y-3">
              {activePlans.map((plan) => (
                <div
                  key={plan.partIndex}
                  className="bg-white dark:bg-[#111118] border border-slate-200/80 dark:border-zinc-800/90 rounded-2xl p-4 sm:p-5 shadow-xs dark:shadow-lg space-y-3 hover:border-slate-300 dark:hover:border-zinc-700/80 transition-all"
                >
                  {/* Part Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-zinc-800/80">
                    <div className="flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-lg bg-cyan-50 dark:bg-cyan-950/80 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800/60 text-xs font-extrabold flex items-center justify-center">
                        #{plan.partIndex}
                      </span>
                      <div>
                        <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white font-mono truncate max-w-xs sm:max-w-md">
                          {plan.name}
                        </h4>
                        <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                          Contains {plan.pageCount} page{plan.pageCount > 1 ? 's' : ''} (Pages {plan.pageNumbers.join(', ')})
                        </span>
                      </div>
                    </div>

                    {/* Single Part Download Button */}
                    <button
                      type="button"
                      disabled={isProcessing}
                      onClick={() => handleDownloadSinglePart(plan)}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-95 text-white text-xs font-bold shadow-xs transition-all cursor-pointer self-start sm:self-center"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download PDF</span>
                    </button>
                  </div>

                  {/* Page Thumbnails Row */}
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                      Pages in this Part:
                    </span>
                    <div className="flex items-center gap-3 overflow-x-auto pb-1 pt-0.5">
                      {plan.pageNumbers.map((pageNum) => {
                        const pageObj = pages.find((p) => p.pageNumber === pageNum);
                        return (
                          <div
                            key={pageNum}
                            className="relative flex-shrink-0 group w-20 sm:w-24 bg-slate-100 dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-700/80 overflow-hidden shadow-2xs hover:scale-105 transition-transform"
                          >
                            {pageObj ? (
                              <img
                                src={pageObj.imageUri}
                                alt={`Page ${pageNum}`}
                                className="w-full aspect-[1/1.414] object-cover bg-white"
                              />
                            ) : (
                              <div className="w-full aspect-[1/1.414] flex items-center justify-center bg-slate-200 dark:bg-zinc-800 text-slate-500 dark:text-zinc-500 text-xs">
                                Pg {pageNum}
                              </div>
                            )}
                            <div className="absolute bottom-0 inset-x-0 bg-black/80 backdrop-blur-xs py-0.5 text-center text-[10px] font-bold text-zinc-200">
                              Page {pageNum}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Sticky Thumb-Zone Action Bar for PDF Splitter */}
      {documentInfo && activePlans.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-40 lg:hidden bg-white/85 dark:bg-[#111119]/90 backdrop-blur-xl border-t border-slate-200/90 dark:border-zinc-800/90 shadow-[0_-4px_20px_rgba(0,0,0,0.08)] dark:shadow-[0_-4px_24px_rgba(0,0,0,0.5)] px-4 pt-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] transition-transform duration-200">
          <div className="flex items-center justify-between gap-3 max-w-lg mx-auto">
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-slate-900 dark:text-white truncate">
                {documentInfo.name}
              </p>
              <p className="text-[10px] text-cyan-600 dark:text-cyan-400 font-semibold">
                {activePlans.length} split parts defined
              </p>
            </div>
            <button
              type="button"
              disabled={isProcessing}
              onClick={handleDownloadAllPdfs}
              className="px-4 py-2.5 text-xs font-black text-white bg-blue-600 active:scale-95 rounded-xl shadow-md shadow-blue-600/30 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isProcessing ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Splitting...</span>
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" />
                  <span>Download All</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
