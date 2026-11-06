import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  LayoutGrid,
  FileText,
  CheckCircle2,
  Circle,
  Move,
  RotateCw,
  ArrowUp,
  ArrowDown,
  Trash2,
  PlusCircle,
  Target,
  Maximize2,
  Minimize2,
  HardDrive,
  Columns,
  Copy,
  ArrowLeftRight,
  Plus,
  FilePlus2,
  UploadCloud,
  Check
} from 'lucide-react';
import { DocumentPage, SignatureData, SignaturePlacement, DocumentInfo } from '../types';
import { formatFileSize, getPerformanceAssessment } from '../utils/pdfHelper';

export type DocumentViewMode = 'single' | 'two-page' | 'grid';

interface DocumentViewerProps {
  pages: DocumentPage[];
  signature: SignatureData | null;
  placement: SignaturePlacement;
  documentInfo?: DocumentInfo | null;
  fileSize?: number;
  onPlacementChange: (p: SignaturePlacement) => void;
  onTogglePageStamp: (pageNumber: number) => void;
  onRotatePage?: (pageNumber: number, delta: number) => void;
  onRotateAllPages?: (delta: number) => void;
  onReorderPage?: (fromIndex: number, toIndex: number) => void;
  onDeletePage?: (pageIndex: number) => void;
  onAddMorePagesClick?: () => void;
  onSelectAllPages?: (shouldStamp: boolean) => void;
  onSelectOddPages?: () => void;
  onSelectEvenPages?: () => void;
  activePageIndex: number;
  setActivePageIndex: (index: number) => void;
  isApplied: boolean;
  onAddBlankPage?: () => void;
  onDuplicatePage?: (pageIndex: number) => void;
  onSwapPages?: (indexA: number, indexB: number) => void;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
}

export const DocumentViewer: React.FC<DocumentViewerProps> = ({
  pages,
  signature,
  placement,
  documentInfo,
  fileSize,
  onPlacementChange,
  onTogglePageStamp,
  onRotatePage,
  onRotateAllPages,
  onReorderPage,
  onDeletePage,
  onAddMorePagesClick,
  onSelectAllPages,
  onSelectOddPages,
  onSelectEvenPages,
  activePageIndex,
  setActivePageIndex,
  isApplied: _isApplied,
  onAddBlankPage,
  onDuplicatePage,
  onSwapPages,
  isExpanded = false,
  onToggleExpand,
}) => {
  // Automatically choose Two-Page Spread if document has 2 pages
  const [viewMode, setViewMode] = useState<DocumentViewMode>(() => {
    return pages.length === 2 ? 'two-page' : 'single';
  });

  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [isDraggingSig, setIsDraggingSig] = useState(false);
  const [isResizingSig, setIsResizingSig] = useState(false);
  const [resizeStart, setResizeStart] = useState<{ startX: number; startScale: number }>({
    startX: 0,
    startScale: placement.scalePercent,
  });

  // Track two-page spread starting index (e.g., 0 for pages 1 & 2, 2 for pages 3 & 4)
  const [spreadIndex, setSpreadIndex] = useState<number>(0);

  const pageContainerRef = useRef<HTMLDivElement | null>(null);
  const secondPageContainerRef = useRef<HTMLDivElement | null>(null);

  const totalPages = pages.length;
  const activePage = pages[activePageIndex] || pages[0];

  // Whenever pages become exactly 2 (e.g. user added 2nd page or uploaded 2-page PDF), directly switch to Two-Page Spread!
  useEffect(() => {
    if (pages.length === 2 && viewMode === 'single') {
      setViewMode('two-page');
    }
  }, [pages.length, viewMode]);

  // Keep spread index in sync with active page
  useEffect(() => {
    if (viewMode === 'two-page') {
      const calculatedSpread = Math.floor(activePageIndex / 2) * 2;
      setSpreadIndex(calculatedSpread);
    }
  }, [activePageIndex, viewMode]);

  // File size calculation & performance assessment
  const effectiveFileSize = useMemo(() => {
    if (fileSize && fileSize > 0) return fileSize;
    if (documentInfo?.fileSize && documentInfo.fileSize > 0) return documentInfo.fileSize;
    if (documentInfo?.pdfBytes && documentInfo.pdfBytes.length > 0) return documentInfo.pdfBytes.length;
    return totalPages * 125000;
  }, [fileSize, documentInfo, totalPages]);

  const perfMetrics = useMemo(() => {
    return getPerformanceAssessment(effectiveFileSize, totalPages);
  }, [effectiveFileSize, totalPages]);

  const avgPageSizeFormatted = useMemo(() => {
    if (totalPages === 0) return '0 KB';
    return formatFileSize(Math.round(effectiveFileSize / totalPages));
  }, [effectiveFileSize, totalPages]);

  // Keyboard shortcuts for page-turning navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Avoid hijacking key triggers when writing in input, textarea or editable fields
      if (
        document.activeElement instanceof HTMLInputElement ||
        document.activeElement instanceof HTMLTextAreaElement ||
        document.activeElement?.getAttribute('contenteditable') === 'true'
      ) {
        return;
      }

      if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        setActivePageIndex(Math.max(0, activePageIndex - 1));
      } else if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        setActivePageIndex(Math.min(totalPages - 1, activePageIndex + 1));
      } else if (e.key === 'Home') {
        e.preventDefault();
        setActivePageIndex(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        setActivePageIndex(totalPages - 1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activePageIndex, totalPages, setActivePageIndex]);

  // Pointer down on signature to drag
  const handlePointerDownSig = (e: React.PointerEvent) => {
    e.stopPropagation();
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // ignore in environments without pointer capture
    }
    setIsDraggingSig(true);
    if (placement.presetPosition !== 'custom') {
      onPlacementChange({
        ...placement,
        presetPosition: 'custom',
      });
    }
  };

  // Pointer down on resize handle
  const handlePointerDownResize = (e: React.PointerEvent) => {
    e.stopPropagation();
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    setIsResizingSig(true);
    setResizeStart({
      startX: e.clientX,
      startScale: placement.scalePercent,
    });
  };

  // Click directly on a page container to focus that page and place signature center there
  const handlePageClickToPlace = (
    e: React.MouseEvent<HTMLDivElement>,
    pageIndex: number,
    containerRef: React.RefObject<HTMLDivElement | null>
  ) => {
    if (!containerRef.current || isDraggingSig || isResizingSig) return;
    
    // Switch active page to clicked page
    if (activePageIndex !== pageIndex) {
      setActivePageIndex(pageIndex);
    }

    const rect = containerRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    const xPct = Math.round(Math.max(5, Math.min(95, (clickX / rect.width) * 100)));
    const yPct = Math.round(Math.max(5, Math.min(95, (clickY / rect.height) * 100)));

    onPlacementChange({
      ...placement,
      presetPosition: 'custom',
      xPercent: xPct,
      yPercent: yPct,
    });
  };

  // Dragging or resizing over page
  const handlePointerMovePage = (
    e: React.PointerEvent,
    containerRef: React.RefObject<HTMLDivElement | null>
  ) => {
    if (isResizingSig && containerRef.current) {
      const deltaX = e.clientX - resizeStart.startX;
      const rect = containerRef.current.getBoundingClientRect();
      const deltaScalePercent = (deltaX / rect.width) * 100;
      const newScale = Math.round(
        Math.max(10, Math.min(55, resizeStart.startScale + deltaScalePercent))
      );
      onPlacementChange({
        ...placement,
        scalePercent: newScale,
      });
      return;
    }

    if (!isDraggingSig || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const clientX = e.clientX;
    const clientY = e.clientY;

    const xPct = Math.max(5, Math.min(95, ((clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(5, Math.min(95, ((clientY - rect.top) / rect.height) * 100));

    onPlacementChange({
      ...placement,
      presetPosition: 'custom',
      xPercent: Math.round(xPct),
      yPercent: Math.round(yPct),
    });
  };

  const handlePointerUpPage = () => {
    if (isDraggingSig) setIsDraggingSig(false);
    if (isResizingSig) setIsResizingSig(false);
  };

  // Helper to render signature stamp overlay on a page
  const renderSignatureOverlay = (pageItem: DocumentPage, isInteractive: boolean = false) => {
    if (!signature?.dataUrl || !pageItem.isStamped) return null;

    const { marginPercent, scalePercent, rotation, opacity, includeDate, dateText } = placement;

    const containerStyle: React.CSSProperties = {
      position: 'absolute',
      width: `${scalePercent}%`,
      opacity: opacity,
      transformOrigin: 'center center',
      transition: isDraggingSig || isResizingSig ? 'none' : 'all 0.12s ease-out',
    };

    switch (placement.presetPosition) {
      case 'bottom-right':
        containerStyle.right = `${marginPercent}%`;
        containerStyle.bottom = `${marginPercent}%`;
        containerStyle.transform = `rotate(${rotation}deg)`;
        break;
      case 'bottom-left':
        containerStyle.left = `${marginPercent}%`;
        containerStyle.bottom = `${marginPercent}%`;
        containerStyle.transform = `rotate(${rotation}deg)`;
        break;
      case 'bottom-center':
        containerStyle.left = '50%';
        containerStyle.bottom = `${marginPercent}%`;
        containerStyle.transform = `translateX(-50%) rotate(${rotation}deg)`;
        break;
      case 'top-right':
        containerStyle.right = `${marginPercent}%`;
        containerStyle.top = `${marginPercent}%`;
        containerStyle.transform = `rotate(${rotation}deg)`;
        break;
      case 'top-left':
        containerStyle.left = `${marginPercent}%`;
        containerStyle.top = `${marginPercent}%`;
        containerStyle.transform = `rotate(${rotation}deg)`;
        break;
      case 'custom':
      default:
        containerStyle.left = `${placement.xPercent}%`;
        containerStyle.top = `${placement.yPercent}%`;
        containerStyle.transform = `translate(-50%, -50%) rotate(${rotation}deg)`;
        break;
    }

    return (
      <div
        style={containerStyle}
        onPointerDown={isInteractive ? handlePointerDownSig : undefined}
        onPointerUp={(e) => {
          try {
            (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
          } catch {
            // ignore
          }
          if (isDraggingSig) setIsDraggingSig(false);
        }}
        className={`group select-none touch-none z-20 ${
          isInteractive
            ? 'cursor-grab active:cursor-grabbing cursor-move hover:ring-2 hover:ring-blue-500 rounded-lg p-1'
            : ''
        } ${
          isInteractive && (isDraggingSig || isResizingSig)
            ? 'ring-2 ring-blue-600 shadow-xl bg-blue-500/10'
            : ''
        }`}
      >
        <img
          src={signature.dataUrl}
          alt="Stamp"
          className="w-full h-auto object-contain pointer-events-none drop-shadow-xs"
        />

        {includeDate && dateText && (
          <div className="text-[10px] sm:text-xs text-slate-700 font-semibold tracking-tight text-center mt-0.5 bg-white/85 backdrop-blur-xs px-1 rounded-sm shadow-2xs">
            {dateText}
          </div>
        )}

        {/* Interactive Controls & Badges on active page */}
        {isInteractive && (
          <>
            {/* Top Drag Indicator Tooltip */}
            <div className="absolute -top-6 left-1/2 -translate-x-1/2 bg-slate-900/90 text-white text-[10px] font-semibold py-0.5 px-2 rounded-full whitespace-nowrap pointer-events-none transition-opacity flex items-center gap-1 shadow-md opacity-90">
              <Move className="w-2.5 h-2.5" /> X {placement.xPercent}%, Y {placement.yPercent}%
            </div>

            {/* Corner Resize Handle */}
            <div
              onPointerDown={handlePointerDownResize}
              onPointerUp={(e) => {
                try {
                  (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
                } catch {
                  // ignore
                }
                if (isResizingSig) setIsResizingSig(false);
              }}
              className="absolute -bottom-1.5 -right-1.5 w-4 h-4 bg-blue-600 text-white rounded-full flex items-center justify-center cursor-nwse-resize shadow-md hover:scale-125 transition-transform touch-none"
              title="Drag to resize signature"
            >
              <span className="text-[9px] font-black leading-none">⤡</span>
            </div>
          </>
        )}
      </div>
    );
  };

  if (pages.length === 0) {
    return null;
  }

  // Two-page spread items
  const leftPageIndex = spreadIndex;
  const rightPageIndex = spreadIndex + 1;
  const leftPage = pages[leftPageIndex];
  const rightPage = pages[rightPageIndex];

  return (
    <div className="bg-[#111118] rounded-2xl border border-zinc-800 shadow-xl overflow-hidden flex flex-col transition-all">
      {/* Live Synchronization Status Bar */}
      <div className="bg-[#0c0c12] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs border-b border-zinc-800">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="font-semibold text-zinc-200">
            Coordinates:
          </span>
          <span className="font-mono text-emerald-300 font-bold bg-zinc-900 px-2 py-0.5 rounded-md border border-zinc-800">
            X: {placement.xPercent}% · Y: {placement.yPercent}%
          </span>
          <span className="text-zinc-400 hidden sm:inline">
            · {pages.filter((p) => p.isStamped).length} of {totalPages} pages stamped
          </span>
        </div>
        <div className="flex items-center gap-2 text-[11px]">
          <span className="font-mono text-zinc-300 bg-zinc-900 px-2 py-0.5 rounded-md border border-zinc-800 flex items-center gap-1">
            <HardDrive className="w-3 h-3 text-blue-400" /> {formatFileSize(effectiveFileSize)}
          </span>
          <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${perfMetrics.colorClass}`}>
            {perfMetrics.label}
          </span>
        </div>
      </div>

      {/* Viewer Action Toolbar */}
      <div className="p-3 sm:p-4 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-3 bg-[#13131c]">
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-blue-400" />
            <h3 className="text-sm font-bold text-white tracking-tight">
              Document Canvas
            </h3>
          </div>
          <span className="text-xs text-zinc-300 bg-zinc-900 px-2.5 py-0.5 rounded-lg border border-zinc-800 font-medium">
            {totalPages} {totalPages === 1 ? 'Page' : 'Pages'} Total
          </span>
          {totalPages === 1 && (
            <span className="text-[11px] text-amber-300/90 bg-amber-950/40 border border-amber-800/60 px-2 py-0.5 rounded-md font-medium">
              1-Page Loaded
            </span>
          )}
          {totalPages === 2 && (
            <span className="text-[11px] text-emerald-300/90 bg-emerald-950/40 border border-emerald-800/60 px-2 py-0.5 rounded-md font-medium flex items-center gap-1">
              <Check className="w-3 h-3 text-emerald-400" /> 2 Pages Active (Spread Ready)
            </span>
          )}
        </div>

        {/* View Mode & Zoom Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Zoom controls */}
          <div className="hidden sm:flex items-center bg-zinc-900 border border-zinc-800 rounded-xl p-0.5 shadow-2xs">
            <button
              type="button"
              onClick={() => setZoomLevel((z) => Math.max(50, z - 15))}
              className="p-1 text-zinc-300 hover:text-white rounded-lg hover:bg-zinc-800 cursor-pointer"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoomLevel(100)}
              className="text-[11px] font-semibold text-zinc-300 px-2 min-w-9 text-center hover:text-white"
              title="Reset to 100%"
            >
              {zoomLevel}%
            </button>
            <button
              type="button"
              onClick={() => setZoomLevel((z) => Math.min(160, z + 15))}
              className="p-1 text-zinc-300 hover:text-white rounded-lg hover:bg-zinc-800 cursor-pointer"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* View Mode Segmented Controls */}
          <div className="flex items-center bg-zinc-900 p-0.5 rounded-xl border border-zinc-800">
            {/* 1-Page View */}
            <button
              type="button"
              onClick={() => setViewMode('single')}
              className={`flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                viewMode === 'single'
                  ? 'bg-zinc-800 text-blue-300 shadow-xs'
                  : 'text-zinc-400 hover:text-white'
              }`}
              title="Single Page Focus"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>1-Page</span>
            </button>

            {/* 2-Page Spread View */}
            <button
              type="button"
              onClick={() => {
                setViewMode('two-page');
                setSpreadIndex(0);
              }}
              className={`flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                viewMode === 'two-page'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-zinc-400 hover:text-white'
              }`}
              title="Two-Page Spread (Side-by-Side)"
            >
              <Columns className="w-3.5 h-3.5" />
              <span>2-Page Spread</span>
              {totalPages === 2 && (
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              )}
            </button>

            {/* All Pages Grid */}
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-zinc-800 text-blue-300 shadow-xs'
                  : 'text-zinc-400 hover:text-white'
              }`}
              title="All Pages Grid"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Grid ({totalPages})</span>
            </button>
          </div>

          {/* Fullscreen / Theater Canvas Expand Toggle */}
          {onToggleExpand && (
            <button
              type="button"
              onClick={onToggleExpand}
              className={`p-1.5 rounded-xl border transition-colors cursor-pointer ${
                isExpanded
                  ? 'bg-blue-600 text-white border-blue-500'
                  : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:bg-zinc-800 hover:text-white'
              }`}
              title={isExpanded ? 'Collapse Canvas to Split View' : 'Expand Canvas to Full Width'}
            >
              {isExpanded ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* QUICK DOCUMENT OPERATIONS TOOLBAR */}
      <div className="px-3.5 py-2 bg-zinc-900/60 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs">
        {/* Page Stamping Selectors */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider mr-1">
            Quick Stamp:
          </span>
          <button
            type="button"
            onClick={() => onSelectAllPages && onSelectAllPages(true)}
            className="px-2 py-0.5 rounded-md bg-zinc-800 border border-zinc-700 hover:bg-zinc-700 text-zinc-200 font-medium text-[11px] cursor-pointer"
          >
            Stamp All
          </button>
          <button
            type="button"
            onClick={() => onSelectAllPages && onSelectAllPages(false)}
            className="px-2 py-0.5 rounded-md bg-zinc-800 border border-zinc-700 hover:bg-zinc-700 text-zinc-200 font-medium text-[11px] cursor-pointer"
          >
            Clear All
          </button>
          <button
            type="button"
            onClick={() => onSelectOddPages && onSelectOddPages()}
            className="px-2 py-0.5 rounded-md bg-zinc-800 border border-zinc-700 hover:bg-zinc-700 text-zinc-200 font-medium text-[11px] cursor-pointer"
          >
            Odd Pages
          </button>
          <button
            type="button"
            onClick={() => onSelectEvenPages && onSelectEvenPages()}
            className="px-2 py-0.5 rounded-md bg-zinc-800 border border-zinc-700 hover:bg-zinc-700 text-zinc-200 font-medium text-[11px] cursor-pointer"
          >
            Even Pages
          </button>
        </div>

        {/* Action: Add Blank Page or Append Pages */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {totalPages === 1 && onAddBlankPage && (
            <button
              type="button"
              onClick={() => {
                onAddBlankPage();
                setViewMode('two-page');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-950/70 text-emerald-300 border border-emerald-800 hover:bg-emerald-900/80 font-semibold text-[11px] cursor-pointer transition-all active:scale-95"
              title="Directly add a blank page as Page 2 so both pages show up"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>+ Add Blank Page 2</span>
            </button>
          )}

          {totalPages === 1 && onDuplicatePage && (
            <button
              type="button"
              onClick={() => {
                onDuplicatePage(0);
                setViewMode('two-page');
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-zinc-800 text-zinc-200 border border-zinc-700 hover:bg-zinc-700 font-semibold text-[11px] cursor-pointer transition-all active:scale-95"
              title="Duplicate Page 1 into Page 2"
            >
              <Copy className="w-3 h-3 text-zinc-400" />
              <span>Duplicate as Page 2</span>
            </button>
          )}

          {onAddMorePagesClick && (
            <button
              type="button"
              onClick={onAddMorePagesClick}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-950/60 text-blue-300 border border-blue-800 hover:bg-blue-900/60 font-semibold text-[11px] cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Append Files</span>
            </button>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* VIEW MODE 1: SINGLE PAGE INSPECTOR                                       */}
      {/* ========================================================================= */}
      {viewMode === 'single' && activePage && (
        <div className="p-4 sm:p-6 bg-[#0c0c14] flex flex-col items-center">
          {/* If there is only 1 page, show a friendly 1-click banner to add Page 2 */}
          {totalPages === 1 && (
            <div className="w-full max-w-xl mb-4 bg-zinc-900/90 border border-zinc-800 rounded-xl p-2.5 px-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-zinc-300">
                <span className="w-2 h-2 rounded-full bg-blue-400" />
                <span className="font-medium">
                  Document has 1 page. Need 2 pages?
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                {onAddBlankPage && (
                  <button
                    type="button"
                    onClick={() => {
                      onAddBlankPage();
                      setViewMode('two-page');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] transition-all cursor-pointer shadow-xs active:scale-95 flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Add Page 2
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setViewMode('two-page')}
                  className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] font-semibold border border-zinc-700 cursor-pointer"
                >
                  Open 2-Page View
                </button>
              </div>
            </div>
          )}

          {/* Navigation & Page Operations Bar */}
          <div className="w-full max-w-xl flex flex-wrap items-center justify-between gap-2 mb-4 bg-zinc-900 px-3 py-2 rounded-xl border border-zinc-800 shadow-xs">
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={activePageIndex === 0}
                onClick={() => setActivePageIndex(Math.max(0, activePageIndex - 1))}
                className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-zinc-300 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed rounded-lg hover:bg-zinc-800 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" /> Prev
              </button>

              <span className="text-xs font-bold text-zinc-100 px-2 font-mono">
                Page {activePageIndex + 1} of {totalPages}
              </span>

              <button
                type="button"
                disabled={activePageIndex >= totalPages - 1}
                onClick={() =>
                  setActivePageIndex(Math.min(totalPages - 1, activePageIndex + 1))
                }
                className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-zinc-300 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed rounded-lg hover:bg-zinc-800 cursor-pointer"
              >
                Next <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Page Actions: Stamp Toggle, Rotate, Reorder, Delete */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {/* Stamp toggle */}
              <button
                type="button"
                onClick={() => onTogglePageStamp(activePage.pageNumber)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                  activePage.isStamped
                    ? 'bg-emerald-950/60 text-emerald-300 border-emerald-800'
                    : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                }`}
              >
                {activePage.isStamped ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Stamped
                  </>
                ) : (
                  <>
                    <Circle className="w-3.5 h-3.5 text-zinc-400" /> Skip Stamp
                  </>
                )}
              </button>

              {/* Rotate active page */}
              {onRotatePage && (
                <button
                  type="button"
                  onClick={() => onRotatePage(activePage.pageNumber, 90)}
                  className="p-1.5 text-zinc-300 hover:text-white hover:bg-zinc-800 rounded-lg border border-zinc-700 cursor-pointer"
                  title="Rotate Page 90°"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
              )}

              {/* Duplicate page */}
              {onDuplicatePage && (
                <button
                  type="button"
                  onClick={() => onDuplicatePage(activePageIndex)}
                  className="p-1.5 text-zinc-300 hover:text-white hover:bg-zinc-800 rounded-lg border border-zinc-700 cursor-pointer"
                  title="Duplicate Page"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              )}

              {/* Reorder Up */}
              {onReorderPage && activePageIndex > 0 && (
                <button
                  type="button"
                  onClick={() => onReorderPage(activePageIndex, activePageIndex - 1)}
                  className="p-1.5 text-zinc-300 hover:text-white hover:bg-zinc-800 rounded-lg border border-zinc-700 cursor-pointer"
                  title="Move Page Up"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
              )}

              {/* Reorder Down */}
              {onReorderPage && activePageIndex < totalPages - 1 && (
                <button
                  type="button"
                  onClick={() => onReorderPage(activePageIndex, activePageIndex + 1)}
                  className="p-1.5 text-zinc-300 hover:text-white hover:bg-zinc-800 rounded-lg border border-zinc-700 cursor-pointer"
                  title="Move Page Down"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              )}

              {/* Delete Page */}
              {onDeletePage && totalPages > 1 && (
                <button
                  type="button"
                  onClick={() => onDeletePage(activePageIndex)}
                  className="p-1.5 text-rose-400 hover:text-rose-300 hover:bg-rose-950/50 rounded-lg border border-rose-900/60 cursor-pointer"
                  title="Delete Page"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Interactive Document Page Canvas */}
          <div
            className="w-full flex justify-center overflow-auto py-2"
            onPointerMove={(e) => handlePointerMovePage(e, pageContainerRef)}
            onPointerUp={handlePointerUpPage}
          >
            <div
              ref={pageContainerRef}
              onClick={(e) => handlePageClickToPlace(e, activePageIndex, pageContainerRef)}
              style={{
                width: `${Math.min(100, Math.max(50, zoomLevel))}%`,
                maxWidth: '780px',
              }}
              className="relative bg-white rounded-lg shadow-2xl border border-zinc-700 overflow-hidden select-none transition-all duration-75 cursor-crosshair group"
            >
              {/* Render Page Image with Background */}
              <div className="relative w-full min-h-[360px] bg-zinc-900 flex items-center justify-center">
                <img
                  src={activePage.imageUri}
                  alt={`Page ${activePage.pageNumber}`}
                  className="w-full h-auto block select-none pointer-events-none transition-opacity duration-200"
                  loading="eager"
                  decoding="async"
                />
              </div>

              {/* Outer Margin Boundary Guide */}
              <div
                style={{
                  inset: `${placement.marginPercent}%`,
                }}
                className="absolute border border-dashed border-blue-400/40 pointer-events-none rounded-sm"
              />

              {/* Render Stamped Signature */}
              {renderSignatureOverlay(activePage, true)}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 text-[11px] text-zinc-400 mt-3 text-center">
            <span className="flex items-center gap-1 font-medium text-zinc-300">
              <Target className="w-3.5 h-3.5 text-blue-400" />
              Tap or click anywhere on Page to place signature
            </span>
            <span className="flex items-center gap-1">
              <Move className="w-3 h-3 text-zinc-400" />
              Drag signature box to fine-tune
            </span>
            <span className="flex items-center gap-1">
              <span className="font-bold text-blue-400">⤡</span>
              Drag bottom-right handle to resize
            </span>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW MODE 2: TWO-PAGE SPREAD VIEW (SIDE-BY-SIDE / CRYSTAL CLEAR)        */}
      {/* ========================================================================= */}
      {viewMode === 'two-page' && (
        <div className="p-4 sm:p-6 bg-[#0c0c14] flex flex-col items-center">
          {/* Spread Navigation & Quick Actions Bar */}
          <div className="w-full max-w-4xl flex flex-wrap items-center justify-between gap-3 mb-4 bg-zinc-900 px-3.5 py-2.5 rounded-xl border border-zinc-800 shadow-xs">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={spreadIndex <= 0}
                onClick={() => {
                  const nextIndex = Math.max(0, spreadIndex - 2);
                  setSpreadIndex(nextIndex);
                  setActivePageIndex(nextIndex);
                }}
                className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-zinc-300 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed rounded-lg hover:bg-zinc-800 cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-4 h-4" /> Prev Spread
              </button>

              <div className="text-xs font-bold text-zinc-100 px-2 flex items-center gap-1.5 font-mono">
                <Columns className="w-3.5 h-3.5 text-blue-400" />
                <span>
                  Spread: Pages {leftPageIndex + 1} &amp; {rightPage ? rightPageIndex + 1 : '—'} of {Math.max(2, totalPages)}
                </span>
              </div>

              <button
                type="button"
                disabled={spreadIndex + 2 >= totalPages}
                onClick={() => {
                  const nextIndex = Math.min(totalPages - 1, spreadIndex + 2);
                  setSpreadIndex(nextIndex);
                  setActivePageIndex(nextIndex);
                }}
                className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-zinc-300 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed rounded-lg hover:bg-zinc-800 cursor-pointer transition-colors"
              >
                Next Spread <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              {totalPages === 2 && onSwapPages && (
                <button
                  type="button"
                  onClick={() => onSwapPages(0, 1)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 text-xs font-semibold transition-all cursor-pointer active:scale-95"
                  title="Swap Page 1 and Page 2"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5 text-blue-400" />
                  <span>Swap Pages 1 ⇄ 2</span>
                </button>
              )}

              {onRotateAllPages && (
                <button
                  type="button"
                  onClick={() => onRotateAllPages(90)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-medium border border-zinc-700 cursor-pointer"
                  title="Rotate all pages in document by 90°"
                >
                  <RotateCw className="w-3 h-3" /> Rotate Both 90°
                </button>
              )}
            </div>
          </div>

          {/* TWO-PAGE SIDE-BY-SIDE SPREAD CONTAINER */}
          <div
            className="w-full max-w-5xl grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-6 py-2"
            onPointerMove={(e) => {
              if (activePageIndex === leftPageIndex) {
                handlePointerMovePage(e, pageContainerRef);
              } else if (activePageIndex === rightPageIndex) {
                handlePointerMovePage(e, secondPageContainerRef);
              }
            }}
            onPointerUp={handlePointerUpPage}
          >
            {/* ----------------------------------------------------------- */}
            {/* LEFT PAGE (PAGE 1 / FIRST SPREAD PAGE)                      */}
            {/* ----------------------------------------------------------- */}
            {leftPage && (
              <div className="flex flex-col space-y-2">
                {/* Page 1 Header Controls */}
                <div
                  className={`flex items-center justify-between p-2 rounded-xl border text-xs transition-all ${
                    activePageIndex === leftPageIndex
                      ? 'bg-blue-950/40 border-blue-700 text-blue-200 shadow-xs'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-300'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white text-xs px-1">
                      Page {leftPage.pageNumber}
                    </span>
                    {activePageIndex === leftPageIndex ? (
                      <span className="text-[10px] font-bold text-cyan-300 bg-cyan-950/80 px-2 py-0.5 rounded-md border border-cyan-800 flex items-center gap-1">
                        <Target className="w-2.5 h-2.5" /> Active Focus
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setActivePageIndex(leftPageIndex)}
                        className="text-[10px] text-zinc-400 hover:text-zinc-200 underline cursor-pointer"
                      >
                        Set as Active
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    {/* Stamp toggle */}
                    <button
                      type="button"
                      onClick={() => onTogglePageStamp(leftPage.pageNumber)}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                        leftPage.isStamped
                          ? 'bg-emerald-950/60 text-emerald-300 border-emerald-800'
                          : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                      }`}
                    >
                      {leftPage.isStamped ? (
                        <>
                          <CheckCircle2 className="w-3 h-3 text-emerald-400" /> Stamped
                        </>
                      ) : (
                        <>
                          <Circle className="w-3 h-3 text-zinc-400" /> Skipped
                        </>
                      )}
                    </button>

                    {/* Rotate */}
                    {onRotatePage && (
                      <button
                        type="button"
                        onClick={() => onRotatePage(leftPage.pageNumber, 90)}
                        className="p-1 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 rounded-lg cursor-pointer"
                        title="Rotate Page 90°"
                      >
                        <RotateCw className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Left Page Canvas Card */}
                <div
                  ref={pageContainerRef}
                  onClick={(e) => handlePageClickToPlace(e, leftPageIndex, pageContainerRef)}
                  className={`relative bg-white rounded-lg shadow-2xl overflow-hidden select-none transition-all duration-75 cursor-crosshair group ${
                    activePageIndex === leftPageIndex
                      ? 'ring-2 ring-blue-500 shadow-blue-500/20'
                      : 'border border-zinc-700/80 opacity-95 hover:opacity-100'
                  }`}
                >
                  <div className="relative w-full min-h-[360px] bg-zinc-900 flex items-center justify-center">
                    <img
                      src={leftPage.imageUri}
                      alt={`Page ${leftPage.pageNumber}`}
                      className="w-full h-auto block select-none pointer-events-none"
                      loading="eager"
                      decoding="async"
                    />
                  </div>

                  {/* Outer margin guide */}
                  <div
                    style={{ inset: `${placement.marginPercent}%` }}
                    className="absolute border border-dashed border-blue-400/40 pointer-events-none rounded-sm"
                  />

                  {/* Render signature overlay (interactive if left page is active) */}
                  {renderSignatureOverlay(leftPage, activePageIndex === leftPageIndex)}
                </div>
              </div>
            )}

            {/* ----------------------------------------------------------- */}
            {/* RIGHT PAGE (PAGE 2 / SECOND SPREAD PAGE)                    */}
            {/* ----------------------------------------------------------- */}
            {rightPage ? (
              <div className="flex flex-col space-y-2">
                {/* Page 2 Header Controls */}
                <div
                  className={`flex items-center justify-between p-2 rounded-xl border text-xs transition-all ${
                    activePageIndex === rightPageIndex
                      ? 'bg-blue-950/40 border-blue-700 text-blue-200 shadow-xs'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-300'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white text-xs px-1">
                      Page {rightPage.pageNumber}
                    </span>
                    {activePageIndex === rightPageIndex ? (
                      <span className="text-[10px] font-bold text-cyan-300 bg-cyan-950/80 px-2 py-0.5 rounded-md border border-cyan-800 flex items-center gap-1">
                        <Target className="w-2.5 h-2.5" /> Active Focus
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setActivePageIndex(rightPageIndex)}
                        className="text-[10px] text-zinc-400 hover:text-zinc-200 underline cursor-pointer"
                      >
                        Set as Active
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    {/* Stamp toggle */}
                    <button
                      type="button"
                      onClick={() => onTogglePageStamp(rightPage.pageNumber)}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                        rightPage.isStamped
                          ? 'bg-emerald-950/60 text-emerald-300 border-emerald-800'
                          : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                      }`}
                    >
                      {rightPage.isStamped ? (
                        <>
                          <CheckCircle2 className="w-3 h-3 text-emerald-400" /> Stamped
                        </>
                      ) : (
                        <>
                          <Circle className="w-3 h-3 text-zinc-400" /> Skipped
                        </>
                      )}
                    </button>

                    {/* Rotate */}
                    {onRotatePage && (
                      <button
                        type="button"
                        onClick={() => onRotatePage(rightPage.pageNumber, 90)}
                        className="p-1 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 rounded-lg cursor-pointer"
                        title="Rotate Page 90°"
                      >
                        <RotateCw className="w-3 h-3" />
                      </button>
                    )}

                    {/* Delete Page 2 if > 1 page */}
                    {onDeletePage && totalPages > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeletePage(rightPageIndex)}
                        className="p-1 text-rose-400 hover:text-rose-300 hover:bg-rose-950/50 rounded-lg cursor-pointer"
                        title="Delete Page 2"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Right Page Canvas Card */}
                <div
                  ref={secondPageContainerRef}
                  onClick={(e) => handlePageClickToPlace(e, rightPageIndex, secondPageContainerRef)}
                  className={`relative bg-white rounded-lg shadow-2xl overflow-hidden select-none transition-all duration-75 cursor-crosshair group ${
                    activePageIndex === rightPageIndex
                      ? 'ring-2 ring-blue-500 shadow-blue-500/20'
                      : 'border border-zinc-700/80 opacity-95 hover:opacity-100'
                  }`}
                >
                  <div className="relative w-full min-h-[360px] bg-zinc-900 flex items-center justify-center">
                    <img
                      src={rightPage.imageUri}
                      alt={`Page ${rightPage.pageNumber}`}
                      className="w-full h-auto block select-none pointer-events-none"
                      loading="eager"
                      decoding="async"
                    />
                  </div>

                  {/* Outer margin guide */}
                  <div
                    style={{ inset: `${placement.marginPercent}%` }}
                    className="absolute border border-dashed border-blue-400/40 pointer-events-none rounded-sm"
                  />

                  {/* Render signature overlay (interactive if right page is active) */}
                  {renderSignatureOverlay(rightPage, activePageIndex === rightPageIndex)}
                </div>
              </div>
            ) : (
              /* ----------------------------------------------------------- */
              /* GHOST / COMPANION SLOT FOR PAGE 2 IF USER ONLY HAS 1 PAGE  */
              /* "If the user has one page and there should be two pages,     */
              /* then it should directly show up. It should be crystal clear"*/
              /* ----------------------------------------------------------- */
              <div className="flex flex-col space-y-2">
                <div className="flex items-center justify-between p-2 rounded-xl border border-dashed border-zinc-700 bg-zinc-900/60 text-xs text-zinc-400">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-zinc-300">Page 2 Slot</span>
                    <span className="text-[10px] text-zinc-400 font-mono">
                      (Ready to Add)
                    </span>
                  </div>
                  <span className="text-[11px] text-blue-400 font-medium">
                    1 Click to Create
                  </span>
                </div>

                <div className="relative min-h-[380px] rounded-xl border-2 border-dashed border-zinc-700 hover:border-blue-500/70 bg-[#0e0e17] transition-all p-6 flex flex-col items-center justify-center text-center group shadow-inner">
                  <div className="w-12 h-12 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 mb-3 group-hover:scale-110 transition-transform">
                    <FilePlus2 className="w-6 h-6" />
                  </div>

                  <h4 className="text-sm font-bold text-white mb-1">
                    Need Page 2 to Appear?
                  </h4>
                  <p className="text-xs text-zinc-400 max-w-xs mb-5 leading-relaxed">
                    Instantly create Page 2 so both pages show up side-by-side in full view.
                  </p>

                  <div className="w-full max-w-xs space-y-2">
                    {onAddBlankPage && (
                      <button
                        type="button"
                        onClick={onAddBlankPage}
                        className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-md active:scale-98 cursor-pointer flex items-center justify-center gap-2"
                      >
                        <Plus className="w-4 h-4" />
                        <span>+ Add Blank Page 2 (Instant)</span>
                      </button>
                    )}

                    {onDuplicatePage && (
                      <button
                        type="button"
                        onClick={() => onDuplicatePage(0)}
                        className="w-full py-2 px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold border border-zinc-700 transition-all active:scale-98 cursor-pointer flex items-center justify-center gap-2"
                      >
                        <Copy className="w-3.5 h-3.5 text-zinc-400" />
                        <span>Duplicate Page 1 as Page 2</span>
                      </button>
                    )}

                    {onAddMorePagesClick && (
                      <button
                        type="button"
                        onClick={onAddMorePagesClick}
                        className="w-full py-2 px-4 rounded-xl bg-blue-950/50 hover:bg-blue-900/60 text-blue-300 text-xs font-medium border border-blue-800/80 transition-all cursor-pointer flex items-center justify-center gap-2"
                      >
                        <UploadCloud className="w-3.5 h-3.5 text-blue-400" />
                        <span>Upload &amp; Append File as Page 2</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 text-[11px] text-zinc-400 mt-4 text-center">
            <span className="flex items-center gap-1 font-medium text-zinc-300">
              <Target className="w-3.5 h-3.5 text-blue-400" />
              Click either page to place or adjust signature
            </span>
            <span className="flex items-center gap-1">
              <Move className="w-3 h-3 text-zinc-400" />
              Signature position syncs automatically across stamped pages
            </span>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW MODE 3: ALL PAGES GRID                                              */}
      {/* ========================================================================= */}
      {viewMode === 'grid' && (
        <div className="p-4 sm:p-6 bg-[#0c0c14] max-h-[720px] overflow-y-auto space-y-4">
          {/* Performance & File Size Breakdown Banner */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs shadow-2xs">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-zinc-100">
                Grid Overview:
              </span>
              <span className="px-2 py-0.5 rounded-md bg-blue-950/60 text-blue-300 font-mono font-bold border border-blue-800">
                {formatFileSize(effectiveFileSize)} Total
              </span>
              <span className="text-zinc-400 font-mono">
                {totalPages} {totalPages === 1 ? 'Page' : 'Pages'} (~{avgPageSizeFormatted}/page)
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className={`px-2 py-0.5 rounded-md font-mono text-[11px] font-semibold border ${perfMetrics.colorClass}`}>
                {perfMetrics.label}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {pages.map((pageItem, index) => (
              <div
                key={pageItem.id}
                onClick={() => {
                  setActivePageIndex(index);
                  if (totalPages === 2) {
                    setViewMode('two-page');
                  }
                }}
                className={`relative bg-zinc-900 rounded-xl border p-2.5 shadow-md transition-all cursor-pointer group hover:shadow-lg ${
                  activePageIndex === index
                    ? 'border-blue-500 ring-2 ring-blue-500/30'
                    : 'border-zinc-800 hover:border-zinc-700'
                }`}
              >
                {/* Page Header inside card */}
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-zinc-800">
                  <span className="text-xs font-bold text-zinc-100">
                    Page {pageItem.pageNumber}
                  </span>

                  <div className="flex items-center gap-1">
                    {onRotatePage && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRotatePage(pageItem.pageNumber, 90);
                        }}
                        className="p-1 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 rounded-md cursor-pointer"
                        title="Rotate 90°"
                      >
                        <RotateCw className="w-3 h-3" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onTogglePageStamp(pageItem.pageNumber);
                      }}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border cursor-pointer ${
                        pageItem.isStamped
                          ? 'bg-emerald-950/60 text-emerald-300 border-emerald-800'
                          : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                      }`}
                    >
                      {pageItem.isStamped ? (
                        <>
                          <CheckCircle2 className="w-3 h-3 text-emerald-400" /> Stamped
                        </>
                      ) : (
                        <>
                          <Circle className="w-3 h-3 text-zinc-400" /> Skipped
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Page Thumbnail with Stamped Signature at Exact Spot */}
                <div className="relative rounded-lg overflow-hidden border border-zinc-800 bg-[#07070a] shadow-2xs">
                  <img
                    src={pageItem.imageUri}
                    alt={`Page ${pageItem.pageNumber}`}
                    className="w-full h-auto block select-none pointer-events-none"
                  />
                  {renderSignatureOverlay(pageItem, false)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* THUMBNAIL BAR AT BOTTOM FOR QUICK MULTI-PAGE FLIPPING                     */}
      {/* ========================================================================= */}
      <div className="p-2.5 sm:p-3 bg-[#111118] border-t border-zinc-800 overflow-x-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto">
          <span className="text-xs font-semibold text-zinc-400 px-1 whitespace-nowrap">
            Pages:
          </span>
          {pages.map((p, idx) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setActivePageIndex(idx);
                if (viewMode === 'two-page') {
                  setSpreadIndex(Math.floor(idx / 2) * 2);
                }
              }}
              className={`px-3 py-1 text-xs font-bold rounded-lg border transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                activePageIndex === idx
                  ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                  : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:bg-zinc-800'
              }`}
            >
              <span>P{p.pageNumber}</span>
              {p.isStamped && (
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    activePageIndex === idx ? 'bg-white' : 'bg-emerald-500'
                  }`}
                />
              )}
            </button>
          ))}

          {/* Quick Add Blank Page button on thumbnail bar */}
          {onAddBlankPage && (
            <button
              type="button"
              onClick={() => {
                onAddBlankPage();
                setViewMode('two-page');
              }}
              className="px-2.5 py-1 text-xs font-semibold text-emerald-400 bg-emerald-950/40 hover:bg-emerald-900/60 border border-emerald-800/80 rounded-lg flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
              title="Add another page"
            >
              <Plus className="w-3 h-3" /> Page
            </button>
          )}
        </div>

        {/* Right side controls */}
        <div className="flex items-center gap-2 shrink-0">
          <span
            className="hidden sm:inline-flex items-center gap-1 text-[11px] font-mono text-zinc-400 bg-zinc-900 px-2 py-1 rounded-lg border border-zinc-800"
            title={`Total Document Weight: ${formatFileSize(effectiveFileSize)}`}
          >
            <HardDrive className="w-3 h-3 text-blue-500" />
            {formatFileSize(effectiveFileSize)}
          </span>
          {onRotateAllPages && (
            <button
              type="button"
              onClick={() => onRotateAllPages(90)}
              className="text-[11px] font-medium text-zinc-300 hover:text-white flex items-center gap-1 bg-zinc-900 hover:bg-zinc-800 px-2.5 py-1 rounded-lg shrink-0 cursor-pointer border border-zinc-800"
            >
              <RotateCw className="w-3 h-3" /> Rotate All 90°
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
