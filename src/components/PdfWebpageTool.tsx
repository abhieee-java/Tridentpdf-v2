import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Globe,
  Download,
  ExternalLink,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Sliders,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Eye,
  Camera,
  Layers,
  FileDown,
  X,
  Maximize2,
  ShieldCheck,
  Zap,
  ArrowRight,
  Monitor,
  Smartphone,
  Edit3,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  Printer,
  Copy,
  Check
} from 'lucide-react';
import confetti from 'canvas-confetti';
import * as pdfjsLib from 'pdfjs-dist';
import { AppTool, DocumentInfo } from '../types';
import {
  convertWebpageToServerPdf,
  validateWebpageUrl,
  WebpageToPdfResponse,
} from '../utils/webpagePdfEngine';
import { formatFileSize, triggerFileDownload } from '../utils/pdfHelper';
import { revealElement, scrollToWorkspaceTop } from '../utils/scrollHelper';

// Configure PDF.js worker
if (typeof window !== 'undefined' && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
}

interface PdfWebpageToolProps {
  onSwitchTool: (tool: AppTool) => void;
  onLoadDocument?: (info: DocumentInfo, arrayBuffer: ArrayBuffer) => Promise<void>;
}

export const PdfWebpageTool: React.FC<PdfWebpageToolProps> = ({
  onSwitchTool,
  onLoadDocument,
}) => {
  // Input State
  const [urlInput, setUrlInput] = useState<string>('');
  const [conversionMode, setConversionMode] = useState<'visual' | 'document'>('visual');
  const [pageSize, setPageSize] = useState<'a4' | 'letter'>('a4');
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [renderDelay, setRenderDelay] = useState<number>(1500);
  const [fullPage, setFullPage] = useState<boolean>(true);
  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);

  // Execution State
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [loadingStep, setLoadingStep] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Result State
  const [result, setResult] = useState<WebpageToPdfResponse | null>(null);

  // Canvas PDF Previewer State (solves Chrome iframe nested-blob blocking)
  const [previewPage, setPreviewPage] = useState<number>(1);
  const [previewZoom, setPreviewZoom] = useState<number>(1.0);
  const [isRenderingPreview, setIsRenderingPreview] = useState<boolean>(false);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<'canvas' | 'native'>('canvas');
  const [copiedUrl, setCopiedUrl] = useState<boolean>(false);

  // Clean up object URLs on unmount or reset
  useEffect(() => {
    return () => {
      if (result?.blobUrl) {
        URL.revokeObjectURL(result.blobUrl);
      }
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [result]);

  // Render current PDF page onto high-DPI canvas using pdfjsLib
  const renderPdfPage = useCallback(
    async (pdfBytes: Uint8Array, pageNum: number, scale: number) => {
      setIsRenderingPreview(true);
      try {
        const copyBytes = new Uint8Array(pdfBytes.slice(0));
        const loadingTask = pdfjsLib.getDocument({ data: copyBytes });
        const pdfDoc = await loadingTask.promise;
        const page = await pdfDoc.getPage(pageNum);

        // Render at 2x DPI for crisp retina text
        const pixelRatio = typeof window !== 'undefined' ? window.devicePixelRatio || 2 : 2;
        const viewport = page.getViewport({ scale: scale * pixelRatio });

        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d');

        if (ctx) {
          // @ts-ignore
          await page.render({ canvasContext: ctx, viewport }).promise;
          setPreviewDataUrl(canvas.toDataURL('image/png', 0.95));
        }
      } catch (err: any) {
        console.warn('Canvas PDF rendering error, fallback to native:', err);
      } finally {
        setIsRenderingPreview(false);
      }
    },
    []
  );

  // Trigger page render when result, previewPage, or zoom changes
  useEffect(() => {
    if (result && result.pdfBytes && previewMode === 'canvas') {
      renderPdfPage(result.pdfBytes, previewPage, previewZoom);
    }
  }, [result, previewPage, previewZoom, previewMode, renderPdfPage]);

  // Primary Form Submission Handler
  const handleFormSubmit = async (e?: React.FormEvent) => {
    if (e) {
      e.preventDefault();
    }

    setErrorMessage(null);
    const validation = validateWebpageUrl(urlInput);
    if (!validation.isValid || !validation.sanitizedUrl) {
      setErrorMessage(validation.error || 'Please enter a valid webpage URL.');
      return;
    }

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsLoading(true);
    setLoadingStep('Validating address & dispatching to server-side engine...');

    try {
      // Direct call to /api/webpage-to-pdf via robust client engine
      const response = await convertWebpageToServerPdf(
        {
          url: validation.sanitizedUrl,
          mode: conversionMode,
          format: pageSize,
          orientation,
          viewport,
          renderDelay,
          fullPage,
          signal: controller.signal,
        },
        (step) => setLoadingStep(step)
      );

      // Successfully received PDF binary blob & headers
      setResult(response);
      setPreviewPage(1);
      setPreviewZoom(1.0);
      revealElement('#webpage-result-card', { offset: 80, onlyIfNotVisible: true, focus: true });

      // Celebrate successful conversion
      confetti({
        particleCount: 60,
        spread: 70,
        origin: { y: 0.8 },
      });
    } catch (err: any) {
      if (err?.name === 'AbortError' || err?.message?.includes('cancelled')) {
        setErrorMessage('Conversion was cancelled.');
      } else {
        console.error('Webpage conversion failed:', err);
        setErrorMessage(
          err?.message ||
            'Failed to convert webpage. Ensure the URL is publicly reachable and not blocking automated requests.'
        );
      }
    } finally {
      setIsLoading(false);
      abortControllerRef.current = null;
    }
  };

  const handleCancel = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsLoading(false);
    setLoadingStep('');
  };

  const handleDownload = () => {
    if (!result) return;
    triggerFileDownload(result.pdfBytes, result.filename);
  };

  const handleOpenInStudio = async (targetTool: AppTool = 'sign') => {
    if (!result || !onLoadDocument) return;
    const docInfo: DocumentInfo = {
      name: result.filename,
      type: 'pdf',
      fileSize: result.fileSize,
      totalPages: result.pageCount,
      pdfBytes: result.pdfBytes,
    };
    const safeArrayBuffer = result.pdfBytes.buffer.slice(
      result.pdfBytes.byteOffset,
      result.pdfBytes.byteOffset + result.pdfBytes.byteLength
    ) as ArrayBuffer;
    await onLoadDocument(docInfo, safeArrayBuffer);
    onSwitchTool(targetTool);
  };

  const handleReset = () => {
    if (result?.blobUrl) {
      URL.revokeObjectURL(result.blobUrl);
    }
    setResult(null);
    setErrorMessage(null);
    setPreviewDataUrl(null);
    setPreviewPage(1);
    scrollToWorkspaceTop();
  };

  const setExampleUrl = (url: string) => {
    setUrlInput(url);
    setErrorMessage(null);
  };

  const handleCopyLink = () => {
    if (urlInput) {
      navigator.clipboard?.writeText(urlInput);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto animate-in fade-in duration-300">
      {/* Header Banner */}
      <div className="relative rounded-3xl bg-gradient-to-b from-[#141422] via-[#0f0f1a] to-[#09090f] border border-zinc-800/90 p-6 sm:p-8 overflow-hidden shadow-2xl">
        <div className="absolute top-0 right-1/4 w-80 h-80 bg-emerald-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-10 w-60 h-60 bg-cyan-600/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-950/80 text-emerald-300 border border-emerald-800/80 shadow-xs">
                <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Headless Chromium Engine</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-950/80 text-blue-300 border border-blue-800/80 shadow-xs">
                <ShieldCheck className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                <span>Full SPA & Dynamic JS Support</span>
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Webpage → PDF Converter
            </h1>

            <p className="text-xs sm:text-sm text-zinc-400 max-w-2xl leading-relaxed">
              Convert any public webpage or single-page web app into a high-resolution, multi-page PDF. Executes dynamic JavaScript, hydrates React and Next.js applications, loads web fonts, and preserves styling.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onSwitchTool('home')}
            className="self-start md:self-center px-4 py-2 text-xs font-bold text-zinc-300 hover:text-white bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-700/80 rounded-xl transition-all cursor-pointer shadow-xs shrink-0"
          >
            ← Back to Tools
          </button>
        </div>
      </div>

      {/* RESULT VIEW */}
      {result ? (
        <div
          id="webpage-result-card"
          data-result-area="true"
          className="bg-[#11111a] border border-zinc-800/90 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xl animate-in zoom-in-95 duration-200"
        >
          {/* Result Success Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-zinc-800">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-emerald-950/80 text-emerald-400 border border-emerald-800 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-extrabold text-white truncate max-w-lg" title={result.title || result.filename}>
                  {result.title || result.filename}
                </h2>
                <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-zinc-400 font-medium">
                  <span className="px-2 py-0.5 rounded-md bg-zinc-900 text-zinc-300 border border-zinc-800 font-mono font-semibold">
                    {result.pageCount} {result.pageCount === 1 ? 'Page' : 'Pages'}
                  </span>
                  <span>•</span>
                  <span className="font-mono text-zinc-300">{formatFileSize(result.fileSize)}</span>
                  <span>•</span>
                  <span className="text-emerald-400 font-semibold">{result.engine}</span>
                </div>
              </div>
            </div>

            {/* Quick Action Buttons */}
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleReset}
                className="px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white text-xs font-bold border border-zinc-700 transition-colors cursor-pointer"
              >
                Convert Another URL
              </button>

              <button
                type="button"
                onClick={handleDownload}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-zinc-950 font-black text-xs shadow-lg shadow-emerald-500/20 active:scale-95 transition-all flex items-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download PDF</span>
              </button>
            </div>
          </div>

          {/* Interactive Document Viewer Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#0a0a10] border border-zinc-800/90 text-xs">
            {/* View Mode Switcher */}
            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-zinc-900/90 border border-zinc-800">
              <button
                type="button"
                onClick={() => setPreviewMode('canvas')}
                className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-colors cursor-pointer flex items-center gap-1.5 ${
                  previewMode === 'canvas'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Page Viewer</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode('native')}
                className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-colors cursor-pointer flex items-center gap-1.5 ${
                  previewMode === 'native'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Browser Frame</span>
              </button>
            </div>

            {/* Pagination Controls */}
            {previewMode === 'canvas' && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={previewPage <= 1}
                  onClick={() => setPreviewPage((p) => Math.max(1, p - 1))}
                  className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-700/80 text-zinc-300 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  title="Previous Page"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="font-mono text-xs text-zinc-300 font-semibold px-2">
                  Page {previewPage} of {result.pageCount}
                </span>
                <button
                  type="button"
                  disabled={previewPage >= result.pageCount}
                  onClick={() => setPreviewPage((p) => Math.min(result.pageCount, p + 1))}
                  className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-700/80 text-zinc-300 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  title="Next Page"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Zoom Controls */}
            {previewMode === 'canvas' && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPreviewZoom((z) => Math.max(0.6, Number((z - 0.2).toFixed(1))))}
                  className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-700/80 text-zinc-300 hover:text-white cursor-pointer"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewZoom(1.0)}
                  className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-700/80 text-zinc-300 hover:text-white font-mono text-[11px] cursor-pointer"
                  title="Reset Zoom"
                >
                  {Math.round(previewZoom * 100)}%
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewZoom((z) => Math.min(2.0, Number((z + 0.2).toFixed(1))))}
                  className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-700/80 text-zinc-300 hover:text-white cursor-pointer"
                  title="Zoom In"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Render Area */}
          <div className="relative w-full min-h-[520px] max-h-[720px] overflow-auto rounded-2xl border border-zinc-800 bg-[#08080c] flex items-center justify-center p-4">
            {previewMode === 'canvas' ? (
              <div className="relative flex flex-col items-center justify-center transition-all duration-200">
                {isRenderingPreview ? (
                  <div className="flex flex-col items-center gap-3 py-20 text-zinc-400">
                    <RefreshCw className="w-6 h-6 animate-spin text-emerald-400" />
                    <span className="text-xs font-mono">Rendering PDF page {previewPage}...</span>
                  </div>
                ) : previewDataUrl ? (
                  <img
                    src={previewDataUrl}
                    alt={`Page ${previewPage}`}
                    className="max-w-full h-auto rounded-lg shadow-2xl border border-zinc-700/50 bg-white"
                    style={{
                      transform: `scale(${previewZoom})`,
                      transformOrigin: 'top center',
                      transition: 'transform 0.15s ease-out',
                    }}
                  />
                ) : (
                  <div className="text-center py-20 text-zinc-500 text-xs">
                    Page preview not available.
                  </div>
                )}
              </div>
            ) : (
              /* Fallback Native Frame View */
              <div className="w-full h-[620px] relative">
                <iframe
                  src={`${result.blobUrl}#toolbar=1&navpanes=0`}
                  title="PDF Native View"
                  className="w-full h-full rounded-xl border-none"
                />
                <div className="absolute bottom-2 right-2 px-2.5 py-1 rounded-md bg-zinc-900/90 border border-zinc-700 text-[10px] text-zinc-400">
                  Note: If blocked by Chrome sandbox, switch to "Page Viewer" tab above.
                </div>
              </div>
            )}
          </div>

          {/* Action Row: Open in other Studio Tools */}
          {onLoadDocument && (
            <div className="p-4 rounded-2xl bg-[#141420] border border-zinc-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h4 className="text-xs font-bold text-white">Need to edit, sign, or compress this document?</h4>
                <p className="text-[11px] text-zinc-400">
                  Open directly in other TridentPDF tools without re-uploading.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleOpenInStudio('sign')}
                  className="px-3 py-1.5 rounded-lg bg-blue-950/80 text-blue-300 hover:text-white border border-blue-800 text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Sign & Stamp</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenInStudio('compress')}
                  className="px-3 py-1.5 rounded-lg bg-zinc-900 text-zinc-300 hover:text-white border border-zinc-700 text-xs font-bold transition-all cursor-pointer"
                >
                  Compress
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenInStudio('organize')}
                  className="px-3 py-1.5 rounded-lg bg-zinc-900 text-zinc-300 hover:text-white border border-zinc-700 text-xs font-bold transition-all cursor-pointer"
                >
                  Organize Pages
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* CONVERSION SETUP CARD (SEMANTIC FORM) */
        <form
          onSubmit={handleFormSubmit}
          className="bg-[#111118] border border-zinc-800/90 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xl"
        >
          {/* URL Input Box */}
          <div className="space-y-2">
            <label htmlFor="webpage-url-input" className="block text-xs font-bold uppercase tracking-wider text-zinc-400">
              Enter Webpage URL to Convert
            </label>

            <div className="relative flex items-center">
              <div className="absolute left-4 pointer-events-none text-zinc-500">
                <Globe className="w-5 h-5" />
              </div>

              <input
                id="webpage-url-input"
                name="webpageUrl"
                aria-label="Enter Webpage URL to Convert"
                type="url"
                required
                value={urlInput}
                onChange={(e) => {
                  setUrlInput(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder="https://abhie-pdf.vercel.app/"
                disabled={isLoading}
                className="w-full pl-12 pr-32 py-3.5 bg-[#0a0a10] border border-zinc-700 hover:border-zinc-600 focus:border-cyan-500 rounded-2xl text-sm sm:text-base text-white placeholder-zinc-500 focus:outline-hidden transition-all shadow-inner font-medium disabled:opacity-50"
              />

              {urlInput && !isLoading && (
                <button
                  type="button"
                  onClick={() => setUrlInput('')}
                  className="absolute right-28 p-1 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800"
                  title="Clear input"
                >
                  <X className="w-4 h-4" />
                </button>
              )}

              <button
                type="submit"
                disabled={isLoading || !urlInput.trim()}
                className="absolute right-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-extrabold shadow-md shadow-cyan-500/25 active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <span>{isLoading ? 'Converting...' : 'Convert'}</span>
                {isLoading ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ArrowRight className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {/* Quick Test URL Pills */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-[11px] text-zinc-500 font-semibold">Try sample URLs:</span>
              <button
                type="button"
                onClick={() => setExampleUrl('https://abhie-pdf.vercel.app/')}
                className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-zinc-900 text-cyan-400 hover:text-cyan-300 border border-zinc-800 hover:border-cyan-800 transition-colors cursor-pointer"
              >
                abhie-pdf.vercel.app
              </button>
              <button
                type="button"
                onClick={() => setExampleUrl('https://en.wikipedia.org/wiki/Portable_Document_Format')}
                className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-zinc-900 text-zinc-300 hover:text-white border border-zinc-800 transition-colors cursor-pointer"
              >
                wikipedia/PDF
              </button>
              <button
                type="button"
                onClick={() => setExampleUrl('https://news.ycombinator.com/')}
                className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-zinc-900 text-zinc-300 hover:text-white border border-zinc-800 transition-colors cursor-pointer"
              >
                Hacker News
              </button>
            </div>
          </div>

          {/* Mode Selector */}
          <div className="space-y-3">
            <span className="block text-xs font-bold uppercase tracking-wider text-zinc-400">
              Select Conversion Strategy
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Visual Mode Card */}
              <div
                onClick={() => setConversionMode('visual')}
                className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-start gap-3.5 ${
                  conversionMode === 'visual'
                    ? 'bg-gradient-to-r from-cyan-950/70 to-blue-950/40 border-cyan-500/80 shadow-md shadow-cyan-950/30'
                    : 'bg-[#0e0e16] border-zinc-800/80 hover:border-zinc-700'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                    conversionMode === 'visual'
                      ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                      : 'bg-zinc-900 text-zinc-400 border-zinc-800'
                  }`}
                >
                  <Camera className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-xs sm:text-sm font-bold text-white">Visual Mode</h4>
                    <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.2 rounded bg-cyan-900 text-cyan-300 border border-cyan-700">
                      Recommended
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                    Screenshot-based multi-page PDF. Captures the webpage exactly as you see it, preserving fonts,
                    colors, dark mode, images, and SPA layouts.
                  </p>
                </div>
              </div>

              {/* Document Mode Card */}
              <div
                onClick={() => setConversionMode('document')}
                className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-start gap-3.5 ${
                  conversionMode === 'document'
                    ? 'bg-gradient-to-r from-blue-950/70 to-purple-950/40 border-blue-500/80 shadow-md shadow-blue-950/30'
                    : 'bg-[#0e0e16] border-zinc-800/80 hover:border-zinc-700'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                    conversionMode === 'document'
                      ? 'bg-blue-500/20 text-blue-300 border-blue-500/40'
                      : 'bg-zinc-900 text-zinc-400 border-zinc-800'
                  }`}
                >
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-xs sm:text-sm font-bold text-white">Document Print Mode</h4>
                  </div>
                  <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                    Chromium native print layout engine. Produces vector text and crisp print formatting, best for articles,
                    documentation, and text-heavy pages.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Options Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            {/* Page Size */}
            <div className="space-y-1">
              <label htmlFor="webpage-page-size" className="text-[11px] font-bold text-zinc-400">Page Size</label>
              <select
                id="webpage-page-size"
                name="pageSize"
                aria-label="Select PDF page size"
                value={pageSize}
                onChange={(e) => setPageSize(e.target.value as any)}
                className="w-full bg-[#0a0a10] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-200 focus:outline-hidden focus:border-cyan-500"
              >
                <option value="a4">A4 (Standard)</option>
                <option value="letter">US Letter</option>
              </select>
            </div>

            {/* Orientation */}
            <div className="space-y-1">
              <label htmlFor="webpage-orientation" className="text-[11px] font-bold text-zinc-400">Orientation</label>
              <select
                id="webpage-orientation"
                name="orientation"
                aria-label="Select PDF orientation"
                value={orientation}
                onChange={(e) => setOrientation(e.target.value as any)}
                className="w-full bg-[#0a0a10] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-200 focus:outline-hidden focus:border-cyan-500"
              >
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
              </select>
            </div>

            {/* Viewport */}
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-zinc-400">Device Viewport</label>
              <div className="flex rounded-xl bg-[#0a0a10] border border-zinc-800 p-0.5">
                <button
                  type="button"
                  onClick={() => setViewport('desktop')}
                  className={`flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    viewport === 'desktop' ? 'bg-zinc-800 text-cyan-300' : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span>Desktop</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewport('mobile')}
                  className={`flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    viewport === 'mobile' ? 'bg-zinc-800 text-cyan-300' : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Mobile</span>
                </button>
              </div>
            </div>

            {/* Settling Delay */}
            <div className="space-y-1">
              <label htmlFor="webpage-settling-delay" className="text-[11px] font-bold text-zinc-400">Settling Delay</label>
              <select
                id="webpage-settling-delay"
                name="settlingDelay"
                aria-label="Select browser settling delay"
                value={renderDelay}
                onChange={(e) => setRenderDelay(Number(e.target.value))}
                className="w-full bg-[#0a0a10] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-200 focus:outline-hidden focus:border-cyan-500"
              >
                <option value={1000}>1.0s (Fast)</option>
                <option value={1500}>1.5s (Standard)</option>
                <option value={2500}>2.5s (Heavy SPAs)</option>
                <option value={4000}>4.0s (Complex)</option>
              </select>
            </div>
          </div>

          {/* Real State Loading Progress */}
          {isLoading && (
            <div className="p-5 rounded-2xl bg-[#0b0b14] border border-cyan-800/60 space-y-4 animate-in fade-in">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <RefreshCw className="w-5 h-5 text-cyan-400 animate-spin shrink-0" />
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold text-white">Rendering Webpage in Server Engine...</h4>
                    <p className="text-xs text-cyan-300/90 font-mono mt-0.5">{loadingStep}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCancel}
                  className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-400 hover:text-zinc-200 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
              </div>

              {/* Progress Line */}
              <div className="w-full bg-zinc-900 rounded-full h-1.5 overflow-hidden">
                <div className="bg-gradient-to-r from-cyan-400 via-blue-500 to-purple-500 h-full w-full animate-pulse" />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-zinc-400 pt-1">
                <span className="flex items-center gap-1.5 text-cyan-400 font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  SSRF Protection
                </span>
                <span className="flex items-center gap-1.5 text-cyan-400 font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  JavaScript Engine
                </span>
                <span className="flex items-center gap-1.5 text-cyan-400 font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Asset Settlement
                </span>
                <span className="flex items-center gap-1.5 text-cyan-400 font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Sharp Multi-Paging
                </span>
              </div>
            </div>
          )}

          {/* Error Message Display */}
          {errorMessage && (
            <div className="p-4 rounded-2xl bg-rose-950/50 border border-rose-800 text-rose-200 flex items-start gap-3 animate-in shake">
              <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h4 className="text-xs font-bold text-white">Webpage Conversion Failed</h4>
                <p className="text-xs text-rose-300 leading-relaxed">{errorMessage}</p>
              </div>
            </div>
          )}
        </form>
      )}
    </div>
  );
};
