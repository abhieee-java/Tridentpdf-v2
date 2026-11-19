import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  FileText,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Download,
  X,
  Plus,
  Minus,
  Trash2,
  Undo2,
  Redo2,
  Layers,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize2,
  RotateCcw,
  ShieldCheck,
  CheckSquare,
  CircleDot,
  ListFilter,
  Calendar,
  Type,
  Settings2,
  Eye,
  Edit,
  Eraser,
  Sliders,
  ArrowRight
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { AppTool, FormExportOptions, FormFieldItem, FormFieldType, FormToolMode } from '../types';
import { formatFileSize, inspectPdfQuickly, triggerFileDownload, safeCloneBytes } from '../utils/pdfHelper';
import {
  createBlankFormTemplatePdf,
  detectPdfFormFields,
  exportPdfForm,
  PageDimension,
  validateFormFields,
} from '../utils/formEngine';
import * as pdfjsLib from 'pdfjs-dist';
import { setActiveDocument, getActiveDocument } from '../utils/activeDocumentStore';
import { revealElement, scrollToUploadArea } from '../utils/scrollHelper';

interface PdfFormsToolProps {
  initialPdfBytes?: Uint8Array;
  initialDocName?: string;
  onSwitchTool: (tool: AppTool) => void;
  onOpenUploader?: () => void;
  onLoadGlobalDocument?: (bytes: Uint8Array, name: string) => void;
}

export const PdfFormsTool: React.FC<PdfFormsToolProps> = ({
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
  const [pageDimensions, setPageDimensions] = useState<PageDimension[]>([]);
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);

  // Tool Mode: 'fill' | 'create'
  const [toolMode, setToolMode] = useState<FormToolMode>('fill');

  // Fields & History
  const [fields, setFields] = useState<FormFieldItem[]>([]);
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);
  const [history, setHistory] = useState<FormFieldItem[][]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);

  // Export Settings
  const [flattenOnExport, setFlattenOnExport] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportSuccess, setExportSuccess] = useState<{
    bytes: Uint8Array;
    fileName: string;
    fieldCount: number;
    pageCount: number;
  } | null>(null);

  // UI & Canvas Controls
  const [zoomLevel, setZoomLevel] = useState<number>(1.0);
  const [isLoadingDoc, setIsLoadingDoc] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  // Drag / Resize State on Canvas
  const [activeDrag, setActiveDrag] = useState<{
    fieldId: string;
    type: 'move' | 'resize';
    startX: number;
    startY: number;
    initialXPct: number;
    initialYPct: number;
    initialWPct: number;
    initialHPct: number;
  } | null>(null);

  // Helper to push history state
  const updateFieldsWithHistory = useCallback((newFields: FormFieldItem[]) => {
    setFields(newFields);
    setHistory((prev) => {
      const sliced = prev.slice(0, historyIndex + 1);
      return [...sliced, newFields];
    });
    setHistoryIndex((prev) => prev + 1);
  }, [historyIndex]);

  // Load document and detect form fields
  const loadDocument = async (bytes: Uint8Array, name: string, notifyGlobal = true) => {
    setIsLoadingDoc(true);
    setErrorMessage(null);
    setValidationErrors([]);
    setExportSuccess(null);
    setSelectedFieldId(null);

    try {
      const pristine = safeCloneBytes(bytes);
      const detected = await detectPdfFormFields(safeCloneBytes(pristine));

      setPdfBytes(safeCloneBytes(pristine));
      setDocName(name);
      setTotalPages(detected.totalPages);
      setPageDimensions(detected.pageDimensions);
      setCurrentPageIndex(0);

      setFields(detected.fields);
      setHistory([detected.fields]);
      setHistoryIndex(0);

      // If existing fields were found, default to 'fill', otherwise if 0 fields default to 'fill' or allow 'create'
      if (detected.fields.length > 0) {
        setToolMode('fill');
      }

      if (notifyGlobal) {
        if (onLoadGlobalDocument) {
          onLoadGlobalDocument(safeCloneBytes(pristine), name);
        } else {
          setActiveDocument(
            {
              name,
              type: 'pdf',
              pdfBytes: safeCloneBytes(pristine),
              totalPages: detected.totalPages,
              fileSize: pristine.length,
            },
            []
          );
        }
      }
    } catch (err: any) {
      console.error('Failed to load PDF Form:', err);
      setErrorMessage(`Failed to open PDF Form: ${err?.message || 'Unsupported or encrypted document.'}`);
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
      setPdfBytes(null);
      setFields([]);
      setExportSuccess(null);
    }
    prevInitialPdfBytesRef.current = initialPdfBytes;
  }, [initialPdfBytes, initialDocName]);

  // Render PDF page to canvas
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

        // Base scale * zoomLevel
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
          console.warn('Canvas render error:', err);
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
      setFields(history[nextIndex]);
    }
  };

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      const nextIndex = historyIndex + 1;
      setHistoryIndex(nextIndex);
      setFields(history[nextIndex]);
    }
  };

  // Add New Field in Create Mode
  const handleAddField = (type: FormFieldType) => {
    const existingTypeCount = fields.filter((f) => f.type === type).length + 1;
    const autoName = `${type}_field_${existingTypeCount}`;

    let wPct = 0.35;
    let hPct = 0.04;
    let defaultValue = '';
    let checked = false;
    let options: string[] | undefined = undefined;

    if (type === 'checkbox') {
      wPct = 0.04;
      hPct = 0.03;
      checked = false;
    } else if (type === 'radio') {
      wPct = 0.04;
      hPct = 0.03;
      checked = false;
      defaultValue = `Option ${existingTypeCount}`;
    } else if (type === 'dropdown') {
      wPct = 0.35;
      hPct = 0.04;
      options = ['Option 1', 'Option 2', 'Option 3'];
      defaultValue = 'Option 1';
    } else if (type === 'date') {
      wPct = 0.3;
      hPct = 0.04;
      defaultValue = new Date().toISOString().slice(0, 10);
    }

    // Default centered position staggered slightly
    const stagger = (fields.length % 5) * 0.05;
    const newField: FormFieldItem = {
      id: `field_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      name: autoName,
      type,
      pageIndex: currentPageIndex,
      xPct: 0.15 + stagger,
      yPct: 0.2 + stagger,
      wPct,
      hPct,
      value: defaultValue,
      checked,
      required: false,
      fontSize: 11,
      alignment: 'left',
      options,
      radioGroup: type === 'radio' ? 'radio_group_1' : undefined,
      radioValue: type === 'radio' ? `Option ${existingTypeCount}` : undefined,
    };

    const nextFields = [...fields, newField];
    updateFieldsWithHistory(nextFields);
    setSelectedFieldId(newField.id);
  };

  // Delete Selected Field
  const handleDeleteField = (fieldId: string) => {
    const nextFields = fields.filter((f) => f.id !== fieldId);
    updateFieldsWithHistory(nextFields);
    if (selectedFieldId === fieldId) {
      setSelectedFieldId(null);
    }
  };

  // Update Individual Field Property
  const handleUpdateFieldProperty = (
    fieldId: string,
    updates: Partial<FormFieldItem>
  ) => {
    const nextFields = fields.map((f) => {
      if (f.id === fieldId) {
        return { ...f, ...updates };
      }
      // Handle radio button exclusive selection in same group
      if (
        updates.checked &&
        f.type === 'radio' &&
        f.radioGroup &&
        f.radioGroup === updates.radioGroup
      ) {
        return { ...f, checked: false };
      }
      return f;
    });
    updateFieldsWithHistory(nextFields);
  };

  // Clear All Form Fields Values
  const handleClearAllValues = () => {
    const nextFields = fields.map((f) => ({
      ...f,
      value: f.type === 'dropdown' && f.options ? f.options[0] || '' : '',
      checked: false,
    }));
    updateFieldsWithHistory(nextFields);
  };

  // Canvas Mouse / Touch Handlers for Drag & Resize
  const startDragField = (clientX: number, clientY: number, fieldId: string, type: 'move' | 'resize') => {
    setSelectedFieldId(fieldId);

    const field = fields.find((f) => f.id === fieldId);
    if (!field) return;

    setActiveDrag({
      fieldId,
      type,
      startX: clientX,
      startY: clientY,
      initialXPct: field.xPct,
      initialYPct: field.yPct,
      initialWPct: field.wPct,
      initialHPct: field.hPct,
    });
  };

  const handleCanvasMouseDown = (e: React.MouseEvent, fieldId: string, type: 'move' | 'resize') => {
    e.stopPropagation();
    startDragField(e.clientX, e.clientY, fieldId, type);
  };

  const handleCanvasTouchStart = (touch: React.Touch, fieldId: string, type: 'move' | 'resize') => {
    startDragField(touch.clientX, touch.clientY, fieldId, type);
  };

  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!activeDrag || !canvasContainerRef.current) return;

      const containerRect = canvasContainerRef.current.getBoundingClientRect();
      const deltaX = (e.clientX - activeDrag.startX) / containerRect.width;
      const deltaY = (e.clientY - activeDrag.startY) / containerRect.height;

      setFields((prev) =>
        prev.map((f) => {
          if (f.id !== activeDrag.fieldId) return f;

          if (activeDrag.type === 'move') {
            const nextX = Math.max(0, Math.min(1 - f.wPct, activeDrag.initialXPct + deltaX));
            const nextY = Math.max(0, Math.min(1 - f.hPct, activeDrag.initialYPct + deltaY));
            return { ...f, xPct: nextX, yPct: nextY };
          } else {
            // Resize
            const nextW = Math.max(0.02, Math.min(1 - f.xPct, activeDrag.initialWPct + deltaX));
            const nextH = Math.max(0.015, Math.min(1 - f.yPct, activeDrag.initialHPct + deltaY));
            return { ...f, wPct: nextW, hPct: nextH };
          }
        })
      );
    },
    [activeDrag]
  );

  const handleMouseUp = useCallback(() => {
    if (activeDrag) {
      setActiveDrag(null);
      // Save current fields state to history
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIndex + 1);
        return [...sliced, fields];
      });
      setHistoryIndex((prev) => prev + 1);
    }
  }, [activeDrag, fields, historyIndex]);

  useEffect(() => {
    if (activeDrag) {
      const handleTouchMove = (e: TouchEvent) => {
        if (e.touches.length === 1) {
          handleMouseMove({
            clientX: e.touches[0].clientX,
            clientY: e.touches[0].clientY,
          } as any);
        }
      };
      const handleTouchEnd = () => {
        handleMouseUp();
      };

      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      window.addEventListener('touchmove', handleTouchMove, { passive: false });
      window.addEventListener('touchend', handleTouchEnd);
      return () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
        window.removeEventListener('touchmove', handleTouchMove);
        window.removeEventListener('touchend', handleTouchEnd);
      };
    }
  }, [activeDrag, handleMouseMove, handleMouseUp]);

  // Export PDF Form
  const handleExportForm = async () => {
    if (!pdfBytes) return;

    // Validate Required Fields
    const validation = validateFormFields(fields);
    if (!validation.isValid) {
      setValidationErrors(validation.missingFields);
      setErrorMessage('Please complete all required fields before downloading.');
      return;
    }

    setValidationErrors([]);
    setErrorMessage(null);
    setIsExporting(true);

    try {
      const exportOptions: FormExportOptions = {
        flatten: flattenOnExport,
      };

      const exportedBytes = await exportPdfForm(pdfBytes, fields, exportOptions);
      const cleanName = docName.replace(/\.pdf$/i, '');
      const suffix = toolMode === 'fill' ? '-filled' : '-form';
      const finalFileName = `${cleanName}${suffix}.pdf`;

      setExportSuccess({
        bytes: exportedBytes,
        fileName: finalFileName,
        fieldCount: fields.length,
        pageCount: totalPages,
      });
      revealElement('#forms-result-card', { offset: 80, onlyIfNotVisible: true, focus: true });

      try {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.7 },
          colors: ['#06b6d4', '#6366f1', '#10b981'],
        });
      } catch {}
    } catch (err: any) {
      console.error('Form export failed:', err);
      setErrorMessage(`Export failed: ${err?.message || 'Could not compile PDF form.'}`);
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadExported = () => {
    if (exportSuccess) {
      triggerFileDownload(exportSuccess.bytes, exportSuccess.fileName);
    }
  };

  const handleCreateBlankForm = async () => {
    setIsLoadingDoc(true);
    setErrorMessage(null);
    try {
      const blankBytes = await createBlankFormTemplatePdf();
      await loadDocument(blankBytes, 'New-Form-Template.pdf');
      setToolMode('create');
    } catch (err: any) {
      setErrorMessage('Failed to create blank form: ' + err?.message);
    } finally {
      setIsLoadingDoc(false);
    }
  };

  const selectedField = fields.find((f) => f.id === selectedFieldId);
  const currentPageFields = fields.filter((f) => f.pageIndex === currentPageIndex);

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
          <div className="w-11 h-11 rounded-2xl bg-cyan-950/80 border border-cyan-800/80 text-cyan-400 flex items-center justify-center shrink-0 shadow-xs">
            <CheckSquare className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                PDF Forms
              </h2>
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-400 border border-cyan-800">
                AcroForm Engine
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              Fill interactive PDF forms or create new interactive form fields.
            </p>
          </div>
        </div>

        {/* Mode Selector & Back Button */}
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto w-full sm:w-auto justify-between sm:justify-end">
          {pdfBytes && !exportSuccess && (
            <div className="inline-flex p-1 bg-zinc-900 rounded-xl border border-zinc-800">
              <button
                type="button"
                onClick={() => setToolMode('fill')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  toolMode === 'fill'
                    ? 'bg-cyan-600 text-white shadow-xs'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Edit className="w-3.5 h-3.5" />
                <span>Fill Form</span>
              </button>
              <button
                type="button"
                onClick={() => setToolMode('create')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  toolMode === 'create'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Form</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => onSwitchTool('home')}
            className="px-3 py-1.5 text-xs font-semibold text-zinc-400 hover:text-white bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-xl transition-colors cursor-pointer"
          >
            ← Back<span className="hidden xs:inline"> to Tools</span>
          </button>
        </div>
      </div>

      {/* Error & Validation Notices */}
      {errorMessage && (
        <div className="p-4 bg-rose-950/60 border border-rose-800 text-rose-200 text-xs rounded-2xl flex items-start gap-3 animate-in fade-in">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div className="flex-1 space-y-1">
            <span className="font-bold block">Notice</span>
            <p>{errorMessage}</p>
            {validationErrors.length > 0 && (
              <ul className="list-disc pl-4 space-y-0.5 text-rose-300 font-mono text-[11px] mt-1">
                {validationErrors.map((v, i) => (
                  <li key={i}>{v}</li>
                ))}
              </ul>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setErrorMessage(null);
              setValidationErrors([]);
            }}
            className="text-rose-400 hover:text-rose-200 cursor-pointer p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* SUCCESS RESULT SCREEN */}
      {exportSuccess && (
        <div
          id="forms-result-card"
          data-result-area="true"
          className="bg-[#111118] border border-zinc-800 rounded-2xl p-6 sm:p-8 shadow-xl text-center space-y-6 animate-in zoom-in-95"
        >
          <div className="w-16 h-16 rounded-3xl bg-emerald-950/80 border border-emerald-700 text-emerald-300 flex items-center justify-center mx-auto shadow-lg shadow-emerald-900/30">
            <CheckCircle2 className="w-8 h-8 text-emerald-400" />
          </div>

          <div className="space-y-1.5">
            <h3 className="text-xl font-bold text-white">✓ PDF Form Ready</h3>
            <p className="text-xs text-zinc-400">
              Your document has been compiled with {exportSuccess.fieldCount} interactive form field(s).
            </p>
          </div>

          <div className="max-w-md mx-auto p-4 rounded-xl bg-[#0a0a10] border border-zinc-800 text-xs space-y-2 text-left">
            <div className="flex justify-between">
              <span className="text-zinc-400">Filename:</span>
              <span className="font-bold text-white font-mono truncate max-w-[240px]">
                {exportSuccess.fileName}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-400">Pages:</span>
              <span className="font-bold text-white font-mono">{exportSuccess.pageCount}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-400">Interactive Fields:</span>
              <span className="font-bold text-cyan-400 font-mono">
                {exportSuccess.fieldCount}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-400">Flattened Static:</span>
              <span className="font-bold text-zinc-300 font-mono">
                {flattenOnExport ? 'Yes (Non-editable)' : 'No (Interactive AcroForm)'}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleDownloadExported}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95"
            >
              <Download className="w-4 h-4" />
              <span>Download PDF</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setExportSuccess(null);
                setErrorMessage(null);
              }}
              className="w-full sm:w-auto px-5 py-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-300 transition-colors cursor-pointer"
            >
              Edit Another
            </button>
          </div>
        </div>
      )}

      {/* INITIAL UPLOAD AREA */}
      {!pdfBytes && !exportSuccess && (
        <div data-upload-area="true" className="bg-[#111118] border border-zinc-800 rounded-2xl p-4 xs:p-6 sm:p-8 shadow-xl space-y-6">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingFile(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              setIsDraggingFile(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingFile(false);
              if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                const file = e.dataTransfer.files[0];
                file.arrayBuffer().then((buf) => {
                  loadDocument(new Uint8Array(buf), file.name);
                });
              }
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer border-2 border-dashed rounded-2xl p-6 xs:p-8 sm:p-10 text-center transition-all group min-h-[200px] xs:min-h-[220px] flex flex-col items-center justify-center ${
              isDraggingFile
                ? 'border-cyan-400 bg-cyan-950/30'
                : 'border-zinc-700/80 hover:border-cyan-500/80 bg-[#0d0d14] hover:bg-[#10101c]'
            }`}
          >
            <div className="w-12 h-12 mb-3 rounded-2xl bg-cyan-950/80 border border-cyan-800/80 text-cyan-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <FileText className="w-6 h-6" />
            </div>
            <span className="text-sm font-bold text-white mb-1">
              Select or Drop PDF Document
            </span>
            <span className="text-xs text-zinc-400 max-w-sm">
              Upload any PDF with existing AcroForm fields to fill, or normal PDF to add new form controls.
            </span>
          </div>

          {/* Blank Form Option */}
          <div className="pt-4 border-t border-zinc-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-zinc-400 font-medium">Don't have an existing PDF form?</span>
            <button
              type="button"
              onClick={handleCreateBlankForm}
              className="px-3.5 py-1.5 rounded-xl bg-indigo-950/60 hover:bg-indigo-900/60 text-indigo-300 border border-indigo-800 text-xs font-bold cursor-pointer transition-colors flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              Start with Blank PDF Canvas
            </button>
          </div>
        </div>
      )}

      {/* FORM WORKSPACE (WHEN DOCUMENT IS LOADED) */}
      {pdfBytes && !exportSuccess && (
        <div className="bg-[#111118] border border-zinc-800 rounded-2xl p-3.5 xs:p-4 sm:p-6 shadow-xl space-y-4">
          {/* Top Document Controls Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-zinc-800">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-cyan-950 text-cyan-400 border border-cyan-800 flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <span className="text-xs font-bold text-white truncate block max-w-[130px] xs:max-w-[200px]" title={docName}>
                  {docName}
                </span>
                <span className="text-[10px] text-zinc-500 font-mono block">
                  {fields.length} Field(s) Detected • Page {currentPageIndex + 1} of {totalPages}
                </span>
              </div>
            </div>

            {/* CREATE FORM TOOLBAR */}
            {toolMode === 'create' && (
              <div className="flex items-center gap-1.5 bg-[#0a0a10] p-1 rounded-xl border border-zinc-800 overflow-x-auto no-scrollbar max-w-full">
                <button
                  type="button"
                  onClick={() => handleAddField('text')}
                  className="px-2.5 py-1 rounded-lg text-xs font-bold text-zinc-300 hover:text-white hover:bg-zinc-800 cursor-pointer flex items-center gap-1 shrink-0"
                >
                  <Type className="w-3.5 h-3.5 text-cyan-400" />
                  <span>+ Text Field</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAddField('checkbox')}
                  className="px-2.5 py-1 rounded-lg text-xs font-bold text-zinc-300 hover:text-white hover:bg-zinc-800 cursor-pointer flex items-center gap-1 shrink-0"
                >
                  <CheckSquare className="w-3.5 h-3.5 text-blue-400" />
                  <span>+ Checkbox</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAddField('radio')}
                  className="px-2.5 py-1 rounded-lg text-xs font-bold text-zinc-300 hover:text-white hover:bg-zinc-800 cursor-pointer flex items-center gap-1 shrink-0"
                >
                  <CircleDot className="w-3.5 h-3.5 text-purple-400" />
                  <span>+ Radio</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAddField('dropdown')}
                  className="px-2.5 py-1 rounded-lg text-xs font-bold text-zinc-300 hover:text-white hover:bg-zinc-800 cursor-pointer flex items-center gap-1 shrink-0"
                >
                  <ListFilter className="w-3.5 h-3.5 text-emerald-400" />
                  <span>+ Dropdown</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAddField('date')}
                  className="px-2.5 py-1 rounded-lg text-xs font-bold text-zinc-300 hover:text-white hover:bg-zinc-800 cursor-pointer flex items-center gap-1 shrink-0"
                >
                  <Calendar className="w-3.5 h-3.5 text-amber-400" />
                  <span>+ Date</span>
                </button>
              </div>
            )}

            {/* Actions: Undo / Redo / Clear / Export */}
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
              {toolMode === 'create' && (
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
              )}

              {toolMode === 'fill' && fields.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearAllValues}
                  className="px-2.5 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-400 hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  <Eraser className="w-3.5 h-3.5" />
                  <span>Clear All</span>
                </button>
              )}

              <button
                type="button"
                onClick={onOpenUploader || (() => {
                  setPdfBytes(null);
                  setFields([]);
                  setExportSuccess(null);
                })}
                className="px-2.5 py-1.5 rounded-xl bg-rose-950/60 hover:bg-rose-900/80 border border-rose-800/80 text-xs font-semibold text-rose-300 flex items-center gap-1 cursor-pointer active:scale-95"
                title="Switch document or select another file"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                <span>Change<span className="hidden xs:inline"> File</span></span>
              </button>

              {/* Flatten Option Toggle */}
              <label className="flex items-center gap-1.5 text-xs text-zinc-300 select-none cursor-pointer px-2 py-1 bg-zinc-900/60 rounded-xl border border-zinc-800">
                <input
                  type="checkbox"
                  checked={flattenOnExport}
                  onChange={(e) => setFlattenOnExport(e.target.checked)}
                  className="rounded bg-zinc-800 border-zinc-700 text-cyan-500 focus:ring-0"
                />
                <span>Flatten</span>
              </label>

              {/* Download / Export Button */}
              <button
                type="button"
                disabled={isExporting}
                onClick={handleExportForm}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white font-bold text-xs shadow-md shadow-cyan-600/20 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isExporting ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>Download<span className="hidden xs:inline"> PDF</span></span>
              </button>
            </div>
          </div>

          {/* MAIN WORKSPACE: LEFT CANVAS VIEWER (8 cols) + RIGHT PROPERTIES PANEL (4 cols) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* CANVAS INTERACTIVE AREA (8 COLS) */}
            <div className="lg:col-span-8 flex flex-col space-y-3">
              {/* Canvas Header Controls */}
              <div className="flex items-center justify-between text-xs px-1">
                {/* Page Stepper */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={currentPageIndex === 0}
                    onClick={() => {
                      setCurrentPageIndex((p) => Math.max(0, p - 1));
                      setSelectedFieldId(null);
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
                      setSelectedFieldId(null);
                    }}
                    className="p-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white disabled:opacity-30 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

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

              {/* Scrollable Container with PDF Canvas + Field Overlays */}
              <div
                className="bg-[#07070b] border border-zinc-800/90 rounded-2xl p-4 overflow-auto flex justify-center min-h-[500px] max-h-[640px] relative select-none"
                onClick={() => setSelectedFieldId(null)}
              >
                <div
                  ref={canvasContainerRef}
                  className="relative inline-block shadow-2xl rounded"
                  style={{ transformOrigin: 'top center' }}
                >
                  {/* Base PDF Canvas */}
                  <canvas ref={pdfCanvasRef} className="block rounded max-w-full h-auto" />

                  {/* Interactive Field Overlays on Current Page */}
                  {currentPageFields.map((field) => {
                    const isSelected = selectedFieldId === field.id;
                    const leftPct = field.xPct * 100;
                    const topPct = field.yPct * 100;
                    const widthPct = field.wPct * 100;
                    const heightPct = field.hPct * 100;

                    return (
                      <div
                        key={field.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedFieldId(field.id);
                        }}
                        onMouseDown={(e) => {
                          if (toolMode === 'create') {
                            handleCanvasMouseDown(e, field.id, 'move');
                          }
                        }}
                        onTouchStart={(e) => {
                          if (toolMode === 'create' && e.touches.length === 1) {
                            e.stopPropagation();
                            handleCanvasTouchStart(e.touches[0], field.id, 'move');
                          }
                        }}
                        style={{
                          left: `${leftPct}%`,
                          top: `${topPct}%`,
                          width: `${widthPct}%`,
                          height: `${heightPct}%`,
                          touchAction: toolMode === 'create' ? 'none' : 'auto',
                        }}
                        className={`absolute rounded transition-shadow ${
                          isSelected
                            ? 'ring-2 ring-cyan-400 ring-offset-1 ring-offset-black z-30 shadow-lg'
                            : 'hover:ring-1 hover:ring-indigo-400/80 z-20'
                        } ${
                          toolMode === 'create'
                            ? 'cursor-move bg-indigo-500/20 border border-indigo-400'
                            : 'bg-cyan-500/10 border border-cyan-400/70'
                        }`}
                      >
                        {/* Field Badge / Title */}
                        <span className="absolute -top-3.5 left-0 text-[9px] font-bold font-mono px-1 py-0.2 rounded bg-black/90 text-cyan-300 border border-cyan-800/60 pointer-events-none truncate max-w-[120px]">
                          {field.name}
                        </span>

                        {/* Interactive UI Element inside Field Box */}
                        {field.type === 'text' || field.type === 'date' ? (
                          <input
                            type={field.type === 'date' ? 'date' : 'text'}
                            value={field.value || ''}
                            readOnly={toolMode === 'create'}
                            onChange={(e) =>
                              handleUpdateFieldProperty(field.id, { value: e.target.value })
                            }
                            placeholder={field.placeholder || (toolMode === 'fill' ? 'Type text...' : field.name)}
                            style={{ fontSize: `${field.fontSize || 11}px` }}
                            className="w-full h-full px-1.5 bg-transparent text-black dark:text-zinc-900 font-semibold focus:outline-none"
                          />
                        ) : field.type === 'checkbox' ? (
                          <div className="w-full h-full flex items-center justify-center cursor-pointer">
                            <input
                              type="checkbox"
                              checked={!!field.checked}
                              readOnly={toolMode === 'create'}
                              onChange={(e) =>
                                handleUpdateFieldProperty(field.id, {
                                  checked: e.target.checked,
                                  value: e.target.checked ? 'Yes' : 'No',
                                })
                              }
                              className="w-4 h-4 rounded text-cyan-600 focus:ring-0 cursor-pointer"
                            />
                          </div>
                        ) : field.type === 'radio' ? (
                          <div className="w-full h-full flex items-center justify-center cursor-pointer">
                            <input
                              type="radio"
                              name={field.radioGroup || field.name}
                              checked={!!field.checked}
                              readOnly={toolMode === 'create'}
                              onChange={(e) =>
                                handleUpdateFieldProperty(field.id, {
                                  checked: e.target.checked,
                                  value: field.radioValue || 'Option',
                                })
                              }
                              className="w-4 h-4 text-purple-600 focus:ring-0 cursor-pointer"
                            />
                          </div>
                        ) : field.type === 'dropdown' ? (
                          <select
                            value={field.value || ''}
                            disabled={toolMode === 'create'}
                            onChange={(e) =>
                              handleUpdateFieldProperty(field.id, { value: e.target.value })
                            }
                            className="w-full h-full px-1 bg-white/90 text-black text-xs font-semibold rounded focus:outline-none cursor-pointer"
                          >
                            {(field.options || ['Option 1', 'Option 2']).map((opt, oIdx) => (
                              <option key={oIdx} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        ) : null}

                        {/* Resize corner handle in Create Mode */}
                        {toolMode === 'create' && isSelected && (
                          <div
                            onMouseDown={(e) => handleCanvasMouseDown(e, field.id, 'resize')}
                            onTouchStart={(e) => {
                              if (e.touches.length === 1) {
                                e.stopPropagation();
                                handleCanvasTouchStart(e.touches[0], field.id, 'resize');
                              }
                            }}
                            style={{ touchAction: 'none' }}
                            className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 bg-cyan-400 border border-black rounded-xs cursor-nwse-resize z-40"
                            title="Drag to resize field"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* RIGHT: FIELD PROPERTY INSPECTOR / LIST (4 COLS) */}
            <div className="lg:col-span-4 space-y-4">
              {/* Selected Field Editor */}
              {selectedField ? (
                <div className="p-4 rounded-2xl bg-[#0a0a10] border border-cyan-800/80 space-y-4 animate-in fade-in">
                  <div className="flex items-center justify-between pb-2 border-b border-zinc-800">
                    <div className="flex items-center gap-2">
                      <Settings2 className="w-4 h-4 text-cyan-400" />
                      <span className="text-xs font-bold text-white uppercase tracking-wider">
                        Field Properties
                      </span>
                    </div>
                    {toolMode === 'create' && (
                      <button
                        type="button"
                        onClick={() => handleDeleteField(selectedField.id)}
                        className="p-1 rounded text-rose-400 hover:text-rose-200 hover:bg-rose-950/60 cursor-pointer"
                        title="Delete Field"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {/* Field Name Input */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-zinc-400 block">Field Name</label>
                    <input
                      type="text"
                      value={selectedField.name}
                      readOnly={toolMode === 'fill'}
                      onChange={(e) =>
                        handleUpdateFieldProperty(selectedField.id, { name: e.target.value })
                      }
                      className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-xs font-mono text-white focus:outline-none focus:border-cyan-500"
                    />
                  </div>

                  {/* Value / Input Controller */}
                  {selectedField.type === 'text' && (
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-zinc-400 block">Text Value</label>
                      <input
                        type="text"
                        value={selectedField.value || ''}
                        onChange={(e) =>
                          handleUpdateFieldProperty(selectedField.id, { value: e.target.value })
                        }
                        placeholder="Enter text..."
                        className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-white focus:outline-none focus:border-cyan-500"
                      />
                    </div>
                  )}

                  {selectedField.type === 'date' && (
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-zinc-400 block">Date Value</label>
                      <input
                        type="date"
                        value={selectedField.value || ''}
                        onChange={(e) =>
                          handleUpdateFieldProperty(selectedField.id, { value: e.target.value })
                        }
                        className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-white focus:outline-none focus:border-cyan-500"
                      />
                    </div>
                  )}

                  {selectedField.type === 'checkbox' && (
                    <label className="flex items-center gap-2 text-xs text-zinc-300 font-semibold cursor-pointer p-2 rounded-lg bg-zinc-900 border border-zinc-800">
                      <input
                        type="checkbox"
                        checked={!!selectedField.checked}
                        onChange={(e) =>
                          handleUpdateFieldProperty(selectedField.id, {
                            checked: e.target.checked,
                            value: e.target.checked ? 'Yes' : 'No',
                          })
                        }
                        className="rounded text-cyan-500"
                      />
                      <span>Checked State</span>
                    </label>
                  )}

                  {selectedField.type === 'radio' && (
                    <div className="space-y-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-zinc-400 block">Radio Group Name</label>
                        <input
                          type="text"
                          value={selectedField.radioGroup || ''}
                          onChange={(e) =>
                            handleUpdateFieldProperty(selectedField.id, {
                              radioGroup: e.target.value,
                            })
                          }
                          className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-xs font-mono text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-zinc-400 block">Option Value</label>
                        <input
                          type="text"
                          value={selectedField.radioValue || ''}
                          onChange={(e) =>
                            handleUpdateFieldProperty(selectedField.id, {
                              radioValue: e.target.value,
                            })
                          }
                          className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-white"
                        />
                      </div>
                      <label className="flex items-center gap-2 text-xs text-zinc-300 font-semibold cursor-pointer p-2 rounded-lg bg-zinc-900 border border-zinc-800">
                        <input
                          type="checkbox"
                          checked={!!selectedField.checked}
                          onChange={(e) =>
                            handleUpdateFieldProperty(selectedField.id, {
                              checked: e.target.checked,
                            })
                          }
                          className="rounded text-purple-500"
                        />
                        <span>Selected Option</span>
                      </label>
                    </div>
                  )}

                  {selectedField.type === 'dropdown' && (
                    <div className="space-y-2">
                      <label className="text-[11px] font-bold text-zinc-400 block">
                        Dropdown Options
                      </label>
                      <div className="space-y-1 max-h-32 overflow-y-auto">
                        {(selectedField.options || []).map((opt, optIdx) => (
                          <div key={optIdx} className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={opt}
                              onChange={(e) => {
                                const newOpts = [...(selectedField.options || [])];
                                newOpts[optIdx] = e.target.value;
                                handleUpdateFieldProperty(selectedField.id, {
                                  options: newOpts,
                                });
                              }}
                              className="flex-1 px-2.5 py-1 rounded bg-zinc-900 border border-zinc-700 text-xs text-white"
                            />
                            {toolMode === 'create' && (
                              <button
                                type="button"
                                onClick={() => {
                                  const newOpts = (selectedField.options || []).filter(
                                    (_, i) => i !== optIdx
                                  );
                                  handleUpdateFieldProperty(selectedField.id, {
                                    options: newOpts,
                                  });
                                }}
                                className="p-1 text-rose-400 hover:text-rose-200 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>

                      {toolMode === 'create' && (
                        <button
                          type="button"
                          onClick={() => {
                            const newOpts = [
                              ...(selectedField.options || []),
                              `Option ${(selectedField.options?.length || 0) + 1}`,
                            ];
                            handleUpdateFieldProperty(selectedField.id, { options: newOpts });
                          }}
                          className="w-full py-1 text-xs font-bold text-cyan-400 hover:bg-zinc-900 rounded border border-dashed border-cyan-800 cursor-pointer"
                        >
                          + Add Option
                        </button>
                      )}
                    </div>
                  )}

                  {/* Required & Typography */}
                  <div className="pt-2 border-t border-zinc-800 space-y-2">
                    <label className="flex items-center justify-between text-xs text-zinc-300 font-semibold cursor-pointer">
                      <span>Required Field *</span>
                      <input
                        type="checkbox"
                        checked={!!selectedField.required}
                        onChange={(e) =>
                          handleUpdateFieldProperty(selectedField.id, {
                            required: e.target.checked,
                          })
                        }
                        className="rounded text-cyan-500"
                      />
                    </label>

                    {(selectedField.type === 'text' || selectedField.type === 'date') && (
                      <div className="flex items-center justify-between text-xs text-zinc-400 pt-1">
                        <span>Font Size</span>
                        <select
                          value={selectedField.fontSize || 11}
                          onChange={(e) =>
                            handleUpdateFieldProperty(selectedField.id, {
                              fontSize: Number(e.target.value),
                            })
                          }
                          className="px-2 py-1 rounded bg-zinc-900 border border-zinc-700 text-xs text-white"
                        >
                          {[9, 10, 11, 12, 14, 16, 18, 20].map((s) => (
                            <option key={s} value={s}>
                              {s} pt
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* No Field Selected State */
                <div className="p-4 rounded-2xl bg-[#0a0a10] border border-zinc-800 text-center space-y-2 text-zinc-500 py-8">
                  <Sliders className="w-8 h-8 mx-auto opacity-30 text-zinc-400" />
                  <span className="text-xs font-bold block text-zinc-400">
                    No Field Selected
                  </span>
                  <p className="text-[11px] leading-relaxed">
                    Click any form field on the canvas or from the field list below to inspect and edit its properties.
                  </p>
                </div>
              )}

              {/* All Document Fields List */}
              <div className="p-4 rounded-2xl bg-[#0a0a10] border border-zinc-800 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-white">Document Fields ({fields.length})</span>
                  <span className="text-[10px] text-zinc-500 font-mono">
                    Page {currentPageIndex + 1} ({currentPageFields.length})
                  </span>
                </div>

                <div className="space-y-1.5 max-h-[220px] overflow-y-auto pr-1">
                  {fields.length === 0 ? (
                    <div className="text-center py-4 text-xs text-zinc-500">
                      No form fields present. Click "+ Text Field" above to add one.
                    </div>
                  ) : (
                    fields.map((f) => {
                      const isSelected = selectedFieldId === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => {
                            setSelectedFieldId(f.id);
                            if (f.pageIndex !== currentPageIndex) {
                              setCurrentPageIndex(f.pageIndex);
                            }
                          }}
                          className={`w-full px-2.5 py-1.5 rounded-lg text-left text-xs font-semibold flex items-center justify-between gap-2 border transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-cyan-950/80 border-cyan-500 text-white shadow-xs'
                              : 'bg-zinc-900/60 border-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-900'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 truncate">
                            {f.type === 'text' && <Type className="w-3.5 h-3.5 text-cyan-400 shrink-0" />}
                            {f.type === 'checkbox' && <CheckSquare className="w-3.5 h-3.5 text-blue-400 shrink-0" />}
                            {f.type === 'radio' && <CircleDot className="w-3.5 h-3.5 text-purple-400 shrink-0" />}
                            {f.type === 'dropdown' && <ListFilter className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                            {f.type === 'date' && <Calendar className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                            <span className="truncate">{f.name}</span>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {f.required && (
                              <span className="text-rose-400 font-bold" title="Required Field">
                                *
                              </span>
                            )}
                            <span className="text-[10px] text-zinc-500 font-mono">
                              P{f.pageIndex + 1}
                            </span>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Trust Banner */}
      <div className="p-4 rounded-2xl bg-[#0c0c14] border border-zinc-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-zinc-400">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>
            <strong className="text-zinc-200">100% Client-Side Privacy:</strong> Form data and PDF structures are processed locally in your browser memory.
          </span>
        </div>
      </div>
    </div>
  );
};
