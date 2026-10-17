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

if (typeof window !== 'undefined' && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
}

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
      if (typeof window !== 'undefined' && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
        pdfjsLib.GlobalWorkerOptions.workerSrc =
          'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      }
      const loadingTask = pdfjsLib.getDocument({
        data: pdfJsData,
        cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/standard_fonts/',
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800/80 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-cyan-950/80 text-cyan-400 border border-cyan-800/60 flex items-center justify-center shadow-xs">
              <PenTool className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-black text-white tracking-tight">PDF Sign & Fill</h1>
              <p className="text-xs text-zinc-400">Fill, sign and complete PDF documents.</p>
            </div>
          </div>
        </div>

        {/* Back / Navigation */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSwitchTool('home')}
            className="px-3.5 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-750 text-xs font-semibold transition-colors flex items-center gap-1.5"
          >
            ← All Tools
          </button>
        </div>
      </div>

      {/* ERROR BANNER */}
      {errorMessage && (
        <div className="p-4 rounded-2xl bg-rose-950/60 border border-rose-800 text-rose-200 text-xs flex items-center justify-between shadow-lg animate-fadeIn">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="p-1 hover:bg-rose-900/50 rounded-lg text-rose-300 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* UPLOAD ZONE / DOCUMENT METADATA */}
      {!docBytes ? (
        <div data-upload-area="true" className="space-y-4">
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            className="border-2 border-dashed border-zinc-800 hover:border-cyan-500/60 bg-[#111118]/60 hover:bg-[#151522]/60 rounded-3xl p-10 text-center transition-all flex flex-col items-center justify-center gap-4 cursor-pointer group shadow-2xl"
          >
            <div className="w-16 h-16 rounded-2xl bg-cyan-950/80 text-cyan-400 border border-cyan-800/60 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
              <PenTool className="w-8 h-8" />
            </div>

            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-white group-hover:text-cyan-300 transition-colors">
                Drop your PDF here to Sign & Fill
              </h3>
              <p className="text-xs text-zinc-400 max-w-sm">
                Supports interactive form filling, draw/type/upload signatures, custom text, dates, checkmarks & initials.
              </p>
            </div>

            <label className="px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black font-bold text-xs shadow-lg shadow-cyan-500/20 cursor-pointer transition-all active:scale-95 flex items-center gap-2">
              <Upload className="w-4 h-4" />
              <span>Choose PDF File</span>
              <input
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                onChange={handleFileInput}
              />
            </label>
          </div>
        </div>
      ) : (
        /* ACTIVE DOCUMENT WORKSPACE */
        <div className="space-y-4">
          {/* Metadata Banner */}
          <div className="p-3.5 rounded-2xl bg-[#101017] border border-zinc-800/80 flex flex-wrap items-center justify-between gap-3 shadow-md">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-cyan-950/80 text-cyan-400 border border-cyan-800/60 flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate max-w-xs sm:max-w-md">{docName}</p>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-400">
                  <span>{formatFileSize(docSize)} • {totalPages} page{totalPages === 1 ? '' : 's'}</span>
                  {formFields.length > 0 && <span>• {formFields.length} interactive fields detected</span>}
                  {isDigitallySigned && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                      <Lock className="w-3 h-3" />
                      Digitally Signed (DSC)
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <label className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-750 text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5">
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Replace PDF</span>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  onChange={handleFileInput}
                />
              </label>
              <button
                type="button"
                onClick={onOpenUploader || (() => {
                  setDocBytes(null);
                  setElements([]);
                  setSelectedElementId(null);
                  scrollToUploadArea();
                })}
                className="px-3 py-1.5 rounded-xl bg-rose-950/60 hover:bg-rose-900/80 text-rose-300 border border-rose-800/80 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer active:scale-95"
                title="Switch document or select another file"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                <span>Change File</span>
              </button>
            </div>
          </div>

          {isDigitallySigned && (
            <div className="p-3.5 rounded-2xl bg-amber-950/40 border border-amber-500/30 flex items-start gap-3">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-200/90 leading-relaxed">
                <strong className="text-amber-300 font-semibold block mb-0.5">Cryptographic Digital Signature Detected</strong>
                This PDF contains an official digital signature (DSC / e-Sign). Stamping signatures, text, or modifying pages will alter byte ranges and invalidate the cryptographic signature verification on government portals.
              </div>
            </div>
          )}

          {/* COMPACT TOOLBAR */}
          <div className="p-2 rounded-2xl bg-[#12121c] border border-zinc-800 shadow-xl flex flex-wrap items-center justify-between gap-2">
            {/* Left: Primary Element Placement Tools */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setActiveTool('select')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeTool === 'select'
                    ? 'bg-cyan-500 text-black shadow-md shadow-cyan-500/20'
                    : 'bg-zinc-900/80 hover:bg-zinc-800 text-zinc-300 border border-zinc-800'
                }`}
              >
                <MousePointer className="w-3.5 h-3.5" />
                <span>Select</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTool('text')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeTool === 'text'
                    ? 'bg-cyan-500 text-black shadow-md shadow-cyan-500/20'
                    : 'bg-zinc-900/80 hover:bg-zinc-800 text-zinc-300 border border-zinc-800'
                }`}
              >
                <Type className="w-3.5 h-3.5" />
                <span>Text</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTool('check')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeTool === 'check'
                    ? 'bg-cyan-500 text-black shadow-md shadow-cyan-500/20'
                    : 'bg-zinc-900/80 hover:bg-zinc-800 text-zinc-300 border border-zinc-800'
                }`}
              >
                <Check className="w-3.5 h-3.5" />
                <span>Check</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTool('date')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeTool === 'date'
                    ? 'bg-cyan-500 text-black shadow-md shadow-cyan-500/20'
                    : 'bg-zinc-900/80 hover:bg-zinc-800 text-zinc-300 border border-zinc-800'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Date</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTool('initials')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeTool === 'initials'
                    ? 'bg-cyan-500 text-black shadow-md shadow-cyan-500/20'
                    : 'bg-zinc-900/80 hover:bg-zinc-800 text-zinc-300 border border-zinc-800'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Initials</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (savedSignatureDataUrl) {
                    setActiveTool('signature');
                  } else {
                    setShowSignatureModal(true);
                  }
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeTool === 'signature'
                    ? 'bg-cyan-500 text-black shadow-md shadow-cyan-500/20'
                    : 'bg-cyan-950/80 hover:bg-cyan-900/80 text-cyan-300 border border-cyan-800/80'
                }`}
              >
                <PenTool className="w-3.5 h-3.5" />
                <span>Signature</span>
              </button>

              {savedSignatureDataUrl && (
                <button
                  type="button"
                  onClick={() => setShowSignatureModal(true)}
                  className="px-2 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 text-[10px] font-semibold border border-zinc-800 transition-colors"
                  title="Change / Redraw Signature"
                >
                  Change Sig
                </button>
              )}
            </div>

            {/* Right: History & Zoom & Page navigation */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {/* Undo / Redo */}
              <div className="flex items-center gap-1 bg-zinc-900/90 rounded-xl p-1 border border-zinc-800">
                <button
                  type="button"
                  disabled={historyStack.length === 0}
                  onClick={handleUndo}
                  className="p-1 rounded-lg hover:bg-zinc-800 text-zinc-300 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
                  title="Undo (Ctrl+Z)"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={redoStack.length === 0}
                  onClick={handleRedo}
                  className="p-1 rounded-lg hover:bg-zinc-800 text-zinc-300 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
                  title="Redo (Ctrl+Y)"
                >
                  <Redo2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Page Selector */}
              <div className="flex items-center gap-1 bg-zinc-900/90 rounded-xl px-2 py-1 border border-zinc-800 text-xs">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={goToPrevPage}
                  className="p-0.5 rounded hover:bg-zinc-800 text-zinc-300 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="text-zinc-300 font-bold px-1">
                  {currentPage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={goToNextPage}
                  className="p-0.5 rounded hover:bg-zinc-800 text-zinc-300 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Zoom Controls */}
              <div className="flex items-center gap-1 bg-zinc-900/90 rounded-xl p-1 border border-zinc-800">
                <button
                  type="button"
                  onClick={() => setZoomScale((prev) => Math.max(0.6, Number((prev - 0.15).toFixed(2))))}
                  className="p-1 rounded-lg hover:bg-zinc-800 text-zinc-300 transition-colors"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="text-[11px] font-bold text-zinc-400 px-1">
                  {Math.round(zoomScale * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoomScale((prev) => Math.min(2.0, Number((prev + 0.15).toFixed(2))))}
                  className="p-1 rounded-lg hover:bg-zinc-800 text-zinc-300 transition-colors"
                  title="Zoom In"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoomScale(1.0)}
                  className="px-1.5 py-0.5 rounded text-[10px] font-bold text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition-colors"
                  title="Fit Width (100%)"
                >
                  Fit
                </button>
              </div>
            </div>
          </div>

          {/* CONTEXTUAL CONTROLS PANEL (ONLY SHOWS WHEN AN ELEMENT IS SELECTED) */}
          {selectedElement && (
            <div className="p-3 rounded-2xl bg-cyan-950/30 border border-cyan-800/60 shadow-lg flex flex-wrap items-center justify-between gap-3 text-xs animate-fadeIn">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-400 bg-cyan-950 px-2 py-0.5 rounded-md border border-cyan-800">
                  {selectedElement.type} Selected
                </span>

                {/* Text / Date / Initials Specific Controls */}
                {(selectedElement.type === 'text' ||
                  selectedElement.type === 'date' ||
                  selectedElement.type === 'initials') && (
                  <>
                    {/* Font Size */}
                    <div className="flex items-center gap-1.5 bg-zinc-900 rounded-lg px-2 py-1 border border-zinc-800">
                      <span className="text-[10px] text-zinc-400">Size</span>
                      <input
                        type="number"
                        min="8"
                        max="72"
                        value={selectedElement.fontSize || 14}
                        onChange={(e) => updateSelectedElement({ fontSize: Number(e.target.value) })}
                        className="w-12 bg-transparent text-white font-bold text-xs focus:outline-none"
                      />
                    </div>

                    {/* Font Family */}
                    <select
                      value={selectedElement.fontFamily || 'Helvetica'}
                      onChange={(e) =>
                        updateSelectedElement({ fontFamily: e.target.value as SignFillFontFamily })
                      }
                      className="bg-zinc-900 border border-zinc-800 text-zinc-300 rounded-lg px-2 py-1 text-xs focus:outline-none"
                    >
                      <option value="Helvetica">Helvetica (Clean)</option>
                      <option value="Times">Times Roman (Serif)</option>
                      <option value="Courier">Courier (Typewriter)</option>
                      <option value="Signature">Script / Cursive</option>
                    </select>

                    {/* Bold Toggle */}
                    <button
                      type="button"
                      onClick={() =>
                        updateSelectedElement({
                          fontWeight: selectedElement.fontWeight === 'bold' ? 'normal' : 'bold',
                        })
                      }
                      className={`p-1.5 rounded-lg border transition-colors ${
                        selectedElement.fontWeight === 'bold'
                          ? 'bg-cyan-500 text-black border-cyan-400'
                          : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white'
                      }`}
                      title="Bold"
                    >
                      <Bold className="w-3.5 h-3.5" />
                    </button>

                    {/* Italic Toggle */}
                    <button
                      type="button"
                      onClick={() =>
                        updateSelectedElement({
                          fontStyle: selectedElement.fontStyle === 'italic' ? 'normal' : 'italic',
                        })
                      }
                      className={`p-1.5 rounded-lg border transition-colors ${
                        selectedElement.fontStyle === 'italic'
                          ? 'bg-cyan-500 text-black border-cyan-400'
                          : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white'
                      }`}
                      title="Italic"
                    >
                      <Italic className="w-3.5 h-3.5" />
                    </button>

                    {/* Text Color Picker */}
                    <div className="flex items-center gap-1 bg-zinc-900 rounded-lg px-2 py-1 border border-zinc-800">
                      {['#0f172a', '#1e3a8a', '#b91c1c', '#047857', '#ffffff'].map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => updateSelectedElement({ color: c })}
                          style={{ backgroundColor: c }}
                          className={`w-4 h-4 rounded-full border ${
                            selectedElement.color === c ? 'ring-2 ring-cyan-400 scale-110' : 'border-zinc-700'
                          }`}
                        />
                      ))}
                    </div>
                  </>
                )}

                {/* Date Specific: Today Quick Button */}
                {selectedElement.type === 'date' && (
                  <button
                    type="button"
                    onClick={() => {
                      const today = new Date().toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      });
                      updateSelectedElement({ text: today });
                    }}
                    className="px-2.5 py-1 rounded-lg bg-cyan-950 text-cyan-300 border border-cyan-800 text-[11px] font-bold hover:bg-cyan-900 transition-colors"
                  >
                    Today
                  </button>
                )}

                {/* Checkmark Specific: Color selector */}
                {selectedElement.type === 'check' && (
                  <div className="flex items-center gap-1.5 bg-zinc-900 rounded-lg px-2 py-1 border border-zinc-800">
                    <span className="text-[10px] text-zinc-400">Color</span>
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
                          selectedElement.color === c ? 'ring-2 ring-cyan-400 scale-110' : 'border-zinc-700'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Duplicate & Delete Actions */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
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
                  className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  title="Duplicate Element"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Duplicate</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    pushHistory(elements.filter((el) => el.id !== selectedElement.id));
                    setSelectedElementId(null);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-rose-950/60 hover:bg-rose-900/60 text-rose-300 border border-rose-800 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  title="Delete Element (Del)"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          )}

          {/* MAIN PDF CANVAS WORKSPACE */}
          <div className="w-full overflow-auto p-4 sm:p-8 bg-[#09090e] rounded-3xl border border-zinc-800/80 flex items-center justify-center min-h-[600px] relative shadow-inner">
            {isRenderingPage && (
              <div className="absolute inset-0 z-20 bg-black/50 backdrop-blur-xs flex items-center justify-center">
                <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-750 text-cyan-400 text-xs font-bold">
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
              className="relative bg-white shadow-2xl transition-all select-none origin-top"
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
                        ? 'ring-2 ring-cyan-500 bg-cyan-500/10 shadow-lg rounded-xs z-30'
                        : 'hover:ring-1 hover:ring-cyan-500/50 z-10'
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
                        <div className="absolute -top-1 -left-1 w-2.5 h-2.5 bg-cyan-500 border border-white rounded-full shadow-xs cursor-nwse-resize" />
                        <div className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-cyan-500 border border-white rounded-full shadow-xs cursor-nesw-resize" />
                        <div className="absolute -bottom-1 -left-1 w-2.5 h-2.5 bg-cyan-500 border border-white rounded-full shadow-xs cursor-nesw-resize" />
                        <div className="absolute -bottom-1 -right-1 w-2.5 h-2.5 bg-cyan-500 border border-white rounded-full shadow-xs cursor-nwse-resize" />
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* EXPORT ACTION FOOTER BAR */}
          <div className="p-4 rounded-3xl bg-[#12121c] border border-zinc-800 shadow-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              {/* Optional Flatten Toggle */}
              <label className="flex items-center gap-2.5 cursor-pointer text-xs font-semibold text-zinc-300 select-none">
                <input
                  type="checkbox"
                  checked={flattenExport}
                  onChange={(e) => setFlattenExport(e.target.checked)}
                  className="w-4 h-4 rounded-md border-zinc-700 bg-zinc-900 text-cyan-500 focus:ring-cyan-500/20"
                />
                <span>Flatten document before download (makes annotations permanent)</span>
              </label>
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto">
              <button
                type="button"
                onClick={handleExportSignedPdf}
                disabled={isExporting}
                className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-black font-black text-xs uppercase tracking-wider shadow-lg shadow-cyan-500/20 transition-all flex items-center justify-center gap-2 active:scale-95 cursor-pointer disabled:opacity-50"
              >
                {isExporting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-black" />
                    <span>Generating Signed PDF...</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4 text-black" />
                    <span>Download Signed PDF</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* SUCCESS RESULT MODAL / BANNER */}
          {exportComplete && (
            <div
              id="signfill-result-card"
              data-result-area="true"
              className="p-5 rounded-3xl bg-cyan-950/40 border border-cyan-700 shadow-2xl flex flex-col sm:flex-row items-center justify-between gap-4 animate-fadeIn"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-cyan-500 text-black flex items-center justify-center shadow-lg font-black shrink-0">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-white">✓ PDF Ready</h4>
                  <p className="text-xs text-zinc-300">
                    {exportedFileName} • {totalPages} page{totalPages === 1 ? '' : 's'} with signatures & filled fields
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (exportedPdfBytes) {
                      triggerFileDownload(exportedPdfBytes, exportedFileName, 'application/pdf');
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black text-xs font-bold transition-all flex items-center gap-1.5 shadow-md shadow-cyan-500/20"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDocBytes(null);
                    setElements([]);
                    setExportComplete(false);
                    scrollToUploadArea();
                  }}
                  className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-750 text-xs font-bold transition-colors cursor-pointer"
                >
                  Sign Another
                </button>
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
          className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-md flex items-center justify-center p-3 xs:p-4 overflow-y-auto animate-backdrop-in"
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
            className="bg-[#12121c] border border-zinc-800 rounded-2xl xs:rounded-3xl max-w-xl w-full max-h-[min(90vh,760px)] overflow-y-auto p-4 xs:p-5 sm:p-6 space-y-4 xs:space-y-5 shadow-2xl relative animate-scaleIn mx-auto shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-zinc-800/80 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-cyan-950 text-cyan-400 border border-cyan-800/60 flex items-center justify-center">
                  <PenTool className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold text-white">Create Signature</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowSignatureModal(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Segmented Mode Selector: Draw, Type, Upload */}
            <div className="grid grid-cols-3 gap-1 bg-zinc-900/80 p-1 rounded-2xl border border-zinc-800">
              <button
                type="button"
                onClick={() => setSignatureTab('draw')}
                className={`py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  signatureTab === 'draw'
                    ? 'bg-cyan-500 text-black shadow-md shadow-cyan-500/20'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <PenTool className="w-3.5 h-3.5" />
                <span>Draw</span>
              </button>

              <button
                type="button"
                onClick={() => setSignatureTab('type')}
                className={`py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  signatureTab === 'type'
                    ? 'bg-cyan-500 text-black shadow-md shadow-cyan-500/20'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Type className="w-3.5 h-3.5" />
                <span>Type</span>
              </button>

              <button
                type="button"
                onClick={() => setSignatureTab('upload')}
                className={`py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  signatureTab === 'upload'
                    ? 'bg-cyan-500 text-black shadow-md shadow-cyan-500/20'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload</span>
              </button>
            </div>

            {/* TAB 1: DRAW SIGNATURE */}
            {signatureTab === 'draw' && (
              <div className="space-y-3">
                <div className="relative border border-zinc-700/80 rounded-2xl bg-[#fafafa] overflow-hidden shadow-inner">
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
                    <span className="text-zinc-400 text-[11px]">Ink:</span>
                    {['#0f172a', '#1e3a8a', '#0369a1'].map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setStrokeColor(c)}
                        style={{ backgroundColor: c }}
                        className={`w-4 h-4 rounded-full border ${
                          strokeColor === c ? 'ring-2 ring-cyan-400 scale-110' : 'border-zinc-600'
                        }`}
                      />
                    ))}
                    <span className="text-zinc-400 text-[11px] ml-2">Width:</span>
                    {[1.5, 2.5, 4.0].map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => setStrokeWidth(w)}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold border transition-colors ${
                          strokeWidth === w
                            ? 'bg-cyan-500 text-black border-cyan-400'
                            : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                        }`}
                      >
                        {w}px
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleUndoDraw}
                      className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-semibold transition-colors"
                    >
                      Undo
                    </button>
                    <button
                      type="button"
                      onClick={handleClearDraw}
                      className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-rose-950/50 text-zinc-300 hover:text-rose-300 text-xs font-semibold transition-colors"
                    >
                      Clear
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: TYPE SIGNATURE */}
            {signatureTab === 'type' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-zinc-300 mb-1.5">Your Full Name:</label>
                  <input
                    type="text"
                    value={typedName}
                    onChange={(e) => setTypedName(e.target.value)}
                    placeholder="Jane Doe"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-white text-sm focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-bold text-zinc-300">Choose Signature Style:</label>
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
                            ? 'bg-cyan-950/60 border-cyan-500 text-cyan-300'
                            : 'bg-zinc-900/60 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                        }`}
                      >
                        <p className="text-[10px] uppercase tracking-wider font-mono text-zinc-500 mb-1">
                          {st.label}
                        </p>
                        <p className="text-xl font-serif italic text-white truncate">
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
                <label className="border-2 border-dashed border-zinc-800 hover:border-cyan-500/60 bg-zinc-900/40 rounded-2xl p-8 text-center transition-all flex flex-col items-center justify-center gap-2.5 cursor-pointer">
                  <Upload className="w-6 h-6 text-cyan-400" />
                  <span className="text-xs font-bold text-white">Upload Signature Image</span>
                  <span className="text-[11px] text-zinc-400">Supports PNG, JPG, JPEG & WebP</span>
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
            <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-zinc-800/80 pt-4">
              <button
                type="button"
                onClick={() => setShowSignatureModal(false)}
                className="w-full xs:w-auto px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 text-xs font-semibold transition-colors"
              >
                Cancel
              </button>
              {signatureTab !== 'upload' && (
                <button
                  type="button"
                  onClick={handleApplySignatureModal}
                  className="w-full xs:w-auto justify-center px-5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black font-bold text-xs shadow-md shadow-cyan-500/20 transition-all active:scale-95 flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>Use This Signature</span>
                </button>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
