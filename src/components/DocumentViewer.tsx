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
import { GlassButton, GlassButtonGroup, GlassButtonGroupItem, GlassButtonGroupText, GlassTabs } from '@/components/liquid-glass';

const VIEWER_GLASS_SLACK = { x: 24, y: 180, fixedWidth: true } as const;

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
            ? 'cursor-grab active:cursor-grabbing cursor-move hover:ring-1 hover:ring-[#0071E3] dark:hover:ring-[#0A84FF] rounded-lg p-1'
            : ''
        } ${
          isInteractive && (isDraggingSig || isResizingSig)
            ? 'ring-2 ring-[#0071E3] dark:ring-[#0A84FF] shadow-md bg-[#0071E3]/10 dark:bg-[#0A84FF]/10'
            : ''
        }`}
      >
        <img
          src={signature.dataUrl}
          alt="Stamp"
          className="w-full h-auto object-contain pointer-events-none"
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
              className="absolute -bottom-1.5 -right-1.5 w-4 h-4 bg-[#0A84FF] text-white rounded-full flex items-center justify-center cursor-nwse-resize shadow-sm hover:scale-110 transition-transform touch-none"
              title="Drag to resize signature"
            >
              <span className="text-[9px] font-bold leading-none">⤡</span>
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
    <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.08] dark:border-white/[0.10] overflow-hidden flex flex-col transition-all">
      {/* Live Synchronization Status Bar */}
      <div className="bg-[#FAFAFC] dark:bg-[#141416] text-[#1D1D1F] dark:text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs border-b border-black/[0.08] dark:border-white/[0.08]">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400" />
          <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
            Coordinates:
          </span>
          <span className="font-mono text-emerald-600 dark:text-emerald-300 font-semibold bg-black/[0.04] dark:bg-[#1C1C1E] px-2 py-0.5 rounded-md border border-black/[0.08] dark:border-white/[0.10] tabular-nums">
            X: {placement.xPercent}% · Y: {placement.yPercent}%
          </span>
          <span className="text-[#6E6E73] dark:text-[#98989D] hidden sm:inline tabular-nums">
            · {pages.filter((p) => p.isStamped).length} of {totalPages} pages stamped
          </span>
        </div>
        <div className="flex items-center gap-2 text-[11px] tabular-nums">
          <span className="font-mono text-[#1D1D1F] dark:text-[#F5F5F7] bg-black/[0.04] dark:bg-[#1C1C1E] px-2 py-0.5 rounded-md border border-black/[0.08] dark:border-white/[0.10] flex items-center gap-1">
            <HardDrive className="w-3 h-3 text-[#0A84FF]" /> {formatFileSize(effectiveFileSize)}
          </span>
          <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold border ${perfMetrics.colorClass}`}>
            {perfMetrics.label}
          </span>
        </div>
      </div>

      {/* Viewer Action Toolbar */}
      <div className="p-3 sm:p-4 border-b border-black/[0.08] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#1C1C1E]">
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#0A84FF]" />
            <h3 className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] tracking-tight">
              Document
            </h3>
          </div>
          <span className="text-xs text-[#1D1D1F] dark:text-[#F5F5F7] bg-black/[0.04] dark:bg-[#141416] px-2.5 py-0.5 rounded-lg border border-black/[0.08] dark:border-white/[0.10] font-medium tabular-nums">
            {totalPages} {totalPages === 1 ? 'page' : 'pages'}
          </span>
        </div>

        {/* View Mode & Zoom Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Zoom controls */}
          <GlassButtonGroup
            aria-label="Document zoom controls"
            size="sm"
            material="tinted"
            className="hidden sm:inline-flex bg-black/[0.05] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-[#F5F5F7]"
          >
            <GlassButtonGroupItem
              type="button"
              onClick={() => setZoomLevel((z) => Math.max(50, z - 15))}
              aria-label="Zoom Out"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </GlassButtonGroupItem>
            <GlassButtonGroupItem
              type="button"
              onClick={() => setZoomLevel(100)}
              aria-label="Reset Zoom to 100%"
              title="Reset to 100%"
              className="font-mono text-[11px] min-w-9 tabular-nums"
            >
              {zoomLevel}%
            </GlassButtonGroupItem>
            <GlassButtonGroupItem
              type="button"
              onClick={() => setZoomLevel((z) => Math.min(160, z + 15))}
              aria-label="Zoom In"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </GlassButtonGroupItem>
          </GlassButtonGroup>

          {/* View Mode Segmented Controls */}
          <GlassTabs<DocumentViewMode>
            aria-label="Document view mode"
            size="sm"
            highlightClassName="bg-[#0071E3] dark:bg-[#0A84FF] text-white"
            value={viewMode}
            onValueChange={(mode) => {
              setViewMode(mode);
              if (mode === 'two-page') setSpreadIndex(0);
            }}
            options={[
              { value: 'single', label: '1-Page', icon: <FileText className="w-3.5 h-3.5" /> },
              { value: 'two-page', label: '2-Page Spread', icon: <Columns className="w-3.5 h-3.5" /> },
              { value: 'grid', label: `Grid (${totalPages})`, icon: <LayoutGrid className="w-3.5 h-3.5" /> },
            ]}
          />

          {/* Fullscreen / Theater Canvas Expand Toggle */}
          {onToggleExpand && (
            <GlassButton
              type="button"
              material="tinted"
              size="sm"
              onClick={onToggleExpand}
              aria-label={isExpanded ? 'Exit full width' : 'Full width'}
              title={isExpanded ? 'Exit full width' : 'Full width'}
              icon={isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              className={
                isExpanded
                  ? 'bg-[#0A84FF] text-white'
                  : 'bg-white/[0.07] text-zinc-300 hover:bg-white/[0.12] hover:text-white'
              }
            />
          )}
        </div>
      </div>

      {/* QUICK DOCUMENT OPERATIONS TOOLBAR */}
      <div className="px-3.5 py-2 bg-[#FAFAFC] dark:bg-[#141416] border-b border-black/[0.08] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-xs">
        {/* Page Stamping Selectors */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[11px] font-semibold text-[#6E6E73] dark:text-[#98989D] uppercase tracking-wider mr-1">
            Quick Stamp:
          </span>
          <GlassButtonGroup
            aria-label="Quick stamp selection"
            size="sm"
            material="tinted"
            pull={true}
            tempo="quick"
            className="bg-black/[0.05] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-[#F5F5F7]"
          >
            <GlassButtonGroupItem
              type="button"
              onClick={() => onSelectAllPages && onSelectAllPages(true)}
              className="font-medium text-[11px]"
            >
              Stamp All
            </GlassButtonGroupItem>
            <GlassButtonGroupItem
              type="button"
              onClick={() => onSelectAllPages && onSelectAllPages(false)}
              className="font-medium text-[11px]"
            >
              Clear All
            </GlassButtonGroupItem>
            <GlassButtonGroupItem
              type="button"
              onClick={() => onSelectOddPages && onSelectOddPages()}
              className="font-medium text-[11px]"
            >
              Odd Pages
            </GlassButtonGroupItem>
            <GlassButtonGroupItem
              type="button"
              onClick={() => onSelectEvenPages && onSelectEvenPages()}
              className="font-medium text-[11px]"
            >
              Even Pages
            </GlassButtonGroupItem>
          </GlassButtonGroup>
        </div>

        {/* Action: Add Blank Page or Append Pages */}
        <div className="flex items-center gap-2 flex-wrap">
          {totalPages === 1 && onAddBlankPage && (
            <GlassButton
              type="button"
              material="tinted"
              size="sm"
              onClick={() => {
                onAddBlankPage();
                setViewMode('two-page');
              }}
              icon={<FilePlus2 className="w-3.5 h-3.5" />}
              className="bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 font-semibold text-[11px]"
              title="Directly add a blank page as Page 2 so both pages show up"
            >
              + Add Blank Page 2
            </GlassButton>
          )}

          {totalPages === 1 && onDuplicatePage && (
            <GlassButton
              type="button"
              material="tinted"
              size="sm"
              onClick={() => {
                onDuplicatePage(0);
                setViewMode('two-page');
              }}
              icon={<Copy className="w-3 h-3 text-[#98989D]" />}
              className="bg-white/[0.08] text-[#F5F5F7] hover:bg-white/[0.14] font-semibold text-[11px]"
              title="Duplicate Page 1 into Page 2"
            >
              Duplicate as Page 2
            </GlassButton>
          )}

          {onAddMorePagesClick && (
            <GlassButton
              type="button"
              material="tinted"
              size="sm"
              onClick={onAddMorePagesClick}
              icon={<PlusCircle className="w-3.5 h-3.5" />}
              className="bg-[#0A84FF]/15 text-[#0A84FF] hover:bg-[#0A84FF]/25 font-semibold text-[11px]"
            >
              Append Files
            </GlassButton>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* VIEW MODE 1: SINGLE PAGE INSPECTOR                                       */}
      {/* ========================================================================= */}
      {viewMode === 'single' && activePage && (
        <div className="p-4 sm:p-6 bg-[#0D0D0F] flex flex-col items-center">
          {/* If there is only 1 page, show a friendly 1-click banner to add Page 2 */}
          {totalPages === 1 && (
            <div className="w-full max-w-xl mb-4 bg-[#1C1C1E] border border-white/[0.10] rounded-xl p-2.5 px-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-[#F5F5F7]">
                <span className="w-2 h-2 rounded-full bg-[#0A84FF]" />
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
                    className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-[11px] transition-all cursor-pointer active:scale-95 flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Add Page 2
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setViewMode('two-page')}
                  className="px-2.5 py-1 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-[#F5F5F7] text-[11px] font-semibold border border-white/[0.10] cursor-pointer"
                >
                  Open 2-Page View
                </button>
              </div>
            </div>
          )}

          {/* Navigation & Page Operations Bar */}
          <div className="w-full max-w-xl flex flex-wrap items-center justify-between gap-2 mb-4 bg-[#1C1C1E] px-3 py-2 rounded-xl border border-white/[0.10]">
            <GlassButtonGroup
              aria-label="Single page navigation"
              size="sm"
              material="tinted"
              className="bg-black/[0.05] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-[#F5F5F7]"
            >
              <GlassButtonGroupItem
                type="button"
                aria-label="Previous page"
                disabled={activePageIndex === 0}
                onClick={() => setActivePageIndex(Math.max(0, activePageIndex - 1))}
              >
                <ChevronLeft className="w-4 h-4" /> Prev
              </GlassButtonGroupItem>

              <GlassButtonGroupText className="text-xs font-semibold text-[#F5F5F7] font-mono tabular-nums">
                Page {activePageIndex + 1} of {totalPages}
              </GlassButtonGroupText>

              <GlassButtonGroupItem
                type="button"
                aria-label="Next page"
                disabled={activePageIndex >= totalPages - 1}
                onClick={() =>
                  setActivePageIndex(Math.min(totalPages - 1, activePageIndex + 1))
                }
              >
                Next <ChevronRight className="w-4 h-4" />
              </GlassButtonGroupItem>
            </GlassButtonGroup>

            {/* Page Actions: Stamp Toggle + Cohesive Page Action Group */}
            <div className="flex items-center gap-2 flex-wrap">
              {/* Stamp toggle */}
              <GlassButton
                type="button"
                material="tinted"
                size="sm"
                onClick={() => onTogglePageStamp(activePage.pageNumber)}
                icon={
                  activePage.isStamped ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Circle className="w-3.5 h-3.5 text-zinc-400" />
                  )
                }
                className={`text-xs font-semibold ${
                  activePage.isStamped
                    ? 'bg-emerald-600/20 text-emerald-300'
                    : 'bg-white/[0.08] text-zinc-300'
                }`}
              >
                {activePage.isStamped ? 'Stamped' : 'Skip Stamp'}
              </GlassButton>

              {(onRotatePage || onDuplicatePage || (onReorderPage && totalPages > 1) || (onDeletePage && totalPages > 1)) && (
                <GlassButtonGroup
                  aria-label="Page actions"
                  size="sm"
                  material="tinted"
                  pull={true}
                  tempo="quick"
                  className="bg-black/[0.05] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-zinc-200"
                >
                  {onRotatePage && (
                    <GlassButtonGroupItem
                      type="button"
                      onClick={() => onRotatePage(activePage.pageNumber, 90)}
                      aria-label="Rotate Page 90°"
                      title="Rotate Page 90°"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                    </GlassButtonGroupItem>
                  )}

                  {onDuplicatePage && (
                    <GlassButtonGroupItem
                      type="button"
                      onClick={() => onDuplicatePage(activePageIndex)}
                      aria-label="Duplicate Page"
                      title="Duplicate Page"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </GlassButtonGroupItem>
                  )}

                  {onReorderPage && activePageIndex > 0 && (
                    <GlassButtonGroupItem
                      type="button"
                      onClick={() => onReorderPage(activePageIndex, activePageIndex - 1)}
                      aria-label="Move Page Up"
                      title="Move Page Up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </GlassButtonGroupItem>
                  )}

                  {onReorderPage && activePageIndex < totalPages - 1 && (
                    <GlassButtonGroupItem
                      type="button"
                      onClick={() => onReorderPage(activePageIndex, activePageIndex + 1)}
                      aria-label="Move Page Down"
                      title="Move Page Down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </GlassButtonGroupItem>
                  )}

                  {onDeletePage && totalPages > 1 && (
                    <GlassButtonGroupItem
                      type="button"
                      onClick={() => onDeletePage(activePageIndex)}
                      aria-label="Delete Page"
                      title="Delete Page"
                      className="text-rose-400 hover:text-rose-300"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </GlassButtonGroupItem>
                  )}
                </GlassButtonGroup>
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
                className="relative bg-white rounded-lg border border-white/[0.14] overflow-hidden select-none transition-all duration-75 cursor-crosshair group"
              >
                {/* Render Page Image with Background */}
                <div className="relative w-full min-h-[360px] bg-[#141416] flex items-center justify-center">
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
                  className="absolute border border-dashed border-[#0A84FF]/40 pointer-events-none rounded-sm"
                />

                {/* Render Stamped Signature */}
                {renderSignatureOverlay(activePage, true)}
              </div>
            </div>

            {/* Floating Clear Liquid Glass Dock over Live PDF Page Canvas */}
            <div className="sticky bottom-4 z-30 pointer-events-none flex justify-center -mt-14 pb-2 w-full px-2">
              <GlassButtonGroup
                aria-label="Floating PDF canvas controls"
                className="pointer-events-auto flex-wrap justify-center"
              >
                <GlassButtonGroup
                  aria-label="Floating page navigation"
                  size="sm"
                  material="clear"
                  tint={0.22}
                  pull={true}
                  slack={VIEWER_GLASS_SLACK}
                  tempo="quick"
                >
                  <GlassButtonGroupItem
                    type="button"
                    aria-label="Previous page"
                    disabled={activePageIndex === 0}
                    onClick={() => setActivePageIndex(Math.max(0, activePageIndex - 1))}
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </GlassButtonGroupItem>
                  <GlassButtonGroupText className="text-[11px] font-mono font-semibold tabular-nums !px-2">
                    {activePageIndex + 1} / {totalPages}
                  </GlassButtonGroupText>
                  <GlassButtonGroupItem
                    type="button"
                    aria-label="Next page"
                    disabled={activePageIndex >= totalPages - 1}
                    onClick={() => setActivePageIndex(Math.min(totalPages - 1, activePageIndex + 1))}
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
                  slack={VIEWER_GLASS_SLACK}
                  tempo="quick"
                >
                  <GlassButtonGroupItem
                    type="button"
                    aria-label="Zoom out"
                    title="Zoom Out"
                    onClick={() => setZoomLevel((z) => Math.max(55, z - 15))}
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </GlassButtonGroupItem>
                  <GlassButtonGroupText className="text-[11px] font-mono font-semibold tabular-nums !px-2">
                    {zoomLevel}%
                  </GlassButtonGroupText>
                  <GlassButtonGroupItem
                    type="button"
                    aria-label="Zoom in"
                    title="Zoom In"
                    onClick={() => setZoomLevel((z) => Math.min(160, z + 15))}
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </GlassButtonGroupItem>
                </GlassButtonGroup>

                <GlassButtonGroup
                  aria-label="Floating quick page actions"
                  size="sm"
                  material="clear"
                  tint={0.22}
                  pull={true}
                  slack={VIEWER_GLASS_SLACK}
                  tempo="quick"
                >
                  <GlassButtonGroupItem
                    type="button"
                    aria-label={activePage.isStamped ? 'Skip stamp on page' : 'Stamp this page'}
                    title={activePage.isStamped ? 'Stamped — click to skip' : 'Skipped — click to stamp'}
                    onClick={() => onTogglePageStamp(activePage.pageNumber)}
                  >
                    {activePage.isStamped ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Circle className="w-3.5 h-3.5 opacity-60" />
                    )}
                  </GlassButtonGroupItem>
                  {onRotatePage && (
                    <GlassButtonGroupItem
                      type="button"
                      aria-label="Rotate Page 90°"
                      title="Rotate Page 90°"
                      onClick={() => onRotatePage(activePage.pageNumber, 90)}
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                    </GlassButtonGroupItem>
                  )}
                  {onToggleExpand && (
                    <GlassButtonGroupItem
                      type="button"
                      aria-label={isExpanded ? 'Collapse Canvas' : 'Expand Canvas'}
                      title={isExpanded ? 'Collapse Canvas' : 'Expand Canvas'}
                      onClick={onToggleExpand}
                    >
                      {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                    </GlassButtonGroupItem>
                  )}
                </GlassButtonGroup>
              </GlassButtonGroup>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-4 text-[11px] text-[#98989D] mt-3 text-center">
              <span className="flex items-center gap-1 font-medium text-[#F5F5F7]">
                <Target className="w-3.5 h-3.5 text-[#0A84FF]" />
                Tap or click anywhere on Page to place signature
              </span>
              <span className="flex items-center gap-1">
                <Move className="w-3 h-3 text-[#98989D]" />
                Drag signature box to fine-tune
              </span>
              <span className="flex items-center gap-1">
                <span className="font-semibold text-[#0A84FF]">⤡</span>
                Drag bottom-right handle to resize
              </span>
            </div>
          </div>
        )}

      {/* ========================================================================= */}
      {/* VIEW MODE 2: TWO-PAGE SPREAD VIEW (SIDE-BY-SIDE / CRYSTAL CLEAR)        */}
      {/* ========================================================================= */}
      {viewMode === 'two-page' && (
        <div className="p-4 sm:p-6 bg-[#0D0D0F] flex flex-col items-center">
          {/* Spread Navigation & Quick Actions Bar */}
          <div className="w-full max-w-4xl flex flex-wrap items-center justify-between gap-3 mb-4 bg-[#1C1C1E] px-3.5 py-2.5 rounded-xl border border-white/[0.10]">
            <GlassButtonGroup
              aria-label="Two-page spread navigation"
              size="sm"
              material="tinted"
              className="bg-black/[0.05] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-[#F5F5F7]"
            >
              <GlassButtonGroupItem
                type="button"
                aria-label="Previous spread"
                disabled={spreadIndex <= 0}
                onClick={() => {
                  const nextIndex = Math.max(0, spreadIndex - 2);
                  setSpreadIndex(nextIndex);
                  setActivePageIndex(nextIndex);
                }}
              >
                <ChevronLeft className="w-4 h-4" /> Prev Spread
              </GlassButtonGroupItem>

              <GlassButtonGroupText className="text-xs font-semibold text-[#F5F5F7] flex items-center gap-1.5 font-mono tabular-nums">
                <Columns className="w-3.5 h-3.5 text-[#0A84FF]" />
                <span>
                  Spread: Pages {leftPageIndex + 1} &amp; {rightPage ? rightPageIndex + 1 : '—'} of {Math.max(2, totalPages)}
                </span>
              </GlassButtonGroupText>

              <GlassButtonGroupItem
                type="button"
                aria-label="Next spread"
                disabled={spreadIndex + 2 >= totalPages}
                onClick={() => {
                  const nextIndex = Math.min(totalPages - 1, spreadIndex + 2);
                  setSpreadIndex(nextIndex);
                  setActivePageIndex(nextIndex);
                }}
              >
                Next Spread <ChevronRight className="w-4 h-4" />
              </GlassButtonGroupItem>
            </GlassButtonGroup>

            <div className="flex items-center gap-2">
              {totalPages === 2 && onSwapPages && (
                <GlassButton
                  type="button"
                  material="tinted"
                  size="sm"
                  onClick={() => onSwapPages(0, 1)}
                  icon={<ArrowLeftRight className="w-3.5 h-3.5 text-[#0A84FF]" />}
                  className="bg-white/[0.08] hover:bg-white/[0.14] text-[#F5F5F7] text-xs font-semibold"
                  title="Swap Page 1 and Page 2"
                >
                  Swap Pages 1 ⇄ 2
                </GlassButton>
              )}

              {onRotateAllPages && (
                <GlassButton
                  type="button"
                  material="tinted"
                  size="sm"
                  onClick={() => onRotateAllPages(90)}
                  icon={<RotateCw className="w-3 h-3" />}
                  className="bg-white/[0.08] hover:bg-white/[0.14] text-[#F5F5F7] text-xs font-medium"
                  title="Rotate all pages in document by 90°"
                >
                  Rotate Both 90°
                </GlassButton>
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
                      ? 'bg-[#0A84FF]/12 border-[#0A84FF]/35 text-[#F5F5F7]'
                      : 'bg-[#1C1C1E] border-white/[0.10] text-[#98989D]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#F5F5F7] text-xs px-1 tabular-nums">
                      Page {leftPage.pageNumber}
                    </span>
                    {activePageIndex === leftPageIndex ? (
                      <span className="text-[10px] font-semibold text-[#0A84FF] bg-[#0A84FF]/15 px-2 py-0.5 rounded-md flex items-center gap-1">
                        <Target className="w-2.5 h-2.5" /> Active Focus
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setActivePageIndex(leftPageIndex)}
                        className="text-[10px] text-[#98989D] hover:text-[#F5F5F7] underline cursor-pointer"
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
                          ? 'bg-emerald-500/12 text-emerald-300 border-emerald-500/25'
                          : 'bg-white/[0.06] text-[#98989D] border-white/[0.10]'
                      }`}
                    >
                      {leftPage.isStamped ? (
                        <>
                          <CheckCircle2 className="w-3 h-3 text-emerald-400" /> Stamped
                        </>
                      ) : (
                        <>
                          <Circle className="w-3 h-3 text-[#98989D]" /> Skipped
                        </>
                      )}
                    </button>

                    {/* Rotate */}
                    {onRotatePage && (
                      <button
                        type="button"
                        onClick={() => onRotatePage(leftPage.pageNumber, 90)}
                        className="p-1 text-[#98989D] hover:text-[#F5F5F7] hover:bg-white/[0.08] rounded-lg cursor-pointer"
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
                  className={`relative bg-white rounded-lg overflow-hidden select-none transition-all duration-75 cursor-crosshair group ${
                    activePageIndex === leftPageIndex
                      ? 'ring-2 ring-[#0A84FF]'
                      : 'border border-white/[0.10] opacity-95 hover:opacity-100'
                  }`}
                >
                  <div className="relative w-full min-h-[360px] bg-[#141416] flex items-center justify-center">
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
                    className="absolute border border-dashed border-[#0A84FF]/40 pointer-events-none rounded-sm"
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
                      ? 'bg-[#0A84FF]/12 border-[#0A84FF]/35 text-[#F5F5F7]'
                      : 'bg-[#1C1C1E] border-white/[0.10] text-[#98989D]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#F5F5F7] text-xs px-1 tabular-nums">
                      Page {rightPage.pageNumber}
                    </span>
                    {activePageIndex === rightPageIndex ? (
                      <span className="text-[10px] font-semibold text-[#0A84FF] bg-[#0A84FF]/15 px-2 py-0.5 rounded-md flex items-center gap-1">
                        <Target className="w-2.5 h-2.5" /> Active Focus
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setActivePageIndex(rightPageIndex)}
                        className="text-[10px] text-[#98989D] hover:text-[#F5F5F7] underline cursor-pointer"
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
                          ? 'bg-emerald-500/12 text-emerald-300 border-emerald-500/25'
                          : 'bg-white/[0.06] text-[#98989D] border-white/[0.10]'
                      }`}
                    >
                      {rightPage.isStamped ? (
                        <>
                          <CheckCircle2 className="w-3 h-3 text-emerald-400" /> Stamped
                        </>
                      ) : (
                        <>
                          <Circle className="w-3 h-3 text-[#98989D]" /> Skipped
                        </>
                      )}
                    </button>

                    {/* Rotate */}
                    {onRotatePage && (
                      <button
                        type="button"
                        onClick={() => onRotatePage(rightPage.pageNumber, 90)}
                        className="p-1 text-[#98989D] hover:text-[#F5F5F7] hover:bg-white/[0.08] rounded-lg cursor-pointer"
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
                        className="p-1 text-rose-400 hover:text-rose-300 hover:bg-rose-500/15 rounded-lg cursor-pointer"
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
                  className={`relative bg-white rounded-lg overflow-hidden select-none transition-all duration-75 cursor-crosshair group ${
                    activePageIndex === rightPageIndex
                      ? 'ring-2 ring-[#0A84FF]'
                      : 'border border-white/[0.10] opacity-95 hover:opacity-100'
                  }`}
                >
                  <div className="relative w-full min-h-[360px] bg-[#141416] flex items-center justify-center">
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
                    className="absolute border border-dashed border-[#0A84FF]/40 pointer-events-none rounded-sm"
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
                <div className="flex items-center justify-between p-2 rounded-xl border border-dashed border-white/[0.14] bg-[#1C1C1E] text-xs text-[#98989D]">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#F5F5F7]">Page 2 Slot</span>
                    <span className="text-[10px] text-[#98989D] font-mono">
                      (Ready to Add)
                    </span>
                  </div>
                  <span className="text-[11px] text-[#0A84FF] font-medium">
                    1 Click to Create
                  </span>
                </div>

                <div className="relative min-h-[380px] rounded-xl border border-dashed border-white/[0.14] hover:border-[#0A84FF]/60 bg-[#141416] transition-all p-6 flex flex-col items-center justify-center text-center group">
                  <div className="w-12 h-12 rounded-2xl bg-[#0A84FF]/15 flex items-center justify-center text-[#0A84FF] mb-3 group-hover:scale-105 transition-transform">
                    <FilePlus2 className="w-6 h-6" />
                  </div>

                  <h4 className="text-sm font-semibold text-[#F5F5F7] mb-1">
                    Need Page 2 to Appear?
                  </h4>
                  <p className="text-xs text-[#98989D] max-w-xs mb-5 leading-relaxed">
                    Instantly create Page 2 so both pages show up side-by-side in full view.
                  </p>

                  <div className="w-full max-w-xs space-y-2">
                    {onAddBlankPage && (
                      <GlassButton
                        type="button"
                        material="tinted"
                        size="sm"
                        onClick={onAddBlankPage}
                        icon={<Plus className="w-4 h-4" />}
                        className="w-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                      >
                        + Add Blank Page 2 (Instant)
                      </GlassButton>
                    )}

                    {onDuplicatePage && (
                      <GlassButton
                        type="button"
                        material="tinted"
                        size="sm"
                        onClick={() => onDuplicatePage(0)}
                        icon={<Copy className="w-3.5 h-3.5 text-zinc-400" />}
                        className="w-full bg-white/[0.08] hover:bg-white/[0.12] text-zinc-200 text-xs font-semibold"
                      >
                        Duplicate Page 1 as Page 2
                      </GlassButton>
                    )}

                    {onAddMorePagesClick && (
                      <GlassButton
                        type="button"
                        material="tinted"
                        size="sm"
                        onClick={onAddMorePagesClick}
                        icon={<UploadCloud className="w-3.5 h-3.5 text-[#0A84FF]" />}
                        className="w-full bg-[#0A84FF]/15 hover:bg-[#0A84FF]/25 text-[#0A84FF] text-xs font-medium"
                      >
                        Upload &amp; Append File as Page 2
                      </GlassButton>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Floating Clear Liquid Glass Dock over Live Two-Page Spread Canvas */}
          <div className="sticky bottom-4 z-30 pointer-events-none flex justify-center -mt-14 pb-2 w-full px-2">
            <GlassButtonGroup
              aria-label="Floating spread canvas controls"
              className="pointer-events-auto flex-wrap justify-center"
            >
              <GlassButtonGroup
                aria-label="Floating spread navigation"
                size="sm"
                material="clear"
                tint={0.22}
                pull={true}
                slack={VIEWER_GLASS_SLACK}
                tempo="quick"
              >
                <GlassButtonGroupItem
                  type="button"
                  aria-label="Previous spread"
                  disabled={spreadIndex <= 0}
                  onClick={() => {
                    const nextIndex = Math.max(0, spreadIndex - 2);
                    setSpreadIndex(nextIndex);
                    setActivePageIndex(nextIndex);
                  }}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </GlassButtonGroupItem>
                <GlassButtonGroupText className="text-[11px] font-mono font-semibold tabular-nums !px-2">
                  {leftPageIndex + 1}–{rightPage ? rightPageIndex + 1 : '—'} / {Math.max(2, totalPages)}
                </GlassButtonGroupText>
                <GlassButtonGroupItem
                  type="button"
                  aria-label="Next spread"
                  disabled={spreadIndex + 2 >= totalPages}
                  onClick={() => {
                    const nextIndex = Math.min(totalPages - 1, spreadIndex + 2);
                    setSpreadIndex(nextIndex);
                    setActivePageIndex(nextIndex);
                  }}
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </GlassButtonGroupItem>
              </GlassButtonGroup>

              {(onSwapPages || onRotateAllPages || onToggleExpand) && (
                <GlassButtonGroup
                  aria-label="Floating spread actions"
                  size="sm"
                  material="clear"
                  tint={0.22}
                  pull={true}
                  slack={VIEWER_GLASS_SLACK}
                  tempo="quick"
                >
                  {totalPages === 2 && onSwapPages && (
                    <GlassButtonGroupItem
                      type="button"
                      aria-label="Swap Pages 1 and 2"
                      title="Swap Page 1 and Page 2"
                      onClick={() => onSwapPages(0, 1)}
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                    </GlassButtonGroupItem>
                  )}
                  {onRotateAllPages && (
                    <GlassButtonGroupItem
                      type="button"
                      aria-label="Rotate All Pages 90°"
                      title="Rotate all pages 90°"
                      onClick={() => onRotateAllPages(90)}
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                    </GlassButtonGroupItem>
                  )}
                  {onToggleExpand && (
                    <GlassButtonGroupItem
                      type="button"
                      aria-label={isExpanded ? 'Collapse Canvas' : 'Expand Canvas'}
                      title={isExpanded ? 'Collapse Canvas' : 'Expand Canvas'}
                      onClick={onToggleExpand}
                    >
                      {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                    </GlassButtonGroupItem>
                  )}
                </GlassButtonGroup>
              )}
            </GlassButtonGroup>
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
        <div className="p-4 sm:p-6 bg-[#0D0D0F] max-h-[720px] overflow-y-auto space-y-4">
          {/* Performance & File Size Breakdown Banner */}
          <div className="bg-[#1C1C1E] border border-white/[0.10] rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-[#F5F5F7]">
                Grid Overview:
              </span>
              <span className="px-2 py-0.5 rounded-md bg-[#0A84FF]/15 text-[#0A84FF] font-mono font-semibold border border-[#0A84FF]/25 tabular-nums">
                {formatFileSize(effectiveFileSize)} Total
              </span>
              <span className="text-[#98989D] font-mono tabular-nums">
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
                className={`relative bg-[#1C1C1E] rounded-xl border p-2.5 transition-all cursor-pointer group ${
                  activePageIndex === index
                    ? 'border-[#0A84FF] ring-2 ring-[#0A84FF]/25'
                    : 'border-white/[0.10] hover:border-white/[0.18]'
                }`}
              >
                {/* Page Header inside card */}
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/[0.08]">
                  <span className="text-xs font-semibold text-[#F5F5F7] tabular-nums">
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
                        className="p-1 text-[#98989D] hover:text-[#F5F5F7] hover:bg-white/[0.08] rounded-md cursor-pointer"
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
                          ? 'bg-emerald-500/12 text-emerald-300 border-emerald-500/25'
                          : 'bg-white/[0.06] text-[#98989D] border-white/[0.10]'
                      }`}
                    >
                      {pageItem.isStamped ? (
                        <>
                          <CheckCircle2 className="w-3 h-3 text-emerald-400" /> Stamped
                        </>
                      ) : (
                        <>
                          <Circle className="w-3 h-3 text-[#98989D]" /> Skipped
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Page Thumbnail with Stamped Signature at Exact Spot */}
                <div className="relative rounded-lg overflow-hidden border border-white/[0.08] bg-[#141416]">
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
      <div className="p-2.5 sm:p-3 bg-white dark:bg-[#1C1C1E] border-t border-black/[0.08] dark:border-white/[0.08] overflow-x-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto">
          <span className="text-xs font-semibold text-[#6E6E73] dark:text-[#98989D] px-1 whitespace-nowrap">
            Pages:
          </span>
          {pages.map((p, idx) => (
            <GlassButton
              key={p.id}
              type="button"
              material="tinted"
              size="sm"
              onClick={() => {
                setActivePageIndex(idx);
                if (viewMode === 'two-page') {
                  setSpreadIndex(Math.floor(idx / 2) * 2);
                }
              }}
              className={`text-xs font-semibold whitespace-nowrap tabular-nums ${
                activePageIndex === idx
                  ? 'bg-[#0A84FF] text-white'
                  : 'bg-white/[0.08] text-[#F5F5F7] hover:bg-white/[0.14]'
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
            </GlassButton>
          ))}

          {/* Quick Add Blank Page button on thumbnail bar */}
          {onAddBlankPage && (
            <GlassButton
              type="button"
              material="tinted"
              size="sm"
              onClick={() => {
                onAddBlankPage();
                setViewMode('two-page');
              }}
              icon={<Plus className="w-3 h-3" />}
              className="text-xs font-semibold text-emerald-400 bg-emerald-500/15 hover:bg-emerald-500/25 whitespace-nowrap"
              title="Add another page"
            >
              Page
            </GlassButton>
          )}
        </div>

        {/* Right side controls */}
        <div className="flex items-center gap-2 shrink-0">
          <span
            className="hidden sm:inline-flex items-center gap-1 text-[11px] font-mono text-[#98989D] bg-[#141416] px-2 py-1 rounded-lg border border-white/[0.10] tabular-nums"
            title={`File size: ${formatFileSize(effectiveFileSize)}`}
          >
            <HardDrive className="w-3 h-3 text-[#0A84FF]" />
            {formatFileSize(effectiveFileSize)}
          </span>
          {onRotateAllPages && (
            <GlassButton
              type="button"
              material="tinted"
              size="sm"
              onClick={() => onRotateAllPages(90)}
              icon={<RotateCw className="w-3 h-3" />}
              className="text-[11px] font-medium text-[#F5F5F7] bg-white/[0.08] hover:bg-white/[0.14] shrink-0"
            >
              Rotate All 90°
            </GlassButton>
          )}
        </div>
      </div>
    </div>
  );
};
