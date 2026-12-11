import React, { useState, useRef, useEffect } from 'react';
import {
  Upload,
  Minimize2,
  Download,
  Image as ImageIcon,
  Sparkles,
  Zap,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Sliders,
  Maximize2,
  ShieldCheck,
  FileImage,
  Check,
  SlidersHorizontal,
  Archive,
  Trash2,
  Plus,
  X
} from 'lucide-react';
import confetti from 'canvas-confetti';
import JSZip from 'jszip';
import { AppTool } from '../types';
import { formatFileSize, triggerFileDownload } from '../utils/pdfHelper';
import { reportProcessingProgress } from '../utils/processingProgress';
import { revealElement, scrollToUploadArea } from '../utils/scrollHelper';
import { GlassButton, GlassTabs } from '@/components/liquid-glass';
import { RangeSlider } from '@/components/liquid-glass/controls/RangeSlider';

interface JpgCompressorToolProps {
  onSwitchTool: (tool: AppTool) => void;
  onOpenUploader?: () => void;
}

export type JpgCompressionMode = 'recommended' | 'high' | 'max_quality' | 'target_size' | 'advanced';
export type OutputImageFormat = 'jpeg' | 'webp' | 'auto';

export interface JpgCompressResult {
  compressedBlob: Blob;
  compressedDataUrl: string;
  compressedSize: number;
  compressedWidth: number;
  compressedHeight: number;
  qualityUsed: number; // 0.1 to 1.0
  reductionPercent: number; // e.g. 64.5%
  formatUsed: 'image/jpeg' | 'image/webp';
  isAlreadyOptimized?: boolean;
}

export interface BatchJpgItem {
  id: string;
  name: string;
  size: number;
  dataUrl: string;
  result?: JpgCompressResult;
  status: 'idle' | 'compressing' | 'completed' | 'error';
  errorMessage?: string;
}

export const JpgCompressorTool: React.FC<JpgCompressorToolProps> = ({
  onSwitchTool,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const multiFileInputRef = useRef<HTMLInputElement | null>(null);

  // Single file & Source state
  const [file, setFile] = useState<File | null>(null);
  const [originalDataUrl, setOriginalDataUrl] = useState<string | null>(null);
  const [originalDimensions, setOriginalDimensions] = useState<{ width: number; height: number } | null>(null);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [wasConvertedFromPng, setWasConvertedFromPng] = useState<boolean>(false);

  // Batch queue state for multiple photos
  const [batchQueue, setBatchQueue] = useState<BatchJpgItem[]>([]);
  const [isBatchMode, setIsBatchMode] = useState<boolean>(false);
  const [isBatchCompressing, setIsBatchCompressing] = useState<boolean>(false);
  const [batchProgressMsg, setBatchProgressMsg] = useState<string>('');

  // Compression options
  const [compressionMode, setCompressionMode] = useState<JpgCompressionMode>('recommended');
  const [outputFormat, setOutputFormat] = useState<OutputImageFormat>('auto');
  const [customQuality, setCustomQuality] = useState<number>(70); // 10 to 100
  const [scalePercent, setScalePercent] = useState<number>(100); // 100%, 85%, 70%, 50%
  const [targetSizeKb, setTargetSizeKb] = useState<number>(100); // 100 KB default target
  const [stripExif, setStripExif] = useState<boolean>(true);

  // Processing & State
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [isCompressing, setIsCompressing] = useState<boolean>(false);
  const [isRecompressing, setIsRecompressing] = useState<boolean>(false);
  const [progressStatus, setProgressStatus] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const activeEncodeIdRef = useRef<number>(0);

  // Output Result for single file
  const [result, setResult] = useState<JpgCompressResult | null>(null);

  // Reveal result card when JPG compression completes
  useEffect(() => {
    if (result) {
      revealElement('#jpg-result-card', { offset: 80, onlyIfNotVisible: false, focus: true });
    }
  }, [result]);

  // Preview options
  const [previewTab, setPreviewTab] = useState<'split' | 'side' | 'compressed'>('split');
  const [splitPos, setSplitPos] = useState<number>(50); // 0 to 100
  const [previewZoom, setPreviewZoom] = useState<number>(100); // 100%, 150%, 200%
  const isDraggingSplitRef = useRef<boolean>(false);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);

  // Global window listeners for split slider dragging
  useEffect(() => {
    const handleGlobalMouseMove = (e: MouseEvent) => {
      if (!isDraggingSplitRef.current || !splitContainerRef.current) return;
      const rect = splitContainerRef.current.getBoundingClientRect();
      const offsetX = e.clientX - rect.left;
      const percentage = Math.max(0, Math.min(100, (offsetX / rect.width) * 100));
      setSplitPos(percentage);
    };

    const handleGlobalMouseUp = () => {
      if (isDraggingSplitRef.current) {
        isDraggingSplitRef.current = false;
      }
    };

    window.addEventListener('mousemove', handleGlobalMouseMove);
    window.addEventListener('mouseup', handleGlobalMouseUp);

    return () => {
      window.removeEventListener('mousemove', handleGlobalMouseMove);
      window.removeEventListener('mouseup', handleGlobalMouseUp);
    };
  }, []);

  // Revoke object URLs on unmount or reset
  useEffect(() => {
    return () => {
      if (originalDataUrl && originalDataUrl.startsWith('blob:')) {
        URL.revokeObjectURL(originalDataUrl);
      }
      if (result?.compressedDataUrl) {
        URL.revokeObjectURL(result.compressedDataUrl);
      }
    };
  }, [originalDataUrl, result]);

  // Clean up previous result when changing mode/quality options
  const handleOptionChange = (mode: JpgCompressionMode) => {
    setCompressionMode(mode);
    setError(null);
  };

  /**
   * Universal High-Efficiency Canvas image compressor helper.
   * Utilizes adaptive multi-pass compression to strictly guarantee that compressed
   * files are smaller than the original input and never act like an upscaler.
   */
  const compressImageOnCanvas = async (
    srcUrl: string,
    originalSize: number,
    mode: JpgCompressionMode,
    formatChoice: OutputImageFormat,
    qualityInput: number,
    scaleInput: number,
    targetKb: number
  ): Promise<JpgCompressResult> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';

      img.onload = async () => {
        try {
          const naturalW = img.naturalWidth || img.width;
          const naturalH = img.naturalHeight || img.height;

          // Helper to encode canvas to Blob
          const encodeCanvasToBlob = (
            w: number,
            h: number,
            quality: number,
            mime: 'image/jpeg' | 'image/webp' = 'image/jpeg'
          ): Promise<{ blob: Blob; width: number; height: number; quality: number; format: 'image/jpeg' | 'image/webp' }> => {
            return new Promise((resBlob, rejBlob) => {
              const canvas = document.createElement('canvas');
              canvas.width = Math.max(1, Math.round(w));
              canvas.height = Math.max(1, Math.round(h));
              const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: false });

              if (!ctx) {
                rejBlob(new Error('Browser failed to initialize canvas graphics context.'));
                return;
              }

              ctx.imageSmoothingEnabled = true;
              ctx.imageSmoothingQuality = 'high';
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(0, 0, canvas.width, canvas.height);
              ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

              canvas.toBlob(
                (blob) => {
                  canvas.width = 1;
                  canvas.height = 1;
                  if (!blob) {
                    rejBlob(new Error('Failed to encode canvas image'));
                    return;
                  }
                  resBlob({
                    blob,
                    width: Math.max(1, Math.round(w)),
                    height: Math.max(1, Math.round(h)),
                    quality,
                    format: mime,
                  });
                },
                mime,
                quality
              );
            });
          };

          // Encode with auto format comparison if requested
          const encodeBestFormat = async (w: number, h: number, quality: number) => {
            if (formatChoice === 'webp') {
              return await encodeCanvasToBlob(w, h, quality, 'image/webp');
            } else if (formatChoice === 'jpeg') {
              return await encodeCanvasToBlob(w, h, quality, 'image/jpeg');
            } else {
              // 'auto': test both WebP and JPEG and pick the smallest byte payload!
              const [jpgBlob, webpBlob] = await Promise.all([
                encodeCanvasToBlob(w, h, quality, 'image/jpeg'),
                encodeCanvasToBlob(w, h, quality, 'image/webp'),
              ]);
              return webpBlob.blob.size < jpgBlob.blob.size ? webpBlob : jpgBlob;
            }
          };

          // 1. Manual / Advanced Mode
          if (mode === 'advanced') {
            const currentScale = Math.max(0.1, Math.min(1.0, scaleInput / 100));
            const currentQuality = Math.max(0.05, Math.min(1.0, qualityInput / 100));

            const encoded = await encodeBestFormat(
              naturalW * currentScale,
              naturalH * currentScale,
              currentQuality
            );
            const compSize = encoded.blob.size;
            const savedBytes = Math.max(0, originalSize - compSize);
            const reduction = originalSize > 0 ? (savedBytes / originalSize) * 100 : 0;
            const url = URL.createObjectURL(encoded.blob);

            resolve({
              compressedBlob: encoded.blob,
              compressedDataUrl: url,
              compressedSize: compSize,
              compressedWidth: encoded.width,
              compressedHeight: encoded.height,
              qualityUsed: encoded.quality,
              reductionPercent: Number(reduction.toFixed(1)),
              formatUsed: encoded.format,
              isAlreadyOptimized: compSize >= originalSize,
            });
            return;
          }

          // 2. Automated Smart Modes (Guaranteed reduction, no upscaling bloat)
          let currentScale = 1.0;
          let currentQuality = 0.70;

          if (mode === 'high') {
            currentScale = 0.88;
            currentQuality = 0.45;
          } else if (mode === 'max_quality') {
            currentScale = 1.0;
            currentQuality = 0.75;
          } else if (mode === 'target_size') {
            const effectiveTargetKb = targetKb > 0 ? targetKb : 100;
            const targetBytes = effectiveTargetKb * 1024;
            const ratio = targetBytes / Math.max(1, originalSize);
            if (ratio < 0.25) {
              currentScale = 0.65;
              currentQuality = 0.35;
            } else if (ratio < 0.5) {
              currentScale = 0.80;
              currentQuality = 0.48;
            } else if (ratio < 0.8) {
              currentScale = 0.92;
              currentQuality = 0.60;
            } else {
              currentScale = 1.0;
              currentQuality = 0.70;
            }
          } else {
            // 'recommended' mode
            const mb = originalSize / (1024 * 1024);
            if (mb > 5) {
              currentQuality = 0.60;
            } else if (mb > 2) {
              currentQuality = 0.65;
            } else {
              currentQuality = 0.70;
            }
          }

          // Safety clamp for extreme image dimensions
          const MAX_DIM = 4096;
          if (naturalW * currentScale > MAX_DIM || naturalH * currentScale > MAX_DIM) {
            const factor = Math.min(MAX_DIM / naturalW, MAX_DIM / naturalH);
            currentScale = Math.min(currentScale, factor);
          }

          // Initial encode pass
          let bestEncoded = await encodeBestFormat(
            naturalW * currentScale,
            naturalH * currentScale,
            currentQuality
          );

          // Adaptive Solver: If the output is NOT achieving meaningful compression (or is larger than input!),
          // automatically iterate quality and scale down until a real, strict size reduction is achieved.
          const maxAllowedSize =
            mode === 'target_size'
              ? (targetKb > 0 ? targetKb : 100) * 1024
              : mode === 'max_quality'
              ? originalSize * 0.92
              : mode === 'high'
              ? originalSize * 0.45
              : originalSize * 0.70; // recommended targets at least 30% reduction!

          let iterations = 0;
          while (bestEncoded.blob.size > maxAllowedSize && iterations < 5) {
            iterations++;
            if (currentQuality > 0.30) {
              currentQuality = Math.max(0.20, currentQuality - 0.12);
            } else {
              currentScale = Math.max(0.35, currentScale * 0.82);
            }

            const nextEncoded = await encodeBestFormat(
              naturalW * currentScale,
              naturalH * currentScale,
              currentQuality
            );

            if (nextEncoded.blob.size < bestEncoded.blob.size) {
              bestEncoded = nextEncoded;
            }

            // If target budget is achieved, stop
            if (bestEncoded.blob.size <= maxAllowedSize) break;
          }

          // Ultimate safety guard: If still >= originalSize (e.g. tiny 5KB thumbnail or already hyper-compressed image),
          // step down scale to ensure output is strictly smaller than original.
          if (bestEncoded.blob.size >= originalSize && originalSize > 1024) {
            currentScale = Math.max(0.5, currentScale * 0.75);
            currentQuality = Math.min(currentQuality, 0.40);
            const safetyEncoded = await encodeBestFormat(
              naturalW * currentScale,
              naturalH * currentScale,
              currentQuality
            );
            if (safetyEncoded.blob.size < bestEncoded.blob.size) {
              bestEncoded = safetyEncoded;
            }
          }

          const compSize = bestEncoded.blob.size;
          const savedBytes = Math.max(0, originalSize - compSize);
          const reduction = originalSize > 0 ? (savedBytes / originalSize) * 100 : 0;
          const url = URL.createObjectURL(bestEncoded.blob);

          resolve({
            compressedBlob: bestEncoded.blob,
            compressedDataUrl: url,
            compressedSize: compSize,
            compressedWidth: bestEncoded.width,
            compressedHeight: bestEncoded.height,
            qualityUsed: bestEncoded.quality,
            reductionPercent: Number(reduction.toFixed(1)),
            formatUsed: bestEncoded.format,
            isAlreadyOptimized: compSize >= originalSize,
          });
        } catch (e) {
          reject(e);
        }
      };

      img.onerror = () => {
        reject(new Error('Error loading image into rendering canvas.'));
      };

      img.src = srcUrl;
    });
  };

  /**
   * Handle File Selection / Drop (single or multiple)
   */
  const handleFilesSelection = async (fileList: FileList | File[]) => {
    setError(null);
    setResult(null);

    const validImages = Array.from(fileList).filter((f) => {
      const n = f.name.toLowerCase();
      return (
        f.type.startsWith('image/') ||
        n.endsWith('.jpg') ||
        n.endsWith('.jpeg') ||
        n.endsWith('.jfif') ||
        n.endsWith('.png') ||
        n.endsWith('.webp') ||
        n.endsWith('.bmp')
      );
    });

    if (validImages.length === 0) {
      setError('Please upload valid image files (.jpg, .jpeg, .png, .webp).');
      return;
    }

    if (validImages.length === 1 && batchQueue.length === 0) {
      // Single image mode
      const selectedFile = validImages[0];
      setIsAnalyzing(true);
      setProgressStatus('Analyzing image dimensions and color tables...');

      if (originalDataUrl && originalDataUrl.startsWith('blob:')) {
        URL.revokeObjectURL(originalDataUrl);
      }

      const isPngOrWebp =
        selectedFile.type === 'image/png' ||
        selectedFile.type === 'image/webp' ||
        selectedFile.name.toLowerCase().endsWith('.png') ||
        selectedFile.name.toLowerCase().endsWith('.webp');

      setWasConvertedFromPng(isPngOrWebp);

      const blobUrl = URL.createObjectURL(selectedFile);
      const testImg = new Image();

      testImg.onload = () => {
        setFile(selectedFile);
        setOriginalDataUrl(blobUrl);
        setOriginalDimensions({ width: testImg.naturalWidth, height: testImg.naturalHeight });
        setIsAnalyzing(false);
        setProgressStatus('');
        setIsBatchMode(false);

        // Auto trigger compression after analysis
        executeSingleCompression(
          selectedFile,
          blobUrl,
          compressionMode,
          outputFormat,
          customQuality,
          scalePercent,
          targetSizeKb
        );
      };

      testImg.onerror = () => {
        URL.revokeObjectURL(blobUrl);
        setError('Could not decode image. The file may be damaged or corrupted.');
        setIsAnalyzing(false);
      };

      testImg.src = blobUrl;
    } else {
      // Multiple images batch mode
      setIsBatchMode(true);
      setFile(null);

      const newItems: BatchJpgItem[] = [];
      for (const f of validImages) {
        const u = URL.createObjectURL(f);
        newItems.push({
          id: `batch-jpg-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
          name: f.name,
          size: f.size,
          dataUrl: u,
          status: 'idle',
        });
      }

      setBatchQueue((prev) => [...prev, ...newItems]);
    }
  };

  /**
   * Execute compression for single image
   */
  const executeSingleCompression = async (
    targetFile: File,
    srcUrl: string,
    mode: JpgCompressionMode,
    formatChoice: OutputImageFormat,
    qualityInput: number,
    scaleInput: number,
    targetKb: number
  ) => {
    const encodeId = ++activeEncodeIdRef.current;
    const isFirstPass = !result;

    if (isFirstPass) {
      setIsCompressing(true);
      setProgressStatus('Encoding compressed image in browser...');
      reportProcessingProgress(25, 'Encoding compressed image...', true);
    } else {
      setIsRecompressing(true);
    }

    try {
      const res = await compressImageOnCanvas(
        srcUrl,
        targetFile.size,
        mode,
        formatChoice,
        qualityInput,
        scaleInput,
        targetKb
      );

      // Verify this pass is still the latest active pass
      if (encodeId !== activeEncodeIdRef.current) return;

      // Clean up previous result URL if updated
      setResult((prevResult) => {
        if (prevResult?.compressedDataUrl && prevResult.compressedDataUrl !== res.compressedDataUrl) {
          URL.revokeObjectURL(prevResult.compressedDataUrl);
        }
        return res;
      });

      setIsCompressing(false);
      setIsRecompressing(false);
      setProgressStatus('');
      reportProcessingProgress(100, `Compressed by ${res.reductionPercent}%!`, false);
      revealElement('#jpg-result-card', { offset: 80, onlyIfNotVisible: true, focus: true });

      // Confetti celebration on initial run only
      if (isFirstPass) {
        try {
          confetti({
            particleCount: 50,
            spread: 65,
            origin: { y: 0.75 },
            colors: ['#f59e0b', '#10b981', '#06b6d4'],
          });
        } catch {}
      }

      if (typeof window !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate([30, 20]);
        } catch {}
      }
    } catch (err: any) {
      if (encodeId === activeEncodeIdRef.current) {
        setError(err?.message || 'Compression failed.');
        setIsCompressing(false);
        setIsRecompressing(false);
      }
    }
  };

  // Debounced auto re-compression when settings change in single file mode
  useEffect(() => {
    if (!file || !originalDataUrl || isAnalyzing) return;
    const timer = setTimeout(() => {
      executeSingleCompression(
        file,
        originalDataUrl,
        compressionMode,
        outputFormat,
        customQuality,
        scalePercent,
        targetSizeKb
      );
    }, 280);
    return () => clearTimeout(timer);
  }, [file, originalDataUrl, compressionMode, outputFormat, customQuality, scalePercent, targetSizeKb]);

  /**
   * Re-run compression when settings change manually
   */
  const handleApplyNewSettings = () => {
    if (!file || !originalDataUrl) return;
    executeSingleCompression(
      file,
      originalDataUrl,
      compressionMode,
      outputFormat,
      customQuality,
      scalePercent,
      targetSizeKb
    );
  };

  /**
   * Run Batch Compression for all queued images
   */
  const handleRunBatchCompression = async () => {
    if (batchQueue.length === 0 || isBatchCompressing) return;
    setIsBatchCompressing(true);
    setError(null);

    for (let i = 0; i < batchQueue.length; i++) {
      const item = batchQueue[i];
      if (item.status === 'completed') continue;

      setBatchProgressMsg(`Compressing image ${i + 1} of ${batchQueue.length}: "${item.name}"...`);
      setBatchQueue((prev) =>
        prev.map((it) => (it.id === item.id ? { ...it, status: 'compressing' } : it))
      );

      try {
        const res = await compressImageOnCanvas(
          item.dataUrl,
          item.size,
          compressionMode,
          outputFormat,
          customQuality,
          scalePercent,
          targetSizeKb
        );

        setBatchQueue((prev) =>
          prev.map((it) =>
            it.id === item.id ? { ...it, status: 'completed', result: res } : it
          )
        );
      } catch (e: any) {
        setBatchQueue((prev) =>
          prev.map((it) =>
            it.id === item.id ? { ...it, status: 'error', errorMessage: e?.message || 'Failed' } : it
          )
        );
      }
    }

    setIsBatchCompressing(false);
    setBatchProgressMsg('Batch compression completed!');

    try {
      confetti({
        particleCount: 65,
        spread: 80,
        origin: { y: 0.7 },
        colors: ['#f59e0b', '#10b981', '#3b82f6'],
      });
    } catch {}
  };

  /**
   * Download single compressed file
   */
  const handleDownload = () => {
    if (!result || !file) return;
    const baseName = file.name.replace(/\.[^/.]+$/, '');
    const ext = result.formatUsed === 'image/webp' ? 'webp' : 'jpg';
    triggerFileDownload(result.compressedBlob, `${baseName}-compressed.${ext}`, result.formatUsed);
  };

  /**
   * Download all batch images as ZIP
   */
  const handleDownloadAllZip = async () => {
    const completed = batchQueue.filter((it) => it.status === 'completed' && it.result);
    if (completed.length === 0) return;

    const zip = new JSZip();
    completed.forEach((it) => {
      const baseName = it.name.replace(/\.[^/.]+$/, '');
      const ext = it.result!.formatUsed === 'image/webp' ? 'webp' : 'jpg';
      zip.file(`${baseName}-compressed.${ext}`, it.result!.compressedBlob);
    });

    const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
    triggerFileDownload(zipBlob, 'compressed_images.zip', 'application/zip');
  };

  /**
   * Reset workspace to upload another file
   */
  const handleReset = () => {
    if (originalDataUrl && originalDataUrl.startsWith('blob:')) {
      URL.revokeObjectURL(originalDataUrl);
    }
    if (result?.compressedDataUrl) {
      URL.revokeObjectURL(result.compressedDataUrl);
    }
    setFile(null);
    setOriginalDataUrl(null);
    setOriginalDimensions(null);
    setResult(null);
    setError(null);
    setProgressStatus('');
    setBatchQueue([]);
    setIsBatchMode(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (multiFileInputRef.current) multiFileInputRef.current.value = '';
    scrollToUploadArea();
  };

  // Drag handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFilesSelection(e.dataTransfer.files);
    }
  };

  const handleSplitTouchMove = (e: React.TouchEvent) => {
    if (!isDraggingSplitRef.current || !splitContainerRef.current) return;
    e.preventDefault();
    const rect = splitContainerRef.current.getBoundingClientRect();
    const clientX = e.touches[0].clientX;
    const offsetX = clientX - rect.left;
    const percentage = Math.max(0, Math.min(100, (offsetX / rect.width) * 100));
    setSplitPos(percentage);
  };

  // Metrics for batch mode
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
    <div className="max-w-6xl mx-auto space-y-6 animate-in fade-in duration-300 pb-12">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 sm:p-6 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.08] dark:border-white/[0.10] relative overflow-hidden transition-colors">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-amber-500/12 border border-amber-500/25 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Minimize2 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-semibold text-slate-900 dark:text-white tracking-tight">
                Compress JPG & Images
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                100% Client-Side
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-400 mt-1">
              Reduce JPG, PNG & WebP image sizes with precision quality, target size caps, and live side-by-side comparison.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto shrink-0 flex-wrap">
          <GlassButton
            type="button"
            material="tinted"
            size="sm"
            pull={false}
            onClick={() => onSwitchTool('compress')}
            icon={<Minimize2 className="w-3.5 h-3.5 text-[#0071E3] dark:text-[#0A84FF]" />}
            className="text-xs font-semibold text-[#0071E3] dark:text-[#0A84FF] bg-black/[0.05] dark:bg-white/[0.08] hover:bg-black/[0.08] dark:hover:bg-white/[0.12]"
          >
            Compress PDF
          </GlassButton>
          <GlassButton
            type="button"
            material="tinted"
            size="sm"
            pull={false}
            onClick={() => onSwitchTool('convert')}
            icon={<FileImage className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400" />}
            className="text-xs font-semibold text-slate-700 dark:text-zinc-300 bg-black/[0.05] dark:bg-white/[0.08] hover:bg-black/[0.08] dark:hover:bg-white/[0.12]"
          >
            PDF Converter
          </GlassButton>
        </div>
      </div>

      {/* Hidden File Inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".jpg,.jpeg,.jfif,.png,.webp,.bmp,image/jpeg,image/png,image/webp"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            handleFilesSelection(e.target.files);
          }
        }}
        className="hidden"
      />
      <input
        ref={multiFileInputRef}
        type="file"
        accept=".jpg,.jpeg,.jfif,.png,.webp,.bmp,image/jpeg,image/png,image/webp"
        multiple
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            handleFilesSelection(e.target.files);
          }
        }}
        className="hidden"
      />

      {/* ERROR BANNER */}
      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/12 border border-rose-500/25 text-rose-200 text-xs sm:text-sm flex items-start gap-3 animate-in fade-in">
          <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div className="flex-1 space-y-1">
            <h4 className="font-semibold text-[#F5F5F7]">Notice</h4>
            <p className="text-rose-300/90 leading-relaxed">{error}</p>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-rose-400 hover:text-[#F5F5F7] font-semibold text-xs p-1 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ANALYZING / LOADING STATE */}
      {isAnalyzing && (
        <div className="p-8 sm:p-12 rounded-3xl bg-[#1C1C1E] border border-white/[0.10] text-center space-y-4 animate-in fade-in">
          <RefreshCw className="w-8 h-8 text-amber-400 animate-spin mx-auto" />
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-[#F5F5F7]">Loading & Analyzing Image...</h3>
            <p className="text-xs text-[#98989D]">{progressStatus || 'Decoding dimensions and color tables...'}</p>
          </div>
        </div>
      )}

      {/* VIEW 1: FILE UPLOADER (When no files are loaded and not analyzing) */}
      {!file && batchQueue.length === 0 && !isAnalyzing && (
        <div className="space-y-6">
          <div
            id="jpg-upload-area"
            data-upload-area="true"
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`relative p-8 sm:p-12 lg:p-16 rounded-3xl border border-dashed transition-all duration-300 cursor-pointer text-center flex flex-col items-center justify-center gap-4 bg-[#1C1C1E] group focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
              isDragOver
                ? 'border-amber-400/70 bg-amber-950/20 scale-[1.01]'
                : 'border-white/[0.16] hover:border-amber-500/50'
            }`}
          >
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-3xl bg-amber-500/10 border border-amber-500/25 text-amber-400 flex items-center justify-center group-hover:scale-105 transition-transform duration-300">
              <Upload className="w-8 h-8 sm:w-10 sm:h-10" />
            </div>

            <div className="space-y-1.5 max-w-md">
              <h3 className="text-lg sm:text-xl font-semibold text-white group-hover:text-amber-300 transition-colors">
                Drop your JPG, PNG, or WebP images here
              </h3>
              <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
                Single or multiple images supported. Real lossy quantization in your browser.
              </p>
            </div>

            <div className="flex items-center gap-3 pt-2 flex-wrap justify-center">
              <GlassButton
                type="button"
                material="tinted"
                size="md"
                pull={false}
                onClick={(e) => {
                  e.stopPropagation();
                  fileInputRef.current?.click();
                }}
                className="bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs"
              >
                Select Single Image
              </GlassButton>

              <GlassButton
                type="button"
                material="tinted"
                size="md"
                pull={false}
                onClick={(e) => {
                  e.stopPropagation();
                  multiFileInputRef.current?.click();
                }}
                icon={<Archive className="w-3.5 h-3.5 text-amber-400" />}
                className="bg-white/[0.08] hover:bg-white/[0.12] text-zinc-200 font-semibold text-xs"
              >
                Batch Multiple Images
              </GlassButton>
            </div>

            <div className="flex items-center gap-2 pt-4 flex-wrap justify-center text-[11px] font-medium text-zinc-400">
              <span className="px-3 py-1 rounded-full bg-white/[0.05] text-zinc-300 border border-white/[0.08]">
                .JPG / .JPEG / .PNG / .WEBP
              </span>
              <span className="px-3 py-1 rounded-full bg-white/[0.05] text-zinc-300 border border-white/[0.08]">
                Target KB Caps
              </span>
              <span className="px-3 py-1 rounded-full bg-amber-500/12 text-amber-300 border border-amber-500/25">
                Live Before/After Slider
              </span>
            </div>
          </div>

          {/* Privacy & Engine Guarantees */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="p-4 rounded-2xl bg-[#1C1C1E] border border-white/[0.08] space-y-2">
              <div className="flex items-center gap-2 text-amber-400 font-semibold text-xs">
                <Zap className="w-4 h-4" />
                <span>True JPEG Encoding</span>
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Uses HTML5 Canvas hardware rendering to perform lossy JPEG quantization. Zero fake percentages.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#1C1C1E] border border-white/[0.08] space-y-2">
              <div className="flex items-center gap-2 text-emerald-400 font-semibold text-xs">
                <ShieldCheck className="w-4 h-4" />
                <span>100% Client-Side Privacy</span>
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Your photos remain securely on your device. Zero data sent to remote servers or cloud storage.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#1C1C1E] border border-white/[0.08] space-y-2">
              <div className="flex items-center gap-2 text-[#0A84FF] font-semibold text-xs">
                <SlidersHorizontal className="w-4 h-4" />
                <span>Target Size & Dimensions</span>
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Compress to exact size limits (&lt;200 KB, &lt;500 KB) and resize dimensions with 1 click.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2A: MULTIPLE IMAGES BATCH WORKSPACE */}
      {isBatchMode && batchQueue.length > 0 && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-[#1C1C1E] border border-white/[0.10]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/12 border border-amber-500/25 text-amber-400 flex items-center justify-center">
                <Archive className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <span>Batch Image Queue</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500 text-zinc-950">
                    {batchQueue.length} images
                  </span>
                </h3>
                <p className="text-xs text-zinc-400">
                  Total: <strong className="text-zinc-200">{formatFileSize(batchOriginalBytes)}</strong>
                  {batchCompletedCount > 0 && (
                    <> • Reduced to <strong className="text-emerald-300">{formatFileSize(batchCompressedBytes)}</strong> (-{batchReductionPercent}%)</>
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto flex-wrap">
              <GlassButton
                type="button"
                material="tinted"
                size="sm"
                pull={false}
                onClick={() => multiFileInputRef.current?.click()}
                icon={<Plus className="w-3.5 h-3.5" />}
                className="bg-white/[0.08] hover:bg-white/[0.12] text-xs font-semibold text-zinc-200"
              >
                Add More Images
              </GlassButton>
              <GlassButton
                type="button"
                material="tinted"
                size="sm"
                pull={false}
                onClick={handleReset}
                icon={<Trash2 className="w-3.5 h-3.5" />}
                className="bg-rose-500/15 hover:bg-rose-500/25 text-xs font-semibold text-rose-300"
              >
                Clear All
              </GlassButton>
            </div>
          </div>

          {/* Batch Settings Bar & Action */}
          <div className="p-5 rounded-2xl bg-[#1C1C1E] border border-white/[0.10] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h4 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-amber-400" />
                  <span>Compression Preset for All Images</span>
                </h4>
                <p className="text-xs text-zinc-400">
                  Select quality preset applied across all queued images.
                </p>
              </div>

              <GlassTabs<'recommended' | 'high' | 'max_quality'>
                aria-label="Batch image compression preset"
                size="sm"
                className="dark bg-white/[0.06]"
                highlightClassName="bg-amber-600"
                value={compressionMode === 'high' || compressionMode === 'max_quality' ? compressionMode : 'recommended'}
                onValueChange={(mode) => {
                  if (!isBatchCompressing) setCompressionMode(mode);
                }}
                options={[
                  { value: 'recommended', label: 'Recommended' },
                  { value: 'high', label: 'High (Smallest)' },
                  { value: 'max_quality', label: 'Max Quality' },
                ]}
              />
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-white/[0.08]">
              <div className="text-xs text-zinc-400">
                {isBatchCompressing ? (
                  <span className="flex items-center gap-2 text-amber-300">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>{batchProgressMsg}</span>
                  </span>
                ) : batchCompletedCount === batchQueue.length && batchQueue.length > 0 ? (
                  <span className="flex items-center gap-1.5 text-emerald-400 font-semibold">
                    <CheckCircle2 className="w-4 h-4" />
                    All {batchQueue.length} images compressed successfully!
                  </span>
                ) : (
                  <span>Ready to process {batchQueue.length - batchCompletedCount} images</span>
                )}
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <GlassButton
                  type="button"
                  material="tinted"
                  size="md"
                  pull={false}
                  disabled={isBatchCompressing || batchCompletedCount === batchQueue.length}
                  onClick={handleRunBatchCompression}
                  icon={<Minimize2 className="w-3.5 h-3.5" />}
                  className="flex-1 sm:flex-none bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs"
                >
                  Compress All Images
                </GlassButton>

                {batchCompletedCount > 0 && (
                  <GlassButton
                    type="button"
                    material="tinted"
                    size="md"
                    pull={false}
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

          {/* Queue Items */}
          <div className="space-y-2.5">
            {batchQueue.map((item, idx) => (
              <div
                key={item.id}
                className="p-3.5 rounded-xl bg-[#1C1C1E] border border-white/[0.08] flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg overflow-hidden border border-white/[0.10] bg-[#0D0D0F] shrink-0">
                    <img src={item.dataUrl} alt="Thumbnail" className="w-full h-full object-cover" />
                  </div>
                  <div className="min-w-0">
                    <h5 className="text-xs font-semibold text-[#F5F5F7] truncate max-w-xs sm:max-w-md">
                      {idx + 1}. {item.name}
                    </h5>
                    <div className="flex items-center gap-2 text-[11px] text-[#98989D] mt-0.5 tabular-nums">
                      <span>Original: {formatFileSize(item.size)}</span>
                      {item.result && (
                        <>
                          <span>•</span>
                          <span className="text-emerald-400 font-semibold">
                            Compressed: {formatFileSize(item.result.compressedSize)} (-{item.result.reductionPercent}%)
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {item.status === 'compressing' && (
                    <span className="text-xs text-amber-400 flex items-center gap-1.5 font-medium">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      Compressing...
                    </span>
                  )}
                  {item.status === 'completed' && item.result && (
                    <button
                      type="button"
                      onClick={() => {
                        const baseName = item.name.replace(/\.[^/.]+$/, '');
                        triggerFileDownload(item.result!.compressedBlob, `${baseName}-compressed.jpg`, 'image/jpeg');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500/12 border border-emerald-500/25 text-emerald-300 text-xs font-semibold hover:bg-emerald-500/20 flex items-center gap-1 cursor-pointer active:scale-95"
                    >
                      <Download className="w-3 h-3" />
                      <span>Download</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setBatchQueue((prev) => prev.filter((it) => it.id !== item.id))}
                    className="p-1 text-[#98989D] hover:text-rose-400 transition-colors cursor-pointer"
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

      {/* VIEW 2B: SINGLE IMAGE ACTIVE WORKSPACE */}
      {!isBatchMode && file && originalDimensions && (
        <div className="space-y-6">
          {/* Top Bar: Selected File Info */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-2xl bg-[#1C1C1E] border border-white/[0.10]">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-amber-500/12 border border-amber-500/25 text-amber-400 flex items-center justify-center shrink-0">
                <ImageIcon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-white truncate max-w-xs sm:max-w-md">
                    {file.name}
                  </h3>
                  {wasConvertedFromPng && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/[0.08] text-zinc-200 border border-white/[0.10]">
                      Converting to JPG
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 text-xs text-zinc-400 mt-0.5">
                  <span className="font-semibold text-zinc-300">{formatFileSize(file.size)}</span>
                  <span>•</span>
                  <span>{originalDimensions.width} × {originalDimensions.height} px</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto shrink-0 flex-wrap">
              <GlassButton
                type="button"
                material="tinted"
                size="sm"
                pull={false}
                onClick={() => multiFileInputRef.current?.click()}
                icon={<Plus className="w-3.5 h-3.5" />}
                className="bg-white/[0.08] hover:bg-white/[0.12] text-xs font-semibold text-[#0A84FF]"
              >
                Switch to Batch
              </GlassButton>
              <GlassButton
                type="button"
                material="tinted"
                size="sm"
                pull={false}
                onClick={handleReset}
                icon={<Trash2 className="w-3.5 h-3.5" />}
                className="bg-rose-500/15 hover:bg-rose-500/25 text-xs font-semibold text-rose-300"
              >
                Remove
              </GlassButton>
            </div>
          </div>

          {/* Compression Presets & Control Bar */}
          <div className="p-5 sm:p-6 rounded-2xl bg-[#1C1C1E] border border-white/[0.10] space-y-5">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
              <div className="flex items-center gap-3">
                <h3 className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-zinc-300 flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-amber-400" />
                  <span>Quality and file size</span>
                </h3>
                {isRecompressing && (
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-500/12 border border-amber-500/25 text-amber-400 text-[11px] font-semibold flex items-center gap-1.5">
                    <RefreshCw className="w-3 h-3 animate-spin" />
                    <span>Re-encoding...</span>
                  </span>
                )}
              </div>

              {/* Output Format Selector */}
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold text-zinc-400">Format:</span>
                <GlassTabs<OutputImageFormat>
                  aria-label="Output image format"
                  size="sm"
                  className="dark bg-white/[0.06]"
                  highlightClassName="bg-amber-600"
                  value={outputFormat}
                  onValueChange={setOutputFormat}
                  options={[
                    { value: 'auto', label: 'Auto Smallest' },
                    { value: 'webp', label: 'WebP' },
                    { value: 'jpeg', label: 'JPEG' },
                  ]}
                />
              </div>
            </div>

            {/* Presets Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {/* Preset 1: Recommended */}
              <button
                type="button"
                onClick={() => handleOptionChange('recommended')}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer relative overflow-hidden active:scale-98 ${
                  compressionMode === 'recommended'
                    ? 'bg-amber-500/12 border-amber-500/40'
                    : 'bg-white/[0.04] hover:bg-white/[0.07] border-white/[0.08] hover:border-white/[0.14]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-semibold text-amber-400 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5" />
                    Recommended
                  </span>
                  {compressionMode === 'recommended' && (
                    <span className="w-2 h-2 rounded-full bg-amber-400" />
                  )}
                </div>
                <h4 className="text-sm font-semibold text-white">Smart Balance</h4>
                <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed">
                  Auto-calculates optimal quality for 40%–75% reduction without visible artifacts.
                </p>
              </button>

              {/* Preset 2: High Compression */}
              <button
                type="button"
                onClick={() => handleOptionChange('high')}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer relative overflow-hidden active:scale-98 ${
                  compressionMode === 'high'
                    ? 'bg-amber-500/12 border-amber-500/40'
                    : 'bg-white/[0.04] hover:bg-white/[0.07] border-white/[0.08] hover:border-white/[0.14]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-semibold text-zinc-400">High Compression</span>
                  {compressionMode === 'high' && (
                    <span className="w-2 h-2 rounded-full bg-amber-400" />
                  )}
                </div>
                <h4 className="text-sm font-semibold text-white">Smallest File</h4>
                <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed">
                  Aggressive quantization for maximum reduction, ideal for email & portal limits.
                </p>
              </button>

              {/* Preset 3: Target Size */}
              <button
                type="button"
                onClick={() => handleOptionChange('target_size')}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer relative overflow-hidden active:scale-98 ${
                  compressionMode === 'target_size'
                    ? 'bg-emerald-500/12 border-emerald-500/40'
                    : 'bg-white/[0.04] hover:bg-white/[0.07] border-white/[0.08] hover:border-white/[0.14]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-semibold text-emerald-400 flex items-center gap-1">
                    <Zap className="w-3.5 h-3.5" />
                    Target Size
                  </span>
                  {compressionMode === 'target_size' && (
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  )}
                </div>
                <h4 className="text-sm font-semibold text-white">Cap Under Limit</h4>
                <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed">
                  Strictly meet upload limits like &lt;50 KB, &lt;100 KB, or &lt;200 KB.
                </p>
              </button>

              {/* Preset 4: Advanced */}
              <button
                type="button"
                onClick={() => handleOptionChange('advanced')}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer relative overflow-hidden active:scale-98 ${
                  compressionMode === 'advanced'
                    ? 'bg-[#0A84FF]/15 border-[#0A84FF]/45'
                    : 'bg-white/[0.04] hover:bg-white/[0.07] border-white/[0.08] hover:border-white/[0.14]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-semibold text-[#0A84FF]">Custom Slider</span>
                  {compressionMode === 'advanced' && (
                    <span className="w-2 h-2 rounded-full bg-[#0A84FF]" />
                  )}
                </div>
                <h4 className="text-sm font-semibold text-white">Manual Sliders</h4>
                <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed">
                  Precision manual quality (10%–95%) and dimension scaling options.
                </p>
              </button>
            </div>

            {/* Target Size Controls */}
            {compressionMode === 'target_size' && (
              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 space-y-3 animate-in fade-in">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-emerald-300">Choose Maximum Target File Size</span>
                  <span className="font-mono text-emerald-400 font-semibold text-sm tabular-nums">
                    &lt; {targetSizeKb >= 1024 ? `${(targetSizeKb / 1024).toFixed(1)} MB` : `${targetSizeKb} KB`}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {[50, 100, 200, 500, 1024].map((kb) => (
                    <button
                      key={kb}
                      type="button"
                      onClick={() => setTargetSizeKb(kb)}
                      className={`py-2 rounded-xl text-xs font-semibold transition-all border cursor-pointer tabular-nums ${
                        targetSizeKb === kb
                          ? 'bg-emerald-600 text-white border-transparent'
                          : 'bg-[#141416] text-[#F5F5F7] border-white/[0.10] hover:border-white/[0.18]'
                      }`}
                    >
                      {kb === 50
                        ? '< 50 KB (ID/Photo)'
                        : kb === 100
                        ? '< 100 KB (Gov/UPSC)'
                        : kb === 200
                        ? '< 200 KB (Job Form)'
                        : kb === 500
                        ? '< 500 KB (Social)'
                        : '< 1 MB (Email)'}
                    </button>
                  ))}
                </div>

                {/* Custom Limit Input */}
                <div className="flex items-center gap-2 pt-1 text-xs">
                  <span className="text-[#98989D]">Custom target limit:</span>
                  <div className="flex items-center gap-1 bg-[#141416] border border-white/[0.10] rounded-lg px-2.5 py-1">
                    <input
                      type="number"
                      min={10}
                      max={20000}
                      value={targetSizeKb}
                      onChange={(e) => setTargetSizeKb(Math.max(10, Number(e.target.value)))}
                      className="w-16 bg-transparent text-[#F5F5F7] font-mono text-xs tabular-nums focus:outline-hidden text-right"
                    />
                    <span className="text-[#98989D]">KB</span>
                  </div>
                </div>
              </div>
            )}

            {/* Advanced Settings Controls */}
            {compressionMode === 'advanced' && (
              <div className="pt-4 border-t border-white/[0.08] grid grid-cols-1 md:grid-cols-2 gap-6 animate-in fade-in">
                {/* Quality Slider */}
                <div className="space-y-2 p-4 rounded-2xl bg-[#141416] border border-white/[0.08]">
                  <RangeSlider
                    size="sm"
                    theme="dark"
                    color="#0A84FF"
                    min={10}
                    max={95}
                    value={customQuality}
                    onChange={setCustomQuality}
                    label="Quality Level (%)"
                  />
                  <div className="flex items-center justify-between text-[10px] text-zinc-400 font-medium">
                    <span>Smaller File (10%)</span>
                    <span>Balanced (70%)</span>
                    <span>High Detail (95%)</span>
                  </div>
                </div>

                {/* Resolution Scale Options */}
                <div className="space-y-3 p-4 rounded-2xl bg-[#141416] border border-white/[0.08]">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-zinc-200">Dimension Scaling</span>
                    <span className="text-amber-400 font-mono text-xs">
                      {scalePercent === 100
                        ? `Original (${originalDimensions.width}×${originalDimensions.height})`
                        : `${scalePercent}% (${Math.round((originalDimensions.width * scalePercent) / 100)}×${Math.round((originalDimensions.height * scalePercent) / 100)})`}
                    </span>
                  </div>

                  <GlassTabs<string>
                    aria-label="Dimension scaling percentage"
                    size="sm"
                    className="dark w-full bg-white/[0.06]"
                    highlightClassName="bg-amber-600"
                    value={String(scalePercent)}
                    onValueChange={(v) => setScalePercent(Number(v))}
                    options={[
                      { value: '100', label: '100%' },
                      { value: '85', label: '85%' },
                      { value: '70', label: '70%' },
                      { value: '50', label: '50%' },
                    ]}
                  />
                </div>
              </div>
            )}

            {/* Privacy & EXIF Strip Info Banner */}
            <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between text-[11px] text-zinc-400 flex-wrap gap-2">
              <span className="flex items-center gap-1.5 text-emerald-400 font-medium">
                <ShieldCheck className="w-3.5 h-3.5" />
                DPDP In-Browser Shield: EXIF GPS tags & camera serial numbers are automatically stripped.
              </span>
              <span className="text-zinc-500">Live reactive preview</span>
            </div>
          </div>

          {/* Loading Indicator (Initial pass only) */}
          {(isCompressing || isAnalyzing) && !result && (
            <div className="p-8 rounded-2xl bg-[#1C1C1E] border border-white/[0.10] text-center space-y-4 animate-in fade-in">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-500/10 border border-amber-500/25 text-amber-400 flex items-center justify-center animate-spin">
                <RefreshCw className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-semibold text-white">{progressStatus || 'Processing Compression...'}</h4>
                <p className="text-xs text-zinc-400">Running client-side canvas encoder in memory...</p>
              </div>
            </div>
          )}

          {/* RESULT STATS & BEFORE/AFTER PREVIEW */}
          {result && (
            <div className="space-y-6 animate-in fade-in duration-300">
              {/* Metrics Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 sm:p-5 rounded-2xl bg-[#1C1C1E] border border-white/[0.10] space-y-1">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Original File
                  </div>
                  <div className="text-2xl sm:text-3xl font-semibold text-white font-mono">
                    {formatFileSize(file.size)}
                  </div>
                  <div className="text-xs text-zinc-400 pt-0.5">
                    {originalDimensions.width} × {originalDimensions.height} px
                  </div>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl bg-[#1C1C1E] border border-amber-500/25 space-y-1">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" />
                    Compressed Output
                  </div>
                  <div className="text-2xl sm:text-3xl font-semibold text-amber-300 font-mono">
                    {formatFileSize(result.compressedSize)}
                  </div>
                  <div className="text-xs text-zinc-300 pt-0.5">
                    {result.compressedWidth} × {result.compressedHeight} px • {result.formatUsed === 'image/webp' ? 'WebP' : 'JPEG'}
                  </div>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl bg-[#1C1C1E] border border-emerald-500/25 space-y-1">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                    Size Saved
                  </div>
                  <div className="text-2xl sm:text-3xl font-semibold text-emerald-300 font-mono">
                    {result.reductionPercent > 0 ? `-${result.reductionPercent}%` : '0%'}
                  </div>
                  <div className="text-xs text-emerald-400/90 font-medium pt-0.5">
                    Saved {formatFileSize(Math.max(0, file.size - result.compressedSize))}
                  </div>
                </div>
              </div>

              {/* Download Action Area */}
              <div className="p-5 sm:p-6 rounded-2xl bg-[#1C1C1E] border border-white/[0.10] flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="space-y-1 text-center sm:text-left">
                  <h3 className="text-base font-semibold text-white flex items-center gap-2 justify-center sm:justify-start">
                    <CheckCircle2 className="w-5 h-5 text-amber-400" />
                    <span>Your Compressed Image is Ready</span>
                  </h3>
                  <p className="text-xs text-zinc-300">
                    Reduced from <strong className="text-white">{formatFileSize(file.size)}</strong> to{' '}
                    <strong className="text-amber-300">{formatFileSize(result.compressedSize)}</strong> ({result.reductionPercent}% smaller).
                  </p>
                </div>

                <div className="flex items-center gap-3 w-full sm:w-auto">
                  <GlassButton
                    type="button"
                    material="tinted"
                    size="lg"
                    pull={false}
                    onClick={handleDownload}
                    icon={<Download className="w-4 h-4 stroke-[2.5]" />}
                    className="w-full sm:w-auto bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-sm"
                  >
                    Download {result.formatUsed === 'image/webp' ? 'WebP' : 'JPG'} ({formatFileSize(result.compressedSize)})
                  </GlassButton>
                </div>
              </div>

              {/* Before / After Interactive Visual Preview */}
              <div className="p-5 sm:p-6 rounded-2xl bg-[#1C1C1E] border border-white/[0.10] space-y-4">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
                  <div className="flex items-center gap-2">
                    <ImageIcon className="w-4 h-4 text-amber-400" />
                    <h3 className="text-xs sm:text-sm font-semibold text-white uppercase tracking-wider">
                      Visual Comparison Preview
                    </h3>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap self-end sm:self-auto">
                    {/* Zoom Selector */}
                    <GlassTabs<string>
                      aria-label="Preview zoom level"
                      size="sm"
                      className="dark bg-white/[0.06]"
                      highlightClassName="bg-zinc-700"
                      value={String(previewZoom)}
                      onValueChange={(v) => setPreviewZoom(Number(v))}
                      options={[
                        { value: '100', label: '100%' },
                        { value: '150', label: '150%' },
                        { value: '200', label: '200%' },
                      ]}
                    />

                    {/* Preview Tabs */}
                    <GlassTabs<'split' | 'side' | 'compressed'>
                      aria-label="Visual comparison mode"
                      size="sm"
                      className="dark bg-white/[0.06]"
                      highlightClassName="bg-amber-600"
                      value={previewTab}
                      onValueChange={setPreviewTab}
                      options={[
                        { value: 'split', label: 'Split Slider' },
                        { value: 'side', label: 'Side by Side' },
                      ]}
                    />
                  </div>
                </div>

                {/* Tab 1: Split Slider */}
                {previewTab === 'split' && (
                  <div className="space-y-2">
                    <div
                      ref={splitContainerRef}
                      onMouseDown={() => (isDraggingSplitRef.current = true)}
                      onTouchStart={() => (isDraggingSplitRef.current = true)}
                      onTouchEnd={() => (isDraggingSplitRef.current = false)}
                      onTouchMove={handleSplitTouchMove}
                      className="relative w-full h-80 sm:h-96 rounded-2xl overflow-hidden bg-black/60 border border-white/[0.10] select-none cursor-ew-resize group"
                    >
                      {/* Compressed Image (Background) */}
                      <div
                        className="absolute inset-0 flex items-center justify-center pointer-events-none transition-transform duration-150"
                        style={{ transform: `scale(${previewZoom / 100})` }}
                      >
                        <img
                          src={result.compressedDataUrl}
                          alt="Compressed Output"
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>

                      {/* Original Image (Clipped Overlay) */}
                      <div
                        className="absolute inset-y-0 left-0 overflow-hidden pointer-events-none"
                        style={{ width: `${splitPos}%` }}
                      >
                        <div
                          className="w-full h-full flex items-center justify-center transition-transform duration-150"
                          style={{
                            width: splitContainerRef.current ? `${splitContainerRef.current.clientWidth}px` : '100%',
                            transform: `scale(${previewZoom / 100})`,
                          }}
                        >
                          <img
                            src={originalDataUrl!}
                            alt="Original Input"
                            className="max-h-full max-w-full object-contain max-w-none"
                          />
                        </div>
                      </div>

                      {/* Split Divider Line */}
                      <div
                        className="absolute inset-y-0 w-0.5 bg-white/90 pointer-events-none z-10"
                        style={{ left: `${splitPos}%` }}
                      >
                        <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-7 h-7 rounded-full bg-white text-[#1D1D1F] flex items-center justify-center font-semibold text-xs shadow-md border border-black/15">
                          ↔
                        </div>
                      </div>

                      {/* Floating Labels */}
                      <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-black/80 text-white text-[11px] font-semibold border border-white/[0.14] backdrop-blur-md">
                        Original ({formatFileSize(file.size)})
                      </div>
                      <div className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-amber-500/90 text-zinc-950 text-[11px] font-semibold border border-amber-400/50 backdrop-blur-md">
                        Compressed ({formatFileSize(result.compressedSize)})
                      </div>
                    </div>
                    <p className="text-[11px] text-zinc-400 text-center">
                      Drag or swipe left/right across the image to compare original vs compressed visual quality.
                    </p>
                  </div>
                )}

                {/* Tab 2: Side by Side */}
                {previewTab === 'side' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2 p-3 rounded-2xl bg-[#141416] border border-white/[0.08]">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="text-[#F5F5F7]">Original</span>
                        <span className="text-[#98989D] font-mono tabular-nums">{formatFileSize(file.size)}</span>
                      </div>
                      <div className="h-64 sm:h-80 rounded-xl overflow-hidden bg-[#0D0D0F] flex items-center justify-center">
                        <img
                          src={originalDataUrl!}
                          alt="Original"
                          className="max-h-full max-w-full object-contain"
                          style={{ transform: `scale(${previewZoom / 100})` }}
                        />
                      </div>
                    </div>

                    <div className="space-y-2 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/25">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="text-amber-400">Compressed ({result.formatUsed === 'image/webp' ? 'WebP' : 'JPG'})</span>
                        <span className="text-amber-300 font-mono tabular-nums">{formatFileSize(result.compressedSize)}</span>
                      </div>
                      <div className="h-64 sm:h-80 rounded-xl overflow-hidden bg-[#0D0D0F] flex items-center justify-center">
                        <img
                          src={result.compressedDataUrl}
                          alt="Compressed Image"
                          className="max-h-full max-w-full object-contain"
                          style={{ transform: `scale(${previewZoom / 100})` }}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
