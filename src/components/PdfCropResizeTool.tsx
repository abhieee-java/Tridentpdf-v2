import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Crop,
  Maximize2,
  Minimize2,
  FileText,
  CheckCircle2,
  RefreshCw,
  Download,
  X,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  ArrowRight,
  RotateCcw,
  Sliders,
  Ratio,
  Layers,
  Sparkles,
  Move,
  Trash2
} from 'lucide-react';
import confetti from 'canvas-confetti';
import * as pdfjsLib from 'pdfjs-dist';
import {
  AppTool,
  CropBoxRelative,
  CropResizeOptions,
  CropResizeResult,
  PageOrientation,
  PageSizePreset,
  ResizeBehavior,
  SizeUnit
} from '../types';
import { formatFileSize, inspectPdfQuickly, triggerFileDownload, safeCloneBytes } from '../utils/pdfHelper';
import {
  processCropResizePdf,
  STANDARD_PAGE_SIZES,
  getTargetDimensions,
  convertPtToUnit,
  convertUnitToPt
} from '../utils/cropResizeEngine';
import { setActiveDocument, getActiveDocument } from '../utils/activeDocumentStore';
import { revealElement, scrollToUploadArea } from '../utils/scrollHelper';

if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
}

interface PdfCropResizeToolProps {
  initialPdfBytes?: Uint8Array;
  initialDocName?: string;
  onSwitchTool: (tool: AppTool) => void;
  onOpenUploader?: () => void;
  onLoadGlobalDocument?: (bytes: Uint8Array, name: string) => void;
}

type ActiveTab = 'crop' | 'resize';

export const PdfCropResizeTool: React.FC<PdfCropResizeToolProps> = ({
  initialPdfBytes,
  initialDocName,
  onSwitchTool,
  onOpenUploader,
  onLoadGlobalDocument,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cropContainerRef = useRef<HTMLDivElement | null>(null);

  // Active Tab
  const [activeTab, setActiveTab] = useState<ActiveTab>('crop');

  // Document State
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [fileSize, setFileSize] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageDimensions, setPageDimensions] = useState<{ width: number; height: number }>({
    width: 595.28,
    height: 841.89,
  });
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
  const [isLoadingDoc, setIsLoadingDoc] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Crop Settings (Relative 0..1)
  const [enableCrop, setEnableCrop] = useState<boolean>(true);
  const [cropBox, setCropBox] = useState<CropBoxRelative>({
    x: 0.05,
    y: 0.05,
    width: 0.9,
    height: 0.9,
  });

  // Resize Settings
  const [enableResize, setEnableResize] = useState<boolean>(false);
  const [pageSize, setPageSize] = useState<PageSizePreset>('a4');
  const [customWidth, setCustomWidth] = useState<number>(210);
  const [customHeight, setCustomHeight] = useState<number>(297);
  const [customUnit, setCustomUnit] = useState<SizeUnit>('mm');
  const [orientation, setOrientation] = useState<PageOrientation>('portrait');
  const [resizeBehavior, setResizeBehavior] = useState<ResizeBehavior>('fit');

  // Page Selection
  const [applyToAllPages, setApplyToAllPages] = useState<boolean>(true);
  const [customPagesStr, setCustomPagesStr] = useState<string>('');

  // Processing & Result State
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [result, setResult] = useState<CropResizeResult | null>(null);
  const renderTaskRef = useRef<any>(null);

  // Revoke crop/resize result blob URL when result changes or unmounts
  useEffect(() => {
    return () => {
      if (result?.blobUrl) {
        try {
          URL.revokeObjectURL(result.blobUrl);
        } catch {}
      }
    };
  }, [result]);

  // Reveal result card when crop/resize completes
  useEffect(() => {
    if (result) {
      revealElement('#crop-resize-result-card', { offset: 80, onlyIfNotVisible: false, focus: true });
    }
  }, [result]);

  // Dragging crop state
  const [isDraggingCrop, setIsDraggingCrop] = useState<boolean>(false);
  const [dragAction, setDragAction] = useState<string | null>(null); // 'move' | 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw'
  const dragStartRef = useRef<{ clientX: number; clientY: number; box: CropBoxRelative }>({
    clientX: 0,
    clientY: 0,
    box: { x: 0, y: 0, width: 0, height: 0 },
  });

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

      // Reset crop to standard 5% padding
      setCropBox({
        x: 0.05,
        y: 0.05,
        width: 0.9,
        height: 0.9,
      });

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
      console.error('Failed to load PDF in Crop & Resize tool:', err);
      setErrorMessage(
        err?.message ||
          'Failed to read PDF document. The file may be password-protected or corrupted.'
      );
    } finally {
      setIsLoadingDoc(false);
    }
  };

  const handleFileChange = async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setErrorMessage('Please upload a valid PDF document (.pdf).');
      return;
    }
    const buffer = await file.arrayBuffer();
    await loadDocument(new Uint8Array(buffer), file.name, true);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await handleFileChange(e.dataTransfer.files[0]);
    }
  };

  const handleReset = () => {
    setPdfBytes(null);
    setFileName('');
    setFileSize(0);
    setTotalPages(0);
    setCurrentPage(1);
    setResult(null);
    setErrorMessage(null);
    setCropBox({ x: 0.05, y: 0.05, width: 0.9, height: 0.9 });
    setEnableCrop(true);
    setEnableResize(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
    scrollToUploadArea();
  };

  // Render Page Preview with PDF.js
  useEffect(() => {
    if (!pdfBytes || !previewCanvasRef.current) return;

    let isCancelled = false;

    const renderPreviewPage = async () => {
      let pdf: any = null;
      try {
        const workerBytes = safeCloneBytes(pdfBytes);
        const loadingTask = pdfjsLib.getDocument({ data: workerBytes });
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

        const unscaledViewport = page.getViewport({ scale: 1.0 });
        setPageDimensions({
          width: unscaledViewport.width,
          height: unscaledViewport.height,
        });

        // Set orientation based on page
        if (unscaledViewport.width > unscaledViewport.height) {
          setOrientation('landscape');
        }

        const canvas = previewCanvasRef.current;
        if (!canvas) {
          try { pdf.destroy(); } catch {}
          return;
        }

        const container = cropContainerRef.current;
        const maxDisplayWidth = container ? Math.min(container.clientWidth - 16, 460) : 400;
        const scale = maxDisplayWidth / unscaledViewport.width;
        const viewport = page.getViewport({ scale: Math.max(0.6, Math.min(1.5, scale)) });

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
          console.warn('Preview render error in CropResizeTool:', err);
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

  // Handle Drag & Resize on the Visual Crop Box
  const handlePointerDown = (action: string, e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingCrop(true);
    setDragAction(action);
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      box: { ...cropBox },
    };
  };

  const handlePointerMove = useCallback(
    (e: PointerEvent) => {
      if (!isDraggingCrop || !dragAction || !cropContainerRef.current) return;

      const containerRect = cropContainerRef.current.getBoundingClientRect();
      const deltaX = (e.clientX - dragStartRef.current.clientX) / containerRect.width;
      const deltaY = (e.clientY - dragStartRef.current.clientY) / containerRect.height;
      const initial = dragStartRef.current.box;

      const minSize = 0.05; // 5% minimum box dimension

      let newX = initial.x;
      let newY = initial.y;
      let newW = initial.width;
      let newH = initial.height;

      if (dragAction === 'move') {
        newX = Math.max(0, Math.min(1 - initial.width, initial.x + deltaX));
        newY = Math.max(0, Math.min(1 - initial.height, initial.y + deltaY));
      } else {
        // Handle directional resizing
        if (dragAction.includes('w')) {
          const maxLeft = initial.x + initial.width - minSize;
          newX = Math.max(0, Math.min(maxLeft, initial.x + deltaX));
          newW = initial.width - (newX - initial.x);
        }
        if (dragAction.includes('e')) {
          newW = Math.max(minSize, Math.min(1 - initial.x, initial.width + deltaX));
        }
        if (dragAction.includes('n')) {
          const maxTop = initial.y + initial.height - minSize;
          newY = Math.max(0, Math.min(maxTop, initial.y + deltaY));
          newH = initial.height - (newY - initial.y);
        }
        if (dragAction.includes('s')) {
          newH = Math.max(minSize, Math.min(1 - initial.y, initial.height + deltaY));
        }
      }

      setCropBox({
        x: Math.round(newX * 1000) / 1000,
        y: Math.round(newY * 1000) / 1000,
        width: Math.round(newW * 1000) / 1000,
        height: Math.round(newH * 1000) / 1000,
      });
    },
    [isDraggingCrop, dragAction, cropBox]
  );

  const handlePointerUp = useCallback(() => {
    setIsDraggingCrop(false);
    setDragAction(null);
  }, []);

  useEffect(() => {
    if (isDraggingCrop) {
      window.addEventListener('pointermove', handlePointerMove);
      window.addEventListener('pointerup', handlePointerUp);
    }
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [isDraggingCrop, handlePointerMove, handlePointerUp]);

  // Numeric Margin Helpers
  const topPercent = Math.round(cropBox.y * 100);
  const bottomPercent = Math.round((1 - (cropBox.y + cropBox.height)) * 100);
  const leftPercent = Math.round(cropBox.x * 100);
  const rightPercent = Math.round((1 - (cropBox.x + cropBox.width)) * 100);

  const updateNumericMargin = (margin: 'top' | 'bottom' | 'left' | 'right', val: number) => {
    const clampedVal = Math.max(0, Math.min(45, val)) / 100;
    let newX = cropBox.x;
    let newY = cropBox.y;
    let newW = cropBox.width;
    let newH = cropBox.height;

    if (margin === 'top') {
      newY = clampedVal;
      newH = Math.max(0.1, 1 - newY - (1 - (cropBox.y + cropBox.height)));
    } else if (margin === 'bottom') {
      newH = Math.max(0.1, 1 - cropBox.y - clampedVal);
    } else if (margin === 'left') {
      newX = clampedVal;
      newW = Math.max(0.1, 1 - newX - (1 - (cropBox.x + cropBox.width)));
    } else if (margin === 'right') {
      newW = Math.max(0.1, 1 - cropBox.x - clampedVal);
    }

    setCropBox({
      x: Math.round(newX * 1000) / 1000,
      y: Math.round(newY * 1000) / 1000,
      width: Math.round(newW * 1000) / 1000,
      height: Math.round(newH * 1000) / 1000,
    });
  };

  const parseSelectedPages = (): number[] | undefined => {
    if (applyToAllPages || !customPagesStr.trim()) return undefined;

    const pages: Set<number> = new Set();
    const parts = customPagesStr.split(',');

    for (const part of parts) {
      const trimmed = part.trim();
      if (trimmed.includes('-') || trimmed.includes('–')) {
        const [startStr, endStr] = trimmed.split(/[-–]/);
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

  const handleApplyChanges = async () => {
    if (!pdfBytes) return;

    if (!enableCrop && !enableResize) {
      setErrorMessage('Please enable either Crop or Resize before applying changes.');
      return;
    }

    // Validate page range if custom range specified
    if (!applyToAllPages && customPagesStr.trim()) {
      const selected = parseSelectedPages();
      if (!selected || selected.length === 0) {
        setErrorMessage('The entered page range is invalid or out of bounds.');
        return;
      }
    }

    setIsProcessing(true);
    setErrorMessage(null);

    const options: CropResizeOptions = {
      enableCrop,
      cropBox,
      enableResize,
      pageSize,
      customWidth,
      customHeight,
      customUnit,
      orientation,
      resizeBehavior,
      applyToAllPages,
      selectedPages: parseSelectedPages(),
    };

    try {
      const res = await processCropResizePdf(pdfBytes, fileName, options);
      setResult(res);
      revealElement('#crop-resize-result-card', { offset: 80, onlyIfNotVisible: true, focus: true });

      try {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.7 },
          colors: ['#06b6d4', '#3b82f6', '#10b981'],
        });
      } catch {}
    } catch (err: any) {
      console.error('Crop & Resize processing error:', err);
      setErrorMessage(err?.message || 'Failed to process crop and resize operations.');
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 bg-[#111118] rounded-2xl border border-zinc-800 shadow-xl">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-cyan-950/80 border border-cyan-800/80 text-cyan-400 flex items-center justify-center shrink-0 shadow-xs">
            <Crop className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                PDF Crop & Resize
              </h2>
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-400 border border-cyan-800">
                Vector Precision
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              Crop page boundaries visually or resize documents to standard & custom formats.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onSwitchTool('home')}
          className="self-end sm:self-auto px-3 py-1.5 text-xs font-semibold text-zinc-400 hover:text-white bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-xl transition-colors cursor-pointer"
        >
          ← Back to Tools
        </button>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="p-4 bg-rose-950/60 border border-rose-800 text-rose-200 text-xs rounded-2xl flex items-start gap-3 animate-in fade-in">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div className="flex-1 space-y-1">
            <span className="font-bold block">Notice</span>
            <p>{errorMessage}</p>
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

      {/* Main Workspace Card */}
      <div className="bg-[#111118] border border-zinc-800 rounded-2xl p-4 xs:p-6 sm:p-8 shadow-xl space-y-6">
        {/* STEP 1: UPLOAD AREA OR FILE PREVIEW */}
        {!pdfBytes ? (
          <div
            data-upload-area="true"
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingFile(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              setIsDraggingFile(false);
            }}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer border-2 border-dashed rounded-3xl p-8 sm:p-12 text-center transition-all group ${
              isDraggingFile
                ? 'border-cyan-400 bg-cyan-950/30 scale-[1.01]'
                : 'border-zinc-700/80 hover:border-cyan-500/80 bg-[#0d0d14] hover:bg-[#10101c]'
            }`}
          >
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-cyan-950/80 border border-cyan-800/80 text-cyan-400 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
              <Crop className="w-8 h-8" />
            </div>

            <h3 className="text-base sm:text-lg font-bold text-white mb-1.5">
              Drop your PDF here
            </h3>

            <p className="text-xs sm:text-sm text-zinc-400 max-w-md mx-auto leading-relaxed mb-6">
              or <span className="text-cyan-400 font-bold underline">Browse Files</span> to crop boundaries and resize pages
            </p>

            <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs shadow-md shadow-cyan-600/30 transition-all">
              <span>Select PDF Document</span>
            </div>

            <div className="mt-8 pt-6 border-t border-zinc-800/80 flex items-center justify-center gap-4 text-[11px] text-zinc-500">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                100% Client-Side Privacy
              </span>
              <span>•</span>
              <span>Vector Text & Image Preservation</span>
            </div>
          </div>
        ) : (
          /* COMPACT FILE PREVIEW */
          <div className="p-4 sm:p-5 rounded-2xl bg-[#0e0e16] border border-zinc-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-cyan-950 text-cyan-400 border border-cyan-800 flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-white truncate" title={fileName}>
                  {fileName}
                </h4>
                <div className="flex items-center gap-2 text-xs text-zinc-400 mt-0.5">
                  <span>{formatFileSize(fileSize)}</span>
                  <span>•</span>
                  <span>{totalPages} {totalPages === 1 ? 'Page' : 'Pages'}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto shrink-0 w-full sm:w-auto justify-end">
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-300 transition-colors cursor-pointer disabled:opacity-50"
              >
                Replace
              </button>
              <button
                type="button"
                disabled={isProcessing}
                onClick={onOpenUploader || handleReset}
                className="px-3 py-1.5 rounded-xl bg-rose-950/60 hover:bg-rose-900/80 border border-rose-800/80 text-rose-300 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 active:scale-95"
                title="Switch document or select another file"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                <span>Change File</span>
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: CROP & RESIZE CONTROLS + LIVE PREVIEW */}
        {pdfBytes && !result && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
            {/* LEFT COLUMN: Controls (7 cols) */}
            <div className="lg:col-span-7 space-y-5">
              {/* Tab Switcher: Crop vs Resize */}
              <div className="p-1.5 bg-[#0a0a10] border border-zinc-800 rounded-2xl flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('crop');
                    setEnableCrop(true);
                  }}
                  className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                    activeTab === 'crop'
                      ? 'bg-cyan-600 text-white shadow-md shadow-cyan-600/30'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Crop className="w-4 h-4" />
                  <span>Crop Margins</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('resize');
                    setEnableResize(true);
                  }}
                  className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                    activeTab === 'resize'
                      ? 'bg-cyan-600 text-white shadow-md shadow-cyan-600/30'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Maximize2 className="w-4 h-4" />
                  <span>Resize Page</span>
                </button>
              </div>

              {/* TAB 1: CROP CONTROLS */}
              {activeTab === 'crop' && (
                <div className="space-y-4 p-4 rounded-2xl bg-[#0a0a10] border border-zinc-800 text-xs animate-in fade-in">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white flex items-center gap-1.5">
                      <Crop className="w-4 h-4 text-cyan-400" />
                      <span>Crop Boundaries</span>
                    </span>

                    <button
                      type="button"
                      onClick={() =>
                        setCropBox({
                          x: 0.05,
                          y: 0.05,
                          width: 0.9,
                          height: 0.9,
                        })
                      }
                      className="text-[11px] font-semibold text-zinc-400 hover:text-cyan-300 flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset Box</span>
                    </button>
                  </div>

                  <p className="text-[11px] text-zinc-400">
                    Drag the blue handles on the preview or fine-tune margins numerically below:
                  </p>

                  {/* 4 Numeric Margin Inputs */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                    <div className="bg-zinc-900 p-2.5 rounded-xl border border-zinc-800 space-y-1">
                      <span className="text-[10px] text-zinc-400 font-bold block">Top</span>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min="0"
                          max="45"
                          value={topPercent}
                          onChange={(e) => updateNumericMargin('top', parseInt(e.target.value, 10) || 0)}
                          className="w-full bg-zinc-950 text-white font-mono text-xs px-2 py-1 rounded border border-zinc-700 text-center"
                        />
                        <span className="text-zinc-500 text-[10px]">%</span>
                      </div>
                    </div>

                    <div className="bg-zinc-900 p-2.5 rounded-xl border border-zinc-800 space-y-1">
                      <span className="text-[10px] text-zinc-400 font-bold block">Bottom</span>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min="0"
                          max="45"
                          value={bottomPercent}
                          onChange={(e) => updateNumericMargin('bottom', parseInt(e.target.value, 10) || 0)}
                          className="w-full bg-zinc-950 text-white font-mono text-xs px-2 py-1 rounded border border-zinc-700 text-center"
                        />
                        <span className="text-zinc-500 text-[10px]">%</span>
                      </div>
                    </div>

                    <div className="bg-zinc-900 p-2.5 rounded-xl border border-zinc-800 space-y-1">
                      <span className="text-[10px] text-zinc-400 font-bold block">Left</span>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min="0"
                          max="45"
                          value={leftPercent}
                          onChange={(e) => updateNumericMargin('left', parseInt(e.target.value, 10) || 0)}
                          className="w-full bg-zinc-950 text-white font-mono text-xs px-2 py-1 rounded border border-zinc-700 text-center"
                        />
                        <span className="text-zinc-500 text-[10px]">%</span>
                      </div>
                    </div>

                    <div className="bg-zinc-900 p-2.5 rounded-xl border border-zinc-800 space-y-1">
                      <span className="text-[10px] text-zinc-400 font-bold block">Right</span>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min="0"
                          max="45"
                          value={rightPercent}
                          onChange={(e) => updateNumericMargin('right', parseInt(e.target.value, 10) || 0)}
                          className="w-full bg-zinc-950 text-white font-mono text-xs px-2 py-1 rounded border border-zinc-700 text-center"
                        />
                        <span className="text-zinc-500 text-[10px]">%</span>
                      </div>
                    </div>
                  </div>

                  {/* Also Resize Toggle Option inside Crop tab for combined workflow */}
                  <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-between">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={enableResize}
                        onChange={(e) => setEnableResize(e.target.checked)}
                        className="w-4 h-4 accent-cyan-500 rounded cursor-pointer"
                      />
                      <span className="text-zinc-300 font-semibold">Also resize cropped page to standard size</span>
                    </label>
                  </div>
                </div>
              )}

              {/* TAB 2: RESIZE CONTROLS */}
              {activeTab === 'resize' && (
                <div className="space-y-4 p-4 rounded-2xl bg-[#0a0a10] border border-zinc-800 text-xs animate-in fade-in">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white flex items-center gap-1.5">
                      <Maximize2 className="w-4 h-4 text-cyan-400" />
                      <span>Target Page Dimensions</span>
                    </span>
                  </div>

                  {/* Preset Selector */}
                  <div className="space-y-1.5">
                    <label className="font-bold text-white block">Page Size</label>
                    <select
                      value={pageSize}
                      onChange={(e) => {
                        setPageSize(e.target.value as PageSizePreset);
                        setEnableResize(true);
                      }}
                      className="w-full bg-zinc-900 text-white border border-zinc-700 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-cyan-500 cursor-pointer"
                    >
                      <option value="original">Original Size</option>
                      <option value="a4">A4 (210 × 297 mm)</option>
                      <option value="a3">A3 (297 × 420 mm)</option>
                      <option value="a5">A5 (148 × 210 mm)</option>
                      <option value="letter">US Letter (8.5 × 11 in)</option>
                      <option value="legal">US Legal (8.5 × 14 in)</option>
                      <option value="custom">Custom Dimensions...</option>
                    </select>
                  </div>

                  {/* Custom Dimensions Form */}
                  {pageSize === 'custom' && (
                    <div className="p-3 bg-zinc-900/80 rounded-xl border border-zinc-800 space-y-3 animate-in fade-in">
                      <div className="grid grid-cols-3 gap-3">
                        <div className="space-y-1">
                          <span className="text-zinc-400 font-bold block text-[10px]">Width</span>
                          <input
                            type="number"
                            min="10"
                            max="2000"
                            value={customWidth}
                            onChange={(e) => setCustomWidth(parseFloat(e.target.value) || 0)}
                            className="w-full bg-zinc-950 text-white font-mono text-xs px-2.5 py-1.5 rounded-lg border border-zinc-700"
                          />
                        </div>

                        <div className="space-y-1">
                          <span className="text-zinc-400 font-bold block text-[10px]">Height</span>
                          <input
                            type="number"
                            min="10"
                            max="2000"
                            value={customHeight}
                            onChange={(e) => setCustomHeight(parseFloat(e.target.value) || 0)}
                            className="w-full bg-zinc-950 text-white font-mono text-xs px-2.5 py-1.5 rounded-lg border border-zinc-700"
                          />
                        </div>

                        <div className="space-y-1">
                          <span className="text-zinc-400 font-bold block text-[10px]">Unit</span>
                          <select
                            value={customUnit}
                            onChange={(e) => setCustomUnit(e.target.value as SizeUnit)}
                            className="w-full bg-zinc-950 text-white text-xs px-2.5 py-1.5 rounded-lg border border-zinc-700 cursor-pointer"
                          >
                            <option value="mm">mm</option>
                            <option value="cm">cm</option>
                            <option value="inch">inch</option>
                            <option value="pt">pt</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Orientation */}
                  <div className="space-y-1.5">
                    <label className="font-bold text-white block">Orientation</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setOrientation('portrait')}
                        className={`py-2 px-3 rounded-xl border font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-all ${
                          orientation === 'portrait'
                            ? 'bg-cyan-950 text-cyan-300 border-cyan-700 shadow-xs'
                            : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-zinc-200'
                        }`}
                      >
                        <div className="w-3 h-4 border-2 border-current rounded-xs" />
                        <span>Portrait</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setOrientation('landscape')}
                        className={`py-2 px-3 rounded-xl border font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-all ${
                          orientation === 'landscape'
                            ? 'bg-cyan-950 text-cyan-300 border-cyan-700 shadow-xs'
                            : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-zinc-200'
                        }`}
                      >
                        <div className="w-4 h-3 border-2 border-current rounded-xs" />
                        <span>Landscape</span>
                      </button>
                    </div>
                  </div>

                  {/* Resize Behavior / Content Placement */}
                  <div className="space-y-1.5">
                    <label className="font-bold text-white block">Content Scaling</label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: 'fit', label: 'Scale to Fit', desc: 'Preserves aspect ratio' },
                        { id: 'keep', label: 'Keep Size', desc: '1:1 original size' },
                        { id: 'center', label: 'Center Content', desc: 'Centered on page' },
                      ].map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => setResizeBehavior(b.id as ResizeBehavior)}
                          className={`p-2 rounded-xl border text-center transition-all cursor-pointer ${
                            resizeBehavior === b.id
                              ? 'bg-cyan-950 text-cyan-300 border-cyan-700 shadow-xs'
                              : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-zinc-200'
                          }`}
                        >
                          <span className="font-bold block text-xs">{b.label}</span>
                          <span className="text-[10px] text-zinc-500 block leading-tight mt-0.5">{b.desc}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* COMMON PAGE RANGE CONTROLS */}
              <div className="p-4 rounded-2xl bg-[#0a0a10] border border-zinc-800 text-xs space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white">Target Pages</span>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={applyToAllPages}
                      onChange={(e) => setApplyToAllPages(e.target.checked)}
                      className="w-4 h-4 accent-cyan-500 rounded cursor-pointer"
                    />
                    <span className="text-zinc-300">All Pages ({totalPages})</span>
                  </label>
                </div>

                {!applyToAllPages && (
                  <div className="space-y-1 animate-in fade-in">
                    <input
                      type="text"
                      value={customPagesStr}
                      onChange={(e) => setCustomPagesStr(e.target.value)}
                      placeholder="e.g. 1-5, 7, 9"
                      className="w-full bg-zinc-900 text-white placeholder-zinc-500 border border-zinc-700 rounded-xl px-3 py-1.5 text-xs font-semibold focus:outline-none focus:border-cyan-500"
                    />
                    <p className="text-[10px] text-zinc-500">
                      Specify page numbers or ranges separated by commas (e.g. 1-3, 5)
                    </p>
                  </div>
                )}
              </div>

              {/* Primary Action Button */}
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleApplyChanges}
                className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-extrabold text-sm shadow-xl shadow-cyan-600/25 active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isProcessing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Processing PDF Changes...</span>
                  </>
                ) : (
                  <>
                    <span>Apply Changes</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>

            {/* RIGHT COLUMN: Interactive Visual Crop Canvas & Preview (5 cols) */}
            <div className="lg:col-span-5 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-white flex items-center gap-1.5">
                  <Crop className="w-4 h-4 text-cyan-400" />
                  <span>Page Preview</span>
                </span>

                {/* Page Stepper */}
                {totalPages > 1 && (
                  <div className="flex items-center gap-1.5 bg-zinc-900 px-2 py-1 rounded-xl border border-zinc-800">
                    <button
                      type="button"
                      disabled={currentPage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      className="p-1 text-zinc-400 hover:text-white disabled:opacity-30 cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-[11px] font-mono text-zinc-300">
                      {currentPage} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={currentPage >= totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      className="p-1 text-zinc-400 hover:text-white disabled:opacity-30 cursor-pointer"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* Crop & Preview Container */}
              <div className="relative rounded-2xl overflow-hidden border border-zinc-800 bg-[#08080c] shadow-2xl flex items-center justify-center p-3 min-h-[380px]">
                <div ref={cropContainerRef} className="relative inline-block select-none touch-none">
                  {/* Base PDF Canvas */}
                  <canvas
                    ref={previewCanvasRef}
                    className="max-w-full h-auto rounded-lg shadow-md block"
                  />

                  {/* Visual Crop Overlay (When Crop tab is active) */}
                  {activeTab === 'crop' && (
                    <>
                      {/* Darkened Mask Over Outside Areas */}
                      <div
                        className="absolute bg-black/55 pointer-events-none"
                        style={{ top: 0, left: 0, right: 0, height: `${cropBox.y * 100}%` }}
                      />
                      <div
                        className="absolute bg-black/55 pointer-events-none"
                        style={{
                          bottom: 0,
                          left: 0,
                          right: 0,
                          height: `${(1 - (cropBox.y + cropBox.height)) * 100}%`,
                        }}
                      />
                      <div
                        className="absolute bg-black/55 pointer-events-none"
                        style={{
                          top: `${cropBox.y * 100}%`,
                          left: 0,
                          width: `${cropBox.x * 100}%`,
                          height: `${cropBox.height * 100}%`,
                        }}
                      />
                      <div
                        className="absolute bg-black/55 pointer-events-none"
                        style={{
                          top: `${cropBox.y * 100}%`,
                          right: 0,
                          width: `${(1 - (cropBox.x + cropBox.width)) * 100}%`,
                          height: `${cropBox.height * 100}%`,
                        }}
                      />

                      {/* Interactive Crop Boundary Box */}
                      <div
                        onPointerDown={(e) => handlePointerDown('move', e)}
                        className={`absolute border-2 border-cyan-400 cursor-move transition-shadow ${
                          isDraggingCrop && dragAction === 'move'
                            ? 'shadow-[0_0_20px_rgba(6,182,212,0.6)] border-cyan-300'
                            : 'hover:shadow-[0_0_15px_rgba(6,182,212,0.4)]'
                        }`}
                        style={{
                          top: `${cropBox.y * 100}%`,
                          left: `${cropBox.x * 100}%`,
                          width: `${cropBox.width * 100}%`,
                          height: `${cropBox.height * 100}%`,
                        }}
                      >
                        {/* Grid lines inside box (Rule of Thirds) */}
                        <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none opacity-40">
                          <div className="border-r border-b border-cyan-300/40" />
                          <div className="border-r border-b border-cyan-300/40" />
                          <div className="border-b border-cyan-300/40" />
                          <div className="border-r border-b border-cyan-300/40" />
                          <div className="border-r border-b border-cyan-300/40" />
                          <div className="border-b border-cyan-300/40" />
                          <div className="border-r border-cyan-300/40" />
                          <div className="border-r border-cyan-300/40" />
                          <div />
                        </div>

                        {/* Center Move Indicator & Live Dimensions Badge */}
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                          <div className="px-2 py-0.5 rounded-md bg-black/75 backdrop-blur-xs border border-cyan-500/50 text-[10px] font-mono font-bold text-cyan-300 shadow-md flex items-center gap-1.5 opacity-80 hover:opacity-100 select-none">
                            <Move className="w-3 h-3 text-cyan-400" />
                            <span>{Math.round(cropBox.width * 100)}% × {Math.round(cropBox.height * 100)}%</span>
                          </div>
                        </div>

                        {/* EDGE DRAG ZONES (Wide hit-areas along all 4 edges) */}
                        {/* Top Edge Strip */}
                        <div
                          onPointerDown={(e) => handlePointerDown('n', e)}
                          className="absolute -top-2 left-3 right-3 h-4 cursor-ns-resize z-10"
                          title="Drag top edge"
                        />
                        {/* Bottom Edge Strip */}
                        <div
                          onPointerDown={(e) => handlePointerDown('s', e)}
                          className="absolute -bottom-2 left-3 right-3 h-4 cursor-ns-resize z-10"
                          title="Drag bottom edge"
                        />
                        {/* Left Edge Strip */}
                        <div
                          onPointerDown={(e) => handlePointerDown('w', e)}
                          className="absolute -left-2 top-3 bottom-3 w-4 cursor-ew-resize z-10"
                          title="Drag left edge"
                        />
                        {/* Right Edge Strip */}
                        <div
                          onPointerDown={(e) => handlePointerDown('e', e)}
                          className="absolute -right-2 top-3 bottom-3 w-4 cursor-ew-resize z-10"
                          title="Drag right edge"
                        />

                        {/* 4 EDGE HANDLES (Draggable pills on midpoints of all 4 edges) */}
                        {/* Top Edge Handle (N) */}
                        <div
                          onPointerDown={(e) => handlePointerDown('n', e)}
                          className={`absolute -top-2 left-1/2 -translate-x-1/2 w-8 h-3.5 bg-cyan-400 hover:bg-cyan-300 active:bg-white border-2 border-black rounded-full cursor-ns-resize shadow-lg flex items-center justify-center transition-transform hover:scale-110 z-20 ${
                            dragAction === 'n' ? 'ring-2 ring-cyan-300 scale-110 bg-white' : ''
                          }`}
                          title="Drag top edge"
                        >
                          <div className="w-3.5 h-0.5 bg-black rounded-full" />
                        </div>

                        {/* Bottom Edge Handle (S) */}
                        <div
                          onPointerDown={(e) => handlePointerDown('s', e)}
                          className={`absolute -bottom-2 left-1/2 -translate-x-1/2 w-8 h-3.5 bg-cyan-400 hover:bg-cyan-300 active:bg-white border-2 border-black rounded-full cursor-ns-resize shadow-lg flex items-center justify-center transition-transform hover:scale-110 z-20 ${
                            dragAction === 's' ? 'ring-2 ring-cyan-300 scale-110 bg-white' : ''
                          }`}
                          title="Drag bottom edge"
                        >
                          <div className="w-3.5 h-0.5 bg-black rounded-full" />
                        </div>

                        {/* Left Edge Handle (W) */}
                        <div
                          onPointerDown={(e) => handlePointerDown('w', e)}
                          className={`absolute top-1/2 -translate-y-1/2 -left-2 w-3.5 h-8 bg-cyan-400 hover:bg-cyan-300 active:bg-white border-2 border-black rounded-full cursor-ew-resize shadow-lg flex items-center justify-center transition-transform hover:scale-110 z-20 ${
                            dragAction === 'w' ? 'ring-2 ring-cyan-300 scale-110 bg-white' : ''
                          }`}
                          title="Drag left edge"
                        >
                          <div className="h-3.5 w-0.5 bg-black rounded-full" />
                        </div>

                        {/* Right Edge Handle (E) */}
                        <div
                          onPointerDown={(e) => handlePointerDown('e', e)}
                          className={`absolute top-1/2 -translate-y-1/2 -right-2 w-3.5 h-8 bg-cyan-400 hover:bg-cyan-300 active:bg-white border-2 border-black rounded-full cursor-ew-resize shadow-lg flex items-center justify-center transition-transform hover:scale-110 z-20 ${
                            dragAction === 'e' ? 'ring-2 ring-cyan-300 scale-110 bg-white' : ''
                          }`}
                          title="Drag right edge"
                        >
                          <div className="h-3.5 w-0.5 bg-black rounded-full" />
                        </div>

                        {/* 4 CORNER HANDLES (All 4 corners with high-visibility draggable knobs) */}
                        {/* Top-Left Corner (NW) */}
                        <div
                          onPointerDown={(e) => handlePointerDown('nw', e)}
                          className={`absolute -top-2.5 -left-2.5 w-5 h-5 bg-cyan-400 hover:bg-cyan-300 active:bg-white border-2 border-black rounded-full cursor-nwse-resize shadow-xl flex items-center justify-center transition-transform hover:scale-125 z-30 ${
                            dragAction === 'nw' ? 'ring-2 ring-cyan-300 scale-125 bg-white' : ''
                          }`}
                          title="Drag top-left corner"
                        >
                          <div className="w-1.5 h-1.5 bg-black rounded-full" />
                        </div>

                        {/* Top-Right Corner (NE) */}
                        <div
                          onPointerDown={(e) => handlePointerDown('ne', e)}
                          className={`absolute -top-2.5 -right-2.5 w-5 h-5 bg-cyan-400 hover:bg-cyan-300 active:bg-white border-2 border-black rounded-full cursor-nesw-resize shadow-xl flex items-center justify-center transition-transform hover:scale-125 z-30 ${
                            dragAction === 'ne' ? 'ring-2 ring-cyan-300 scale-125 bg-white' : ''
                          }`}
                          title="Drag top-right corner"
                        >
                          <div className="w-1.5 h-1.5 bg-black rounded-full" />
                        </div>

                        {/* Bottom-Left Corner (SW) */}
                        <div
                          onPointerDown={(e) => handlePointerDown('sw', e)}
                          className={`absolute -bottom-2.5 -left-2.5 w-5 h-5 bg-cyan-400 hover:bg-cyan-300 active:bg-white border-2 border-black rounded-full cursor-nesw-resize shadow-xl flex items-center justify-center transition-transform hover:scale-125 z-30 ${
                            dragAction === 'sw' ? 'ring-2 ring-cyan-300 scale-125 bg-white' : ''
                          }`}
                          title="Drag bottom-left corner"
                        >
                          <div className="w-1.5 h-1.5 bg-black rounded-full" />
                        </div>

                        {/* Bottom-Right Corner (SE) */}
                        <div
                          onPointerDown={(e) => handlePointerDown('se', e)}
                          className={`absolute -bottom-2.5 -right-2.5 w-5 h-5 bg-cyan-400 hover:bg-cyan-300 active:bg-white border-2 border-black rounded-full cursor-nwse-resize shadow-xl flex items-center justify-center transition-transform hover:scale-125 z-30 ${
                            dragAction === 'se' ? 'ring-2 ring-cyan-300 scale-125 bg-white' : ''
                          }`}
                          title="Drag bottom-right corner"
                        >
                          <div className="w-1.5 h-1.5 bg-black rounded-full" />
                        </div>
                      </div>
                    </>
                  )}

                  {/* Resize Target Aspect Badge (When Resize tab is active) */}
                  {activeTab === 'resize' && (
                    <div className="absolute bottom-3 right-3 bg-zinc-950/80 backdrop-blur-md border border-cyan-700/80 text-cyan-300 px-3 py-1.5 rounded-xl text-[11px] font-mono font-bold shadow-lg">
                      {pageSize === 'custom'
                        ? `${customWidth} × ${customHeight} ${customUnit}`
                        : pageSize.toUpperCase()} ({orientation})
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: RESULT DASHBOARD */}
        {result && (
          <div
            id="crop-resize-result-card"
            data-result-area="true"
            className="space-y-6 animate-in fade-in"
          >
            <div className="p-6 rounded-2xl bg-gradient-to-b from-cyan-950/40 to-[#0e0e16] border border-cyan-800/80 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-cyan-900/60 border border-cyan-600 text-cyan-300 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5 text-cyan-400" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <span>✓ PDF Updated</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-950 text-cyan-400 border border-cyan-800">
                      {result.wasCropped && result.wasResized
                        ? 'Cropped & Resized'
                        : result.wasCropped
                        ? 'Cropped'
                        : 'Resized'}
                    </span>
                  </h3>
                  <p className="text-xs text-zinc-400 mt-0.5 font-mono truncate max-w-md">
                    {result.fileName}
                  </p>
                </div>
              </div>

              {/* Summary Stats */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
                <div className="bg-[#0a0a10] p-3 rounded-xl border border-zinc-800">
                  <span className="text-[10px] text-zinc-400 font-bold block">Pages Modified</span>
                  <span className="text-sm font-bold text-white font-mono">
                    {result.pagesModified} / {result.totalPages}
                  </span>
                </div>
                <div className="bg-[#0a0a10] p-3 rounded-xl border border-zinc-800">
                  <span className="text-[10px] text-zinc-400 font-bold block">Output File Size</span>
                  <span className="text-sm font-bold text-white font-mono">
                    {formatFileSize(result.fileSize)}
                  </span>
                </div>
                <div className="bg-[#0a0a10] p-3 rounded-xl border border-zinc-800 col-span-2 sm:col-span-1">
                  <span className="text-[10px] text-zinc-400 font-bold block">Vector Quality</span>
                  <span className="text-sm font-bold text-emerald-400 font-mono">100% Intact</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleDownload}
                  className="w-full sm:flex-1 py-3.5 px-5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-extrabold text-xs shadow-lg shadow-emerald-500/20 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download PDF</span>
                </button>

                <button
                  type="button"
                  onClick={handleReset}
                  className="w-full sm:w-auto py-3.5 px-5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-700 font-bold text-xs transition-colors cursor-pointer"
                >
                  Edit Another PDF
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
