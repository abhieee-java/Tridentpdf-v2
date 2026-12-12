import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Edit3,
  MousePointer,
  Type,
  Image as ImageIcon,
  PenTool,
  Highlighter,
  Square,
  Circle,
  Minus,
  ArrowRight,
  Underline as UnderlineIcon,
  Strikethrough,
  Eraser,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  RotateCw,
  Trash2,
  Download,
  Upload,
  FileText,
  CheckCircle2,
  RefreshCw,
  X,
  ChevronLeft,
  ChevronRight,
  Layers,
  Sparkles,
  ShieldCheck,
  AlertTriangle,
  Move,
  Bold,
  Italic,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Palette,
  ExternalLink,
  Plus
} from 'lucide-react';
import confetti from 'canvas-confetti';
import * as pdfjsLib from 'pdfjs-dist';
import { AppTool, EditorObject, EditorToolType, PageEditState } from '../types';
import { formatFileSize, inspectPdfQuickly, triggerFileDownload, safeCloneBytes, isPdfFileOrBlob } from '../utils/pdfHelper';
import { generateEditedPdf } from '../utils/editorPdfHelper';
import { setActiveDocument, getActiveDocument } from '../utils/activeDocumentStore';
import { revealElement, scrollToUploadArea } from '../utils/scrollHelper';
import { GlassButton, GlassButtonGroup, GlassButtonGroupItem, GlassButtonGroupText, GlassTabs } from '@/components/liquid-glass';
import { RangeSlider } from '@/components/liquid-glass/controls/RangeSlider';
import { GlassSelect } from '@/components/liquid-glass/glass-select';

const EDITOR_GLASS_SLACK = { x: 24, y: 180, fixedWidth: true } as const;

interface PdfEditorToolProps {
  initialPdfBytes?: Uint8Array;
  initialDocName?: string;
  onSwitchTool: (tool: AppTool) => void;
  onOpenUploader?: () => void;
  onLoadGlobalDocument?: (bytes: Uint8Array, name: string) => void;
}

const PRESET_COLORS = [
  '#000000',
  '#374151',
  '#2563eb',
  '#059669',
  '#dc2626',
  '#d97706',
  '#7c3aed',
  '#db2777',
];

const HIGHLIGHT_COLORS = [
  { label: 'Yellow', hex: '#fef08a' },
  { label: 'Green', hex: '#bbf7d0' },
  { label: 'Cyan', hex: '#a5f3fc' },
  { label: 'Pink', hex: '#fbcfe8' },
  { label: 'Orange', hex: '#fed7aa' },
];

export const PdfEditorTool: React.FC<PdfEditorToolProps> = ({
  initialPdfBytes,
  initialDocName,
  onSwitchTool,
  onOpenUploader,
  onLoadGlobalDocument,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const canvasContainerRef = useRef<HTMLDivElement | null>(null);
  const pdfCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfDocProxyRef = useRef<any>(null);
  const renderTaskRef = useRef<any>(null);

  // Clean up PDF worker document proxy and render task on unmount
  useEffect(() => {
    return () => {
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {}
        renderTaskRef.current = null;
      }
      if (pdfDocProxyRef.current) {
        try {
          pdfDocProxyRef.current.destroy();
        } catch {}
        pdfDocProxyRef.current = null;
      }
    };
  }, []);

  // Document State
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [fileSize, setFileSize] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [pageThumbnails, setPageThumbnails] = useState<string[]>([]);
  const [pageStates, setPageStates] = useState<PageEditState[]>([]);
  const [currentPageIndex, setCurrentPageIndex] = useState<number>(0);

  // UI / View State
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [showThumbnails, setShowThumbnails] = useState<boolean>(true);
  const [zoomScale, setZoomScale] = useState<number>(1.0);
  const [isLoadingDoc, setIsLoadingDoc] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Active Tool & Selection State
  const [activeTool, setActiveTool] = useState<EditorToolType>('select');
  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(null);

  // Objects & History Stack (for Undo/Redo)
  const [objects, setObjects] = useState<EditorObject[]>([]);
  const [history, setHistory] = useState<Array<{ objects: EditorObject[]; pageStates: PageEditState[] }>>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);

  // Tool Contextual Configurations
  const [textColor, setTextColor] = useState<string>('#000000');
  const [fontSize, setFontSize] = useState<number>(16);
  const [fontFamily, setFontFamily] = useState<'Helvetica' | 'TimesRoman' | 'Courier'>('Helvetica');
  const [fontBold, setFontBold] = useState<boolean>(false);
  const [fontItalic, setFontItalic] = useState<boolean>(false);
  const [textAlign, setTextAlign] = useState<'left' | 'center' | 'right'>('left');

  const [drawColor, setDrawColor] = useState<string>('#2563eb');
  const [drawWidth, setDrawWidth] = useState<number>(3);

  const [highlightColor, setHighlightColor] = useState<string>('#fef08a');
  const [highlightOpacity, setHighlightOpacity] = useState<number>(0.35);

  const [shapeType, setShapeType] = useState<'rectangle' | 'circle' | 'line' | 'arrow'>('rectangle');
  const [shapeStrokeColor, setShapeStrokeColor] = useState<string>('#2563eb');
  const [shapeFillColor, setShapeFillColor] = useState<string>('transparent');
  const [shapeStrokeWidth, setShapeStrokeWidth] = useState<number>(2);

  // Interactive Drawing / Dragging State
  const [isDrawing, setIsDrawing] = useState<boolean>(false);
  const [currentDrawPoints, setCurrentDrawPoints] = useState<Array<{ x: number; y: number }>>([]);
  const [dragStartPoint, setDragStartPoint] = useState<{ x: number; y: number } | null>(null);
  const [activeDraggingObjectId, setActiveDraggingObjectId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Export State
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<number>(0);
  const [exportMessage, setExportMessage] = useState<string>('');

  // Push history snapshot
  const pushHistory = useCallback(
    (newObjects: EditorObject[], newPageStates?: PageEditState[]) => {
      const activeStates = newPageStates || pageStates;
      const newHistory = history.slice(0, historyIndex + 1);
      newHistory.push({ objects: newObjects, pageStates: activeStates });
      setHistory(newHistory);
      setHistoryIndex(newHistory.length - 1);
    },
    [history, historyIndex, pageStates]
  );

  const handleUndo = () => {
    if (historyIndex > 0) {
      const prev = history[historyIndex - 1];
      setObjects(prev.objects);
      setPageStates(prev.pageStates);
      setHistoryIndex(historyIndex - 1);
      setSelectedObjectId(null);
    }
  };

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      const next = history[historyIndex + 1];
      setObjects(next.objects);
      setPageStates(next.pageStates);
      setHistoryIndex(historyIndex + 1);
      setSelectedObjectId(null);
    }
  };

  // Load document and extract thumbnails
  const loadPdfDocument = async (bytes: Uint8Array, name: string, notifyGlobal = true) => {
    setIsLoadingDoc(true);
    setErrorMessage(null);
    try {
      if (pdfDocProxyRef.current) {
        try {
          pdfDocProxyRef.current.destroy();
        } catch {}
        pdfDocProxyRef.current = null;
      }

      const pristineBytes = safeCloneBytes(bytes);
      const workerBytes = safeCloneBytes(bytes);
      const loadingTask = pdfjsLib.getDocument({ isEvalSupported: false, data: workerBytes });
      const pdf = await loadingTask.promise;
      pdfDocProxyRef.current = pdf;
      const count = pdf.numPages;

      const thumbs: string[] = [];
      const initStates: PageEditState[] = [];

      for (let i = 1; i <= count; i++) {
        initStates.push({ pageIndex: i - 1, rotation: 0 });
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 0.3 });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          // @ts-ignore
          await page.render({ canvasContext: ctx, viewport }).promise;
          thumbs.push(canvas.toDataURL('image/jpeg', 0.8));
        }
      }

      setPdfBytes(safeCloneBytes(pristineBytes));
      setFileName(name);
      setFileSize(pristineBytes.length);
      setTotalPages(count);
      setPageThumbnails(thumbs);
      setPageStates(initStates);
      setCurrentPageIndex(0);
      setObjects([]);
      setHistory([{ objects: [], pageStates: initStates }]);
      setHistoryIndex(0);

      if (notifyGlobal) {
        if (onLoadGlobalDocument) {
          onLoadGlobalDocument(safeCloneBytes(pristineBytes), name);
        } else {
          setActiveDocument(
            {
              name,
              type: 'pdf',
              pdfBytes: safeCloneBytes(pristineBytes),
              totalPages: count,
              fileSize: pristineBytes.length,
            },
            []
          );
        }
      }
    } catch (err: any) {
      console.error('Failed to load PDF in editor:', err);
      setErrorMessage(err?.message || 'Failed to open PDF document. It may be password-protected or corrupted.');
    } finally {
      setIsLoadingDoc(false);
    }
  };

  const prevInitialPdfBytesRef = useRef<Uint8Array | undefined>(initialPdfBytes);

  // Preload initial PDF or sync from global active store
  useEffect(() => {
    if (initialPdfBytes && initialDocName) {
      if (!pdfBytes || fileName !== initialDocName) {
        loadPdfDocument(initialPdfBytes, initialDocName, false);
      }
    } else if (prevInitialPdfBytesRef.current && !initialPdfBytes) {
      handleReset();
    }
    prevInitialPdfBytesRef.current = initialPdfBytes;
  }, [initialPdfBytes, initialDocName]);

  // Render current PDF page on canvas
  const renderCurrentPage = useCallback(async () => {
    if (!pdfCanvasRef.current) return;
    try {
      const pState = pageStates.find((p) => p.pageIndex === currentPageIndex);
      if (pState?.isDeleted) return;

      let pdf = pdfDocProxyRef.current;
      if (!pdf && pdfBytes) {
        const workerBytes = safeCloneBytes(pdfBytes);
        const loadingTask = pdfjsLib.getDocument({ isEvalSupported: false, data: workerBytes });
        pdf = await loadingTask.promise;
        pdfDocProxyRef.current = pdf;
      }
      if (!pdf) return;

      const page = await pdf.getPage(currentPageIndex + 1);
      const rot = ((page.rotate || 0) + (pState?.rotation || 0)) % 360;
      const baseViewport = page.getViewport({ scale: 1.5, rotation: rot });

      const canvas = pdfCanvasRef.current;
      canvas.width = baseViewport.width;
      canvas.height = baseViewport.height;

      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        if (renderTaskRef.current) {
          try {
            renderTaskRef.current.cancel();
          } catch {}
          renderTaskRef.current = null;
        }

        // @ts-ignore
        const renderTask = page.render({ canvasContext: ctx, viewport: baseViewport });
        renderTaskRef.current = renderTask;
        await renderTask.promise;
      }
    } catch (err: any) {
      if (err?.name !== 'RenderingCancelledException') {
        console.error('Error rendering current page in editor:', err);
      }
    } finally {
      renderTaskRef.current = null;
    }
  }, [pdfBytes, currentPageIndex, pageStates]);

  useEffect(() => {
    renderCurrentPage();
  }, [renderCurrentPage]);

  // File upload handlers
  const handleFile = async (file: File) => {
    if (!(await isPdfFileOrBlob(file))) {
      setErrorMessage('Please upload a valid PDF document (.pdf).');
      return;
    }
    const buffer = await file.arrayBuffer();
    await loadPdfDocument(new Uint8Array(buffer), file.name, true);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await handleFile(e.dataTransfer.files[0]);
    }
  };

  // Convert client/canvas coordinate to percentage (0..100)
  const getCanvasPercentageCoords = (e: { clientX: number; clientY: number }) => {
    if (!canvasContainerRef.current) return { x: 0, y: 0 };
    const rect = canvasContainerRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    return { x, y };
  };

  // Canvas Mouse & Touch Object Dragging
  const handleStartDragObject = (clientX: number, clientY: number, objId: string) => {
    const obj = objects.find((o) => o.id === objId);
    if (!obj) return;
    setSelectedObjectId(objId);
    setActiveTool('select');
    const rect = canvasContainerRef.current?.getBoundingClientRect();
    if (rect) {
      const clickPctX = ((clientX - rect.left) / rect.width) * 100;
      const clickPctY = ((clientY - rect.top) / rect.height) * 100;
      setDragOffset({ x: clickPctX - obj.x, y: clickPctY - obj.y });
      setActiveDraggingObjectId(objId);
    }
  };

  // Canvas Mouse Events
  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const { x, y } = getCanvasPercentageCoords(e);

    if (activeTool === 'select') {
      // Clicked blank area -> deselect
      setSelectedObjectId(null);
      return;
    }

    if (activeTool === 'text') {
      const newTextObj: EditorObject = {
        id: `text_${Date.now()}`,
        type: 'text',
        pageIndex: currentPageIndex,
        x,
        y,
        width: 30,
        height: 8,
        opacity: 1,
        textData: {
          text: 'Type your text here',
          fontSize,
          fontFamily,
          bold: fontBold,
          italic: fontItalic,
          color: textColor,
          align: textAlign,
        },
      };
      const updated = [...objects, newTextObj];
      setObjects(updated);
      pushHistory(updated);
      setSelectedObjectId(newTextObj.id);
      setActiveTool('select');
      return;
    }

    if (activeTool === 'draw') {
      setIsDrawing(true);
      setCurrentDrawPoints([{ x, y }]);
      return;
    }

    if (activeTool === 'highlight') {
      setIsDrawing(true);
      setDragStartPoint({ x, y });
      return;
    }

    if (activeTool === 'underline' || activeTool === 'strikeout') {
      setIsDrawing(true);
      setDragStartPoint({ x, y });
      return;
    }

    if (
      activeTool === 'rectangle' ||
      activeTool === 'circle' ||
      activeTool === 'line' ||
      activeTool === 'arrow'
    ) {
      setIsDrawing(true);
      setDragStartPoint({ x, y });
      return;
    }
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const { x, y } = getCanvasPercentageCoords(e);

    if (isDrawing && activeTool === 'draw') {
      setCurrentDrawPoints((prev) => [...prev, { x, y }]);
      return;
    }

    if (activeDraggingObjectId) {
      setObjects((prev) =>
        prev.map((obj) => {
          if (obj.id === activeDraggingObjectId) {
            return {
              ...obj,
              x: Math.max(0, Math.min(100 - obj.width, x - dragOffset.x)),
              y: Math.max(0, Math.min(100 - obj.height, y - dragOffset.y)),
            };
          }
          return obj;
        })
      );
    }
  };

  const handleCanvasMouseUp = (e?: { clientX: number; clientY: number }) => {
    const { x, y } = e ? getCanvasPercentageCoords(e) : (dragStartPoint || { x: 0, y: 0 });

    if (activeDraggingObjectId) {
      setActiveDraggingObjectId(null);
      pushHistory(objects);
      return;
    }

    if (!isDrawing) return;
    setIsDrawing(false);

    if (activeTool === 'draw' && currentDrawPoints.length > 1) {
      const newDrawObj: EditorObject = {
        id: `draw_${Date.now()}`,
        type: 'draw',
        pageIndex: currentPageIndex,
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        opacity: 1,
        drawData: {
          points: currentDrawPoints,
          strokeColor: drawColor,
          strokeWidth: drawWidth,
        },
      };
      const updated = [...objects, newDrawObj];
      setObjects(updated);
      pushHistory(updated);
      setCurrentDrawPoints([]);
      return;
    }

    if (dragStartPoint) {
      const minX = Math.min(dragStartPoint.x, x);
      const minY = Math.min(dragStartPoint.y, y);
      const width = Math.max(2, Math.abs(x - dragStartPoint.x));
      const height = Math.max(2, Math.abs(y - dragStartPoint.y));

      if (activeTool === 'highlight') {
        const newHlObj: EditorObject = {
          id: `hl_${Date.now()}`,
          type: 'highlight',
          pageIndex: currentPageIndex,
          x: minX,
          y: minY,
          width,
          height: Math.max(height, 3),
          opacity: highlightOpacity,
          annotationData: {
            type: 'highlight',
            color: highlightColor,
            opacity: highlightOpacity,
            startX: dragStartPoint.x,
            startY: dragStartPoint.y,
            endX: x,
            endY: y,
          },
        };
        const updated = [...objects, newHlObj];
        setObjects(updated);
        pushHistory(updated);
      } else if (activeTool === 'underline' || activeTool === 'strikeout') {
        const newAnnObj: EditorObject = {
          id: `ann_${Date.now()}`,
          type: activeTool,
          pageIndex: currentPageIndex,
          x: minX,
          y: minY,
          width,
          height: 2,
          opacity: 1,
          annotationData: {
            type: activeTool,
            color: activeTool === 'underline' ? '#2563eb' : '#dc2626',
            opacity: 1,
            strokeWidth: 2,
            startX: dragStartPoint.x,
            startY: dragStartPoint.y,
            endX: x,
            endY: y,
          },
        };
        const updated = [...objects, newAnnObj];
        setObjects(updated);
        pushHistory(updated);
      } else if (
        activeTool === 'rectangle' ||
        activeTool === 'circle' ||
        activeTool === 'line' ||
        activeTool === 'arrow'
      ) {
        const newShapeObj: EditorObject = {
          id: `shape_${Date.now()}`,
          type: 'shape',
          pageIndex: currentPageIndex,
          x: minX,
          y: minY,
          width,
          height,
          opacity: 1,
          shapeData: {
            shapeType: activeTool,
            strokeColor: shapeStrokeColor,
            fillColor: shapeFillColor,
            strokeWidth: shapeStrokeWidth,
          },
        };
        const updated = [...objects, newShapeObj];
        setObjects(updated);
        pushHistory(updated);
        setSelectedObjectId(newShapeObj.id);
        setActiveTool('select');
      }

      setDragStartPoint(null);
    }
  };

  // Image Upload and Placement
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = (uploadEvt) => {
        const dataUrl = uploadEvt.target?.result as string;
        if (dataUrl) {
          const img = new Image();
          img.onload = () => {
            const aspect = img.naturalWidth / img.naturalHeight;
            const width = 25;
            const height = width / aspect;
            const newImgObj: EditorObject = {
              id: `img_${Date.now()}`,
              type: 'image',
              pageIndex: currentPageIndex,
              x: 35,
              y: 35,
              width,
              height,
              opacity: 1,
              imageData: {
                dataUrl,
                naturalWidth: img.naturalWidth,
                naturalHeight: img.naturalHeight,
              },
            };
            const updated = [...objects, newImgObj];
            setObjects(updated);
            pushHistory(updated);
            setSelectedObjectId(newImgObj.id);
            setActiveTool('select');
          };
          img.src = dataUrl;
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // Object Deletion
  const handleDeleteSelected = () => {
    if (selectedObjectId) {
      const updated = objects.filter((o) => o.id !== selectedObjectId);
      setObjects(updated);
      pushHistory(updated);
      setSelectedObjectId(null);
    }
  };

  // Page Management (Rotate & Delete)
  const handleRotateCurrentPage = () => {
    const updatedStates = pageStates.map((p) => {
      if (p.pageIndex === currentPageIndex) {
        return { ...p, rotation: (p.rotation + 90) % 360 };
      }
      return p;
    });
    setPageStates(updatedStates);
    pushHistory(objects, updatedStates);
  };

  const handleDeleteCurrentPage = () => {
    const activePages = pageStates.filter((p) => !p.isDeleted);
    if (activePages.length <= 1) {
      setErrorMessage('Cannot delete the only remaining page.');
      return;
    }

    const updatedStates = pageStates.map((p) => {
      if (p.pageIndex === currentPageIndex) {
        return { ...p, isDeleted: true };
      }
      return p;
    });

    setPageStates(updatedStates);
    pushHistory(objects, updatedStates);

    // Find next non-deleted page
    const nextRemaining = updatedStates.find((p) => !p.isDeleted);
    if (nextRemaining) {
      setCurrentPageIndex(nextRemaining.pageIndex);
    }
  };

  // Export PDF with merged edits
  const handleExportPdf = async () => {
    if (!pdfBytes) return;
    setIsExporting(true);
    setExportProgress(10);
    setExportMessage('Initializing PDF compiler...');
    setErrorMessage(null);

    try {
      const editedBytes = await generateEditedPdf(
        pdfBytes,
        objects,
        pageStates,
        (pct, msg) => {
          setExportProgress(pct);
          setExportMessage(msg);
        }
      );

      const baseName = fileName.replace(/\.pdf$/i, '');
      const outName = `${baseName}-edited.pdf`;

      triggerFileDownload(editedBytes, outName);

      try {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.7 },
          colors: ['#8b5cf6', '#3b82f6', '#10b981'],
        });
      } catch {}
    } catch (err: any) {
      console.error('PDF export failed:', err);
      setErrorMessage(err?.message || 'Export failed. Please check your modifications and try again.');
    } finally {
      setIsExporting(false);
    }
  };

  // Reset Document
  const handleReset = () => {
    if (pdfDocProxyRef.current) {
      try {
        pdfDocProxyRef.current.destroy();
      } catch {}
      pdfDocProxyRef.current = null;
    }
    setPdfBytes(null);
    setFileName('');
    setFileSize(0);
    setTotalPages(0);
    setPageThumbnails([]);
    setPageStates([]);
    setObjects([]);
    setHistory([]);
    setHistoryIndex(-1);
    setSelectedObjectId(null);
    setErrorMessage(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    scrollToUploadArea();
  };

  // Selected Object lookup
  const selectedObject = objects.find((o) => o.id === selectedObjectId);
  const visiblePages = pageStates.filter((p) => !p.isDeleted);
  const currentActivePageNum = visiblePages.findIndex((p) => p.pageIndex === currentPageIndex) + 1;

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
            handleFile(e.target.files[0]);
          }
        }}
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        className="hidden"
        onChange={handleImageUpload}
      />

      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.08] dark:border-white/[0.10]">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#0071E3]/10 dark:bg-[#0A84FF]/12 border border-[#0071E3]/20 dark:border-[#0A84FF]/20 text-[#0071E3] dark:text-[#0A84FF] flex items-center justify-center shrink-0">
            <Edit3 className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] tracking-tight">
                PDF Editor
              </h2>
            </div>
            <p className="text-xs text-[#6E6E73] dark:text-[#98989D] mt-0.5">
              Edit, annotate, draw and add content to PDF documents.
            </p>
          </div>
        </div>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="p-4 bg-rose-500/10 border border-rose-500/25 text-rose-200 text-xs rounded-2xl flex items-start gap-3 animate-in fade-in">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div className="flex-1 space-y-1">
            <span className="font-semibold block text-[#F5F5F7]">Editor Notice</span>
            <p className="text-rose-200/90">{errorMessage}</p>
          </div>
          <GlassButton
            type="button"
            material="tinted"
            size="sm"
            aria-label="Dismiss notice"
            onClick={() => setErrorMessage(null)}
            className="bg-rose-500/15 text-rose-700 dark:text-rose-300 hover:bg-rose-500/25"
          >
            <X className="w-4 h-4" />
          </GlassButton>
        </div>
      )}

      {/* CASE 1: No PDF Uploaded Yet -> Minimal Dropzone */}
      {!pdfBytes && (
        <div className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl p-6 sm:p-12">
          <div
            id="editor-upload-area"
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
                ? 'border-[#0A84FF] bg-[#0A84FF]/10'
                : 'border-white/[0.16] hover:border-[#0A84FF]/60 bg-[#141416] hover:bg-white/[0.03]'
            }`}
          >
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-[#0A84FF]/12 border border-[#0A84FF]/20 text-[#0A84FF] flex items-center justify-center group-hover:scale-105 transition-transform">
              <Upload className="w-8 h-8" />
            </div>

            <h3 className="text-base sm:text-lg font-semibold text-[#F5F5F7] mb-1.5">
              Drop your PDF here to edit
            </h3>

            <p className="text-xs sm:text-sm text-[#98989D] max-w-md mx-auto leading-relaxed mb-6">
              or <span className="text-[#0A84FF] font-semibold underline">Browse Files</span> from your computer
            </p>

            <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0A84FF] hover:bg-[#1E8EFF] text-white font-semibold text-xs transition-colors">
              <span>Select PDF Document</span>
            </div>

            <div className="mt-8 pt-6 border-t border-white/[0.08] flex items-center justify-center gap-4 text-[11px] text-[#98989D]">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                Private on Device
              </span>
              <span>•</span>
              <span>Fast & High Resolution</span>
            </div>
          </div>
        </div>
      )}

      {/* CASE 2: PDF Uploaded -> Full Professional Editor Workspace */}
      {pdfBytes && (
        <div className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl overflow-hidden flex flex-col">
          {/* TOP MINIMAL TOOLBAR */}
          <div className="p-3 bg-[#F5F5F7] dark:bg-[#141416] border-b border-black/[0.08] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
            {/* Primary Tool Buttons */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 no-scrollbar">
              <GlassButton
                type="button"
                material="tinted"
                size="sm"
                title="Select / Move"
                onClick={() => {
                  setActiveTool('select');
                }}
                className={
                  activeTool === 'select'
                    ? 'bg-[#0071E3] dark:bg-[#0A84FF] text-white'
                    : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-[#AEAEB2] hover:bg-black/[0.10] dark:hover:bg-white/[0.14]'
                }
              >
                <MousePointer className="w-4 h-4" />
                <span className="hidden md:inline">Select</span>
              </GlassButton>

              <GlassButton
                type="button"
                material="tinted"
                size="sm"
                title="Add Text"
                onClick={() => {
                  setActiveTool('text');
                  setSelectedObjectId(null);
                }}
                className={
                  activeTool === 'text'
                    ? 'bg-[#0071E3] dark:bg-[#0A84FF] text-white'
                    : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-[#AEAEB2] hover:bg-black/[0.10] dark:hover:bg-white/[0.14]'
                }
              >
                <Type className="w-4 h-4" />
                <span className="hidden md:inline">Text</span>
              </GlassButton>

              <GlassButton
                type="button"
                material="tinted"
                size="sm"
                title="Add Image"
                onClick={() => imageInputRef.current?.click()}
                className="bg-black/[0.05] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-[#AEAEB2] hover:bg-black/[0.10] dark:hover:bg-white/[0.14]"
              >
                <ImageIcon className="w-4 h-4" />
                <span className="hidden md:inline">Image</span>
              </GlassButton>

              <GlassButton
                type="button"
                material="tinted"
                size="sm"
                title="Freehand Draw"
                onClick={() => {
                  setActiveTool('draw');
                  setSelectedObjectId(null);
                }}
                className={
                  activeTool === 'draw'
                    ? 'bg-[#0071E3] dark:bg-[#0A84FF] text-white'
                    : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-[#AEAEB2] hover:bg-black/[0.10] dark:hover:bg-white/[0.14]'
                }
              >
                <PenTool className="w-4 h-4" />
                <span className="hidden md:inline">Draw</span>
              </GlassButton>

              <GlassButton
                type="button"
                material="tinted"
                size="sm"
                title="Highlight"
                onClick={() => {
                  setActiveTool('highlight');
                  setSelectedObjectId(null);
                }}
                className={
                  activeTool === 'highlight'
                    ? 'bg-amber-500 text-black'
                    : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-[#AEAEB2] hover:bg-black/[0.10] dark:hover:bg-white/[0.14]'
                }
              >
                <Highlighter className="w-4 h-4" />
                <span className="hidden md:inline">Highlight</span>
              </GlassButton>

              {/* Shapes Dropdown / Quick Group */}
              <GlassButtonGroup
                size="sm"
                material="tinted"
                aria-label="Shape and markup tools"
                className="bg-black/[0.05] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-[#AEAEB2]"
              >
                <GlassButtonGroupItem
                  title="Rectangle Shape"
                  aria-label="Rectangle Shape"
                  onClick={() => {
                    setActiveTool('rectangle');
                    setShapeType('rectangle');
                    setSelectedObjectId(null);
                  }}
                  className={activeTool === 'rectangle' ? 'bg-[#0A84FF] text-white' : ''}
                >
                  <Square className="w-4 h-4" />
                </GlassButtonGroupItem>

                <GlassButtonGroupItem
                  title="Circle Shape"
                  aria-label="Circle Shape"
                  onClick={() => {
                    setActiveTool('circle');
                    setShapeType('circle');
                    setSelectedObjectId(null);
                  }}
                  className={activeTool === 'circle' ? 'bg-[#0A84FF] text-white' : ''}
                >
                  <Circle className="w-4 h-4" />
                </GlassButtonGroupItem>

                <GlassButtonGroupItem
                  title="Arrow"
                  aria-label="Arrow Shape"
                  onClick={() => {
                    setActiveTool('arrow');
                    setShapeType('arrow');
                    setSelectedObjectId(null);
                  }}
                  className={activeTool === 'arrow' ? 'bg-[#0A84FF] text-white' : ''}
                >
                  <ArrowRight className="w-4 h-4" />
                </GlassButtonGroupItem>

                <GlassButtonGroupItem
                  title="Underline"
                  aria-label="Underline"
                  onClick={() => {
                    setActiveTool('underline');
                    setSelectedObjectId(null);
                  }}
                  className={activeTool === 'underline' ? 'bg-[#0A84FF] text-white' : ''}
                >
                  <UnderlineIcon className="w-4 h-4" />
                </GlassButtonGroupItem>

                <GlassButtonGroupItem
                  title="Strikeout"
                  aria-label="Strikeout"
                  onClick={() => {
                    setActiveTool('strikeout');
                    setSelectedObjectId(null);
                  }}
                  className={activeTool === 'strikeout' ? 'bg-rose-600 text-white' : ''}
                >
                  <Strikethrough className="w-4 h-4" />
                </GlassButtonGroupItem>
              </GlassButtonGroup>
            </div>

            {/* Middle: Undo / Redo & Zoom */}
            <div className="flex items-center gap-2">
              <GlassButtonGroup
                size="sm"
                material="tinted"
                aria-label="History controls"
                className="bg-black/[0.05] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-[#AEAEB2]"
              >
                <GlassButtonGroupItem
                  title="Undo (Ctrl+Z)"
                  aria-label="Undo"
                  disabled={historyIndex <= 0}
                  onClick={handleUndo}
                >
                  <Undo2 className="w-4 h-4" />
                </GlassButtonGroupItem>
                <GlassButtonGroupItem
                  title="Redo (Ctrl+Y)"
                  aria-label="Redo"
                  disabled={historyIndex >= history.length - 1}
                  onClick={handleRedo}
                >
                  <Redo2 className="w-4 h-4" />
                </GlassButtonGroupItem>
              </GlassButtonGroup>

              {/* Zoom Controls */}
              <GlassButtonGroup
                size="sm"
                material="tinted"
                aria-label="Zoom controls"
                className="bg-black/[0.05] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-[#AEAEB2]"
              >
                <GlassButtonGroupItem
                  title="Zoom Out"
                  aria-label="Zoom Out"
                  disabled={zoomScale <= 0.6}
                  onClick={() => setZoomScale((z) => Math.max(0.6, z - 0.15))}
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </GlassButtonGroupItem>
                <GlassButtonGroupText className="font-mono tabular-nums font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] px-2 min-w-12 justify-center">
                  {Math.round(zoomScale * 100)}%
                </GlassButtonGroupText>
                <GlassButtonGroupItem
                  title="Zoom In"
                  aria-label="Zoom In"
                  disabled={zoomScale >= 2.0}
                  onClick={() => setZoomScale((z) => Math.min(2.0, z + 0.15))}
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </GlassButtonGroupItem>
              </GlassButtonGroup>
            </div>

            {/* Right: Actions (Download / Start Over) */}
            <div className="flex items-center gap-2">
              <GlassButton
                type="button"
                material="tinted"
                size="sm"
                disabled={isExporting}
                onClick={handleExportPdf}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
              >
                {isExporting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Exporting...</span>
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5" />
                    <span>Download<span className="hidden xs:inline"> PDF</span></span>
                  </>
                )}
              </GlassButton>

              <GlassButton
                type="button"
                material="tinted"
                size="sm"
                onClick={onOpenUploader || handleReset}
                title="Switch document or select another file"
                className="bg-rose-500/12 hover:bg-rose-500/20 text-rose-700 dark:text-rose-400 font-semibold"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Change File</span>
              </GlassButton>
            </div>
          </div>

          {/* CONTEXTUAL SUB-TOOLBAR (Appears ONLY when tool/object requires configuration) */}
          {((activeTool === 'text' || selectedObject?.type === 'text') ||
            (activeTool === 'draw') ||
            (activeTool === 'highlight') ||
            (activeTool === 'rectangle' || activeTool === 'circle' || activeTool === 'arrow' || selectedObject?.type === 'shape') ||
            (selectedObject?.type === 'image')) && (
            <div className="p-2.5 px-4 bg-[#F5F5F7] dark:bg-[#141416] border-b border-black/[0.08] dark:border-white/[0.08] flex flex-wrap items-center gap-3 text-xs animate-in fade-in">
              {/* Context: Text */}
              {(activeTool === 'text' || selectedObject?.type === 'text') && (
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="text-[#98989D] font-semibold flex items-center gap-1">
                    <Type className="w-3.5 h-3.5 text-[#0A84FF]" />
                    <span>Text:</span>
                  </span>

                  <GlassTabs<'Helvetica' | 'TimesRoman' | 'Courier'>
                    aria-label="Font family"
                    size="lg"
                    highlightClassName="bg-[#0071E3] dark:bg-[#0A84FF] text-white"
                    value={selectedObject?.textData?.fontFamily || fontFamily}
                    onValueChange={(val) => {
                      setFontFamily(val);
                      if (selectedObject && selectedObject.textData) {
                        const updated = objects.map((o) =>
                          o.id === selectedObject.id
                            ? { ...o, textData: { ...o.textData!, fontFamily: val } }
                            : o
                        );
                        setObjects(updated);
                        pushHistory(updated);
                      }
                    }}
                    options={[
                      { value: 'Helvetica', label: 'Helvetica' },
                      { value: 'TimesRoman', label: 'Times' },
                      { value: 'Courier', label: 'Courier' },
                    ]}
                  />

                  <GlassSelect
                    label="Font size"
                    name="fontSize"
                    value={String(selectedObject?.textData?.fontSize || fontSize)}
                    onValueChange={(raw) => {
                      if (!raw) return;
                      const val = parseInt(raw, 10);
                      setFontSize(val);
                      if (selectedObject && selectedObject.textData) {
                        const updated = objects.map((o) =>
                          o.id === selectedObject.id
                            ? { ...o, textData: { ...o.textData!, fontSize: val } }
                            : o
                        );
                        setObjects(updated);
                        pushHistory(updated);
                      }
                    }}
                    className="w-28 gap-0 [&>:first-child]:sr-only"
                    options={[10, 12, 14, 16, 18, 20, 24, 28, 32, 40].map((s) => ({
                      value: String(s),
                      label: `${s}pt`,
                    }))}
                  />

                  <GlassButtonGroup
                    size="lg"
                    material="tinted"
                    aria-label="Font style"
                    className="bg-black/[0.05] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-[#AEAEB2]"
                  >
                    <GlassButtonGroupItem
                      title="Bold"
                      aria-label="Bold"
                      onClick={() => {
                        const isB = !(selectedObject?.textData?.bold ?? fontBold);
                        setFontBold(isB);
                        if (selectedObject && selectedObject.textData) {
                          const updated = objects.map((o) =>
                            o.id === selectedObject.id
                              ? { ...o, textData: { ...o.textData!, bold: isB } }
                              : o
                          );
                          setObjects(updated);
                          pushHistory(updated);
                        }
                      }}
                      className={(selectedObject?.textData?.bold ?? fontBold) ? 'bg-[#0A84FF] text-white' : ''}
                    >
                      <Bold className="w-3.5 h-3.5" />
                    </GlassButtonGroupItem>
                    <GlassButtonGroupItem
                      title="Italic"
                      aria-label="Italic"
                      onClick={() => {
                        const isI = !(selectedObject?.textData?.italic ?? fontItalic);
                        setFontItalic(isI);
                        if (selectedObject && selectedObject.textData) {
                          const updated = objects.map((o) =>
                            o.id === selectedObject.id
                              ? { ...o, textData: { ...o.textData!, italic: isI } }
                              : o
                          );
                          setObjects(updated);
                          pushHistory(updated);
                        }
                      }}
                      className={(selectedObject?.textData?.italic ?? fontItalic) ? 'bg-[#0A84FF] text-white' : ''}
                    >
                      <Italic className="w-3.5 h-3.5" />
                    </GlassButtonGroupItem>
                  </GlassButtonGroup>

                  {/* Text Color Picker */}
                  <div className="flex items-center gap-1 bg-[#0D0D0F] px-2 py-1 rounded-lg border border-white/[0.10]">
                    <input
                      type="color"
                      aria-label="Text color"
                      value={selectedObject?.textData?.color || textColor}
                      onChange={(e) => {
                        const val = e.target.value;
                        setTextColor(val);
                        if (selectedObject && selectedObject.textData) {
                          const updated = objects.map((o) =>
                            o.id === selectedObject.id
                              ? { ...o, textData: { ...o.textData!, color: val } }
                              : o
                          );
                          setObjects(updated);
                          pushHistory(updated);
                        }
                      }}
                      className="w-4 h-4 rounded cursor-pointer bg-transparent border-0"
                    />
                    <span className="font-mono text-[11px] text-[#AEAEB2]">
                      {selectedObject?.textData?.color || textColor}
                    </span>
                  </div>

                  {selectedObject && (
                    <GlassButton
                      type="button"
                      material="tinted"
                      size="lg"
                      icon={<Trash2 />}
                      iconPosition="start"
                      onClick={handleDeleteSelected}
                      className="bg-rose-500/12 hover:bg-rose-500/20 text-rose-700 dark:text-rose-400 font-semibold ml-auto"
                    >
                      Delete
                    </GlassButton>
                  )}
                </div>
              )}

              {/* Context: Draw */}
              {activeTool === 'draw' && (
                <div className="flex items-center gap-4 flex-wrap">
                  <span className="text-[#98989D] font-semibold flex items-center gap-1">
                    <PenTool className="w-3.5 h-3.5 text-[#0A84FF]" />
                    <span>Pen Settings:</span>
                  </span>

                  <div className="flex items-center gap-1.5">
                    {PRESET_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        aria-label={`Select color ${c}`}
                        onClick={() => setDrawColor(c)}
                        className={`w-5 h-5 rounded-full border transition-transform ${
                          drawColor === c ? 'scale-125 border-white shadow-sm' : 'border-white/[0.25]'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>

                  <div className="w-44">
                    <RangeSlider
                      label="Pen Size"
                      size="sm"
                      color="#0A84FF"
                      min={1}
                      max={10}
                      step={1}
                      value={drawWidth}
                      onChange={setDrawWidth}
                    />
                  </div>
                </div>
              )}

              {/* Context: Highlight */}
              {activeTool === 'highlight' && (
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="text-[#98989D] font-semibold flex items-center gap-1">
                    <Highlighter className="w-3.5 h-3.5 text-amber-400" />
                    <span>Highlight Color:</span>
                  </span>

                  <div className="flex items-center gap-2">
                    {HIGHLIGHT_COLORS.map((hc) => (
                      <button
                        key={hc.hex}
                        type="button"
                        onClick={() => setHighlightColor(hc.hex)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold text-black border transition-all ${
                          highlightColor === hc.hex ? 'ring-2 ring-white scale-105' : 'opacity-80'
                        }`}
                        style={{ backgroundColor: hc.hex }}
                      >
                        {hc.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Context: Shapes */}
              {(activeTool === 'rectangle' || activeTool === 'circle' || activeTool === 'arrow' || selectedObject?.type === 'shape') && (
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="text-[#98989D] font-semibold flex items-center gap-1">
                    <Square className="w-3.5 h-3.5 text-[#0A84FF]" />
                    <span>Shape:</span>
                  </span>

                  <div className="flex items-center gap-1.5">
                    <label htmlFor="shape-border-color-input" className="text-[#98989D]">Border:</label>
                    <input
                      id="shape-border-color-input"
                      name="shapeBorderColor"
                      aria-label="Shape border color"
                      type="color"
                      value={selectedObject?.shapeData?.strokeColor || shapeStrokeColor}
                      onChange={(e) => {
                        const val = e.target.value;
                        setShapeStrokeColor(val);
                        if (selectedObject && selectedObject.shapeData) {
                          const updated = objects.map((o) =>
                            o.id === selectedObject.id
                              ? { ...o, shapeData: { ...o.shapeData!, strokeColor: val } }
                              : o
                          );
                          setObjects(updated);
                          pushHistory(updated);
                        }
                      }}
                      className="w-4 h-4 rounded cursor-pointer bg-transparent border-0"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[#98989D]">Fill:</span>
                    <GlassSelect
                      name="shapeFillColor"
                      label="Shape fill color"
                      value={selectedObject?.shapeData?.fillColor || shapeFillColor}
                      onValueChange={(val) => {
                        if (!val) return;
                        setShapeFillColor(val);
                        if (selectedObject && selectedObject.shapeData) {
                          const updated = objects.map((o) =>
                            o.id === selectedObject.id
                              ? { ...o, shapeData: { ...o.shapeData!, fillColor: val } }
                              : o
                          );
                          setObjects(updated);
                          pushHistory(updated);
                        }
                      }}
                      className="w-44 gap-0 [&>:first-child]:sr-only"
                      options={[
                        { value: 'transparent', label: 'None (Outline)' },
                        { value: '#ffffff', label: 'White Fill' },
                        { value: '#fee2e2', label: 'Light Red' },
                        { value: '#e0e7ff', label: 'Light Blue' },
                        { value: '#fef3c7', label: 'Light Amber' },
                      ]}
                    />
                  </div>

                  {selectedObject && (
                    <GlassButton
                      type="button"
                      material="tinted"
                      size="lg"
                      icon={<Trash2 />}
                      iconPosition="start"
                      onClick={handleDeleteSelected}
                      className="bg-rose-500/12 hover:bg-rose-500/20 text-rose-700 dark:text-rose-400 font-semibold ml-auto"
                    >
                      Delete
                    </GlassButton>
                  )}
                </div>
              )}

              {/* Context: Image Selected */}
              {selectedObject?.type === 'image' && (
                <div className="flex items-center justify-between w-full">
                  <span className="text-[#1D1D1F] dark:text-[#AEAEB2] font-semibold flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-[#0A84FF]" />
                    <span>Image Object (Drag to reposition)</span>
                  </span>

                  <GlassButton
                    type="button"
                    material="tinted"
                    size="sm"
                    onClick={handleDeleteSelected}
                    className="bg-rose-500/12 hover:bg-rose-500/20 text-rose-700 dark:text-rose-400 font-semibold"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Delete Image</span>
                  </GlassButton>
                </div>
              )}
            </div>
          )}

          {/* MAIN EDITING WORKSPACE: SIDEBAR + CENTRAL CANVAS */}
          <div className="flex flex-1 min-h-[560px] max-h-[780px] overflow-hidden bg-[#0D0D0F]">
            {/* LEFT: Compact Page Thumbnail Sidebar */}
            {showThumbnails && (
              <div className="w-48 sm:w-56 bg-[#141416] border-r border-white/[0.08] flex flex-col shrink-0">
                <div className="p-3 border-b border-white/[0.08] flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#AEAEB2] flex items-center gap-1.5 tabular-nums">
                    <Layers className="w-3.5 h-3.5 text-[#0A84FF]" />
                    <span>Pages ({visiblePages.length})</span>
                  </span>

                  <button
                    type="button"
                    onClick={() => onSwitchTool('organize')}
                    title="Open in Page Organizer for batch drag & drop"
                    className="text-[10px] text-[#0A84FF] hover:text-[#409CFF] font-semibold underline flex items-center gap-0.5 cursor-pointer"
                  >
                    <span>Organizer</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </button>
                </div>

                {/* Thumbnails Scroll List */}
                <div className="flex-1 overflow-y-auto p-3 space-y-3">
                  {pageStates.map((pState, idx) => {
                    if (pState.isDeleted) return null;
                    const isActive = pState.pageIndex === currentPageIndex;
                    const thumb = pageThumbnails[pState.pageIndex];

                    return (
                      <div
                        key={pState.pageIndex}
                        onClick={() => {
                          setCurrentPageIndex(pState.pageIndex);
                          setSelectedObjectId(null);
                        }}
                        className={`group p-2 rounded-xl border transition-colors cursor-pointer relative ${
                          isActive
                            ? 'bg-[#0A84FF]/10 border-[#0A84FF]/60'
                            : 'bg-[#1C1C1E] hover:bg-white/[0.06] border-white/[0.08]'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5 text-[11px]">
                          <span className={`font-semibold tabular-nums ${isActive ? 'text-[#0A84FF]' : 'text-[#98989D]'}`}>
                            Page {idx + 1}
                          </span>
                          {pState.rotation > 0 && (
                            <span className="text-[9px] font-mono tabular-nums px-1 py-0.2 rounded bg-white/[0.08] text-[#AEAEB2]">
                              {pState.rotation}°
                            </span>
                          )}
                        </div>

                        <div className="aspect-[1/1.4] bg-white rounded-lg overflow-hidden border border-white/[0.10] flex items-center justify-center relative">
                          {thumb ? (
                            <img
                              src={thumb}
                              alt={`Thumbnail Page ${idx + 1}`}
                              className="w-full h-full object-contain"
                              style={{ transform: `rotate(${pState.rotation}deg)` }}
                            />
                          ) : (
                            <FileText className="w-8 h-8 text-zinc-400" />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* CENTER: Large PDF Page Canvas Area */}
            <div className="flex-1 flex flex-col min-w-0 bg-[#0D0D0F] relative overflow-hidden">
              {/* Top Canvas Bar: Page Navigation & Page Actions */}
              <div className="p-2.5 px-4 bg-[#141416] border-b border-white/[0.08] flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <GlassButton
                    type="button"
                    material="tinted"
                    size="sm"
                    aria-label="Toggle Thumbnails Sidebar"
                    onClick={() => setShowThumbnails(!showThumbnails)}
                    title="Toggle Thumbnails Sidebar"
                    className="bg-black/[0.05] dark:bg-white/[0.08] hover:bg-black/[0.10] dark:hover:bg-white/[0.14] text-[#1D1D1F] dark:text-[#AEAEB2]"
                  >
                    <Layers className="w-3.5 h-3.5" />
                  </GlassButton>

                  {/* Previous / Next Page */}
                  <GlassButtonGroup
                    size="sm"
                    material="tinted"
                    aria-label="Page navigation"
                    className="bg-black/[0.05] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-[#AEAEB2]"
                  >
                    <GlassButtonGroupItem
                      aria-label="Previous page"
                      disabled={currentActivePageNum <= 1}
                      onClick={() => {
                        const curIdx = visiblePages.findIndex((p) => p.pageIndex === currentPageIndex);
                        if (curIdx > 0) {
                          setCurrentPageIndex(visiblePages[curIdx - 1].pageIndex);
                          setSelectedObjectId(null);
                        }
                      }}
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </GlassButtonGroupItem>

                    <GlassButtonGroupText className="px-2 font-mono tabular-nums font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      Page {currentActivePageNum} / {visiblePages.length}
                    </GlassButtonGroupText>

                    <GlassButtonGroupItem
                      aria-label="Next page"
                      disabled={currentActivePageNum >= visiblePages.length}
                      onClick={() => {
                        const curIdx = visiblePages.findIndex((p) => p.pageIndex === currentPageIndex);
                        if (curIdx < visiblePages.length - 1) {
                          setCurrentPageIndex(visiblePages[curIdx + 1].pageIndex);
                          setSelectedObjectId(null);
                        }
                      }}
                    >
                      <ChevronRight className="w-4 h-4" />
                    </GlassButtonGroupItem>
                  </GlassButtonGroup>
                </div>

                {/* Page Level Operations */}
                <GlassButtonGroup
                  size="sm"
                  material="tinted"
                  pull={true}
                  tempo="quick"
                  aria-label="Current page actions"
                  className="bg-black/[0.05] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-[#F5F5F7]"
                >
                  <GlassButtonGroupItem
                    type="button"
                    onClick={handleRotateCurrentPage}
                    aria-label="Rotate this page 90°"
                    title="Rotate this page 90°"
                    className="font-semibold"
                  >
                    <RotateCw className="w-3.5 h-3.5 text-[#0A84FF]" />
                    <span className="hidden sm:inline">Rotate Page</span>
                  </GlassButtonGroupItem>

                  <GlassButtonGroupItem
                    type="button"
                    onClick={handleDeleteCurrentPage}
                    aria-label="Delete this page"
                    title="Delete this page"
                    className="text-rose-400 font-semibold"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                    <span className="hidden sm:inline">Delete Page</span>
                  </GlassButtonGroupItem>
                </GlassButtonGroup>
              </div>

              {/* Scrollable Center Canvas Viewport */}
              <div className="flex-1 overflow-auto p-4 sm:p-8 flex items-center justify-center relative select-none">
                <div
                  ref={canvasContainerRef}
                  onMouseDown={handleCanvasMouseDown}
                  onMouseMove={handleCanvasMouseMove}
                  onMouseUp={handleCanvasMouseUp}
                  onTouchStart={(e) => {
                    if (e.touches.length === 1) {
                      const touch = e.touches[0];
                      handleCanvasMouseDown({
                        button: 0,
                        clientX: touch.clientX,
                        clientY: touch.clientY,
                      } as any);
                    }
                  }}
                  onTouchMove={(e) => {
                    if (e.touches.length === 1) {
                      const touch = e.touches[0];
                      handleCanvasMouseMove({
                        clientX: touch.clientX,
                        clientY: touch.clientY,
                      } as any);
                    }
                  }}
                  onTouchEnd={(e) => {
                    const touch = e.changedTouches?.[0];
                    handleCanvasMouseUp(touch ? { clientX: touch.clientX, clientY: touch.clientY } : undefined);
                  }}
                  style={{
                    transform: `scale(${zoomScale})`,
                    transformOrigin: 'top center',
                    transition: 'transform 0.15s ease-out',
                    touchAction: 'none',
                  }}
                  className="relative shadow-md rounded-lg overflow-hidden bg-white border border-white/[0.10] cursor-crosshair shrink-0"
                >
                  {/* Base PDF Canvas */}
                  <canvas ref={pdfCanvasRef} className="block pointer-events-none" />

                  {/* OVERLAY INTERACTIVE OBJECTS FOR CURRENT PAGE */}
                  {objects
                    .filter((obj) => obj.pageIndex === currentPageIndex)
                    .map((obj) => {
                      const isSelected = obj.id === selectedObjectId;

                      if (obj.type === 'text' && obj.textData) {
                        return (
                          <div
                            key={obj.id}
                            onMouseDown={(e) => {
                              e.stopPropagation();
                              handleStartDragObject(e.clientX, e.clientY, obj.id);
                            }}
                            onTouchStart={(e) => {
                              e.stopPropagation();
                              if (e.touches.length === 1) {
                                handleStartDragObject(e.touches[0].clientX, e.touches[0].clientY, obj.id);
                              }
                            }}
                            style={{
                              left: `${obj.x}%`,
                              top: `${obj.y}%`,
                              fontSize: `${obj.textData.fontSize}px`,
                              fontFamily:
                                obj.textData.fontFamily === 'Courier'
                                  ? 'monospace'
                                  : obj.textData.fontFamily === 'TimesRoman'
                                  ? 'serif'
                                  : 'sans-serif',
                              fontWeight: obj.textData.bold ? 'bold' : 'normal',
                              fontStyle: obj.textData.italic ? 'italic' : 'normal',
                              color: obj.textData.color,
                              textAlign: obj.textData.align,
                              touchAction: 'none',
                            }}
                            className={`absolute select-none p-1 rounded transition-colors cursor-move ${
                              isSelected
                                ? 'ring-2 ring-[#0A84FF] bg-[#0A84FF]/10'
                                : 'hover:ring-1 hover:ring-[#0A84FF]/50'
                            }`}
                          >
                            <div
                              contentEditable
                              suppressContentEditableWarning
                              onBlur={(e) => {
                                const newText = e.currentTarget.innerText || 'Text';
                                const updated = objects.map((o) =>
                                  o.id === obj.id
                                    ? { ...o, textData: { ...o.textData!, text: newText } }
                                    : o
                                );
                                setObjects(updated);
                                pushHistory(updated);
                              }}
                              className="outline-none min-w-[50px] whitespace-pre-wrap"
                            >
                              {obj.textData.text}
                            </div>
                          </div>
                        );
                      }

                      if (obj.type === 'image' && obj.imageData) {
                        return (
                          <div
                            key={obj.id}
                            onMouseDown={(e) => {
                              e.stopPropagation();
                              handleStartDragObject(e.clientX, e.clientY, obj.id);
                            }}
                            onTouchStart={(e) => {
                              e.stopPropagation();
                              if (e.touches.length === 1) {
                                handleStartDragObject(e.touches[0].clientX, e.touches[0].clientY, obj.id);
                              }
                            }}
                            style={{
                              left: `${obj.x}%`,
                              top: `${obj.y}%`,
                              width: `${obj.width}%`,
                              height: `${obj.height}%`,
                              touchAction: 'none',
                            }}
                            className={`absolute cursor-move select-none rounded ${
                              isSelected
                                ? 'ring-2 ring-[#0A84FF]'
                                : 'hover:ring-1 hover:ring-[#0A84FF]/50'
                            }`}
                          >
                            <img
                              src={obj.imageData.dataUrl}
                              alt="Embedded Object"
                              className="w-full h-full object-contain pointer-events-none"
                            />
                          </div>
                        );
                      }

                      if (obj.type === 'shape' && obj.shapeData) {
                        const { shapeType, strokeColor, fillColor, strokeWidth } = obj.shapeData;
                        return (
                          <div
                            key={obj.id}
                            onMouseDown={(e) => {
                              e.stopPropagation();
                              handleStartDragObject(e.clientX, e.clientY, obj.id);
                            }}
                            onTouchStart={(e) => {
                              e.stopPropagation();
                              if (e.touches.length === 1) {
                                handleStartDragObject(e.touches[0].clientX, e.touches[0].clientY, obj.id);
                              }
                            }}
                            style={{
                              left: `${obj.x}%`,
                              top: `${obj.y}%`,
                              width: `${obj.width}%`,
                              height: `${obj.height}%`,
                              touchAction: 'none',
                            }}
                            className={`absolute cursor-move select-none ${
                              isSelected ? 'ring-2 ring-[#0A84FF]' : ''
                            }`}
                          >
                            {shapeType === 'rectangle' && (
                              <div
                                className="w-full h-full"
                                style={{
                                  border: `${strokeWidth}px solid ${strokeColor}`,
                                  backgroundColor: fillColor || 'transparent',
                                }}
                              />
                            )}
                            {shapeType === 'circle' && (
                              <div
                                className="w-full h-full rounded-full"
                                style={{
                                  border: `${strokeWidth}px solid ${strokeColor}`,
                                  backgroundColor: fillColor || 'transparent',
                                }}
                              />
                            )}
                            {shapeType === 'arrow' && (
                              <svg className="w-full h-full overflow-visible">
                                <line
                                  x1="0%"
                                  y1="50%"
                                  x2="100%"
                                  y2="50%"
                                  stroke={strokeColor}
                                  strokeWidth={strokeWidth}
                                  markerEnd="url(#arrowhead)"
                                />
                                <defs>
                                  <marker
                                    id="arrowhead"
                                    markerWidth="10"
                                    markerHeight="7"
                                    refX="9"
                                    refY="3.5"
                                    orient="auto"
                                  >
                                    <polygon points="0 0, 10 3.5, 0 7" fill={strokeColor} />
                                  </marker>
                                </defs>
                              </svg>
                            )}
                          </div>
                        );
                      }

                      if (obj.type === 'highlight' && obj.annotationData) {
                        return (
                          <div
                            key={obj.id}
                            style={{
                              left: `${obj.x}%`,
                              top: `${obj.y}%`,
                              width: `${obj.width}%`,
                              height: `${obj.height}%`,
                              backgroundColor: obj.annotationData.color,
                              opacity: obj.opacity ?? 0.35,
                            }}
                            className="absolute pointer-events-none mix-blend-multiply"
                          />
                        );
                      }

                      if (obj.type === 'underline' || obj.type === 'strikeout') {
                        return (
                          <div
                            key={obj.id}
                            style={{
                              left: `${obj.x}%`,
                              top: `${obj.y}%`,
                              width: `${obj.width}%`,
                              height: '2px',
                              backgroundColor: obj.annotationData?.color || '#2563eb',
                            }}
                            className="absolute pointer-events-none"
                          />
                        );
                      }

                      if (obj.type === 'draw' && obj.drawData && obj.drawData.points.length > 1) {
                        const pathString = obj.drawData.points.reduce(
                          (acc, pt, idx) => `${acc} ${idx === 0 ? 'M' : 'L'} ${pt.x}% ${pt.y}%`,
                          ''
                        );
                        return (
                          <svg
                            key={obj.id}
                            className="absolute inset-0 w-full h-full pointer-events-none"
                          >
                            <path
                              d={pathString}
                              fill="none"
                              stroke={obj.drawData.strokeColor}
                              strokeWidth={obj.drawData.strokeWidth}
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        );
                      }

                      return null;
                    })}

                  {/* LIVE DRAWING PATH PREVIEW */}
                  {isDrawing && activeTool === 'draw' && currentDrawPoints.length > 1 && (
                    <svg className="absolute inset-0 w-full h-full pointer-events-none">
                      <path
                        d={currentDrawPoints.reduce(
                          (acc, pt, idx) => `${acc} ${idx === 0 ? 'M' : 'L'} ${pt.x}% ${pt.y}%`,
                          ''
                        )}
                        fill="none"
                        stroke={drawColor}
                        strokeWidth={drawWidth}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}
                </div>
              </div>

              {/* Floating Clear Liquid Glass Dock over Live PDF Editor Canvas */}
              <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 z-30 max-w-[calc(100%-1.5rem)]">
                <GlassButtonGroup
                  aria-label="Floating editor canvas controls"
                  className="pointer-events-auto flex-wrap justify-center"
                >
                  <GlassButtonGroup
                    aria-label="Floating editor page navigation"
                    size="sm"
                    material="clear"
                    tint={0.22}
                    pull={true}
                    slack={EDITOR_GLASS_SLACK}
                    tempo="quick"
                  >
                    <GlassButtonGroupItem
                      type="button"
                      aria-label="Previous page"
                      disabled={currentActivePageNum <= 1}
                      onClick={() => {
                        const curIdx = visiblePages.findIndex((p) => p.pageIndex === currentPageIndex);
                        if (curIdx > 0) {
                          setCurrentPageIndex(visiblePages[curIdx - 1].pageIndex);
                          setSelectedObjectId(null);
                        }
                      }}
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </GlassButtonGroupItem>
                    <GlassButtonGroupText className="text-[11px] font-mono font-semibold tabular-nums !px-2">
                      {currentActivePageNum} / {visiblePages.length}
                    </GlassButtonGroupText>
                    <GlassButtonGroupItem
                      type="button"
                      aria-label="Next page"
                      disabled={currentActivePageNum >= visiblePages.length}
                      onClick={() => {
                        const curIdx = visiblePages.findIndex((p) => p.pageIndex === currentPageIndex);
                        if (curIdx < visiblePages.length - 1) {
                          setCurrentPageIndex(visiblePages[curIdx + 1].pageIndex);
                          setSelectedObjectId(null);
                        }
                      }}
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </GlassButtonGroupItem>
                  </GlassButtonGroup>

                  <GlassButtonGroup
                    aria-label="Floating editor zoom controls"
                    size="sm"
                    material="clear"
                    tint={0.22}
                    pull={true}
                    slack={EDITOR_GLASS_SLACK}
                    tempo="quick"
                  >
                    <GlassButtonGroupItem
                      type="button"
                      aria-label="Zoom out"
                      title="Zoom Out"
                      disabled={zoomScale <= 0.6}
                      onClick={() => setZoomScale((z) => Math.max(0.6, z - 0.15))}
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </GlassButtonGroupItem>
                    <GlassButtonGroupText className="text-[11px] font-mono font-semibold tabular-nums !px-2">
                      {Math.round(zoomScale * 100)}%
                    </GlassButtonGroupText>
                    <GlassButtonGroupItem
                      type="button"
                      aria-label="Zoom in"
                      title="Zoom In"
                      disabled={zoomScale >= 2.0}
                      onClick={() => setZoomScale((z) => Math.min(2.0, z + 0.15))}
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </GlassButtonGroupItem>
                  </GlassButtonGroup>

                  <GlassButtonGroup
                    aria-label="Floating editor quick actions"
                    size="sm"
                    material="clear"
                    tint={0.22}
                    pull={true}
                    slack={EDITOR_GLASS_SLACK}
                    tempo="quick"
                  >
                    <GlassButtonGroupItem
                      type="button"
                      aria-label="Toggle Thumbnails Sidebar"
                      title="Toggle Thumbnails"
                      onClick={() => setShowThumbnails(!showThumbnails)}
                    >
                      <Layers className="w-3.5 h-3.5" />
                    </GlassButtonGroupItem>
                    <GlassButtonGroupItem
                      type="button"
                      aria-label="Rotate current page 90°"
                      title="Rotate Page 90°"
                      onClick={handleRotateCurrentPage}
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                    </GlassButtonGroupItem>
                  </GlassButtonGroup>
                </GlassButtonGroup>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
