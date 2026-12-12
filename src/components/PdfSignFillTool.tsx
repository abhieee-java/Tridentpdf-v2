import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  PenTool,
  Type,
  Check,
  Calendar,
  UserCheck,
  RotateCcw,
  RotateCw,
  Trash2,
  Download,
  Upload,
  Plus,
  X,
  Sparkles,
  ShieldCheck,
  Eye,
  FileText,
  MousePointer,
  ZoomIn,
  ZoomOut,
  Maximize2,
  ChevronLeft,
  ChevronRight,
  Bold,
  Italic,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Palette,
  CheckCircle2,
  AlertTriangle,
  Layers,
  Copy,
  Undo2,
  Redo2,
  Move,
  RefreshCw,
  ArrowRight,
  Lock
} from 'lucide-react';
import confetti from 'canvas-confetti';
import * as pdfjsLib from 'pdfjs-dist';
import {
  AppTool,
  InteractiveFormFieldValue,
  SignFillElement,
  SignFillFontFamily,
  SignFillToolMode,
} from '../types';
import {
  hexToRgb,
  inspectInteractiveFormFields,
  makeImageTransparent,
  renderCheckmarkToPng,
  renderInitialsToPng,
  renderSignedAndFilledPdf,
  renderTypedSignatureToPng,
} from '../utils/signFillEngine';
import { formatFileSize, inspectPdfQuickly, triggerFileDownload, safeCloneBytes, isPdfFileOrBlob } from '../utils/pdfHelper';
import { setActiveDocument, getActiveDocument } from '../utils/activeDocumentStore';
import { revealElement, scrollToUploadArea } from '../utils/scrollHelper';
import {
  GlassButton,
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupText,
  GlassTabs,
} from '@/components/liquid-glass';
import { Checkbox } from '@/components/liquid-glass/controls/Checkbox';
import { GlassInput } from '@/components/liquid-glass/glass-input';
import { GlassSelect } from '@/components/liquid-glass/glass-select';

const SIGNFILL_GLASS_SLACK = { x: 24, y: 180, fixedWidth: true } as const;

interface PdfSignFillToolProps {
  initialPdfBytes?: Uint8Array;
  initialDocName?: string;
  onSwitchTool: (tool: AppTool) => void;
  onOpenUploader?: () => void;
  onLoadGlobalDocument?: (bytes: Uint8Array, name: string) => void;
}

export const PdfSignFillTool: React.FC<PdfSignFillToolProps> = ({
  initialPdfBytes,
  initialDocName,
  onSwitchTool,
  onOpenUploader,
  onLoadGlobalDocument,
}) => {
  // --- STATE: Document Info ---
  const [docBytes, setDocBytes] = useState<Uint8Array | null>(initialPdfBytes || null);
  const [docName, setDocName] = useState<string>(initialDocName || 'document.pdf');
  const [docSize, setDocSize] = useState<number>(initialPdfBytes?.byteLength || 0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [isLoadingDoc, setIsLoadingDoc] = useState<boolean>(false);
  const [isDigitallySigned, setIsDigitallySigned] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // --- STATE: Canvas & Rendering ---
  const [pageDataUrl, setPageDataUrl] = useState<string | null>(null);
  const [pageDimensions, setPageDimensions] = useState<{ width: number; height: number }>({
    width: 595,
    height: 842,
  });
  const [zoomScale, setZoomScale] = useState<number>(1.0);
  const [isRenderingPage, setIsRenderingPage] = useState<boolean>(false);

  // --- STATE: Interactive Form Fields & Added Elements ---
  const [elements, setElements] = useState<SignFillElement[]>([]);
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const [formFields, setFormFields] = useState<InteractiveFormFieldValue[]>([]);
  const [activeTool, setActiveTool] = useState<SignFillToolMode>('select');

  // --- STATE: Undo / Redo History ---
  const [historyStack, setHistoryStack] = useState<SignFillElement[][]>([]);
  const [redoStack, setRedoStack] = useState<SignFillElement[][]>([]);

  // --- STATE: Signature Studio Modal ---
  const [showSignatureModal, setShowSignatureModal] = useState<boolean>(false);
  const [signatureTab, setSignatureTab] = useState<'draw' | 'type' | 'upload'>('draw');
  const [savedSignatureDataUrl, setSavedSignatureDataUrl] = useState<string | null>(null);

  // Signature Draw Canvas
  const drawCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState<boolean>(false);
  const [strokeColor, setStrokeColor] = useState<string>('#0f172a');
  const [strokeWidth, setStrokeWidth] = useState<number>(2.5);
  const [drawHistory, setDrawHistory] = useState<ImageData[]>([]);

  // Signature Type
  const [typedName, setTypedName] = useState<string>('');
  const [typedStyle, setTypedStyle] = useState<'script1' | 'script2' | 'script3' | 'script4' | 'script5'>('script1');
  const [typedColor, setTypedColor] = useState<string>('#0f172a');

  // Initials Modal / Quick State
  const [initialsInput, setInitialsInput] = useState<string>('JD');

  // --- STATE: Drag & Resize Interaction ---
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [dragStartPos, setDragStartPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [activeHandle, setActiveHandle] = useState<'nw' | 'ne' | 'se' | 'sw' | 'rotate' | null>(null);
  const renderTaskRef = useRef<any>(null);

  // Clean up any pending PDF render task on unmount
  useEffect(() => {
    return () => {
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {}
        renderTaskRef.current = null;
      }
    };
  }, []);

  // --- STATE: Export ---
  const [flattenExport, setFlattenExport] = useState<boolean>(true);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportComplete, setExportComplete] = useState<boolean>(false);

  // Bring result into viewport smoothly when signing export completes
  useEffect(() => {
    if (exportComplete) {
      revealElement('#signfill-result-card', { offset: 80, onlyIfNotVisible: false, focus: true });
    }
  }, [exportComplete]);
  const [exportedPdfBytes, setExportedPdfBytes] = useState<Uint8Array | null>(null);
  const [exportedFileName, setExportedFileName] = useState<string>('');

  // Lock body scroll and listen for Escape key when Signature Studio modal is active
  useEffect(() => {
    if (!showSignatureModal) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowSignatureModal(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showSignatureModal]);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const pdfCanvasRef = useRef<HTMLDivElement | null>(null);

  // Helper to record history snapshot
  const pushHistory = useCallback(
    (newElements: SignFillElement[]) => {
      setHistoryStack((prev) => [...prev.slice(-30), elements]);
      setRedoStack([]);
      setElements(newElements);
    },
    [elements]
  );

  const handleUndo = useCallback(() => {
    if (historyStack.length === 0) return;
    const previous = historyStack[historyStack.length - 1];
    setRedoStack((prev) => [...prev, elements]);
    setHistoryStack((prev) => prev.slice(0, -1));
    setElements(previous);
    setSelectedElementId(null);
  }, [historyStack, elements]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setHistoryStack((prev) => [...prev, elements]);
    setRedoStack((prev) => prev.slice(0, -1));
    setElements(next);
    setSelectedElementId(null);
  }, [redoStack, elements]);

  // Load PDF file data
  const handleLoadPdfData = async (bytes: Uint8Array, name: string, notifyGlobal = true) => {
    setIsLoadingDoc(true);
    setErrorMessage(null);
    setExportComplete(false);
    setExportedPdfBytes(null);
    try {
      const cleanBytes = safeCloneBytes(bytes);
      const info = await inspectPdfQuickly(cleanBytes);
      setDocBytes(safeCloneBytes(cleanBytes));
      setDocName(name);
      setDocSize(cleanBytes.byteLength);
      setTotalPages(info.totalPages || 1);
      setIsDigitallySigned(Boolean(info.isDigitallySigned));
      setCurrentPage(1);
      setElements([]);
      setHistoryStack([]);
      setRedoStack([]);
      setSelectedElementId(null);

      if (notifyGlobal) {
        if (onLoadGlobalDocument) {
          onLoadGlobalDocument(safeCloneBytes(cleanBytes), name);
        } else {
          setActiveDocument(
            {
              name,
              type: 'pdf',
              pdfBytes: safeCloneBytes(cleanBytes),
              totalPages: info.totalPages || 1,
              fileSize: cleanBytes.byteLength,
            },
            []
          );
        }
      }

      // Inspect AcroForm fields if any
      const detectedFields = await inspectInteractiveFormFields(safeCloneBytes(cleanBytes));
      setFormFields(detectedFields);
    } catch (err: any) {
      setErrorMessage(`Failed to parse PDF document: ${err?.message || 'Unsupported format'}`);
    } finally {
      setIsLoadingDoc(false);
    }
  };

  // Render current page to high-DPI image
  const renderCurrentPage = useCallback(async () => {
    if (!docBytes) return;
    setIsRenderingPage(true);
    let pdf: any = null;
    try {
      const pdfJsData = safeCloneBytes(docBytes);
      const loadingTask = pdfjsLib.getDocument({
        isEvalSupported: false,
        data: pdfJsData,
        cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/standard_fonts/',
      });
      pdf = await loadingTask.promise;
      const page = await pdf.getPage(currentPage);

      // Adaptive viewport scale: prevents canvas allocation exceeding browser limits for large/blueprint pages
      const baseViewport = page.getViewport({ scale: 1.0 });
      const maxDim = Math.max(baseViewport.width, baseViewport.height);
      const targetScale = Math.min(2.0, Math.max(0.4, 2600 / Math.max(1, maxDim)));
      const viewport = page.getViewport({ scale: targetScale });

      setPageDimensions({
        width: baseViewport.width,
        height: baseViewport.height,
      });

      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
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
        setPageDataUrl(canvas.toDataURL('image/jpeg', 0.95));
        canvas.width = 0;
        canvas.height = 0;
      }
    } catch (err: any) {
      if (err?.name !== 'RenderingCancelledException') {
        console.error('Page render error:', err);
      }
    } finally {
      renderTaskRef.current = null;
      if (pdf) {
        try {
          pdf.destroy();
        } catch {}
      }
      setIsRenderingPage(false);
    }
  }, [docBytes, currentPage]);

  useEffect(() => {
    if (docBytes) {
      renderCurrentPage();
    }
  }, [docBytes, currentPage, renderCurrentPage]);

  // Reset document state
  const handleReset = useCallback(() => {
    setDocBytes(null);
    setDocName('');
    setDocSize(0);
    setTotalPages(1);
    setCurrentPage(1);
    setElements([]);
    setSelectedElementId(null);
    setFormFields([]);
    setErrorMessage(null);
    setIsDigitallySigned(false);
    setPageDataUrl(null);
    scrollToUploadArea();
  }, []);

  // Initial load if passed via props or global active store
  useEffect(() => {
    if (initialPdfBytes && initialDocName) {
      if (!docBytes || docName !== initialDocName) {
        handleLoadPdfData(initialPdfBytes, initialDocName, false);
      }
    } else if (!initialPdfBytes && docBytes) {
      handleReset();
    }
  }, [initialPdfBytes, initialDocName, docBytes, handleReset]);

  // Keyboard Shortcuts (Delete, Undo, Redo, Esc)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if user is typing in an input/textarea
      const target = e.target as HTMLElement;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedElementId) {
        e.preventDefault();
        pushHistory(elements.filter((el) => el.id !== selectedElementId));
        setSelectedElementId(null);
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'y') {
        e.preventDefault();
        handleRedo();
      } else if (e.key === 'Escape') {
        setSelectedElementId(null);
        setActiveTool('select');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedElementId, elements, pushHistory, handleUndo, handleRedo]);

  // Handle Drag & Drop File Upload
  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      if (!(await isPdfFileOrBlob(file))) {
        setErrorMessage('Please upload a valid PDF file.');
        return;
      }
      try {
        const buffer = await file.arrayBuffer();
        handleLoadPdfData(new Uint8Array(buffer), file.name);
      } catch (err: any) {
        setErrorMessage(err?.message || 'Failed to read PDF file.');
      }
    }
  };

  const handleFileInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!(await isPdfFileOrBlob(file))) {
        setErrorMessage('Please upload a valid PDF file.');
        return;
      }
      try {
        const buffer = await file.arrayBuffer();
        handleLoadPdfData(new Uint8Array(buffer), file.name);
      } catch (err: any) {
        setErrorMessage(err?.message || 'Failed to read PDF file.');
      }
    }
  };

  // Handle PDF Viewport Click to place items
  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!pdfCanvasRef.current || activeTool === 'select') return;

    const rect = pdfCanvasRef.current.getBoundingClientRect();
    const clickX = (e.clientX - rect.left) / zoomScale;
    const clickY = (e.clientY - rect.top) / zoomScale;

    // Bounds safety
    const boundedX = Math.max(10, Math.min(pageDimensions.width - 120, clickX));
    const boundedY = Math.max(10, Math.min(pageDimensions.height - 40, clickY));

    let newEl: SignFillElement | null = null;

    if (activeTool === 'text') {
      newEl = {
        id: `el-text-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        type: 'text',
        pageNumber: currentPage,
        x: boundedX,
        y: boundedY,
        width: 160,
        height: 32,
        rotation: 0,
        text: 'Type text here',
        fontSize: 14,
        fontFamily: 'Helvetica',
        fontWeight: 'normal',
        fontStyle: 'normal',
        textAlign: 'left',
        color: '#0f172a',
      };
    } else if (activeTool === 'date') {
      const today = new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
      newEl = {
        id: `el-date-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        type: 'date',
        pageNumber: currentPage,
        x: boundedX,
        y: boundedY,
        width: 140,
        height: 30,
        rotation: 0,
        text: today,
        fontSize: 13,
        fontFamily: 'Helvetica',
        fontWeight: 'normal',
        fontStyle: 'normal',
        textAlign: 'left',
        color: '#0f172a',
      };
    } else if (activeTool === 'check') {
      const checkPng = renderCheckmarkToPng('#10b981');
      newEl = {
        id: `el-check-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        type: 'check',
        pageNumber: currentPage,
        x: boundedX,
        y: boundedY,
        width: 26,
        height: 26,
        rotation: 0,
        imageDataUrl: checkPng,
        fontSize: 22,
        color: '#10b981',
      };
    } else if (activeTool === 'initials') {
      const initialsPng = renderInitialsToPng(initialsInput || 'JD', '#0f172a');
      newEl = {
        id: `el-initials-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        type: 'initials',
        pageNumber: currentPage,
        x: boundedX,
        y: boundedY,
        width: 70,
        height: 40,
        rotation: 0,
        text: (initialsInput || 'JD').toUpperCase(),
        imageDataUrl: initialsPng,
        fontSize: 22,
        fontFamily: 'Signature',
        color: '#0f172a',
      };
    } else if (activeTool === 'signature') {
      if (savedSignatureDataUrl) {
        newEl = {
          id: `el-sig-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
          type: 'signature',
          pageNumber: currentPage,
          x: boundedX,
          y: boundedY,
          width: 180,
          height: 65,
          rotation: 0,
          imageDataUrl: savedSignatureDataUrl,
          opacity: 1,
        };
      } else {
        setShowSignatureModal(true);
        return;
      }
    }

    if (newEl) {
      pushHistory([...elements, newEl]);
      setSelectedElementId(newEl.id);
      setActiveTool('select');
    }
  };

  // Helper for Updating Selected Element Properties
  const updateSelectedElement = (updates: Partial<SignFillElement>) => {
    if (!selectedElementId) return;
    const next = elements.map((el) => {
      if (el.id === selectedElementId) {
        return { ...el, ...updates };
      }
      return el;
    });
    pushHistory(next);
  };

  const selectedElement = elements.find((el) => el.id === selectedElementId);

  // --- DRAW SIGNATURE CANVAS LOGIC ---
  const initDrawCanvas = () => {
    if (!drawCanvasRef.current) return;
    const canvas = drawCanvasRef.current;
    canvas.width = 600;
    canvas.height = 240;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setDrawHistory([]);
  };

  useEffect(() => {
    if (showSignatureModal && signatureTab === 'draw') {
      setTimeout(() => initDrawCanvas(), 50);
    }
  }, [showSignatureModal, signatureTab]);

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!drawCanvasRef.current) return;
    setIsDrawing(true);
    const canvas = drawCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Save snapshot to undo history
    const snap = ctx.getImageData(0, 0, canvas.width, canvas.height);
    setDrawHistory((prev) => [...prev.slice(-20), snap]);

    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;

    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = strokeWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  };

  const drawMove = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !drawCanvasRef.current) return;
    const canvas = drawCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;

    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
  };

  const handleClearDraw = () => {
    if (!drawCanvasRef.current) return;
    const ctx = drawCanvasRef.current.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, drawCanvasRef.current.width, drawCanvasRef.current.height);
    setDrawHistory([]);
  };

  const handleUndoDraw = () => {
    if (!drawCanvasRef.current || drawHistory.length === 0) return;
    const ctx = drawCanvasRef.current.getContext('2d');
    if (!ctx) return;
    const prevSnap = drawHistory[drawHistory.length - 1];
    ctx.putImageData(prevSnap, 0, 0);
    setDrawHistory((prev) => prev.slice(0, -1));
  };

  // Uploaded signature file handling
  const handleSignatureUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = async (ev) => {
        if (typeof ev.target?.result === 'string') {
          const rawUrl = ev.target.result;
          // Auto remove solid white background for clean transparent placement
          const transparentUrl = await makeImageTransparent(rawUrl, 220);
          applySignatureResult(transparentUrl);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // Apply Signature from Modal
  const handleApplySignatureModal = () => {
    let finalDataUrl: string | null = null;
    if (signatureTab === 'draw') {
      if (drawCanvasRef.current) {
        finalDataUrl = drawCanvasRef.current.toDataURL('image/png');
      }
    } else if (signatureTab === 'type') {
      finalDataUrl = renderTypedSignatureToPng(typedName || 'Jane Doe', typedStyle, typedColor);
    }
    if (finalDataUrl) {
      applySignatureResult(finalDataUrl);
    }
  };

  const applySignatureResult = (sigUrl: string) => {
    setSavedSignatureDataUrl(sigUrl);
    setShowSignatureModal(false);

    // If an existing signature was selected, update its image
    if (selectedElement && selectedElement.type === 'signature') {
      updateSelectedElement({ imageDataUrl: sigUrl });
    } else {
      // Place new signature at center of current page
      const newSig: SignFillElement = {
        id: `el-sig-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        type: 'signature',
        pageNumber: currentPage,
        x: Math.max(20, pageDimensions.width / 2 - 90),
        y: Math.max(20, pageDimensions.height / 2 - 35),
        width: 180,
        height: 65,
        rotation: 0,
        imageDataUrl: sigUrl,
        opacity: 1,
      };
      pushHistory([...elements, newSig]);
      setSelectedElementId(newSig.id);
    }
    setActiveTool('select');
  };

  // --- EXPORT SIGNED PDF ---
  const handleExportSignedPdf = async () => {
    if (!docBytes) return;
    setIsExporting(true);
    setErrorMessage(null);
    try {
      const cleanBaseName = docName.replace(/\.pdf$/i, '');
      const signedFileName = `${cleanBaseName}-signed.pdf`;

      const signedBytes = await renderSignedAndFilledPdf(
        docBytes,
        elements,
        formFields,
        { flatten: flattenExport, downloadFileName: signedFileName }
      );

      setExportedPdfBytes(signedBytes);
      setExportedFileName(signedFileName);
      setExportComplete(true);

      // Trigger automatic immediate download
      triggerFileDownload(signedBytes, signedFileName, 'application/pdf');

      try {
        confetti({
          particleCount: 75,
          spread: 70,
          origin: { y: 0.6 },
        });
      } catch {}
    } catch (err: any) {
      setErrorMessage(`Export failed: ${err?.message || 'Error generating PDF'}`);
    } finally {
      setIsExporting(false);
    }
  };

  // Drag element handler
  const startDragElement = (clientX: number, clientY: number, elId: string) => {
    setSelectedElementId(elId);
    setIsDragging(true);
    setDragStartPos({ x: clientX, y: clientY });
  };

  const handleElementMouseDown = (e: React.MouseEvent, elId: string) => {
    e.stopPropagation();
    startDragElement(e.clientX, e.clientY, elId);
  };

  const handleElementTouchStart = (e: React.TouchEvent, elId: string) => {
    e.stopPropagation();
    if (e.touches.length === 1) {
      startDragElement(e.touches[0].clientX, e.touches[0].clientY, elId);
    }
  };

  const updateDragMove = (clientX: number, clientY: number) => {
    if (!isDragging || !selectedElementId) return;

    const dx = (clientX - dragStartPos.x) / zoomScale;
    const dy = (clientY - dragStartPos.y) / zoomScale;

    setElements((prev) =>
      prev.map((el) => {
        if (el.id === selectedElementId) {
          return {
            ...el,
            x: Math.max(0, Math.min(pageDimensions.width - el.width, el.x + dx)),
            y: Math.max(0, Math.min(pageDimensions.height - el.height, el.y + dy)),
          };
        }
        return el;
      })
    );
    setDragStartPos({ x: clientX, y: clientY });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    updateDragMove(e.clientX, e.clientY);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (isDragging && e.touches.length === 1) {
      updateDragMove(e.touches[0].clientX, e.touches[0].clientY);
    }
  };

  const handleMouseUp = () => {
    if (isDragging) {
      setIsDragging(false);
      setHistoryStack((prev) => [...prev.slice(-30), elements]);
    }
  };

  // Page navigation
  const goToNextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage((prev) => prev + 1);
      setSelectedElementId(null);
    }
  };

  const goToPrevPage = () => {
    if (currentPage > 1) {
      setCurrentPage((prev) => prev - 1);
      setSelectedElementId(null);
    }
  };

  // Current page elements
  const currentPageElements = elements.filter((el) => el.pageNumber === currentPage);

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleMouseUp}
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6"
    >
      {/* HEADER SECTION */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-black/[0.08] dark:border-white/[0.08] pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 border border-[#0071E3]/20 dark:border-[#0A84FF]/25 text-[#0071E3] dark:text-[#0A84FF] flex items-center justify-center">
              <PenTool className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7] tracking-tight">PDF Sign & Fill</h1>
              <p className="text-xs text-zinc-500 dark:text-[#98989D]">Fill, sign and complete PDF documents.</p>
            </div>
          </div>
        </div>
      </div>

      {/* ERROR BANNER */}
      {errorMessage && (
        <div className="p-4 rounded-2xl bg-rose-500/12 border border-rose-500/25 text-rose-200 text-xs flex items-center justify-between animate-fadeIn">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{errorMessage}</span>
          </div>
          <GlassButton
            type="button"
            size="sm"
            material="tinted"
            aria-label="Dismiss error"
            onClick={() => setErrorMessage(null)}
            className="bg-rose-500/15 hover:bg-rose-500/25 text-rose-200"
          >
            <X className="w-3.5 h-3.5" />
          </GlassButton>
        </div>
      )}

      {/* UPLOAD ZONE / DOCUMENT METADATA */}
      {!docBytes ? (
        <div data-upload-area="true" className="space-y-4">
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            className="border border-dashed border-black/[0.14] dark:border-white/[0.14] hover:border-[#0071E3] dark:hover:border-[#0A84FF]/60 bg-white dark:bg-[#1C1C1E]/80 rounded-3xl p-10 text-center transition-all flex flex-col items-center justify-center gap-4 cursor-pointer group shadow-xs"
          >
            <div className="w-16 h-16 rounded-2xl bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 text-[#0071E3] dark:text-[#0A84FF] flex items-center justify-center group-hover:scale-105 transition-transform">
              <PenTool className="w-8 h-8" />
            </div>

            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-[#1D1D1F] dark:text-white group-hover:text-[#0071E3] dark:group-hover:text-[#0A84FF] transition-colors">
                Drop your PDF here to Sign & Fill
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm">
                Supports interactive form filling, draw/type/upload signatures, custom text, dates, checkmarks & initials.
              </p>
            </div>

            <GlassButton
              asChild
              size="md"
              material="tinted"
              className="bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#2E96FF] text-white font-semibold cursor-pointer"
            >
              <label>
                <Upload className="w-4 h-4" />
                <span>Choose PDF File</span>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  onChange={handleFileInput}
                />
              </label>
            </GlassButton>
          </div>
        </div>
      ) : (
        /* ACTIVE DOCUMENT WORKSPACE */
        <div className="space-y-4">
          {/* Metadata Banner */}
          <div className="p-3.5 rounded-2xl bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 border border-[#0071E3]/20 dark:border-[#0A84FF]/25 text-[#0071E3] dark:text-[#0A84FF] flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate max-w-xs sm:max-w-md">{docName}</p>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-500 dark:text-[#98989D] tabular-nums">
                  <span>{formatFileSize(docSize)} • {totalPages} page{totalPages === 1 ? '' : 's'}</span>
                  {formFields.length > 0 && <span>• {formFields.length} interactive fields detected</span>}
                  {isDigitallySigned && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/12 text-amber-600 dark:text-amber-400 border border-amber-500/25">
                      <Lock className="w-3 h-3" />
                      Digitally Signed (DSC)
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <GlassButton
                asChild
                size="sm"
                material="tinted"
                className="bg-black/[0.05] hover:bg-black/[0.08] dark:bg-white/[0.08] dark:hover:bg-white/[0.12] text-zinc-700 dark:text-zinc-200 font-semibold cursor-pointer"
              >
                <label>
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Replace PDF</span>
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    className="hidden"
                    onChange={handleFileInput}
                  />
                </label>
              </GlassButton>
              <GlassButton
                type="button"
                size="sm"
                material="tinted"
                onClick={onOpenUploader || (() => {
                  setDocBytes(null);
                  setElements([]);
                  setSelectedElementId(null);
                  scrollToUploadArea();
                })}
                className="bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 font-semibold"
                title="Switch document or select another file"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                <span>Change File</span>
              </GlassButton>
            </div>
          </div>

          {isDigitallySigned && (
            <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-3">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-200/90 leading-relaxed">
                <strong className="text-amber-300 font-semibold block mb-0.5">Digitally Signed PDF</strong>
                Editing or stamping this file will break its existing digital signature.
              </div>
            </div>
          )}

          {/* COMPACT TOOLBAR */}
          <div className="p-2.5 rounded-2xl bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] shadow-xs flex flex-wrap items-center justify-between gap-2">
            {/* Left: Primary Element Placement Tools */}
            <div className="flex items-center gap-2 flex-wrap">
              <GlassButton
                type="button"
                size="sm"
                material="tinted"
                onClick={() => setActiveTool('select')}
                className={
                  activeTool === 'select'
                    ? 'bg-[#0071E3] dark:bg-[#0A84FF] text-white font-semibold'
                    : 'bg-black/[0.04] hover:bg-black/[0.08] dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-zinc-700 dark:text-zinc-300 font-semibold'
                }
              >
                <MousePointer className="w-3.5 h-3.5" />
                <span>Select</span>
              </GlassButton>

              <GlassButton
                type="button"
                size="sm"
                material="tinted"
                onClick={() => setActiveTool('text')}
                className={
                  activeTool === 'text'
                    ? 'bg-[#0071E3] dark:bg-[#0A84FF] text-white font-semibold'
                    : 'bg-black/[0.04] hover:bg-black/[0.08] dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-zinc-700 dark:text-zinc-300 font-semibold'
                }
              >
                <Type className="w-3.5 h-3.5" />
                <span>Text</span>
              </GlassButton>

              <GlassButton
                type="button"
                size="sm"
                material="tinted"
                onClick={() => setActiveTool('check')}
                className={
                  activeTool === 'check'
                    ? 'bg-[#0071E3] dark:bg-[#0A84FF] text-white font-semibold'
                    : 'bg-black/[0.04] hover:bg-black/[0.08] dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-zinc-700 dark:text-zinc-300 font-semibold'
                }
              >
                <Check className="w-3.5 h-3.5" />
                <span>Check</span>
              </GlassButton>

              <GlassButton
                type="button"
                size="sm"
                material="tinted"
                onClick={() => setActiveTool('date')}
                className={
                  activeTool === 'date'
                    ? 'bg-[#0071E3] dark:bg-[#0A84FF] text-white font-semibold'
                    : 'bg-black/[0.04] hover:bg-black/[0.08] dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-zinc-700 dark:text-zinc-300 font-semibold'
                }
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Date</span>
              </GlassButton>

              <GlassButton
                type="button"
                size="sm"
                material="tinted"
                onClick={() => setActiveTool('initials')}
                className={
                  activeTool === 'initials'
                    ? 'bg-[#0071E3] dark:bg-[#0A84FF] text-white font-semibold'
                    : 'bg-black/[0.04] hover:bg-black/[0.08] dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-zinc-700 dark:text-zinc-300 font-semibold'
                }
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Initials</span>
              </GlassButton>

              <GlassButton
                type="button"
                size="sm"
                material="tinted"
                onClick={() => {
                  if (savedSignatureDataUrl) {
                    setActiveTool('signature');
                  } else {
                    setShowSignatureModal(true);
                  }
                }}
                className={
                  activeTool === 'signature'
                    ? 'bg-[#0071E3] dark:bg-[#0A84FF] text-white font-semibold'
                    : 'bg-[#0071E3]/10 hover:bg-[#0071E3]/20 dark:bg-[#0A84FF]/15 dark:hover:bg-[#0A84FF]/25 text-[#0071E3] dark:text-[#0A84FF] font-semibold'
                }
              >
                <PenTool className="w-3.5 h-3.5" />
                <span>Signature</span>
              </GlassButton>

              {savedSignatureDataUrl && (
                <GlassButton
                  type="button"
                  size="sm"
                  material="tinted"
                  onClick={() => setShowSignatureModal(true)}
                  className="bg-black/[0.04] hover:bg-black/[0.08] dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-zinc-700 dark:text-zinc-300 font-semibold"
                  title="Change / Redraw Signature"
                >
                  Change Sig
                </GlassButton>
              )}
            </div>

            {/* Right: History & Zoom & Page navigation */}
            <div className="flex items-center gap-2 flex-wrap">
              {/* Undo / Redo */}
              <GlassButtonGroup size="sm" aria-label="Edit history">
                <GlassButtonGroupItem
                  aria-label="Undo"
                  disabled={historyStack.length === 0}
                  onClick={handleUndo}
                  title="Undo (Ctrl+Z)"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                </GlassButtonGroupItem>
                <GlassButtonGroupItem
                  aria-label="Redo"
                  disabled={redoStack.length === 0}
                  onClick={handleRedo}
                  title="Redo (Ctrl+Y)"
                >
                  <Redo2 className="w-3.5 h-3.5" />
                </GlassButtonGroupItem>
              </GlassButtonGroup>

              {/* Page Selector */}
              <GlassButtonGroup size="sm" aria-label="Page navigation">
                <GlassButtonGroupItem
                  aria-label="Previous page"
                  disabled={currentPage <= 1}
                  onClick={goToPrevPage}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </GlassButtonGroupItem>
                <GlassButtonGroupText className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] tabular-nums">
                  {currentPage} / {totalPages}
                </GlassButtonGroupText>
                <GlassButtonGroupItem
                  aria-label="Next page"
                  disabled={currentPage >= totalPages}
                  onClick={goToNextPage}
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </GlassButtonGroupItem>
              </GlassButtonGroup>

              {/* Zoom Controls */}
              <GlassButtonGroup size="sm" aria-label="Zoom controls">
                <GlassButtonGroupItem
                  aria-label="Zoom out"
                  onClick={() => setZoomScale((prev) => Math.max(0.6, Number((prev - 0.15).toFixed(2))))}
                  title="Zoom Out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </GlassButtonGroupItem>
                <GlassButtonGroupText className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] tabular-nums">
                  {Math.round(zoomScale * 100)}%
                </GlassButtonGroupText>
                <GlassButtonGroupItem
                  aria-label="Zoom in"
                  onClick={() => setZoomScale((prev) => Math.min(2.0, Number((prev + 0.15).toFixed(2))))}
                  title="Zoom In"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </GlassButtonGroupItem>
                <GlassButtonGroupItem
                  onClick={() => setZoomScale(1.0)}
                  title="Fit Width (100%)"
                >
                  Fit
                </GlassButtonGroupItem>
              </GlassButtonGroup>
            </div>
          </div>

          {/* CONTEXTUAL CONTROLS PANEL (ONLY SHOWS WHEN AN ELEMENT IS SELECTED) */}
          {selectedElement && (
            <div className="p-3 rounded-2xl bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] shadow-xs flex flex-wrap items-center justify-between gap-3 text-xs animate-fadeIn">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#0071E3] dark:text-[#0A84FF] bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 px-2 py-0.5 rounded-md">
                  {selectedElement.type} Selected
                </span>

                {/* Text / Date / Initials Specific Controls */}
                {(selectedElement.type === 'text' ||
                  selectedElement.type === 'date' ||
                  selectedElement.type === 'initials') && (
                  <>
                    {/* Font Size */}
                    <div className="flex items-center gap-1.5 bg-black/[0.04] dark:bg-[#141416] rounded-lg px-2 py-1 border border-black/[0.08] dark:border-white/[0.08]">
                      <span className="text-[10px] text-zinc-500 dark:text-[#98989D]">Size</span>
                      <input
                        type="number"
                        min="8"
                        max="72"
                        value={selectedElement.fontSize || 14}
                        onChange={(e) => updateSelectedElement({ fontSize: Number(e.target.value) })}
                        className="w-12 bg-transparent text-[#1D1D1F] dark:text-[#F5F5F7] font-semibold text-xs tabular-nums focus:outline-none"
                      />
                    </div>

                    {/* Font Family */}
                    <GlassSelect
                      label={<span className="sr-only">Font Family</span>}
                      value={selectedElement.fontFamily || 'Helvetica'}
                      onValueChange={(val) =>
                        val && updateSelectedElement({ fontFamily: val as SignFillFontFamily })
                      }
                      className="w-48"
                      options={[
                        { value: 'Helvetica', label: 'Helvetica (Clean)' },
                        { value: 'Times', label: 'Times Roman (Serif)' },
                        { value: 'Courier', label: 'Courier (Typewriter)' },
                        { value: 'Signature', label: 'Script / Cursive' },
                      ]}
                    />

                    {/* Bold & Italic Toggles */}
                    <GlassButtonGroup size="sm" aria-label="Text formatting">
                      <GlassButtonGroupItem
                        aria-label="Bold"
                        aria-pressed={selectedElement.fontWeight === 'bold'}
                        onClick={() =>
                          updateSelectedElement({
                            fontWeight: selectedElement.fontWeight === 'bold' ? 'normal' : 'bold',
                          })
                        }
                        className={
                          selectedElement.fontWeight === 'bold'
                            ? 'bg-[#0071E3]/20 dark:bg-[#0A84FF]/25 text-[#0071E3] dark:text-[#0A84FF]'
                            : ''
                        }
                        title="Bold"
                      >
                        <Bold className="w-3.5 h-3.5" />
                      </GlassButtonGroupItem>
                      <GlassButtonGroupItem
                        aria-label="Italic"
                        aria-pressed={selectedElement.fontStyle === 'italic'}
                        onClick={() =>
                          updateSelectedElement({
                            fontStyle: selectedElement.fontStyle === 'italic' ? 'normal' : 'italic',
                          })
                        }
                        className={
                          selectedElement.fontStyle === 'italic'
                            ? 'bg-[#0071E3]/20 dark:bg-[#0A84FF]/25 text-[#0071E3] dark:text-[#0A84FF]'
                            : ''
                        }
                        title="Italic"
                      >
                        <Italic className="w-3.5 h-3.5" />
                      </GlassButtonGroupItem>
                    </GlassButtonGroup>

                    {/* Text Color Picker */}
                    <div className="flex items-center gap-1 bg-black/[0.04] dark:bg-[#141416] rounded-lg px-2 py-1 border border-black/[0.08] dark:border-white/[0.08]">
                      {['#0f172a', '#1e3a8a', '#b91c1c', '#047857', '#ffffff'].map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => updateSelectedElement({ color: c })}
                          style={{ backgroundColor: c }}
                          className={`w-4 h-4 rounded-full border ${
                            selectedElement.color === c ? 'ring-2 ring-[#0071E3] dark:ring-[#0A84FF] scale-110 border-white/40' : 'border-black/20 dark:border-white/[0.18]'
                          }`}
                        />
                      ))}
                    </div>
                  </>
                )}

                {/* Date Specific: Today Quick Button */}
                {selectedElement.type === 'date' && (
                  <GlassButton
                    type="button"
                    size="sm"
                    material="tinted"
                    onClick={() => {
                      const today = new Date().toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      });
                      updateSelectedElement({ text: today });
                    }}
                    className="bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 text-[#0071E3] dark:text-[#0A84FF] font-semibold hover:bg-[#0071E3]/20 dark:hover:bg-[#0A84FF]/25"
                  >
                    Today
                  </GlassButton>
                )}

                {/* Checkmark Specific: Color selector */}
                {selectedElement.type === 'check' && (
                  <div className="flex items-center gap-1.5 bg-black/[0.04] dark:bg-[#141416] rounded-lg px-2 py-1 border border-black/[0.08] dark:border-white/[0.08]">
                    <span className="text-[10px] text-zinc-500 dark:text-[#98989D]">Color</span>
                    {['#10b981', '#0f172a', '#2563eb', '#ef4444'].map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => {
                          const newCheckPng = renderCheckmarkToPng(c);
                          updateSelectedElement({ color: c, imageDataUrl: newCheckPng });
                        }}
                        style={{ backgroundColor: c }}
                        className={`w-4 h-4 rounded-full border ${
                          selectedElement.color === c ? 'ring-2 ring-[#0071E3] dark:ring-[#0A84FF] scale-110 border-white/40' : 'border-black/20 dark:border-white/[0.18]'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Duplicate & Delete Actions */}
              <div className="flex items-center gap-2">
                <GlassButton
                  type="button"
                  size="sm"
                  material="tinted"
                  onClick={() => {
                    const clone: SignFillElement = {
                      ...selectedElement,
                      id: `el-dup-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
                      x: selectedElement.x + 20,
                      y: selectedElement.y + 20,
                    };
                    pushHistory([...elements, clone]);
                    setSelectedElementId(clone.id);
                  }}
                  className="bg-black/[0.05] hover:bg-black/[0.08] dark:bg-white/[0.08] dark:hover:bg-white/[0.12] text-zinc-700 dark:text-[#F5F5F7] font-semibold"
                  title="Duplicate Element"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Duplicate</span>
                </GlassButton>
                <GlassButton
                  type="button"
                  size="sm"
                  material="tinted"
                  onClick={() => {
                    pushHistory(elements.filter((el) => el.id !== selectedElement.id));
                    setSelectedElementId(null);
                  }}
                  className="bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 font-semibold"
                  title="Delete Element (Del)"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </GlassButton>
              </div>
            </div>
          )}

          {/* MAIN PDF CANVAS WORKSPACE */}
          <div className="relative w-full">
          <div className="w-full overflow-auto p-4 sm:p-8 pb-20 bg-zinc-100 dark:bg-[#0D0D0F] rounded-3xl border border-black/[0.08] dark:border-white/[0.08] flex items-center justify-center min-h-[600px] relative">
            {isRenderingPage && (
              <div className="absolute inset-0 z-20 bg-black/50 backdrop-blur-xs flex items-center justify-center">
                <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] text-[#0071E3] dark:text-[#0A84FF] text-xs font-semibold tabular-nums shadow-xs">
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Rendering Page {currentPage}...</span>
                </div>
              </div>
            )}

            <div
              ref={pdfCanvasRef}
              onClick={handleCanvasClick}
              style={{
                width: `${pageDimensions.width * zoomScale}px`,
                height: `${pageDimensions.height * zoomScale}px`,
                cursor: activeTool === 'select' ? 'default' : 'crosshair',
              }}
              className="relative bg-white shadow-md transition-all select-none origin-top"
            >
              {/* Rendered Background Page Image */}
              {pageDataUrl && (
                <img
                  src={pageDataUrl}
                  alt={`Page ${currentPage}`}
                  className="w-full h-full object-contain pointer-events-none"
                  draggable={false}
                />
              )}

              {/* OVERLAY: Interactive Native Form Fields (if present in PDF) */}
              {formFields.map((field) => (
                <div
                  key={field.id}
                  className="absolute pointer-events-auto"
                  style={{
                    display: 'none', // Handled via interactive form sync
                  }}
                />
              ))}

              {/* OVERLAY: Placed Sign & Fill Elements on Current Page */}
              {currentPageElements.map((el) => {
                const isSelected = el.id === selectedElementId;
                return (
                  <div
                    key={el.id}
                    onMouseDown={(e) => handleElementMouseDown(e, el.id)}
                    onTouchStart={(e) => handleElementTouchStart(e, el.id)}
                    style={{
                      left: `${el.x * zoomScale}px`,
                      top: `${el.y * zoomScale}px`,
                      width: `${el.width * zoomScale}px`,
                      height: `${el.height * zoomScale}px`,
                      transform: `rotate(${el.rotation || 0}deg)`,
                      opacity: el.opacity ?? 1,
                      touchAction: 'none',
                    }}
                    className={`absolute cursor-move flex items-center transition-shadow group ${
                      isSelected
                        ? 'ring-2 ring-[#0A84FF] bg-[#0A84FF]/10 shadow-sm rounded-xs z-30'
                        : 'hover:ring-1 hover:ring-[#0A84FF]/50 z-10'
                    }`}
                  >
                    {/* Content Rendering by Element Type */}
                    {el.type === 'text' || el.type === 'date' ? (
                      <input
                        type="text"
                        value={el.text || ''}
                        onChange={(e) => updateSelectedElement({ text: e.target.value })}
                        onFocus={() => setSelectedElementId(el.id)}
                        style={{
                          fontSize: `${(el.fontSize || 14) * zoomScale}px`,
                          fontFamily:
                            el.fontFamily === 'Times'
                              ? 'Times New Roman, serif'
                              : el.fontFamily === 'Courier'
                              ? 'Courier New, monospace'
                              : 'Helvetica, Arial, sans-serif',
                          fontWeight: el.fontWeight || 'normal',
                          fontStyle: el.fontStyle || 'normal',
                          color: el.color || '#0f172a',
                          textAlign: el.textAlign || 'left',
                        }}
                        className="w-full h-full bg-transparent border-none outline-none px-1 leading-none truncate"
                      />
                    ) : el.type === 'check' ? (
                      el.imageDataUrl ? (
                        <img
                          src={el.imageDataUrl}
                          alt="Check"
                          className="w-full h-full object-contain pointer-events-none"
                          draggable={false}
                        />
                      ) : (
                        <span
                          style={{
                            fontSize: `${(el.fontSize || 22) * zoomScale}px`,
                            color: el.color || '#10b981',
                          }}
                          className="font-bold select-none leading-none mx-auto"
                        >
                          ✓
                        </span>
                      )
                    ) : el.type === 'initials' ? (
                      el.imageDataUrl ? (
                        <img
                          src={el.imageDataUrl}
                          alt="Initials"
                          className="w-full h-full object-contain pointer-events-none"
                          draggable={false}
                        />
                      ) : (
                        <span
                          style={{
                            fontSize: `${(el.fontSize || 20) * zoomScale}px`,
                            color: el.color || '#0f172a',
                          }}
                          className="font-serif italic font-bold select-none leading-none mx-auto"
                        >
                          {el.text}
                        </span>
                      )
                    ) : el.type === 'signature' ? (
                      el.imageDataUrl && (
                        <img
                          src={el.imageDataUrl}
                          alt="Signature"
                          className="w-full h-full object-contain pointer-events-none"
                          draggable={false}
                        />
                      )
                    ) : null}

                    {/* Resize Corner Handles when Selected */}
                    {isSelected && (
                      <>
                        <div className="absolute -top-1 -left-1 w-2.5 h-2.5 bg-[#0A84FF] border border-white rounded-full shadow-xs cursor-nwse-resize" />
                        <div className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-[#0A84FF] border border-white rounded-full shadow-xs cursor-nesw-resize" />
                        <div className="absolute -bottom-1 -left-1 w-2.5 h-2.5 bg-[#0A84FF] border border-white rounded-full shadow-xs cursor-nesw-resize" />
                        <div className="absolute -bottom-1 -right-1 w-2.5 h-2.5 bg-[#0A84FF] border border-white rounded-full shadow-xs cursor-nwse-resize" />
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Floating Clear Liquid Glass Dock over Live Fill & Sign PDF Canvas */}
          <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 z-30 max-w-[calc(100%-1.5rem)]">
            <GlassButtonGroup
              aria-label="Floating sign and fill canvas controls"
              className="pointer-events-auto flex-wrap justify-center"
            >
              <GlassButtonGroup
                aria-label="Floating page navigation"
                size="sm"
                material="clear"
                tint={0.22}
                pull={true}
                slack={SIGNFILL_GLASS_SLACK}
                tempo="quick"
              >
                <GlassButtonGroupItem
                  type="button"
                  aria-label="Previous page"
                  disabled={currentPage <= 1}
                  onClick={goToPrevPage}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </GlassButtonGroupItem>
                <GlassButtonGroupText className="text-[11px] font-mono font-semibold tabular-nums !px-2">
                  {currentPage} / {totalPages}
                </GlassButtonGroupText>
                <GlassButtonGroupItem
                  type="button"
                  aria-label="Next page"
                  disabled={currentPage >= totalPages}
                  onClick={goToNextPage}
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </GlassButtonGroupItem>
              </GlassButtonGroup>

              <GlassButtonGroup
                aria-label="Floating zoom controls"
                size="sm"
                material="clear"
                tint={0.22}
                pull={true}
                slack={SIGNFILL_GLASS_SLACK}
                tempo="quick"
              >
                <GlassButtonGroupItem
                  type="button"
                  aria-label="Zoom out"
                  title="Zoom Out"
                  onClick={() => setZoomScale((prev) => Math.max(0.6, Number((prev - 0.15).toFixed(2))))}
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
                  onClick={() => setZoomScale((prev) => Math.min(2.0, Number((prev + 0.15).toFixed(2))))}
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </GlassButtonGroupItem>
                <GlassButtonGroupItem
                  type="button"
                  aria-label="Reset zoom to 100%"
                  title="Fit Width (100%)"
                  onClick={() => setZoomScale(1.0)}
                >
                  Fit
                </GlassButtonGroupItem>
              </GlassButtonGroup>
            </GlassButtonGroup>
          </div>
          </div>

          {/* EXPORT ACTION FOOTER BAR */}
          <div className="p-4 rounded-3xl bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              {/* Optional Flatten Toggle */}
              <Checkbox
                size="sm"
                color="#0A84FF"
                checked={flattenExport}
                onChange={setFlattenExport}
                label="Lock annotations before download (cannot be edited later)"
              />
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto">
              <GlassButton
                type="button"
                size="lg"
                material="tinted"
                onClick={handleExportSignedPdf}
                disabled={isExporting}
                className="w-full sm:w-auto bg-[#0A84FF] hover:bg-[#2E96FF] text-white font-semibold"
              >
                {isExporting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-white" />
                    <span>Generating Signed PDF...</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4 text-white" />
                    <span>Download Signed PDF</span>
                  </>
                )}
              </GlassButton>
            </div>
          </div>

          {/* SUCCESS RESULT MODAL / BANNER */}
          {exportComplete && (
            <div
              id="signfill-result-card"
              data-result-area="true"
              className="p-5 rounded-3xl bg-white dark:bg-[#1C1C1E] border border-emerald-500/30 flex flex-col sm:flex-row items-center justify-between gap-4 animate-fadeIn shadow-xs"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-[#1D1D1F] dark:text-white">✓ PDF Ready</h4>
                  <p className="text-xs text-zinc-600 dark:text-zinc-300">
                    {exportedFileName} • {totalPages} page{totalPages === 1 ? '' : 's'} with signatures & filled fields
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <GlassButton
                  type="button"
                  size="md"
                  material="tinted"
                  onClick={() => {
                    if (exportedPdfBytes) {
                      triggerFileDownload(exportedPdfBytes, exportedFileName, 'application/pdf');
                    }
                  }}
                  className="bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#2E96FF] text-white font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PDF</span>
                </GlassButton>
                <GlassButton
                  type="button"
                  size="md"
                  material="tinted"
                  onClick={() => {
                    setDocBytes(null);
                    setElements([]);
                    setExportComplete(false);
                    scrollToUploadArea();
                  }}
                  className="bg-black/[0.05] hover:bg-black/[0.08] dark:bg-white/[0.08] dark:hover:bg-white/[0.12] text-zinc-700 dark:text-zinc-200 font-semibold"
                >
                  Sign Another
                </GlassButton>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SIGNATURE STUDIO MODAL (Draw, Type, Upload) */}
      {showSignatureModal && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Create Signature"
          className="fixed inset-0 z-[9999] bg-black/60 dark:bg-black/80 backdrop-blur-md flex items-center justify-center p-3 xs:p-4 overflow-y-auto animate-backdrop-in"
          onClick={() => setShowSignatureModal(false)}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            width: '100vw',
            height: '100vh',
            zIndex: 9999,
            margin: 0,
          }}
        >
          <div
            className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl xs:rounded-3xl max-w-xl w-full max-h-[min(90vh,760px)] overflow-y-auto p-4 xs:p-5 sm:p-6 space-y-4 xs:space-y-5 shadow-lg relative animate-scaleIn mx-auto shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-black/[0.08] dark:border-white/[0.08] pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-[#0071E3] dark:text-[#0A84FF] border border-black/[0.06] dark:border-white/[0.08] flex items-center justify-center">
                  <PenTool className="w-4 h-4" />
                </div>
                <h3 className="text-base font-semibold text-[#1D1D1F] dark:text-white">Create Signature</h3>
              </div>
              <GlassButton
                type="button"
                size="sm"
                material="tinted"
                aria-label="Close modal"
                onClick={() => setShowSignatureModal(false)}
                className="bg-black/[0.05] hover:bg-black/[0.08] dark:bg-white/[0.08] dark:hover:bg-white/[0.12] text-zinc-600 dark:text-zinc-300"
              >
                <X className="w-4 h-4" />
              </GlassButton>
            </div>

            {/* Segmented Mode Selector: Draw, Type, Upload */}
            <GlassTabs<'draw' | 'type' | 'upload'>
              aria-label="Signature creation method"
              size="md"
              value={signatureTab}
              onValueChange={setSignatureTab}
              highlightClassName="bg-[#0071E3] dark:bg-[#0A84FF] text-white"
              options={[
                { value: 'draw', label: 'Draw', icon: <PenTool className="w-3.5 h-3.5" /> },
                { value: 'type', label: 'Type', icon: <Type className="w-3.5 h-3.5" /> },
                { value: 'upload', label: 'Upload', icon: <Upload className="w-3.5 h-3.5" /> },
              ]}
            />

            {/* TAB 1: DRAW SIGNATURE */}
            {signatureTab === 'draw' && (
              <div className="space-y-3">
                <div className="relative border border-black/[0.12] dark:border-white/[0.12] rounded-2xl bg-white dark:bg-[#fafafa] overflow-hidden">
                  <canvas
                    ref={drawCanvasRef}
                    onMouseDown={startDrawing}
                    onMouseMove={drawMove}
                    onMouseUp={stopDrawing}
                    onMouseLeave={stopDrawing}
                    onTouchStart={startDrawing}
                    onTouchMove={drawMove}
                    onTouchEnd={stopDrawing}
                    className="w-full h-44 cursor-crosshair touch-none"
                  />
                  <div className="absolute bottom-2 left-3 pointer-events-none text-[10px] text-zinc-400 uppercase tracking-widest font-mono">
                    Sign above using mouse or finger
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-zinc-500 dark:text-zinc-400 text-[11px]">Ink:</span>
                    {['#0f172a', '#1e3a8a', '#0369a1'].map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setStrokeColor(c)}
                        style={{ backgroundColor: c }}
                        className={`w-4 h-4 rounded-full border transition-transform ${
                          strokeColor === c ? 'ring-2 ring-[#0071E3] dark:ring-[#0A84FF] border-white/40 scale-110' : 'border-black/20 dark:border-white/[0.18]'
                        }`}
                      />
                    ))}
                    <span className="text-zinc-500 dark:text-zinc-400 text-[11px] ml-2">Width:</span>
                    <GlassButtonGroup size="sm" aria-label="Stroke width">
                      {[1.5, 2.5, 4.0].map((w) => (
                        <GlassButtonGroupItem
                          key={w}
                          onClick={() => setStrokeWidth(w)}
                          className={strokeWidth === w ? 'bg-[#0071E3]/20 dark:bg-[#0A84FF]/25 text-[#0071E3] dark:text-white font-semibold' : ''}
                        >
                          {w}px
                        </GlassButtonGroupItem>
                      ))}
                    </GlassButtonGroup>
                  </div>

                  <div className="flex items-center gap-2">
                    <GlassButton
                      type="button"
                      size="sm"
                      material="tinted"
                      onClick={handleUndoDraw}
                      className="bg-black/[0.05] hover:bg-black/[0.08] dark:bg-white/[0.08] dark:hover:bg-white/[0.12] text-zinc-700 dark:text-zinc-200 font-semibold"
                    >
                      Undo
                    </GlassButton>
                    <GlassButton
                      type="button"
                      size="sm"
                      material="tinted"
                      onClick={handleClearDraw}
                      className="bg-black/[0.05] hover:bg-rose-500/10 dark:bg-white/[0.08] dark:hover:bg-rose-500/20 text-zinc-700 hover:text-rose-600 dark:text-[#F5F5F7] dark:hover:text-rose-300 font-semibold"
                    >
                      Clear
                    </GlassButton>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: TYPE SIGNATURE */}
            {signatureTab === 'type' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">Your Full Name:</label>
                  <GlassInput
                    type="text"
                    size="md"
                    material="tinted"
                    clearable={false}
                    value={typedName}
                    onValueChange={setTypedName}
                    placeholder="Jane Doe"
                    className="w-full bg-black/[0.03] dark:bg-white/[0.06]"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">Choose Signature Style:</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[
                      { id: 'script1', label: 'Classic Script' },
                      { id: 'script2', label: 'Flowing Elegant' },
                      { id: 'script3', label: 'Modern Executive' },
                      { id: 'script4', label: 'Calligraphy' },
                    ].map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setTypedStyle(st.id as any)}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          typedStyle === st.id
                            ? 'bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 border-[#0071E3] dark:border-[#0A84FF]/50 text-[#1D1D1F] dark:text-white'
                            : 'bg-black/[0.02] dark:bg-white/[0.04] border-black/[0.08] dark:border-white/[0.08] text-zinc-600 dark:text-zinc-400 hover:border-black/[0.16] dark:hover:border-white/[0.16]'
                        }`}
                      >
                        <p className="text-[10px] uppercase tracking-wider font-mono text-zinc-500 mb-1">
                          {st.label}
                        </p>
                        <p className="text-xl font-serif italic text-[#1D1D1F] dark:text-white truncate">
                          {typedName || 'Jane Doe'}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: UPLOAD SIGNATURE */}
            {signatureTab === 'upload' && (
              <div className="space-y-3">
                <label className="border border-dashed border-black/[0.14] dark:border-white/[0.16] hover:border-[#0071E3] dark:hover:border-[#0A84FF]/60 bg-black/[0.02] dark:bg-white/[0.03] rounded-2xl p-8 text-center transition-all flex flex-col items-center justify-center gap-2.5 cursor-pointer">
                  <Upload className="w-6 h-6 text-[#0071E3] dark:text-[#0A84FF]" />
                  <span className="text-xs font-semibold text-[#1D1D1F] dark:text-white">Upload Signature Image</span>
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400">Supports PNG, JPG, JPEG & WebP</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={handleSignatureUpload}
                  />
                </label>
              </div>
            )}

            {/* MODAL ACTION BUTTONS */}
            <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-black/[0.08] dark:border-white/[0.08] pt-4">
              <GlassButton
                type="button"
                size="md"
                material="tinted"
                onClick={() => setShowSignatureModal(false)}
                className="w-full xs:w-auto bg-black/[0.05] hover:bg-black/[0.08] dark:bg-white/[0.08] dark:hover:bg-white/[0.12] text-zinc-700 dark:text-zinc-300 font-semibold"
              >
                Cancel
              </GlassButton>
              {signatureTab !== 'upload' && (
                <GlassButton
                  type="button"
                  size="md"
                  material="tinted"
                  onClick={handleApplySignatureModal}
                  className="w-full xs:w-auto bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#1E8EFF] text-white font-semibold"
                >
                  <Check className="w-4 h-4" />
                  <span>Use This Signature</span>
                </GlassButton>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
