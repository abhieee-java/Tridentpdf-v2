import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  GlassButton,
  GlassTabs,
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupText,
} from '@/components/liquid-glass';
import { GlassInput } from '@/components/liquid-glass/glass-input';
import { GlassSelect } from '@/components/liquid-glass/glass-select';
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


interface PdfWebpageToolProps {
  onSwitchTool: (tool: AppTool) => void;
  onLoadDocument?: (info: DocumentInfo, arrayBuffer: ArrayBuffer) => Promise<void | boolean>;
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
        const loadingTask = pdfjsLib.getDocument({ isEvalSupported: false, data: copyBytes });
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
    <div className="dark space-y-6 max-w-5xl mx-auto animate-in fade-in duration-300">
      {/* Header Banner */}
      <div className="relative rounded-3xl bg-[#1C1C1E] border border-white/[0.10] p-6 sm:p-8 overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/12 text-emerald-400 border border-emerald-500/20">
                <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Web page capture</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#0A84FF]/12 text-[#0A84FF] border border-[#0A84FF]/20">
                <ShieldCheck className="w-3.5 h-3.5 text-[#0A84FF] shrink-0" />
                <span>Full SPA & Dynamic JS Support</span>
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-semibold text-[#F5F5F7] tracking-tight">
              Webpage → PDF Converter
            </h1>

            <p className="text-xs sm:text-sm text-[#98989D] max-w-2xl leading-relaxed">
              Convert any public webpage or single-page web app into a high-resolution, multi-page PDF. Executes dynamic JavaScript, hydrates React and Next.js applications, loads web fonts, and preserves styling.
            </p>
          </div>
        </div>
      </div>

      {/* RESULT VIEW */}
      {result ? (
        <div
          id="webpage-result-card"
          data-result-area="true"
          className="bg-[#1C1C1E] border border-white/[0.10] rounded-3xl p-6 sm:p-8 space-y-6 animate-in zoom-in-95 duration-200"
        >
          {/* Result Success Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/[0.08]">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/12 text-emerald-400 border border-emerald-500/20 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-semibold text-[#F5F5F7] truncate max-w-lg" title={result.title || result.filename}>
                  {result.title || result.filename}
                </h2>
                <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-[#98989D] font-medium">
                  <span className="px-2 py-0.5 rounded-md bg-[#141416] text-[#AEAEB2] border border-white/[0.08] font-mono tabular-nums font-semibold">
                    {result.pageCount} {result.pageCount === 1 ? 'Page' : 'Pages'}
                  </span>
                  <span>•</span>
                  <span className="font-mono tabular-nums text-[#AEAEB2]">{formatFileSize(result.fileSize)}</span>
                  <span>•</span>
                  <span className="text-emerald-400 font-semibold">{result.engine}</span>
                </div>
              </div>
            </div>

            {/* Quick Action Buttons */}
            <div className="flex items-center gap-2 shrink-0">
              <GlassButton
                type="button"
                size="md"
                material="tinted"
                onClick={handleReset}
                className="bg-white/[0.08] hover:bg-white/[0.14] text-[#F5F5F7] text-xs font-semibold"
              >
                Convert Another URL
              </GlassButton>

              <GlassButton
                type="button"
                size="md"
                material="tinted"
                onClick={handleDownload}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs"
              >
                <Download className="w-4 h-4" />
                <span>Download PDF</span>
              </GlassButton>
            </div>
          </div>

          {/* Interactive Document Viewer Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#141416] border border-white/[0.08] text-xs">
            {/* View Mode Switcher */}
            <GlassTabs<'canvas' | 'native'>
              aria-label="Document preview mode"
              size="sm"
              value={previewMode}
              onValueChange={setPreviewMode}
              highlightClassName="bg-emerald-600 text-white"
              options={[
                { value: 'canvas', label: 'Page Viewer', icon: <Eye className="w-3.5 h-3.5" /> },
                { value: 'native', label: 'Browser Frame', icon: <Layers className="w-3.5 h-3.5" /> },
              ]}
            />

            {/* Pagination Controls */}
            {previewMode === 'canvas' && (
              <GlassButtonGroup size="sm" material="tinted" aria-label="Pagination controls" className="bg-white/[0.08] text-[#F5F5F7]">
                <GlassButtonGroupItem
                  type="button"
                  disabled={previewPage <= 1}
                  onClick={() => setPreviewPage((p) => Math.max(1, p - 1))}
                  aria-label="Previous Page"
                  title="Previous Page"
                >
                  <ChevronLeft className="w-4 h-4" />
                </GlassButtonGroupItem>
                <GlassButtonGroupText className="font-mono tabular-nums text-xs text-[#AEAEB2] font-semibold">
                  Page {previewPage} of {result.pageCount}
                </GlassButtonGroupText>
                <GlassButtonGroupItem
                  type="button"
                  disabled={previewPage >= result.pageCount}
                  onClick={() => setPreviewPage((p) => Math.min(result.pageCount, p + 1))}
                  aria-label="Next Page"
                  title="Next Page"
                >
                  <ChevronRight className="w-4 h-4" />
                </GlassButtonGroupItem>
              </GlassButtonGroup>
            )}

            {/* Zoom Controls */}
            {previewMode === 'canvas' && (
              <GlassButtonGroup size="sm" material="tinted" aria-label="Zoom controls" className="bg-white/[0.08] text-[#F5F5F7]">
                <GlassButtonGroupItem
                  type="button"
                  onClick={() => setPreviewZoom((z) => Math.max(0.6, Number((z - 0.2).toFixed(1))))}
                  aria-label="Zoom Out"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-4 h-4" />
                </GlassButtonGroupItem>
                <GlassButtonGroupItem
                  type="button"
                  onClick={() => setPreviewZoom(1.0)}
                  className="font-mono tabular-nums text-[11px]"
                  title="Reset Zoom"
                >
                  {Math.round(previewZoom * 100)}%
                </GlassButtonGroupItem>
                <GlassButtonGroupItem
                  type="button"
                  onClick={() => setPreviewZoom((z) => Math.min(2.0, Number((z + 0.2).toFixed(1))))}
                  aria-label="Zoom In"
                  title="Zoom In"
                >
                  <ZoomIn className="w-4 h-4" />
                </GlassButtonGroupItem>
              </GlassButtonGroup>
            )}
          </div>

          {/* Render Area */}
          <div className="relative w-full min-h-[520px] max-h-[720px] overflow-auto rounded-2xl border border-white/[0.08] bg-[#0D0D0F] flex items-center justify-center p-4">
            {previewMode === 'canvas' ? (
              <div className="relative flex flex-col items-center justify-center transition-all duration-200">
                {isRenderingPreview ? (
                  <div className="flex flex-col items-center gap-3 py-20 text-[#98989D]">
                    <RefreshCw className="w-6 h-6 animate-spin text-emerald-400" />
                    <span className="text-xs font-mono tabular-nums">Rendering PDF page {previewPage}...</span>
                  </div>
                ) : previewDataUrl ? (
                  <img
                    src={previewDataUrl}
                    alt={`Page ${previewPage}`}
                    className="max-w-full h-auto rounded-lg border border-white/[0.10] bg-white"
                    style={{
                      transform: `scale(${previewZoom})`,
                      transformOrigin: 'top center',
                      transition: 'transform 0.15s ease-out',
                    }}
                  />
                ) : (
                  <div className="text-center py-20 text-[#98989D] text-xs">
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
                <div className="absolute bottom-2 right-2 px-2.5 py-1 rounded-md bg-[#1C1C1E]/95 border border-white/[0.10] text-[10px] text-[#AEAEB2]">
                  Note: If blocked by Chrome sandbox, switch to "Page Viewer" tab above.
                </div>
              </div>
            )}
          </div>

          {/* Action Row: Open in other Studio Tools */}
          {onLoadDocument && (
            <div className="p-4 rounded-2xl bg-[#141416] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h4 className="text-xs font-semibold text-[#F5F5F7]">Need to edit, sign, or compress this document?</h4>
                <p className="text-[11px] text-[#98989D]">
                  Open directly in other TridentPDF tools without re-uploading.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <GlassButton
                  type="button"
                  size="sm"
                  material="tinted"
                  onClick={() => handleOpenInStudio('sign')}
                  className="bg-[#0A84FF]/15 hover:bg-[#0A84FF]/25 text-[#0A84FF] text-xs font-semibold"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Sign & Stamp</span>
                </GlassButton>
                <GlassButton
                  type="button"
                  size="sm"
                  material="tinted"
                  onClick={() => handleOpenInStudio('compress')}
                  className="bg-white/[0.08] hover:bg-white/[0.14] text-[#F5F5F7] text-xs font-semibold"
                >
                  Compress
                </GlassButton>
                <GlassButton
                  type="button"
                  size="sm"
                  material="tinted"
                  onClick={() => handleOpenInStudio('organize')}
                  className="bg-white/[0.08] hover:bg-white/[0.14] text-[#F5F5F7] text-xs font-semibold"
                >
                  Organize Pages
                </GlassButton>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* CONVERSION SETUP CARD (SEMANTIC FORM) */
        <form
          onSubmit={handleFormSubmit}
          className="bg-[#1C1C1E] border border-white/[0.10] rounded-3xl p-6 sm:p-8 space-y-6"
        >
          {/* URL Input Box */}
          <div className="space-y-2">
            <label htmlFor="webpage-url-input" className="block text-xs font-semibold uppercase tracking-wider text-[#98989D]">
              Enter Webpage URL to Convert
            </label>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <GlassInput
                id="webpage-url-input"
                name="webpageUrl"
                aria-label="Enter Webpage URL to Convert"
                type="url"
                required
                size="lg"
                material="tinted"
                clearLabel="Clear input"
                value={urlInput}
                onValueChange={(val) => {
                  setUrlInput(val);
                  if (errorMessage) setErrorMessage(null);
                }}
                start={<Globe className="w-5 h-5 text-[#98989D]" />}
                placeholder="https://abhie-pdf.vercel.app/"
                disabled={isLoading}
                className="flex-1 bg-[#141416] text-[#F5F5F7]"
                inputClassName="text-sm sm:text-base text-[#F5F5F7] placeholder-[#6E6E73] font-medium"
              />

              <GlassButton
                type="submit"
                size="lg"
                material="tinted"
                disabled={isLoading || !urlInput.trim()}
                className="bg-[#0A84FF] hover:bg-[#1E8EFF] text-white text-xs font-semibold shrink-0"
              >
                <span>{isLoading ? 'Converting...' : 'Convert'}</span>
                {isLoading ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ArrowRight className="w-3.5 h-3.5" />
                )}
              </GlassButton>
            </div>

            {/* Quick Test URL Pills */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-[11px] text-[#98989D] font-medium">Try sample URLs:</span>
              <GlassButton
                type="button"
                size="sm"
                material="tinted"
                onClick={() => setExampleUrl('https://abhie-pdf.vercel.app/')}
                className="font-mono text-[11px] bg-white/[0.06] hover:bg-white/[0.12] text-[#0A84FF]"
              >
                abhie-pdf.vercel.app
              </GlassButton>
              <GlassButton
                type="button"
                size="sm"
                material="tinted"
                onClick={() => setExampleUrl('https://en.wikipedia.org/wiki/Portable_Document_Format')}
                className="font-mono text-[11px] bg-white/[0.06] hover:bg-white/[0.12] text-[#AEAEB2] hover:text-[#F5F5F7]"
              >
                wikipedia/PDF
              </GlassButton>
              <GlassButton
                type="button"
                size="sm"
                material="tinted"
                onClick={() => setExampleUrl('https://news.ycombinator.com/')}
                className="font-mono text-[11px] bg-white/[0.06] hover:bg-white/[0.12] text-[#AEAEB2] hover:text-[#F5F5F7]"
              >
                Hacker News
              </GlassButton>
            </div>
          </div>

          {/* Mode Selector */}
          <div className="space-y-3">
            <span className="block text-xs font-semibold uppercase tracking-wider text-[#98989D]">
              Select Conversion Strategy
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Visual Mode Card */}
              <div
                onClick={() => setConversionMode('visual')}
                className={`p-4 rounded-2xl border transition-colors cursor-pointer flex items-start gap-3.5 ${
                  conversionMode === 'visual'
                    ? 'bg-[#0A84FF]/10 border-[#0A84FF]/50'
                    : 'bg-[#141416] border-white/[0.08] hover:border-white/[0.18]'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                    conversionMode === 'visual'
                      ? 'bg-[#0A84FF]/15 text-[#0A84FF] border-[#0A84FF]/25'
                      : 'bg-white/[0.05] text-[#98989D] border-white/[0.08]'
                  }`}
                >
                  <Camera className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-xs sm:text-sm font-semibold text-[#F5F5F7]">Visual Mode</h4>
                    <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-[#0A84FF]/15 text-[#0A84FF] border border-[#0A84FF]/25">
                      Recommended
                    </span>
                  </div>
                  <p className="text-xs text-[#98989D] mt-1 leading-relaxed">
                    Screenshot-based multi-page PDF. Captures the webpage exactly as you see it, preserving fonts,
                    colors, dark mode, images, and SPA layouts.
                  </p>
                </div>
              </div>

              {/* Document Mode Card */}
              <div
                onClick={() => setConversionMode('document')}
                className={`p-4 rounded-2xl border transition-colors cursor-pointer flex items-start gap-3.5 ${
                  conversionMode === 'document'
                    ? 'bg-[#0A84FF]/10 border-[#0A84FF]/50'
                    : 'bg-[#141416] border-white/[0.08] hover:border-white/[0.18]'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                    conversionMode === 'document'
                      ? 'bg-[#0A84FF]/15 text-[#0A84FF] border-[#0A84FF]/25'
                      : 'bg-white/[0.05] text-[#98989D] border-white/[0.08]'
                  }`}
                >
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-xs sm:text-sm font-semibold text-[#F5F5F7]">Document Print Mode</h4>
                  </div>
                  <p className="text-xs text-[#98989D] mt-1 leading-relaxed">
                    Chromium native print layout engine. Produces vector text and crisp print formatting, best for articles,
                    documentation, and text-heavy pages.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Options Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 items-end">
            {/* Page Size */}
            <GlassSelect
              name="pageSize"
              label={<span className="text-[11px] font-semibold text-[#98989D]">Page Size</span>}
              value={pageSize}
              onValueChange={(val) => val && setPageSize(val as any)}
              className="w-full"
              options={[
                { value: 'a4', label: 'A4 (Standard)' },
                { value: 'letter', label: 'US Letter' },
              ]}
            />

            {/* Orientation */}
            <GlassSelect
              name="orientation"
              label={<span className="text-[11px] font-semibold text-[#98989D]">Orientation</span>}
              value={orientation}
              onValueChange={(val) => val && setOrientation(val as any)}
              className="w-full"
              options={[
                { value: 'portrait', label: 'Portrait' },
                { value: 'landscape', label: 'Landscape' },
              ]}
            />

            {/* Viewport */}
            <div className="space-y-2">
              <span className="text-[11px] font-semibold text-[#98989D] block">Device Viewport</span>
              <GlassTabs<'desktop' | 'mobile'>
                aria-label="Device viewport"
                size="lg"
                value={viewport}
                onValueChange={setViewport}
                highlightClassName="bg-[#0A84FF] text-white"
                className="w-full [&>button]:flex-1"
                options={[
                  { value: 'desktop', label: 'Desktop', icon: <Monitor className="w-3.5 h-3.5" /> },
                  { value: 'mobile', label: 'Mobile', icon: <Smartphone className="w-3.5 h-3.5" /> },
                ]}
              />
            </div>

            {/* Settling Delay */}
            <GlassSelect
              name="settlingDelay"
              label={<span className="text-[11px] font-semibold text-[#98989D]">Settling Delay</span>}
              value={String(renderDelay)}
              onValueChange={(val) => val && setRenderDelay(Number(val))}
              className="w-full"
              options={[
                { value: '1000', label: '1.0s (Fast)' },
                { value: '1500', label: '1.5s (Standard)' },
                { value: '2500', label: '2.5s (Heavy SPAs)' },
                { value: '4000', label: '4.0s (Complex)' },
              ]}
            />
          </div>

          {/* Real State Loading Progress */}
          {isLoading && (
            <div className="p-5 rounded-2xl bg-[#141416] border border-white/[0.10] space-y-4 animate-in fade-in">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <RefreshCw className="w-5 h-5 text-[#0A84FF] animate-spin shrink-0" />
                  <div>
                    <h4 className="text-xs sm:text-sm font-semibold text-[#F5F5F7]">Preparing the web page…</h4>
                    <p className="text-xs text-[#AEAEB2] font-mono mt-0.5">{loadingStep}</p>
                  </div>
                </div>

                <GlassButton
                  type="button"
                  size="sm"
                  material="tinted"
                  onClick={handleCancel}
                  className="bg-white/[0.08] hover:bg-white/[0.14] text-[#F5F5F7] text-xs font-semibold"
                >
                  Cancel
                </GlassButton>
              </div>

              {/* Progress Line */}
              <div className="w-full bg-white/[0.08] rounded-full h-1.5 overflow-hidden">
                <div className="bg-[#0A84FF] h-full w-2/3 rounded-full transition-all duration-500" />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-[#98989D] pt-1">
                <span className="flex items-center gap-1.5 text-[#AEAEB2] font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#0A84FF]" />
                  SSRF Protection
                </span>
                <span className="flex items-center gap-1.5 text-[#AEAEB2] font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#0A84FF]" />
                  JavaScript Engine
                </span>
                <span className="flex items-center gap-1.5 text-[#AEAEB2] font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#0A84FF]" />
                  Asset Settlement
                </span>
                <span className="flex items-center gap-1.5 text-[#AEAEB2] font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#0A84FF]" />
                  Sharp Multi-Paging
                </span>
              </div>
            </div>
          )}

          {/* Error Message Display */}
          {errorMessage && (
            <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-rose-200 flex items-start gap-3 animate-in fade-in">
              <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h4 className="text-xs font-semibold text-[#F5F5F7]">Webpage Conversion Failed</h4>
                <p className="text-xs text-rose-200/90 leading-relaxed">{errorMessage}</p>
              </div>
            </div>
          )}
        </form>
      )}
    </div>
  );
};
