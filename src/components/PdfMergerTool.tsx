import React, { useState, useRef, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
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

  const totalCombinedSizeMb = useMemo(() => {
    return (totalCombinedBytes / (1024 * 1024)).toFixed(2);
  }, [totalCombinedBytes]);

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
      <div className="bg-white dark:bg-[#0e0e14] border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 xs:p-5 sm:p-6 shadow-xs dark:shadow-xl relative overflow-hidden transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3 xs:gap-3.5">
            <div className="w-11 h-11 xs:w-12 xs:h-12 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-600 text-white flex items-center justify-center shrink-0 shadow-lg shadow-emerald-500/20">
              <Layers className="w-5.5 h-5.5 xs:w-6 xs:h-6" />
            </div>
            <div>
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                <h2 className="text-base xs:text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                  High-Speed PDF Merger
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-700/60 text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1 shrink-0">
                  <Zap className="w-3 h-3 text-emerald-500 fill-emerald-500" />
                  Stream Accelerated
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
                Combine single files or drop hundreds of PDFs instantly with lossless vector page preservation.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto self-start sm:self-center">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full sm:w-auto justify-center px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 active:scale-95 text-white text-xs font-bold transition-all shadow-md shadow-emerald-600/20 flex items-center gap-2 cursor-pointer"
            >
              <FilePlus className="w-4 h-4" />
              <span>Add PDF Files</span>
            </button>
          </div>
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
        <div className="bg-white dark:bg-[#111118] border border-emerald-300 dark:border-emerald-800/80 rounded-2xl p-4 sm:p-5 shadow-sm dark:shadow-lg space-y-3 animate-in fade-in transition-colors">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <RefreshCw className="w-4 h-4 text-emerald-600 dark:text-emerald-400 animate-spin" />
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                Importing & Inspecting Files... ({ingestProgress.current} / {ingestProgress.total})
              </span>
            </div>
            <span className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400">
              {ingestProgress.percent}%
            </span>
          </div>

          {/* Progress track */}
          <div className="w-full bg-slate-100 dark:bg-zinc-900 rounded-full h-2.5 overflow-hidden border border-slate-200 dark:border-zinc-800">
            <div
              className="bg-gradient-to-r from-emerald-500 to-teal-500 h-full rounded-full transition-all duration-150 ease-out"
              style={{ width: `${ingestProgress.percent}%` }}
            />
          </div>

          <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate font-mono">
            Loading: {ingestProgress.currentFileName || 'Processing batch...'}
          </p>
        </div>
      )}

      {/* Warning Message */}
      {warningMessage && (
        <div className="bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800/80 rounded-2xl p-4 text-amber-800 dark:text-amber-200 text-xs flex items-center justify-between gap-3 transition-colors">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>{warningMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setWarningMessage(null)}
            className="p-1 text-amber-500 hover:text-amber-800 dark:text-amber-400 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Merge Success Panel */}
      {mergeResult && (
        <div
          id="merger-result-panel"
          data-result-area="true"
          className="bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/80 dark:to-teal-950/80 border border-emerald-300 dark:border-emerald-600/80 rounded-2xl p-5 shadow-sm dark:shadow-xl space-y-4 animate-in fade-in transition-colors"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold shrink-0 shadow-sm">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  PDFs Successfully Merged!
                </h3>
                <p className="text-xs text-slate-600 dark:text-emerald-200/80">
                  Combined {mergeResult.fileCount} files into a single {mergeResult.totalPages}-page document ({mergeResult.fileSizeMb} MB).
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => triggerFileDownload(mergeResult.bytes, outputFileName, 'application/pdf')}
                className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 active:scale-95 text-white font-bold text-xs flex items-center gap-2 transition-all shadow-md cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Download Again
              </button>

              {mergeResult.blobUrl && (
                <a
                  href={mergeResult.blobUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-800 dark:text-white border border-slate-200 dark:border-zinc-700 font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer"
                  title="Open in new browser tab"
                >
                  <ExternalLink className="w-4 h-4 text-slate-600 dark:text-zinc-300" />
                  <span>Preview Tab</span>
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Queue & Dropzone */}
      <div className="space-y-4">
        {fileList.length === 0 ? (
          <div
            data-upload-area="true"
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-12 sm:p-16 text-center transition-all cursor-pointer group relative overflow-hidden ${
              isDragging
                ? 'border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/30 scale-[1.01]'
                : 'border-slate-300 dark:border-zinc-800 hover:border-emerald-500 bg-slate-50/60 dark:bg-[#111118]/80 hover:bg-emerald-50/20 dark:hover:bg-[#151520]'
            }`}
          >
            <div className="w-16 h-16 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform shadow-xs dark:shadow-lg dark:shadow-emerald-950/40">
              <FolderPlus className="w-8 h-8" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1.5">
              Select or Drop PDFs to Merge
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 max-w-md mx-auto mb-4">
              Drop 1, 2, or hundreds of PDF files here. Re-order, sort, inspect, and combine them into a single unified document with instant parallel stream processing.
            </p>
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400 text-xs font-mono">
              <span>Supports batch uploads & unlimited pages</span>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Toolbar: Stats & Bulk Actions */}
            <div className="bg-white dark:bg-[#111118] border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shadow-xs dark:shadow-md transition-colors">
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <span className="px-3 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-700/60 text-emerald-700 dark:text-emerald-300 text-xs font-bold font-mono">
                  {fileList.length} files
                </span>
                <span className="px-3 py-1 rounded-xl bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 text-xs font-bold font-mono">
                  {totalCombinedPages} total pages
                </span>
                <span className="px-3 py-1 rounded-xl bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 text-xs font-mono text-[11px] flex items-center gap-1.5">
                  <HardDrive className="w-3.5 h-3.5 text-slate-400" />
                  Total: {formatFileSize(totalCombinedBytes)} (~{totalCombinedSizeMb} MB)
                </span>
              </div>

              {/* Sorting & Search */}
              <div className="flex flex-wrap items-center gap-2">
                {/* Search in queue */}
                {fileList.length > 5 && (
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Filter queue..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-8 pr-2.5 py-1.5 bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:border-emerald-500 w-36 sm:w-44 font-mono"
                    />
                  </div>
                )}

                {/* Sort Actions */}
                <button
                  type="button"
                  onClick={sortByNameAsc}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 text-xs font-medium transition-colors cursor-pointer"
                  title="Sort by file name A to Z"
                >
                  A → Z
                </button>
                <button
                  type="button"
                  onClick={sortByNameDesc}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 text-xs font-medium transition-colors cursor-pointer"
                  title="Sort by file name Z to A"
                >
                  Z → A
                </button>
                <button
                  type="button"
                  onClick={sortByPageCount}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 text-xs font-medium transition-colors cursor-pointer"
                  title="Sort by page count (Largest first)"
                >
                  Pages ↓
                </button>
                <button
                  type="button"
                  onClick={reverseList}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 text-xs font-medium transition-colors cursor-pointer"
                  title="Reverse order"
                >
                  Reverse
                </button>
                <button
                  type="button"
                  onClick={clearAll}
                  className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/60 dark:hover:bg-rose-900/80 border border-rose-200 dark:border-rose-800/80 text-rose-700 dark:text-rose-300 text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 active:scale-95"
                  title="Remove all selected PDF files"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
                  <span>Remove All Files</span>
                </button>
              </div>
            </div>

            {/* Warning if any document has a cryptographic digital signature */}
            {fileList.some((f) => f.isDigitallySigned) && (
              <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-500/30 flex items-start gap-3">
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
                    className="bg-white hover:bg-slate-50 dark:bg-[#111118] dark:hover:bg-[#151520] border border-slate-200 dark:border-zinc-800/90 hover:border-slate-300 dark:hover:border-zinc-700 rounded-2xl p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs dark:shadow-md transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 text-xs font-mono font-bold flex items-center justify-center shrink-0">
                        {actualIndex + 1}
                      </span>

                      {/* Thumbnail or Icon */}
                      {item.previewUris && item.previewUris[0] ? (
                        <button
                          type="button"
                          aria-label={`Preview ${item.name}`}
                          onClick={() => setPreviewItem(item)}
                          className="w-10 h-12 rounded-lg bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 overflow-hidden shrink-0 cursor-pointer group relative"
                          title="Click to preview"
                        >
                          <img
                            src={item.previewUris[0]}
                            alt={item.name}
                            className="w-full h-full object-cover group-hover:scale-110 transition-transform"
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
                          className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-zinc-800 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 cursor-pointer hover:scale-105 transition-transform"
                          title="Click to inspect"
                        >
                          <FileText className="w-5 h-5" />
                        </button>
                      )}

                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => setPreviewItem(item)}
                          className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate max-w-xs sm:max-w-md lg:max-w-lg cursor-pointer hover:text-emerald-600 dark:hover:text-emerald-300 transition-colors"
                          title={item.name}
                        >
                          {item.name}
                        </button>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[11px] text-slate-500 dark:text-zinc-400 font-mono">
                            {item.totalPages} {item.totalPages === 1 ? 'page' : 'pages'} • {formatFileSize(item.fileSize)}
                          </span>
                          {item.isDigitallySigned && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                              <Lock className="w-2.5 h-2.5" />
                              DSC Signed
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Reorder and Delete Actions */}
                    <div className="flex items-center gap-1 self-end sm:self-center shrink-0">
                      <button
                        type="button"
                        onClick={() => moveItem(actualIndex, 'top')}
                        disabled={actualIndex === 0}
                        className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 disabled:opacity-20 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                        title="Move to top"
                      >
                        <ChevronsUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveItem(actualIndex, 'up')}
                        disabled={actualIndex === 0}
                        className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 disabled:opacity-20 text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                        title="Move up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveItem(actualIndex, 'down')}
                        disabled={actualIndex === fileList.length - 1}
                        className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 disabled:opacity-20 text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                        title="Move down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveItem(actualIndex, 'bottom')}
                        disabled={actualIndex === fileList.length - 1}
                        className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 disabled:opacity-20 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                        title="Move to bottom"
                      >
                        <ChevronsDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/70 text-rose-600 dark:text-rose-400 hover:text-rose-800 dark:hover:text-rose-200 transition-colors cursor-pointer ml-1"
                        title="Remove file"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Merge Action Panel */}
            <div className="bg-white dark:bg-[#111118] border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 space-y-4 shadow-xs dark:shadow-xl transition-colors">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="merge-output-filename" className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                    Output File Name
                  </label>
                  <input
                    type="text"
                    id="merge-output-filename"
                    value={outputFileName}
                    onChange={(e) => setOutputFileName(e.target.value)}
                    className="py-2.5 px-3 bg-slate-50 dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs text-slate-900 dark:text-white font-mono focus:outline-none focus:border-emerald-500 w-full sm:w-80"
                  />
                </div>

                <button
                  type="button"
                  disabled={fileList.length < 2 || isMerging || isIngesting}
                  onClick={handleMergeAndDownload}
                  className="px-6 py-3.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 active:scale-95 disabled:opacity-40 disabled:pointer-events-none text-white font-bold text-sm shadow-md shadow-emerald-600/25 transition-all flex items-center justify-center gap-2.5 cursor-pointer self-stretch sm:self-end"
                >
                  {isMerging ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Merging...</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4" />
                      <span>Merge & Download ({totalCombinedPages} Pages)</span>
                    </>
                  )}
                </button>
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

        {/* Mobile Sticky Thumb-Zone Action Bar for PDF Merger */}
        {fileList.length >= 2 && !mergeResult && (
          <div className="fixed bottom-0 left-0 right-0 z-40 sm:hidden bg-white/85 dark:bg-[#111119]/90 backdrop-blur-xl border-t border-slate-200/90 dark:border-zinc-800/90 shadow-[0_-4px_20px_rgba(0,0,0,0.08)] dark:shadow-[0_-4px_24px_rgba(0,0,0,0.5)] px-4 pt-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] transition-transform duration-200">
            <div className="flex items-center justify-between gap-3 max-w-lg mx-auto">
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-slate-900 dark:text-white truncate">
                  {fileList.length} PDFs queued
                </p>
                <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                  {totalCombinedPages} pages • {formatFileSize(totalCombinedBytes)}
                </p>
              </div>
              <button
                type="button"
                disabled={isMerging}
                onClick={handleMergeAndDownload}
                className="px-4 py-2.5 text-xs font-extrabold text-white bg-gradient-to-r from-emerald-600 to-teal-600 active:scale-95 rounded-xl shadow-md shadow-emerald-600/30 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isMerging ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Merging...</span>
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5" />
                    <span>Merge</span>
                  </>
                )}
              </button>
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
          className="fixed inset-0 z-[9999] bg-black/60 dark:bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-backdrop-in"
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
            className="bg-white dark:bg-[#111118] border border-slate-200 dark:border-zinc-700 rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl space-y-5 animate-in zoom-in-95 transition-colors"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-200 dark:border-emerald-500/40">
                <RefreshCw className="w-6 h-6 animate-spin" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Merging {fileList.length} PDF Files
                </h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Parallel stream vector processing in progress...
                </p>
              </div>
            </div>

            {/* Dynamic Progress Bar */}
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-mono">
                <span className="text-slate-700 dark:text-zinc-300 font-bold">
                  {mergeProgress.currentFileIndex} of {mergeProgress.totalFiles} files
                </span>
                <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                  {mergeProgress.percent}%
                </span>
              </div>
              <div className="w-full bg-slate-100 dark:bg-zinc-900 rounded-full h-3 overflow-hidden border border-slate-200 dark:border-zinc-800">
                <div
                  className="bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-400 h-full rounded-full transition-all duration-150 ease-out"
                  style={{ width: `${mergeProgress.percent}%` }}
                />
              </div>
            </div>

            <div className="bg-slate-50 dark:bg-zinc-900/90 border border-slate-200 dark:border-zinc-800 rounded-xl p-3 text-xs text-slate-700 dark:text-zinc-300 font-mono space-y-1">
              <p className="truncate text-emerald-700 dark:text-emerald-300 font-bold">
                {mergeProgress.message}
              </p>
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-zinc-500 pt-1 border-t border-slate-200 dark:border-zinc-800">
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
          className="fixed inset-0 max-w-none max-h-none border-0 z-[9999] bg-black/60 dark:bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-backdrop-in"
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
            className="bg-white dark:bg-[#111118] border border-slate-200 dark:border-zinc-700 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4 animate-in zoom-in-95 transition-colors"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate max-w-[280px]">
                {previewItem.name}
              </h3>
              <button
                type="button"
                aria-label="Close preview"
                onClick={() => setPreviewItem(null)}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isLoadingPreviewThumb ? (
              <div className="h-64 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 flex flex-col items-center justify-center gap-2 text-slate-500 dark:text-zinc-400 text-xs">
                <RefreshCw className="w-5 h-5 animate-spin text-emerald-500" />
                <span>Generating page preview...</span>
              </div>
            ) : previewThumbUri ? (
              <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-zinc-700 bg-slate-100 dark:bg-zinc-900 flex items-center justify-center max-h-72">
                <img
                  src={previewThumbUri}
                  alt="Page 1 Preview"
                  className="max-h-72 w-auto object-contain"
                />
              </div>
            ) : (
              <div className="p-12 text-center text-slate-400 dark:text-zinc-500 text-xs border border-dashed border-slate-200 dark:border-zinc-800 rounded-xl">
                No preview image available
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 text-xs font-mono">
              <div className="p-2.5 bg-slate-50 dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-800">
                <span className="text-slate-700 dark:text-zinc-300 block text-[10px]">TOTAL PAGES</span>
                <span className="text-slate-900 dark:text-white font-bold">{previewItem.totalPages}</span>
              </div>
              <div className="p-2.5 bg-slate-50 dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-800">
                <span className="text-slate-700 dark:text-zinc-300 block text-[10px]">FILE SIZE</span>
                <span className="text-slate-900 dark:text-white font-bold">{formatFileSize(previewItem.fileSize)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setPreviewItem(null)}
              className="w-full py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs cursor-pointer transition-colors"
            >
              Close
            </button>
          </div>
        </dialog>,
        document.body
      )}
    </div>
  );
};
