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
  X
} from 'lucide-react';
import { renderPdfToPages, formatFileSize, getPerformanceAssessment, createPdfFromStampedImages, isPdfFileOrBlob } from '../utils/pdfHelper';
import { DocumentInfo, DocumentPage } from '../types';
import { revealElement } from '../utils/scrollHelper';

interface DocumentUploaderProps {
  onDocumentLoaded: (docInfo: DocumentInfo, pages: DocumentPage[]) => void;
  onAppendPages?: (newPages: DocumentPage[]) => void;
  isLoading: boolean;
  setIsLoading: (loading: boolean) => void;
  mode?: 'replace' | 'append';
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
  const [loadingFileMeta, setLoadingFileMeta] = useState<{
    name: string;
    size: number;
    count: number;
  } | null>(null);

  // Password-protected PDF prompt state
  const [pendingPdf, setPendingPdf] = useState<{
    buffer: ArrayBuffer;
    name: string;
    size: number;
  } | null>(null);
  const [pdfPassword, setPdfPassword] = useState<string>('');
  const [showPdfPassword, setShowPdfPassword] = useState<boolean>(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const processPdfWithPassword = async (
    arrayBuffer: ArrayBuffer,
    fileName: string,
    fileSize: number,
    pwd?: string
  ) => {
    setIsLoading(true);
    setPasswordError(null);
    setErrorMessage(null);

    try {
      const { pages, pdfBytes, isDigitallySigned } = await renderPdfToPages(arrayBuffer, pwd);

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
      if (err?.isPasswordProtected || err?.message?.includes('PASSWORD_REQUIRED') || err?.message?.toLowerCase().includes('password')) {
        setPendingPdf({ buffer: arrayBuffer, name: fileName, size: fileSize });
        if (pwd) {
          setPasswordError('Incorrect password. Please verify and try again.');
        }
      } else {
        const errorMsg =
          err?.message || 'Failed to read PDF document. The file may be damaged or not a valid PDF.';
        console.warn('PDF document parse notice:', errorMsg);
        setErrorMessage(errorMsg);
      }
    } finally {
      setIsLoading(false);
      setLoadingFileMeta(null);
    }
  };

  const handleFiles = async (files: FileList | File[]) => {
    if (!files || files.length === 0) return;
    setErrorMessage(null);
    setPasswordError(null);
    setIsLoading(true);

    try {
      const firstFile = files[0];
      const isPdf = await isPdfFileOrBlob(firstFile);

      // Case 1: PDF Document
      if (isPdf) {
        setLoadingFileMeta({
          name: firstFile.name,
          size: firstFile.size,
          count: 1,
        });

        const arrayBuffer = await firstFile.arrayBuffer();
        await processPdfWithPassword(arrayBuffer, firstFile.name, firstFile.size);
        return;
      }

      // Case 2: One or multiple page images (JPG, PNG, WEBP)
      const imageFiles = Array.from(files).filter((f) =>
        f.type.startsWith('image/') || /\.(jpe?g|png|webp)$/i.test(f.name)
      );

      if (imageFiles.length === 0) {
        setErrorMessage('Please select a PDF document or image files (JPG, PNG, WEBP).');
        setIsLoading(false);
        return;
      }

      const totalSize = imageFiles.reduce((acc, f) => acc + f.size, 0);
      setLoadingFileMeta({
        name: imageFiles.length === 1 ? imageFiles[0].name : `${imageFiles.length} Images`,
        size: totalSize,
        count: imageFiles.length,
      });

      // Sort files by name naturally (page-1, page-2, etc.)
      imageFiles.sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
      );

      const pages: DocumentPage[] = [];

      for (let i = 0; i < imageFiles.length; i++) {
        const file = imageFiles[i];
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

      if (mode === 'append' && onAppendPages) {
        onAppendPages(pages);
      } else {
        // Automatically compile images into a genuine PDF so all PDF tools can use it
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
      setErrorMessage(
        err.message || 'Failed to read document. Please check the file and try again.'
      );
    } finally {
      setIsLoading(false);
      setLoadingFileMeta(null);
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

  return (
    <div id="document-uploader-dropzone" data-upload-area="true" className="bg-white dark:bg-[#111118] rounded-2xl border border-[#E6E6EA] dark:border-zinc-800 p-3.5 xs:p-5 sm:p-7 shadow-[0_2px_12px_rgba(0,0,0,0.04)] dark:shadow-xl">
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
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          if (e.dataTransfer.files) handleFiles(e.dataTransfer.files);
        }}
        onClick={() => fileInputRef.current?.click()}
        className={`relative cursor-pointer rounded-2xl border-2 border-dashed transition-all p-5 xs:p-7 sm:p-12 text-center group ${
          dragOver
            ? 'border-blue-500 bg-blue-50/60 dark:bg-blue-950/40 scale-[1.01]'
            : 'border-[#E6E6EA] dark:border-zinc-700 hover:border-blue-500 bg-[#FAFAFB] dark:bg-zinc-900/50 hover:bg-blue-50/40 dark:hover:bg-blue-950/20'
        }`}
      >
        {isLoading ? (
          <div className="py-6 sm:py-8 flex flex-col items-center justify-center gap-4 relative overflow-hidden">
            {/* Shimmer overlay */}
            <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-blue-500/10 to-transparent pointer-events-none" />

            {/* Glowing active loader */}
            <div className="relative">
              <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-950/80 border border-blue-200 dark:border-blue-700/80 flex items-center justify-center shadow-md">
                <Loader2 className="w-7 h-7 text-blue-600 dark:text-cyan-400 animate-spin" />
              </div>
              <div className="absolute -inset-1 rounded-2xl bg-blue-500/20 blur-md -z-10 animate-pulse" />
            </div>

            <div className="text-center space-y-1.5 max-w-sm z-10">
              <p className="text-sm font-bold text-[#1F1F24] dark:text-white tracking-tight">
                {loadingFileMeta
                  ? `Processing ${loadingFileMeta.name}`
                  : 'Decoding PDF Pages & Generating Previews...'}
              </p>
              {loadingFileMeta ? (
                <div className="flex items-center justify-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-900/60 text-blue-700 dark:text-cyan-300 font-mono font-bold text-xs border border-blue-200 dark:border-blue-800/80">
                    {formatFileSize(loadingFileMeta.size)}
                  </span>
                  <span className="text-xs text-zinc-600 dark:text-zinc-400">
                    Client-side stream decoding
                  </span>
                </div>
              ) : (
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  Instant client-side rasterization via WebAssembly
                </p>
              )}
            </div>

            {/* Mini document skeleton preview lines */}
            <div className="w-full max-w-xs space-y-2 p-3 rounded-xl bg-[#FAFAFB] dark:bg-zinc-950/60 border border-[#E6E6EA] dark:border-zinc-800/80">
              <div className="flex items-center justify-between">
                <div className="w-20 h-2.5 rounded bg-blue-200 dark:bg-blue-900/40 animate-pulse" />
                <div className="w-8 h-2.5 rounded bg-[#E6E6EA] dark:bg-zinc-800 animate-pulse" />
              </div>
              <div className="w-full h-1.5 rounded-full bg-[#E6E6EA] dark:bg-zinc-800 overflow-hidden">
                <div className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full w-4/5 animate-pulse" />
              </div>
              <div className="flex items-center justify-between text-[10px] text-[#8A8A95] dark:text-zinc-500 font-mono">
                <span>Rasterizing pages</span>
                <span>Near-instant</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center">
            <div className={`w-14 h-14 xs:w-16 xs:h-16 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-3 xs:mb-4 group-hover:scale-105 transition-transform duration-200 shadow-2xs border border-blue-100 dark:border-blue-900/40 ${dragOver ? 'scale-110' : ''}`}>
              {mode === 'append' ? (
                <PlusCircle className="w-7 h-7 xs:w-8 xs:h-8" />
              ) : (
                <UploadCloud className="w-7 h-7 xs:w-8 xs:h-8" />
              )}
            </div>

            <h3 className="text-base sm:text-lg font-bold text-[#1F1F24] dark:text-white mb-1">
              {mode === 'append' ? 'Add Pages to Document' : 'Select Document or Multi-Page Images'}
            </h3>
            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 max-w-md mx-auto mb-3 xs:mb-4 leading-relaxed">
              Upload any <strong className="text-[#1F1F24] dark:text-zinc-200 font-semibold">PDF document</strong> or <strong className="text-[#1F1F24] dark:text-zinc-200 font-semibold">page photos/scans</strong> (JPG, PNG). All pages are processed locally with zero quality loss.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 mb-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-[10px] xs:text-[11px] sm:text-xs font-semibold border border-blue-200 dark:border-blue-800">
                <FileText className="w-3.5 h-3.5" /> PDF Documents
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[10px] xs:text-[11px] sm:text-xs font-semibold border border-indigo-200 dark:border-indigo-800">
                <Images className="w-3.5 h-3.5" /> Batch Page Images
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 text-[10px] xs:text-[11px] sm:text-xs font-semibold border border-emerald-200 dark:border-emerald-800">
                <Zap className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> 100% Client-Side • Volatile RAM Only
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-[#FAFAFB] dark:bg-zinc-800 text-[#1F1F24] dark:text-zinc-300 text-[10px] xs:text-[11px] sm:text-xs font-mono font-medium border border-[#E6E6EA] dark:border-zinc-700">
                <HardDrive className="w-3.5 h-3.5 text-zinc-600 dark:text-zinc-400" /> Live KB/MB tracking
              </span>
            </div>
          </div>
        )}
      </div>

      {errorMessage && (
        <div className="mt-4 flex items-center gap-2 p-3 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/60 rounded-xl text-xs font-medium text-rose-700 dark:text-rose-300 animate-fadeIn">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}
    </div>
  );
};
