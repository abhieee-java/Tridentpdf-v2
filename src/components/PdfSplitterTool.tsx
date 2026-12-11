import { GlassButton, GlassTabs } from '@/components/liquid-glass';
import { GlassInput } from '@/components/liquid-glass/glass-input';
import { GlassSelect } from '@/components/liquid-glass/glass-select';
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
}

export const PdfSplitterTool: React.FC<PdfSplitterToolProps> = ({
  documentInfo,
  pages,
}) => {
  const totalPages = pages.length;

  // Split configurations
  const [downloadFormat, setDownloadFormat] = useState('pdf');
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

  const toggleExtractPage = (pageNum: number) => {
    setSelectedExtractPages((prev) =>
      prev.includes(pageNum) ? prev.filter((p) => p !== pageNum) : [...prev, pageNum]
    );
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Header Card */}
      <div className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl p-4 xs:p-5 sm:p-6 relative overflow-hidden transition-colors">


        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative z-10">
          <div className="flex items-start sm:items-center gap-3 xs:gap-3.5">
            <div className="directory-icon tool-heading-icon">
              <Scissors className="w-5.5 h-5.5 xs:w-6 xs:h-6" />
            </div>
            <div>
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                <h2 className="text-base xs:text-lg sm:text-xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7] tracking-tight">
                  Split PDF
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-[#6E6E73] dark:text-[#98989D] mt-0.5 max-w-xl break-words leading-relaxed tabular-nums">
                Split <strong className="text-[#1D1D1F] dark:text-[#F5F5F7] font-semibold break-all">{documentInfo.name}</strong> ({totalPages} Pages) into 2, 3, or any custom number of parts with zero quality loss.
              </p>
            </div>
          </div>

        </div>
      </div>

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Configuration Controls (5 cols) */}
        <div className="lg:col-span-5 space-y-5">
          {/* Split Mode Selector */}
          <div className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl p-5 space-y-4 transition-colors">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-[#6E6E73] dark:text-[#98989D] flex items-center gap-2">
                <Sliders className="w-3.5 h-3.5 text-[#0071E3] dark:text-[#0A84FF]" />
                Split method
              </label>
              <span className="text-[11px] text-[#6E6E73] dark:text-[#98989D] font-medium tabular-nums">
                Total Pages: <span className="text-[#1D1D1F] dark:text-[#F5F5F7] font-semibold">{totalPages}</span>
              </span>
            </div>

            <GlassSelect
              label={<span className="sr-only">Split method</span>}
              value={splitMode}
              onValueChange={(val) => {
                if (val) setSplitMode(val as SplitMode);
              }}
              className="w-full"
              options={[
                { value: 'parts', label: 'Divide into equal parts' },
                { value: 'ranges', label: 'Enter page ranges' },
                { value: 'every-n', label: 'Split every few pages' },
                { value: 'extract', label: 'Pick individual pages' },
              ]}
            />

            {/* MODE 1: SPLIT INTO N PARTS */}
            {splitMode === 'parts' && (
              <div className="space-y-4 pt-2 border-t border-black/[0.08] dark:border-white/[0.08]">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      Number of Split Parts
                    </label>
                    <span className="text-xs text-[#6E6E73] dark:text-[#98989D] font-mono tabular-nums">
                      {numParts} {numParts === 1 ? 'part' : 'parts'}
                    </span>
                  </div>

                  {/* Stepper + Input */}
                  <div className="flex items-center gap-3 pt-1">
                    <GlassButton
                      type="button"
                      material="tinted"
                      size="md"
                      pull={false}
                      aria-label="Decrease number of parts"
                      onClick={() => setNumParts((p) => Math.max(1, p - 1))}
                      disabled={numParts <= 1}
                      className="bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-[#1D1D1F] dark:text-[#F5F5F7]"
                    >
                      <Minus className="w-4 h-4" />
                    </GlassButton>

                    <GlassInput
                      type="number"
                      size="md"
                      material="tinted"
                      clearable={false}
                      min={1}
                      max={100}
                      aria-label="Number of split parts"
                      value={String(numParts)}
                      onValueChange={(val) => setNumParts(parseInt(val, 10) || 1)}
                      inputClassName="text-center font-semibold font-mono tabular-nums"
                      className={`flex-1 w-full ${
                        numParts > totalPages
                          ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300'
                          : 'bg-black/[0.04] dark:bg-white/[0.07] text-[#1D1D1F] dark:text-[#F5F5F7]'
                      }`}
                    />

                    <GlassButton
                      type="button"
                      material="tinted"
                      size="md"
                      pull={false}
                      aria-label="Increase number of parts"
                      onClick={() => setNumParts((p) => p + 1)}
                      className="bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-[#1D1D1F] dark:text-[#F5F5F7]"
                    >
                      <Plus className="w-4 h-4" />
                    </GlassButton>
                  </div>
                </div>

                {/* Mathematical distribution preview note */}
                {validation.isValid && activePlans.length > 0 && (
                  <div className="p-3 bg-[#F5F5F7] dark:bg-[#141416] rounded-xl border border-black/[0.08] dark:border-white/[0.10] text-xs text-[#6E6E73] dark:text-[#98989D] space-y-1">
                    <div className="flex items-center gap-1.5 text-[#1D1D1F] dark:text-[#F5F5F7] font-semibold">
                      <Sparkles className="w-3.5 h-3.5 text-[#0071E3] dark:text-[#0A84FF]" />
                      <span>Pages in each file</span>
                    </div>
                    <p className="text-[11px] text-[#6E6E73] dark:text-[#98989D] tabular-nums">
                      Splits {totalPages} pages into {numParts} parts:{' '}
                      {activePlans.map((p, i) => (
                        <span key={i} className="text-[#1D1D1F] dark:text-[#F5F5F7]">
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
              <div className="space-y-3 pt-2 border-t border-black/[0.08] dark:border-white/[0.08]">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      Enter Page Ranges
                    </label>
                    <span className="text-[11px] text-[#6E6E73] dark:text-[#98989D] tabular-nums">
                      1 to {totalPages}
                    </span>
                  </div>
                  <GlassInput
                    type="text"
                    size="md"
                    material="tinted"
                    aria-label="Enter Page Ranges"
                    clearLabel="Clear page ranges"
                    value={customRanges}
                    onValueChange={(val) => setCustomRanges(val)}
                    placeholder="e.g. 1-2, 3-5, 6"
                    inputClassName="font-mono"
                    className="w-full bg-black/[0.04] dark:bg-white/[0.07] text-[#1D1D1F] dark:text-[#F5F5F7]"
                  />
                </div>

                {/* Helper chips */}
                <div className="space-y-1.5">
                  <span className="text-[11px] text-[#6E6E73] dark:text-[#98989D] block">Quick Range Templates:</span>
                  <div className="flex flex-wrap gap-2">
                    {totalPages >= 2 && (
                      <GlassButton
                        type="button"
                        material="tinted"
                        size="sm"
                        pull={false}
                        onClick={() => {
                          const half = Math.ceil(totalPages / 2);
                          setCustomRanges(`1-${half}, ${half + 1}-${totalPages}`);
                        }}
                        className="bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-[#1D1D1F] dark:text-[#F5F5F7] text-xs font-medium tabular-nums"
                      >
                        Split in Half (1-{Math.ceil(totalPages / 2)}, {Math.ceil(totalPages / 2) + 1}-{totalPages})
                      </GlassButton>
                    )}
                    {totalPages >= 3 && (
                      <GlassButton
                        type="button"
                        material="tinted"
                        size="sm"
                        pull={false}
                        onClick={() => {
                          const p1 = Math.ceil(totalPages / 3);
                          const p2 = Math.ceil((totalPages * 2) / 3);
                          setCustomRanges(`1-${p1}, ${p1 + 1}-${p2}, ${p2 + 1}-${totalPages}`);
                        }}
                        className="bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-[#1D1D1F] dark:text-[#F5F5F7] text-xs font-medium"
                      >
                        Split in 3 Thirds
                      </GlassButton>
                    )}
                    <GlassButton
                      type="button"
                      material="tinted"
                      size="sm"
                      pull={false}
                      onClick={() => setCustomRanges(`1, ${totalPages}`)}
                      className="bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-[#1D1D1F] dark:text-[#F5F5F7] text-xs font-medium tabular-nums"
                    >
                      First &amp; Last Page (1, {totalPages})
                    </GlassButton>
                  </div>
                </div>
              </div>
            )}

            {/* MODE 3: EVERY X PAGES */}
            {splitMode === 'every-n' && (
              <div className="space-y-3 pt-2 border-t border-black/[0.08] dark:border-white/[0.08]">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    Split Every N Pages
                  </label>
                  <span className="text-xs text-[#6E6E73] dark:text-[#98989D] font-mono tabular-nums">
                    {everyNCount} {everyNCount === 1 ? 'page per file' : 'pages per file'}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <GlassButton
                    type="button"
                    material="tinted"
                    size="md"
                    pull={false}
                    aria-label="Decrease pages per split"
                    onClick={() => setEveryNCount((c) => Math.max(1, c - 1))}
                    disabled={everyNCount <= 1}
                    className="bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-[#1D1D1F] dark:text-[#F5F5F7]"
                  >
                    <Minus className="w-4 h-4" />
                  </GlassButton>

                  <GlassInput
                    type="number"
                    size="md"
                    material="tinted"
                    clearable={false}
                    aria-label="Split Every N Pages"
                    min={1}
                    max={totalPages}
                    value={String(everyNCount)}
                    onValueChange={(val) => setEveryNCount(parseInt(val, 10) || 1)}
                    inputClassName="text-center font-semibold font-mono tabular-nums"
                    className="flex-1 w-full bg-black/[0.04] dark:bg-white/[0.07] text-[#1D1D1F] dark:text-[#F5F5F7]"
                  />

                  <GlassButton
                    type="button"
                    material="tinted"
                    size="md"
                    pull={false}
                    aria-label="Increase pages per split"
                    onClick={() => setEveryNCount((c) => Math.min(totalPages, c + 1))}
                    disabled={everyNCount >= totalPages}
                    className="bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-[#1D1D1F] dark:text-[#F5F5F7]"
                  >
                    <Plus className="w-4 h-4" />
                  </GlassButton>
                </div>

                <p className="text-[11px] text-[#6E6E73] dark:text-[#98989D] tabular-nums">
                  Will create {Math.ceil(totalPages / (everyNCount || 1))} separate PDF files.
                </p>
              </div>
            )}

            {/* MODE 4: EXTRACT SPECIFIC PAGES */}
            {splitMode === 'extract' && (
              <div className="space-y-3 pt-2 border-t border-black/[0.08] dark:border-white/[0.08]">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    Select Pages to Extract
                  </label>
                  <span className="text-xs text-[#0071E3] dark:text-[#0A84FF] font-semibold font-mono tabular-nums">
                    {selectedExtractPages.length} selected
                  </span>
                </div>

                {/* Page checkbox selector chips */}
                <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-2 bg-[#F5F5F7] dark:bg-[#141416] rounded-xl border border-black/[0.08] dark:border-white/[0.10]">
                  {pages.map((p) => {
                    const isSelected = selectedExtractPages.includes(p.pageNumber);
                    return (
                      <button
                        key={p.pageNumber}
                        type="button"
                        onClick={() => toggleExtractPage(p.pageNumber)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer border active:scale-95 tabular-nums ${
                          isSelected
                            ? 'bg-[#0071E3] dark:bg-[#0A84FF] text-white border-[#0071E3] dark:border-[#0A84FF]'
                            : 'bg-white dark:bg-[#1C1C1E] text-[#6E6E73] dark:text-[#98989D] border-black/[0.08] dark:border-white/[0.10] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7]'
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
                    className="text-[11px] text-[#0071E3] dark:text-[#0A84FF] hover:underline cursor-pointer"
                  >
                    Select All
                  </button>
                  <span className="text-black/20 dark:text-white/20">•</span>
                  <button
                    type="button"
                    onClick={() => setSelectedExtractPages([])}
                    className="text-[11px] text-[#6E6E73] dark:text-[#98989D] hover:underline cursor-pointer"
                  >
                    Clear Selection
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* CRITICAL REQUIREMENT: STRICT ERROR DISPLAY WHEN PAGES < NUM_PARTS */}
          {!validation.isValid && validation.errorMessage && (
            <div className="bg-rose-500/12 border border-rose-500/30 rounded-2xl p-4 sm:p-5 text-rose-900 dark:text-rose-100 space-y-3 animate-in shake duration-200">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
                  <AlertOctagon className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-sm font-semibold text-rose-900 dark:text-rose-100 tracking-tight flex items-center gap-1.5">
                    Split Configuration Error
                  </h4>
                  <p className="text-xs text-rose-800 dark:text-rose-200/90 leading-relaxed font-medium">
                    {validation.errorMessage}
                  </p>
                </div>
              </div>

              {/* Instant 1-Click Fix Button */}
              {validation.canFix && (
                <div className="pt-2 border-t border-rose-500/20 flex items-center justify-between gap-3">
                  <span className="text-[11px] text-rose-700 dark:text-rose-300">
                    Fix mathematically:
                  </span>
                  <GlassButton
                    type="button"
                    material="tinted"
                    size="sm"
                    pull={false}
                    onClick={() => {
                      if (splitMode === 'parts') {
                        setNumParts(totalPages);
                      } else if (splitMode === 'every-n') {
                        setEveryNCount(1);
                      }
                    }}
                    className="bg-rose-600 hover:bg-rose-500 text-white font-semibold"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {validation.suggestedFixLabel || 'Fix Automatically'}
                  </GlassButton>
                </div>
              )}
            </div>
          )}

          {/* Warnings (if any) */}
          {validation.warningMessage && (
            <div className="bg-amber-500/10 border border-amber-500/25 rounded-2xl p-3.5 text-amber-900 dark:text-amber-200 text-xs flex items-center gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>{validation.warningMessage}</span>
            </div>
          )}

          {/* Master Actions: PDF and ZIP */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3 text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
              <span>Download format</span>
              <GlassTabs<'pdf' | 'zip'>
                aria-label="Download format"
                size="sm"
                value={downloadFormat as 'pdf' | 'zip'}
                onValueChange={(val) => setDownloadFormat(val)}
                options={[
                  { value: 'pdf', label: 'PDF files' },
                  { value: 'zip', label: 'ZIP folder' },
                ]}
              />
            </div>
            <GlassButton
              material="tinted"
              size="lg"
              pull={false}
              type="button"
              disabled={!validation.isValid || !activePlans.length || isProcessing}
              onClick={downloadFormat === 'zip' ? handleExportAllZip : handleDownloadAllPdfs}
              className="app-primary w-full"
            >
              {isProcessing ? processingStatus : 'Split & download'}
            </GlassButton>

            <p className="text-[11px] text-center text-[#6E6E73] dark:text-[#98989D] flex items-center justify-center gap-1 pt-0.5">
              <Info className="w-3 h-3 text-[#6E6E73] dark:text-[#98989D]" />
              Split files preserve page content. Document attachments, editable forms and original metadata may be lost.
            </p>
          </div>

          {/* Success Alert */}
          {downloadSuccess && (
            <div
              id="split-success-banner"
              data-result-area="true"
              className="p-3.5 bg-emerald-500/12 border border-emerald-500/25 rounded-2xl text-emerald-800 dark:text-emerald-200 text-xs font-medium flex items-center gap-2 animate-in fade-in"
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
              className="p-3.5 bg-rose-500/12 border border-rose-500/25 rounded-2xl text-rose-800 dark:text-rose-200 text-xs font-medium flex items-center gap-2 animate-in fade-in"
            >
              <Info className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>{downloadError}</span>
            </div>
          )}
        </div>

        {/* Right Column: Visual Part Breakdown & Page Thumbnails (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between px-1">
            <div>
              <h3 className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#0071E3] dark:text-[#0A84FF]" />
                Live Part Breakdown Preview
              </h3>
              <p className="text-xs text-[#6E6E73] dark:text-[#98989D]">
                Visualizing output files before split execution
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-[#F5F5F7] dark:bg-[#1C1C1E] text-[#1D1D1F] dark:text-[#F5F5F7] border border-black/[0.08] dark:border-white/[0.10] tabular-nums">
              {activePlans.length} {activePlans.length === 1 ? 'Output File' : 'Output Files'}
            </span>
          </div>

          {/* When in Error State: Show placeholder explaining problem */}
          {!validation.isValid ? (
            <div className="bg-[#F5F5F7] dark:bg-[#141416] border border-dashed border-rose-500/30 rounded-2xl p-10 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-rose-500/12 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto border border-rose-500/25">
                <AlertOctagon className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                Part Breakdown Paused
              </h4>
              <p className="text-xs text-[#6E6E73] dark:text-[#98989D] max-w-sm mx-auto">
                {validation.errorMessage || 'Please resolve the split configuration error on the left to see the part breakdown.'}
              </p>
            </div>
          ) : (
            /* Part Cards Grid */
            <div className="space-y-3">
              {activePlans.map((plan) => (
                <div
                  key={plan.partIndex}
                  className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl p-4 sm:p-5 space-y-3 hover:border-black/[0.16] dark:hover:border-white/[0.18] transition-all"
                >
                  {/* Part Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-black/[0.08] dark:border-white/[0.08]">
                    <div className="flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-lg bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 text-[#0071E3] dark:text-[#0A84FF] border border-[#0071E3]/20 dark:border-[#0A84FF]/25 text-xs font-semibold flex items-center justify-center tabular-nums">
                        #{plan.partIndex}
                      </span>
                      <div>
                        <h4 className="text-xs sm:text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] font-mono truncate max-w-xs sm:max-w-md">
                          {plan.name}
                        </h4>
                        <span className="text-[11px] text-[#6E6E73] dark:text-[#98989D] tabular-nums">
                          Contains {plan.pageCount} page{plan.pageCount > 1 ? 's' : ''} (Pages {plan.pageNumbers.join(', ')})
                        </span>
                      </div>
                    </div>

                    {/* Single Part Download Button */}
                    <GlassButton
                      type="button"
                      material="tinted"
                      size="sm"
                      pull={false}
                      disabled={isProcessing}
                      onClick={() => handleDownloadSinglePart(plan)}
                      className="bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#1E8EFF] text-white font-semibold self-start sm:self-center"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download PDF</span>
                    </GlassButton>
                  </div>

                  {/* Page Thumbnails Row */}
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6E6E73] dark:text-[#98989D]">
                      Pages in this Part:
                    </span>
                    <div className="flex items-center gap-3 overflow-x-auto pb-1 pt-0.5">
                      {plan.pageNumbers.map((pageNum) => {
                        const pageObj = pages.find((p) => p.pageNumber === pageNum);
                        return (
                          <div
                            key={pageNum}
                            className="relative flex-shrink-0 group w-20 sm:w-24 bg-[#F5F5F7] dark:bg-[#141416] rounded-xl border border-black/[0.08] dark:border-white/[0.10] overflow-hidden hover:scale-105 transition-transform"
                          >
                            {pageObj ? (
                              <img
                                src={pageObj.imageUri}
                                alt={`Page ${pageNum}`}
                                className="w-full aspect-[1/1.414] object-cover bg-white"
                              />
                            ) : (
                              <div className="w-full aspect-[1/1.414] flex items-center justify-center bg-[#F5F5F7] dark:bg-[#141416] text-[#6E6E73] dark:text-[#98989D] text-xs tabular-nums">
                                Pg {pageNum}
                              </div>
                            )}
                            <div className="absolute bottom-0 inset-x-0 bg-black/80 backdrop-blur-xs py-0.5 text-center text-[10px] font-semibold text-zinc-200 tabular-nums">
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

    </div>
  );
};
