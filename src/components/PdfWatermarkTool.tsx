import React, { useState, useRef, useEffect } from 'react';
import {
  Stamp,
  Type,
  Image as ImageIcon,
  Upload,
  FileText,
  CheckCircle2,
  RefreshCw,
  Download,
  X,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Sliders,
  Sparkles,
  ShieldCheck,
  RotateCw,
  Eye,
  Trash2,
  ArrowRight,
  Grid
} from 'lucide-react';
import confetti from 'canvas-confetti';
import * as pdfjsLib from 'pdfjs-dist';
import {
  AppTool,
  WatermarkMode,
  WatermarkType,
  WatermarkPosition,
  WatermarkOptions,
  WatermarkResult
} from '../types';
import { formatFileSize, inspectPdfQuickly, triggerFileDownload, safeCloneBytes, isPdfFileOrBlob, LOCAL_PDF_WORKER_PATH } from '../utils/pdfHelper';
import { applyWatermark, removeWatermark } from '../utils/watermarkEngine';

if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = LOCAL_PDF_WORKER_PATH;
}
import { setActiveDocument, getActiveDocument } from '../utils/activeDocumentStore';
import { revealElement, scrollToUploadArea } from '../utils/scrollHelper';
import { GlassActionButton, GlassButton, GlassButtonGroup, GlassButtonGroupItem, GlassButtonGroupText, GlassTabs } from '@/components/liquid-glass';
import { RangeSlider } from '@/components/liquid-glass/controls/RangeSlider';
import { Checkbox } from '@/components/liquid-glass/controls/Checkbox';
import { GlassInput } from '@/components/liquid-glass/glass-input';

interface PdfWatermarkToolProps {
  initialPdfBytes?: Uint8Array;
  initialDocName?: string;
  onSwitchTool: (tool: AppTool) => void;
  onOpenUploader?: () => void;
  onLoadGlobalDocument?: (bytes: Uint8Array, name: string) => void;
}

const PRESET_TEXTS = ['CONFIDENTIAL', 'DRAFT', 'SAMPLE', 'TOP SECRET', 'DO NOT COPY', 'APPROVED'];
const PRESET_COLORS = [
  { label: 'Red', hex: '#e11d48' },
  { label: 'Blue', hex: '#2563eb' },
  { label: 'Amber', hex: '#d97706' },
  { label: 'Emerald', hex: '#059669' },
  { label: 'Purple', hex: '#7c3aed' },
  { label: 'Dark Gray', hex: '#374151' },
];

export const PdfWatermarkTool: React.FC<PdfWatermarkToolProps> = ({
  initialPdfBytes,
  initialDocName,
  onSwitchTool,
  onOpenUploader,
  onLoadGlobalDocument,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Active Mode: Add vs Remove
  const [activeMode, setActiveMode] = useState<WatermarkMode>('add');

  // Document State
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [fileSize, setFileSize] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isLoadingDoc, setIsLoadingDoc] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Watermark Configuration State
  const [watermarkType, setWatermarkType] = useState<WatermarkType>('text');
  const [watermarkText, setWatermarkText] = useState<string>('CONFIDENTIAL');
  const [fontSize, setFontSize] = useState<number>(44);
  const [colorHex, setColorHex] = useState<string>('#e11d48');
  const [opacity, setOpacity] = useState<number>(0.3);
  const [rotation, setRotation] = useState<number>(-45);
  const [position, setPosition] = useState<WatermarkPosition>('center');
  const [applyToAllPages, setApplyToAllPages] = useState<boolean>(true);
  const [customPagesStr, setCustomPagesStr] = useState<string>('');

  // Image Watermark State
  const [imageBytes, setImageBytes] = useState<Uint8Array | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageFormat, setImageFormat] = useState<'png' | 'jpg' | 'webp'>('png');
  const [imageScale, setImageScale] = useState<number>(0.4);

  // Processing & Result
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [result, setResult] = useState<WatermarkResult | null>(null);
  const renderTaskRef = useRef<any>(null);

  // Revoke previous image watermark URL when it changes or unmounts
  useEffect(() => {
    return () => {
      if (imageUrl) {
        try {
          URL.revokeObjectURL(imageUrl);
        } catch {}
      }
    };
  }, [imageUrl]);

  // Revoke watermark result blob URL when result changes or unmounts
  useEffect(() => {
    return () => {
      if (result?.blobUrl) {
        try {
          URL.revokeObjectURL(result.blobUrl);
        } catch {}
      }
    };
  }, [result]);

  // Reveal result card when watermark completes
  useEffect(() => {
    if (result) {
      revealElement('#watermark-result-card', { offset: 80, onlyIfNotVisible: false, focus: true });
    }
  }, [result]);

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
    setResult(null);

    try {
      const cleanBytes = safeCloneBytes(bytes);
      const info = await inspectPdfQuickly(cleanBytes, false);
      setPdfBytes(safeCloneBytes(cleanBytes));
      setFileName(name);
      setFileSize(cleanBytes.length);
      setTotalPages(info.totalPages);
      setCurrentPage(1);

      if (notifyGlobal) {
        if (onLoadGlobalDocument) {
          onLoadGlobalDocument(safeCloneBytes(cleanBytes), name);
        } else {
          setActiveDocument(
            {
              name,
              type: 'pdf',
              pdfBytes: safeCloneBytes(cleanBytes),
              totalPages: info.totalPages,
              fileSize: cleanBytes.length,
            },
            []
          );
        }
      }
    } catch (err: any) {
      console.error('Failed to load PDF in watermark tool:', err);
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

  const handleImageUpload = async (file: File) => {
    const isPng = file.type.includes('png');
    const isJpg = file.type.includes('jpeg') || file.type.includes('jpg');
    const isWebp = file.type.includes('webp');

    if (!isPng && !isJpg && !isWebp) {
      setErrorMessage('Please upload a valid PNG, JPG, or WebP image.');
      return;
    }

    if (imageUrl) {
      URL.revokeObjectURL(imageUrl);
    }

    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    setImageBytes(bytes);
    setImageFormat(isPng ? 'png' : 'jpg');
    setImageUrl(URL.createObjectURL(new Blob([bytes], { type: file.type })));
    setErrorMessage(null);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await handleFileChange(e.dataTransfer.files[0]);
    }
  };

  const handleReset = () => {
    if (imageUrl) {
      URL.revokeObjectURL(imageUrl);
    }
    setPdfBytes(null);
    setFileName('');
    setFileSize(0);
    setTotalPages(0);
    setCurrentPage(1);
    setResult(null);
    setErrorMessage(null);
    setImageBytes(null);
    setImageUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (imageInputRef.current) imageInputRef.current.value = '';
    scrollToUploadArea();
  };

  // Revoke object URL on unmount
  useEffect(() => {
    return () => {
      if (imageUrl) {
        URL.revokeObjectURL(imageUrl);
      }
    };
  }, [imageUrl]);

  // Render Page Preview with PDF.js
  useEffect(() => {
    if (!pdfBytes || !previewCanvasRef.current) return;

    let isCancelled = false;

    const renderPreviewPage = async () => {
      let pdf: any = null;
      try {
        const workerBytes = safeCloneBytes(pdfBytes);
        const loadingTask = pdfjsLib.getDocument({ isEvalSupported: false, data: workerBytes });
        pdf = await loadingTask.promise;
        if (isCancelled) {
          try { pdf.destroy(); } catch {}
          return;
        }

        const page = await pdf.getPage(currentPage);
        if (isCancelled) {
          try { pdf.destroy(); } catch {}
          return;
        }

        const viewport = page.getViewport({ scale: 1.0 });
        const canvas = previewCanvasRef.current;
        if (!canvas) {
          try { pdf.destroy(); } catch {}
          return;
        }

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          try { pdf.destroy(); } catch {}
          return;
        }

        canvas.width = viewport.width;
        canvas.height = viewport.height;

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        if (renderTaskRef.current) {
          try {
            renderTaskRef.current.cancel();
          } catch {}
          renderTaskRef.current = null;
        }

        // @ts-ignore
        const renderTask = page.render({ canvasContext: ctx, viewport });
        renderTaskRef.current = renderTask;
        await renderTask.promise;
      } catch (err: any) {
        if (err?.name !== 'RenderingCancelledException') {
          console.warn('Preview render issue:', err);
        }
      } finally {
        renderTaskRef.current = null;
        if (pdf) {
          try {
            pdf.destroy();
          } catch {}
        }
      }
    };

    renderPreviewPage();

    return () => {
      isCancelled = true;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {}
        renderTaskRef.current = null;
      }
    };
  }, [pdfBytes, currentPage]);

  const parseSelectedPages = (): number[] | undefined => {
    if (applyToAllPages || !customPagesStr.trim()) return undefined;

    const pages: Set<number> = new Set();
    const parts = customPagesStr.split(',');

    for (const part of parts) {
      const trimmed = part.trim();
      if (trimmed.includes('-')) {
        const [startStr, endStr] = trimmed.split('-');
        const start = parseInt(startStr, 10);
        const end = parseInt(endStr, 10);
        if (!isNaN(start) && !isNaN(end)) {
          for (let p = Math.min(start, end); p <= Math.max(start, end); p++) {
            if (p >= 1 && p <= totalPages) pages.add(p);
          }
        }
      } else {
        const num = parseInt(trimmed, 10);
        if (!isNaN(num) && num >= 1 && num <= totalPages) {
          pages.add(num);
        }
      }
    }

    return pages.size > 0 ? Array.from(pages) : undefined;
  };

  const handleApplyWatermark = async () => {
    if (!pdfBytes) return;

    setIsProcessing(true);
    setErrorMessage(null);

    const options: WatermarkOptions = {
      type: watermarkType,
      text: watermarkText,
      fontSize,
      color: colorHex,
      opacity,
      rotation,
      position,
      imageBytes: imageBytes || undefined,
      imageFormat,
      imageScale,
      applyToAllPages,
      selectedPages: parseSelectedPages(),
    };

    try {
      const res = await applyWatermark(pdfBytes, fileName, options);
      setResult(res);
      revealElement('#watermark-result-card', { offset: 80, onlyIfNotVisible: true, focus: true });

      try {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.7 },
          colors: ['#e11d48', '#3b82f6', '#10b981'],
        });
      } catch {}
    } catch (err: any) {
      console.error('Apply watermark error:', err);
      setErrorMessage(err?.message || 'Failed to apply watermark to document.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRemoveWatermark = async () => {
    if (!pdfBytes) return;

    setIsProcessing(true);
    setErrorMessage(null);

    try {
      const res = await removeWatermark(pdfBytes, fileName);
      setResult(res);
      revealElement('#watermark-result-card', { offset: 80, onlyIfNotVisible: true, focus: true });

      if (res.removableFound) {
        try {
          confetti({
            particleCount: 40,
            spread: 50,
            origin: { y: 0.7 },
            colors: ['#10b981', '#06b6d4', '#3b82f6'],
          });
        } catch {}
      }
    } catch (err: any) {
      console.error('Remove watermark error:', err);
      setErrorMessage(err?.message || 'Failed to process watermark removal.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownload = () => {
    if (result) {
      triggerFileDownload(result.fileBytes, result.fileName);
    }
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      {/* Hidden File Inputs */}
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

      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/jpg,image/webp"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files[0]) {
            handleImageUpload(e.target.files[0]);
          }
        }}
      />

      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.08] dark:border-white/[0.10]">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-rose-500/12 border border-rose-500/20 text-rose-500 dark:text-rose-400 flex items-center justify-center shrink-0">
            <Stamp className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] tracking-tight">
                PDF Watermark
              </h2>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.06] text-zinc-600 dark:text-[#AEAEB2] border border-black/[0.08] dark:border-white/[0.08]">
                Text & Image
              </span>
            </div>
            <p className="text-xs text-[#6E6E73] dark:text-[#98989D] mt-0.5">
              Add customizable text/image watermarks or remove watermark overlays.
            </p>
          </div>
        </div>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="p-4 bg-rose-500/10 border border-rose-500/25 text-rose-200 text-xs rounded-2xl flex items-start gap-3 animate-in fade-in">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div className="flex-1 space-y-1">
            <span className="font-semibold block text-[#F5F5F7]">Notice</span>
            <p className="text-rose-200/90">{errorMessage}</p>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-rose-400 hover:text-rose-200 cursor-pointer p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Mode Selector (Segmented Control) */}
      <div className="flex items-center justify-center max-w-full">
        <GlassTabs<WatermarkMode>
          aria-label="Watermark mode"
          size="md"
          className="max-w-full [&_button]:px-2.5 sm:[&_button]:px-4 [&_button]:text-xs sm:[&_button]:text-sm"
          highlightClassName="bg-rose-600 text-white"
          value={activeMode}
          onValueChange={(mode) => {
            setActiveMode(mode);
            setResult(null);
            setErrorMessage(null);
          }}
          options={[
            { value: 'add', label: 'Add Watermark', icon: <Stamp className="w-3.5 h-3.5" /> },
            { value: 'remove', label: 'Remove Watermark', icon: <Trash2 className="w-3.5 h-3.5" /> },
          ]}
        />
      </div>

      {/* Main Workspace Card */}
      <div className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl p-6 sm:p-8 space-y-6">
        {/* STEP 1: UPLOAD AREA OR FILE PREVIEW */}
        {!pdfBytes ? (
          <div
            id="watermark-upload-area"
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
            className={`cursor-pointer border border-dashed rounded-3xl p-8 sm:p-12 text-center transition-colors group ${
              isDragging
                ? 'border-rose-400 bg-rose-500/10'
                : 'border-black/[0.12] dark:border-white/[0.16] hover:border-rose-400/60 bg-[#FAFAFC] dark:bg-[#141416] hover:bg-zinc-100 dark:hover:bg-white/[0.03]'
            }`}
          >
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-rose-500/12 border border-rose-500/20 text-rose-500 dark:text-rose-400 flex items-center justify-center group-hover:scale-105 transition-transform">
              <Stamp className="w-8 h-8" />
            </div>

            <h3 className="text-base sm:text-lg font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] mb-1.5">
              Drop your PDF here
            </h3>

            <p className="text-xs sm:text-sm text-[#6E6E73] dark:text-[#98989D] max-w-md mx-auto leading-relaxed mb-6">
              or <span className="text-rose-400 font-semibold underline">Browse Files</span> to {activeMode === 'add' ? 'add customizable watermarks' : 'remove watermark layers'}
            </p>

            <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs transition-colors">
              <span>Select PDF Document</span>
            </div>

            <div className="mt-8 pt-6 border-t border-white/[0.08] flex items-center justify-center gap-4 text-[11px] text-[#98989D]">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                Private on Device
              </span>
              <span>•</span>
              <span>Sharp Text &amp; Graphics</span>
            </div>
          </div>
        ) : (
          /* COMPACT FILE PREVIEW */
          <div className="p-4 sm:p-5 rounded-2xl bg-[#FAFAFC] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-rose-500/12 text-rose-500 dark:text-rose-400 border border-rose-500/20 flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h4 className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate" title={fileName}>
                  {fileName}
                </h4>
                <div className="flex items-center gap-2 text-xs text-[#6E6E73] dark:text-[#98989D] mt-0.5 tabular-nums">
                  <span>{formatFileSize(fileSize)}</span>
                  <span>•</span>
                  <span>{totalPages} {totalPages === 1 ? 'Page' : 'Pages'}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto shrink-0 w-full sm:w-auto justify-end">
              <GlassButton
                type="button"
                material="tinted"
                size="sm"
                disabled={isProcessing}
                onClick={() => fileInputRef.current?.click()}
                className="bg-white/[0.08] hover:bg-white/[0.14] text-[#F5F5F7]"
              >
                Replace
              </GlassButton>
              <GlassButton
                type="button"
                material="tinted"
                size="sm"
                disabled={isProcessing}
                onClick={onOpenUploader || handleReset}
                icon={<Trash2 className="w-3.5 h-3.5" />}
                className="bg-rose-500/12 hover:bg-rose-500/20 text-rose-400"
                title="Switch document or select another file"
              >
                Change File
              </GlassButton>
            </div>
          </div>
        )}

        {/* STEP 2: ADD WATERMARK WORKSPACE (Controls + Dynamic Live Preview) */}
        {pdfBytes && activeMode === 'add' && !result && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
            {/* Left Column: Configuration Controls (7 cols) */}
            <div className="lg:col-span-7 space-y-5">
              {/* Type Switcher */}
              <div className="p-1.5 bg-black/[0.03] dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/[0.08] rounded-2xl">
                <GlassTabs<WatermarkType>
                  aria-label="Watermark type"
                  size="md"
                  className="w-full"
                  highlightClassName="bg-rose-600 text-white"
                  value={watermarkType}
                  onValueChange={setWatermarkType}
                  options={[
                    { value: 'text', label: 'Text Watermark', icon: <Type className="w-4 h-4" /> },
                    { value: 'image', label: 'Image Watermark', icon: <ImageIcon className="w-4 h-4" /> },
                  ]}
                />
              </div>

              {/* TEXT CONTROLS */}
              {watermarkType === 'text' && (
                <div className="space-y-4 p-4 rounded-2xl bg-[#FAFAFC] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] text-xs">
                  <div className="space-y-1.5">
                    <label className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] block">Watermark Text</label>
                    <GlassInput
                      size="md"
                      material="tinted"
                      aria-label="Watermark Text"
                      value={watermarkText}
                      onValueChange={setWatermarkText}
                      placeholder="e.g. CONFIDENTIAL"
                      className="w-full bg-white dark:bg-[#0D0D0F] text-[#1D1D1F] dark:text-[#F5F5F7]"
                    />

                    {/* Quick Presets */}
                    <div className="flex items-center gap-2 flex-wrap pt-1.5">
                      {PRESET_TEXTS.map((t) => (
                        <GlassButton
                          key={t}
                          type="button"
                          material="tinted"
                          size="sm"
                          onClick={() => setWatermarkText(t)}
                          className={`text-[11px] font-semibold ${
                            watermarkText === t
                              ? 'bg-rose-600 text-white'
                              : 'bg-white/[0.06] text-[#AEAEB2] hover:text-[#F5F5F7]'
                          }`}
                        >
                          {t}
                        </GlassButton>
                      ))}
                    </div>
                  </div>

                  {/* Font Size & Color */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                    <div>
                      <RangeSlider
                        size="sm"
                        color="#e11d48"
                        min={16}
                        max={100}
                        value={fontSize}
                        onChange={setFontSize}
                        label="Font Size (pt)"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] block">Color</label>
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1.5">
                          {PRESET_COLORS.map((c) => (
                            <button
                              key={c.hex}
                              type="button"
                              onClick={() => setColorHex(c.hex)}
                              className={`w-6 h-6 rounded-full border-2 transition-transform cursor-pointer ${
                                colorHex === c.hex ? 'scale-110 border-white' : 'border-transparent'
                              }`}
                              style={{ backgroundColor: c.hex }}
                              title={c.label}
                            />
                          ))}
                        </div>
                        <input
                          type="color"
                          value={colorHex}
                          onChange={(e) => setColorHex(e.target.value)}
                          className="w-7 h-7 rounded-lg bg-transparent border-0 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* IMAGE CONTROLS */}
              {watermarkType === 'image' && (
                <div className="space-y-4 p-4 rounded-2xl bg-[#141416] border border-white/[0.08] text-xs">
                  <div className="space-y-1.5">
                    <label className="font-semibold text-[#F5F5F7] block">Watermark Image</label>
                    {imageUrl ? (
                      <div className="p-3 bg-[#0D0D0F] rounded-xl border border-white/[0.08] flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={imageUrl}
                            alt="Watermark Preview"
                            className="w-10 h-10 object-contain rounded bg-[#141416] p-1 border border-white/[0.08]"
                          />
                          <span className="text-[#AEAEB2] font-medium">Image Loaded</span>
                        </div>
                        <GlassButton
                          type="button"
                          material="tinted"
                          size="sm"
                          onClick={() => imageInputRef.current?.click()}
                          className="bg-white/[0.08] hover:bg-white/[0.14] text-[#F5F5F7]"
                        >
                          Change
                        </GlassButton>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => imageInputRef.current?.click()}
                        className="w-full py-6 border border-dashed border-white/[0.16] hover:border-rose-400/60 rounded-2xl bg-[#0D0D0F] hover:bg-white/[0.03] text-center transition-colors cursor-pointer"
                      >
                        <ImageIcon className="w-6 h-6 mx-auto mb-1 text-rose-400" />
                        <span className="font-semibold text-[#F5F5F7] block">Select PNG / JPG / WebP</span>
                        <span className="text-[11px] text-[#98989D]">Transparent PNGs look best</span>
                      </button>
                    )}
                  </div>

                  {/* Image Scale Slider */}
                  <div className="pt-1">
                    <RangeSlider
                      size="sm"
                      color="#e11d48"
                      min={10}
                      max={80}
                      step={5}
                      value={Math.round(imageScale * 100)}
                      onChange={(val) => setImageScale(val / 100)}
                      label="Image Scale (%)"
                    />
                  </div>
                </div>
              )}

              {/* COMMON POSITION, ROTATION & OPACITY CONTROLS */}
              <div className="p-4 rounded-2xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] text-xs space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Opacity */}
                  <div>
                    <RangeSlider
                      size="sm"
                      color="#e11d48"
                      min={5}
                      max={100}
                      step={5}
                      value={Math.round(opacity * 100)}
                      onChange={(val) => setOpacity(val / 100)}
                      label="Opacity / Transparency (%)"
                    />
                  </div>

                  {/* Rotation */}
                  <div className="flex items-end gap-2">
                    <div className="flex-1 min-w-0">
                      <RangeSlider
                        size="sm"
                        color="#e11d48"
                        min={-90}
                        max={90}
                        step={5}
                        value={rotation}
                        onChange={setRotation}
                        label="Rotation Angle (°)"
                      />
                    </div>
                    <GlassButton
                      type="button"
                      material="tinted"
                      size="sm"
                      onClick={() => setRotation(rotation === -45 ? 0 : rotation === 0 ? 45 : -45)}
                      className="bg-white/[0.08] hover:bg-white/[0.14] text-[#AEAEB2] font-mono text-[10px]"
                    >
                      Reset
                    </GlassButton>
                  </div>
                </div>

                {/* 9-Point Position Grid */}
                <div className="space-y-1.5 pt-1">
                  <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] block">Placement Position</span>
                  <div className="grid grid-cols-3 gap-1.5 max-w-xs">
                    {(
                      [
                        { id: 'top-left', label: 'Top Left' },
                        { id: 'top-center', label: 'Top Center' },
                        { id: 'top-right', label: 'Top Right' },
                        { id: 'middle-left', label: 'Mid Left' },
                        { id: 'center', label: 'Center' },
                        { id: 'middle-right', label: 'Mid Right' },
                        { id: 'bottom-left', label: 'Btm Left' },
                        { id: 'bottom-center', label: 'Btm Center' },
                        { id: 'bottom-right', label: 'Btm Right' },
                      ] as const
                    ).map((pos) => (
                      <button
                        key={pos.id}
                        type="button"
                        onClick={() => setPosition(pos.id)}
                        className={`py-1.5 px-2 rounded-lg text-[10px] font-semibold border transition-colors cursor-pointer ${
                          position === pos.id
                            ? 'bg-rose-600 text-white border-rose-500/60'
                            : 'bg-black/[0.03] dark:bg-white/[0.05] text-[#6E6E73] dark:text-[#98989D] border-black/[0.08] dark:border-white/[0.08] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7]'
                        }`}
                      >
                        {pos.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Page Selection */}
                <div className="pt-2 border-t border-black/[0.08] dark:border-white/[0.08] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">Target Pages</span>
                    <Checkbox
                      size="sm"
                      color="#e11d48"
                      checked={Boolean(applyToAllPages)}
                      onChange={setApplyToAllPages}
                      label={`All Pages (${totalPages})`}
                    />
                  </div>

                  {!applyToAllPages && (
                    <div className="space-y-1 animate-in fade-in">
                      <GlassInput
                        size="sm"
                        material="tinted"
                        aria-label="Target page numbers"
                        value={customPagesStr}
                        onValueChange={setCustomPagesStr}
                        placeholder="e.g. 1-3, 5"
                        className="w-full bg-[#0D0D0F] text-[#F5F5F7]"
                      />
                      <p className="text-[10px] text-[#98989D]">
                        Specify page numbers or ranges separated by commas
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Action Button */}
              <div className="flex justify-center pt-1">
                <GlassActionButton
                  material="tinted"
                  size="lg"
                  disabled={isProcessing}
                  pendingLabel="Applying Watermark"
                  successLabel="Added"
                  errorLabel="Try Again"
                  resetKey={fileName}
                  onAction={handleApplyWatermark}
                  className="bg-rose-600 hover:bg-rose-500 text-white font-semibold"
                >
                  Add Watermark
                </GlassActionButton>
              </div>
            </div>

            {/* Right Column: Live Dynamic Preview (5 cols) */}
            <div className="lg:col-span-5 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#F5F5F7] flex items-center gap-1.5">
                  <Eye className="w-4 h-4 text-rose-400" />
                  <span>Interactive Preview</span>
                </span>

                {/* Page Stepper */}
                {totalPages > 1 && (
                  <GlassButtonGroup
                    aria-label="Preview page navigation"
                    size="sm"
                    material="tinted"
                    className="bg-black/[0.05] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-[#F5F5F7]"
                  >
                    <GlassButtonGroupItem
                      type="button"
                      aria-label="Previous page"
                      disabled={currentPage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </GlassButtonGroupItem>
                    <GlassButtonGroupText className="font-mono tabular-nums text-[11px] text-[#AEAEB2]">
                      {currentPage} / {totalPages}
                    </GlassButtonGroupText>
                    <GlassButtonGroupItem
                      type="button"
                      aria-label="Next page"
                      disabled={currentPage >= totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </GlassButtonGroupItem>
                  </GlassButtonGroup>
                )}
              </div>

              {/* Preview Canvas with Dynamic SVG Overlay */}
              <div className="relative rounded-2xl overflow-hidden border border-white/[0.08] bg-[#0D0D0F] flex items-center justify-center p-2 min-h-[380px]">
                <div className="relative inline-block max-w-full">
                  <canvas
                    ref={previewCanvasRef}
                    className="max-w-full h-auto rounded-lg shadow-sm block"
                  />

                  {/* Dynamic Watermark Layer Overlay */}
                  <div
                    className="absolute inset-0 pointer-events-none flex"
                    style={{
                      justifyContent: position.includes('left')
                        ? 'flex-start'
                        : position.includes('right')
                        ? 'flex-end'
                        : 'center',
                      alignItems: position.includes('top')
                        ? 'flex-start'
                        : position.includes('bottom')
                        ? 'flex-end'
                        : 'center',
                      padding: '24px',
                    }}
                  >
                    <div
                      style={{
                        transform: `rotate(${rotation}deg)`,
                        opacity: opacity,
                        transition: 'all 0.1s ease-out',
                      }}
                    >
                      {watermarkType === 'text' ? (
                        <span
                          className="font-bold font-sans uppercase select-none whitespace-nowrap"
                          style={{
                            fontSize: `${fontSize * 0.75}px`,
                            color: colorHex,
                            letterSpacing: '0.1em',
                          }}
                        >
                          {watermarkText || 'WATERMARK'}
                        </span>
                      ) : imageUrl ? (
                        <img
                          src={imageUrl}
                          alt="Watermark"
                          className="max-w-[200px] h-auto object-contain select-none"
                          style={{
                            transform: `scale(${imageScale * 2})`,
                          }}
                        />
                      ) : (
                        <span className="text-[#98989D] text-xs italic font-semibold">
                          [No image selected]
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: REMOVE WATERMARK WORKSPACE */}
        {pdfBytes && activeMode === 'remove' && !result && (
          <div className="space-y-6 pt-2 max-w-xl mx-auto">
            <div className="p-5 rounded-2xl bg-[#141416] border border-white/[0.08] space-y-3 text-xs">
              <div className="flex items-center gap-2 font-semibold text-[#F5F5F7]">
                <Trash2 className="w-4 h-4 text-rose-400" />
                <span>Watermark Detection & Removal</span>
              </div>
              <p className="text-[#98989D] leading-relaxed">
                Scans the PDF structure to identify and remove standalone watermark layers, annotations, and optional content objects while preserving all original text and images.
              </p>
            </div>

            <div className="flex justify-center">
              <GlassActionButton
                material="tinted"
                size="lg"
                disabled={isProcessing}
                pendingLabel="Scanning"
                successLabel="Removed"
                errorLabel="Try Again"
                resetKey={fileName}
                onAction={handleRemoveWatermark}
                className="bg-rose-600 hover:bg-rose-500 text-white font-semibold"
              >
                Remove Watermark
              </GlassActionButton>
            </div>
          </div>
        )}

        {/* STEP 3: RESULT DASHBOARD */}
        {result && (
          <div
            id="watermark-result-card"
            data-result-area="true"
            className="space-y-6 animate-in fade-in"
          >
            <div className="p-6 rounded-2xl bg-[#141416] border border-white/[0.10] space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/12 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-[#F5F5F7] flex items-center gap-2">
                    <span>
                      {result.mode === 'add'
                        ? 'Watermark Added'
                        : result.removableFound
                        ? 'Watermark Removed'
                        : 'Notice: Embedded Watermark'}
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/[0.06] text-[#AEAEB2] border border-white/[0.08]">
                      {result.mode === 'add' ? 'Watermarked' : 'Processed'}
                    </span>
                  </h3>
                  <p className="text-xs text-[#98989D] mt-0.5 font-mono truncate max-w-md">
                    {result.fileName}
                  </p>
                </div>
              </div>

              {/* Status Notice for removal */}
              {result.message && (
                <div
                  className={`p-3.5 rounded-xl border text-xs ${
                    result.removableFound === false
                      ? 'bg-amber-500/10 border-amber-500/20 text-amber-200'
                      : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-200'
                  }`}
                >
                  <p>{result.message}</p>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
                <GlassButton
                  type="button"
                  material="tinted"
                  size="lg"
                  onClick={handleDownload}
                  icon={<Download className="w-4 h-4" />}
                  className="w-full sm:flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs"
                >
                  Download PDF
                </GlassButton>

                <GlassButton
                  type="button"
                  material="tinted"
                  size="lg"
                  onClick={handleReset}
                  className="w-full sm:w-auto bg-white/[0.08] hover:bg-white/[0.14] text-[#F5F5F7] font-semibold text-xs"
                >
                  Start Over
                </GlassButton>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
