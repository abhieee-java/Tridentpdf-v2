import React, { useState, useRef, useEffect } from 'react';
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
import { GlassActionButton, GlassButton, GlassButtonGroup, GlassButtonGroupItem, GlassButtonGroupText, GlassTabs } from '@/components/liquid-glass';
import { GlassDialog, GlassDialogClose, GlassDialogContent, GlassDialogDescription, GlassDialogFooter, GlassDialogTitle } from '@/components/liquid-glass/glass-dialog';
import { GlassInput } from '@/components/liquid-glass/glass-input';
import { RangeSlider } from '@/components/liquid-glass/controls/RangeSlider';
import { Switch } from '@/components/liquid-glass/controls/Switch';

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
      const pwd = passwordPrompt.inputVal;
      const quick = await inspectPdfQuickly(passwordPrompt.fileBytes, true, pwd);
      const unlockedDoc = {
        name: passwordPrompt.fileName,
        size: passwordPrompt.fileSize,
        bytes: quick.pdfBytes,
        totalPages: quick.totalPages,
        thumbnail: quick.firstPageThumbnail,
        isDigitallySigned: quick.isDigitallySigned,
      };
      setSelectedFile(unlockedDoc);
      setUnlockedPassword(pwd);
      setPasswordPrompt(null);
      // Immediately run compression since user clicked "Unlock & Compress"
      setTimeout(() => {
        handleCompress(undefined, unlockedDoc, pwd);
      }, 50);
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
  const handleCompress = async (
    overrideLevel?: CompressionLevel,
    overrideFile?: typeof selectedFile,
    overridePassword?: string
  ) => {
    const fileToCompress = overrideFile ?? selectedFile;
    if (!fileToCompress || isCompressing) return;

    const levelToUse = overrideLevel ?? selectedLevel;
    const pwdToUse = overridePassword ?? unlockedPassword;

    setIsCompressing(true);
    setErrorMessage(null);
    setProgress({
      phase: 'init',
      currentPage: 0,
      totalPages: fileToCompress.totalPages,
      percent: 5,
      message: 'Preparing document for high-speed compression...',
    });

    try {
      const options: CompressionOptions = {
        level: levelToUse,
        targetSizeKb: levelToUse === 'target_size' ? targetSizeKb : undefined,
        customQuality: levelToUse === 'custom' ? customQuality : undefined,
        customDpi: levelToUse === 'custom' ? customDpi : undefined,
        grayscale,
        stripMetadata,
        password: pwdToUse,
      };

      const result = await compressPdfDocument(
        fileToCompress.bytes,
        levelToUse,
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
      if (err?.isPasswordProtected || err?.message?.includes('PASSWORD_REQUIRED')) {
        setPasswordPrompt({
          isOpen: true,
          fileBytes: fileToCompress.bytes,
          fileName: fileToCompress.name,
          fileSize: fileToCompress.size,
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 xs:p-5 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.08] dark:border-white/[0.10]">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.08] text-[#0A84FF] flex items-center justify-center shrink-0">
            <Minimize2 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-semibold text-[#1D1D1F] dark:text-white tracking-tight">
                Make a PDF smaller
              </h2>
              <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-300 border border-black/[0.08] dark:border-white/[0.08]">
                Browser-based • Anti-bloat guaranteed
              </span>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Choose a smaller file size for sharing, or keep text and images at their original quality.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto flex-wrap w-full sm:w-auto justify-end">
          <GlassButton
            type="button"
            material="tinted"
            size="sm"
            onClick={() => onSwitchTool('compress-jpg')}
            icon={<Minimize2 className="w-3.5 h-3.5" />}
            className="text-xs font-semibold text-amber-600 dark:text-amber-300 hover:text-amber-700 dark:hover:text-amber-200 bg-amber-500/10 dark:bg-amber-500/15"
          >
            Compress JPG
          </GlassButton>
        </div>
      </div>

      {/* Error Notice */}
      {errorMessage && (
        <div className="p-4 bg-rose-500/10 border border-rose-500/25 text-rose-800 dark:text-rose-200 text-xs rounded-2xl flex items-start gap-3 animate-in fade-in shadow-xs">
          <AlertTriangle className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0 mt-0.5" />
          <div className="flex-1 space-y-1.5">
            <span className="font-bold block">Validation Notice</span>
            <p>{errorMessage}</p>
            {errorMessage.includes('Lossless compression') && (
              <button
                type="button"
                onClick={() => {
                  setSelectedLevel('lossless');
                  setErrorMessage(null);
                  setTimeout(() => handleCompress('lossless'), 50);
                }}
                className="mt-1 px-3 py-1.5 rounded-lg bg-[#0A84FF] hover:bg-[#1E8EFF] text-white font-semibold cursor-pointer text-xs flex items-center gap-1.5"
              >
                Switch to Lossless & Compress Now
              </button>
            )}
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
      <GlassDialog
        open={Boolean(passwordPrompt?.isOpen)}
        onOpenChange={(open) => {
          if (!open) setPasswordPrompt(null);
        }}
      >
        <GlassDialogContent className="w-[min(28rem,calc(100%-2rem))] text-[#1D1D1F] dark:text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-500 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <GlassDialogTitle className="text-[#1D1D1F] dark:text-white">Password Protected PDF</GlassDialogTitle>
              <GlassDialogDescription className="mt-0.5 text-zinc-500 dark:text-zinc-400 truncate max-w-xs opacity-100">
                {passwordPrompt?.fileName}
              </GlassDialogDescription>
            </div>
          </div>

          <p className="text-xs text-zinc-300 leading-relaxed">
            This document is encrypted. Enter the password to unlock and compress it 100% locally in your browser.
          </p>

          <div className="space-y-1.5">
            <GlassInput
              type="password"
              size="md"
              material="tinted"
              aria-label="Document password"
              placeholder="Enter document password"
              value={passwordPrompt?.inputVal ?? ''}
              onValueChange={(val) =>
                setPasswordPrompt((prev) => (prev ? { ...prev, inputVal: val, error: undefined } : null))
              }
              onKeyDown={(e) => e.key === 'Enter' && handleUnlockAndLoad()}
              className="w-full bg-white/[0.06] text-white"
              autoFocus
            />
            {passwordPrompt?.error && (
              <p className="text-[11px] text-rose-400 font-medium">{passwordPrompt.error}</p>
            )}
          </div>

          <GlassDialogFooter>
            <GlassDialogClose variant="quiet" onClick={() => setPasswordPrompt(null)}>
              Cancel
            </GlassDialogClose>
            <GlassButton
              type="button"
              material="tinted"
              size="lg"
              onClick={handleUnlockAndLoad}
              icon={<Unlock className="w-4 h-4" />}
              className="text-white bg-[#0A84FF] hover:bg-[#1E8EFF] font-semibold"
            >
              Unlock & Compress
            </GlassButton>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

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
            className={`cursor-pointer border border-dashed rounded-3xl p-8 sm:p-12 text-center transition-all group ${
              isDragging
                ? 'border-[#0A84FF]/70 bg-[#0A84FF]/10 scale-[1.01]'
                : 'border-black/[0.12] dark:border-white/[0.16] hover:border-[#0A84FF]/50 bg-white dark:bg-[#1C1C1E] hover:bg-zinc-50 dark:hover:bg-[#222225]'
            }`}
          >
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.08] text-[#0A84FF] flex items-center justify-center group-hover:scale-105 transition-transform">
              <Upload className="w-8 h-8" />
            </div>

            <h3 className="text-base sm:text-lg font-semibold text-[#1D1D1F] dark:text-white mb-1.5">
              Drop a PDF here
            </h3>

            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 max-w-md mx-auto leading-relaxed">
              Reduce file size for email or uploads.
            </p>

            <div className="mt-6 flex items-center justify-center gap-3 flex-wrap">
              <GlassButton
                type="button"
                material="tinted"
                size="md"
                onClick={(e) => {
                  e.stopPropagation();
                  fileInputRef.current?.click();
                }}
                icon={<HardDrive className="w-3.5 h-3.5" />}
                className="bg-[#0A84FF] hover:bg-[#1E8EFF] text-white font-semibold text-xs"
              >
                Select Single PDF
              </GlassButton>

              <GlassButton
                type="button"
                material="tinted"
                size="md"
                onClick={(e) => {
                  e.stopPropagation();
                  multiFileInputRef.current?.click();
                }}
                icon={<Archive className="w-3.5 h-3.5 text-[#0A84FF]" />}
                className="bg-white/[0.08] hover:bg-white/[0.12] text-zinc-200 font-semibold text-xs"
              >
                Batch Multiple PDFs
              </GlassButton>
            </div>

            <div className="mt-6 pt-6 border-t border-white/[0.08] flex items-center justify-center gap-4 text-[11px] text-zinc-500 flex-wrap">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                Browser-based compression
              </span>
              <span>•</span>
              <span className="flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-[#0A84FF]" />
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
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.08] text-[#0A84FF] flex items-center justify-center">
                <Archive className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#1D1D1F] dark:text-white flex items-center gap-2">
                  <span>Batch PDF Queue</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-black/[0.04] dark:bg-white/[0.08] text-zinc-700 dark:text-zinc-200 border border-black/[0.08] dark:border-white/[0.10]">
                    {batchQueue.length} files
                  </span>
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Total input: <strong className="text-zinc-700 dark:text-zinc-200">{formatFileSize(batchOriginalBytes)}</strong>
                  {batchCompletedCount > 0 && (
                    <> • Reduced to <strong className="text-emerald-600 dark:text-emerald-300">{formatFileSize(batchCompressedBytes)}</strong> (-{batchReductionPercent}%)</>
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto flex-wrap">
              <GlassButton
                type="button"
                material="tinted"
                size="sm"
                onClick={() => multiFileInputRef.current?.click()}
                icon={<Plus className="w-3.5 h-3.5" />}
                className="bg-white/[0.08] hover:bg-white/[0.12] text-xs font-semibold text-zinc-200"
              >
                Add More PDFs
              </GlassButton>
              <GlassButton
                type="button"
                material="tinted"
                size="sm"
                onClick={handleReset}
                icon={<Trash2 className="w-3.5 h-3.5" />}
                className="bg-rose-500/15 hover:bg-rose-500/25 text-xs font-semibold text-rose-300"
              >
                Clear All
              </GlassButton>
            </div>
          </div>

          {/* Batch Settings Bar & Action */}
          <div className="p-5 rounded-2xl bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h4 className="text-sm font-semibold text-[#1D1D1F] dark:text-white flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-[#0A84FF]" />
                  <span>Compression Preset for All Files</span>
                </h4>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Select how aggressively to compress every document in this batch.
                </p>
              </div>

              {/* Mode Selector */}
              <GlassTabs<CompressionLevel>
                aria-label="Batch compression preset"
                size="sm"
                highlightClassName="bg-[#0071E3] dark:bg-[#0A84FF] text-white"
                value={selectedLevel === 'custom' || selectedLevel === 'target_size' ? 'recommended' : selectedLevel}
                onValueChange={(lvl) => {
                  if (!isBatchCompressing) setSelectedLevel(lvl);
                }}
                options={[
                  { value: 'recommended', label: 'Balanced' },
                  { value: 'high', label: 'Smallest' },
                  { value: 'low', label: 'Max Quality' },
                  { value: 'lossless', label: 'Lossless' },
                ]}
              />
            </div>

            {/* Run Button & ZIP Download */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-white/[0.08]">
              <div className="text-xs text-zinc-400">
                {isBatchCompressing ? (
                  <span className="flex items-center gap-2 text-[#0A84FF]">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>{batchProgressMsg}</span>
                  </span>
                ) : batchCompletedCount === batchQueue.length && batchQueue.length > 0 ? (
                  <span className="flex items-center gap-1.5 text-emerald-400 font-semibold">
                    <CheckCircle2 className="w-4 h-4" />
                    All {batchQueue.length} files compressed successfully!
                  </span>
                ) : (
                  <span>Ready to process {batchQueue.length - batchCompletedCount} pending files</span>
                )}
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <GlassButton
                  type="button"
                  material="tinted"
                  size="md"
                  disabled={isBatchCompressing || batchCompletedCount === batchQueue.length}
                  onClick={handleRunBatchCompression}
                  icon={<Minimize2 className="w-3.5 h-3.5" />}
                  className="flex-1 sm:flex-none bg-[#0A84FF] hover:bg-[#1E8EFF] text-white font-semibold text-xs"
                >
                  Compress All PDFs
                </GlassButton>

                {batchCompletedCount > 0 && (
                  <GlassButton
                    type="button"
                    material="tinted"
                    size="md"
                    onClick={handleDownloadAllZip}
                    icon={<Download className="w-3.5 h-3.5" />}
                    className="flex-1 sm:flex-none bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs"
                  >
                    Download All (ZIP)
                  </GlassButton>
                )}
              </div>
            </div>
          </div>

          {/* Queue Items List */}
          <div className="space-y-2.5">
            {batchQueue.map((item, idx) => (
              <div
                key={item.id}
                className="p-3.5 rounded-xl bg-[#FAFAFC] dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.08] flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-black/[0.04] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] text-zinc-500 dark:text-[#98989D] flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h5 className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate max-w-xs sm:max-w-md">
                      {idx + 1}. {item.name}
                    </h5>
                    <div className="flex items-center gap-2 text-[11px] text-zinc-500 dark:text-[#98989D] mt-0.5 tabular-nums">
                      <span>Original: {formatFileSize(item.size)}</span>
                      {item.result && (
                        <>
                          <span>•</span>
                          <span className="text-emerald-400 font-semibold">
                            Compressed: {formatFileSize(item.result.compressedSize)} (-{item.result.reductionPercentage}%)
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {item.status === 'compressing' && (
                    <span className="text-xs text-[#0A84FF] flex items-center gap-1.5 font-medium">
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
                      className="px-3 py-1.5 rounded-lg bg-emerald-500/12 border border-emerald-500/25 text-emerald-300 text-xs font-semibold hover:bg-emerald-500/20 flex items-center gap-1 cursor-pointer active:scale-95"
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
            <div className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
                  Target Document
                </span>
                <GlassButton
                  type="button"
                  material="tinted"
                  size="sm"
                  onClick={() => multiFileInputRef.current?.click()}
                  icon={<Plus className="w-3 h-3" />}
                  className="text-xs font-semibold text-[#0A84FF] hover:text-[#0A84FF]"
                >
                  Switch to Batch Mode
                </GlassButton>
              </div>

              <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-[#FAFAFC] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08]">
                {selectedFile.thumbnail ? (
                  <div className="w-14 h-18 rounded-xl overflow-hidden border border-black/[0.08] dark:border-white/[0.12] bg-white shrink-0">
                    <img
                      src={selectedFile.thumbnail}
                      alt="Thumbnail"
                      className="w-full h-full object-contain"
                    />
                  </div>
                ) : (
                  <div className="w-12 h-14 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.08] text-[#0A84FF] flex items-center justify-center shrink-0">
                    <FileText className="w-6 h-6" />
                  </div>
                )}

                <div className="flex-1 min-w-0 space-y-1">
                  <h4 className="text-sm font-semibold text-[#1D1D1F] dark:text-white truncate" title={selectedFile.name}>
                    {selectedFile.name}
                  </h4>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                    <span className="font-mono text-zinc-700 dark:text-zinc-300 font-semibold">
                      {formatFileSize(selectedFile.size)}
                    </span>
                    <span>•</span>
                    <span>{selectedFile.totalPages} {selectedFile.totalPages === 1 ? 'page' : 'pages'}</span>
                    {selectedFile.isDigitallySigned && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                        <Lock className="w-3 h-3" />
                        Digitally Signed (DSC)
                      </span>
                    )}
                  </div>
                </div>

                <GlassButton
                  type="button"
                  material="tinted"
                  size="sm"
                  disabled={isCompressing}
                  onClick={handleReset}
                  icon={<Trash2 className="w-3.5 h-3.5" />}
                  className="bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-xs font-semibold shrink-0"
                  title="Remove selected file and select another"
                >
                  Remove
                </GlassButton>
              </div>

              {selectedFile.isDigitallySigned && (
                <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-3">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div className="text-xs text-amber-200/90 leading-relaxed">
                    <strong className="text-amber-300 font-semibold block mb-0.5">Digitally Signed PDF</strong>
                    Compressing this file will break its existing digital signature. You may need to re-sign it afterward.
                  </div>
                </div>
              )}
            </div>

            {/* Compression Presets & Target Size Card */}
            <div className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl p-5 space-y-5">
              <div>
                <h3 className="text-sm font-semibold text-[#1D1D1F] dark:text-white flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-[#0A84FF]" />
                  <span>Compression Mode</span>
                </h3>
              </div>

              {/* 6 Mode Selector Tabs */}
              <div className="overflow-x-auto no-scrollbar">
                <GlassTabs<CompressionLevel>
                  aria-label="Compression preset level"
                  size="sm"
                  className="w-full"
                  highlightClassName="bg-[#0071E3] dark:bg-[#0A84FF] text-white"
                  value={selectedLevel}
                  onValueChange={setSelectedLevel}
                  options={[
                    { value: 'recommended', label: 'Balanced' },
                    { value: 'high', label: 'Smallest' },
                    { value: 'lossless', label: 'Lossless' },
                    { value: 'low', label: 'Max Quality' },
                    { value: 'target_size', label: 'Target Size' },
                    { value: 'custom', label: 'Custom' },
                  ]}
                />
              </div>

              {/* Mode 1: Recommended */}
              {selectedLevel === 'recommended' && (
                <div className="p-3.5 rounded-2xl bg-[#FAFAFC] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] text-xs text-zinc-600 dark:text-zinc-400">
                  Good balance of small size and clear reading. Best for most files.
                </div>
              )}

              {/* Mode 2: High Compression */}
              {selectedLevel === 'high' && (
                <div className="p-3.5 rounded-2xl bg-[#FAFAFC] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] text-xs text-zinc-600 dark:text-zinc-400">
                  Maximum size reduction for tight email or portal limits.
                </div>
              )}

              {/* Mode 3: Lossless */}
              {selectedLevel === 'lossless' && (
                <div className="p-3.5 rounded-2xl bg-[#FAFAFC] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] text-xs text-zinc-600 dark:text-zinc-400">
                  Keeps original text and image sharpness. Size reduction may be modest.
                </div>
              )}

              {/* Mode 4: Low Compression */}
              {selectedLevel === 'low' && (
                <div className="p-3.5 rounded-2xl bg-[#FAFAFC] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] text-xs text-zinc-600 dark:text-zinc-400">
                  High quality for printing, portfolios, and graphics.
                </div>
              )}

              {/* Mode 5: Target File Size */}
              {selectedLevel === 'target_size' && (
                <div className="p-4 rounded-2xl bg-[#FAFAFC] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] space-y-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#1D1D1F] dark:text-white flex items-center gap-1.5">
                      <Zap className="w-4 h-4 text-[#0A84FF]" />
                      Compress to Target File Limit
                    </span>
                    <span className="font-mono text-[#0A84FF] font-semibold text-sm">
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
                        className={`py-2 px-2.5 rounded-xl text-xs font-semibold transition-all border cursor-pointer text-left ${
                          targetSizeKb === kb
                            ? 'bg-[#0A84FF] text-white border-[#0A84FF]'
                            : 'bg-black/[0.03] dark:bg-white/[0.06] text-zinc-700 dark:text-zinc-300 border-black/[0.08] dark:border-white/[0.10] hover:bg-black/[0.06] dark:hover:bg-white/[0.10]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {/* Custom Target Input */}
                  <div className="flex items-center gap-2 pt-1">
                    <span className="text-xs text-zinc-500 dark:text-zinc-400">Or specify custom limit:</span>
                    <div className="flex items-center gap-1 bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.10] rounded-xl px-2.5 py-1">
                      <input
                        type="number"
                        min={10}
                        max={50000}
                        value={targetSizeKb}
                        onChange={(e) => setTargetSizeKb(Math.max(10, Number(e.target.value)))}
                        className="w-16 bg-transparent text-[#1D1D1F] dark:text-white font-mono text-xs focus:outline-hidden text-right"
                      />
                      <span className="text-xs text-zinc-500 dark:text-zinc-400">KB</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Mode 6: Custom Quality & DPI */}
              {selectedLevel === 'custom' && (
                <div className="p-4 rounded-2xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] space-y-4">
                  {/* Quality Slider */}
                  <div className="space-y-1">
                    <RangeSlider
                      size="sm"
                      color="#0A84FF"
                      min={10}
                      max={95}
                      value={customQuality}
                      onChange={setCustomQuality}
                      label="JPEG Quality Level (%)"
                    />
                    <div className="flex items-center justify-between text-[10px] text-zinc-500 dark:text-zinc-400 font-medium">
                      <span>Smaller (10%)</span>
                      <span>Balanced (65%)</span>
                      <span>High Detail (95%)</span>
                    </div>
                  </div>

                  {/* DPI Resolution Presets */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-[#1D1D1F] dark:text-zinc-200">Image Quality</span>
                      <span className="text-zinc-600 dark:text-zinc-300 font-mono text-xs">{customDpi} DPI</span>
                    </div>
                    <GlassTabs<string>
                      aria-label="Image quality DPI"
                      size="sm"
                      className="w-full"
                      highlightClassName="bg-[#0071E3] dark:bg-[#0A84FF] text-white"
                      value={String(customDpi)}
                      onValueChange={(v) => setCustomDpi(Number(v))}
                      options={[
                        { value: '72', label: '72 DPI' },
                        { value: '96', label: '96 DPI' },
                        { value: '150', label: '150 DPI' },
                        { value: '200', label: '200 DPI' },
                      ]}
                    />
                  </div>
                </div>
              )}

              {/* Advanced Privacy & Filtering Toggles */}
              <div className="p-4 rounded-2xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] space-y-3">
                <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block">
                  Extra Options
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Grayscale Toggle */}
                  <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-black/[0.02] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.08]">
                    <Moon className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <Switch
                        size="sm"
                        color="#0A84FF"
                        labelSide="left"
                        checked={grayscale}
                        onChange={setGrayscale}
                        label="Black & White"
                      />
                    </div>
                  </div>

                  {/* Metadata Scrubbing */}
                  <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-black/[0.02] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.08]">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <Switch
                        size="sm"
                        color="#10b981"
                        labelSide="left"
                        checked={stripMetadata}
                        onChange={setStripMetadata}
                        label="Remove File Details"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Button */}
              <div className="pt-1 flex justify-center">
                <GlassActionButton
                  material="tinted"
                  size="lg"
                  disabled={isCompressing}
                  pendingLabel="Compressing"
                  successLabel="Compressed"
                  errorLabel="Try Again"
                  resetAfter={1800}
                  onAction={handleCompress}
                  className="bg-[#0A84FF] hover:bg-[#1E8EFF] text-white"
                >
                  Compress PDF Now
                </GlassActionButton>
              </div>
            </div>
          </div>

          {/* Right Column: Compression Progress & Result Cards */}
          <div className="lg:col-span-6 space-y-5">
            {/* IN-PROGRESS STATE */}
            {isCompressing && progress && (
              <div className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl p-6 space-y-5 animate-in fade-in">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-black/[0.04] dark:bg-white/[0.06] text-[#0A84FF] border border-black/[0.08] dark:border-white/[0.08] flex items-center justify-center">
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    </div>
                    <div>
                      <h4 className="text-sm font-semibold text-[#1D1D1F] dark:text-white">Compressing PDF...</h4>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">Optimizing pages</p>
                    </div>
                  </div>
                  <span className="text-base font-semibold font-mono text-[#0A84FF]">
                    {progress.percent}%
                  </span>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1.5">
                  <div className="w-full bg-black/[0.04] dark:bg-white/[0.06] rounded-full h-2 overflow-hidden border border-black/[0.08] dark:border-white/[0.08]">
                    <div
                      className="bg-[#0A84FF] h-full rounded-full transition-all duration-200"
                      style={{ width: `${progress.percent}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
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
                className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl p-6 space-y-6 animate-in fade-in zoom-in-98"
              >
                {/* Result Header */}
                <div className="flex items-center justify-between pb-4 border-b border-black/[0.08] dark:border-white/[0.08] flex-wrap gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-2xl bg-emerald-500/12 text-emerald-500 dark:text-emerald-400 border border-emerald-500/25 flex items-center justify-center">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-semibold text-[#1D1D1F] dark:text-white">Compression Complete</h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Processed in {(compressionResult.durationMs / 1000).toFixed(1)} seconds
                      </p>
                    </div>
                  </div>

                  {compressionResult.isAlreadyOptimized ? (
                    <span className="px-3 py-1 rounded-full text-xs font-semibold bg-white/[0.06] text-zinc-200 border border-white/[0.10]">
                      Already Optimal Size
                    </span>
                  ) : (
                    <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/12 text-emerald-300 border border-emerald-500/25">
                      -{compressionResult.reductionPercentage}% Smaller
                    </span>
                  )}
                </div>

                {/* Notice if already optimized */}
                {compressionResult.isAlreadyOptimized && (
                  <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/[0.08] text-xs text-zinc-300 leading-relaxed">
                    This PDF is already compact — we trimmed extra overhead while keeping full sharpness.
                  </div>
                )}

                {/* 4 Metric Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3.5 bg-[#FAFAFC] dark:bg-[#141416] rounded-2xl border border-black/[0.08] dark:border-white/[0.08] text-center">
                    <span className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block mb-1">
                      Original
                    </span>
                    <span className="text-sm sm:text-base font-semibold font-mono text-zinc-700 dark:text-zinc-300">
                      {formatFileSize(compressionResult.originalSize)}
                    </span>
                  </div>

                  <div className="p-3.5 bg-[#FAFAFC] dark:bg-[#141416] rounded-2xl border border-black/[0.08] dark:border-white/[0.08] text-center">
                    <span className="text-[10px] font-semibold text-[#0A84FF] uppercase tracking-wider block mb-1">
                      Compressed
                    </span>
                    <span className="text-sm sm:text-base font-semibold font-mono text-[#1D1D1F] dark:text-white">
                      {formatFileSize(compressionResult.compressedSize)}
                    </span>
                  </div>

                  <div className="p-3.5 bg-[#FAFAFC] dark:bg-[#141416] rounded-2xl border border-black/[0.08] dark:border-white/[0.08] text-center">
                    <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block mb-1">
                      Space Saved
                    </span>
                    <span className="text-sm sm:text-base font-semibold font-mono text-emerald-600 dark:text-emerald-300">
                      {formatFileSize(compressionResult.savedBytes)}
                    </span>
                  </div>

                  <div className="p-3.5 bg-emerald-500/10 rounded-2xl border border-emerald-500/25 text-center">
                    <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider block mb-1">
                      Reduction
                    </span>
                    <span className="text-sm sm:text-base font-semibold font-mono text-emerald-600 dark:text-emerald-400">
                      {compressionResult.reductionPercentage}%
                    </span>
                  </div>
                </div>

                {/* INTERACTIVE BEFORE/AFTER SPLIT COMPARISON INSPECTOR */}
                {compressionResult.originalPagePreviews &&
                  compressionResult.compressedPagePreviews &&
                  compressionResult.originalPagePreviews.length > 0 && (
                    <div className="p-4 rounded-2xl bg-[#141416] border border-white/[0.08] space-y-3.5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
                        <div className="flex items-center gap-2">
                          <Eye className="w-4 h-4 text-[#0A84FF]" />
                          <span className="text-xs font-semibold text-white">
                            Interactive Visual Quality Inspector
                          </span>
                        </div>

                        {/* Mode & Zoom Controls */}
                        <div className="flex items-center gap-2 flex-wrap">
                          {/* Page Stepper */}
                          {compressionResult.originalPagePreviews.length > 1 && (
                            <GlassButtonGroup
                              aria-label="Comparison page navigation"
                              size="sm"
                              material="tinted"
                              className="bg-black/[0.05] dark:bg-white/[0.08] text-zinc-700 dark:text-zinc-200"
                            >
                              <GlassButtonGroupItem
                                type="button"
                                aria-label="Previous comparison page"
                                disabled={inspectPageIndex === 0}
                                onClick={() => setInspectPageIndex((i) => Math.max(0, i - 1))}
                              >
                                <ChevronLeft className="w-3.5 h-3.5" />
                              </GlassButtonGroupItem>
                              <GlassButtonGroupText className="text-[11px] font-mono text-zinc-700 dark:text-zinc-200">
                                {inspectPageIndex + 1}/{compressionResult.originalPagePreviews.length}
                              </GlassButtonGroupText>
                              <GlassButtonGroupItem
                                type="button"
                                aria-label="Next comparison page"
                                disabled={inspectPageIndex >= compressionResult.originalPagePreviews.length - 1}
                                onClick={() =>
                                  setInspectPageIndex((i) =>
                                    Math.min(compressionResult.originalPagePreviews!.length - 1, i + 1)
                                  )
                                }
                              >
                                <ChevronRight className="w-3.5 h-3.5" />
                              </GlassButtonGroupItem>
                            </GlassButtonGroup>
                          )}

                          {/* Split vs Side-by-Side Toggle */}
                          <GlassTabs<'split' | 'side-by-side'>
                            aria-label="Visual comparison mode"
                            size="sm"
                            highlightClassName="bg-[#0071E3] dark:bg-[#0A84FF] text-white"
                            value={compareMode}
                            onValueChange={setCompareMode}
                            options={[
                              { value: 'split', label: 'Split', icon: <Split className="w-3.5 h-3.5" /> },
                              { value: 'side-by-side', label: 'Side', icon: <Columns className="w-3.5 h-3.5" /> },
                            ]}
                          />

                          {/* Zoom Presets */}
                          <GlassButtonGroup
                            aria-label="Comparison zoom controls"
                            size="sm"
                            material="tinted"
                            className="bg-black/[0.05] dark:bg-white/[0.08] text-zinc-700 dark:text-zinc-200"
                          >
                            <GlassButtonGroupItem
                              type="button"
                              onClick={() => setInspectZoom((z) => Math.max(75, z - 25))}
                              aria-label="Zoom Out"
                              title="Zoom Out"
                            >
                              <ZoomOut className="w-3.5 h-3.5" />
                            </GlassButtonGroupItem>
                            <GlassButtonGroupText className="font-mono text-[11px] text-zinc-700 dark:text-zinc-200">
                              {inspectZoom}%
                            </GlassButtonGroupText>
                            <GlassButtonGroupItem
                              type="button"
                              onClick={() => setInspectZoom((z) => Math.min(200, z + 25))}
                              aria-label="Zoom In"
                              title="Zoom In"
                            >
                              <ZoomIn className="w-3.5 h-3.5" />
                            </GlassButtonGroupItem>
                          </GlassButtonGroup>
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
                          className="relative h-64 sm:h-80 rounded-2xl overflow-hidden bg-[#0D0D0F] border border-white/[0.08] cursor-ew-resize select-none flex items-center justify-center"
                        >
                          {/* Original Image (Left/Bottom Layer) */}
                          <div className="absolute inset-0 flex items-center justify-center overflow-hidden">
                            <img
                              src={compressionResult.originalPagePreviews[inspectPageIndex] || selectedFile.thumbnail}
                              alt="Original Uncompressed"
                              className="max-h-full object-contain pointer-events-none transition-transform duration-100"
                              style={{ transform: `scale(${inspectZoom / 100})` }}
                            />
                            <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-black/75 border border-white/[0.12] text-[10px] font-semibold text-[#F5F5F7] tabular-nums">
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
                            <div className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/25 text-[10px] font-semibold text-emerald-300 backdrop-blur-md tabular-nums">
                              Compressed ({formatFileSize(compressionResult.compressedSize)})
                            </div>
                          </div>

                          {/* Split Divider Handle */}
                          <div
                            className="absolute top-0 bottom-0 w-0.5 bg-white/90 z-20 flex items-center justify-center pointer-events-none"
                            style={{ left: `${splitSliderPos}%` }}
                          >
                            <div className="w-7 h-7 rounded-full bg-white text-[#1D1D1F] flex items-center justify-center shadow-sm border border-black/15 text-[10px] font-semibold">
                              ↔
                            </div>
                          </div>
                        </div>
                      ) : (
                        /* Side-by-Side Mode */
                        <div className="grid grid-cols-2 gap-3 h-64 sm:h-80">
                          {/* Original Side */}
                          <div className="relative rounded-2xl bg-[#0D0D0F] border border-white/[0.08] p-2 flex items-center justify-center overflow-hidden">
                            <img
                              src={compressionResult.originalPagePreviews[inspectPageIndex] || selectedFile.thumbnail}
                              alt="Original"
                              className="max-h-full object-contain pointer-events-none"
                              style={{ transform: `scale(${inspectZoom / 100})` }}
                            />
                            <div className="absolute top-2 left-2 px-2 py-0.5 rounded-lg bg-black/75 border border-white/[0.12] text-[10px] font-semibold text-[#F5F5F7]">
                              Original
                            </div>
                          </div>

                          {/* Compressed Side */}
                          <div className="relative rounded-2xl bg-[#0D0D0F] border border-emerald-500/25 p-2 flex items-center justify-center overflow-hidden">
                            <img
                              src={compressionResult.compressedPagePreviews[inspectPageIndex] || compressionResult.originalPagePreviews[inspectPageIndex]}
                              alt="Compressed"
                              className="max-h-full object-contain pointer-events-none"
                              style={{ transform: `scale(${inspectZoom / 100})` }}
                            />
                            <div className="absolute top-2 right-2 px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/25 text-[10px] font-semibold text-emerald-300 backdrop-blur-md tabular-nums">
                              Compressed (-{compressionResult.reductionPercentage}%)
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                {/* Primary Actions */}
                <div className="space-y-3 pt-2">
                  <GlassButton
                    type="button"
                    material="tinted"
                    size="lg"
                    onClick={handleDownload}
                    icon={<Download className="w-5 h-5" />}
                    className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm"
                  >
                    Download Compressed PDF
                  </GlassButton>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <GlassButton
                      type="button"
                      material="tinted"
                      size="sm"
                      onClick={() => setIsPreviewOpen(true)}
                      icon={<Eye className="w-3.5 h-3.5 text-[#0A84FF]" />}
                      className="bg-white/[0.08] hover:bg-white/[0.12] text-zinc-200 text-xs font-semibold"
                    >
                      Full Preview
                    </GlassButton>

                    <GlassButton
                      type="button"
                      material="tinted"
                      size="sm"
                      onClick={handleOpenInSignAndFill}
                      icon={<PenTool className="w-3.5 h-3.5 text-[#0A84FF]" />}
                      className="bg-[#0A84FF]/15 hover:bg-[#0A84FF]/25 text-zinc-100 text-xs font-semibold"
                    >
                      Sign & Fill PDF
                    </GlassButton>

                    <GlassButton
                      type="button"
                      material="tinted"
                      size="sm"
                      onClick={handleReset}
                      icon={<RefreshCw className="w-3.5 h-3.5 text-zinc-400" />}
                      className="bg-white/[0.08] hover:bg-white/[0.12] text-zinc-200 text-xs font-semibold"
                    >
                      Compress Another
                    </GlassButton>
                  </div>
                </div>

                {/* Quick Re-compress suggestion */}
                {selectedLevel !== 'high' && !compressionResult.isAlreadyOptimized && (
                  <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between text-xs text-zinc-400">
                    <span>Need an even smaller file?</span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedLevel('high');
                        handleCompress('high');
                      }}
                      className="text-[#0A84FF] hover:text-[#409CFF] font-semibold underline cursor-pointer"
                    >
                      Try High Compression
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* INITIAL EMPTY STATE (Before compressing) */}
            {!compressionResult && !isCompressing && (
              <div className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl p-6 space-y-4 text-center">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.08] text-[#0A84FF] flex items-center justify-center">
                  <Gauge className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-semibold text-[#1D1D1F] dark:text-white">Ready to compress</h4>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-xs mx-auto">
                  Pick a mode and click Compress PDF.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mobile Sticky Thumb-Zone Action Bar for PDF Compressor */}
      {selectedFile && !isBatchMode && (
        <div className="fixed bottom-0 left-0 right-0 z-40 lg:hidden bg-white/90 dark:bg-[#1C1C1E]/90 backdrop-blur-xl border-t border-black/[0.08] dark:border-white/[0.10] px-4 pt-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] transition-transform duration-200">
          <div className="flex items-center justify-between gap-3 max-w-lg mx-auto">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                {selectedFile.name}
              </p>
              <p className="text-[10px] text-[#6E6E73] dark:text-[#98989D] font-medium tabular-nums">
                {compressionResult ? (
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                    -{compressionResult.reductionPercentage}% saved ({formatFileSize(compressionResult.compressedSize)})
                  </span>
                ) : (
                  <span>{formatFileSize(selectedFile.size)} • {selectedFile.totalPages} pages</span>
                )}
              </p>
            </div>
            <div className="shrink-0">
              {compressionResult ? (
                <GlassButton
                  type="button"
                  material="tinted"
                  size="sm"
                  onClick={handleDownload}
                  icon={<Download className="w-3.5 h-3.5" />}
                  className="text-xs font-semibold text-white bg-emerald-600"
                >
                  Download
                </GlassButton>
              ) : (
                <GlassButton
                  type="button"
                  material="tinted"
                  size="sm"
                  disabled={isCompressing}
                  onClick={() => handleCompress()}
                  icon={
                    isCompressing ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Minimize2 className="w-3.5 h-3.5" />
                    )
                  }
                  className="text-xs font-semibold text-white bg-[#0A84FF]"
                >
                  {isCompressing ? 'Compressing...' : 'Compress'}
                </GlassButton>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Interactive Document Preview Modal */}
      <GlassDialog
        open={Boolean(isPreviewOpen && compressionResult)}
        onOpenChange={setIsPreviewOpen}
      >
        <GlassDialogContent className="w-[min(56rem,calc(100%-2rem))] h-[90vh] text-[#1D1D1F] dark:text-white">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-black/[0.08] dark:border-white/[0.08] shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-[#0071E3] dark:text-[#0A84FF] flex items-center justify-center border border-black/[0.08] dark:border-white/[0.08] shrink-0">
                <Eye className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <GlassDialogTitle className="text-[#1D1D1F] dark:text-white truncate">
                  Compressed Document Preview
                </GlassDialogTitle>
                {compressionResult && (
                  <p className="text-xs text-zinc-400">
                    {formatFileSize(compressionResult.compressedSize)} • -{compressionResult.reductionPercentage}% reduced
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <GlassButtonGroup
                aria-label="Preview zoom controls"
                size="sm"
                material="tinted"
                className="bg-black/[0.05] dark:bg-white/[0.08] text-zinc-700 dark:text-zinc-200"
              >
                <GlassButtonGroupItem
                  type="button"
                  onClick={() => setPreviewZoom((z) => Math.max(50, z - 15))}
                  aria-label="Zoom Out"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-4 h-4" />
                </GlassButtonGroupItem>
                <GlassButtonGroupText className="text-xs font-mono text-zinc-700 dark:text-zinc-200">
                  {previewZoom}%
                </GlassButtonGroupText>
                <GlassButtonGroupItem
                  type="button"
                  onClick={() => setPreviewZoom((z) => Math.min(200, z + 15))}
                  aria-label="Zoom In"
                  title="Zoom In"
                >
                  <ZoomIn className="w-4 h-4" />
                </GlassButtonGroupItem>
              </GlassButtonGroup>

              <GlassButton
                type="button"
                material="tinted"
                size="sm"
                onClick={handleDownload}
                icon={<Download className="w-3.5 h-3.5" />}
                className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
              >
                Download
              </GlassButton>

              <GlassButton
                type="button"
                material="tinted"
                size="sm"
                onClick={() => setIsPreviewOpen(false)}
                aria-label="Close Preview"
                icon={<X className="w-4 h-4" />}
                className="bg-white/[0.08] text-zinc-300 hover:text-white"
              />
            </div>
          </div>

          {compressionResult && (
            <div className="min-h-0 flex-1 bg-[#0D0D0F] rounded-2xl p-2 overflow-auto flex items-center justify-center">
              <iframe
                src={`${compressionResult.blobUrl}#toolbar=0`}
                title="Compressed PDF Preview"
                className="w-full h-full rounded-xl border border-white/[0.10] bg-white"
                style={{ transform: `scale(${previewZoom / 100})`, transformOrigin: 'top center' }}
              />
            </div>
          )}
        </GlassDialogContent>
      </GlassDialog>
    </div>
  );
};
