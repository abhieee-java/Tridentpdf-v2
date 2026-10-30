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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 bg-white dark:bg-[#0e0e14] rounded-2xl border border-slate-200 dark:border-zinc-800 shadow-xs dark:shadow-xl relative overflow-hidden transition-colors">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-950/80 border border-emerald-200 dark:border-emerald-800/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 shadow-xs">
            <FileSearch className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                Production-Grade OCR PDF Engine
              </h2>
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                100% Searchable Layer
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              Transform scanned, image-only, or photographed PDFs into real searchable documents with transparent text layers.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onSwitchTool('home')}
          className="self-end sm:self-auto px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-zinc-900 hover:bg-slate-200 dark:hover:bg-zinc-800 border border-slate-200 dark:border-zinc-800 rounded-xl transition-colors cursor-pointer"
        >
          ← Back to Tools
        </button>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="p-4 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs rounded-2xl flex items-start gap-3 animate-in fade-in">
          <AlertTriangle className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0 mt-0.5" />
          <div className="flex-1 space-y-1">
            <span className="font-bold block">Notice</span>
            <p>{errorMessage}</p>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-rose-500 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-200 cursor-pointer p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Workspace Card */}
      <div className="bg-white dark:bg-[#111118] border border-slate-200 dark:border-zinc-800 rounded-2xl p-6 sm:p-8 shadow-xs dark:shadow-xl space-y-6 transition-colors">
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
            className={`cursor-pointer border-2 border-dashed rounded-3xl p-8 sm:p-12 text-center transition-all group ${
              isDragging
                ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 scale-[1.01]'
                : 'border-slate-300 dark:border-zinc-700/80 hover:border-emerald-500/80 bg-slate-50 dark:bg-[#0d0d14] hover:bg-emerald-50/20 dark:hover:bg-[#10101c]'
            }`}
          >
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-emerald-100 dark:bg-emerald-950/80 border border-emerald-200 dark:border-emerald-800/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shadow-md group-hover:scale-110 transition-transform">
              <Upload className="w-8 h-8" />
            </div>

            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mb-1.5">
              Select or Drop Scanned PDF Document
            </h3>

            <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 max-w-md mx-auto leading-relaxed mb-6">
              Convert scanned pages, photographs, or image PDFs into fully searchable, selectable PDF documents.
            </p>

            <div className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md shadow-emerald-600/30 transition-all">
              <span>Choose PDF File</span>
            </div>

            <div className="mt-8 pt-6 border-t border-slate-200 dark:border-zinc-800/80 flex flex-wrap items-center justify-center gap-4 text-[11px] text-slate-500 dark:text-zinc-500">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
                Zero Cloud Uploads (Client-Side Privacy)
              </span>
              <span>•</span>
              <span>Multilingual (English, Hindi, Assamese, Bengali, Spanish, etc.)</span>
            </div>
          </div>
        ) : (
          /* COMPACT FILE PREVIEW & DOCUMENT ANALYSIS SUMMARY */
          <div className="space-y-4">
            <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-[#0e0e16] border border-slate-200 dark:border-zinc-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate" title={fileName}>
                    {fileName}
                  </h4>
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                    <span>{formatFileSize(fileSize)}</span>
                    <span>•</span>
                    <span>{totalPages} {totalPages === 1 ? 'Page' : 'Pages'}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                <button
                  type="button"
                  onClick={onOpenUploader || handleReset}
                  className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/60 dark:hover:bg-rose-900/80 border border-rose-200 dark:border-rose-800/80 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer active:scale-95"
                  title="Switch document or select another file"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
                  <span>Change File</span>
                </button>
              </div>
            </div>

            {/* AUTOMATIC DOCUMENT ANALYSIS SUMMARY */}
            {analysisResult && (
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#080810] border border-slate-200 dark:border-zinc-800/90 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 bg-white dark:bg-[#0c0c14] rounded-xl border border-slate-200 dark:border-zinc-800">
                  <span className="text-[10px] text-slate-400 dark:text-zinc-500 font-semibold block uppercase">Total Pages</span>
                  <span className="font-bold text-slate-900 dark:text-white text-sm block mt-0.5">{analysisResult.totalPages}</span>
                </div>
                <div className="p-3 bg-white dark:bg-[#0c0c14] rounded-xl border border-slate-200 dark:border-zinc-800">
                  <span className="text-[10px] text-slate-400 dark:text-zinc-500 font-semibold block uppercase">Image-Only Scans</span>
                  <span className="font-bold text-amber-600 dark:text-amber-400 text-sm block mt-0.5">{analysisResult.imagePagesCount} Pages</span>
                </div>
                <div className="p-3 bg-white dark:bg-[#0c0c14] rounded-xl border border-slate-200 dark:border-zinc-800">
                  <span className="text-[10px] text-slate-400 dark:text-zinc-500 font-semibold block uppercase">Mixed Text/Image</span>
                  <span className="font-bold text-cyan-600 dark:text-cyan-400 text-sm block mt-0.5">{analysisResult.mixedPagesCount} Pages</span>
                </div>
                <div className="p-3 bg-white dark:bg-[#0c0c14] rounded-xl border border-slate-200 dark:border-zinc-800">
                  <span className="text-[10px] text-slate-400 dark:text-zinc-500 font-semibold block uppercase">Existing Text</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400 text-sm block mt-0.5">{analysisResult.textPagesCount} Pages</span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 2: OCR CONFIGURATION PANEL */}
        {pdfBytes && !ocrResult && !isProcessing && (
          <div className="space-y-6 border-t border-slate-200 dark:border-zinc-800/80 pt-6 transition-colors">
            {/* OCR ENGINE SELECTION: LOCAL WASM vs BAIDU UNLIMITED-OCR */}
            <div className="space-y-3">
              <label className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>OCR Processing Engine</span>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Engine 1: Tesseract WASM */}
                <button
                  type="button"
                  onClick={() => setOcrEngine('tesseract')}
                  className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer relative ${
                    ocrEngine === 'tesseract'
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-500 ring-2 ring-emerald-500/20 shadow-xs'
                      : 'bg-white dark:bg-[#0d0d12] border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      Browser Local (Tesseract WASM)
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 font-bold">
                      100% Private
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-zinc-400 leading-relaxed">
                    Runs offline in browser RAM via WebAssembly. Zero server uploads. Best for quick standard text extraction and privacy.
                  </p>
                </button>

                {/* Engine 2: Baidu Unlimited-OCR */}
                <button
                  type="button"
                  onClick={() => setOcrEngine('unlimited-ocr')}
                  className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer relative ${
                    ocrEngine === 'unlimited-ocr'
                      ? 'bg-indigo-50/70 dark:bg-indigo-950/30 border-indigo-500 ring-2 ring-indigo-500/20 shadow-xs'
                      : 'bg-white dark:bg-[#0d0d12] border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                      Baidu Unlimited-OCR (3B VLM)
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900/60 text-indigo-800 dark:text-indigo-300 font-bold">
                      Deep AI
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-zinc-400 leading-relaxed">
                    End-to-end Vision-Language Model with R-SWA attention. Generates structured Markdown, complex tables, and long-horizon multi-page parsing.
                  </p>
                </button>
              </div>

              {/* Endpoint settings when Unlimited-OCR is active */}
              {ocrEngine === 'unlimited-ocr' && (
                <div className="p-3 bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-900/50 rounded-2xl space-y-2 text-xs animate-in fade-in">
                  <div className="flex items-center justify-between">
                    <span className="text-indigo-950 dark:text-indigo-300 font-semibold flex items-center gap-1.5">
                      <Info className="w-3.5 h-3.5" />
                      Unlimited-OCR Inference Bridge
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowEndpointConfig(!showEndpointConfig)}
                      className="text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                    >
                      {showEndpointConfig ? 'Hide Custom Endpoint' : 'Configure Custom Endpoint / Colab URL'}
                    </button>
                  </div>
                  {showEndpointConfig && (
                    <div className="pt-2 space-y-1">
                      <input
                        type="text"
                        placeholder="http://127.0.0.1:8000/ocr (or your Google Colab / SGLang GPU URL)"
                        value={unlimitedEndpoint}
                        onChange={(e) => setUnlimitedEndpoint(e.target.value)}
                        className="w-full text-xs font-mono py-1.5 px-2.5 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-zinc-900 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      />
                      <p className="text-[10px] text-slate-500 dark:text-zinc-400">
                        Leave blank to route through internal server proxy (defaults to local bridge <code>python scripts/unlimited_ocr_bridge.py</code>).
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* MULTILINGUAL LANGUAGE SELECTION */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Languages className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>OCR Language Selection</span>
                </label>

                <label className="flex items-center gap-2 text-xs text-slate-500 dark:text-zinc-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoDetectLang}
                    onChange={(e) => setAutoDetectLang(e.target.checked)}
                    className="rounded border-slate-300 dark:border-zinc-700 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Auto-detect multilingual script</span>
                </label>
              </div>

              {/* Language Tags Picker */}
              <div className="flex flex-wrap gap-2 p-3 bg-slate-50 dark:bg-[#0a0a10] border border-slate-200 dark:border-zinc-800 rounded-2xl max-h-36 overflow-y-auto transition-colors">
                {SUPPORTED_OCR_LANGUAGES.map((lang) => {
                  const isSelected = selectedLangs.includes(lang.code);
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => toggleLanguage(lang.code)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer ${
                        isSelected
                          ? 'bg-emerald-600 text-white font-bold shadow-xs'
                          : 'bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 border border-slate-200 dark:border-zinc-800'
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
                <label className="text-xs font-bold text-slate-900 dark:text-white block">Processing Scope</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPageRange('scanned_only')}
                    className={`p-3 rounded-xl border text-xs font-semibold text-left transition-all cursor-pointer ${
                      pageRange === 'scanned_only'
                        ? 'bg-emerald-50 dark:bg-emerald-950/80 border-emerald-500 dark:border-emerald-600 text-emerald-800 dark:text-emerald-200 shadow-xs'
                        : 'bg-slate-50 dark:bg-[#0a0a10] border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
                    }`}
                  >
                    <span className="font-bold block text-slate-900 dark:text-white">Scanned Pages Only</span>
                    <span className="text-[10px] opacity-75 block mt-0.5">Skip pages with digital text</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPageRange('all')}
                    className={`p-3 rounded-xl border text-xs font-semibold text-left transition-all cursor-pointer ${
                      pageRange === 'all'
                        ? 'bg-emerald-50 dark:bg-emerald-950/80 border-emerald-500 dark:border-emerald-600 text-emerald-800 dark:text-emerald-200 shadow-xs'
                        : 'bg-slate-50 dark:bg-[#0a0a10] border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
                    }`}
                  >
                    <span className="font-bold block text-slate-900 dark:text-white">All Pages</span>
                    <span className="text-[10px] opacity-75 block mt-0.5">Re-OCR entire document</span>
                  </button>
                </div>
              </div>

              {/* ADVANCED OPTIONS TOGGLE */}
              <div className="flex items-end justify-between sm:justify-end">
                <button
                  type="button"
                  onClick={() => setShowAdvanced(!showAdvanced)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-slate-200 dark:border-zinc-800 text-xs font-semibold text-slate-700 dark:text-zinc-300 flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Sliders className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>{showAdvanced ? 'Hide Advanced Options' : 'Show Advanced Preprocessing Options'}</span>
                  {showAdvanced ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {/* ADVANCED PREPROCESSING DRAWER */}
            {showAdvanced && (
              <div className="p-5 rounded-2xl bg-slate-50 dark:bg-[#080810] border border-slate-200 dark:border-zinc-800 space-y-4 animate-in fade-in transition-colors">
                <h4 className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5" />
                  <span>Adaptive Preprocessing & Quality Filters</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <label className="flex items-center gap-2 text-slate-700 dark:text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={improveContrast}
                      onChange={(e) => setImproveContrast(e.target.checked)}
                      className="rounded border-slate-300 dark:border-zinc-700 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>Contrast S-Curve Normalization</span>
                  </label>

                  <label className="flex items-center gap-2 text-slate-700 dark:text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={removeNoise}
                      onChange={(e) => setRemoveNoise(e.target.checked)}
                      className="rounded border-slate-300 dark:border-zinc-700 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>Denoise & Background Cleanup</span>
                  </label>

                  <label className="flex items-center gap-2 text-slate-700 dark:text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sharpen}
                      onChange={(e) => setSharpen(e.target.checked)}
                      className="rounded border-slate-300 dark:border-zinc-700 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>Sharpening Matrix Filter</span>
                  </label>

                  <label className="flex items-center gap-2 text-slate-700 dark:text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={deskew}
                      onChange={(e) => setDeskew(e.target.checked)}
                      className="rounded border-slate-300 dark:border-zinc-700 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>Auto-Deskew (-5° to +5°)</span>
                  </label>

                  <label className="flex items-center gap-2 text-slate-700 dark:text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={detectTables}
                      onChange={(e) => setDetectTables(e.target.checked)}
                      className="rounded border-slate-300 dark:border-zinc-700 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>Table Structure Recognition</span>
                  </label>

                  <div className="flex items-center gap-2">
                    <span className="text-slate-500 dark:text-zinc-400 text-xs">Canvas Scale:</span>
                    <select
                      value={dpiScale}
                      onChange={(e) => setDpiScale(parseFloat(e.target.value))}
                      className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white rounded-lg px-2 py-1 text-xs"
                    >
                      <option value={1.5} className="bg-white dark:bg-zinc-900 text-slate-900 dark:text-white">150 DPI (Fast)</option>
                      <option value={2.0} className="bg-white dark:bg-zinc-900 text-slate-900 dark:text-white">300 DPI (High Accuracy)</option>
                      <option value={3.0} className="bg-white dark:bg-zinc-900 text-slate-900 dark:text-white">450 DPI (Ultra Fine)</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* ACTION BUTTON */}
            <div className="pt-2 text-center">
              <button
                type="button"
                onClick={handleStartOcr}
                className="py-4 px-10 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-sm shadow-xl shadow-emerald-600/30 transition-all flex items-center gap-2.5 mx-auto cursor-pointer hover:scale-[1.02]"
              >
                <Sparkles className="w-5 h-5" />
                <span>Make PDF Searchable Now</span>
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: REAL-TIME PROGRESS INDICATOR */}
        {isProcessing && progressUpdate && (
          <div className="p-8 rounded-2xl bg-emerald-50/60 dark:bg-[#090912] border border-emerald-200 dark:border-emerald-800/60 text-center space-y-5 animate-in fade-in transition-colors">
            <RefreshCw className="w-10 h-10 text-emerald-600 dark:text-emerald-400 animate-spin mx-auto" />

            <div className="space-y-1">
              <h4 className="text-base font-bold text-slate-900 dark:text-white">{progressUpdate.status}</h4>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Processing Page {progressUpdate.currentPage} of {progressUpdate.totalPages}
              </p>
            </div>

            {/* Progress Bar */}
            <div className="w-full max-w-md mx-auto bg-slate-200 dark:bg-zinc-900 rounded-full h-3 overflow-hidden border border-slate-300 dark:border-zinc-800 p-0.5">
              <div
                className="bg-gradient-to-r from-emerald-500 to-teal-400 h-full rounded-full transition-all duration-300"
                style={{ width: `${progressUpdate.percent}%` }}
              />
            </div>

            <div className="flex items-center justify-center gap-6 text-xs text-slate-500 dark:text-zinc-400 pt-2">
              <span>Progress: <strong className="text-slate-900 dark:text-white">{progressUpdate.percent}%</strong></span>
              <span>Words Recognized: <strong className="text-emerald-600 dark:text-emerald-400">{progressUpdate.wordsDetected || 0}</strong></span>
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
            <div className="p-5 rounded-2xl bg-emerald-50/50 dark:bg-[#080810] border border-emerald-200 dark:border-emerald-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">Searchable PDF Successfully Generated</h3>
                  {ocrResult.engineUsed === 'unlimited-ocr' ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30">
                      <Sparkles className="w-3 h-3 text-indigo-500" />
                      Baidu Unlimited-OCR (3B VLM)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                      <Zap className="w-3 h-3 text-emerald-500" />
                      Local WASM (Tesseract)
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  {ocrResult.pagesProcessed} pages processed • {ocrResult.totalWordsDetected} words indexed • Avg Confidence: {ocrResult.averageConfidence}%
                </p>
              </div>

              {/* PRIMARY DOWNLOAD BUTTON */}
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={ocrResult.blobUrl}
                  download={ocrResult.fileName}
                  className="py-2.5 px-5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-xs shadow-lg shadow-emerald-600/30 flex items-center gap-2 cursor-pointer transition-all hover:scale-105"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Searchable PDF</span>
                </a>

                <button
                  type="button"
                  onClick={handleDownloadTxt}
                  className="py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-xs font-bold text-slate-700 dark:text-zinc-200 flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>TXT</span>
                </button>

                {ocrResult.layoutSummary.tablesCount > 0 && (
                  <button
                    type="button"
                    onClick={handleDownloadCsv}
                    className="py-2.5 px-4 rounded-xl bg-purple-50 hover:bg-purple-100 dark:bg-purple-950 dark:hover:bg-purple-900 border border-purple-200 dark:border-purple-800 text-xs font-bold text-purple-700 dark:text-purple-200 flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Table className="w-3.5 h-3.5" />
                    <span>CSV Tables ({ocrResult.layoutSummary.tablesCount})</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleDownloadJson}
                  className="py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-xs font-bold text-slate-700 dark:text-zinc-200 flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <span>JSON</span>
                </button>
              </div>
            </div>

            {/* TAB WORKSPACE: INSPECTOR / LAYOUT / VERIFICATION LOG */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 p-1.5 bg-slate-100 dark:bg-[#0a0a10] border border-slate-200 dark:border-zinc-800 rounded-2xl overflow-x-auto transition-colors">
                <button
                  type="button"
                  onClick={() => setActiveTab('inspector')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
                    activeTab === 'inspector'
                      ? 'bg-emerald-600 text-white shadow-md'
                      : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-zinc-900'
                  }`}
                >
                  <FileSearch className="w-3.5 h-3.5" />
                  <span>Page Text Inspector</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('layout')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
                    activeTab === 'layout'
                      ? 'bg-emerald-600 text-white shadow-md'
                      : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-zinc-900'
                  }`}
                >
                  <Table className="w-3.5 h-3.5" />
                  <span>Structured Layout & Tables</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('verification')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
                    activeTab === 'verification'
                      ? 'bg-emerald-600 text-white shadow-md'
                      : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-zinc-900'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Verification Log</span>
                </button>

                {ocrResult.markdownContent && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('markdown')}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
                      activeTab === 'markdown'
                        ? 'bg-indigo-600 text-white shadow-md'
                        : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-zinc-900'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    <span>Markdown (Unlimited-OCR)</span>
                  </button>
                )}
              </div>

              {/* TAB 1: PAGE TEXT INSPECTOR */}
              {activeTab === 'inspector' && (
                <div className="space-y-4 p-5 rounded-2xl bg-slate-50 dark:bg-[#080810] border border-slate-200 dark:border-zinc-800 transition-colors">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-zinc-800 pb-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-600 dark:text-zinc-400">Select Page:</span>
                        <select
                          value={activePageNum}
                          onChange={(e) => setActivePageNum(parseInt(e.target.value))}
                          className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white rounded-xl px-3 py-1.5 text-xs font-bold focus:outline-none"
                        >
                          {ocrResult.extractedPages.map((p) => (
                            <option key={p.pageNumber} value={p.pageNumber} className="bg-white dark:bg-zinc-900 text-slate-900 dark:text-white">
                              Page {p.pageNumber} ({p.wordCount} words)
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Live Word Search Input */}
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Search words on page..."
                          className="bg-white dark:bg-zinc-900/90 border border-slate-200 dark:border-zinc-700 focus:border-emerald-500 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-zinc-500 rounded-xl pl-8 pr-3 py-1.5 text-xs focus:outline-none transition-colors"
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleCopyAllText}
                      className="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-xs font-bold text-slate-700 dark:text-zinc-300 flex items-center gap-1.5 self-end sm:self-auto cursor-pointer transition-colors"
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
                    </button>
                  </div>

                  {/* Text Box Preview with Word Search Highlight */}
                  <div className="p-4 rounded-xl bg-white dark:bg-[#040408] border border-slate-200 dark:border-zinc-800/80 font-mono text-xs text-slate-800 dark:text-zinc-200 leading-relaxed max-h-96 overflow-y-auto whitespace-pre-wrap transition-colors">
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
                          <div className="mb-2 pb-2 border-b border-slate-200 dark:border-zinc-800/60 text-[11px] text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1.5">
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
                                className="bg-emerald-100 dark:bg-emerald-500/30 text-emerald-900 dark:text-emerald-200 font-bold px-0.5 rounded-xs border-b border-emerald-500"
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
                <div className="space-y-4 p-5 rounded-2xl bg-slate-50 dark:bg-[#080810] border border-slate-200 dark:border-zinc-800 transition-colors">
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Table className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Extracted Tables & Structural Blocks</span>
                  </h4>

                  {ocrResult.extractedPages.some((p) => p.tables && p.tables.length > 0) ? (
                    ocrResult.extractedPages.map((p) =>
                      p.tables?.map((tbl) => (
                        <div key={tbl.id} className="p-4 rounded-xl bg-white dark:bg-[#040408] border border-slate-200 dark:border-zinc-800 space-y-2 transition-colors">
                          <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 block">Page {p.pageNumber} Table</span>
                          <div className="overflow-x-auto">
                            <table className="w-full text-xs text-left text-slate-700 dark:text-zinc-300 border-collapse">
                              <thead>
                                <tr className="border-b border-slate-200 dark:border-zinc-700 bg-slate-100 dark:bg-zinc-900/60">
                                  {tbl.headers.map((h, i) => (
                                    <th key={i} className="p-2 font-bold text-slate-900 dark:text-white">{h}</th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {tbl.rows.map((r, ri) => (
                                  <tr key={ri} className="border-b border-slate-100 dark:border-zinc-800/50 hover:bg-slate-50 dark:hover:bg-zinc-900/40">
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
                    <p className="text-xs text-slate-500 dark:text-zinc-400 p-4">
                      No multi-column tabular grids were detected in this document. Reading order paragraphs have been preserved in the searchable PDF text layer.
                    </p>
                  )}
                </div>
              )}

              {/* TAB 4: MARKDOWN VIEW (UNLIMITED-OCR) */}
              {activeTab === 'markdown' && ocrResult.markdownContent && (
                <div className="space-y-4 p-5 rounded-2xl bg-slate-50 dark:bg-[#080810] border border-slate-200 dark:border-zinc-800 transition-colors">
                  <div className="flex items-center justify-between border-b border-slate-200 dark:border-zinc-800 pb-3">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-indigo-500" />
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        Baidu Unlimited-OCR Structured Markdown Output
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={handleCopyMarkdown}
                      className="px-3.5 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/80 border border-indigo-200 dark:border-indigo-800 text-xs font-bold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5 cursor-pointer transition-colors"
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
                    </button>
                  </div>

                  <div className="p-4 rounded-xl bg-white dark:bg-[#040408] border border-slate-200 dark:border-zinc-800/80 font-mono text-xs text-slate-800 dark:text-zinc-200 leading-relaxed max-h-[500px] overflow-y-auto whitespace-pre-wrap transition-colors">
                    {ocrResult.markdownContent}
                  </div>
                </div>
              )}

              {/* TAB 3: VERIFICATION LOG */}
              {activeTab === 'verification' && (
                <div className="p-5 rounded-2xl bg-slate-50 dark:bg-[#080810] border border-slate-200 dark:border-zinc-800 space-y-3 transition-colors">
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Automated Output Validation Report</span>
                  </h4>

                  <ul className="space-y-2">
                    {ocrResult.verificationDetails.map((detail, idx) => (
                      <li key={idx} className="p-3 bg-white dark:bg-[#040408] rounded-xl border border-slate-200 dark:border-zinc-800/80 text-xs font-mono text-slate-700 dark:text-zinc-300 flex items-center gap-2 transition-colors">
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
