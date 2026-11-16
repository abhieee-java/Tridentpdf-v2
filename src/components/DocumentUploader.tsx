import React, { useRef, useState } from 'react';
import {
  UploadCloud,
  FileText,
  Images,
  Loader2,
  AlertCircle,
  PlusCircle,
  HardDrive,
  Zap,
  Lock,
  Eye,
  EyeOff,
  KeyRound,
  X,
  RotateCw,
  Check
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  renderPdfToPages,
  formatFileSize,
  createPdfFromStampedImages,
  isPdfFileOrBlob
} from '../utils/pdfHelper';
import { DocumentInfo, DocumentPage } from '../types';
import { kindOf, formatBytes, formatEta } from './upload-tray';
import { cn } from '../lib/utils';

interface DocumentUploaderProps {
  onDocumentLoaded: (docInfo: DocumentInfo, pages: DocumentPage[]) => void;
  onAppendPages?: (newPages: DocumentPage[]) => void;
  isLoading: boolean;
  setIsLoading: (loading: boolean) => void;
  mode?: 'replace' | 'append';
}

interface UploadCardState {
  id: string;
  name: string;
  size: number;
  progress: number;
  status: 'uploading' | 'done' | 'error';
  tilt: number;
  errorMessage?: string;
  file: File;
}

export const DocumentUploader: React.FC<DocumentUploaderProps> = ({
  onDocumentLoaded,
  onAppendPages,
  isLoading,
  setIsLoading,
  mode = 'replace',
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const reduce = useReducedMotion();

  // Active fan-out upload cards
  const [uploadCards, setUploadCards] = useState<UploadCardState[]>([]);

  // Password-protected PDF prompt state
  const [pendingPdf, setPendingPdf] = useState<{
    buffer: ArrayBuffer;
    name: string;
    size: number;
  } | null>(null);
  const [pdfPassword, setPdfPassword] = useState<string>('');
  const [showPdfPassword, setShowPdfPassword] = useState<boolean>(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const updateCard = (id: string, patch: Partial<UploadCardState>) => {
    setUploadCards((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...patch } : c))
    );
  };

  const removeCard = (id: string) => {
    setUploadCards((prev) => prev.filter((c) => c.id !== id));
  };

  const processPdfWithPassword = async (
    arrayBuffer: ArrayBuffer,
    fileName: string,
    fileSize: number,
    pwd?: string,
    cardId?: string
  ) => {
    setIsLoading(true);
    setPasswordError(null);
    setErrorMessage(null);

    if (cardId) {
      updateCard(cardId, { progress: 0.55, status: 'uploading' });
    }

    try {
      const { pages, pdfBytes, isDigitallySigned } = await renderPdfToPages(arrayBuffer, pwd);

      if (cardId) {
        updateCard(cardId, { progress: 1, status: 'done' });
      }

      // Allow a brief 280ms beat for the user to perceive the satisfying checkmark pop-in
      await new Promise((res) => setTimeout(res, 280));

      if (mode === 'append' && onAppendPages) {
        onAppendPages(pages);
      } else {
        onDocumentLoaded(
          {
            name: fileName,
            type: 'pdf',
            pdfBytes,
            totalPages: pages.length,
            fileSize,
            isDigitallySigned,
          },
          pages
        );
      }
      setPendingPdf(null);
      setPdfPassword('');
    } catch (err: any) {
      if (
        err?.isPasswordProtected ||
        err?.message?.includes('PASSWORD_REQUIRED') ||
        err?.message?.toLowerCase().includes('password')
      ) {
        setPendingPdf({ buffer: arrayBuffer, name: fileName, size: fileSize });
        if (pwd) {
          setPasswordError('Incorrect password. Please verify and try again.');
        }
        if (cardId) {
          updateCard(cardId, {
            status: 'uploading',
            errorMessage: 'Password required',
          });
        }
      } else {
        const errorMsg =
          err?.message || 'Failed to read PDF document. The file may be damaged or not a valid PDF.';
        console.warn('PDF document parse notice:', errorMsg);
        setErrorMessage(errorMsg);
        if (cardId) {
          updateCard(cardId, { status: 'error', errorMessage: errorMsg });
        }
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleFiles = async (files: FileList | File[]) => {
    if (!files || files.length === 0) return;
    setErrorMessage(null);
    setPasswordError(null);
    setIsLoading(true);

    const fileList = Array.from(files);

    // Create animated fan-out cards with slight rotation tilt
    const newCards: UploadCardState[] = fileList.map((f, i) => ({
      id: `uc-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      name: f.name,
      size: f.size,
      progress: 0.2,
      status: 'uploading',
      tilt: (Math.random() - 0.5) * 12,
      file: f,
    }));

    setUploadCards(newCards);

    try {
      const firstFile = fileList[0];
      const isPdf = await isPdfFileOrBlob(firstFile);

      // Case 1: PDF Document
      if (isPdf) {
        updateCard(newCards[0].id, { progress: 0.45 });
        const arrayBuffer = await firstFile.arrayBuffer();
        await processPdfWithPassword(
          arrayBuffer,
          firstFile.name,
          firstFile.size,
          undefined,
          newCards[0].id
        );
        return;
      }

      // Case 2: One or multiple page images (JPG, PNG, WEBP)
      const imageFiles = fileList.filter((f) =>
        f.type.startsWith('image/') || /\.(jpe?g|png|webp)$/i.test(f.name)
      );

      if (imageFiles.length === 0) {
        setErrorMessage('Please select a PDF document or image files (JPG, PNG, WEBP).');
        if (newCards[0]) {
          updateCard(newCards[0].id, {
            status: 'error',
            errorMessage: 'Unsupported format. Choose PDF or images.',
          });
        }
        setIsLoading(false);
        return;
      }

      const totalSize = imageFiles.reduce((acc, f) => acc + f.size, 0);

      // Sort files by name naturally (page-1, page-2, etc.)
      imageFiles.sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
      );

      const pages: DocumentPage[] = [];

      for (let i = 0; i < imageFiles.length; i++) {
        const file = imageFiles[i];
        const cardMatch = newCards.find((c) => c.name === file.name) || newCards[0];
        if (cardMatch) {
          updateCard(cardMatch.id, {
            progress: Math.min(0.85, 0.2 + ((i + 1) / imageFiles.length) * 0.65),
          });
        }

        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.readAsDataURL(file);
        });

        // Get image natural dimensions
        const dims = await new Promise<{ w: number; h: number }>((resolve) => {
          const img = new Image();
          img.onload = () => resolve({ w: img.width, h: img.height });
          img.onerror = () => resolve({ w: 1200, h: 1600 });
          img.src = dataUrl;
        });

        pages.push({
          id: `img-page-${Date.now()}-${i + 1}-${Math.random().toString(36).substr(2, 4)}`,
          pageNumber: i + 1,
          originalWidth: dims.w,
          originalHeight: dims.h,
          imageUri: dataUrl,
          isStamped: true,
          rotationAngle: 0,
        });
      }

      // Mark cards done
      newCards.forEach((c) => updateCard(c.id, { progress: 1, status: 'done' }));

      // Settle animation
      await new Promise((res) => setTimeout(res, 280));

      if (mode === 'append' && onAppendPages) {
        onAppendPages(pages);
      } else {
        // Automatically compile images into a genuine PDF
        let generatedPdfBytes: Uint8Array | undefined;
        try {
          generatedPdfBytes = await createPdfFromStampedImages(pages);
        } catch (pdfErr) {
          console.warn('Could not pre-synthesize PDF from images:', pdfErr);
        }

        onDocumentLoaded(
          {
            name:
              imageFiles.length === 1
                ? imageFiles[0].name.replace(/\.[^/.]+$/, '') + '.pdf'
                : `${imageFiles.length}-Page-Document.pdf`,
            type: 'pdf',
            pdfBytes: generatedPdfBytes,
            totalPages: pages.length,
            fileSize: generatedPdfBytes ? generatedPdfBytes.byteLength : totalSize,
          },
          pages
        );
      }
    } catch (err: any) {
      console.error('Error processing document files:', err);
      const msg = err.message || 'Failed to read document. Please check the file and try again.';
      setErrorMessage(msg);
      newCards.forEach((c) => updateCard(c.id, { status: 'error', errorMessage: msg }));
    } finally {
      setIsLoading(false);
    }
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingPdf || !pdfPassword) return;
    processPdfWithPassword(
      pendingPdf.buffer,
      pendingPdf.name,
      pendingPdf.size,
      pdfPassword
    );
  };

  if (pendingPdf) {
    return (
      <div className="bg-white dark:bg-[#111118] rounded-2xl border border-amber-200 dark:border-amber-900/60 p-6 sm:p-8 shadow-[0_4px_20px_rgba(0,0,0,0.06)] dark:shadow-xl space-y-5 animate-in fade-in">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/80 border border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 shadow-xs">
              <Lock className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-[#1F1F24] dark:text-white">
                Password Protected PDF
              </h3>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5 truncate max-w-sm">
                "{pendingPdf.name}" ({formatFileSize(pendingPdf.size)}) is encrypted.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setPendingPdf(null);
              setPdfPassword('');
              setPasswordError(null);
            }}
            className="p-1.5 rounded-xl bg-[#FAFAFB] dark:bg-zinc-800 hover:bg-[#F1F1F4] dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-400 border border-[#E6E6EA] dark:border-zinc-700 transition-colors cursor-pointer"
            title="Cancel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {passwordError && (
          <div className="p-3 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs rounded-xl flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{passwordError}</span>
          </div>
        )}

        <form onSubmit={handlePasswordSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#1F1F24] dark:text-zinc-200 block">
              Enter Document Password
            </label>
            <div className="relative">
              <input
                type={showPdfPassword ? 'text' : 'password'}
                value={pdfPassword}
                onChange={(e) => setPdfPassword(e.target.value)}
                placeholder="Enter password..."
                autoFocus
                required
                className="w-full bg-[#FAFAFB] dark:bg-zinc-900 text-[#1F1F24] dark:text-white placeholder-[#8A8A95] dark:placeholder-zinc-500 border border-[#E6E6EA] dark:border-zinc-700 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-colors pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPdfPassword(!showPdfPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8A8A95] dark:text-zinc-400 hover:text-[#1F1F24] dark:hover:text-zinc-200 cursor-pointer p-1 transition-colors"
              >
                {showPdfPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={isLoading || !pdfPassword}
              className="flex-1 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-md shadow-blue-600/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Decrypting...</span>
                </>
              ) : (
                <>
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Unlock & Open PDF</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setPendingPdf(null);
                setPdfPassword('');
                setPasswordError(null);
              }}
              className="px-4 py-2.5 rounded-xl bg-[#FAFAFB] dark:bg-zinc-800 hover:bg-[#F1F1F4] dark:hover:bg-zinc-700 text-[#1F1F24] dark:text-zinc-300 font-semibold text-xs border border-[#E6E6EA] dark:border-zinc-700 transition-colors cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    );
  }

  const doneCount = uploadCards.filter((u) => u.status === 'done').length;

  return (
    <div
      id="document-uploader-dropzone"
      data-upload-area="true"
      className="bg-white dark:bg-[#111118] rounded-2xl border border-[#E6E6EA] dark:border-zinc-800 p-3.5 xs:p-5 sm:p-7 shadow-[0_2px_12px_rgba(0,0,0,0.04)] dark:shadow-xl space-y-4"
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="application/pdf,image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            handleFiles(e.target.files);
          }
          e.target.value = '';
        }}
      />

      <div
        role="button"
        tabIndex={0}
        aria-label={mode === 'append' ? 'Choose files to add pages' : 'Choose a PDF or page images'}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setDragOver(false);
          if (e.dataTransfer.files) handleFiles(e.dataTransfer.files);
        }}
        onClick={() => fileInputRef.current?.click()}
        className={`relative cursor-pointer rounded-2xl border-2 border-dashed transition-all p-5 xs:p-7 sm:p-10 text-center group ${
          dragOver
            ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/40 scale-[1.01]'
            : 'border-[#E6E6EA] dark:border-zinc-700 hover:border-blue-500 bg-[#FAFAFB] dark:bg-zinc-900/50 hover:bg-blue-50/40 dark:hover:bg-blue-950/20'
        }`}
      >
        <div className="flex flex-col items-center">
          <motion.div
            animate={
              dragOver && !reduce
                ? { y: [-2, -8, -2], scale: 1.1 }
                : { y: 0, scale: 1 }
            }
            transition={
              dragOver
                ? { y: { repeat: Infinity, duration: 1.1, ease: 'easeInOut' } }
                : { type: 'spring', stiffness: 300, damping: 18 }
            }
            className={`w-14 h-14 xs:w-16 xs:h-16 rounded-2xl flex items-center justify-center mb-3 xs:mb-4 transition-colors duration-200 shadow-2xs border ${
              dragOver
                ? 'bg-blue-600 text-white border-blue-500'
                : 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border-blue-100 dark:border-blue-900/40 group-hover:scale-105'
            }`}
          >
            {mode === 'append' ? (
              <PlusCircle className="w-7 h-7 xs:w-8 xs:h-8" />
            ) : (
              <UploadCloud className="w-7 h-7 xs:w-8 xs:h-8" />
            )}
          </motion.div>

          <h3 className="text-base sm:text-lg font-bold text-[#1F1F24] dark:text-white mb-1">
            {dragOver
              ? 'Drop files here to process'
              : mode === 'append'
              ? 'Add Pages to Document'
              : 'Open a PDF or page images'}
          </h3>
          <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 max-w-md mx-auto mb-3 xs:mb-4 leading-relaxed">
            Choose files or drop them here. PDF, JPG, PNG, and WebP are supported. Pages are prepared on your device.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-[10px] xs:text-[11px] sm:text-xs font-semibold border border-blue-200 dark:border-blue-800">
              <FileText className="w-3.5 h-3.5" /> PDF Documents
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[10px] xs:text-[11px] sm:text-xs font-semibold border border-indigo-200 dark:border-indigo-800">
              <Images className="w-3.5 h-3.5" /> Batch Page Images
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 text-[10px] xs:text-[11px] sm:text-xs font-semibold border border-emerald-200 dark:border-emerald-800">
              <Zap className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> 100% Client-Side • Volatile RAM
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-[#FAFAFB] dark:bg-zinc-800 text-[#1F1F24] dark:text-zinc-300 text-[10px] xs:text-[11px] sm:text-xs font-mono font-medium border border-[#E6E6EA] dark:border-zinc-700">
              <HardDrive className="w-3.5 h-3.5 text-zinc-600 dark:text-zinc-400" /> Live KB/MB tracking
            </span>
          </div>
        </div>
      </div>

      {/* Fan-Out Upload Cards Queue */}
      {uploadCards.length > 0 && (
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between px-1 text-muted-foreground text-xs">
            <span>
              <span className="text-foreground font-semibold tabular-nums">
                {doneCount}
              </span>{' '}
              of <span className="tabular-nums">{uploadCards.length}</span> processed
            </span>
            {doneCount > 0 && (
              <button
                type="button"
                onClick={() => setUploadCards((list) => list.filter((u) => u.status !== 'done'))}
                className="cursor-pointer text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline underline-offset-4"
              >
                Clear completed
              </button>
            )}
          </div>

          <ul className="grid gap-2">
            <AnimatePresence initial={false}>
              {uploadCards.map((card) => {
                const kind = kindOf(card.name);
                return (
                  <motion.li
                    key={card.id}
                    layout={!reduce}
                    initial={
                      reduce
                        ? { opacity: 0 }
                        : { opacity: 0, y: -24, rotate: card.tilt, scale: 0.95 }
                    }
                    animate={{ opacity: 1, y: 0, rotate: 0, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.94, x: 24, transition: { duration: 0.18 } }}
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className={cn(
                      'relative flex items-center gap-3 rounded-xl border bg-white dark:bg-zinc-900 p-3 shadow-xs transition-colors',
                      card.status === 'error'
                        ? 'border-destructive/40 bg-destructive/5'
                        : 'border-[#E6E6EA] dark:border-zinc-800'
                    )}
                  >
                    {/* Dog-ear colored file type badge */}
                    <span
                      className={cn(
                        'relative flex h-10 w-8 shrink-0 items-end justify-center rounded-md pb-1.5 font-bold font-mono text-[9px] tracking-wide [clip-path:polygon(0_0,70%_0,100%_22%,100%_100%,0_100%)]',
                        kind.className
                      )}
                    >
                      <span
                        aria-hidden
                        className="absolute top-0 right-0 size-2.5 rounded-bl-sm bg-black/25 dark:bg-white/25"
                      />
                      {kind.label}
                    </span>

                    {/* File details & animated progress */}
                    <div className="grid min-w-0 flex-1 gap-1.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="truncate font-medium text-sm text-[#1F1F24] dark:text-white">
                          {card.name}
                        </span>
                        <span className="shrink-0 text-muted-foreground text-xs tabular-nums">
                          {card.status === 'uploading' &&
                            `${Math.round(card.progress * 100)}%`}
                        </span>
                      </div>

                      {/* Progress bar with smooth collapse when finished */}
                      <div
                        aria-label={`${card.name} process progress`}
                        aria-valuemax={100}
                        aria-valuemin={0}
                        aria-valuenow={Math.round(card.progress * 100)}
                        role="progressbar"
                        className={cn(
                          'h-1.5 overflow-hidden rounded-full bg-muted dark:bg-zinc-800 transition-[height,opacity,margin] duration-500',
                          card.status === 'done' && '-my-0.75 h-0 opacity-0'
                        )}
                      >
                        <motion.div
                          initial={false}
                          animate={{ width: `${card.progress * 100}%` }}
                          transition={{ type: 'spring', stiffness: 120, damping: 20 }}
                          className={cn(
                            'h-full rounded-full',
                            card.status === 'error' ? 'bg-destructive' : 'bg-primary'
                          )}
                        />
                      </div>

                      <span
                        className="-mt-0.5 text-muted-foreground text-xs tabular-nums"
                        aria-live="polite"
                      >
                        {card.status === 'uploading' && (
                          <>
                            {formatBytes(card.size * card.progress)} of{' '}
                            {formatBytes(card.size)} · Client-side stream decoding
                          </>
                        )}
                        {card.status === 'done' && (
                          <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                            Ready in RAM · {formatBytes(card.size)}
                          </span>
                        )}
                        {card.status === 'error' && (
                          <span className="text-destructive font-medium">
                            {card.errorMessage || 'Processing interrupted'}
                          </span>
                        )}
                      </span>
                    </div>

                    {/* Actions / Status Icon */}
                    <div className="flex shrink-0 items-center gap-1">
                      <AnimatePresence initial={false} mode="popLayout">
                        {card.status === 'done' && (
                          <motion.span
                            key="done"
                            initial={reduce ? { opacity: 0 } : { scale: 0.6, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.6, opacity: 0 }}
                            transition={{ type: 'spring', stiffness: 520, damping: 26 }}
                            className="flex size-6 items-center justify-center rounded-full bg-emerald-600 text-white"
                          >
                            <Check className="w-3.5 h-3.5" strokeWidth={3} />
                          </motion.span>
                        )}
                        {card.status === 'error' && (
                          <motion.button
                            key="retry"
                            type="button"
                            onClick={() => handleFiles([card.file])}
                            initial={reduce ? { opacity: 0 } : { scale: 0.9, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.9, opacity: 0 }}
                            transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
                            aria-label={`Retry ${card.name}`}
                            className="flex h-8 cursor-pointer items-center gap-1 rounded-lg border bg-popover dark:bg-zinc-800 px-2.5 font-medium text-xs outline-none transition-[background-color,scale] hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97]"
                          >
                            <RotateCw className="w-3.5 h-3.5" />
                            Retry
                          </motion.button>
                        )}
                      </AnimatePresence>
                      <button
                        type="button"
                        onClick={() => removeCard(card.id)}
                        aria-label={`Remove ${card.name}`}
                        className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground outline-none transition-[background-color,color,scale] hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97]"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        </div>
      )}

      {errorMessage && (
        <div className="flex items-center gap-2 p-3 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/60 rounded-xl text-xs font-medium text-rose-700 dark:text-rose-300 animate-fadeIn">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}
    </div>
  );
};
