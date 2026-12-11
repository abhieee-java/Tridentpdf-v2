import React, { useState, useRef, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  GlassButton,
  GlassButtonGroup,
  GlassButtonGroupItem,
} from '@/components/liquid-glass';
import { GlassInput } from '@/components/liquid-glass/glass-input';
import {
  FilePlus,
  ArrowUp,
  ArrowDown,
  Trash2,
  Download,
  Upload,
  RefreshCw,
  CheckCircle2,
  FileText,
  Layers,
  Sparkles,
  Info,
  Search,
  ArrowUpDown,
  SlidersHorizontal,
  Eye,
  X,
  ExternalLink,
  AlertTriangle,
  FolderPlus,
  ChevronsUp,
  ChevronsDown,
  Zap,
  HardDrive,
  Lock
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { MergeFileItem } from '../types';
import {
  inspectPdfQuickly,
  mergeMultiplePdfs,
  triggerFileDownload,
  formatFileSize,
  MergeProgressUpdate,
  isPdfFileOrBlob
} from '../utils/pdfHelper';
import { getActiveDocument } from '../utils/activeDocumentStore';
import { revealElement, scrollToUploadArea } from '../utils/scrollHelper';

interface PdfMergerToolProps {
  initialPdfBytes?: Uint8Array;
  initialDocName?: string;
  onSwitchTool: (tool: 'home' | 'split' | 'sign' | 'merge' | 'organize') => void;
}

export const PdfMergerTool: React.FC<PdfMergerToolProps> = ({
  initialPdfBytes,
  initialDocName,
  onSwitchTool,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [fileList, setFileList] = useState<MergeFileItem[]>([]);
  
  // Ingestion progress state (when loading dozens or hundreds of files)
  const [isIngesting, setIsIngesting] = useState<boolean>(false);
  const [ingestProgress, setIngestProgress] = useState<{ current: number; total: number; percent: number; currentFileName: string }>({
    current: 0,
    total: 0,
    percent: 0,
    currentFileName: ''
  });

  // Merging progress state
  const [isMerging, setIsMerging] = useState<boolean>(false);
  const [mergeProgress, setMergeProgress] = useState<MergeProgressUpdate | null>(null);
  const [outputFileName, setOutputFileName] = useState<string>('merged_document.pdf');
  const [mergeResult, setMergeResult] = useState<{
    bytes: Uint8Array;
    blobUrl: string;
    totalPages: number;
    fileCount: number;
    fileSizeMb: string;
  } | null>(null);

  // Reveal result panel when merge completes
  useEffect(() => {
    if (mergeResult) {
      revealElement('#merger-result-panel', { offset: 80, onlyIfNotVisible: false, focus: true });
    }
  }, [mergeResult]);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [previewItem, setPreviewItem] = useState<MergeFileItem | null>(null);
  const [previewThumbUri, setPreviewThumbUri] = useState<string | null>(null);
  const [isLoadingPreviewThumb, setIsLoadingPreviewThumb] = useState<boolean>(false);
  const [warningMessage, setWarningMessage] = useState<string | null>(null);

  const previewDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = previewDialog.current;
    if (!dialog || !previewItem) return;
    const opener = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, [previewItem]);

  // Lock body scroll and listen for Escape key when previewItem or isMerging modal is active
  useEffect(() => {
    if (previewItem || isMerging) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape' && previewItem) {
          setPreviewItem(null);
        }
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => {
        document.body.style.overflow = prevOverflow;
        window.removeEventListener('keydown', handleKeyDown);
      };
    }
  }, [previewItem, isMerging]);

  // Initialize with initial document if passed explicitly
  useEffect(() => {
    let cancelled = false;
    const targetBytes = initialPdfBytes;
    const targetName = initialDocName;

    if (targetBytes && targetName && fileList.length === 0) {
      (async () => {
        try {
          const safeBuf = targetBytes.buffer.slice(
            targetBytes.byteOffset,
            targetBytes.byteOffset + targetBytes.byteLength
          ) as ArrayBuffer;
          const quick = await inspectPdfQuickly(safeBuf, true);
          if (cancelled) return;
          setFileList(existing => [
            {
              id: 'initial-' + Date.now(),
              name: targetName,
              fileSize: targetBytes.length,
              totalPages: quick.totalPages,
              pdfBytes: quick.pdfBytes,
              previewUris: quick.firstPageThumbnail ? [quick.firstPageThumbnail] : [],
              isDigitallySigned: quick.isDigitallySigned,
            },
            ...existing,
          ]);
        } catch (e) {
          console.error(e);
        }
      })();
    }
    return () => { cancelled = true; };
  }, [initialPdfBytes, initialDocName]);

  // On-demand thumbnail generator for preview modal
  useEffect(() => {
    if (!previewItem) {
      setPreviewThumbUri(null);
      return;
    }
    if (previewItem.previewUris && previewItem.previewUris[0]) {
      setPreviewThumbUri(previewItem.previewUris[0]);
      return;
    }
    let isMounted = true;
    (async () => {
      setIsLoadingPreviewThumb(true);
      try {
        const safeBuf = previewItem.pdfBytes.buffer.slice(
          previewItem.pdfBytes.byteOffset,
          previewItem.pdfBytes.byteOffset + previewItem.pdfBytes.byteLength
        ) as ArrayBuffer;
        const quick = await inspectPdfQuickly(safeBuf, true);
        if (isMounted && quick.firstPageThumbnail) {
          setPreviewThumbUri(quick.firstPageThumbnail);
          setFileList((prev) =>
            prev.map((f) =>
              f.id === previewItem.id
                ? { ...f, previewUris: [quick.firstPageThumbnail!] }
                : f
            )
          );
        }
      } catch (e) {
        console.warn('Could not generate on-demand preview thumbnail:', e);
      } finally {
        if (isMounted) setIsLoadingPreviewThumb(false);
      }
    })();
    return () => {
      isMounted = false;
    };
  }, [previewItem]);

  // High-performance batch file processing engine
  const processBatchFiles = async (files: FileList | File[]) => {
    const allFiles = Array.from(files);
    const rawFiles: File[] = [];
    for (const f of allFiles) {
      if (await isPdfFileOrBlob(f)) {
        rawFiles.push(f);
      }
    }

    if (rawFiles.length === 0) {
      setWarningMessage('No valid PDF files detected in the selection.');
      return;
    }

    setIsIngesting(true);
    setWarningMessage(null);
    const totalFiles = rawFiles.length;
    let completedCount = 0;
    const rejectedFiles = allFiles.filter(file => !rawFiles.includes(file)).map(file => file.name);

    // For large drops (e.g. dozens or hundreds of files), generate thumbnails for the first 8 items
    // and fast-inspect (<1ms) the rest so the entire batch loads in milliseconds!
    const THUMBNAIL_LIMIT = totalFiles <= 10 ? totalFiles : 8;

    // Process in parallel concurrency batches (8 files at a time for optimal CPU & memory throughput)
    const CONCURRENCY = 8;
    for (let i = 0; i < rawFiles.length; i += CONCURRENCY) {
      const slice = rawFiles.slice(i, i + CONCURRENCY);
      
      const batchPromises = slice.map(async (file, sliceIdx) => {
        const itemIndex = i + sliceIdx;
        try {
          const arrayBuffer = await file.arrayBuffer();
          // Ultra-fast inspection (<1ms per file when thumbnail is disabled)
          const shouldGenThumb = itemIndex < THUMBNAIL_LIMIT;
          const quick = await inspectPdfQuickly(arrayBuffer, shouldGenThumb);
          
          completedCount++;
          const percent = Math.round((completedCount / totalFiles) * 100);
          setIngestProgress({
            current: completedCount,
            total: totalFiles,
            percent,
            currentFileName: file.name
          });

          return {
            id: `merge-${Date.now()}-${itemIndex}-${Math.random().toString(36).substring(2, 7)}`,
            name: file.name,
            fileSize: file.size,
            totalPages: quick.totalPages,
            pdfBytes: quick.pdfBytes,
            previewUris: quick.firstPageThumbnail ? [quick.firstPageThumbnail] : [],
            isDigitallySigned: quick.isDigitallySigned,
          } as MergeFileItem;
        } catch (err) {
          console.warn(`Could not load "${file.name}":`, err);
          rejectedFiles.push(file.name);
          completedCount++;
          return null;
        }
      });

      const batchResults = await Promise.all(batchPromises);
      const validResults = batchResults.filter((item): item is MergeFileItem => item !== null);


      // Stream newly loaded items progressively into state so user sees instant feedback
      setFileList((prev) => [...prev, ...validResults]);
      
      // Small tick to keep browser UI responsive
      await new Promise((r) => setTimeout(r, 0));
    }

    if (rejectedFiles.length) setWarningMessage(`Could not add: ${rejectedFiles.join(', ')}`);
    setIsIngesting(false);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processBatchFiles(e.target.files);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Drag and Drop handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processBatchFiles(e.dataTransfer.files);
    }
  };

  // Item reordering & operations
  const moveItem = (index: number, direction: 'up' | 'down' | 'top' | 'bottom') => {
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === fileList.length - 1) return;
    if (direction === 'top' && index === 0) return;
    if (direction === 'bottom' && index === fileList.length - 1) return;

    const nextList = [...fileList];
    const [moved] = nextList.splice(index, 1);

    if (direction === 'top') {
      nextList.unshift(moved);
    } else if (direction === 'bottom') {
      nextList.push(moved);
    } else {
      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      nextList.splice(targetIndex, 0, moved);
    }
    setFileList(nextList);
  };

  const removeItem = (id: string) => {
    setFileList((prev) => prev.filter((item) => item.id !== id));
  };

  const clearAll = () => {
    setFileList([]);
    setMergeResult(null);
    scrollToUploadArea();
  };

  // Sorting helpers
  const sortByNameAsc = () => {
    setFileList((prev) =>
      [...prev].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }))
    );
  };

  const sortByNameDesc = () => {
    setFileList((prev) =>
      [...prev].sort((a, b) => b.name.localeCompare(a.name, undefined, { numeric: true, sensitivity: 'base' }))
    );
  };

  const sortByPageCount = () => {
    setFileList((prev) => [...prev].sort((a, b) => b.totalPages - a.totalPages));
  };

  const reverseList = () => {
    setFileList((prev) => [...prev].reverse());
  };

  // Filtered list based on search
  const filteredList = useMemo(() => {
    if (!searchQuery.trim()) return fileList;
    const q = searchQuery.toLowerCase();
    return fileList.filter((item) => item.name.toLowerCase().includes(q));
  }, [fileList, searchQuery]);

  const totalCombinedPages = useMemo(() => {
    return fileList.reduce((acc, curr) => acc + curr.totalPages, 0);
  }, [fileList]);

  const totalCombinedBytes = useMemo(() => {
    return fileList.reduce((acc, curr) => acc + curr.fileSize, 0);
  }, [fileList]);

  // Execute high-speed vector merge
  const handleMergeAndDownload = async () => {
    if (fileList.length < 2) {
      setWarningMessage('Please add at least 2 PDF files to merge.');
      return;
    }

    try {
      setIsMerging(true);
      setMergeResult(null);
      setWarningMessage(null);

      const mergedBytes = await mergeMultiplePdfs(fileList, (update) => {
        setMergeProgress(update);
      });

      const blobUrl = triggerFileDownload(mergedBytes, outputFileName, 'application/pdf');

      confetti({
        particleCount: 60,
        spread: 70,
        origin: { y: 0.8 },
      });

      setMergeResult({
        bytes: mergedBytes,
        blobUrl: blobUrl || '',
        totalPages: totalCombinedPages,
        fileCount: fileList.length,
        fileSizeMb: (mergedBytes.length / (1024 * 1024)).toFixed(2),
      });

      revealElement('#merger-result-panel', { offset: 80, onlyIfNotVisible: true, focus: true });
    } catch (err: any) {
      console.error(err);
      setWarningMessage('Merge failed: ' + (err?.message || 'Unknown error'));
    } finally {
      setIsMerging(false);
    }
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="space-y-6 animate-in fade-in duration-200"
    >
      {/* Header Banner */}
      <div className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl p-4 xs:p-5 sm:p-6 relative overflow-hidden transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3 xs:gap-3.5">
            <div className="directory-icon tool-heading-icon">
              <Layers className="w-5.5 h-5.5 xs:w-6 xs:h-6" />
            </div>
            <div>
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                <h2 className="text-base xs:text-lg sm:text-xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7] tracking-tight">
                  Merge PDFs
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-[#6E6E73] dark:text-[#98989D] mt-0.5 leading-relaxed">
                Combine two or more PDFs into one file.
              </p>
            </div>
          </div>

          {fileList.length > 0 && <div className="flex items-center gap-2 w-full sm:w-auto self-start sm:self-center">
            <GlassButton
              type="button"
              size="md"
              material="tinted"
              onClick={() => fileInputRef.current?.click()}
              className="w-full sm:w-auto bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-[#1D1D1F] dark:text-[#F5F5F7] text-xs font-semibold"
            >
              <FilePlus className="w-4 h-4" />
              <span>Add PDF Files</span>
            </GlassButton>
          </div>}
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        multiple
        onChange={handleFileInputChange}
        className="hidden"
      />

      {/* Real-time Ingestion Progress Bar (Active when dropping dozens/hundreds of files) */}
      {isIngesting && (
        <div className="bg-white dark:bg-[#1C1C1E] border border-emerald-500/25 rounded-2xl p-4 sm:p-5 space-y-3 animate-in fade-in transition-colors">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <RefreshCw className="w-4 h-4 text-emerald-600 dark:text-emerald-400 animate-spin" />
              <span className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] tabular-nums">
                Importing &amp; Inspecting Files... ({ingestProgress.current} / {ingestProgress.total})
              </span>
            </div>
            <span className="text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {ingestProgress.percent}%
            </span>
          </div>

          {/* Progress track */}
          <div className="w-full bg-black/[0.06] dark:bg-white/[0.08] rounded-full h-2 overflow-hidden">
            <div
              className="bg-emerald-600 dark:bg-emerald-500 h-full rounded-full transition-all duration-150 ease-out"
              style={{ width: `${ingestProgress.percent}%` }}
            />
          </div>

          <p className="text-[11px] text-[#6E6E73] dark:text-[#98989D] truncate font-mono">
            Loading: {ingestProgress.currentFileName || 'Processing batch...'}
          </p>
        </div>
      )}

      {/* Warning Message */}
      {warningMessage && (
        <div className="bg-amber-500/10 border border-amber-500/25 rounded-2xl p-4 text-amber-800 dark:text-amber-200 text-xs flex items-center justify-between gap-3 transition-colors">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>{warningMessage}</span>
          </div>
          <GlassButton
            type="button"
            size="sm"
            material="tinted"
            aria-label="Dismiss warning"
            onClick={() => setWarningMessage(null)}
            className="bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-200"
          >
            <X className="w-4 h-4" />
          </GlassButton>
        </div>
      )}

      {/* Merge Success Panel */}
      {mergeResult && (
        <div
          id="merger-result-panel"
          data-result-area="true"
          className="bg-white dark:bg-[#1C1C1E] border border-emerald-500/25 rounded-2xl p-5 space-y-4 animate-in fade-in transition-colors"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/12 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  PDFs Successfully Merged!
                </h3>
                <p className="text-xs text-[#6E6E73] dark:text-[#98989D] tabular-nums">
                  Combined {mergeResult.fileCount} files into a single {mergeResult.totalPages}-page document ({mergeResult.fileSizeMb} MB).
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <GlassButton
                type="button"
                size="md"
                material="tinted"
                onClick={() => triggerFileDownload(mergeResult.bytes, outputFileName, 'application/pdf')}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs"
              >
                <Download className="w-4 h-4" />
                Download Again
              </GlassButton>

              {mergeResult.blobUrl && (
                <GlassButton
                  asChild
                  size="md"
                  material="tinted"
                  className="bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-[#1D1D1F] dark:text-[#F5F5F7] font-semibold text-xs"
                >
                  <a
                    href={mergeResult.blobUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Open in new browser tab"
                  >
                    <ExternalLink className="w-4 h-4 text-[#6E6E73] dark:text-[#98989D]" />
                    <span>Preview Tab</span>
                  </a>
                </GlassButton>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Queue & Dropzone */}
      <div className="space-y-4">
        {fileList.length === 0 ? (
          <button type="button"
            data-upload-area="true"
            onClick={() => fileInputRef.current?.click()}
            className="file-drop"
            data-dragging={isDragging}
          >
            <FolderPlus aria-hidden="true" size={28} />
            <strong>{isDragging ? 'Release to add your PDFs' : 'Choose PDFs to merge'}</strong>
            <span>You can also drop files here and arrange them in order.</span>
          </button>
        ) : (
          <div className="space-y-3">
            {/* Toolbar: Stats & Bulk Actions */}
            <div className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition-colors">
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <span className="px-3 py-1 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-semibold font-mono tabular-nums">
                  {fileList.length} files
                </span>
                <span className="px-3 py-1 rounded-xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.10] text-[#1D1D1F] dark:text-[#F5F5F7] text-xs font-semibold font-mono tabular-nums">
                  {totalCombinedPages} total pages
                </span>
                <span className="px-3 py-1 rounded-xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.10] text-[#1D1D1F] dark:text-[#F5F5F7] text-xs font-mono text-[11px] flex items-center gap-1.5 tabular-nums">
                  <HardDrive className="w-3.5 h-3.5 text-[#6E6E73] dark:text-[#98989D]" />
                  {formatFileSize(totalCombinedBytes)}
                </span>
              </div>

              <details className="text-sm">
                <summary className="cursor-pointer py-2 font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">Sort &amp; manage files</summary>
              <div className="flex flex-wrap items-center gap-2">
                {/* Search in queue */}
                {fileList.length > 5 && (
                  <GlassInput
                    size="sm"
                    material="tinted"
                    aria-label="Find a file in the list"
                    placeholder="Find a file…"
                    value={searchQuery}
                    onValueChange={setSearchQuery}
                    start={<Search className="w-3.5 h-3.5 text-[#6E6E73] dark:text-[#98989D]" />}
                    className="w-44 sm:w-52 bg-black/[0.04] dark:bg-white/[0.07] text-[#1D1D1F] dark:text-[#F5F5F7]"
                    inputClassName="font-mono text-xs text-[#1D1D1F] dark:text-[#F5F5F7] placeholder-[#86868B] dark:placeholder-[#98989D]"
                  />
                )}

                {/* Sort Actions */}
                <GlassButtonGroup
                  size="sm"
                  material="tinted"
                  aria-label="Sort PDF files"
                  className="bg-black/[0.05] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-[#F5F5F7]"
                >
                  <GlassButtonGroupItem
                    type="button"
                    onClick={sortByNameAsc}
                    title="Sort by file name A to Z"
                    className="text-xs font-medium"
                  >
                    A → Z
                  </GlassButtonGroupItem>
                  <GlassButtonGroupItem
                    type="button"
                    onClick={sortByNameDesc}
                    title="Sort by file name Z to A"
                    className="text-xs font-medium"
                  >
                    Z → A
                  </GlassButtonGroupItem>
                  <GlassButtonGroupItem
                    type="button"
                    onClick={sortByPageCount}
                    title="Sort by page count (Largest first)"
                    className="text-xs font-medium"
                  >
                    Pages ↓
                  </GlassButtonGroupItem>
                  <GlassButtonGroupItem
                    type="button"
                    onClick={reverseList}
                    title="Reverse order"
                    className="text-xs font-medium"
                  >
                    Reverse
                  </GlassButtonGroupItem>
                </GlassButtonGroup>

                <GlassButton
                  type="button"
                  size="sm"
                  material="tinted"
                  onClick={clearAll}
                  className="bg-rose-500/12 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 text-xs font-semibold"
                  title="Remove all selected PDF files"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
                  <span>Remove All Files</span>
                </GlassButton>
              </div>
              </details>
            </div>

            {/* Warning if any document has a cryptographic digital signature */}
            {fileList.some((f) => f.isDigitallySigned) && (
              <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-3">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-900 dark:text-amber-200/90 leading-relaxed">
                  <strong className="text-amber-900 dark:text-amber-300 font-semibold block mb-0.5">
                    Cryptographic Digital Signature Notice
                  </strong>
                  One or more selected documents contain an official digital signature (DSC / e-Sign). Merging compiles the visual pages into a new combined PDF, but individual cryptographic signature hashes (/ByteRange) cannot be preserved across separate documents into a merged file. If the receiving authority requires cryptographic signature verification, upload the files individually or plan to apply a fresh digital signature after merging.
                </div>
              </div>
            )}

            {/* List of Files */}
            <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
              {filteredList.map((item, idx) => {
                const actualIndex = fileList.findIndex((f) => f.id === item.id);
                return (
                  <div
                    key={item.id}
                    className="bg-white hover:bg-[#F5F5F7] dark:bg-[#1C1C1E] dark:hover:bg-[#242426] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-7 h-7 rounded-lg bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.10] text-[#1D1D1F] dark:text-[#F5F5F7] text-xs font-mono font-semibold flex items-center justify-center shrink-0 tabular-nums">
                        {actualIndex + 1}
                      </span>

                      {/* Thumbnail or Icon */}
                      {item.previewUris && item.previewUris[0] ? (
                        <button
                          type="button"
                          aria-label={`Preview ${item.name}`}
                          onClick={() => setPreviewItem(item)}
                          className="w-10 h-12 rounded-lg bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.10] overflow-hidden shrink-0 cursor-pointer group relative"
                          title="Click to preview"
                        >
                          <img
                            src={item.previewUris[0]}
                            alt={item.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                            <Eye className="w-3.5 h-3.5 text-white" />
                          </div>
                        </button>
                      ) : (
                        <button
                          type="button"
                          aria-label={`Preview ${item.name}`}
                          onClick={() => setPreviewItem(item)}
                          className="w-10 h-10 rounded-xl bg-emerald-500/12 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 cursor-pointer hover:scale-105 transition-transform"
                          title="Click to inspect"
                        >
                          <FileText className="w-5 h-5" />
                        </button>
                      )}

                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => setPreviewItem(item)}
                          className="text-xs sm:text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate max-w-xs sm:max-w-md lg:max-w-lg cursor-pointer hover:text-[#0071E3] dark:hover:text-[#0A84FF] transition-colors"
                          title={item.name}
                        >
                          {item.name}
                        </button>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[11px] text-[#6E6E73] dark:text-[#98989D] font-mono tabular-nums">
                            {item.totalPages} {item.totalPages === 1 ? 'page' : 'pages'} • {formatFileSize(item.fileSize)}
                          </span>
                          {item.isDigitallySigned && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-semibold bg-amber-500/12 text-amber-700 dark:text-amber-300 border border-amber-500/25">
                              <Lock className="w-2.5 h-2.5" />
                              DSC Signed
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <details className="text-sm">
                      <summary className="cursor-pointer py-2 font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]" aria-label={`Actions for ${item.name}`}>File actions</summary>
                    <div className="grid grid-cols-2 gap-1 mt-1 text-xs">
                      <button
                        type="button"
                        onClick={() => moveItem(actualIndex, 'top')}
                        disabled={actualIndex === 0}
                        className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] disabled:opacity-25 text-[#1D1D1F] dark:text-[#F5F5F7] transition-colors cursor-pointer"
                        title="Move to top"
                      >
                        <ChevronsUp className="w-3.5 h-3.5" /> Move to top
                      </button>
                      <button
                        type="button"
                        onClick={() => moveItem(actualIndex, 'up')}
                        disabled={actualIndex === 0}
                        className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] disabled:opacity-25 text-[#1D1D1F] dark:text-[#F5F5F7] transition-colors cursor-pointer"
                        title="Move up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" /> Move up
                      </button>
                      <button
                        type="button"
                        onClick={() => moveItem(actualIndex, 'down')}
                        disabled={actualIndex === fileList.length - 1}
                        className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] disabled:opacity-25 text-[#1D1D1F] dark:text-[#F5F5F7] transition-colors cursor-pointer"
                        title="Move down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" /> Move down
                      </button>
                      <button
                        type="button"
                        onClick={() => moveItem(actualIndex, 'bottom')}
                        disabled={actualIndex === fileList.length - 1}
                        className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] disabled:opacity-25 text-[#1D1D1F] dark:text-[#F5F5F7] transition-colors cursor-pointer"
                        title="Move to bottom"
                      >
                        <ChevronsDown className="w-3.5 h-3.5" /> Move to bottom
                      </button>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-rose-500/12 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 transition-colors cursor-pointer ml-1"
                        title="Remove file"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove file
                      </button>
                    </div>
                    </details>
                  </div>
                );
              })}
            </div>

            {/* Merge Action Panel */}
            <div className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl p-5 space-y-4 transition-colors">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="merge-output-filename" className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] block">
                    Output File Name
                  </label>
                  <GlassInput
                    size="md"
                    material="tinted"
                    clearable={false}
                    id="merge-output-filename"
                    value={outputFileName}
                    onValueChange={setOutputFileName}
                    className="w-full sm:w-80 bg-black/[0.04] dark:bg-white/[0.07] text-[#1D1D1F] dark:text-[#F5F5F7]"
                    inputClassName="font-mono text-xs text-[#1D1D1F] dark:text-[#F5F5F7]"
                  />
                </div>

                <GlassButton
                  size="lg"
                  material="tinted"
                  pull={false}
                  type="button"
                  disabled={fileList.length < 2 || isMerging || isIngesting}
                  onClick={handleMergeAndDownload}
                  className="bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#1E8EFF] text-white font-semibold text-xs self-stretch sm:self-end tabular-nums"
                >
                  {isMerging ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Merging...</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4" />
                      <span>Merge &amp; Download ({totalCombinedPages} Pages)</span>
                    </>
                  )}
                </GlassButton>
              </div>

              {fileList.length < 2 && (
                <p className="text-xs text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5" />
                  Please add at least 2 PDF files to merge into a single unified document.
                </p>
              )}
            </div>
          </div>
        )}

      </div>

      {/* Live Merge Progress Modal (Appears when merging) */}
      {isMerging && mergeProgress && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Merging PDF Files"
          className="fixed inset-0 z-[9999] bg-black/60 dark:bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto animate-backdrop-in"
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
            className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.12] rounded-3xl p-6 sm:p-8 max-w-md w-full space-y-5 animate-in zoom-in-95 transition-colors"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-[#0071E3]/12 dark:bg-[#0A84FF]/15 text-[#0071E3] dark:text-[#0A84FF] flex items-center justify-center shrink-0 border border-[#0071E3]/20 dark:border-[#0A84FF]/25">
                <RefreshCw className="w-6 h-6 animate-spin" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#1D1D1F] dark:text-[#F5F5F7] tabular-nums">
                  Merging {fileList.length} PDF Files
                </h3>
                <p className="text-xs text-[#6E6E73] dark:text-[#98989D]">
                  Parallel stream vector processing in progress...
                </p>
              </div>
            </div>

            {/* Dynamic Progress Bar */}
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-mono tabular-nums">
                <span className="text-[#1D1D1F] dark:text-[#F5F5F7] font-semibold">
                  {mergeProgress.currentFileIndex} of {mergeProgress.totalFiles} files
                </span>
                <span className="text-[#0071E3] dark:text-[#0A84FF] font-semibold">
                  {mergeProgress.percent}%
                </span>
              </div>
              <div className="w-full bg-black/[0.06] dark:bg-white/[0.08] rounded-full h-2.5 overflow-hidden">
                <div
                  className="bg-[#0071E3] dark:bg-[#0A84FF] h-full rounded-full transition-all duration-150 ease-out"
                  style={{ width: `${mergeProgress.percent}%` }}
                />
              </div>
            </div>

            <div className="bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.10] rounded-xl p-3 text-xs text-[#1D1D1F] dark:text-[#F5F5F7] font-mono space-y-1">
              <p className="truncate text-[#0071E3] dark:text-[#0A84FF] font-semibold">
                {mergeProgress.message}
              </p>
              <div className="flex items-center justify-between text-[11px] text-[#6E6E73] dark:text-[#98989D] pt-1 border-t border-black/[0.08] dark:border-white/[0.08] tabular-nums">
                <span>{mergeProgress.copiedPages} pages assembled</span>
                <span>{formatFileSize(totalCombinedBytes)} total</span>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Single File Quick Preview Modal */}
      {previewItem && createPortal(
        <dialog
          ref={previewDialog}
          onCancel={() => setPreviewItem(null)}
          aria-modal="true"
          aria-label="PDF Page Preview"
          className="fixed inset-0 max-w-none max-h-none border-0 z-[9999] bg-black/60 dark:bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto animate-backdrop-in"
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
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewItem(null);
          }}
        >
          <div
            className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.12] rounded-3xl p-6 max-w-md w-full space-y-4 animate-in zoom-in-95 transition-colors"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate max-w-[280px]">
                {previewItem.name}
              </h3>
              <GlassButton
                type="button"
                size="sm"
                material="tinted"
                aria-label="Close preview"
                onClick={() => setPreviewItem(null)}
                className="bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-[#1D1D1F] dark:text-[#F5F5F7]"
              >
                <X className="w-4 h-4" />
              </GlassButton>
            </div>

            {isLoadingPreviewThumb ? (
              <div className="h-64 rounded-xl border border-black/[0.08] dark:border-white/[0.10] bg-[#F5F5F7] dark:bg-[#141416] flex flex-col items-center justify-center gap-2 text-[#6E6E73] dark:text-[#98989D] text-xs">
                <RefreshCw className="w-5 h-5 animate-spin text-[#0071E3] dark:text-[#0A84FF]" />
                <span>Generating page preview...</span>
              </div>
            ) : previewThumbUri ? (
              <div className="rounded-xl overflow-hidden border border-black/[0.08] dark:border-white/[0.10] bg-[#F5F5F7] dark:bg-[#141416] flex items-center justify-center max-h-72">
                <img
                  src={previewThumbUri}
                  alt="Page 1 Preview"
                  className="max-h-72 w-auto object-contain"
                />
              </div>
            ) : (
              <div className="p-12 text-center text-[#6E6E73] dark:text-[#98989D] text-xs border border-dashed border-black/[0.14] dark:border-white/[0.14] rounded-xl">
                No preview image available
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
              <div className="p-2.5 bg-[#F5F5F7] dark:bg-[#141416] rounded-xl border border-black/[0.08] dark:border-white/[0.10]">
                <span className="text-[#6E6E73] dark:text-[#98989D] block text-[10px]">TOTAL PAGES</span>
                <span className="text-[#1D1D1F] dark:text-[#F5F5F7] font-semibold">{previewItem.totalPages}</span>
              </div>
              <div className="p-2.5 bg-[#F5F5F7] dark:bg-[#141416] rounded-xl border border-black/[0.08] dark:border-white/[0.10]">
                <span className="text-[#6E6E73] dark:text-[#98989D] block text-[10px]">FILE SIZE</span>
                <span className="text-[#1D1D1F] dark:text-[#F5F5F7] font-semibold">{formatFileSize(previewItem.fileSize)}</span>
              </div>
            </div>

            <GlassButton
              type="button"
              size="md"
              material="tinted"
              onClick={() => setPreviewItem(null)}
              className="w-full bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#1E8EFF] text-white font-semibold text-xs"
            >
              Close
            </GlassButton>
          </div>
        </dialog>,
        document.body
      )}
    </div>
  );
};
