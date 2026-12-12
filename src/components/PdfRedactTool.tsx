import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  GlassButton,
  GlassTabs,
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupText,
} from '@/components/liquid-glass';
import {
  GlassDialog,
  GlassDialogContent,
  GlassDialogIcon,
  GlassDialogTitle,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogClose,
} from '@/components/liquid-glass/glass-dialog';
import { GlassInput } from '@/components/liquid-glass/glass-input';
import { GlassSelect } from '@/components/liquid-glass/glass-select';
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
      const loadingTask = pdfjsLib.getDocument({ isEvalSupported: false, data: safeCloneBytes(pristine) });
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
        const loadingTask = pdfjsLib.getDocument({ isEvalSupported: false, data: safeCloneBytes(pdfBytes) });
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
          'Redaction blocked: some hidden text could still be read. Please try again.'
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 xs:p-5 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.08] dark:border-white/[0.10] shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-rose-500/10 dark:bg-rose-500/12 border border-rose-500/20 dark:border-rose-500/25 text-rose-500 dark:text-rose-400 flex items-center justify-center shrink-0">
            <Lock className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-semibold text-[#1D1D1F] dark:text-white tracking-tight">
                PDF Redact
              </h2>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-rose-500/10 dark:bg-rose-500/12 text-rose-600 dark:text-rose-300 border border-rose-500/20 dark:border-rose-500/25">
                Permanent Removal
              </span>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Permanently remove sensitive information from PDFs.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto flex-wrap w-full sm:w-auto justify-end">
          {pdfBytes && !exportResult && (
            <>
              <GlassButton
                type="button"
                size="sm"
                material="tinted"
                onClick={handleRemoveFile}
                className="bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 hover:text-white text-xs font-semibold"
                title="Remove selected PDF file and select another"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                <span>Remove File</span>
              </GlassButton>
              <GlassButton
                type="button"
                size="sm"
                material="tinted"
                onClick={() => fileInputRef.current?.click()}
                className="bg-black/[0.05] dark:bg-white/[0.08] hover:bg-black/[0.10] dark:hover:bg-white/[0.12] text-[#1D1D1F] dark:text-zinc-200 hover:text-black dark:hover:text-white text-xs font-semibold"
              >
                Replace PDF
              </GlassButton>
            </>
          )}
        </div>
      </div>

      {/* Error Notice */}
      {errorMessage && (
        <div className="p-4 bg-rose-500/12 border border-rose-500/25 text-rose-200 text-xs rounded-2xl flex items-start gap-3 animate-in fade-in">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div className="flex-1 space-y-1">
            <span className="font-semibold block">Security & Processing Alert</span>
            <p>{errorMessage}</p>
          </div>
          <GlassButton
            type="button"
            size="sm"
            material="tinted"
            aria-label="Dismiss error"
            onClick={() => setErrorMessage(null)}
            className="bg-rose-500/15 hover:bg-rose-500/25 text-rose-200"
          >
            <X className="w-4 h-4" />
          </GlassButton>
        </div>
      )}

      {/* CONFIRMATION MODAL BEFORE PERMANENT REDACTION */}
      <GlassDialog alert open={showConfirmModal} onOpenChange={setShowConfirmModal}>
        <GlassDialogContent className="text-[#1D1D1F] dark:text-[#F5F5F7] w-[min(26rem,calc(100%-2rem))]">
          <GlassDialogIcon className="bg-rose-500/12 border border-rose-500/25 text-rose-500 dark:text-rose-400 mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </GlassDialogIcon>

          <GlassDialogTitle className="text-center text-[#1D1D1F] dark:text-[#F5F5F7]">
            Apply Permanent Redactions?
          </GlassDialogTitle>
          <GlassDialogDescription className="text-center text-[#98989D] text-xs leading-relaxed">
            Selected areas will be permanently blacked out and cannot be undone. Pages will be saved as flat images so hidden text cannot be copied.
          </GlassDialogDescription>

          <div className="p-3 bg-[#141416] rounded-xl border border-white/[0.08] text-xs space-y-1.5">
            <div className="flex justify-between">
              <span className="text-[#98989D]">Marked areas:</span>
              <span className="font-semibold text-rose-400 font-mono tabular-nums">{redactions.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#98989D]">Pages affected:</span>
              <span className="font-semibold text-[#F5F5F7] font-mono tabular-nums">
                {new Set(redactions.map((r) => r.pageIndex)).size}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#98989D]">Hidden file info:</span>
              <span className="font-semibold text-emerald-400 font-mono">Removed</span>
            </div>
          </div>

          <GlassDialogFooter>
            <GlassDialogClose variant="quiet" onClick={() => setShowConfirmModal(false)}>
              Cancel
            </GlassDialogClose>
            <GlassDialogClose
              variant="solid"
              className="bg-rose-600! hover:bg-rose-500! text-white!"
              onClick={handleApplyRedactions}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Apply Redactions</span>
            </GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

      {/* RESULT & VERIFICATION SCREEN */}
      {exportResult && (
        <div
          id="redact-result-card"
          data-result-area="true"
          className="bg-[#1C1C1E] border border-white/[0.10] rounded-2xl p-6 sm:p-8 text-center space-y-6 animate-in zoom-in-95"
        >
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/12 border border-emerald-500/25 text-emerald-400 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-7 h-7 text-emerald-400" />
          </div>

          <div className="space-y-1.5">
            <h3 className="text-xl font-bold text-white">✓ Redaction Complete</h3>
            <p className="text-xs text-zinc-400">
              Redactions applied: <span className="font-bold text-white font-mono">{exportResult.redactionsCount}</span>
            </p>
          </div>

          {/* Verification Audit Badges */}
          <div className="max-w-md mx-auto p-4 rounded-xl bg-[#141416] border border-white/[0.08] text-xs space-y-2.5 text-left">
            <div className="flex items-center justify-between">
              <span className="text-[#98989D]">Filename:</span>
              <span className="font-semibold text-[#F5F5F7] font-mono truncate max-w-[220px]">
                {exportResult.fileName}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#98989D]">Content Irrecoverable:</span>
              <span className="font-semibold text-emerald-400 font-mono flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                VERIFIED (0 Leaks)
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#98989D]">Text Selection & Copy Proof:</span>
              <span className="font-semibold text-emerald-400 font-mono">Check exported redactions</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#98989D]">Document Metadata:</span>
              <span className="font-semibold text-emerald-400 font-mono">Sanitized</span>
            </div>

            {exportResult.log && exportResult.log.length > 0 && (
              <div className="pt-2 border-t border-white/[0.08] text-[11px] text-[#98989D] font-mono space-y-1">
                {exportResult.log.map((line, idx) => (
                  <div key={idx} className="truncate">
                    {line}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <GlassButton
              type="button"
              size="lg"
              material="tinted"
              onClick={handleDownload}
              className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs"
            >
              <Download className="w-4 h-4" />
              <span>Download Redacted PDF</span>
            </GlassButton>

            <GlassButton
              type="button"
              size="lg"
              material="tinted"
              onClick={() => {
                setExportResult(null);
                setErrorMessage(null);
              }}
              className="w-full sm:w-auto bg-black/[0.05] dark:bg-white/[0.08] hover:bg-black/[0.10] dark:hover:bg-white/[0.12] text-xs font-semibold text-[#1D1D1F] dark:text-zinc-200"
            >
              Redact Another
            </GlassButton>
          </div>
        </div>
      )}

      {/* UPLOAD VIEW (WHEN NO PDF LOADED) */}
      {!pdfBytes && !exportResult && (
        <div data-upload-area="true" className="bg-[#1C1C1E] border border-white/[0.10] rounded-2xl p-6 sm:p-8 space-y-6">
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
            className={`cursor-pointer border border-dashed rounded-3xl p-8 sm:p-12 text-center transition-all group ${
              isDraggingFile
                ? 'border-rose-400/70 bg-rose-950/25 scale-[1.01]'
                : 'border-white/[0.16] hover:border-rose-400/50 bg-white/[0.02] hover:bg-white/[0.04]'
            }`}
          >
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-rose-500/12 border border-rose-500/25 text-rose-400 flex items-center justify-center group-hover:scale-105 transition-transform">
              <Lock className="w-8 h-8" />
            </div>

            <h3 className="text-base sm:text-lg font-semibold text-white mb-1.5">
              Drop your PDF here
            </h3>

            <p className="text-xs sm:text-sm text-zinc-400 max-w-md mx-auto leading-relaxed mb-6">
              or <span className="text-rose-400 font-semibold underline">Browse Files</span> to redact text, sensitive data, or custom areas
            </p>

            <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs transition-all">
              <span>Select PDF Document</span>
            </div>

            <div className="mt-8 pt-6 border-t border-white/[0.08] flex items-center justify-center gap-4 text-[11px] text-zinc-500">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                Browser-based redaction
              </span>
              <span>•</span>
              <span>Vector Text & Metadata Sanitization</span>
            </div>
          </div>
        </div>
      )}

      {/* REDACTION WORKSPACE (WHEN DOCUMENT LOADED) */}
      {pdfBytes && !exportResult && (
        <div className="bg-[#1C1C1E] border border-white/[0.10] rounded-2xl p-4 sm:p-6 space-y-4">
          {/* Top Document Details & Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.08]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-rose-500/12 text-rose-400 border border-rose-500/25 flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <span className="text-xs font-semibold text-[#F5F5F7] truncate block max-w-[200px]" title={docName}>
                  {docName}
                </span>
                <span className="text-[10px] text-[#98989D] font-mono block tabular-nums">
                  {formatFileSize(docFileSize)} • {totalPages} Page(s) • {redactions.length} Marked
                </span>
              </div>
            </div>

            {/* REDACTION TOOLS TOOLBAR: Select Text | Redact Area | Search & Redact */}
            <GlassTabs<RedactMode>
              aria-label="Redaction mode"
              size="sm"
              value={redactMode}
              onValueChange={setRedactMode}
              highlightClassName="bg-rose-600 text-white"
              options={[
                { value: 'text', label: 'Select Text', icon: <Type className="w-3.5 h-3.5" /> },
                { value: 'area', label: 'Redact Area', icon: <Square className="w-3.5 h-3.5" /> },
                { value: 'search', label: 'Search & Redact', icon: <Search className="w-3.5 h-3.5" /> },
              ]}
            />

            {/* Undo / Redo & Apply Button */}
            <div className="flex items-center gap-2">
              <GlassButtonGroup size="sm" material="tinted" aria-label="Redaction history" className="bg-black/[0.05] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-zinc-300">
                <GlassButtonGroupItem
                  type="button"
                  disabled={historyIndex <= 0}
                  onClick={handleUndo}
                  aria-label="Undo"
                  title="Undo"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                </GlassButtonGroupItem>
                <GlassButtonGroupItem
                  type="button"
                  disabled={historyIndex >= history.length - 1}
                  onClick={handleRedo}
                  aria-label="Redo"
                  title="Redo"
                >
                  <Redo2 className="w-3.5 h-3.5" />
                </GlassButtonGroupItem>
              </GlassButtonGroup>

              {redactions.length > 0 && (
                <GlassButton
                  type="button"
                  size="sm"
                  material="tinted"
                  onClick={handleClearAll}
                  className="bg-black/[0.05] dark:bg-white/[0.08] hover:bg-black/[0.10] dark:hover:bg-white/[0.12] text-xs font-semibold text-[#1D1D1F] dark:text-zinc-300 hover:text-black dark:hover:text-white"
                >
                  <Eraser className="w-3.5 h-3.5" />
                  <span>Clear All</span>
                </GlassButton>
              )}

              <GlassButton
                type="button"
                size="md"
                material="tinted"
                disabled={redactions.length === 0 || isProcessing}
                onClick={() => setShowConfirmModal(true)}
                className="bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs"
              >
                {isProcessing ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Lock className="w-3.5 h-3.5" />
                )}
                <span>Apply Redactions →</span>
              </GlassButton>
            </div>
          </div>

          {/* SEARCH & REDACT BAR (WHEN IN SEARCH MODE) */}
          {redactMode === 'search' && (
            <div className="p-3 bg-[#141416] border border-white/[0.08] rounded-xl flex flex-wrap items-center justify-between gap-3 animate-in fade-in">
              <div className="flex items-center gap-2 flex-1 min-w-[240px]">
                <span className="text-xs font-semibold text-zinc-400">Search:</span>
                <GlassInput
                  size="sm"
                  material="tinted"
                  clearable={false}
                  value={searchQuery}
                  onValueChange={setSearchQuery}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleExecuteSearch();
                  }}
                  start={<Search className="w-3.5 h-3.5 text-zinc-400" />}
                  placeholder="Enter sensitive word, SSN, email, or account number..."
                  className="flex-1 bg-black/[0.05] dark:bg-white/[0.06] text-[#1D1D1F] dark:text-white"
                  inputClassName="font-mono text-xs text-[#1D1D1F] dark:text-white placeholder-zinc-500"
                />
                <GlassButton
                  type="button"
                  size="sm"
                  material="tinted"
                  disabled={isSearching || !searchQuery.trim()}
                  onClick={handleExecuteSearch}
                  className="bg-black/[0.05] dark:bg-white/[0.08] hover:bg-black/[0.10] dark:hover:bg-white/[0.12] text-[#1D1D1F] dark:text-white text-xs font-semibold"
                >
                  {isSearching ? 'Searching...' : 'Find Matches'}
                </GlassButton>
              </div>

              {searchResults.length > 0 && (
                <GlassButton
                  type="button"
                  size="sm"
                  material="tinted"
                  onClick={handleRedactAllSearchMatches}
                  className="bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Redact All ({searchResults.length} Matches)</span>
                </GlassButton>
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
                <GlassButtonGroup size="sm" material="tinted" aria-label="Page navigation" className="bg-black/[0.05] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-[#F5F5F7]">
                  <GlassButtonGroupItem
                    type="button"
                    disabled={currentPageIndex === 0}
                    onClick={() => {
                      setCurrentPageIndex((p) => Math.max(0, p - 1));
                      setSelectedRedactionId(null);
                    }}
                    aria-label="Previous page"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </GlassButtonGroupItem>
                  <GlassButtonGroupText className="font-mono text-xs text-[#1D1D1F] dark:text-[#F5F5F7] font-semibold tabular-nums">
                    Page {currentPageIndex + 1} of {totalPages}
                  </GlassButtonGroupText>
                  <GlassButtonGroupItem
                    type="button"
                    disabled={currentPageIndex >= totalPages - 1}
                    onClick={() => {
                      setCurrentPageIndex((p) => Math.min(totalPages - 1, p + 1));
                      setSelectedRedactionId(null);
                    }}
                    aria-label="Next page"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </GlassButtonGroupItem>
                </GlassButtonGroup>

                {/* Mode Hint */}
                <span className="text-[11px] text-[#98989D] hidden sm:inline-block">
                  {redactMode === 'area'
                    ? 'Click and drag on the page to mark a redaction box'
                    : redactMode === 'text'
                    ? 'Drag over text lines to mark for redaction'
                    : 'Search and mark matches for redaction'}
                </span>

                {/* Zoom Controls */}
                <GlassButtonGroup size="sm" material="tinted" aria-label="Zoom controls" className="bg-black/[0.05] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-[#F5F5F7]">
                  <GlassButtonGroupItem
                    type="button"
                    onClick={() => setZoomLevel((z) => Math.max(0.7, z - 0.15))}
                    aria-label="Zoom out"
                    title="Zoom Out"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </GlassButtonGroupItem>
                  <GlassButtonGroupText className="text-[10px] font-mono text-[#F5F5F7] tabular-nums">
                    {Math.round(zoomLevel * 100)}%
                  </GlassButtonGroupText>
                  <GlassButtonGroupItem
                    type="button"
                    onClick={() => setZoomLevel((z) => Math.min(1.8, z + 0.15))}
                    aria-label="Zoom in"
                    title="Zoom In"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </GlassButtonGroupItem>
                  <GlassButtonGroupItem
                    type="button"
                    onClick={() => setZoomLevel(1.0)}
                    aria-label="Reset zoom"
                    title="Reset Zoom"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </GlassButtonGroupItem>
                </GlassButtonGroup>
              </div>

              {/* Scrollable Canvas Viewport */}
              <div
                className="bg-[#0D0D0F] border border-white/[0.08] rounded-2xl p-4 overflow-auto flex justify-center min-h-[500px] max-h-[640px] relative select-none"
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
                  className="relative inline-block shadow-md rounded cursor-crosshair"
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
                            ? 'ring-2 ring-rose-500 z-30'
                            : 'hover:ring-1 hover:ring-rose-400/70 z-20'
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
                        <span className="absolute -top-3.5 left-0 text-[8.5px] font-mono px-1 py-0.2 rounded bg-black/90 text-rose-300 border border-rose-500/30 pointer-events-none truncate max-w-[100px]">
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
                      className="absolute border border-rose-500 bg-rose-500/20 opacity-90 rounded-xs pointer-events-none z-30 flex items-center justify-center"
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
              <div className="p-4 rounded-2xl bg-[#141416] border border-white/[0.08] space-y-3.5">
                <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
                  <span className="text-xs font-semibold text-white uppercase tracking-wider">
                    Redaction Appearance
                  </span>
                  <span className="text-[10px] text-zinc-500">Default Style</span>
                </div>

                {/* Color Selector */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-zinc-400 block">Box Color</label>
                  <div className="flex items-center gap-2">
                    {[
                      { hex: '#000000', label: 'Black' },
                      { hex: '#1e293b', label: 'Charcoal' },
                      { hex: '#ffffff', label: 'White' },
                    ].map((col) => (
                      <GlassButton
                        key={col.hex}
                        type="button"
                        size="sm"
                        material="tinted"
                        onClick={() => {
                          setSelectedColor(col.hex);
                          if (selectedRedactionId) {
                            handleUpdateRedaction(selectedRedactionId, { color: col.hex });
                          }
                        }}
                        className={`flex-1 text-xs font-semibold ${
                          selectedColor === col.hex
                            ? 'bg-rose-500/20 text-rose-700 dark:text-rose-200'
                            : 'bg-black/[0.05] dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-white'
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-full border border-white/[0.2]"
                          style={{ backgroundColor: col.hex }}
                        />
                        <span>{col.label}</span>
                      </GlassButton>
                    ))}
                  </div>
                </div>

                {/* Optional Redaction Label */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold text-zinc-400 block">
                    Overlay Label
                  </span>
                  <GlassSelect
                    label={<span className="sr-only">Overlay Label</span>}
                    value={selectedLabel}
                    onValueChange={(val) => {
                      if (!val) return;
                      const lbl = val as RedactLabel;
                      setSelectedLabel(lbl);
                      if (selectedRedactionId) {
                        handleUpdateRedaction(selectedRedactionId, { label: lbl });
                      }
                    }}
                    className="w-full"
                    options={[
                      { value: 'None', label: 'None (Solid Color)' },
                      { value: 'REDACTED', label: 'REDACTED' },
                      { value: 'CONFIDENTIAL', label: 'CONFIDENTIAL' },
                    ]}
                  />
                </div>
              </div>

              {/* Selected Redaction Inspector */}
              {selectedRedaction && (
                <div className="p-4 rounded-2xl bg-[#141416] border border-rose-500/30 space-y-3 animate-in fade-in">
                  <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
                    <span className="text-xs font-semibold text-rose-400 uppercase tracking-wider">
                      Active Selection
                    </span>
                    <GlassButton
                      type="button"
                      size="sm"
                      material="tinted"
                      aria-label="Delete this redaction"
                      onClick={() => handleDeleteRedaction(selectedRedaction.id)}
                      className="bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 hover:text-white"
                      title="Delete this redaction"
                    >
                      <Trash2 className="w-4 h-4" />
                    </GlassButton>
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
                        <span className="text-rose-300 truncate block text-[11px] bg-white/[0.04] p-1 rounded">
                          "{selectedRedaction.associatedText}"
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Review Redactions List */}
              <div className="p-4 rounded-2xl bg-[#141416] border border-white/[0.08] space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
                  <span className="text-xs font-semibold text-white uppercase tracking-wider">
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
                            ? 'bg-rose-500/15 border border-rose-500/30 text-white'
                            : 'bg-white/[0.04] hover:bg-white/[0.07] text-zinc-400 hover:text-white border border-transparent'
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
