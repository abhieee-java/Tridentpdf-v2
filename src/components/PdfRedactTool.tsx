import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  FileText,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Download,
  X,
  Plus,
  Trash2,
  Undo2,
  Redo2,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ShieldCheck,
  ShieldAlert,
  Search,
  Crosshair,
  Type,
  Square,
  Eraser,
  Sliders,
  Lock,
  ArrowRight,
  Eye,
  AlertCircle
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { AppTool, RedactionItem, RedactExportResult, RedactLabel, RedactMode } from '../types';
import { formatFileSize, triggerFileDownload, safeCloneBytes, isPdfFileOrBlob } from '../utils/pdfHelper';
import {
  executePermanentRedaction,
  searchPdfTextMatches,
  SearchMatchItem,
} from '../utils/redactEngine';
import * as pdfjsLib from 'pdfjs-dist';
import { setActiveDocument, getActiveDocument } from '../utils/activeDocumentStore';
import { revealElement, scrollToUploadArea } from '../utils/scrollHelper';

if (typeof window !== 'undefined' && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
}

interface PdfRedactToolProps {
  initialPdfBytes?: Uint8Array;
  initialDocName?: string;
  onSwitchTool: (tool: AppTool) => void;
  onOpenUploader?: () => void;
  onLoadGlobalDocument?: (bytes: Uint8Array, name: string) => void;
}

export const PdfRedactTool: React.FC<PdfRedactToolProps> = ({
  initialPdfBytes,
  initialDocName,
  onSwitchTool,
  onOpenUploader,
  onLoadGlobalDocument,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canvasContainerRef = useRef<HTMLDivElement | null>(null);
  const pdfCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderTaskRef = useRef<any>(null);

  // Document State
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [docName, setDocName] = useState<string>('document.pdf');
  const [totalPages, setTotalPages] = useState<number>(1);
  const [currentPageIndex, setCurrentPageIndex] = useState<number>(0);
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
  const [docFileSize, setDocFileSize] = useState<number>(0);

  // Tool Mode: 'area' | 'text' | 'search'
  const [redactMode, setRedactMode] = useState<RedactMode>('area');

  // Redactions List & History
  const [redactions, setRedactions] = useState<RedactionItem[]>([]);
  const [selectedRedactionId, setSelectedRedactionId] = useState<string | null>(null);
  const [history, setHistory] = useState<RedactionItem[][]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);

  // Appearance Controls for New Redactions
  const [selectedColor, setSelectedColor] = useState<string>('#000000');
  const [selectedLabel, setSelectedLabel] = useState<RedactLabel>('None');

  // Search & Redact State
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [searchResults, setSearchResults] = useState<SearchMatchItem[]>([]);
  const [searchNotice, setSearchNotice] = useState<string | null>(null);

  // Drawing New Area State
  const [isDrawingArea, setIsDrawingArea] = useState<boolean>(false);
  const [drawStart, setDrawStart] = useState<{ x: number; y: number } | null>(null);
  const [currentDrawingRect, setCurrentDrawingRect] = useState<{
    x: number;
    y: number;
    w: number;
    h: number;
  } | null>(null);

  // Drag / Resize Existing Redaction Box
  const [activeDrag, setActiveDrag] = useState<{
    redactionId: string;
    type: 'move' | 'resize';
    startX: number;
    startY: number;
    initialXPct: number;
    initialYPct: number;
    initialWPct: number;
    initialHPct: number;
  } | null>(null);

  // Confirmation Modal & Processing
  const [showConfirmModal, setShowConfirmModal] = useState<boolean>(false);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [exportResult, setExportResult] = useState<RedactExportResult | null>(null);

  // Reveal result card when redaction completes
  useEffect(() => {
    if (exportResult) {
      revealElement('#redact-result-card', { offset: 80, onlyIfNotVisible: false, focus: true });
    }
  }, [exportResult]);

  // Lock body scroll and listen for Escape key when confirmation modal is active
  useEffect(() => {
    if (!showConfirmModal) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowConfirmModal(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showConfirmModal]);

  // UI State
  const [zoomLevel, setZoomLevel] = useState<number>(1.0);
  const [isLoadingDoc, setIsLoadingDoc] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Helper for history
  const updateRedactionsWithHistory = useCallback(
    (newRedactions: RedactionItem[]) => {
      setRedactions(newRedactions);
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIndex + 1);
        return [...sliced, newRedactions];
      });
      setHistoryIndex((prev) => prev + 1);
    },
    [historyIndex]
  );

  // Load document
  const loadDocument = async (bytes: Uint8Array, name: string, notifyGlobal = true) => {
    setIsLoadingDoc(true);
    setErrorMessage(null);
    setExportResult(null);
    setSelectedRedactionId(null);
    setSearchResults([]);
    setSearchQuery('');
    setSearchNotice(null);

    try {
      const pristine = safeCloneBytes(bytes);
      const loadingTask = pdfjsLib.getDocument({ data: safeCloneBytes(pristine) });
      const pdf = await loadingTask.promise;
      const detectedPages = pdf.numPages;
      try {
        pdf.destroy();
      } catch {}

      setPdfBytes(safeCloneBytes(pristine));
      setDocName(name);
      setDocFileSize(bytes.byteLength);
      setTotalPages(detectedPages);
      setCurrentPageIndex(0);

      setRedactions([]);
      setHistory([[]]);
      setHistoryIndex(0);

      if (notifyGlobal) {
        if (onLoadGlobalDocument) {
          onLoadGlobalDocument(safeCloneBytes(pristine), name);
        } else {
          setActiveDocument(
            {
              name,
              type: 'pdf',
              pdfBytes: safeCloneBytes(pristine),
              totalPages: pdf.numPages,
              fileSize: bytes.byteLength,
            },
            []
          );
        }
      }
    } catch (err: any) {
      console.error('Failed to load PDF for redaction:', err);
      setErrorMessage(`Failed to open PDF: ${err?.message || 'Unsupported or password-protected document.'}`);
    } finally {
      setIsLoadingDoc(false);
    }
  };

  const prevInitialPdfBytesRef = useRef<Uint8Array | undefined>(initialPdfBytes);

  // Preload initial document or sync from global active store
  useEffect(() => {
    if (initialPdfBytes && initialDocName) {
      if (!pdfBytes || docName !== initialDocName) {
        loadDocument(initialPdfBytes, initialDocName, false);
      }
    } else if (prevInitialPdfBytesRef.current && !initialPdfBytes) {
      handleRemoveFile();
    }
    prevInitialPdfBytesRef.current = initialPdfBytes;
  }, [initialPdfBytes, initialDocName]);

  // Render Page to Canvas
  useEffect(() => {
    if (!pdfBytes) return;

    let isCancelled = false;

    const renderPage = async () => {
      let pdf: any = null;
      try {
        const loadingTask = pdfjsLib.getDocument({ data: safeCloneBytes(pdfBytes) });
        pdf = await loadingTask.promise;
        if (isCancelled) {
          try { pdf.destroy(); } catch {}
          return;
        }

        const page = await pdf.getPage(currentPageIndex + 1);
        if (isCancelled) {
          try { pdf.destroy(); } catch {}
          return;
        }

        const canvas = pdfCanvasRef.current;
        if (!canvas) {
          try { pdf.destroy(); } catch {}
          return;
        }

        const baseScale = 1.35 * zoomLevel;
        const viewport = page.getViewport({ scale: baseScale });

        canvas.width = viewport.width;
        canvas.height = viewport.height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          try { pdf.destroy(); } catch {}
          return;
        }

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
          console.warn('Canvas render error in Redaction Tool:', err);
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

    renderPage();

    return () => {
      isCancelled = true;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {}
        renderTaskRef.current = null;
      }
    };
  }, [pdfBytes, currentPageIndex, zoomLevel]);

  // Undo / Redo
  const handleUndo = () => {
    if (historyIndex > 0) {
      const nextIndex = historyIndex - 1;
      setHistoryIndex(nextIndex);
      setRedactions(history[nextIndex]);
    }
  };

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      const nextIndex = historyIndex + 1;
      setHistoryIndex(nextIndex);
      setRedactions(history[nextIndex]);
    }
  };

  // Delete Redaction
  const handleDeleteRedaction = (id: string) => {
    const filtered = redactions.filter((r) => r.id !== id);
    updateRedactionsWithHistory(filtered);
    if (selectedRedactionId === id) {
      setSelectedRedactionId(null);
    }
  };

  // Remove Selected File
  const handleRemoveFile = () => {
    if (onOpenUploader) {
      onOpenUploader();
      return;
    }
    setPdfBytes(null);
    setDocName('');
    setDocFileSize(0);
    setTotalPages(1);
    setRedactions([]);
    setHistory([[]]);
    setHistoryIndex(0);
    setExportResult(null);
    setErrorMessage(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    scrollToUploadArea();
  };

  // Clear All Redactions
  const handleClearAll = () => {
    updateRedactionsWithHistory([]);
    setSelectedRedactionId(null);
  };

  // Update Redaction Properties
  const handleUpdateRedaction = (id: string, updates: Partial<RedactionItem>) => {
    const updated = redactions.map((r) => (r.id === id ? { ...r, ...updates } : r));
    updateRedactionsWithHistory(updated);
  };

  // Search in PDF
  const handleExecuteSearch = async () => {
    if (!pdfBytes || !searchQuery.trim()) return;

    setIsSearching(true);
    setSearchNotice(null);
    try {
      const matches = await searchPdfTextMatches(pdfBytes, searchQuery.trim());
      setSearchResults(matches);
      if (matches.length === 0) {
        setSearchNotice(`No occurrences found for "${searchQuery}".`);
      } else {
        setSearchNotice(`Found ${matches.length} occurrence(s) across document.`);
      }
    } catch (err: any) {
      setSearchNotice(`Search error: ${err?.message}`);
    } finally {
      setIsSearching(false);
    }
  };

  // Redact All Search Matches
  const handleRedactAllSearchMatches = () => {
    if (searchResults.length === 0) return;

    const newItems: RedactionItem[] = searchResults.map((m, idx) => ({
      id: `search_redact_${Date.now()}_${idx}`,
      pageIndex: m.pageIndex,
      xPct: m.xPct,
      yPct: m.yPct,
      wPct: m.wPct,
      hPct: m.hPct,
      color: selectedColor,
      label: selectedLabel,
      associatedText: m.text,
      source: 'search',
    }));

    const combined = [...redactions, ...newItems];
    updateRedactionsWithHistory(combined);
    setSearchResults([]);
    setSearchNotice(`✓ Marked ${newItems.length} matching area(s) for redaction.`);
  };

  // Canvas Drawing & Mouse/Touch Events
  const handleCanvasStart = (clientX: number, clientY: number) => {
    if (redactMode !== 'area' && redactMode !== 'text') return;
    if (!canvasContainerRef.current) return;

    const rect = canvasContainerRef.current.getBoundingClientRect();
    const xPct = (clientX - rect.left) / rect.width;
    const yPct = (clientY - rect.top) / rect.height;

    setIsDrawingArea(true);
    setDrawStart({ x: xPct, y: yPct });
    setCurrentDrawingRect({ x: xPct, y: yPct, w: 0, h: 0 });
    setSelectedRedactionId(null);
  };

  const handleCanvasMouseDown = (e: React.MouseEvent) => {
    handleCanvasStart(e.clientX, e.clientY);
  };

  const handleCanvasMove = (clientX: number, clientY: number) => {
    if (!isDrawingArea || !drawStart || !canvasContainerRef.current) return;

    const rect = canvasContainerRef.current.getBoundingClientRect();
    const currentX = (clientX - rect.left) / rect.width;
    const currentY = (clientY - rect.top) / rect.height;

    const minX = Math.max(0, Math.min(drawStart.x, currentX));
    const minY = Math.max(0, Math.min(drawStart.y, currentY));
    const maxX = Math.min(1, Math.max(drawStart.x, currentX));
    const maxY = Math.min(1, Math.max(drawStart.y, currentY));

    setCurrentDrawingRect({
      x: minX,
      y: minY,
      w: maxX - minX,
      h: maxY - minY,
    });
  };

  const handleCanvasMouseMove = (e: React.MouseEvent) => {
    handleCanvasMove(e.clientX, e.clientY);
  };

  const handleCanvasMouseUp = () => {
    if (isDrawingArea && currentDrawingRect && drawStart) {
      setIsDrawingArea(false);

      // Only commit if width and height are significant (> 1% of page)
      if (currentDrawingRect.w > 0.01 && currentDrawingRect.h > 0.008) {
        const newRedaction: RedactionItem = {
          id: `redaction_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
          pageIndex: currentPageIndex,
          xPct: currentDrawingRect.x,
          yPct: currentDrawingRect.y,
          wPct: currentDrawingRect.w,
          hPct: currentDrawingRect.h,
          color: selectedColor,
          label: selectedLabel,
          source: redactMode === 'text' ? 'selection' : 'area',
        };

        const updated = [...redactions, newRedaction];
        updateRedactionsWithHistory(updated);
        setSelectedRedactionId(newRedaction.id);
      }

      setDrawStart(null);
      setCurrentDrawingRect(null);
    }
  };

  // Move / Resize Existing Redaction Box
  const startDragRedaction = (clientX: number, clientY: number, id: string, type: 'move' | 'resize') => {
    setSelectedRedactionId(id);

    const item = redactions.find((r) => r.id === id);
    if (!item) return;

    setActiveDrag({
      redactionId: id,
      type,
      startX: clientX,
      startY: clientY,
      initialXPct: item.xPct,
      initialYPct: item.yPct,
      initialWPct: item.wPct,
      initialHPct: item.hPct,
    });
  };

  const handleItemMouseDown = (e: React.MouseEvent, id: string, type: 'move' | 'resize') => {
    e.stopPropagation();
    startDragRedaction(e.clientX, e.clientY, id, type);
  };

  const handleItemTouchStart = (touch: React.Touch, id: string, type: 'move' | 'resize') => {
    startDragRedaction(touch.clientX, touch.clientY, id, type);
  };

  const handleWindowMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!activeDrag || !canvasContainerRef.current) return;

      const containerRect = canvasContainerRef.current.getBoundingClientRect();
      const deltaX = (e.clientX - activeDrag.startX) / containerRect.width;
      const deltaY = (e.clientY - activeDrag.startY) / containerRect.height;

      setRedactions((prev) =>
        prev.map((r) => {
          if (r.id !== activeDrag.redactionId) return r;

          if (activeDrag.type === 'move') {
            const nextX = Math.max(0, Math.min(1 - r.wPct, activeDrag.initialXPct + deltaX));
            const nextY = Math.max(0, Math.min(1 - r.hPct, activeDrag.initialYPct + deltaY));
            return { ...r, xPct: nextX, yPct: nextY };
          } else {
            const nextW = Math.max(0.015, Math.min(1 - r.xPct, activeDrag.initialWPct + deltaX));
            const nextH = Math.max(0.01, Math.min(1 - r.yPct, activeDrag.initialHPct + deltaY));
            return { ...r, wPct: nextW, hPct: nextH };
          }
        })
      );
    },
    [activeDrag]
  );

  const handleWindowMouseUp = useCallback(() => {
    if (activeDrag) {
      setActiveDrag(null);
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIndex + 1);
        return [...sliced, redactions];
      });
      setHistoryIndex((prev) => prev + 1);
    }
  }, [activeDrag, redactions, historyIndex]);

  useEffect(() => {
    if (activeDrag) {
      const handleTouchMove = (e: TouchEvent) => {
        if (e.touches.length === 1) {
          handleWindowMouseMove({
            clientX: e.touches[0].clientX,
            clientY: e.touches[0].clientY,
          } as any);
        }
      };
      const handleTouchEnd = () => {
        handleWindowMouseUp();
      };

      window.addEventListener('mousemove', handleWindowMouseMove);
      window.addEventListener('mouseup', handleWindowMouseUp);
      window.addEventListener('touchmove', handleTouchMove, { passive: false });
      window.addEventListener('touchend', handleTouchEnd);
      return () => {
        window.removeEventListener('mousemove', handleWindowMouseMove);
        window.removeEventListener('mouseup', handleWindowMouseUp);
        window.removeEventListener('touchmove', handleTouchMove);
        window.removeEventListener('touchend', handleTouchEnd);
      };
    }
  }, [activeDrag, handleWindowMouseMove, handleWindowMouseUp]);

  // Execute Permanent Redaction
  const handleApplyRedactions = async () => {
    if (!pdfBytes || redactions.length === 0) return;

    setShowConfirmModal(false);
    setIsProcessing(true);
    setErrorMessage(null);

    try {
      const result = await executePermanentRedaction(pdfBytes, redactions, docName);

      if (!result.verificationPassed) {
        setErrorMessage(
          'Security Verification Alert: Some sensitive content could still be detected in text streams. Redaction was blocked.'
        );
        return;
      }

      setExportResult(result);
      revealElement('#redact-result-card', { offset: 80, onlyIfNotVisible: true, focus: true });

      try {
        confetti({
          particleCount: 55,
          spread: 65,
          origin: { y: 0.7 },
          colors: ['#ef4444', '#f97316', '#10b981'],
        });
      } catch {}
    } catch (err: any) {
      console.error('Permanent Redaction Execution Failed:', err);
      setErrorMessage(`Redaction failed: ${err?.message || 'Error reconstructing PDF document.'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownload = () => {
    if (exportResult) {
      triggerFileDownload(exportResult.redactedPdfBytes, exportResult.fileName);
    }
  };

  const selectedRedaction = redactions.find((r) => r.id === selectedRedactionId);
  const currentPageRedactions = redactions.filter((r) => r.pageIndex === currentPageIndex);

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
            const file = e.target.files[0];
            file.arrayBuffer().then((buf) => {
              loadDocument(new Uint8Array(buf), file.name, true);
            });
          }
        }}
      />

      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 xs:p-5 bg-[#111118] rounded-2xl border border-zinc-800 shadow-xl">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-rose-950/80 border border-rose-800/80 text-rose-400 flex items-center justify-center shrink-0 shadow-xs">
            <Lock className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                PDF Redact
              </h2>
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-rose-950 text-rose-400 border border-rose-800">
                Permanent Removal
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              Permanently remove sensitive information from PDFs.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 self-end sm:self-auto flex-wrap w-full sm:w-auto justify-end">
          {pdfBytes && !exportResult && (
            <>
              <button
                type="button"
                onClick={handleRemoveFile}
                className="px-3 py-1.5 text-xs font-semibold text-rose-300 hover:text-white bg-rose-950/60 hover:bg-rose-900/80 border border-rose-800/80 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 active:scale-95"
                title="Remove selected PDF file and select another"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                <span>Remove File</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1.5 text-xs font-semibold text-zinc-300 hover:text-white bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 rounded-xl transition-colors cursor-pointer"
              >
                Replace PDF
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => onSwitchTool('home')}
            className="px-3 py-1.5 text-xs font-semibold text-zinc-400 hover:text-white bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-xl transition-colors cursor-pointer"
          >
            ← Back to Tools
          </button>
        </div>
      </div>

      {/* Error Notice */}
      {errorMessage && (
        <div className="p-4 bg-rose-950/70 border border-rose-800 text-rose-200 text-xs rounded-2xl flex items-start gap-3 animate-in fade-in">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div className="flex-1 space-y-1">
            <span className="font-bold block">Security & Processing Alert</span>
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

      {/* CONFIRMATION MODAL BEFORE PERMANENT REDACTION */}
      {showConfirmModal && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Redactions"
          className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 xs:p-4 overflow-y-auto animate-backdrop-in"
          onClick={() => setShowConfirmModal(false)}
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
            className="bg-[#111118] border border-zinc-800 rounded-2xl xs:rounded-3xl max-w-md w-full max-h-[min(90vh,680px)] overflow-y-auto p-5 sm:p-6 shadow-2xl space-y-4 xs:space-y-5 animate-in zoom-in-95 mx-auto shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 rounded-2xl bg-rose-950/80 border border-rose-800 text-rose-400 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-6 h-6" />
            </div>

            <div className="text-center space-y-2">
              <h3 className="text-base font-bold text-white">Apply Permanent Redactions?</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Redaction permanently removes the selected content and cannot be undone in the exported PDF.
                The underlying vector text streams, images, and metadata will be physically destroyed.
              </p>
            </div>

            <div className="p-3 bg-[#0a0a10] rounded-xl border border-zinc-800 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-zinc-400">Total Redactions Marked:</span>
                <span className="font-bold text-rose-400 font-mono">{redactions.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Pages Affected:</span>
                <span className="font-bold text-white font-mono">
                  {new Set(redactions.map((r) => r.pageIndex)).size} page(s)
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Metadata Sanitization:</span>
                <span className="font-bold text-emerald-400 font-mono">Enabled (Purged)</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-300 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApplyRedactions}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-lg shadow-rose-600/30 flex items-center gap-1.5 cursor-pointer transition-all active:scale-95"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Apply Redactions</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* RESULT & VERIFICATION SCREEN */}
      {exportResult && (
        <div
          id="redact-result-card"
          data-result-area="true"
          className="bg-[#111118] border border-zinc-800 rounded-2xl p-6 sm:p-8 shadow-xl text-center space-y-6 animate-in zoom-in-95"
        >
          <div className="w-16 h-16 rounded-3xl bg-emerald-950/80 border border-emerald-700 text-emerald-300 flex items-center justify-center mx-auto shadow-lg shadow-emerald-900/30">
            <CheckCircle2 className="w-8 h-8 text-emerald-400" />
          </div>

          <div className="space-y-1.5">
            <h3 className="text-xl font-bold text-white">✓ Redaction Complete</h3>
            <p className="text-xs text-zinc-400">
              Redactions applied: <span className="font-bold text-white font-mono">{exportResult.redactionsCount}</span>
            </p>
          </div>

          {/* Verification Audit Badges */}
          <div className="max-w-md mx-auto p-4 rounded-xl bg-[#0a0a10] border border-zinc-800 text-xs space-y-2.5 text-left">
            <div className="flex items-center justify-between">
              <span className="text-zinc-400">Filename:</span>
              <span className="font-bold text-white font-mono truncate max-w-[220px]">
                {exportResult.fileName}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-400">Content Irrecoverable:</span>
              <span className="font-bold text-emerald-400 font-mono flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                VERIFIED (0 Leaks)
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-400">Text Selection & Copy Proof:</span>
              <span className="font-bold text-emerald-400 font-mono">100% Scrubbed</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-400">Document Metadata:</span>
              <span className="font-bold text-emerald-400 font-mono">Sanitized</span>
            </div>

            {exportResult.log && exportResult.log.length > 0 && (
              <div className="pt-2 border-t border-zinc-800 text-[11px] text-zinc-500 font-mono space-y-1">
                {exportResult.log.map((line, idx) => (
                  <div key={idx} className="truncate">
                    {line}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleDownload}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-extrabold text-xs shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95"
            >
              <Download className="w-4 h-4" />
              <span>Download Redacted PDF</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setExportResult(null);
                setErrorMessage(null);
              }}
              className="w-full sm:w-auto px-5 py-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-300 transition-colors cursor-pointer"
            >
              Redact Another
            </button>
          </div>
        </div>
      )}

      {/* UPLOAD VIEW (WHEN NO PDF LOADED) */}
      {!pdfBytes && !exportResult && (
        <div data-upload-area="true" className="bg-[#111118] border border-zinc-800 rounded-2xl p-6 sm:p-8 shadow-xl space-y-6">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingFile(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              setIsDraggingFile(false);
            }}
            onDrop={async (e) => {
              e.preventDefault();
              setIsDraggingFile(false);
              if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                const file = e.dataTransfer.files[0];
                if (await isPdfFileOrBlob(file)) {
                  try {
                    const buf = await file.arrayBuffer();
                    loadDocument(new Uint8Array(buf), file.name);
                  } catch (err: any) {
                    setErrorMessage(err?.message || 'Failed to read document.');
                  }
                } else {
                  setErrorMessage('Invalid file format. Please upload a valid PDF document.');
                }
              }
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer border-2 border-dashed rounded-3xl p-8 sm:p-12 text-center transition-all group ${
              isDraggingFile
                ? 'border-rose-400 bg-rose-950/30 scale-[1.01]'
                : 'border-zinc-700/80 hover:border-rose-500/80 bg-[#0d0d14] hover:bg-[#10101c]'
            }`}
          >
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-rose-950/80 border border-rose-800/80 text-rose-400 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
              <Lock className="w-8 h-8" />
            </div>

            <h3 className="text-base sm:text-lg font-bold text-white mb-1.5">
              Drop your PDF here
            </h3>

            <p className="text-xs sm:text-sm text-zinc-400 max-w-md mx-auto leading-relaxed mb-6">
              or <span className="text-rose-400 font-bold underline">Browse Files</span> to redact text, sensitive data, or custom areas
            </p>

            <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs shadow-md shadow-rose-600/30 transition-all">
              <span>Select PDF Document</span>
            </div>

            <div className="mt-8 pt-6 border-t border-zinc-800/80 flex items-center justify-center gap-4 text-[11px] text-zinc-500">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                100% Client-Side Privacy
              </span>
              <span>•</span>
              <span>Vector Text & Metadata Sanitization</span>
            </div>
          </div>
        </div>
      )}

      {/* REDACTION WORKSPACE (WHEN DOCUMENT LOADED) */}
      {pdfBytes && !exportResult && (
        <div className="bg-[#111118] border border-zinc-800 rounded-2xl p-4 sm:p-6 shadow-xl space-y-4">
          {/* Top Document Details & Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-zinc-800">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-rose-950 text-rose-400 border border-rose-800 flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <span className="text-xs font-bold text-white truncate block max-w-[200px]" title={docName}>
                  {docName}
                </span>
                <span className="text-[10px] text-zinc-500 font-mono block">
                  {formatFileSize(docFileSize)} • {totalPages} Page(s) • {redactions.length} Marked
                </span>
              </div>
            </div>

            {/* REDACTION TOOLS TOOLBAR: Select Text | Redact Area | Search & Redact */}
            <div className="inline-flex p-1 bg-zinc-900 rounded-xl border border-zinc-800">
              <button
                type="button"
                onClick={() => setRedactMode('text')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  redactMode === 'text'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Type className="w-3.5 h-3.5" />
                <span>Select Text</span>
              </button>
              <button
                type="button"
                onClick={() => setRedactMode('area')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  redactMode === 'area'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Square className="w-3.5 h-3.5" />
                <span>Redact Area</span>
              </button>
              <button
                type="button"
                onClick={() => setRedactMode('search')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  redactMode === 'search'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Search className="w-3.5 h-3.5" />
                <span>Search & Redact</span>
              </button>
            </div>

            {/* Undo / Redo & Apply Button */}
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 bg-zinc-900 p-1 rounded-xl border border-zinc-800">
                <button
                  type="button"
                  disabled={historyIndex <= 0}
                  onClick={handleUndo}
                  className="p-1.5 text-zinc-400 hover:text-white disabled:opacity-30 cursor-pointer"
                  title="Undo"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={historyIndex >= history.length - 1}
                  onClick={handleRedo}
                  className="p-1.5 text-zinc-400 hover:text-white disabled:opacity-30 cursor-pointer"
                  title="Redo"
                >
                  <Redo2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {redactions.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="px-2.5 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-400 hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  <Eraser className="w-3.5 h-3.5" />
                  <span>Clear All</span>
                </button>
              )}

              <button
                type="button"
                disabled={redactions.length === 0 || isProcessing}
                onClick={() => setShowConfirmModal(true)}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white font-bold text-xs shadow-md shadow-rose-600/25 flex items-center gap-1.5 cursor-pointer disabled:opacity-40 transition-all active:scale-95"
              >
                {isProcessing ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Lock className="w-3.5 h-3.5" />
                )}
                <span>Apply Redactions →</span>
              </button>
            </div>
          </div>

          {/* SEARCH & REDACT BAR (WHEN IN SEARCH MODE) */}
          {redactMode === 'search' && (
            <div className="p-3 bg-[#0a0a10] border border-zinc-800 rounded-xl flex flex-wrap items-center justify-between gap-3 animate-in fade-in">
              <div className="flex items-center gap-2 flex-1 min-w-[240px]">
                <span className="text-xs font-bold text-zinc-400">Search:</span>
                <div className="relative flex-1">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleExecuteSearch();
                    }}
                    placeholder="Enter sensitive word, SSN, email, or account number..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500/50 font-mono"
                  />
                  <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-2.5" />
                </div>
                <button
                  type="button"
                  disabled={isSearching || !searchQuery.trim()}
                  onClick={handleExecuteSearch}
                  className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-750 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer disabled:opacity-40"
                >
                  {isSearching ? 'Searching...' : 'Find Matches'}
                </button>
              </div>

              {searchResults.length > 0 && (
                <button
                  type="button"
                  onClick={handleRedactAllSearchMatches}
                  className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-md shadow-rose-600/20 active:scale-95"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Redact All ({searchResults.length} Matches)</span>
                </button>
              )}

              {searchNotice && (
                <div className="w-full text-[11px] text-zinc-400 font-mono pt-1">
                  {searchNotice}
                </div>
              )}
            </div>
          )}

          {/* MAIN WORKSPACE GRID: CANVAS (8 COLS) + PROPERTIES & REVIEW PANEL (4 COLS) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* CANVAS INTERACTIVE AREA (8 COLS) */}
            <div className="lg:col-span-8 flex flex-col space-y-3">
              {/* Canvas Header Controls */}
              <div className="flex items-center justify-between text-xs px-1">
                {/* Page Navigation */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={currentPageIndex === 0}
                    onClick={() => {
                      setCurrentPageIndex((p) => Math.max(0, p - 1));
                      setSelectedRedactionId(null);
                    }}
                    className="p-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white disabled:opacity-30 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="font-mono text-zinc-300 font-bold">
                    Page {currentPageIndex + 1} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={currentPageIndex >= totalPages - 1}
                    onClick={() => {
                      setCurrentPageIndex((p) => Math.min(totalPages - 1, p + 1));
                      setSelectedRedactionId(null);
                    }}
                    className="p-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white disabled:opacity-30 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Mode Hint */}
                <span className="text-[11px] text-zinc-400 hidden sm:inline-block">
                  {redactMode === 'area'
                    ? 'Click and drag on the page to mark a redaction box'
                    : redactMode === 'text'
                    ? 'Drag over text lines to mark for redaction'
                    : 'Search and mark matches for redaction'}
                </span>

                {/* Zoom Controls */}
                <div className="flex items-center gap-1 bg-zinc-900 p-1 rounded-xl border border-zinc-800 text-xs">
                  <button
                    type="button"
                    onClick={() => setZoomLevel((z) => Math.max(0.7, z - 0.15))}
                    className="p-1 text-zinc-400 hover:text-white cursor-pointer"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-[10px] font-mono text-zinc-400 px-1">
                    {Math.round(zoomLevel * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setZoomLevel((z) => Math.min(1.8, z + 0.15))}
                    className="p-1 text-zinc-400 hover:text-white cursor-pointer"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoomLevel(1.0)}
                    className="p-1 text-zinc-400 hover:text-white cursor-pointer ml-1"
                    title="Reset Zoom"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Scrollable Canvas Viewport */}
              <div
                className="bg-[#07070b] border border-zinc-800/90 rounded-2xl p-4 overflow-auto flex justify-center min-h-[500px] max-h-[640px] relative select-none"
                onClick={() => setSelectedRedactionId(null)}
              >
                <div
                  ref={canvasContainerRef}
                  onMouseDown={handleCanvasMouseDown}
                  onMouseMove={handleCanvasMouseMove}
                  onMouseUp={handleCanvasMouseUp}
                  onTouchStart={(e) => {
                    if (e.touches.length === 1) {
                      handleCanvasStart(e.touches[0].clientX, e.touches[0].clientY);
                    }
                  }}
                  onTouchMove={(e) => {
                    if (e.touches.length === 1 && isDrawingArea) {
                      handleCanvasMove(e.touches[0].clientX, e.touches[0].clientY);
                    }
                  }}
                  onTouchEnd={handleCanvasMouseUp}
                  style={{ touchAction: isDrawingArea ? 'none' : 'auto' }}
                  className="relative inline-block shadow-2xl rounded cursor-crosshair"
                >
                  {/* Base PDF Canvas */}
                  <canvas ref={pdfCanvasRef} className="block rounded max-w-full h-auto" />

                  {/* Redactions on Current Page */}
                  {currentPageRedactions.map((red) => {
                    const isSelected = selectedRedactionId === red.id;
                    const leftPct = red.xPct * 100;
                    const topPct = red.yPct * 100;
                    const widthPct = red.wPct * 100;
                    const heightPct = red.hPct * 100;

                    const labelText =
                      red.label === 'REDACTED'
                        ? 'REDACTED'
                        : red.label === 'CONFIDENTIAL'
                        ? 'CONFIDENTIAL'
                        : red.label === 'CUSTOM' && red.customLabelText
                        ? red.customLabelText
                        : '';

                    return (
                      <div
                        key={red.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedRedactionId(red.id);
                        }}
                        onMouseDown={(e) => handleItemMouseDown(e, red.id, 'move')}
                        onTouchStart={(e) => {
                          e.stopPropagation();
                          if (e.touches.length === 1) {
                            handleItemTouchStart(e.touches[0], red.id, 'move');
                          }
                        }}
                        style={{
                          left: `${leftPct}%`,
                          top: `${topPct}%`,
                          width: `${widthPct}%`,
                          height: `${heightPct}%`,
                          backgroundColor: red.color || '#000000',
                          touchAction: 'none',
                        }}
                        className={`absolute rounded-xs cursor-move flex items-center justify-center transition-all ${
                          isSelected
                            ? 'ring-2 ring-rose-500 ring-offset-1 ring-offset-black z-30 shadow-[0_0_15px_rgba(244,63,94,0.45)]'
                            : 'hover:ring-1 hover:ring-rose-400/80 z-20'
                        }`}
                      >
                        {/* Redaction Label Text */}
                        {labelText && (
                          <span
                            className={`text-[9px] font-bold font-mono uppercase tracking-wider select-none px-1 text-center truncate ${
                              red.color === '#ffffff' ? 'text-black' : 'text-white'
                            }`}
                          >
                            {labelText}
                          </span>
                        )}

                        {/* Top Indicator Badge */}
                        <span className="absolute -top-3.5 left-0 text-[8.5px] font-mono px-1 py-0.2 rounded bg-black/90 text-rose-300 border border-rose-800/80 pointer-events-none truncate max-w-[100px]">
                          {red.label !== 'None' ? red.label : 'Redaction'}
                        </span>

                        {/* Corner Resize Handle */}
                        {isSelected && (
                          <div
                            onMouseDown={(e) => handleItemMouseDown(e, red.id, 'resize')}
                            onTouchStart={(e) => {
                              e.stopPropagation();
                              if (e.touches.length === 1) {
                                handleItemTouchStart(e.touches[0], red.id, 'resize');
                              }
                            }}
                            style={{ touchAction: 'none' }}
                            className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 bg-rose-500 hover:bg-rose-400 border border-black rounded-xs cursor-nwse-resize z-40 shadow-sm transition-transform hover:scale-110"
                            title="Drag to resize redaction"
                          />
                        )}
                      </div>
                    );
                  })}

                  {/* Active Drawing Box Preview */}
                  {isDrawingArea && currentDrawingRect && (
                    <div
                      style={{
                        left: `${currentDrawingRect.x * 100}%`,
                        top: `${currentDrawingRect.y * 100}%`,
                        width: `${currentDrawingRect.w * 100}%`,
                        height: `${currentDrawingRect.h * 100}%`,
                        backgroundColor: selectedColor || '#000000',
                      }}
                      className="absolute border-2 border-rose-500 bg-rose-500/20 opacity-90 rounded-xs pointer-events-none z-30 flex items-center justify-center"
                    >
                      {selectedLabel !== 'None' && (
                        <span className="text-[9px] font-bold font-mono text-white">
                          {selectedLabel}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* RIGHT PANEL: REDACTION CONTROLS & REVIEW (4 COLS) */}
            <div className="lg:col-span-4 space-y-4">
              {/* Appearance Defaults */}
              <div className="p-4 rounded-2xl bg-[#0a0a10] border border-zinc-800 space-y-3.5">
                <div className="flex items-center justify-between pb-2 border-b border-zinc-800">
                  <span className="text-xs font-bold text-white uppercase tracking-wider">
                    Redaction Appearance
                  </span>
                  <span className="text-[10px] text-zinc-500">Default Style</span>
                </div>

                {/* Color Selector */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-zinc-400 block">Box Color</label>
                  <div className="flex items-center gap-2">
                    {[
                      { hex: '#000000', label: 'Black' },
                      { hex: '#1e293b', label: 'Charcoal' },
                      { hex: '#ffffff', label: 'White' },
                    ].map((col) => (
                      <button
                        key={col.hex}
                        type="button"
                        onClick={() => {
                          setSelectedColor(col.hex);
                          if (selectedRedactionId) {
                            handleUpdateRedaction(selectedRedactionId, { color: col.hex });
                          }
                        }}
                        className={`flex-1 py-1.5 px-2 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                          selectedColor === col.hex
                            ? 'border-rose-500 bg-rose-950/40 text-rose-200 ring-1 ring-rose-500/50'
                            : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white'
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-full border border-zinc-600"
                          style={{ backgroundColor: col.hex }}
                        />
                        <span>{col.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Optional Redaction Label */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-zinc-400 block">
                    Overlay Label
                  </label>
                  <select
                    value={selectedLabel}
                    onChange={(e) => {
                      const lbl = e.target.value as RedactLabel;
                      setSelectedLabel(lbl);
                      if (selectedRedactionId) {
                        handleUpdateRedaction(selectedRedactionId, { label: lbl });
                      }
                    }}
                    className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-white cursor-pointer focus:outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500/50"
                  >
                    <option value="None">None (Solid Color)</option>
                    <option value="REDACTED">REDACTED</option>
                    <option value="CONFIDENTIAL">CONFIDENTIAL</option>
                  </select>
                </div>
              </div>

              {/* Selected Redaction Inspector */}
              {selectedRedaction && (
                <div className="p-4 rounded-2xl bg-[#0a0a10] border border-rose-800/80 space-y-3 animate-in fade-in">
                  <div className="flex items-center justify-between pb-2 border-b border-zinc-800">
                    <span className="text-xs font-bold text-rose-400 uppercase tracking-wider">
                      Active Selection
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteRedaction(selectedRedaction.id)}
                      className="p-1 rounded text-rose-400 hover:text-rose-200 hover:bg-rose-950/60 cursor-pointer"
                      title="Delete this redaction"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="text-xs space-y-1.5 text-zinc-300 font-mono">
                    <div className="flex justify-between">
                      <span className="text-zinc-500">Page:</span>
                      <span>Page {selectedRedaction.pageIndex + 1}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-500">Source:</span>
                      <span className="capitalize">{selectedRedaction.source}</span>
                    </div>
                    {selectedRedaction.associatedText && (
                      <div className="pt-1">
                        <span className="text-zinc-500 block text-[10px]">Target Text:</span>
                        <span className="text-rose-300 truncate block text-[11px] bg-zinc-900 p-1 rounded">
                          "{selectedRedaction.associatedText}"
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Review Redactions List */}
              <div className="p-4 rounded-2xl bg-[#0a0a10] border border-zinc-800 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-zinc-800">
                  <span className="text-xs font-bold text-white uppercase tracking-wider">
                    Review Redactions ({redactions.length})
                  </span>
                </div>

                {redactions.length === 0 ? (
                  <div className="text-center py-6 text-zinc-500 text-xs">
                    No redactions marked yet. Draw a box or search to mark sensitive areas.
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {redactions.map((r, i) => (
                      <div
                        key={r.id}
                        onClick={() => {
                          setSelectedRedactionId(r.id);
                          setCurrentPageIndex(r.pageIndex);
                        }}
                        className={`p-2 rounded-lg text-xs flex items-center justify-between cursor-pointer transition-colors ${
                          selectedRedactionId === r.id
                            ? 'bg-rose-950/60 border border-rose-800 text-white'
                            : 'bg-zinc-900/60 hover:bg-zinc-900 text-zinc-400 hover:text-white border border-transparent'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-xs shrink-0"
                            style={{ backgroundColor: r.color || '#000' }}
                          />
                          <span className="truncate font-mono">
                            #{i + 1} • Page {r.pageIndex + 1} ({r.label !== 'None' ? r.label : 'Box'})
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteRedaction(r.id);
                          }}
                          className="text-zinc-500 hover:text-rose-400 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
