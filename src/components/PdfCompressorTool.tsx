import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Minimize2,
  Upload,
  FileText,
  CheckCircle2,
  Download,
  RefreshCw,
  Sliders,
  ShieldCheck,
  AlertTriangle,
  Zap,
  Sparkles,
  HardDrive,
  Eye,
  X,
  Gauge,
  Check,
  Trash2,
  Lock,
  Unlock,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Archive,
  Plus,
  Split,
  Columns,
  Sun,
  Moon,
  PenTool,
  Layers
} from 'lucide-react';
import confetti from 'canvas-confetti';
import {
  AppTool,
  CompressionLevel,
  CompressionOptions,
  CompressionProgressUpdate,
  CompressionResult
} from '../types';
import {
  compressPdfDocument,
  formatFileSize,
  inspectPdfQuickly,
  triggerFileDownload,
  createZipFromCompressedPdfs,
  BatchPdfCompressionItem,
  isPdfFileOrBlob
} from '../utils/pdfHelper';
import { setActiveDocument, getActiveDocument } from '../utils/activeDocumentStore';
import { revealElement, scrollToUploadArea } from '../utils/scrollHelper';

interface PdfCompressorToolProps {
  initialPdfBytes?: Uint8Array;
  initialDocName?: string;
  onSwitchTool: (tool: AppTool) => void;
  onOpenUploader?: () => void;
  onLoadGlobalDocument?: (bytes: Uint8Array, name: string) => void;
}

export const PdfCompressorTool: React.FC<PdfCompressorToolProps> = ({
  initialPdfBytes,
  initialDocName,
  onSwitchTool,
  onLoadGlobalDocument,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const multiFileInputRef = useRef<HTMLInputElement | null>(null);

  // Single file state
  const [selectedFile, setSelectedFile] = useState<{
    name: string;
    size: number;
    bytes: Uint8Array;
    totalPages: number;
    thumbnail?: string;
    isDigitallySigned?: boolean;
  } | null>(null);

  // Batch queue state for multiple files
  const [batchQueue, setBatchQueue] = useState<BatchPdfCompressionItem[]>([]);
  const [isBatchMode, setIsBatchMode] = useState<boolean>(false);
  const [isBatchCompressing, setIsBatchCompressing] = useState<boolean>(false);
  const [batchProgressMsg, setBatchProgressMsg] = useState<string>('');

  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Password prompt state for encrypted PDFs
  const [passwordPrompt, setPasswordPrompt] = useState<{
    isOpen: boolean;
    fileBytes: Uint8Array;
    fileName: string;
    fileSize: number;
    inputVal: string;
    error?: string;
  } | null>(null);
  const [unlockedPassword, setUnlockedPassword] = useState<string | undefined>(undefined);
  const loadedFromInitialRef = useRef<boolean>(false);

  // Fullscreen interactive preview modal
  const [isPreviewOpen, setIsPreviewOpen] = useState<boolean>(false);
  const [previewZoom, setPreviewZoom] = useState<number>(100);

  // Lock body scroll and listen for Escape key when password prompt or preview modal is active
  useEffect(() => {
    if (passwordPrompt?.isOpen || isPreviewOpen) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          if (passwordPrompt?.isOpen) setPasswordPrompt(null);
          if (isPreviewOpen) setIsPreviewOpen(false);
        }
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => {
        document.body.style.overflow = prevOverflow;
        window.removeEventListener('keydown', handleKeyDown);
      };
    }
  }, [passwordPrompt?.isOpen, isPreviewOpen]);

  // Compression configuration
  const [selectedLevel, setSelectedLevel] = useState<CompressionLevel>('recommended');
  const [targetSizeKb, setTargetSizeKb] = useState<number>(500); // 500 KB default target
  const [customQuality, setCustomQuality] = useState<number>(65); // 10 to 100
  const [customDpi, setCustomDpi] = useState<number>(150); // 72, 100, 150, 200, 300
  const [grayscale, setGrayscale] = useState<boolean>(false);
  const [stripMetadata, setStripMetadata] = useState<boolean>(false);

  // Processing & result state
  const [isCompressing, setIsCompressing] = useState<boolean>(false);
  const [progress, setProgress] = useState<CompressionProgressUpdate | null>(null);
  const [compressionResult, setCompressionResult] = useState<CompressionResult | null>(null);

  // Reveal result card when compression completes
  useEffect(() => {
    if (compressionResult) {
      revealElement('#compression-result-card', { offset: 80, onlyIfNotVisible: false, focus: true });
    }
  }, [compressionResult]);

  // Interactive In-App Comparison Inspector
  const [inspectPageIndex, setInspectPageIndex] = useState<number>(0);
  const [compareMode, setCompareMode] = useState<'split' | 'side-by-side'>('split');
  const [splitSliderPos, setSplitSliderPos] = useState<number>(50);
  const [inspectZoom, setInspectZoom] = useState<number>(100);
  const [isDraggingSplit, setIsDraggingSplit] = useState<boolean>(false);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);

  // Initialize with initial document if passed
  useEffect(() => {
    if (initialPdfBytes && initialDocName) {
      if (!selectedFile || selectedFile.name !== initialDocName) {
        (async () => {
          try {
            const cleanBytes = new Uint8Array(initialPdfBytes.slice(0));
            const quick = await inspectPdfQuickly(cleanBytes, true);
            setSelectedFile({
              name: initialDocName,
              size: cleanBytes.length,
              bytes: quick.pdfBytes,
              totalPages: quick.totalPages,
              thumbnail: quick.firstPageThumbnail,
              isDigitallySigned: quick.isDigitallySigned,
            });
            loadedFromInitialRef.current = true;
            setIsBatchMode(false);
          } catch (err: any) {
            console.error('Failed to load initial PDF in compressor:', err);
          }
        })();
      }
    } else if (!initialPdfBytes && selectedFile && loadedFromInitialRef.current) {
      loadedFromInitialRef.current = false;
      handleReset();
    }
  }, [initialPdfBytes, initialDocName]);

  // Smooth split slider drag tracking across whole window
  useEffect(() => {
    if (!isDraggingSplit) return;
    const onMove = (e: MouseEvent) => {
      handleSliderMove(e.clientX);
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches && e.touches[0]) {
        handleSliderMove(e.touches[0].clientX);
      }
    };
    const onUp = () => setIsDraggingSplit(false);

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('touchmove', onTouchMove);
    window.addEventListener('touchend', onUp);

    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onUp);
    };
  }, [isDraggingSplit]);

  // Track active blob URLs to clean up on unmount without premature revocation during previews
  const activeBlobUrlsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (compressionResult?.blobUrl) {
      activeBlobUrlsRef.current.add(compressionResult.blobUrl);
    }
  }, [compressionResult]);

  useEffect(() => {
    batchQueue.forEach((it) => {
      if (it.result?.blobUrl) {
        activeBlobUrlsRef.current.add(it.result.blobUrl);
      }
    });
  }, [batchQueue]);

  // Clean up blob URLs strictly on unmount
  useEffect(() => {
    return () => {
      activeBlobUrlsRef.current.forEach((url) => {
        try {
          URL.revokeObjectURL(url);
        } catch {}
      });
      activeBlobUrlsRef.current.clear();
    };
  }, []);

  // Handle uploaded files (single or multiple)
  const handleFilesSelection = async (fileList: FileList | File[]) => {
    setErrorMessage(null);
    setCompressionResult(null);

    const allFiles = Array.from(fileList);
    const pdfFiles: File[] = [];
    for (const f of allFiles) {
      if (await isPdfFileOrBlob(f)) {
        pdfFiles.push(f);
      }
    }

    if (pdfFiles.length === 0) {
      setErrorMessage('Please upload valid PDF document files (.pdf).');
      return;
    }

    if (pdfFiles.length === 1 && batchQueue.length === 0) {
      // Single file workflow
      const file = pdfFiles[0];
      try {
        const buffer = await file.arrayBuffer();
        const rawBytes = new Uint8Array(buffer);

        try {
          const quick = await inspectPdfQuickly(rawBytes, true);
          setSelectedFile({
            name: file.name,
            size: file.size,
            bytes: quick.pdfBytes,
            totalPages: quick.totalPages,
            thumbnail: quick.firstPageThumbnail,
            isDigitallySigned: quick.isDigitallySigned,
          });
          setIsBatchMode(false);

          if (onLoadGlobalDocument) {
            onLoadGlobalDocument(quick.pdfBytes, file.name);
          } else {
            setActiveDocument(
              {
                name: file.name,
                type: 'pdf',
                pdfBytes: quick.pdfBytes,
                totalPages: quick.totalPages,
                fileSize: file.size,
              },
              []
            );
          }
        } catch (inspectErr: any) {
          if (inspectErr?.isPasswordProtected || inspectErr?.message?.includes('password')) {
            setPasswordPrompt({
              isOpen: true,
              fileBytes: rawBytes,
              fileName: file.name,
              fileSize: file.size,
              inputVal: '',
            });
          } else {
            throw inspectErr;
          }
        }
      } catch (err: any) {
        setErrorMessage(`Could not read PDF: ${err?.message || 'File may be corrupted'}`);
      }
    } else {
      // Multiple files batch workflow
      setIsBatchMode(true);
      const newItems: BatchPdfCompressionItem[] = [];

      for (const file of pdfFiles) {
        try {
          const buf = await file.arrayBuffer();
          newItems.push({
            id: `batch-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
            name: file.name,
            size: file.size,
            bytes: new Uint8Array(buf),
            status: 'idle',
          });
        } catch (e) {
          console.warn(`Failed reading ${file.name}:`, e);
        }
      }

      setBatchQueue((prev) => [...prev, ...newItems]);
      setSelectedFile(null);
    }
  };

  // Handle unlocking password-protected PDF
  const handleUnlockAndLoad = async () => {
    if (!passwordPrompt) return;
    try {
      const pwd = passwordPrompt.inputVal.trim();
      const quick = await inspectPdfQuickly(passwordPrompt.fileBytes, true, pwd);
      setSelectedFile({
        name: passwordPrompt.fileName,
        size: passwordPrompt.fileSize,
        bytes: quick.pdfBytes,
        totalPages: quick.totalPages,
        thumbnail: quick.firstPageThumbnail,
        isDigitallySigned: quick.isDigitallySigned,
      });
      setUnlockedPassword(pwd);
      setPasswordPrompt(null);
    } catch (err: any) {
      setPasswordPrompt((prev) =>
        prev ? { ...prev, error: 'Incorrect password. Please verify and try again.' } : null
      );
    }
  };

  // Drag & drop handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await handleFilesSelection(e.dataTransfer.files);
    }
  };

  // Perform PDF compression for single file
  const handleCompress = async () => {
    if (!selectedFile || isCompressing) return;

    setIsCompressing(true);
    setErrorMessage(null);
    setProgress({
      phase: 'init',
      currentPage: 0,
      totalPages: selectedFile.totalPages,
      percent: 5,
      message: 'Preparing document for high-speed compression...',
    });

    try {
      const options: CompressionOptions = {
        level: selectedLevel,
        targetSizeKb: selectedLevel === 'target_size' ? targetSizeKb : undefined,
        customQuality: selectedLevel === 'custom' ? customQuality : undefined,
        customDpi: selectedLevel === 'custom' ? customDpi : undefined,
        grayscale,
        stripMetadata,
        password: unlockedPassword,
      };

      const result = await compressPdfDocument(
        selectedFile.bytes,
        selectedLevel,
        (update) => setProgress(update),
        options
      );

      setCompressionResult(result);
      setInspectPageIndex(0);
      revealElement('#compression-result-card', { offset: 80, onlyIfNotVisible: true, focus: true });

      // Trigger confetti celebration on successful compression
      try {
        confetti({
          particleCount: 55,
          spread: 70,
          origin: { y: 0.75 },
          colors: ['#06b6d4', '#3b82f6', '#10b981', '#8b5cf6'],
        });
      } catch {}

      if (typeof window !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate([30, 20, 30]);
        } catch {}
      }
    } catch (err: any) {
      console.error('Compression failed:', err);
      if (err?.isPasswordProtected) {
        setPasswordPrompt({
          isOpen: true,
          fileBytes: selectedFile.bytes,
          fileName: selectedFile.name,
          fileSize: selectedFile.size,
          inputVal: '',
        });
      } else {
        setErrorMessage(
          err?.message || 'Compression failed. The file may be password protected or corrupted.'
        );
      }
    } finally {
      setIsCompressing(false);
    }
  };

  // Run Batch Compression across all items in batch queue
  const handleRunBatchCompression = async () => {
    if (batchQueue.length === 0 || isBatchCompressing) return;
    setIsBatchCompressing(true);
    setErrorMessage(null);

    const options: CompressionOptions = {
      level: selectedLevel,
      targetSizeKb: selectedLevel === 'target_size' ? targetSizeKb : undefined,
      customQuality: selectedLevel === 'custom' ? customQuality : undefined,
      customDpi: selectedLevel === 'custom' ? customDpi : undefined,
      grayscale,
      stripMetadata,
    };

    for (let i = 0; i < batchQueue.length; i++) {
      const item = batchQueue[i];
      if (item.status === 'completed') continue;

      setBatchProgressMsg(`Compressing file ${i + 1} of ${batchQueue.length}: "${item.name}"...`);
      setBatchQueue((prev) =>
        prev.map((it) => (it.id === item.id ? { ...it, status: 'compressing' } : it))
      );

      try {
        const res = await compressPdfDocument(item.bytes, selectedLevel, undefined, options);
        setBatchQueue((prev) =>
          prev.map((it) =>
            it.id === item.id ? { ...it, status: 'completed', result: res } : it
          )
        );
      } catch (err: any) {
        setBatchQueue((prev) =>
          prev.map((it) =>
            it.id === item.id
              ? { ...it, status: 'error', errorMessage: err?.message || 'Failed' }
              : it
          )
        );
      }
    }

    setIsBatchCompressing(false);
    setBatchProgressMsg('Batch compression completed!');
    revealElement('#batch-summary-actions', { offset: 80, onlyIfNotVisible: true, focus: true });

    try {
      confetti({
        particleCount: 65,
        spread: 80,
        origin: { y: 0.7 },
        colors: ['#06b6d4', '#10b981', '#3b82f6'],
      });
    } catch {}
  };

  // Download compressed single file
  const handleDownload = () => {
    if (!compressionResult || !selectedFile) return;
    const cleanBaseName = selectedFile.name.replace(/\.pdf$/i, '');
    const downloadName = `${cleanBaseName}-compressed.pdf`;
    triggerFileDownload(compressionResult.compressedBytes, downloadName);
  };

  // Download all batch files as ZIP
  const handleDownloadAllZip = async () => {
    const completed = batchQueue.filter((it) => it.status === 'completed' && it.result);
    if (completed.length === 0) return;

    const filesToZip = completed.map((it) => ({
      name: `${it.name.replace(/\.pdf$/i, '')}-compressed.pdf`,
      bytes: it.result!.compressedBytes,
    }));

    const zipBlob = await createZipFromCompressedPdfs(filesToZip, 'compressed_pdfs.zip');
    triggerFileDownload(zipBlob, 'compressed_pdfs.zip', 'application/zip');
  };

  // Send to Sign & Fill Tool
  const handleOpenInSignAndFill = () => {
    if (!compressionResult || !selectedFile) return;
    setActiveDocument(
      {
        name: `${selectedFile.name.replace(/\.pdf$/i, '')}-compressed.pdf`,
        type: 'pdf',
        pdfBytes: compressionResult.compressedBytes,
        totalPages: compressionResult.totalPages,
        fileSize: compressionResult.compressedSize,
      },
      []
    );
    onSwitchTool('sign-fill');
  };

  // Reset to upload another file
  const handleReset = () => {
    activeBlobUrlsRef.current.forEach((url) => {
      try {
        URL.revokeObjectURL(url);
      } catch {}
    });
    activeBlobUrlsRef.current.clear();
    batchQueue.forEach((it) => {
      if (it.result?.blobUrl) {
        try {
          URL.revokeObjectURL(it.result.blobUrl);
        } catch {}
      }
    });
    setSelectedFile(null);
    setBatchQueue([]);
    setIsBatchMode(false);
    setCompressionResult(null);
    setProgress(null);
    setErrorMessage(null);
    setUnlockedPassword(undefined);
    loadedFromInitialRef.current = false;
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (multiFileInputRef.current) multiFileInputRef.current.value = '';
    scrollToUploadArea();
  };

  // Split slider touch / mouse move
  const handleSliderMove = (clientX: number) => {
    if (!splitContainerRef.current) return;
    const rect = splitContainerRef.current.getBoundingClientRect();
    const pos = ((clientX - rect.left) / rect.width) * 100;
    setSplitSliderPos(Math.max(5, Math.min(95, pos)));
  };

  // Total metrics for batch mode
  const batchOriginalBytes = batchQueue.reduce((acc, it) => acc + it.size, 0);
  const batchCompressedBytes = batchQueue.reduce(
    (acc, it) => acc + (it.result ? it.result.compressedSize : it.size),
    0
  );
  const batchSavedBytes = Math.max(0, batchOriginalBytes - batchCompressedBytes);
  const batchReductionPercent =
    batchOriginalBytes > 0 ? Number(((batchSavedBytes / batchOriginalBytes) * 100).toFixed(1)) : 0;
  const batchCompletedCount = batchQueue.filter((it) => it.status === 'completed').length;

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Hidden file inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            handleFilesSelection(e.target.files);
          }
        }}
      />
      <input
        ref={multiFileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            handleFilesSelection(e.target.files);
          }
        }}
      />

      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 xs:p-5 bg-[#111118] rounded-2xl sm:rounded-3xl border border-zinc-800 shadow-xl">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-cyan-950/80 border border-cyan-800/80 text-cyan-400 flex items-center justify-center shrink-0 shadow-xs">
            <Minimize2 className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                PDF Compressor Studio
              </h2>
              <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-cyan-950 text-cyan-300 border border-cyan-800">
                100% Client-Side
              </span>
              <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-800">
                Anti-Bloat Guaranteed
              </span>
              <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-purple-950 text-purple-300 border border-purple-800">
                Fast In-Browser
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              Lossless vector compression, adaptive target size solver, and high-contrast B&W document scan optimization.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto flex-wrap w-full sm:w-auto justify-end">
          <button
            type="button"
            onClick={() => onSwitchTool('compress-jpg')}
            className="px-3.5 py-2 text-xs font-bold text-amber-300 hover:text-amber-200 bg-amber-950/60 hover:bg-amber-900/60 border border-amber-800/80 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 active:scale-95"
          >
            <Minimize2 className="w-3.5 h-3.5" />
            <span>Compress JPG</span>
          </button>
          <button
            type="button"
            onClick={() => onSwitchTool('home')}
            className="px-3.5 py-2 text-xs font-semibold text-zinc-400 hover:text-white bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-xl transition-colors cursor-pointer"
          >
            ← Back to Tools
          </button>
        </div>
      </div>

      {/* Error Notice */}
      {errorMessage && (
        <div className="p-4 bg-rose-950/60 border border-rose-800 text-rose-200 text-xs rounded-2xl flex items-start gap-3 animate-in fade-in shadow-lg">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div className="flex-1 space-y-1">
            <span className="font-bold block">Validation Notice</span>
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

      {/* Password Unlock Modal */}
      {passwordPrompt?.isOpen && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Unlock Password Protected PDF"
          className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 xs:p-4 overflow-y-auto animate-backdrop-in"
          onClick={() => setPasswordPrompt(null)}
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
            className="bg-[#12121c] border border-cyan-500/40 rounded-2xl xs:rounded-3xl p-5 sm:p-6 max-w-md w-full max-h-[min(90vh,600px)] overflow-y-auto shadow-2xl space-y-4 animate-in zoom-in-95 mx-auto shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Password Protected PDF</h3>
                <p className="text-xs text-zinc-400 truncate max-w-xs">{passwordPrompt.fileName}</p>
              </div>
            </div>

            <p className="text-xs text-zinc-300 leading-relaxed">
              This document is encrypted. Enter the password to unlock and compress it 100% locally in your browser.
            </p>

            <div className="space-y-1.5">
              <input
                type="password"
                placeholder="Enter document password"
                value={passwordPrompt.inputVal}
                onChange={(e) =>
                  setPasswordPrompt((prev) => (prev ? { ...prev, inputVal: e.target.value, error: undefined } : null))
                }
                onKeyDown={(e) => e.key === 'Enter' && handleUnlockAndLoad()}
                className="w-full px-4 py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-white text-sm focus:outline-hidden focus:border-cyan-400"
                autoFocus
              />
              {passwordPrompt.error && (
                <p className="text-[11px] text-rose-400 font-medium">{passwordPrompt.error}</p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setPasswordPrompt(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-zinc-400 hover:text-white bg-zinc-900 border border-zinc-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleUnlockAndLoad}
                className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-cyan-600 hover:bg-cyan-500 flex items-center gap-1.5"
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>Unlock & Compress</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* STEP 1: UPLOAD AREA (When no file is selected & no batch queue) */}
      {!selectedFile && batchQueue.length === 0 && (
        <div className="max-w-2xl mx-auto space-y-6">
          <div
            id="compressor-upload-area"
            data-upload-area="true"
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer border-2 border-dashed rounded-3xl p-8 sm:p-12 text-center transition-all group ${
              isDragging
                ? 'border-cyan-400 bg-cyan-950/30 scale-[1.01]'
                : 'border-zinc-700/80 hover:border-cyan-500/80 bg-[#0d0d14] hover:bg-[#12121e]'
            }`}
          >
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-cyan-950/80 border border-cyan-800/80 text-cyan-400 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
              <Upload className="w-8 h-8" />
            </div>

            <h3 className="text-base sm:text-lg font-bold text-white mb-1.5">
              Choose PDF Documents or Drag & Drop Here
            </h3>

            <p className="text-xs sm:text-sm text-zinc-400 max-w-md mx-auto leading-relaxed">
              Upload single or multiple PDFs to compress streams, downsample images, strip metadata, and meet upload limits.
            </p>

            <div className="mt-6 flex items-center justify-center gap-3 flex-wrap">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  fileInputRef.current?.click();
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyan-700 hover:bg-cyan-600 text-white font-bold text-xs shadow-md shadow-cyan-900/30 transition-all cursor-pointer active:scale-95"
              >
                <HardDrive className="w-3.5 h-3.5" />
                <span>Select Single PDF</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  multiFileInputRef.current?.click();
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 font-bold text-xs transition-all cursor-pointer active:scale-95"
              >
                <Archive className="w-3.5 h-3.5 text-cyan-400" />
                <span>Batch Multiple PDFs</span>
              </button>
            </div>

            <div className="mt-6 pt-6 border-t border-zinc-800/80 flex items-center justify-center gap-4 text-[11px] text-zinc-500 flex-wrap">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                100% Private (Never leaves device)
              </span>
              <span>•</span>
              <span className="flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-cyan-400" />
                Anti-Bloat Protection
              </span>
              <span>•</span>
              <span>Target File Size Presets</span>
            </div>
          </div>
        </div>
      )}

      {/* STEP 2A: MULTIPLE FILES BATCH QUEUE */}
      {isBatchMode && batchQueue.length > 0 && (
        <div className="space-y-6">
          {/* Top Bar for Batch Queue */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-[#101018] border border-zinc-800 shadow-md">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-cyan-950 border border-cyan-800 text-cyan-400 flex items-center justify-center">
                <Archive className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <span>Batch PDF Queue</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-cyan-950 text-cyan-300 border border-cyan-800">
                    {batchQueue.length} files
                  </span>
                </h3>
                <p className="text-xs text-zinc-400">
                  Total input: <strong className="text-zinc-200">{formatFileSize(batchOriginalBytes)}</strong>
                  {batchCompletedCount > 0 && (
                    <> • Reduced to <strong className="text-emerald-300">{formatFileSize(batchCompressedBytes)}</strong> (-{batchReductionPercent}%)</>
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto flex-wrap">
              <button
                type="button"
                onClick={() => multiFileInputRef.current?.click()}
                className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-200 transition-colors flex items-center gap-1.5 cursor-pointer active:scale-95"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add More PDFs</span>
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="px-3 py-1.5 rounded-xl bg-rose-950/60 hover:bg-rose-900/80 border border-rose-800 text-xs font-semibold text-rose-300 transition-colors flex items-center gap-1.5 cursor-pointer active:scale-95"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear All</span>
              </button>
            </div>
          </div>

          {/* Batch Settings Bar & Action */}
          <div className="p-5 rounded-2xl bg-[#0e0e16] border border-zinc-800 space-y-4 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-cyan-400" />
                  <span>Compression Preset for All Files</span>
                </h4>
                <p className="text-xs text-zinc-400">
                  Select how aggressively to compress every document in this batch.
                </p>
              </div>

              {/* Mode Selector */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(['recommended', 'high', 'low', 'lossless'] as CompressionLevel[]).map((lvl) => {
                  const label =
                    lvl === 'recommended'
                      ? 'Balanced'
                      : lvl === 'high'
                      ? 'Smallest'
                      : lvl === 'low'
                      ? 'Max Quality'
                      : 'Lossless';
                  return (
                    <button
                      key={lvl}
                      type="button"
                      disabled={isBatchCompressing}
                      onClick={() => setSelectedLevel(lvl)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                        selectedLevel === lvl
                          ? 'bg-cyan-600 text-white border-cyan-500 shadow-sm'
                          : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-700'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Run Button & ZIP Download */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-zinc-800">
              <div className="text-xs text-zinc-400">
                {isBatchCompressing ? (
                  <span className="flex items-center gap-2 text-cyan-300">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>{batchProgressMsg}</span>
                  </span>
                ) : batchCompletedCount === batchQueue.length && batchQueue.length > 0 ? (
                  <span className="flex items-center gap-1.5 text-emerald-400 font-bold">
                    <CheckCircle2 className="w-4 h-4" />
                    All {batchQueue.length} files compressed successfully!
                  </span>
                ) : (
                  <span>Ready to process {batchQueue.length - batchCompletedCount} pending files</span>
                )}
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  disabled={isBatchCompressing || batchCompletedCount === batchQueue.length}
                  onClick={handleRunBatchCompression}
                  className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-bold text-xs shadow-md cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2 active:scale-95"
                >
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span>Compress All PDFs</span>
                </button>

                {batchCompletedCount > 0 && (
                  <button
                    type="button"
                    onClick={handleDownloadAllZip}
                    className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md cursor-pointer flex items-center justify-center gap-2 active:scale-95"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download All (ZIP)</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Queue Items List */}
          <div className="space-y-2.5">
            {batchQueue.map((item, idx) => (
              <div
                key={item.id}
                className="p-3.5 rounded-xl bg-[#0e0e16] border border-zinc-800 flex items-center justify-between gap-3 shadow-xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h5 className="text-xs font-bold text-white truncate max-w-xs sm:max-w-md">
                      {idx + 1}. {item.name}
                    </h5>
                    <div className="flex items-center gap-2 text-[11px] text-zinc-400 mt-0.5">
                      <span>Original: {formatFileSize(item.size)}</span>
                      {item.result && (
                        <>
                          <span>•</span>
                          <span className="text-emerald-400 font-bold">
                            Compressed: {formatFileSize(item.result.compressedSize)} (-{item.result.reductionPercentage}%)
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {item.status === 'compressing' && (
                    <span className="text-xs text-cyan-400 flex items-center gap-1.5 font-medium">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      Compressing...
                    </span>
                  )}
                  {item.status === 'completed' && item.result && (
                    <button
                      type="button"
                      onClick={() =>
                        triggerFileDownload(
                          item.result!.compressedBytes,
                          `${item.name.replace(/\.pdf$/i, '')}-compressed.pdf`
                        )
                      }
                      className="px-3 py-1.5 rounded-lg bg-emerald-950 border border-emerald-800 text-emerald-300 text-xs font-bold hover:bg-emerald-900 flex items-center gap-1 cursor-pointer active:scale-95"
                    >
                      <Download className="w-3 h-3" />
                      <span>Download</span>
                    </button>
                  )}
                  {item.status === 'error' && (
                    <span className="text-xs text-rose-400 font-semibold">
                      {item.errorMessage || 'Failed'}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setBatchQueue((prev) => prev.filter((it) => it.id !== item.id))}
                    className="p-1 text-zinc-500 hover:text-rose-400 transition-colors cursor-pointer"
                    title="Remove from queue"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* STEP 2B: SINGLE FILE WORKSPACE & CONFIGURATION / RESULTS */}
      {!isBatchMode && selectedFile && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: File Info & Compression Settings */}
          <div className="lg:col-span-6 space-y-5">
            {/* Selected File Card */}
            <div className="bg-[#111118] border border-zinc-800 rounded-3xl p-5 shadow-xl space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
                  Target Document
                </span>
                <button
                  type="button"
                  onClick={() => multiFileInputRef.current?.click()}
                  className="text-xs font-bold text-cyan-400 hover:text-cyan-300 flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Switch to Batch Mode</span>
                </button>
              </div>

              <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-[#0b0b10] border border-zinc-800/80">
                {selectedFile.thumbnail ? (
                  <div className="w-14 h-18 rounded-xl overflow-hidden border border-zinc-700/80 bg-white shrink-0 shadow-xs">
                    <img
                      src={selectedFile.thumbnail}
                      alt="Thumbnail"
                      className="w-full h-full object-contain"
                    />
                  </div>
                ) : (
                  <div className="w-12 h-14 rounded-xl bg-cyan-950/70 border border-cyan-800 text-cyan-400 flex items-center justify-center shrink-0">
                    <FileText className="w-6 h-6" />
                  </div>
                )}

                <div className="flex-1 min-w-0 space-y-1">
                  <h4 className="text-sm font-bold text-white truncate" title={selectedFile.name}>
                    {selectedFile.name}
                  </h4>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                    <span className="font-mono text-zinc-300 font-semibold">
                      {formatFileSize(selectedFile.size)}
                    </span>
                    <span>•</span>
                    <span>{selectedFile.totalPages} {selectedFile.totalPages === 1 ? 'page' : 'pages'}</span>
                    {selectedFile.isDigitallySigned && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                        <Lock className="w-3 h-3" />
                        Digitally Signed (DSC)
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isCompressing}
                  onClick={handleReset}
                  className="px-3 py-1.5 rounded-xl bg-rose-950/60 hover:bg-rose-900/80 border border-rose-800 text-rose-300 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                  title="Remove selected file and select another"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove</span>
                </button>
              </div>

              {selectedFile.isDigitallySigned && (
                <div className="p-3.5 rounded-2xl bg-amber-950/40 border border-amber-500/30 flex items-start gap-3">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div className="text-xs text-amber-200/90 leading-relaxed">
                    <strong className="text-amber-300 font-semibold block mb-0.5">Cryptographic Digital Signature Detected</strong>
                    This PDF contains an official digital signature (DSC / e-Sign). Modifying, recompressing, or re-rendering pages will alter byte ranges and invalidate the signature on government portals. If the receiving authority requires verification of the original signature, do not compress; or plan to re-sign after compression.
                  </div>
                </div>
              )}
            </div>

            {/* Compression Presets & Target Size Card */}
            <div className="bg-[#111118] border border-zinc-800 rounded-3xl p-5 shadow-xl space-y-5">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-cyan-400" />
                  <span>Compression Mode & Presets</span>
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Choose optimization strategy, target upload size limit, or custom precision controls
                </p>
              </div>

              {/* 6 Mode Selector Tabs */}
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1 xs:gap-1.5 bg-[#09090e] p-1.5 rounded-2xl border border-zinc-800/90 text-[11px] xs:text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setSelectedLevel('recommended')}
                  className={`py-2 px-1.5 rounded-xl transition-all text-center cursor-pointer ${
                    selectedLevel === 'recommended'
                      ? 'bg-cyan-600 text-white shadow-xs'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Balanced
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedLevel('high')}
                  className={`py-2 px-1.5 rounded-xl transition-all text-center cursor-pointer ${
                    selectedLevel === 'high'
                      ? 'bg-cyan-600 text-white shadow-xs'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Smallest
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedLevel('lossless')}
                  className={`py-2 px-1.5 rounded-xl transition-all text-center cursor-pointer ${
                    selectedLevel === 'lossless'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-indigo-400 hover:text-indigo-300'
                  }`}
                >
                  Lossless
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedLevel('low')}
                  className={`py-2 px-1.5 rounded-xl transition-all text-center cursor-pointer ${
                    selectedLevel === 'low'
                      ? 'bg-cyan-600 text-white shadow-xs'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Max Quality
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedLevel('target_size')}
                  className={`py-2 px-1.5 rounded-xl transition-all text-center cursor-pointer ${
                    selectedLevel === 'target_size'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-emerald-400 hover:text-emerald-300'
                  }`}
                >
                  Target Size
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedLevel('custom')}
                  className={`py-2 px-1.5 rounded-xl transition-all text-center cursor-pointer ${
                    selectedLevel === 'custom'
                      ? 'bg-purple-600 text-white shadow-xs'
                      : 'text-purple-400 hover:text-purple-300'
                  }`}
                >
                  Custom
                </button>
              </div>

              {/* Mode 1: Recommended */}
              {selectedLevel === 'recommended' && (
                <div className="p-4 rounded-2xl bg-cyan-950/20 border border-cyan-800/40 text-xs text-zinc-300 leading-relaxed space-y-1.5">
                  <div className="font-bold text-cyan-300 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" />
                    Recommended Preset (Standard 40%–75% reduction)
                  </div>
                  <p className="text-zinc-400">
                    Preserves crisp text readability, typography, and embedded signatures with balanced JPEG re-encoding. Ideal for invoices, contracts, and presentations.
                  </p>
                </div>
              )}

              {/* Mode 2: High Compression */}
              {selectedLevel === 'high' && (
                <div className="p-4 rounded-2xl bg-blue-950/20 border border-blue-800/40 text-xs text-zinc-300 leading-relaxed space-y-1.5">
                  <div className="font-bold text-blue-300 flex items-center gap-1.5">
                    <Minimize2 className="w-4 h-4" />
                    High Compression (Maximum Size Reduction)
                  </div>
                  <p className="text-zinc-400">
                    Aggressive size reduction (~50%–85% reduction) downscaling pages for email attachments and portal upload limits under 1–2 MB.
                  </p>
                </div>
              )}

              {/* Mode 3: Pure Lossless Vector Stream Optimization */}
              {selectedLevel === 'lossless' && (
                <div className="p-4 rounded-2xl bg-indigo-950/30 border border-indigo-800/60 text-xs text-zinc-300 leading-relaxed space-y-1.5">
                  <div className="font-bold text-indigo-300 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" />
                    100% Lossless Vector Stream Compression (0% Visual Degradation)
                  </div>
                  <p className="text-zinc-400">
                    Compacts cross-reference streams, removes redundant object duplicates, and strips tracking metadata without modifying text or vector sharpness.
                  </p>
                </div>
              )}

              {/* Mode 4: Low Compression */}
              {selectedLevel === 'low' && (
                <div className="p-4 rounded-2xl bg-zinc-900/40 border border-zinc-800 text-xs text-zinc-300 leading-relaxed space-y-1.5">
                  <div className="font-bold text-zinc-300 flex items-center gap-1.5">
                    <Eye className="w-4 h-4" />
                    Low Compression (Maximum Visual Fidelity)
                  </div>
                  <p className="text-zinc-400">
                    Retains high 110+ DPI resolution and high-quality stream compression. Best for portfolios, graphics, and printable documents.
                  </p>
                </div>
              )}

              {/* Mode 5: Target File Size */}
              {selectedLevel === 'target_size' && (
                <div className="p-4 rounded-2xl bg-emerald-950/20 border border-emerald-800/50 space-y-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-emerald-300 flex items-center gap-1.5">
                      <Zap className="w-4 h-4" />
                      Compress to Target File Limit
                    </span>
                    <span className="font-mono text-emerald-400 font-extrabold text-sm">
                      Under {targetSizeKb >= 1000 ? `${(targetSizeKb / 1024).toFixed(1)} MB` : `${targetSizeKb} KB`}
                    </span>
                  </div>

                  {/* Target Chips */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {[
                      { kb: 50, label: '< 50 KB (Passport/ID)' },
                      { kb: 100, label: '< 100 KB (Gov/UPSC)' },
                      { kb: 200, label: '< 200 KB (Job Form)' },
                      { kb: 500, label: '< 500 KB (Email/Fast)' },
                      { kb: 1024, label: '< 1 MB (Standard)' },
                      { kb: 2048, label: '< 2 MB (Legal/Court)' },
                    ].map(({ kb, label }) => (
                      <button
                        key={kb}
                        type="button"
                        onClick={() => setTargetSizeKb(kb)}
                        className={`py-2 px-2.5 rounded-xl text-xs font-bold transition-all border cursor-pointer text-left ${
                          targetSizeKb === kb
                            ? 'bg-emerald-600 text-white border-emerald-400 shadow-sm'
                            : 'bg-zinc-900 text-zinc-300 border-zinc-700 hover:border-zinc-600'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {/* Custom Target Input */}
                  <div className="flex items-center gap-2 pt-1">
                    <span className="text-xs text-zinc-400">Or specify custom limit:</span>
                    <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-700 rounded-xl px-2.5 py-1">
                      <input
                        type="number"
                        min={10}
                        max={50000}
                        value={targetSizeKb}
                        onChange={(e) => setTargetSizeKb(Math.max(10, Number(e.target.value)))}
                        className="w-16 bg-transparent text-white font-mono text-xs focus:outline-hidden text-right"
                      />
                      <span className="text-xs text-zinc-400">KB</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Mode 6: Custom Quality & DPI */}
              {selectedLevel === 'custom' && (
                <div className="p-4 rounded-2xl bg-purple-950/20 border border-purple-800/50 space-y-4">
                  {/* Quality Slider */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-purple-300">JPEG Quality Level</span>
                      <span className="text-purple-400 font-mono text-sm">{customQuality}%</span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={95}
                      step={1}
                      value={customQuality}
                      onChange={(e) => setCustomQuality(Number(e.target.value))}
                      className="w-full accent-purple-400 cursor-pointer h-2 bg-zinc-800 rounded-lg"
                    />
                    <div className="flex items-center justify-between text-[10px] text-zinc-400 font-medium">
                      <span>Smaller (10%)</span>
                      <span>Balanced (65%)</span>
                      <span>High Detail (95%)</span>
                    </div>
                  </div>

                  {/* DPI Resolution Presets */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-purple-300">Rendering Resolution</span>
                      <span className="text-zinc-300 font-mono text-xs">{customDpi} DPI</span>
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {[72, 96, 150, 200].map((dpi) => (
                        <button
                          key={dpi}
                          type="button"
                          onClick={() => setCustomDpi(dpi)}
                          className={`py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                            customDpi === dpi
                              ? 'bg-purple-600 text-white border-purple-400'
                              : 'bg-zinc-900 text-zinc-300 border-zinc-700'
                          }`}
                        >
                          {dpi} DPI
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Advanced Privacy & Filtering Toggles */}
              <div className="p-4 rounded-2xl bg-[#09090e] border border-zinc-800/90 space-y-3">
                <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block">
                  Optimization & Privacy Filters
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Grayscale Toggle */}
                  <label className="flex items-center justify-between p-2.5 rounded-xl bg-zinc-900/80 border border-zinc-800 hover:border-zinc-700 cursor-pointer transition-colors">
                    <div className="flex items-center gap-2">
                      <Moon className="w-3.5 h-3.5 text-zinc-400" />
                      <div>
                        <span className="text-xs font-bold text-white block">Grayscale Scans</span>
                        <span className="text-[10px] text-zinc-400 block">-40% extra size reduction</span>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={grayscale}
                      onChange={(e) => setGrayscale(e.target.checked)}
                      className="w-4 h-4 rounded-md accent-cyan-500 cursor-pointer"
                    />
                  </label>

                  {/* Metadata Scrubbing */}
                  <label className="flex items-center justify-between p-2.5 rounded-xl bg-zinc-900/80 border border-zinc-800 hover:border-zinc-700 cursor-pointer transition-colors">
                    <div className="flex items-center gap-2">
                       <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                       <div>
                         <span className="text-xs font-bold text-white block">Sanitize Metadata</span>
                         <span className="text-[10px] text-emerald-400/90 block">Strip Authors &amp; GPS Info</span>
                       </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={stripMetadata}
                      onChange={(e) => setStripMetadata(e.target.checked)}
                      className="w-4 h-4 rounded-md accent-emerald-500 cursor-pointer"
                    />
                  </label>
                </div>
              </div>

              {/* Action Button */}
              <div className="pt-1">
                <button
                  type="button"
                  disabled={isCompressing}
                  onClick={handleCompress}
                  className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 hover:from-cyan-400 hover:to-blue-500 text-white font-black text-sm shadow-xl shadow-cyan-500/25 active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isCompressing ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Compressing Document...</span>
                    </>
                  ) : (
                    <>
                      <Minimize2 className="w-4 h-4" />
                      <span>Compress PDF Now</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Compression Progress & Result Cards */}
          <div className="lg:col-span-6 space-y-5">
            {/* IN-PROGRESS STATE */}
            {isCompressing && progress && (
              <div className="bg-[#111118] border border-zinc-800 rounded-3xl p-6 shadow-xl space-y-5 animate-in fade-in">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-cyan-950 text-cyan-400 border border-cyan-800 flex items-center justify-center">
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-white">Compressing PDF...</h4>
                      <p className="text-xs text-zinc-400">Processing pages and encoding streams</p>
                    </div>
                  </div>
                  <span className="text-base font-black font-mono text-cyan-400">
                    {progress.percent}%
                  </span>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1.5">
                  <div className="w-full bg-zinc-900 rounded-full h-2.5 overflow-hidden border border-zinc-800">
                    <div
                      className="bg-gradient-to-r from-cyan-500 to-blue-600 h-full rounded-full transition-all duration-200"
                      style={{ width: `${progress.percent}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-zinc-400">
                    <span>{progress.message}</span>
                    <span>
                      Page {progress.currentPage} of {progress.totalPages}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* RESULTS VIEW */}
            {compressionResult && !isCompressing && (
              <div
                id="compression-result-card"
                data-result-area="true"
                className="bg-[#111118] border border-zinc-800 rounded-3xl p-6 shadow-xl space-y-6 animate-in fade-in zoom-in-98"
              >
                {/* Result Header */}
                <div className="flex items-center justify-between pb-4 border-b border-zinc-800 flex-wrap gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-2xl bg-emerald-950/80 text-emerald-400 border border-emerald-800/80 flex items-center justify-center">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-white">Compression Complete</h3>
                      <p className="text-xs text-zinc-400">
                        Processed in {(compressionResult.durationMs / 1000).toFixed(1)} seconds
                      </p>
                    </div>
                  </div>

                  {compressionResult.isAlreadyOptimized ? (
                    <span className="px-3 py-1 rounded-full text-xs font-bold bg-cyan-950 text-cyan-300 border border-cyan-800">
                      Already Optimal Size
                    </span>
                  ) : (
                    <span className="px-3 py-1 rounded-full text-xs font-black bg-emerald-950 text-emerald-300 border border-emerald-800">
                      -{compressionResult.reductionPercentage}% Smaller
                    </span>
                  )}
                </div>

                {/* Notice if already optimized */}
                {compressionResult.isAlreadyOptimized && (
                  <div className="p-3.5 rounded-2xl bg-cyan-950/30 border border-cyan-800 text-xs text-cyan-300 leading-relaxed">
                    💡 This document's vector text and streams were already highly compact. We optimized internal object tables and preserved full vector sharpness without bloating file size.
                  </div>
                )}

                {/* 4 Metric Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3.5 bg-[#0d0d14] rounded-2xl border border-zinc-800/90 text-center">
                    <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">
                      Original
                    </span>
                    <span className="text-sm sm:text-base font-extrabold font-mono text-zinc-300">
                      {formatFileSize(compressionResult.originalSize)}
                    </span>
                  </div>

                  <div className="p-3.5 bg-[#0d0d14] rounded-2xl border border-zinc-800/90 text-center">
                    <span className="text-[10px] font-bold text-cyan-400 uppercase tracking-wider block mb-1">
                      Compressed
                    </span>
                    <span className="text-sm sm:text-base font-extrabold font-mono text-cyan-300">
                      {formatFileSize(compressionResult.compressedSize)}
                    </span>
                  </div>

                  <div className="p-3.5 bg-[#0d0d14] rounded-2xl border border-zinc-800/90 text-center">
                    <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider block mb-1">
                      Space Saved
                    </span>
                    <span className="text-sm sm:text-base font-extrabold font-mono text-emerald-300">
                      {formatFileSize(compressionResult.savedBytes)}
                    </span>
                  </div>

                  <div className="p-3.5 bg-emerald-950/40 rounded-2xl border border-emerald-800/80 text-center">
                    <span className="text-[10px] font-bold text-emerald-300 uppercase tracking-wider block mb-1">
                      Reduction
                    </span>
                    <span className="text-sm sm:text-base font-black font-mono text-emerald-400">
                      {compressionResult.reductionPercentage}%
                    </span>
                  </div>
                </div>

                {/* INTERACTIVE BEFORE/AFTER SPLIT COMPARISON INSPECTOR */}
                {compressionResult.originalPagePreviews &&
                  compressionResult.compressedPagePreviews &&
                  compressionResult.originalPagePreviews.length > 0 && (
                    <div className="p-4 rounded-3xl bg-[#09090e] border border-zinc-800/90 space-y-3.5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-800/80 pb-3">
                        <div className="flex items-center gap-2">
                          <Eye className="w-4 h-4 text-cyan-400" />
                          <span className="text-xs font-bold text-white">
                            Interactive Visual Quality Inspector
                          </span>
                        </div>

                        {/* Mode & Zoom Controls */}
                        <div className="flex items-center gap-2 flex-wrap">
                          {/* Page Stepper */}
                          {compressionResult.originalPagePreviews.length > 1 && (
                            <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded-xl px-2 py-1 text-xs text-zinc-300 font-semibold">
                              <button
                                type="button"
                                disabled={inspectPageIndex === 0}
                                onClick={() => setInspectPageIndex((i) => Math.max(0, i - 1))}
                                className="p-0.5 hover:text-white disabled:opacity-30 cursor-pointer"
                              >
                                <ChevronLeft className="w-3.5 h-3.5" />
                              </button>
                              <span className="text-[11px] font-mono">
                                {inspectPageIndex + 1}/{compressionResult.originalPagePreviews.length}
                              </span>
                              <button
                                type="button"
                                disabled={inspectPageIndex >= compressionResult.originalPagePreviews.length - 1}
                                onClick={() =>
                                  setInspectPageIndex((i) =>
                                    Math.min(compressionResult.originalPagePreviews!.length - 1, i + 1)
                                  )
                                }
                                className="p-0.5 hover:text-white disabled:opacity-30 cursor-pointer"
                              >
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}

                          {/* Split vs Side-by-Side Toggle */}
                          <div className="flex items-center bg-zinc-900 border border-zinc-800 rounded-xl p-0.5">
                            <button
                              type="button"
                              onClick={() => setCompareMode('split')}
                              className={`p-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                compareMode === 'split' ? 'bg-cyan-600 text-white shadow-xs' : 'text-zinc-400 hover:text-white'
                              }`}
                              title="Split Screen Slider"
                            >
                              <Split className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setCompareMode('side-by-side')}
                              className={`p-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                compareMode === 'side-by-side' ? 'bg-cyan-600 text-white shadow-xs' : 'text-zinc-400 hover:text-white'
                              }`}
                              title="Side-by-Side View"
                            >
                              <Columns className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {/* Zoom Presets */}
                          <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded-xl px-2 py-1 text-xs">
                            <button
                              type="button"
                              onClick={() => setInspectZoom((z) => Math.max(75, z - 25))}
                              className="text-zinc-400 hover:text-white cursor-pointer"
                              title="Zoom Out"
                            >
                              <ZoomOut className="w-3.5 h-3.5" />
                            </button>
                            <span className="font-mono text-[11px] text-zinc-300 w-9 text-center">{inspectZoom}%</span>
                            <button
                              type="button"
                              onClick={() => setInspectZoom((z) => Math.min(200, z + 25))}
                              className="text-zinc-400 hover:text-white cursor-pointer"
                              title="Zoom In"
                            >
                              <ZoomIn className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Comparison Screen Container */}
                      {compareMode === 'split' ? (
                        <div
                          ref={splitContainerRef}
                          onMouseDown={() => setIsDraggingSplit(true)}
                          onMouseUp={() => setIsDraggingSplit(false)}
                          onMouseMove={(e) => {
                            if (isDraggingSplit || e.buttons === 1) {
                              handleSliderMove(e.clientX);
                            }
                          }}
                          onTouchMove={(e) => {
                            if (e.touches[0]) {
                              handleSliderMove(e.touches[0].clientX);
                            }
                          }}
                          className="relative h-64 sm:h-80 rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-800 cursor-ew-resize select-none flex items-center justify-center"
                        >
                          {/* Original Image (Left/Bottom Layer) */}
                          <div className="absolute inset-0 flex items-center justify-center overflow-hidden">
                            <img
                              src={compressionResult.originalPagePreviews[inspectPageIndex] || selectedFile.thumbnail}
                              alt="Original Uncompressed"
                              className="max-h-full object-contain pointer-events-none transition-transform duration-100"
                              style={{ transform: `scale(${inspectZoom / 100})` }}
                            />
                            <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-black/75 border border-zinc-700/80 text-[10px] font-black text-zinc-200">
                              Original ({formatFileSize(compressionResult.originalSize)})
                            </div>
                          </div>

                          {/* Compressed Image (Right/Top Layer Clipped) */}
                          <div
                            className="absolute inset-0 overflow-hidden"
                            style={{ clipPath: `inset(0 0 0 ${splitSliderPos}%)` }}
                          >
                            <div className="absolute inset-0 flex items-center justify-center">
                              <img
                                src={compressionResult.compressedPagePreviews[inspectPageIndex] || compressionResult.originalPagePreviews[inspectPageIndex]}
                                alt="Compressed"
                                className="max-h-full object-contain pointer-events-none transition-transform duration-100"
                                style={{ transform: `scale(${inspectZoom / 100})` }}
                              />
                            </div>
                            <div className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-emerald-950/90 border border-emerald-700/80 text-[10px] font-black text-emerald-300">
                              Compressed ({formatFileSize(compressionResult.compressedSize)})
                            </div>
                          </div>

                          {/* Split Divider Handle */}
                          <div
                            className="absolute top-0 bottom-0 w-0.5 bg-cyan-400 shadow-[0_0_12px_rgba(6,182,212,0.9)] z-20 flex items-center justify-center pointer-events-none"
                            style={{ left: `${splitSliderPos}%` }}
                          >
                            <div className="w-7 h-7 rounded-full bg-cyan-500 text-black flex items-center justify-center shadow-lg border-2 border-white text-[10px] font-black">
                              ↔
                            </div>
                          </div>
                        </div>
                      ) : (
                        /* Side-by-Side Mode */
                        <div className="grid grid-cols-2 gap-3 h-64 sm:h-80">
                          {/* Original Side */}
                          <div className="relative rounded-2xl bg-zinc-950 border border-zinc-800 p-2 flex items-center justify-center overflow-hidden">
                            <img
                              src={compressionResult.originalPagePreviews[inspectPageIndex] || selectedFile.thumbnail}
                              alt="Original"
                              className="max-h-full object-contain pointer-events-none"
                              style={{ transform: `scale(${inspectZoom / 100})` }}
                            />
                            <div className="absolute top-2 left-2 px-2 py-0.5 rounded-lg bg-black/80 border border-zinc-700 text-[10px] font-bold text-zinc-300">
                              Original
                            </div>
                          </div>

                          {/* Compressed Side */}
                          <div className="relative rounded-2xl bg-zinc-950 border border-emerald-900/50 p-2 flex items-center justify-center overflow-hidden">
                            <img
                              src={compressionResult.compressedPagePreviews[inspectPageIndex] || compressionResult.originalPagePreviews[inspectPageIndex]}
                              alt="Compressed"
                              className="max-h-full object-contain pointer-events-none"
                              style={{ transform: `scale(${inspectZoom / 100})` }}
                            />
                            <div className="absolute top-2 right-2 px-2 py-0.5 rounded-lg bg-emerald-950/90 border border-emerald-700 text-[10px] font-bold text-emerald-300">
                              Compressed (-{compressionResult.reductionPercentage}%)
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                {/* Primary Actions */}
                <div className="space-y-3 pt-2">
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-600 hover:from-emerald-400 hover:to-cyan-500 text-white font-black text-sm shadow-xl shadow-emerald-500/20 active:scale-[0.99] transition-all flex items-center justify-center gap-2.5 cursor-pointer"
                  >
                    <Download className="w-5 h-5" />
                    <span>Download Compressed PDF</span>
                  </button>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setIsPreviewOpen(true)}
                      className="py-2.5 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                    >
                      <Eye className="w-3.5 h-3.5 text-cyan-400" />
                      <span>Full Preview</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleOpenInSignAndFill}
                      className="py-2.5 px-3 rounded-xl bg-cyan-950/50 hover:bg-cyan-900/60 text-cyan-200 border border-cyan-800/80 text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                    >
                      <PenTool className="w-3.5 h-3.5 text-cyan-400" />
                      <span>Sign & Fill PDF</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleReset}
                      className="py-2.5 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-zinc-400" />
                      <span>Compress Another</span>
                    </button>
                  </div>
                </div>

                {/* Quick Re-compress suggestion */}
                {selectedLevel !== 'high' && !compressionResult.isAlreadyOptimized && (
                  <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between text-xs text-zinc-400">
                    <span>Need an even smaller file?</span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedLevel('high');
                        setTimeout(handleCompress, 50);
                      }}
                      className="text-cyan-400 hover:text-cyan-300 font-bold underline cursor-pointer"
                    >
                      Try High Compression
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* INITIAL EMPTY STATE (Before compressing) */}
            {!compressionResult && !isCompressing && (
              <div className="bg-[#111118] border border-zinc-800 rounded-3xl p-6 shadow-xl space-y-4 text-center">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-cyan-950/60 border border-cyan-800/60 text-cyan-400 flex items-center justify-center">
                  <Gauge className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-white">Ready for Instant Compression</h4>
                <p className="text-xs text-zinc-400 max-w-sm mx-auto leading-relaxed">
                  Click <strong className="text-white">“Compress PDF Now”</strong> on the left to reduce file size with live progress.
                </p>
                <div className="pt-2 flex items-center justify-center gap-2 text-[11px] text-zinc-500">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>100% Client-Side Privacy Guaranteed</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mobile Sticky Thumb-Zone Action Bar for PDF Compressor */}
      {selectedFile && !isBatchMode && (
        <div className="fixed bottom-0 left-0 right-0 z-40 lg:hidden bg-white/85 dark:bg-[#111119]/90 backdrop-blur-xl border-t border-slate-200/90 dark:border-zinc-800/90 shadow-[0_-4px_20px_rgba(0,0,0,0.08)] dark:shadow-[0_-4px_24px_rgba(0,0,0,0.5)] px-4 pt-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] transition-transform duration-200">
          <div className="flex items-center justify-between gap-3 max-w-lg mx-auto">
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-slate-900 dark:text-white truncate">
                {selectedFile.name}
              </p>
              <p className="text-[10px] text-zinc-500 dark:text-zinc-400 font-semibold">
                {compressionResult ? (
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                    -{compressionResult.reductionPercentage}% saved ({formatFileSize(compressionResult.compressedSize)})
                  </span>
                ) : (
                  <span>{formatFileSize(selectedFile.size)} • {selectedFile.totalPages} pages</span>
                )}
              </p>
            </div>
            <div className="shrink-0">
              {compressionResult ? (
                <button
                  type="button"
                  onClick={handleDownload}
                  className="px-4 py-2.5 text-xs font-black text-white bg-emerald-600 active:scale-95 rounded-xl shadow-md shadow-emerald-600/30 flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isCompressing}
                  onClick={handleCompress}
                  className="px-4 py-2.5 text-xs font-black text-white bg-blue-600 active:scale-95 rounded-xl shadow-md shadow-blue-600/30 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isCompressing ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Compressing...</span>
                    </>
                  ) : (
                    <>
                      <Minimize2 className="w-3.5 h-3.5" />
                      <span>Compress</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Interactive Document Preview Modal */}
      {isPreviewOpen && compressionResult && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Compressed Document Preview"
          className="fixed inset-0 z-[9999] bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-backdrop-in"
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
            if (e.target === e.currentTarget) setIsPreviewOpen(false);
          }}
        >
          <div
            className="bg-[#101018] border border-zinc-800 rounded-3xl w-full max-w-4xl h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-modal-in"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="p-4 border-b border-zinc-800 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-cyan-950 text-cyan-400 flex items-center justify-center border border-cyan-800">
                  <Eye className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white truncate max-w-xs sm:max-w-md">
                    Compressed Document Preview
                  </h3>
                  <p className="text-xs text-zinc-400">
                    {formatFileSize(compressionResult.compressedSize)} • -{compressionResult.reductionPercentage}% reduced
                  </p>
                </div>
              </div>

              {/* Preview Controls */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewZoom((z) => Math.max(50, z - 15))}
                  className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-300 hover:text-white cursor-pointer"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="text-xs font-mono text-zinc-300 w-12 text-center">{previewZoom}%</span>
                <button
                  type="button"
                  onClick={() => setPreviewZoom((z) => Math.min(200, z + 15))}
                  className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-300 hover:text-white cursor-pointer"
                  title="Zoom In"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={handleDownload}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 ml-2 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsPreviewOpen(false)}
                  className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer ml-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Body / Embedded PDF View */}
            <div className="flex-1 bg-zinc-950 p-4 overflow-auto flex items-center justify-center">
              <iframe
                src={`${compressionResult.blobUrl}#toolbar=0`}
                title="Compressed PDF Preview"
                className="w-full h-full rounded-xl border border-zinc-800 bg-white"
                style={{ transform: `scale(${previewZoom / 100})`, transformOrigin: 'top center' }}
              />
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
