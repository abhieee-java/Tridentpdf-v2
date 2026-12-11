import React, { useState, useEffect, useRef } from 'react';
import {
  FileText,
  Upload,
  AlertTriangle,
  X,
  ShieldCheck,
  Check,
  Download,
  Languages,
  Sparkles,
  RefreshCw,
  Search,
  Copy,
  Table,
  Sliders,
  CheckCircle2,
  ListFilter,
  FileSearch,
  Info,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Zap,
  Trash2
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { AppTool, OcrOptions, OcrProgressUpdate, OcrResult } from '../types';
import { reportProcessingProgress } from '../utils/processingProgress';
import {
  formatFileSize,
  inspectPdfQuickly,
  triggerFileDownload,
  isPdfFileOrBlob
} from '../utils/pdfHelper';
import {
  processPdfOcr,
  analyzePdfDocument,
  SUPPORTED_OCR_LANGUAGES,
  DocumentAnalysisResult,
} from '../utils/ocrEngine';
import { setActiveDocument, getActiveDocument } from '../utils/activeDocumentStore';
import { revealElement, scrollToUploadArea } from '../utils/scrollHelper';
import { GlassButton, GlassTabs } from '@/components/liquid-glass';
import { Checkbox } from '@/components/liquid-glass/controls/Checkbox';
import { GlassSelect } from '@/components/liquid-glass/glass-select';
import { GlassInput } from '@/components/liquid-glass/glass-input';

interface PdfOcrToolProps {
  initialPdfBytes?: Uint8Array;
  initialDocName?: string;
  onSwitchTool: (tool: AppTool) => void;
  onOpenUploader?: () => void;
  onLoadGlobalDocument?: (bytes: Uint8Array, name: string) => void;
}

const RECENT_LANGS_KEY = 'trident_ocr_recent_languages_v1';

export const PdfOcrTool: React.FC<PdfOcrToolProps> = ({
  initialPdfBytes,
  initialDocName,
  onSwitchTool,
  onOpenUploader,
  onLoadGlobalDocument,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Document State
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [fileSize, setFileSize] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isLoadingDoc, setIsLoadingDoc] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Analysis State
  const [analysisResult, setAnalysisResult] = useState<DocumentAnalysisResult | null>(null);

  // OCR Configuration Options
  const [selectedLang, setSelectedLang] = useState<string>('eng');
  const [selectedLangs, setSelectedLangs] = useState<string[]>(['eng']);
  const [autoDetectLang, setAutoDetectLang] = useState<boolean>(true);
  const [pageRange, setPageRange] = useState<'all' | 'scanned_only' | 'custom'>('all');
  const [customPages, setCustomPages] = useState<string>('');
  const [improveContrast, setImproveContrast] = useState<boolean>(true);
  const [removeNoise, setRemoveNoise] = useState<boolean>(true);
  const [sharpen, setSharpen] = useState<boolean>(true);
  const [deskew, setDeskew] = useState<boolean>(true);
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [dpiScale, setDpiScale] = useState<number>(2.5);
  const [detectTables, setDetectTables] = useState<boolean>(true);
  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);

  // Progress State
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [progressUpdate, setProgressUpdate] = useState<OcrProgressUpdate | null>(null);

  // Output Result State
  const [ocrResult, setOcrResult] = useState<OcrResult | null>(null);

  // Revoke OCR result blob URL when result changes or unmounts
  useEffect(() => {
    return () => {
      if (ocrResult?.blobUrl) {
        try {
          URL.revokeObjectURL(ocrResult.blobUrl);
        } catch {}
      }
    };
  }, [ocrResult]);

  // Reveal OCR workspace when processing completes
  useEffect(() => {
    if (ocrResult) {
      revealElement('#ocr-results-workspace', { offset: 80, onlyIfNotVisible: false, focus: true });
    }
  }, [ocrResult]);
  const [ocrEngine, setOcrEngine] = useState<'tesseract' | 'unlimited-ocr'>('tesseract');
  const [unlimitedEndpoint, setUnlimitedEndpoint] = useState<string>('');
  const [showEndpointConfig, setShowEndpointConfig] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'inspector' | 'layout' | 'verification' | 'markdown'>('inspector');
  const [isCopiedMarkdown, setIsCopiedMarkdown] = useState<boolean>(false);
  const [activePageNum, setActivePageNum] = useState<number>(1);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const [showDiagnosticModal, setShowDiagnosticModal] = useState<boolean>(false);

  // Load recently selected languages on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem(RECENT_LANGS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setSelectedLangs(parsed);
          setSelectedLang(parsed[0]);
        }
      }
    } catch {}
  }, []);

  const prevInitialPdfBytesRef = useRef<Uint8Array | undefined>(initialPdfBytes);

  // Preload initial document or sync from global active store
  useEffect(() => {
    if (initialPdfBytes && initialDocName) {
      if (!pdfBytes || fileName !== initialDocName) {
        loadDocument(initialPdfBytes, initialDocName, false);
      }
    } else if (prevInitialPdfBytesRef.current && !initialPdfBytes) {
      handleReset();
    }
    prevInitialPdfBytesRef.current = initialPdfBytes;
  }, [initialPdfBytes, initialDocName]);

  const loadDocument = async (bytes: Uint8Array, name: string, notifyGlobal = true) => {
    setIsLoadingDoc(true);
    setErrorMessage(null);
    setOcrResult(null);

    try {
      const cleanBytes = new Uint8Array(bytes.slice(0));
      const info = await inspectPdfQuickly(cleanBytes);
      setPdfBytes(cleanBytes);
      setFileName(name);
      setFileSize(cleanBytes.length);
      setTotalPages(info.totalPages);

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

      // SECTION 2: Analyze Document Structure
      const analysis = await analyzePdfDocument(cleanBytes);
      setAnalysisResult(analysis);
    } catch (err: any) {
      console.error('Failed to load PDF in OCR tool:', err);
      setErrorMessage(
        err?.message ||
          'Failed to read PDF document. The file may be password-protected or corrupted.'
      );
    } finally {
      setIsLoadingDoc(false);
    }
  };

  const handleFileChange = async (file: File) => {
    if (!(await isPdfFileOrBlob(file))) {
      setErrorMessage('Please upload a valid PDF document (.pdf).');
      return;
    }
    const buffer = await file.arrayBuffer();
    await loadDocument(new Uint8Array(buffer), file.name, true);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await handleFileChange(e.dataTransfer.files[0]);
    }
  };

  const handleReset = () => {
    setPdfBytes(null);
    setFileName('');
    setFileSize(0);
    setTotalPages(0);
    setAnalysisResult(null);
    setOcrResult(null);
    setProgressUpdate(null);
    setErrorMessage(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    scrollToUploadArea();
  };

  const toggleLanguage = (code: string) => {
    let updated: string[];
    if (selectedLangs.includes(code)) {
      if (selectedLangs.length === 1) return; // Keep at least one
      updated = selectedLangs.filter((c) => c !== code);
    } else {
      updated = [...selectedLangs, code];
    }
    setSelectedLangs(updated);
    setSelectedLang(updated[0]);
    try {
      localStorage.setItem(RECENT_LANGS_KEY, JSON.stringify(updated));
    } catch {}
  };

  // EXECUTE OCR PIPELINE
  const handleStartOcr = async () => {
    if (!pdfBytes) return;

    setIsProcessing(true);
    setErrorMessage(null);
    setOcrResult(null);

    const options: OcrOptions = {
      language: selectedLang,
      languages: selectedLangs,
      autoLanguage: autoDetectLang,
      pageRange,
      customPages,
      improveContrast,
      removeNoise,
      sharpen,
      deskew,
      autoRotate,
      dpiScale,
      detectTables,
      detectLayout: true,
      engine: ocrEngine,
      unlimitedOcrEndpoint: unlimitedEndpoint.trim() || undefined,
    };

    try {
      reportProcessingProgress(5, 'Starting OCR pipeline...', true);
      const result = await processPdfOcr(
        pdfBytes,
        fileName,
        options,
        (update) => {
          setProgressUpdate(update);
          reportProcessingProgress(update.percent, update.status, true);
        }
      );

      reportProcessingProgress(100, 'OCR extraction complete!', false);
      setOcrResult(result);
      revealElement('#ocr-results-workspace', { offset: 80, onlyIfNotVisible: true, focus: true });

      if (result.verificationPassed) {
        try {
          confetti({
            particleCount: 50,
            spread: 70,
            origin: { y: 0.6 },
            colors: ['#10b981', '#3b82f6', '#8b5cf6'],
          });
        } catch {}
      }
    } catch (err: any) {
      console.error('OCR pipeline execution failed:', err);
      setErrorMessage(
        err?.message ||
          'OCR processing encountered an unexpected issue. Please try again or check file permissions.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCopyMarkdown = () => {
    if (!ocrResult?.markdownContent) return;
    navigator.clipboard.writeText(ocrResult.markdownContent);
    setIsCopiedMarkdown(true);
    setTimeout(() => setIsCopiedMarkdown(false), 2000);
  };

  const handleCopyAllText = () => {
    if (!ocrResult) return;
    const allText = ocrResult.extractedPages
      .map((p) => `--- PAGE ${p.pageNumber} ---\n\n${p.text}`)
      .join('\n\n');
    navigator.clipboard.writeText(allText);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleDownloadTxt = () => {
    if (!ocrResult) return;
    const allText = ocrResult.extractedPages
      .map((p) => `========================================\nPAGE ${p.pageNumber}\n========================================\n\n${p.text}`)
      .join('\n\n');

    const bytes = new Uint8Array(allText.length);
    for (let i = 0; i < allText.length; i++) {
      bytes[i] = allText.charCodeAt(i);
    }
    triggerFileDownload(bytes, `${fileName.replace(/\.pdf$/i, '')}-extracted-text.txt`);
  };

  const handleDownloadCsv = () => {
    if (!ocrResult) return;
    const allTables: string[] = [];
    ocrResult.extractedPages.forEach((p) => {
      if (p.tables) {
        p.tables.forEach((t) => {
          allTables.push(`--- PAGE ${p.pageNumber} TABLE ---`);
          allTables.push(t.csvContent);
        });
      }
    });

    if (allTables.length === 0) return;
    const csvData = allTables.join('\n\n');
    const bytes = new Uint8Array(csvData.length);
    for (let i = 0; i < csvData.length; i++) {
      bytes[i] = csvData.charCodeAt(i);
    }
    triggerFileDownload(bytes, `${fileName.replace(/\.pdf$/i, '')}-tables.csv`);
  };

  const handleDownloadJson = () => {
    if (!ocrResult) return;
    const jsonStr = JSON.stringify(
      {
        document: fileName,
        totalPages: ocrResult.totalPages,
        totalWordsDetected: ocrResult.totalWordsDetected,
        averageConfidence: ocrResult.averageConfidence,
        pages: ocrResult.extractedPages,
      },
      null,
      2
    );

    const bytes = new Uint8Array(jsonStr.length);
    for (let i = 0; i < jsonStr.length; i++) {
      bytes[i] = jsonStr.charCodeAt(i);
    }
    triggerFileDownload(bytes, `${fileName.replace(/\.pdf$/i, '')}-ocr-layout.json`);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files[0]) {
            handleFileChange(e.target.files[0]);
          }
        }}
      />

      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.08] dark:border-white/[0.10] relative overflow-hidden transition-colors">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[#0071E3]/10 dark:bg-[#0A84FF]/12 border border-[#0071E3]/20 dark:border-[#0A84FF]/20 text-[#0071E3] dark:text-[#0A84FF] flex items-center justify-center shrink-0">
            <FileSearch className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-semibold text-[#1D1D1F] dark:text-white tracking-tight">
                Copy text from a scan
              </h2>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#0071E3]/10 dark:bg-[#0A84FF]/12 text-[#0071E3] dark:text-[#0A84FF] border border-[#0071E3]/20 dark:border-[#0A84FF]/20">
                Searchable text layer
              </span>
            </div>
            <p className="text-xs text-[#6E6E73] dark:text-zinc-400 mt-0.5">
              Transform scanned, image-only, or photographed PDFs into real searchable documents with transparent text layers.
            </p>
          </div>
        </div>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="p-4 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-rose-800 dark:text-rose-200 text-xs rounded-2xl flex items-start gap-3 animate-in fade-in">
          <AlertTriangle className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0 mt-0.5" />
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
            className="bg-rose-100/80 hover:bg-rose-200/80 dark:bg-rose-500/15 dark:hover:bg-rose-500/25 text-rose-700 dark:text-rose-200"
          >
            <X className="w-4 h-4" />
          </GlassButton>
        </div>
      )}

      {/* Main Workspace Card */}
      <div className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl p-6 sm:p-8 space-y-6 transition-colors">
        {/* STEP 1: UPLOAD AREA OR COMPACT FILE PREVIEW */}
        {!pdfBytes ? (
          <div
            id="ocr-upload-area"
            data-upload-area="true"
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              setIsDragging(false);
            }}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer border border-dashed rounded-3xl p-8 sm:p-12 text-center transition-all group ${
              isDragging
                ? 'border-[#0071E3] dark:border-[#0A84FF] bg-[#0071E3]/8 dark:bg-[#0A84FF]/10 scale-[1.005]'
                : 'border-black/[0.16] dark:border-white/[0.16] hover:border-[#0071E3]/60 dark:hover:border-[#0A84FF]/60 bg-[#F5F5F7] dark:bg-[#141416] hover:bg-black/[0.04] dark:hover:bg-white/[0.04]'
            }`}
          >
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-[#0071E3]/10 dark:bg-[#0A84FF]/12 border border-[#0071E3]/20 dark:border-[#0A84FF]/20 text-[#0071E3] dark:text-[#0A84FF] flex items-center justify-center group-hover:scale-105 transition-transform">
              <Upload className="w-8 h-8" />
            </div>

            <h3 className="text-base sm:text-lg font-semibold text-[#1D1D1F] dark:text-white mb-1.5">
              Select or Drop Scanned PDF Document
            </h3>

            <p className="text-xs sm:text-sm text-[#6E6E73] dark:text-zinc-400 max-w-md mx-auto leading-relaxed mb-6">
              Convert scanned pages, photographs, or image PDFs into fully searchable, selectable PDF documents.
            </p>

            <div className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#1E8EFF] text-white font-semibold text-xs transition-colors">
              <span>Choose PDF File</span>
            </div>

            <div className="mt-8 pt-6 border-t border-black/[0.08] dark:border-white/[0.08] flex flex-wrap items-center justify-center gap-4 text-[11px] text-[#6E6E73] dark:text-zinc-500">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
                On your device
              </span>
              <span>•</span>
              <span>Multilingual (English, Hindi, Assamese, Bengali, Spanish, etc.)</span>
            </div>
          </div>
        ) : (
          /* COMPACT FILE PREVIEW & DOCUMENT ANALYSIS SUMMARY */
          <div className="space-y-4">
            <div className="p-4 sm:p-5 rounded-2xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-[#0071E3]/10 dark:bg-[#0A84FF]/12 text-[#0071E3] dark:text-[#0A84FF] border border-[#0071E3]/20 dark:border-[#0A84FF]/20 flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-semibold text-[#1D1D1F] dark:text-white truncate" title={fileName}>
                    {fileName}
                  </h4>
                  <div className="flex items-center gap-2 text-xs text-[#6E6E73] dark:text-zinc-400 mt-0.5 tabular-nums">
                    <span>{formatFileSize(fileSize)}</span>
                    <span>•</span>
                    <span>{totalPages} {totalPages === 1 ? 'Page' : 'Pages'}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                <GlassButton
                  type="button"
                  size="sm"
                  material="tinted"
                  onClick={onOpenUploader || handleReset}
                  className="bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/12 dark:hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 font-semibold"
                  title="Switch document or select another file"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
                  <span>Change File</span>
                </GlassButton>
              </div>
            </div>

            {/* AUTOMATIC DOCUMENT ANALYSIS SUMMARY */}
            {analysisResult && (
              <div className="p-4 rounded-2xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 bg-white dark:bg-[#1C1C1E] rounded-xl border border-black/[0.06] dark:border-white/[0.08]">
                  <span className="text-[10px] text-[#6E6E73] dark:text-zinc-500 font-semibold block uppercase">Total Pages</span>
                  <span className="font-semibold text-[#1D1D1F] dark:text-white text-sm block mt-0.5 tabular-nums">{analysisResult.totalPages}</span>
                </div>
                <div className="p-3 bg-white dark:bg-[#1C1C1E] rounded-xl border border-black/[0.06] dark:border-white/[0.08]">
                  <span className="text-[10px] text-[#6E6E73] dark:text-zinc-500 font-semibold block uppercase">Image-Only Scans</span>
                  <span className="font-semibold text-amber-600 dark:text-amber-400 text-sm block mt-0.5 tabular-nums">{analysisResult.imagePagesCount} Pages</span>
                </div>
                <div className="p-3 bg-white dark:bg-[#1C1C1E] rounded-xl border border-black/[0.06] dark:border-white/[0.08]">
                  <span className="text-[10px] text-[#6E6E73] dark:text-zinc-500 font-semibold block uppercase">Mixed Text/Image</span>
                  <span className="font-semibold text-[#0071E3] dark:text-[#0A84FF] text-sm block mt-0.5 tabular-nums">{analysisResult.mixedPagesCount} Pages</span>
                </div>
                <div className="p-3 bg-white dark:bg-[#1C1C1E] rounded-xl border border-black/[0.06] dark:border-white/[0.08]">
                  <span className="text-[10px] text-[#6E6E73] dark:text-zinc-500 font-semibold block uppercase">Existing Text</span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400 text-sm block mt-0.5 tabular-nums">{analysisResult.textPagesCount} Pages</span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 2: OCR CONFIGURATION PANEL */}
        {pdfBytes && !ocrResult && !isProcessing && (
          <div className="space-y-6 border-t border-black/[0.08] dark:border-white/[0.08] pt-6 transition-colors">
            {/* OCR ENGINE SELECTION: LOCAL WASM vs BAIDU UNLIMITED-OCR */}
            <div className="space-y-3">
              <label className="text-xs font-semibold text-[#1D1D1F] dark:text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#0071E3] dark:text-[#0A84FF]" />
                <span>Where to read the text</span>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Engine 1: Tesseract WASM */}
                <button
                  type="button"
                  onClick={() => setOcrEngine('tesseract')}
                  className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer relative ${
                    ocrEngine === 'tesseract'
                      ? 'bg-[#0071E3]/8 dark:bg-[#0A84FF]/12 border-[#0071E3] dark:border-[#0A84FF]'
                      : 'bg-[#F5F5F7] dark:bg-[#141416] border-black/[0.08] dark:border-white/[0.08] hover:border-black/[0.16] dark:hover:border-white/[0.16]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-semibold text-[#1D1D1F] dark:text-white flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      On this device
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-semibold">
                      Local OCR
                    </span>
                  </div>
                  <p className="text-[11px] text-[#6E6E73] dark:text-zinc-400 leading-relaxed">
                    Reads the text on your device and keeps your file there.
                  </p>
                </button>

                {/* Engine 2: Baidu Unlimited-OCR */}
                <button
                  type="button"
                  onClick={() => setOcrEngine('unlimited-ocr')}
                  className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer relative ${
                    ocrEngine === 'unlimited-ocr'
                      ? 'bg-[#0071E3]/8 dark:bg-[#0A84FF]/12 border-[#0071E3] dark:border-[#0A84FF]'
                      : 'bg-[#F5F5F7] dark:bg-[#141416] border-black/[0.08] dark:border-white/[0.08] hover:border-black/[0.16] dark:hover:border-white/[0.16]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-semibold text-[#1D1D1F] dark:text-white flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#0071E3] dark:text-[#0A84FF]" />
                      Baidu Unlimited-OCR (3B VLM)
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#0071E3]/10 dark:bg-[#0A84FF]/12 text-[#0071E3] dark:text-[#0A84FF] font-semibold">
                      Deep AI
                    </span>
                  </div>
                  <p className="text-[11px] text-[#6E6E73] dark:text-zinc-400 leading-relaxed">
                    Sends rendered page images to the configured inference endpoint or server bridge. Use local OCR for sensitive files. Results and availability depend on the endpoint.
                  </p>
                </button>
              </div>

              {/* Endpoint settings when Unlimited-OCR is active */}
              {ocrEngine === 'unlimited-ocr' && (
                <div className="p-3 bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] rounded-2xl space-y-2 text-xs animate-in fade-in">
                  <div className="flex items-center justify-between">
                    <span className="text-[#1D1D1F] dark:text-white font-semibold flex items-center gap-1.5">
                      <Info className="w-3.5 h-3.5 text-[#0071E3] dark:text-[#0A84FF]" />
                      Unlimited-OCR Inference Bridge
                    </span>
                    <GlassButton
                      type="button"
                      size="sm"
                      material="tinted"
                      onClick={() => setShowEndpointConfig(!showEndpointConfig)}
                      className="bg-black/[0.06] hover:bg-black/[0.10] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-[#0071E3] dark:text-[#0A84FF] font-semibold"
                    >
                      {showEndpointConfig ? 'Hide Custom Endpoint' : 'Configure Custom Endpoint / Colab URL'}
                    </GlassButton>
                  </div>
                  {showEndpointConfig && (
                    <div className="pt-2 space-y-1">
                      <GlassInput
                        type="text"
                        size="sm"
                        material="tinted"
                        clearable={false}
                        placeholder="http://127.0.0.1:8000/ocr (or your Google Colab / SGLang GPU URL)"
                        value={unlimitedEndpoint}
                        onValueChange={setUnlimitedEndpoint}
                        className="w-full"
                        inputClassName="font-mono text-xs"
                      />
                      <p className="text-[10px] text-[#6E6E73] dark:text-zinc-400">
                        Leave blank to route through internal server proxy (defaults to local bridge <code>python scripts/unlimited_ocr_bridge.py</code>).
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* MULTILINGUAL LANGUAGE SELECTION */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-[#1D1D1F] dark:text-white flex items-center gap-2">
                  <Languages className="w-4 h-4 text-[#0071E3] dark:text-[#0A84FF]" />
                  <span>OCR Language Selection</span>
                </label>

                <Checkbox
                  size="sm"
                  color="#0A84FF"
                  checked={autoDetectLang}
                  onChange={setAutoDetectLang}
                  label="Auto-detect multilingual script"
                />
              </div>

              {/* Language Tags Picker */}
              <div className="flex flex-wrap gap-2 p-3 bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] rounded-2xl max-h-36 overflow-y-auto transition-colors">
                {SUPPORTED_OCR_LANGUAGES.map((lang) => {
                  const isSelected = selectedLangs.includes(lang.code);
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => toggleLanguage(lang.code)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer border ${
                        isSelected
                          ? 'bg-[#0071E3] dark:bg-[#0A84FF] border-[#0071E3] dark:border-[#0A84FF] text-white font-semibold'
                          : 'bg-white dark:bg-white/[0.06] text-[#1D1D1F] dark:text-zinc-300 hover:bg-black/[0.04] dark:hover:bg-white/[0.10] border-black/[0.08] dark:border-white/[0.08]'
                      }`}
                    >
                      <span>{lang.name}</span>
                      <span className="text-[10px] opacity-70">({lang.native})</span>
                      {isSelected && <Check className="w-3 h-3 ml-0.5" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* PAGE RANGE SCOPE */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#1D1D1F] dark:text-white block">Processing Scope</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPageRange('scanned_only')}
                    className={`p-3 rounded-xl border text-xs font-semibold text-left transition-all cursor-pointer ${
                      pageRange === 'scanned_only'
                        ? 'bg-[#0071E3]/8 dark:bg-[#0A84FF]/12 border-[#0071E3] dark:border-[#0A84FF] text-[#1D1D1F] dark:text-white'
                        : 'bg-[#F5F5F7] dark:bg-[#141416] border-black/[0.08] dark:border-white/[0.08] text-[#6E6E73] dark:text-zinc-400 hover:text-[#1D1D1F] dark:hover:text-zinc-200'
                    }`}
                  >
                    <span className="font-semibold block text-[#1D1D1F] dark:text-white">Scanned Pages Only</span>
                    <span className="text-[10px] opacity-75 block mt-0.5">Skip pages with digital text</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPageRange('all')}
                    className={`p-3 rounded-xl border text-xs font-semibold text-left transition-all cursor-pointer ${
                      pageRange === 'all'
                        ? 'bg-[#0071E3]/8 dark:bg-[#0A84FF]/12 border-[#0071E3] dark:border-[#0A84FF] text-[#1D1D1F] dark:text-white'
                        : 'bg-[#F5F5F7] dark:bg-[#141416] border-black/[0.08] dark:border-white/[0.08] text-[#6E6E73] dark:text-zinc-400 hover:text-[#1D1D1F] dark:hover:text-zinc-200'
                    }`}
                  >
                    <span className="font-semibold block text-[#1D1D1F] dark:text-white">All Pages</span>
                    <span className="text-[10px] opacity-75 block mt-0.5">Re-OCR entire document</span>
                  </button>
                </div>
              </div>

              {/* ADVANCED OPTIONS TOGGLE */}
              <div className="flex items-end justify-between sm:justify-end">
                <GlassButton
                  type="button"
                  size="md"
                  material="tinted"
                  onClick={() => setShowAdvanced(!showAdvanced)}
                  className="bg-black/[0.05] hover:bg-black/[0.08] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-[#1D1D1F] dark:text-zinc-200 font-semibold"
                >
                  <Sliders className="w-4 h-4 text-[#0071E3] dark:text-[#0A84FF]" />
                  <span>{showAdvanced ? 'Hide Advanced Options' : 'Show Advanced Preprocessing Options'}</span>
                  {showAdvanced ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </GlassButton>
              </div>
            </div>

            {/* ADVANCED PREPROCESSING DRAWER */}
            {showAdvanced && (
              <div className="p-5 rounded-2xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] space-y-4 animate-in fade-in transition-colors">
                <h4 className="text-xs font-semibold text-[#0071E3] dark:text-[#0A84FF] uppercase tracking-wider flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5" />
                  <span>Adaptive Preprocessing & Quality Filters</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs items-center">
                  <Checkbox
                    size="sm"
                    color="#0A84FF"
                    checked={improveContrast}
                    onChange={setImproveContrast}
                    label="Contrast S-Curve Normalization"
                  />

                  <Checkbox
                    size="sm"
                    color="#0A84FF"
                    checked={removeNoise}
                    onChange={setRemoveNoise}
                    label="Denoise & Background Cleanup"
                  />

                  <Checkbox
                    size="sm"
                    color="#0A84FF"
                    checked={sharpen}
                    onChange={setSharpen}
                    label="Sharpen blurry letters"
                  />

                  <Checkbox
                    size="sm"
                    color="#0A84FF"
                    checked={deskew}
                    onChange={setDeskew}
                    label="Auto-Deskew (-5° to +5°)"
                  />

                  <Checkbox
                    size="sm"
                    color="#0A84FF"
                    checked={detectTables}
                    onChange={setDetectTables}
                    label="Table Structure Recognition"
                  />

                  <div className="flex items-center gap-2">
                    <span className="text-[#6E6E73] dark:text-zinc-400 text-xs shrink-0">Canvas Scale:</span>
                    <GlassSelect
                      label={<span className="sr-only">Canvas Scale</span>}
                      placeholder="375 DPI (Default)"
                      value={String(dpiScale)}
                      onValueChange={(val) => val && setDpiScale(parseFloat(val))}
                      className="w-48"
                      options={[
                        { value: '1.5', label: '150 DPI (Fast)' },
                        { value: '2', label: '300 DPI (High Accuracy)' },
                        { value: '3', label: '450 DPI (Ultra Fine)' },
                      ]}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* ACTION BUTTON */}
            <div className="pt-2 flex justify-center">
              <GlassButton
                type="button"
                size="xl"
                material="tinted"
                onClick={handleStartOcr}
                className="bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#1E8EFF] text-white font-semibold"
              >
                <Sparkles className="w-5 h-5" />
                <span>Make PDF Searchable Now</span>
              </GlassButton>
            </div>
          </div>
        )}

        {/* STEP 3: REAL-TIME PROGRESS INDICATOR */}
        {isProcessing && progressUpdate && (
          <div className="p-8 rounded-2xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] text-center space-y-5 animate-in fade-in transition-colors">
            <RefreshCw className="w-10 h-10 text-[#0071E3] dark:text-[#0A84FF] animate-spin mx-auto" />

            <div className="space-y-1">
              <h4 className="text-base font-semibold text-[#1D1D1F] dark:text-white">{progressUpdate.status}</h4>
              <p className="text-xs text-[#6E6E73] dark:text-zinc-400 tabular-nums">
                Processing Page {progressUpdate.currentPage} of {progressUpdate.totalPages}
              </p>
            </div>

            {/* Progress Bar */}
            <div className="w-full max-w-md mx-auto bg-black/[0.08] dark:bg-white/[0.08] rounded-full h-2.5 overflow-hidden p-0.5">
              <div
                className="bg-[#0071E3] dark:bg-[#0A84FF] h-full rounded-full transition-all duration-300"
                style={{ width: `${progressUpdate.percent}%` }}
              />
            </div>

            <div className="flex items-center justify-center gap-6 text-xs text-[#6E6E73] dark:text-zinc-400 pt-2 tabular-nums">
              <span>Progress: <strong className="text-[#1D1D1F] dark:text-white font-semibold">{progressUpdate.percent}%</strong></span>
              <span>Words Recognized: <strong className="text-[#0071E3] dark:text-[#0A84FF] font-semibold">{progressUpdate.wordsDetected || 0}</strong></span>
            </div>
          </div>
        )}

        {/* STEP 4: VERIFIED OCR RESULTS WORKSPACE */}
        {ocrResult && (
          <div
            id="ocr-results-workspace"
            data-result-area="true"
            className="space-y-6 animate-in fade-in"
          >
            {/* VERIFICATION PASSED BADGE & METRICS */}
            <div className="p-5 rounded-2xl bg-[#F5F5F7] dark:bg-[#141416] border border-emerald-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  <h3 className="text-base font-semibold text-[#1D1D1F] dark:text-white">Searchable PDF Successfully Generated</h3>
                  {ocrResult.engineUsed === 'unlimited-ocr' ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 text-[#0071E3] dark:text-[#0A84FF] border border-[#0071E3]/20 dark:border-[#0A84FF]/20">
                      <Sparkles className="w-3 h-3" />
                      Baidu Unlimited-OCR (3B VLM)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                      <Zap className="w-3 h-3" />
                      On this device
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#6E6E73] dark:text-zinc-400 tabular-nums">
                  {ocrResult.pagesProcessed} pages processed • {ocrResult.totalWordsDetected} words indexed • Avg Confidence: {ocrResult.averageConfidence}%
                </p>
              </div>

              {/* PRIMARY DOWNLOAD BUTTON */}
              <div className="flex flex-wrap items-center gap-2">
                <GlassButton
                  asChild
                  size="md"
                  material="tinted"
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                >
                  <a href={ocrResult.blobUrl} download={ocrResult.fileName}>
                    <Download className="w-4 h-4" />
                    <span>Download Searchable PDF</span>
                  </a>
                </GlassButton>

                <GlassButton
                  type="button"
                  size="md"
                  material="tinted"
                  onClick={handleDownloadTxt}
                  className="bg-black/[0.06] hover:bg-black/[0.10] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-[#1D1D1F] dark:text-zinc-200 font-semibold"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>TXT</span>
                </GlassButton>

                {ocrResult.layoutSummary.tablesCount > 0 && (
                  <GlassButton
                    type="button"
                    size="md"
                    material="tinted"
                    onClick={handleDownloadCsv}
                    className="bg-[#0071E3]/10 hover:bg-[#0071E3]/15 dark:bg-[#0A84FF]/15 dark:hover:bg-[#0A84FF]/25 text-[#0071E3] dark:text-[#0A84FF] font-semibold"
                  >
                    <Table className="w-3.5 h-3.5" />
                    <span>CSV Tables ({ocrResult.layoutSummary.tablesCount})</span>
                  </GlassButton>
                )}

                <GlassButton
                  type="button"
                  size="md"
                  material="tinted"
                  onClick={handleDownloadJson}
                  className="bg-black/[0.06] hover:bg-black/[0.10] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-[#1D1D1F] dark:text-zinc-200 font-semibold"
                >
                  <span>JSON</span>
                </GlassButton>
              </div>
            </div>

            {/* TAB WORKSPACE: INSPECTOR / LAYOUT / VERIFICATION LOG */}
            <div className="space-y-4">
              <div className="overflow-x-auto pb-1">
                <GlassTabs<'inspector' | 'layout' | 'verification' | 'markdown'>
                  aria-label="OCR results workspace"
                  size="md"
                  value={activeTab}
                  onValueChange={setActiveTab}
                  highlightClassName="bg-[#0071E3] dark:bg-[#0A84FF] text-white"
                  options={[
                    {
                      value: 'inspector',
                      label: 'Page Text Inspector',
                      icon: <FileSearch className="w-3.5 h-3.5" />,
                    },
                    {
                      value: 'layout',
                      label: 'Structured Layout & Tables',
                      icon: <Table className="w-3.5 h-3.5" />,
                    },
                    {
                      value: 'verification',
                      label: 'Verification Log',
                      icon: <ShieldCheck className="w-3.5 h-3.5" />,
                    },
                    ...(ocrResult.markdownContent
                      ? [
                          {
                            value: 'markdown' as const,
                            label: 'Markdown (Unlimited-OCR)',
                            icon: <Sparkles className="w-3.5 h-3.5 text-amber-400" />,
                          },
                        ]
                      : []),
                  ]}
                />
              </div>

              {/* TAB 1: PAGE TEXT INSPECTOR */}
              {activeTab === 'inspector' && (
                <div className="space-y-4 p-5 rounded-2xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] transition-colors">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-black/[0.08] dark:border-white/[0.08] pb-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-[#6E6E73] dark:text-zinc-400 shrink-0">Select Page:</span>
                        <GlassSelect
                          label={<span className="sr-only">Select Page</span>}
                          value={String(activePageNum)}
                          onValueChange={(val) => val && setActivePageNum(parseInt(val, 10))}
                          className="w-56"
                          options={ocrResult.extractedPages.map((p) => ({
                            value: String(p.pageNumber),
                            label: `Page ${p.pageNumber} (${p.wordCount} words)`,
                          }))}
                        />
                      </div>

                      {/* Live Word Search Input */}
                      <GlassInput
                        type="text"
                        size="sm"
                        material="tinted"
                        value={searchQuery}
                        onValueChange={setSearchQuery}
                        placeholder="Search words on page..."
                        start={<Search className="w-3.5 h-3.5 text-[#6E6E73] dark:text-zinc-400" />}
                        className="w-60"
                      />
                    </div>

                    <GlassButton
                      type="button"
                      size="sm"
                      material="tinted"
                      onClick={handleCopyAllText}
                      className="bg-black/[0.06] hover:bg-black/[0.10] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-[#1D1D1F] dark:text-zinc-200 font-semibold self-end sm:self-auto"
                    >
                      {isCopied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span className="text-emerald-600 dark:text-emerald-400">Copied All Pages</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Document Text</span>
                        </>
                      )}
                    </GlassButton>
                  </div>

                  {/* Text Box Preview with Word Search Highlight */}
                  <div className="p-4 rounded-xl bg-white dark:bg-[#0D0D0F] border border-black/[0.08] dark:border-white/[0.08] font-mono text-xs text-[#1D1D1F] dark:text-zinc-200 leading-relaxed max-h-96 overflow-y-auto whitespace-pre-wrap transition-colors">
                    {(() => {
                      const pageText =
                        ocrResult.extractedPages.find((p) => p.pageNumber === activePageNum)?.text ||
                        '';
                      if (!pageText) return 'No text content detected on this page.';
                      if (!searchQuery.trim()) return pageText;

                      const query = searchQuery.trim();
                      const parts = pageText.split(new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'));
                      let matchCount = 0;

                      return (
                        <>
                          <div className="mb-2 pb-2 border-b border-black/[0.08] dark:border-white/[0.08] text-[11px] text-[#0071E3] dark:text-[#0A84FF] font-semibold flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>
                              Showing matches for "{searchQuery}"
                            </span>
                          </div>
                          {parts.map((part, i) => {
                            const isMatch = part.toLowerCase() === query.toLowerCase();
                            if (isMatch) matchCount++;
                            return isMatch ? (
                              <mark
                                key={i}
                                className="bg-[#0071E3]/15 dark:bg-[#0A84FF]/25 text-[#0071E3] dark:text-white font-semibold px-0.5 rounded-xs border-b border-[#0071E3] dark:border-[#0A84FF]"
                              >
                                {part}
                              </mark>
                            ) : (
                              <span key={i}>{part}</span>
                            );
                          })}
                        </>
                      );
                    })()}
                  </div>
                </div>
              )}

              {/* TAB 2: STRUCTURED LAYOUT & TABLES */}
              {activeTab === 'layout' && (
                <div className="space-y-4 p-5 rounded-2xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] transition-colors">
                  <h4 className="text-xs font-semibold text-[#1D1D1F] dark:text-white flex items-center gap-2">
                    <Table className="w-4 h-4 text-[#0071E3] dark:text-[#0A84FF]" />
                    <span>Extracted Tables & Structural Blocks</span>
                  </h4>

                  {ocrResult.extractedPages.some((p) => p.tables && p.tables.length > 0) ? (
                    ocrResult.extractedPages.map((p) =>
                      p.tables?.map((tbl) => (
                        <div key={tbl.id} className="p-4 rounded-xl bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.08] space-y-2 transition-colors">
                          <span className="text-xs font-semibold text-[#0071E3] dark:text-[#0A84FF] block">Page {p.pageNumber} Table</span>
                          <div className="overflow-x-auto">
                            <table className="w-full text-xs text-left text-[#1D1D1F] dark:text-zinc-300 border-collapse">
                              <thead>
                                <tr className="border-b border-black/[0.08] dark:border-white/[0.10] bg-[#F5F5F7] dark:bg-white/[0.04]">
                                  {tbl.headers.map((h, i) => (
                                    <th key={i} className="p-2 font-semibold text-[#1D1D1F] dark:text-white">{h}</th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {tbl.rows.map((r, ri) => (
                                  <tr key={ri} className="border-b border-black/[0.06] dark:border-white/[0.06] hover:bg-black/[0.02] dark:hover:bg-white/[0.03]">
                                    {r.map((c, ci) => (
                                      <td key={ci} className="p-2">{c}</td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      ))
                    )
                  ) : (
                    <p className="text-xs text-[#6E6E73] dark:text-zinc-400 p-4">
                      No multi-column tabular grids were detected in this document. Reading order paragraphs have been preserved in the searchable PDF text layer.
                    </p>
                  )}
                </div>
              )}

              {/* TAB 4: MARKDOWN VIEW (UNLIMITED-OCR) */}
              {activeTab === 'markdown' && ocrResult.markdownContent && (
                <div className="space-y-4 p-5 rounded-2xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] transition-colors">
                  <div className="flex items-center justify-between border-b border-black/[0.08] dark:border-white/[0.08] pb-3">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#0071E3] dark:text-[#0A84FF]" />
                      <span className="text-xs font-semibold text-[#1D1D1F] dark:text-white">
                        Baidu Unlimited-OCR Structured Markdown Output
                      </span>
                    </div>

                    <GlassButton
                      type="button"
                      size="sm"
                      material="tinted"
                      onClick={handleCopyMarkdown}
                      className="bg-black/[0.06] hover:bg-black/[0.10] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-[#0071E3] dark:text-[#0A84FF] font-semibold"
                    >
                      {isCopiedMarkdown ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span className="text-emerald-600 dark:text-emerald-400">Copied Markdown</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Markdown</span>
                        </>
                      )}
                    </GlassButton>
                  </div>

                  <div className="p-4 rounded-xl bg-white dark:bg-[#0D0D0F] border border-black/[0.08] dark:border-white/[0.08] font-mono text-xs text-[#1D1D1F] dark:text-zinc-200 leading-relaxed max-h-[500px] overflow-y-auto whitespace-pre-wrap transition-colors">
                    {ocrResult.markdownContent}
                  </div>
                </div>
              )}

              {/* TAB 3: VERIFICATION LOG */}
              {activeTab === 'verification' && (
                <div className="p-5 rounded-2xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] space-y-3 transition-colors">
                  <h4 className="text-xs font-semibold text-[#1D1D1F] dark:text-white flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Automated Output Validation Report</span>
                  </h4>

                  <ul className="space-y-2">
                    {ocrResult.verificationDetails.map((detail, idx) => (
                      <li key={idx} className="p-3 bg-white dark:bg-[#1C1C1E] rounded-xl border border-black/[0.06] dark:border-white/[0.08] text-xs font-mono text-[#1D1D1F] dark:text-zinc-300 flex items-center gap-2 transition-colors">
                        <span>{detail}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
