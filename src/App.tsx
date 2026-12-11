import React, { useState, useEffect, useRef, useCallback, lazy, Suspense } from 'react';
import { lazyWithRetry } from './utils/lazyWithRetry';
import { GlassButton } from '@/components/liquid-glass';
import { GlassDialog, GlassDialogContent, GlassDialogTitle } from '@/components/liquid-glass/glass-dialog';
import {
  FileText,
  Upload,
  CheckCircle2,
  Sparkles,
  Zap,
  Download,
  Info,
  ShieldCheck,
  ChevronRight,
  ArrowLeft,
  Layers,
  Smartphone,
  Monitor,
  PlusCircle,
  RotateCw,
  Sliders,
  Target,
  Scissors,
  Trash2,
  X
} from 'lucide-react';
import { AppTool, DocumentInfo, DocumentPage, SignatureData, SignaturePlacement } from './types';
import { Navbar } from './components/Navbar';
import { HomeScreen } from './components/HomeScreen';

// Resilient lazy-loaded dynamic imports with auto-retry, crawler protection & stale chunk recovery
const PdfSplitterTool = lazyWithRetry(() => import('./components/PdfSplitterTool').then(m => ({ default: m.PdfSplitterTool })), 'PdfSplitterTool');
const PdfMergerTool = lazyWithRetry(() => import('./components/PdfMergerTool').then(m => ({ default: m.PdfMergerTool })), 'PdfMergerTool');
const PdfOrganizerTool = lazyWithRetry(() => import('./components/PdfOrganizerTool').then(m => ({ default: m.PdfOrganizerTool })), 'PdfOrganizerTool');
const PdfCompressorTool = lazyWithRetry(() => import('./components/PdfCompressorTool').then(m => ({ default: m.PdfCompressorTool })), 'PdfCompressorTool');
const PdfConverterTool = lazyWithRetry(() => import('./components/PdfConverterTool').then(m => ({ default: m.PdfConverterTool })), 'PdfConverterTool');
const PdfEditorTool = lazyWithRetry(() => import('./components/PdfEditorTool').then(m => ({ default: m.PdfEditorTool })), 'PdfEditorTool');
const PdfOcrTool = lazyWithRetry(() => import('./components/PdfOcrTool').then(m => ({ default: m.PdfOcrTool })), 'PdfOcrTool');
const AiStudioTool = lazyWithRetry(() => import('./components/AiStudioTool').then(m => ({ default: m.AiStudioTool })), 'AiStudioTool');
const PdfSecurityTool = lazyWithRetry(() => import('./components/PdfSecurityTool').then(m => ({ default: m.PdfSecurityTool })), 'PdfSecurityTool');
const PdfWatermarkTool = lazyWithRetry(() => import('./components/PdfWatermarkTool').then(m => ({ default: m.PdfWatermarkTool })), 'PdfWatermarkTool');
const PdfCropResizeTool = lazyWithRetry(() => import('./components/PdfCropResizeTool').then(m => ({ default: m.PdfCropResizeTool })), 'PdfCropResizeTool');
const PdfCompareTool = lazyWithRetry(() => import('./components/PdfCompareTool').then(m => ({ default: m.PdfCompareTool })), 'PdfCompareTool');
const PdfFormsTool = lazyWithRetry(() => import('./components/PdfFormsTool').then(m => ({ default: m.PdfFormsTool })), 'PdfFormsTool');
const PdfRedactTool = lazyWithRetry(() => import('./components/PdfRedactTool').then(m => ({ default: m.PdfRedactTool })), 'PdfRedactTool');
const PdfMetadataTool = lazyWithRetry(() => import('./components/PdfMetadataTool').then(m => ({ default: m.PdfMetadataTool })), 'PdfMetadataTool');
const PdfExtractTool = lazyWithRetry(() => import('./components/PdfExtractTool').then(m => ({ default: m.PdfExtractTool })), 'PdfExtractTool');
const PdfSignFillTool = lazyWithRetry(() => import('./components/PdfSignFillTool').then(m => ({ default: m.PdfSignFillTool })), 'PdfSignFillTool');
const PdfScannerTool = lazyWithRetry(() => import('./components/PdfScannerTool').then(m => ({ default: m.PdfScannerTool })), 'PdfScannerTool');
const PdfWebpageTool = lazyWithRetry(() => import('./components/PdfWebpageTool').then(m => ({ default: m.PdfWebpageTool })), 'PdfWebpageTool');
const JpgCompressorTool = lazyWithRetry(() => import('./components/JpgCompressorTool').then(m => ({ default: m.JpgCompressorTool })), 'JpgCompressorTool');
const ThemeToggleDemo = lazyWithRetry(() => import('./components/ui/demo'), 'ThemeToggleDemo');

// Lazy-loaded modal and specialized tooling components with resilience
const DocumentUploader = lazyWithRetry(() => import('./components/DocumentUploader').then(m => ({ default: m.DocumentUploader })), 'DocumentUploader');
const SignatureCreator = lazyWithRetry(() => import('./components/SignatureCreator').then(m => ({ default: m.SignatureCreator })), 'SignatureCreator');
const PlacementControls = lazyWithRetry(() => import('./components/PlacementControls').then(m => ({ default: m.PlacementControls })), 'PlacementControls');
const DocumentViewer = lazyWithRetry(() => import('./components/DocumentViewer').then(m => ({ default: m.DocumentViewer })), 'DocumentViewer');
const ExportModal = lazyWithRetry(() => import('./components/ExportModal').then(m => ({ default: m.ExportModal })), 'ExportModal');
const CommandPalette = lazyWithRetry(() => import('./components/CommandPalette').then(m => ({ default: m.CommandPalette })), 'CommandPalette');
const DpdpComplianceModal = lazyWithRetry(() => import('./components/DpdpComplianceModal').then(m => ({ default: m.DpdpComplianceModal })), 'DpdpComplianceModal');

import { RippleEffect } from './components/RippleEffect';
import { ActiveDocumentBar } from './components/ActiveDocumentBar';
import { PdfLoadingSkeleton } from './components/PdfLoadingSkeleton';
import { CookieConsentBar } from './components/CookieConsentBar';
import { FeedbackCapsule } from './components/FeedbackCapsule';
import { InternalErrorBoundary } from './components/InternalErrorBoundary';
import { Footer } from './components/Footer';
import { TopProgressBar } from './components/TopProgressBar';
import { SeoHeadManager } from './components/SeoHeadManager';
import { ToolSeoSection } from './components/ToolSeoSection';
import { getSeoConfigByPath, SEO_PAGES_REGISTRY, TOOL_PRIMARY_PATH_MAP } from './config/seoRegistry';
import { rotatePageImage } from './utils/imageHelper';
import { safeCloneBytes } from './utils/byteHelper';
import { setActiveDocument, getActiveDocument, subscribeToActiveDocument } from './utils/activeDocumentStore';
import { scrollToWorkspaceTop, scrollToUploadArea, revealElement } from './utils/scrollHelper';

// Async celebratory confetti helper (0 bytes on initial load)
const triggerConfetti = async (options?: any) => {
  try {
    const confettiModule = await import('canvas-confetti');
    const fire: any = confettiModule.default || confettiModule;
    if (typeof fire === 'function') {
      fire(options);
    }
  } catch {}
};

const LoadingFallback = () => (
  <div className="py-24 flex flex-col items-center justify-center space-y-4 animate-in fade-in duration-300">
    <div className="w-10 h-10 border-3 border-black/[0.08] border-t-[#0071E3] dark:border-white/[0.12] dark:border-t-[#0A84FF] rounded-full animate-spin" />
    <div className="text-center">
      <p className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">Opening tool…</p>
    </div>
  </div>
);

export default function App() {
  const [currentPath, setCurrentPath] = useState<string>(() => window.location.pathname);
  const initialSeoConfig = getSeoConfigByPath(window.location.pathname);
  const [currentTool, setCurrentToolState] = useState<AppTool>(initialSeoConfig.toolId);
  const [documentInfo, setDocumentInfo] = useState<DocumentInfo | null>(null);

  // Sync tool change with browser URL history
  const setCurrentTool = useCallback((tool: AppTool) => {
    setCurrentToolState(tool);
    const targetPath = tool === 'home' ? '/' : (TOOL_PRIMARY_PATH_MAP[tool] || '/');
    setCurrentPath(targetPath);
    if (window.location.pathname !== targetPath) {
      window.history.pushState({ tool }, '', targetPath);
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
  }, []);

  const isFirstMountRef = useRef<boolean>(true);

  // Scroll window to top whenever tool or path changes after initial load
  useEffect(() => {
    if (isFirstMountRef.current) {
      isFirstMountRef.current = false;
      return;
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
  }, [currentTool, currentPath]);

  // Silent Real Analytics Website Access Tracker (Pure real data, no user notification)
  useEffect(() => {
    try {
      if (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
        fetch('/api/analytics/visit', { method: 'POST' }).catch(() => {});
      }
    } catch (e) {}
  }, []);

  // Sync browser back/forward buttons
  useEffect(() => {
    const handlePopState = () => {
      const pathname = window.location.pathname;
      setCurrentPath(pathname);
      const seoConfig = getSeoConfigByPath(pathname);
      setCurrentToolState(seoConfig.toolId);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const currentSeoConfig = getSeoConfigByPath(currentPath);
  const [pages, setPages] = useState<DocumentPage[]>([]);
  const [signature, setSignature] = useState<SignatureData | null>(null);
  const [activePageIndex, setActivePageIndex] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isExportOpen, setIsExportOpen] = useState<boolean>(false);
  const [isApplied, setIsApplied] = useState<boolean>(true);
  const [showAppendModal, setShowAppendModal] = useState<boolean>(false);
  const [isReplacementMode, setIsReplacementMode] = useState<boolean>(false);
  const globalFileInputRef = useRef<HTMLInputElement | null>(null);
  const [isViewerExpanded, setIsViewerExpanded] = useState<boolean>(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState<boolean>(false);
  const [isComplianceModalOpen, setIsComplianceModalOpen] = useState<boolean>(false);
  const [complianceDefaultTab, setComplianceDefaultTab] = useState<'notice' | 'rights' | 'consent' | 'grievance' | 'nomination' | 'children'>('notice');
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Automatically reveal replacement document uploader when entering replacement mode
  useEffect(() => {
    if (isReplacementMode) {
      revealElement('#replacement-uploader-section', {
        offset: 84,
        onlyIfNotVisible: false,
        focus: true,
      });
    }
  }, [isReplacementMode]);

  const handleOpenCompliance = (tab: 'notice' | 'rights' | 'consent' | 'grievance' | 'nomination' | 'children' = 'notice') => {
    setComplianceDefaultTab(tab);
    setIsComplianceModalOpen(true);
  };

  // Listen for open-command-palette global custom event
  useEffect(() => {
    const handleOpenPalette = () => {
      setIsCommandPaletteOpen(true);
    };
    window.addEventListener('open-command-palette', handleOpenPalette);
    return () => window.removeEventListener('open-command-palette', handleOpenPalette);
  }, []);

  const [isDraggingOverWindow, setIsDraggingOverWindow] = useState<boolean>(false);

  // Global drag-and-drop listener to allow uploading from anywhere on the screen
  useEffect(() => {
    let dragCounter = 0;
    const handleDragEnter = (e: DragEvent) => {
      e.preventDefault();
      if (e.dataTransfer?.types.includes('Files')) {
        dragCounter++;
        setIsDraggingOverWindow(true);
      }
    };
    const handleDragOver = (e: DragEvent) => {
      e.preventDefault();
    };
    const handleDragLeave = (e: DragEvent) => {
      e.preventDefault();
      if (e.dataTransfer?.types.includes('Files')) {
        dragCounter--;
        if (dragCounter === 0) {
          setIsDraggingOverWindow(false);
        }
      }
    };
    const handleDrop = async (e: DragEvent) => {
      e.preventDefault();
      setIsDraggingOverWindow(false);
      dragCounter = 0;
      
      const files = e.dataTransfer?.files;
      if (files && files.length > 0) {
        const file = files[0];
        if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
          setIsLoading(true);
          try {
            const arrayBuffer = await file.arrayBuffer();
            await handleGlobalDocumentUploaded(new Uint8Array(arrayBuffer), file.name);
            triggerConfetti({
              particleCount: 80,
              spread: 60,
              origin: { y: 0.8 },
              colors: ['#3B82F6', '#8B5CF6', '#10B981'],
            });
          } catch (err) {
            console.error('Drag and Drop upload parse failure:', err);
          } finally {
            setIsLoading(false);
          }
        }
      }
    };

    window.addEventListener('dragenter', handleDragEnter);
    window.addEventListener('dragover', handleDragOver);
    window.addEventListener('dragleave', handleDragLeave);
    window.addEventListener('drop', handleDrop);

    return () => {
      window.removeEventListener('dragenter', handleDragEnter);
      window.removeEventListener('dragover', handleDragOver);
      window.removeEventListener('dragleave', handleDragLeave);
      window.removeEventListener('drop', handleDrop);
    };
  }, [pages]);

  // Global listener for Alt+Left arrow key to go back to All Tools
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (currentTool === 'home') return;
      if (e.defaultPrevented) return;

      const target = e.target as HTMLElement;
      const isEditingText =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if (isEditingText) return;

      // Only navigate home on explicit browser history Alt+Left shortcut, never on Backspace or Escape
      if (e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        setCurrentTool('home');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentTool]);

  // Today's formatted date
  const todayFormatted = new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const [placement, setPlacement] = useState<SignaturePlacement>({
    presetPosition: 'bottom-right',
    xPercent: 80,
    yPercent: 88,
    scalePercent: 24,
    marginPercent: 5,
    rotation: -1,
    opacity: 0.95,
    targetPages: 'all',
    includeDate: true,
    dateText: `Signed: ${todayFormatted}`,
    exactSyncAllPages: true,
  });

  // Synchronize with global active document store
  useEffect(() => {
    const active = getActiveDocument();
    if (active.info && !documentInfo) {
      setDocumentInfo(active.info);
      if (active.pages && active.pages.length > 0) {
        setPages(active.pages);
      }
    }

    const unsubscribe = subscribeToActiveDocument((state) => {
      if (state.info && state.info.pdfBytes) {
        setDocumentInfo((prev) => {
          if (!prev || prev.name !== state.info?.name || prev.fileSize !== state.info?.fileSize) {
            return state.info;
          }
          return prev;
        });
        if (state.pages && state.pages.length > 0) {
          setPages((prevPages) => {
            if (prevPages.length !== state.pages.length) {
              return state.pages;
            }
            return prevPages;
          });
        }
      } else if (!state.info) {
        setDocumentInfo(null);
        setPages([]);
      }
    });

    const handleExpired = (e: any) => {
      const docName = e?.detail?.docName || 'Active document';
      setUploadError(
        `${docName} was automatically cleared after 1 hour from browser storage for privacy protection (Zero Permanent Retention).`
      );
    };

    window.addEventListener('trident:active-document-expired', handleExpired);

    return () => {
      unsubscribe();
      window.removeEventListener('trident:active-document-expired', handleExpired);
    };
  }, [documentInfo]);

  // Handler for global document uploaded inside any individual tool
  const handleGlobalDocumentUploaded = useCallback(async (bytes: Uint8Array, name: string) => {
    setUploadError(null);
    const cleanBytes = safeCloneBytes(bytes);
    try {
      const cleanArrayBuffer = safeCloneBytes(cleanBytes).buffer as ArrayBuffer;
      const { renderPdfToPages } = await import('./utils/pdfHelper');
      const { pages: renderedPages, pdfBytes } = await renderPdfToPages(cleanArrayBuffer);
      const newDocInfo: DocumentInfo = {
        name,
        type: 'pdf',
        pdfBytes: safeCloneBytes(pdfBytes),
        totalPages: renderedPages.length,
        fileSize: cleanBytes.length,
      };
      setDocumentInfo(newDocInfo);
      setPages(renderedPages);
      setActiveDocument(newDocInfo, renderedPages);
    } catch (err: any) {
      console.warn('Document loading notice:', err?.message || err);
      const fallbackDocInfo: DocumentInfo = {
        name,
        type: 'pdf',
        pdfBytes: cleanBytes,
        totalPages: 1,
        fileSize: cleanBytes.length,
      };
      setDocumentInfo(fallbackDocInfo);
      setActiveDocument(fallbackDocInfo, []);
      if (err?.isPasswordProtected || err?.message?.includes('PASSWORD_REQUIRED') || err?.message?.toLowerCase().includes('password')) {
        setIsReplacementMode(true);
        setUploadError('This PDF document is encrypted or password-protected. Please unlock it using the document loader below.');
      } else if (!name.toLowerCase().endsWith('.pdf') && err?.message) {
        setUploadError(err.message);
      }
    }
  }, []);

  // Handler for loading document from ArrayBuffer
  const handleLoadDocumentBuffer = useCallback(async (info: DocumentInfo, arrayBuffer: ArrayBuffer, password?: string) => {
    setIsLoading(true);
    setUploadError(null);
    try {
      const { renderPdfToPages } = await import('./utils/pdfHelper');
      const { pages: renderedPages, pdfBytes } = await renderPdfToPages(arrayBuffer, password);
      const newDoc: DocumentInfo = {
        ...info,
        pdfBytes,
        totalPages: renderedPages.length,
      };
      setDocumentInfo(newDoc);
      setPages(renderedPages);
      setActivePageIndex(0);
      setIsApplied(true);
      setIsReplacementMode(false);
      setActiveDocument(newDoc, renderedPages);
      scrollToWorkspaceTop();
      return true;
    } catch (err: any) {
      if (err?.isPasswordProtected || err?.message?.includes('PASSWORD_REQUIRED') || err?.message?.toLowerCase().includes('password')) {
        setIsReplacementMode(true);
        setUploadError('This PDF document is encrypted or password-protected. Please unlock it using the document loader below.');
      } else {
        const msg = err?.message || 'Could not read PDF document. The file may be damaged or not a valid PDF.';
        console.warn('PDF document load notice:', msg);
        setUploadError(msg);
      }
      return false;
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Handler for loading a new document from uploader component
  const handleDocumentLoaded = useCallback((docInfo: DocumentInfo, docPages: DocumentPage[]) => {
    setDocumentInfo(docInfo);
    setPages(docPages);
    setActivePageIndex(0);
    setIsApplied(true);
    setIsReplacementMode(false);
    setActiveDocument(docInfo, docPages);
    scrollToWorkspaceTop();
  }, []);

  // Handler for appending additional pages to existing document
  const handleAppendPages = (newPages: DocumentPage[]) => {
    setPages((prevPages) => {
      const startNum = prevPages.length + 1;
      const reindexedNew = newPages.map((p, idx) => ({
        ...p,
        pageNumber: startNum + idx,
        isStamped: true,
      }));
      const combined = [...prevPages, ...reindexedNew];
      if (documentInfo) {
        setDocumentInfo({
          ...documentInfo,
          totalPages: combined.length,
        });
      }
      return combined;
    });
    setShowAppendModal(false);
  };

  // Add a clean white blank page (instantly adds Page 2 if only 1 page)
  const handleAddBlankPage = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 595;
    canvas.height = 842;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 595, 842);
    }
    const blankUri = canvas.toDataURL('image/png');
    const newPageNumber = pages.length + 1;
    const newPage: DocumentPage = {
      id: `page-blank-${Date.now()}`,
      pageNumber: newPageNumber,
      originalWidth: 595,
      originalHeight: 842,
      imageUri: blankUri,
      isStamped: true,
      rotationAngle: 0,
    };
    const updated = [...pages, newPage];
    setPages(updated);
    if (documentInfo) {
      setDocumentInfo({
        ...documentInfo,
        totalPages: updated.length,
      });
    }
    setActivePageIndex(updated.length - 1);
  };

  // Duplicate an existing page as a new page
  const handleDuplicatePage = (pageIndex?: number) => {
    const targetIdx = pageIndex !== undefined ? pageIndex : activePageIndex;
    const sourcePage = pages[targetIdx] || pages[0];
    if (!sourcePage) return;

    const newPage: DocumentPage = {
      ...sourcePage,
      id: `page-dup-${Date.now()}`,
      pageNumber: targetIdx + 2,
    };

    const nextPages = [
      ...pages.slice(0, targetIdx + 1),
      newPage,
      ...pages.slice(targetIdx + 1),
    ].map((p, idx) => ({
      ...p,
      pageNumber: idx + 1,
    }));

    setPages(nextPages);
    if (documentInfo) {
      setDocumentInfo({
        ...documentInfo,
        totalPages: nextPages.length,
      });
    }
    setActivePageIndex(targetIdx + 1);
  };

  // Rotate a specific page 90 degrees
  const handleRotatePage = async (pageNumber: number, delta: number) => {
    const pageIndex = pages.findIndex((p) => p.pageNumber === pageNumber);
    if (pageIndex === -1) return;
    const targetPage = pages[pageIndex];

    try {
      const newAngle = ((targetPage.rotationAngle || 0) + delta) % 360;
      const newImageUri = await rotatePageImage(targetPage.imageUri, delta);

      setPages((prev) =>
        prev.map((p) =>
          p.pageNumber === pageNumber
            ? {
                ...p,
                imageUri: newImageUri,
                rotationAngle: newAngle,
                originalWidth: p.originalHeight,
                originalHeight: p.originalWidth,
              }
            : p
        )
      );
    } catch (err) {
      console.error('Failed to rotate page:', err);
    }
  };

  // Rotate all pages in file 90 degrees
  const handleRotateAllPages = async (delta: number) => {
    setIsLoading(true);
    try {
      const updatedPages = await Promise.all(
        pages.map(async (p) => {
          const newAngle = ((p.rotationAngle || 0) + delta) % 360;
          const newImageUri = await rotatePageImage(p.imageUri, delta);
          return {
            ...p,
            imageUri: newImageUri,
            rotationAngle: newAngle,
            originalWidth: p.originalHeight,
            originalHeight: p.originalWidth,
          };
        })
      );
      setPages(updatedPages);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  // Move page up or down (reorder)
  const handleReorderPage = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= pages.length) return;
    setPages((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(fromIndex, 1);
      copy.splice(toIndex, 0, moved);
      return copy.map((p, idx) => ({ ...p, pageNumber: idx + 1 }));
    });
    setActivePageIndex(toIndex);
  };

  // Delete a page from file
  const handleDeletePage = (pageIndex: number) => {
    if (pages.length <= 1) return;
    setPages((prev) => {
      const copy = [...prev];
      copy.splice(pageIndex, 1);
      const reindexed = copy.map((p, idx) => ({ ...p, pageNumber: idx + 1 }));
      if (documentInfo) {
        setDocumentInfo({ ...documentInfo, totalPages: reindexed.length });
      }
      return reindexed;
    });
    setActivePageIndex((prev) => Math.min(prev, pages.length - 2));
  };

  // Batch Selection helpers
  const handleSelectAllPages = (shouldStamp: boolean) => {
    setPages((prev) => prev.map((p) => ({ ...p, isStamped: shouldStamp })));
  };

  const handleSelectOddPages = () => {
    setPages((prev) =>
      prev.map((p) => ({ ...p, isStamped: p.pageNumber % 2 !== 0 }))
    );
  };

  const handleSelectEvenPages = () => {
    setPages((prev) =>
      prev.map((p) => ({ ...p, isStamped: p.pageNumber % 2 === 0 }))
    );
  };

  // Apply Exact Signature to All Pages
  const handleApplySingleTap = () => {
    if (!pages.length) return;

    setPages((prevPages) =>
      prevPages.map((p, idx) => {
        let shouldStamp = true;
        if (placement.targetPages === 'all-except-first') {
          shouldStamp = idx !== 0;
        } else if (placement.targetPages === 'last-only') {
          shouldStamp = idx === prevPages.length - 1;
        }
        return {
          ...p,
          isStamped: shouldStamp,
        };
      })
    );

    setIsApplied(true);
    setIsExportOpen(true);

    if (typeof window !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate([40, 20, 40]);
      } catch {}
    }

    triggerConfetti({
      particleCount: 50,
      spread: 60,
      origin: { y: 0.8 },
      colors: ['#2563eb', '#3b82f6', '#10b981', '#06b6d4'],
    });
  };

  // Toggle stamp for an individual page
  const handleTogglePageStamp = (pageNumber: number) => {
    setPages((prev) =>
      prev.map((p) =>
        p.pageNumber === pageNumber ? { ...p, isStamped: !p.isStamped } : p
      )
    );
  };

  const handleReset = () => {
    setDocumentInfo(null);
    setPages([]);
    setIsApplied(false);
    setIsReplacementMode(false);
    setActiveDocument(null, []);
    setCurrentTool('home');
    scrollToWorkspaceTop();
  };

  const handleSwitchDocument = () => {
    // Enable replacement mode while keeping current document preserved in state
    setIsReplacementMode(true);
  };

  const handleGlobalFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const file = files[0];
    setIsLoading(true);
    try {
      const arrayBuffer = await file.arrayBuffer();
      await handleGlobalDocumentUploaded(new Uint8Array(arrayBuffer), file.name);
    } catch (err) {
      console.error('Global file selection failure:', err);
    } finally {
      setIsLoading(false);
      if (globalFileInputRef.current) {
        globalFileInputRef.current.value = '';
      }
    }
  };

  const handleDirectSwitchDocument = () => {
    globalFileInputRef.current?.click();
  };

  const stampedCount = pages.filter((p) => p.isStamped).length;

  return (
    <div
      className="app-shell min-h-screen flex flex-col antialiased relative text-zinc-900 dark:text-zinc-100"
    >
      <input
        id="global-pdf-file-input"
        name="globalPdfFileInput"
        aria-label="Upload PDF Document"
        ref={globalFileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        onChange={handleGlobalFileChange}
        className="hidden"
      />
      {/* Global Fluid Drag-and-Drop Ingestion Backdrop Overlay */}
      {isDraggingOverWindow && (
        <div className="fixed inset-0 z-[100] bg-black/40 dark:bg-black/60 backdrop-blur-sm flex items-center justify-center p-6 animate-fadeIn pointer-events-none">
          <div className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.12] rounded-3xl p-8 max-w-sm w-full text-center space-y-4 shadow-md animate-scaleIn">
            <div className="w-14 h-14 rounded-2xl bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 text-[#0071E3] dark:text-[#0A84FF] flex items-center justify-center mx-auto">
              <Upload className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">Drop PDF File Here</h2>
              <p className="text-xs text-[#6E6E73] dark:text-[#98989D] leading-relaxed">
                Release your document anywhere on the screen to instantly open it inside TridentPDF.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Top Processing Progress Bar */}
      <TopProgressBar />

      {/* Dynamic SEO & AEO Head Manager */}
      <SeoHeadManager config={currentSeoConfig} />

      {/* Top Navigation */}
      <Navbar
        currentTool={currentTool}
        documentInfo={documentInfo}
        stampedCount={stampedCount}
        totalPages={pages.length}
        onSelectTool={setCurrentTool}
        onOpenExport={() => setIsExportOpen(true)}
        onReset={handleReset}
        onOpenUploader={handleDirectSwitchDocument}
        onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
        onOpenCompliance={handleOpenCompliance}
        onLoadDocument={handleLoadDocumentBuffer}
      />

      {/* Main Container (Utilizes full screen width on PC for home page) */}
      <main
        data-glass-skip=""
        data-workspace={currentTool === 'home' ? undefined : currentTool}
        className={`flex-1 w-full mx-auto py-4 sm:py-8 transition-all duration-200 ${
          currentTool === 'home'
            ? 'px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16 w-full'
            : 'max-w-7xl px-3 xs:px-4 sm:px-6 lg:px-8'
        }`}
      >
        {/* Global Breadcrumb Bar for active tools (Navbar provides the single sticky Back to Home button) */}
        {currentTool !== 'home' && (
          <div className="mb-4 sm:mb-6 flex items-center justify-between gap-3 pb-3 sm:pb-3.5 border-b border-black/[0.08] dark:border-white/[0.10] animate-in fade-in slide-in-from-left-2 duration-300">
            <div className="flex items-center gap-1.5 text-xs text-[#6E6E73] dark:text-[#98989D] font-medium truncate">
              <span className="font-medium">TridentPDF</span>
              <ChevronRight className="w-3.5 h-3.5 text-[#86868B] dark:text-[#6E6E73] shrink-0" />
              <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] capitalize truncate max-w-[220px] sm:max-w-none">
                {currentSeoConfig.title.split(' - ')[0] || currentTool.replace('-', ' ')}
              </span>
            </div>
          </div>
        )}

        {/* GLOBAL ACTIVE DOCUMENT BAR */}
        {currentTool !== 'home' && documentInfo && (
          <ActiveDocumentBar
            documentInfo={documentInfo}
            onOpenUploader={handleDirectSwitchDocument}
            onSwitchDocument={handleDirectSwitchDocument}
            onReset={handleReset}
          />
        )}

        {/* Global Upload Error Alert Banner */}
        {uploadError && (
          <div
            id="global-upload-error-banner"
            data-error-banner="true"
            className="mb-6 p-4 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-rose-800 dark:text-rose-200 text-xs sm:text-sm flex items-start justify-between gap-3 animate-in fade-in"
          >
            <div className="flex items-start gap-3">
              <span className="text-base">⚠️</span>
              <div>
                <h4 className="font-semibold text-rose-900 dark:text-[#F5F5F7]">Document Notice</h4>
                <p className="text-rose-700 dark:text-rose-300 mt-0.5">{uploadError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setUploadError(null)}
              className="p-1 text-rose-500 hover:text-rose-700 dark:text-rose-400 dark:hover:text-white cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* GLOBAL DOCUMENT REPLACEMENT MODE UI */}
        {isReplacementMode && (
          <div
            id="replacement-uploader-section"
            data-upload-area="true"
            className="max-w-2xl mx-auto mb-8 space-y-4 animate-in fade-in zoom-in-95 scroll-mt-20 sm:scroll-mt-24"
          >
            {documentInfo && (
              <div className="flex items-center justify-between p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10]">
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                  <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 text-[#0071E3] dark:text-[#0A84FF] flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4 sm:w-5 sm:h-5" />
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-[10px] sm:text-[11px] text-[#6E6E73] dark:text-[#98989D] font-medium truncate">
                      <span id="replacement-subtitle-label">Currently Selected PDF </span>
                      <span>(Preserved)</span>
                      <span id="replacement-subtitle-colon">:</span>
                    </p>
                    <div className="truncate">
                      <span className="hidden">Placeholder</span>
                      <span id="replacement-filename" className="text-xs sm:text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                        {documentInfo.name}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="shrink-0">
                  <GlassButton
                    type="button"
                    material="tinted"
                    size="sm"
                    pull={false}
                    onClick={() => setIsReplacementMode(false)}
                    className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] bg-black/[0.05] dark:bg-white/[0.09]"
                    title="Cancel document switch and keep current file"
                  >
                    <X id="replacement-cancel-btn-icon" className="w-3.5 h-3.5 text-[#6E6E73] dark:text-[#98989D]" />
                    <span id="replacement-cancel-btn-text">Cancel <span className="hidden sm:inline">(Keep Current PDF)</span></span>
                  </GlassButton>
                </div>
              </div>
            )}

            <div className="p-5 sm:p-8 rounded-3xl bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] space-y-4">
              <div className="text-center space-y-1.5">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 text-[#0071E3] dark:text-[#409CFF]">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{documentInfo ? 'Switch Document' : 'Open Document'}</span>
                </div>
                <h2 id="replacement-card-title" className="text-xl sm:text-2xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7] tracking-tight">
                  {documentInfo ? 'Load document into TridentPDF' : 'Select PDF Document'}
                </h2>
                <p id="replacement-card-subtitle" className="text-xs sm:text-sm text-[#6E6E73] dark:text-[#98989D] max-w-md mx-auto break-words">
                  {documentInfo ? (
                    <>Select or drop a new PDF file to replace <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] break-all">{documentInfo.name}</span>. The current document remains active until a new file is loaded.</>
                  ) : (
                    <>Select or drop a PDF document to begin working.</>
                  )}
                </p>
              </div>

              <Suspense fallback={<LoadingFallback />}>
                <DocumentUploader
                  onDocumentLoaded={(newDoc, newPages) => {
                    handleDocumentLoaded(newDoc, newPages);
                    setIsReplacementMode(false);
                  }}
                  isLoading={isLoading}
                  setIsLoading={setIsLoading}
                  mode="replace"
                />
              </Suspense>
            </div>
          </div>
        )}

        {/* VIEW 0: THEME TOGGLE DEMO */}
          {currentPath === '/demo' && (
            <Suspense fallback={<LoadingFallback />}>
              <ThemeToggleDemo />
            </Suspense>
          )}

        {/* VIEW 1: HOME SCREEN */}
        <InternalErrorBoundary toolName={currentTool} onReset={() => setCurrentTool('home')}>
          <Suspense fallback={<LoadingFallback />}>
          {currentTool === 'home' && currentPath !== '/demo' && (
            <HomeScreen
              onSelectTool={setCurrentTool}
              onLoadDocument={handleLoadDocumentBuffer}
              onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
              onOpenComplianceCenter={handleOpenCompliance}
              isLoading={isLoading}
              documentInfo={documentInfo}
              onReset={handleReset}
              onSwitchDocument={handleSwitchDocument}
            />
          )}

        {/* VIEW 2: PDF SPLITTER TOOL */}
        {currentTool === 'split' && (
          <>
            {isLoading ? (
              <div className="py-6 sm:py-8 space-y-6 animate-fadeIn">
                <PdfLoadingSkeleton
                  fileName={documentInfo?.name || 'Processing PDF for Splitting...'}
                  fileSize={documentInfo?.fileSize ? (documentInfo.fileSize > 1024 * 1024 ? `${(documentInfo.fileSize / (1024 * 1024)).toFixed(1)} MB` : `${Math.round(documentInfo.fileSize / 1024)} KB`) : undefined}
                  stepMessage="Preparing your pages…"
                  pageCountEstimate={4}
                />
              </div>
            ) : documentInfo && pages.length > 0 ? (
              <PdfSplitterTool
                documentInfo={documentInfo}
                pages={pages}
              />
            ) : (
              <div className="max-w-2xl mx-auto space-y-6 animate-in fade-in" data-upload-area="true">
                <div className="text-center space-y-2">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 text-[#0071E3] dark:text-[#409CFF]">
                    <Scissors className="w-3.5 h-3.5" />
                    <span>Split PDF</span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7] tracking-tight">
                    Select a PDF to Split into Parts
                  </h2>
                  <p className="text-xs sm:text-sm text-[#6E6E73] dark:text-[#98989D] max-w-md mx-auto">
                    Split any document into 2, 3, or any custom number of parts, ranges, or single-page files.
                  </p>
                </div>

                <DocumentUploader
                  onDocumentLoaded={handleDocumentLoaded}
                  isLoading={isLoading}
                  setIsLoading={setIsLoading}
                />
              </div>
            )}
          </>
        )}

        {/* VIEW 3: BATCH SIGNER TOOL */}
        {currentTool === 'sign' && (
          <>
            {isLoading ? (
              <div className="py-6 sm:py-8 space-y-6 animate-fadeIn">
                <PdfLoadingSkeleton
                  fileName={documentInfo?.name || 'Processing PDF Document...'}
                  fileSize={documentInfo?.fileSize ? (documentInfo.fileSize > 1024 * 1024 ? `${(documentInfo.fileSize / (1024 * 1024)).toFixed(1)} MB` : `${Math.round(documentInfo.fileSize / 1024)} KB`) : undefined}
                  stepMessage="Rasterizing high-definition page canvases for signature stamping..."
                  pageCountEstimate={3}
                />
              </div>
            ) : !documentInfo || pages.length === 0 ? (
              <div className="max-w-2xl mx-auto space-y-6 animate-in fade-in" data-upload-area="true">
                <div className="text-center space-y-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 text-[#0071E3] dark:text-[#409CFF]">
                    <Zap className="w-3.5 h-3.5" />
                    Batch Document Signer
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7] tracking-tight">
                    Stamp Your Signature on Every Page in Seconds
                  </h2>
                  <p className="text-xs sm:text-sm text-[#6E6E73] dark:text-[#98989D] max-w-md mx-auto">
                    Select or drag your signature on Page 1 outer margin, and stamp it in the exact same spot across all pages with a single tap.
                  </p>
                </div>

                <DocumentUploader
                  onDocumentLoaded={handleDocumentLoaded}
                  isLoading={isLoading}
                  setIsLoading={setIsLoading}
                />
              </div>
            ) : (
              <div className="space-y-6 animate-in fade-in">
                {/* Document Banner */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.08] dark:border-white/[0.10]">
                  <div className="flex items-center gap-3 min-w-0 max-w-full">
                    <div className="w-10 h-10 rounded-xl bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 text-[#0071E3] dark:text-[#0A84FF] flex items-center justify-center shrink-0">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h2 className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate max-w-[170px] xs:max-w-xs sm:max-w-md md:max-w-lg" title={documentInfo.name}>
                        {documentInfo.name}
                      </h2>
                      <div className="flex items-center gap-2 text-xs text-[#6E6E73] dark:text-[#98989D] mt-0.5 tabular-nums">
                        <span>{pages.length} Pages</span>
                        <span>·</span>
                        <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                          {stampedCount} stamped in exact coordinates
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-auto flex-wrap">
                    <GlassButton
                      type="button"
                      material="tinted"
                      size="sm"
                      pull={false}
                      onClick={handleSwitchDocument}
                      icon={<Trash2 className="w-3.5 h-3.5" />}
                      className="text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-500/10 hover:bg-rose-500/15"
                      title="Remove selected PDF file and select another"
                    >
                      Remove File
                    </GlassButton>
                    <GlassButton
                      type="button"
                      material="tinted"
                      size="sm"
                      pull={false}
                      onClick={() => setCurrentTool('split')}
                      icon={<Scissors className="w-3.5 h-3.5" />}
                      className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] bg-black/[0.05] dark:bg-white/[0.09]"
                    >
                      Split This PDF
                    </GlassButton>
                    <GlassButton
                      type="button"
                      material="tinted"
                      size="sm"
                      pull={false}
                      onClick={() => setShowAppendModal(true)}
                      icon={<PlusCircle className="w-3.5 h-3.5" />}
                      className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] bg-black/[0.05] dark:bg-white/[0.09]"
                    >
                      Add Pages
                    </GlassButton>
                    <GlassButton
                      type="button"
                      material="tinted"
                      size="sm"
                      pull={false}
                      onClick={() => setIsExportOpen(true)}
                      icon={<Download className="w-3.5 h-3.5" />}
                      className="text-xs font-semibold text-white bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#2E96FF]"
                    >
                      Download Signed
                    </GlassButton>
                  </div>
                </div>

                {/* Workspace Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {!isViewerExpanded && (
                    <div className="lg:col-span-5 space-y-5 animate-in fade-in duration-200">
                      <SignatureCreator
                        signature={signature}
                        onSignatureChange={setSignature}
                      />

                      <PlacementControls
                        placement={placement}
                        onPlacementChange={setPlacement}
                        totalPages={pages.length}
                        onApplySingleTap={handleApplySingleTap}
                        isApplied={isApplied}
                        stampedCount={stampedCount}
                        activePageIndex={activePageIndex}
                      />
                    </div>
                  )}

                  <div className={`${isViewerExpanded ? 'lg:col-span-12' : 'lg:col-span-7'} space-y-4 transition-all duration-200`}>
                    <DocumentViewer
                      pages={pages}
                      signature={signature}
                      placement={placement}
                      documentInfo={documentInfo}
                      fileSize={documentInfo?.fileSize}
                      onPlacementChange={setPlacement}
                      onTogglePageStamp={handleTogglePageStamp}
                      onRotatePage={handleRotatePage}
                      onRotateAllPages={handleRotateAllPages}
                      onReorderPage={handleReorderPage}
                      onDeletePage={handleDeletePage}
                      onAddMorePagesClick={() => setShowAppendModal(true)}
                      onSelectAllPages={handleSelectAllPages}
                      onSelectOddPages={handleSelectOddPages}
                      onSelectEvenPages={handleSelectEvenPages}
                      activePageIndex={activePageIndex}
                      setActivePageIndex={setActivePageIndex}
                      isApplied={isApplied}
                      onAddBlankPage={handleAddBlankPage}
                      onDuplicatePage={handleDuplicatePage}
                      onSwapPages={(a, b) => handleReorderPage(a, b)}
                      isExpanded={isViewerExpanded}
                      onToggleExpand={() => setIsViewerExpanded((prev) => !prev)}
                    />
                  </div>
                </div>

                {/* Mobile Sticky Thumb-Zone Action Bar for Batch Signer */}
                <div className="fixed bottom-0 left-0 right-0 z-40 lg:hidden bg-white/85 dark:bg-[#1C1C1E]/90 backdrop-blur-xl border-t border-black/[0.08] dark:border-white/[0.10] shadow-[0_-4px_16px_rgba(0,0,0,0.06)] dark:shadow-[0_-4px_16px_rgba(0,0,0,0.35)] px-4 pt-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] transition-transform duration-200">
                  <div className="flex items-center justify-between gap-3 max-w-lg mx-auto">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                        {documentInfo.name}
                      </p>
                      <p className="text-[10px] font-medium text-[#6E6E73] dark:text-[#98989D] tabular-nums">
                        {stampedCount > 0 ? (
                          <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                            ✓ {stampedCount}/{pages.length} stamped
                          </span>
                        ) : (
                          <span>{pages.length} pages ready</span>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {!isApplied ? (
                        <GlassButton
                          type="button"
                          material="tinted"
                          size="sm"
                          pull={false}
                          onClick={handleApplySingleTap}
                          icon={<Zap className="w-3.5 h-3.5" />}
                          className="text-xs font-semibold text-white bg-[#0071E3] dark:bg-[#0A84FF]"
                        >
                          Apply All
                        </GlassButton>
                      ) : (
                        <GlassButton
                          type="button"
                          material="tinted"
                          size="sm"
                          pull={false}
                          onClick={() => setIsExportOpen(true)}
                          icon={<Download className="w-3.5 h-3.5" />}
                          className="text-xs font-semibold text-white bg-emerald-600"
                        >
                          Download
                        </GlassButton>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* VIEW 4: PDF MERGER TOOL */}
        {currentTool === 'merge' && (
          <PdfMergerTool
            initialPdfBytes={documentInfo?.pdfBytes}
            initialDocName={documentInfo?.name}
            onSwitchTool={setCurrentTool}
          />
        )}

        {/* VIEW 5: PAGE ORGANIZER TOOL */}
        {currentTool === 'organize' && (
          <>
            {documentInfo && pages.length > 0 ? (
              <PdfOrganizerTool
                documentInfo={documentInfo}
                pages={pages}
                onSwitchTool={setCurrentTool}
                onOpenUploader={handleSwitchDocument}
              />
            ) : (
              <div className="max-w-2xl mx-auto space-y-6 animate-in fade-in" data-upload-area="true">
                <div className="text-center space-y-2">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 text-[#0071E3] dark:text-[#409CFF]">
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>Page Organizer & Rotator</span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7] tracking-tight">
                    Select a PDF to Organize Pages
                  </h2>
                  <p className="text-xs sm:text-sm text-[#6E6E73] dark:text-[#98989D] max-w-md mx-auto">
                    Rotate individual or all pages, delete unwanted pages, and reorder document sequence.
                  </p>
                </div>

                <DocumentUploader
                  onDocumentLoaded={handleDocumentLoaded}
                  isLoading={isLoading}
                  setIsLoading={setIsLoading}
                />
              </div>
            )}
          </>
        )}

        {/* VIEW 5C: COMPRESS JPG TOOL */}
        {currentTool === 'compress-jpg' && (
          <JpgCompressorTool
            onSwitchTool={setCurrentTool}
            onOpenUploader={handleSwitchDocument}
          />
        )}

        {/* VIEW 6: PDF COMPRESSOR TOOL */}
        {currentTool === 'compress' && (
          <PdfCompressorTool
            initialPdfBytes={documentInfo?.pdfBytes}
            initialDocName={documentInfo?.name}
            onSwitchTool={setCurrentTool}
            onOpenUploader={handleSwitchDocument}
            onLoadGlobalDocument={handleGlobalDocumentUploaded}
          />
        )}

        {/* VIEW 7: PDF CONVERTER TOOL */}
        {currentTool === 'convert' && (
          <PdfConverterTool
            initialPdfBytes={documentInfo?.pdfBytes}
            initialDocName={documentInfo?.name}
            initialTargetFormat={currentSeoConfig.targetFormat as any}
            onSwitchTool={setCurrentTool}
            onOpenUploader={handleSwitchDocument}
            onLoadGlobalDocument={handleGlobalDocumentUploaded}
          />
        )}

        {/* VIEW 8: PDF EDITOR TOOL */}
        {currentTool === 'edit' && (
          <PdfEditorTool
            initialPdfBytes={documentInfo?.pdfBytes}
            initialDocName={documentInfo?.name}
            onSwitchTool={setCurrentTool}
            onOpenUploader={handleSwitchDocument}
            onLoadGlobalDocument={handleGlobalDocumentUploaded}
          />
        )}

        {/* VIEW 9: PDF OCR TOOL */}
        {currentTool === 'ocr' && (
          <PdfOcrTool
            initialPdfBytes={documentInfo?.pdfBytes}
            initialDocName={documentInfo?.name}
            onSwitchTool={setCurrentTool}
            onOpenUploader={handleSwitchDocument}
            onLoadGlobalDocument={handleGlobalDocumentUploaded}
          />
        )}

        {/* VIEW 9B: TRIDENTPDF AI TOOLS */}
        {(currentTool === 'ai-summarize' ||
          currentTool === 'ai-chat' ||
          currentTool === 'ai-redact' ||
          currentTool === 'ai-translate' ||
          currentTool === 'ai-extract') && (
          <AiStudioTool
            currentTool={currentTool}
            initialPdfBytes={documentInfo?.pdfBytes}
            initialDocName={documentInfo?.name}
            onSwitchTool={setCurrentTool}
            onOpenUploader={handleSwitchDocument}
            onLoadGlobalDocument={handleGlobalDocumentUploaded}
          />
        )}

        {/* VIEW 10: PDF SECURITY TOOL */}
        {currentTool === 'security' && (
          <PdfSecurityTool
            initialPdfBytes={documentInfo?.pdfBytes}
            initialDocName={documentInfo?.name}
            onSwitchTool={setCurrentTool}
            onOpenUploader={handleSwitchDocument}
            onLoadGlobalDocument={handleGlobalDocumentUploaded}
          />
        )}

        {/* VIEW 11: PDF WATERMARK TOOL */}
        {currentTool === 'watermark' && (
          <PdfWatermarkTool
            initialPdfBytes={documentInfo?.pdfBytes}
            initialDocName={documentInfo?.name}
            onSwitchTool={setCurrentTool}
            onOpenUploader={handleSwitchDocument}
            onLoadGlobalDocument={handleGlobalDocumentUploaded}
          />
        )}

        {/* VIEW 12: PDF CROP & RESIZE TOOL */}
        {currentTool === 'crop' && (
          <PdfCropResizeTool
            initialPdfBytes={documentInfo?.pdfBytes}
            initialDocName={documentInfo?.name}
            onSwitchTool={setCurrentTool}
            onOpenUploader={handleSwitchDocument}
            onLoadGlobalDocument={handleGlobalDocumentUploaded}
          />
        )}

        {/* VIEW 13: PDF COMPARE TOOL */}
        {currentTool === 'compare' && (
          <PdfCompareTool
            initialPdfBytes={documentInfo?.pdfBytes}
            initialDocName={documentInfo?.name}
            onSwitchTool={setCurrentTool}
            onOpenUploader={handleSwitchDocument}
            onLoadGlobalDocument={handleGlobalDocumentUploaded}
          />
        )}

        {/* VIEW 14: PDF FORMS TOOL */}
        {currentTool === 'forms' && (
          <PdfFormsTool
            initialPdfBytes={documentInfo?.pdfBytes}
            initialDocName={documentInfo?.name}
            onSwitchTool={setCurrentTool}
            onOpenUploader={handleSwitchDocument}
            onLoadGlobalDocument={handleGlobalDocumentUploaded}
          />
        )}

        {/* VIEW 15: PDF REDACT TOOL */}
        {currentTool === 'redact' && (
          <PdfRedactTool
            initialPdfBytes={documentInfo?.pdfBytes}
            initialDocName={documentInfo?.name}
            onSwitchTool={setCurrentTool}
            onOpenUploader={handleSwitchDocument}
            onLoadGlobalDocument={handleGlobalDocumentUploaded}
          />
        )}

        {/* VIEW 16: PDF METADATA TOOL */}
        {currentTool === 'metadata' && (
          <PdfMetadataTool
            initialPdfBytes={documentInfo?.pdfBytes}
            initialDocName={documentInfo?.name}
            onSwitchTool={setCurrentTool}
            onOpenUploader={handleSwitchDocument}
            onLoadGlobalDocument={handleGlobalDocumentUploaded}
          />
        )}

        {/* VIEW 17: PDF EXTRACTOR TOOL */}
        {currentTool === 'extract' && (
          <PdfExtractTool
            initialPdfBytes={documentInfo?.pdfBytes}
            initialDocName={documentInfo?.name}
            onSwitchTool={setCurrentTool}
            onOpenUploader={handleSwitchDocument}
            onLoadGlobalDocument={handleGlobalDocumentUploaded}
          />
        )}

        {/* VIEW 18: PDF SIGN & FILL TOOL */}
        {currentTool === 'sign-fill' && (
          <PdfSignFillTool
            initialPdfBytes={documentInfo?.pdfBytes}
            initialDocName={documentInfo?.name}
            onSwitchTool={setCurrentTool}
            onOpenUploader={handleSwitchDocument}
            onLoadGlobalDocument={handleGlobalDocumentUploaded}
          />
        )}

        {/* VIEW 19: PDF SCANNER TOOL */}
        {currentTool === 'scanner' && (
          <PdfScannerTool
            onSwitchTool={setCurrentTool}
          />
        )}

        {/* VIEW 20: WEBPAGE TO PDF TOOL */}
        {currentTool === 'webpage-pdf' && (
          <PdfWebpageTool
            onSwitchTool={setCurrentTool}
            onLoadDocument={handleLoadDocumentBuffer}
          />
        )}
          </Suspense>
        </InternalErrorBoundary>

      {/* Factual SEO & GEO/AEO Tool Specifications Section */}
        <ToolSeoSection
          config={currentSeoConfig}
          onSwitchTool={setCurrentTool}
        />
      </main>

      {/* Global Modern Footer with DPDP Compliance Links */}
      <Footer onOpenCompliance={handleOpenCompliance} isFullWidth={currentTool === 'home'} />

      {/* Append Pages Modal */}
      <GlassDialog open={showAppendModal} onOpenChange={(open) => { if (!open) setShowAppendModal(false); }}>
        <GlassDialogContent
          aria-labelledby="modal-add-pages-title"
          className="w-[min(36rem,calc(100%-2rem))] max-h-[90vh] text-[#1D1D1F] dark:text-[#F5F5F7]"
        >
          <div className="flex items-center justify-between pb-2 border-b border-black/[0.08] dark:border-white/[0.10] shrink-0">
            <GlassDialogTitle id="modal-add-pages-title" className="text-base font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
              Add More Pages to Document
            </GlassDialogTitle>
            <GlassButton
              type="button"
              material="tinted"
              size="sm"
              pull={false}
              onClick={() => setShowAppendModal(false)}
              className="bg-black/[0.05] dark:bg-white/[0.09] text-[#6E6E73] dark:text-[#98989D] px-2"
              title="Close"
              aria-label="Close"
            >
              ✕
            </GlassButton>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
            <Suspense fallback={<LoadingFallback />}>
              <DocumentUploader
                onDocumentLoaded={handleDocumentLoaded}
                onAppendPages={handleAppendPages}
                isLoading={isLoading}
                setIsLoading={setIsLoading}
                mode="append"
              />
            </Suspense>
          </div>
        </GlassDialogContent>
      </GlassDialog>

      {/* Export / Download Modal and other global modals */}
      <Suspense fallback={null}>
        {documentInfo && (
          <ExportModal
            isOpen={isExportOpen}
            onClose={() => setIsExportOpen(false)}
            documentInfo={documentInfo}
            pages={pages}
            signature={signature}
            placement={placement}
            activePageIndex={activePageIndex}
          />
        )}

        {/* Global Quick-Access Command Palette (Cmd+K / Ctrl+K / "/") */}
        <CommandPalette
          isOpen={isCommandPaletteOpen}
          onClose={() => setIsCommandPaletteOpen(false)}
          onSelectTool={(tool) => setCurrentTool(tool)}
          onOpenCompliance={handleOpenCompliance}
        />

        {/* DPDP Act Compliance & Data Principal Governance Modal */}
        <DpdpComplianceModal
          isOpen={isComplianceModalOpen}
          onClose={() => setIsComplianceModalOpen(false)}
          defaultTab={complianceDefaultTab}
        />
      </Suspense>

      {/* Global Light Haptic & Ripple Feedback System */}
      <RippleEffect />

      {/* Post-Download / Tool Success Micro Feedback Reminder Capsule */}
      <FeedbackCapsule />

      {/* First-time DPDP Act 2023 Consent Toast Banner */}
      <CookieConsentBar onOpenComplianceCenter={handleOpenCompliance} />
    </div>
  );
}
