import React, { useState, useEffect } from 'react';
import { PDFDocument } from 'pdf-lib';
import {
  GlassDialog,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog';
import { needsNativeExport } from '../utils/pdfPreservation';
import JSZip from 'jszip';
import { DocumentInfo, DocumentPage, SignatureData, SignaturePlacement } from '../types';
import {
  stampSignatureOnPdf,
  createPdfFromStampedImages,
  manipulatePdfPages,
  triggerFileDownload,
  isValidPdfBytes
} from '../utils/pdfHelper';
import { calculateSignaturePlacement } from '../utils/imageHelper';
import {
  Download as DownloadIcon,
  FileText as FileTextIcon,
  Archive as ArchiveIcon,
  Printer as PrinterIcon,
  CheckCircle2 as CheckCircle2Icon,
  Loader2 as Loader2Icon,
  X as XIcon,
  ShieldCheck as ShieldCheckIcon,
  ExternalLink as ExternalLinkIcon,
  AlertCircle as AlertCircleIcon,
  RefreshCw as RefreshCwIcon
} from 'lucide-react';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  documentInfo: DocumentInfo;
  pages: DocumentPage[];
  signature: SignatureData | null;
  placement: SignaturePlacement;
  activePageIndex: number;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  documentInfo,
  pages,
  signature,
  placement,
  activePageIndex,
}) => {
  const [isExporting, setIsExporting] = useState<string | null>(null);
  const [exportSuccess, setExportSuccess] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportedBlobUrl, setExportedBlobUrl] = useState<string | null>(null);
  const [lastExportedType, setLastExportedType] = useState<'pdf' | 'zip' | 'single' | null>(null);

  // Cleanup exported Blob URL on unmount or replacement to free memory
  useEffect(() => {
    return () => {
      if (exportedBlobUrl) {
        try {
          URL.revokeObjectURL(exportedBlobUrl);
        } catch {}
      }
    };
  }, [exportedBlobUrl]);

  if (!isOpen) return null;

  const stampedPagesList = pages.filter((p) => p.isStamped).map((p) => p.pageNumber);
  const totalPages = pages.length;
  // If user hasn't explicitly unchecked pages, stamp all pages
  const effectivePagesToStamp =
    stampedPagesList.length > 0 ? stampedPagesList : pages.map((p) => p.pageNumber);

  // Helper to composite signature onto a page canvas for image export
  const compositePageToCanvas = async (page: DocumentPage): Promise<HTMLCanvasElement> => {
    const canvas = document.createElement('canvas');
    const img = new Image();
    img.crossOrigin = 'anonymous';

    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = reject;
      img.src = page.imageUri;
    });

    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas context unavailable');

    // Draw base page
    ctx.drawImage(img, 0, 0);

    // If page is stamped and signature exists, draw signature
    if (page.isStamped && signature?.dataUrl) {
      const sigImg = new Image();
      sigImg.crossOrigin = 'anonymous';
      await new Promise<void>((resolve, reject) => {
        sigImg.onload = () => resolve();
        sigImg.onerror = reject;
        sigImg.src = signature.dataUrl;
      });

      const sigAspect = sigImg.width / sigImg.height;
      const { centerX, centerY, width: sigWidth, height: sigHeight } =
        calculateSignaturePlacement(canvas.width, canvas.height, sigAspect, placement);

      ctx.save();
      ctx.globalAlpha = placement.opacity;

      // Translate to exact center of signature for rotation
      ctx.translate(centerX, centerY);
      ctx.rotate((placement.rotation * Math.PI) / 180);
      ctx.drawImage(sigImg, -sigWidth / 2, -sigHeight / 2, sigWidth, sigHeight);

      // Draw optional date
      if (placement.includeDate && placement.dateText) {
        ctx.font = `bold ${Math.max(12, Math.round(canvas.width * 0.016))}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle = '#334155';
        ctx.textAlign = 'center';
        ctx.fillText(placement.dateText, 0, sigHeight / 2 + Math.round(canvas.width * 0.018));
      }

      ctx.restore();
    }

    return canvas;
  };

  // 1. Export as PDF
  const handleExportPdf = async () => {
    setIsExporting('pdf');
    setExportError(null);
    setExportSuccess(null);
    try {
      let pdfBytes: Uint8Array;

      const pageRotations: Record<number, number> = {};
      pages.forEach((p) => {
        if (p.rotationAngle) pageRotations[p.pageNumber] = p.rotationAngle;
      });

      const hasAddedPages = pages.some(
        (p) => p.id.startsWith('page-blank-') || p.id.startsWith('page-dup-')
      );

      if (
        documentInfo.type === 'pdf' &&
        documentInfo.pdfBytes &&
        isValidPdfBytes(documentInfo.pdfBytes) &&
        !hasAddedPages
      ) {
        // Keep native PDF content. Turning a failed edit into page images would
        // discard searchable text, links, form fields and document metadata.
        if (signature?.dataUrl) {
          // Stamp directly onto native PDF
          pdfBytes = await stampSignatureOnPdf(
            documentInfo.pdfBytes,
            signature.dataUrl,
            placement,
            effectivePagesToStamp,
            pageRotations
          );
        } else {
          // Export native PDF with any rotations or page ordering
          pdfBytes = await manipulatePdfPages(
            documentInfo.pdfBytes,
            pages.map((p) => p.pageNumber),
            pageRotations
          );
        }
      } else {
        if (documentInfo.type === 'pdf' && documentInfo.pdfBytes) {
          const original = await PDFDocument.load(documentInfo.pdfBytes, { updateMetadata: false });
          if (needsNativeExport(original)) throw new Error('Adding pages this way would remove information from the original PDF. Export the original page set to keep it intact.');
        }
        // Create PDF from page images
        pdfBytes = await createPdfFromStampedImages(
          pages,
          signature?.dataUrl || null,
          placement,
          effectivePagesToStamp
        );
      }

      const cleanDocName = documentInfo.name.replace(/\.[^/.]+$/, '');
      const filename = `${cleanDocName}_Signed.pdf`;
      const blobUrl = triggerFileDownload(pdfBytes, filename, 'application/pdf');

      setExportedBlobUrl(blobUrl);
      setLastExportedType('pdf');
      setExportSuccess(`Signed PDF downloaded successfully!`);
      setTimeout(() => {
        onClose();
      }, 1000);
    } catch (err: any) {
      console.error('PDF export error:', err);
      setExportError(
        err?.message || 'Failed to generate signed PDF. Please verify the document and try again.'
      );
    } finally {
      setIsExporting(null);
    }
  };

  // 2. Export All Pages as ZIP
  const handleExportZip = async () => {
    if (!signature?.dataUrl) return;
    setIsExporting('zip');
    setExportError(null);
    setExportSuccess(null);
    try {
      const zip = new JSZip();
      const cleanDocName = documentInfo.name.replace(/\.[^/.]+$/, '');
      const folder = zip.folder(`${cleanDocName}_Signed_Pages`) || zip;

      for (const page of pages) {
        const canvas = await compositePageToCanvas(page);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
        const base64Data = dataUrl.replace(/^data:image\/jpeg;base64,/, '');
        folder.file(`Page_${page.pageNumber}_Signed.jpg`, base64Data, { base64: true });
      }

      const content = await zip.generateAsync({ type: 'blob' });
      const filename = `${cleanDocName}_Signed_Pages.zip`;
      const blobUrl = triggerFileDownload(content, filename, 'application/zip');

      setExportedBlobUrl(blobUrl);
      setLastExportedType('zip');
      setExportSuccess('ZIP package downloaded successfully!');
      setTimeout(() => {
        onClose();
      }, 1000);
    } catch (err: any) {
      console.error('ZIP export error:', err);
      setExportError('Failed to generate ZIP archive. Please try again.');
    } finally {
      setIsExporting(null);
    }
  };

  // 3. Export Single Page
  const handleExportSinglePage = async () => {
    setIsExporting('single');
    setExportError(null);
    setExportSuccess(null);
    try {
      const targetPage = pages[activePageIndex] || pages[0];
      const canvas = await compositePageToCanvas(targetPage);
      canvas.toBlob(
        (blob) => {
          if (blob) {
            const filename = `Page_${targetPage.pageNumber}_Signed.jpg`;
            const blobUrl = triggerFileDownload(blob, filename, 'image/jpeg');
            setExportedBlobUrl(blobUrl);
            setLastExportedType('single');
            setExportSuccess(`Page ${targetPage.pageNumber} downloaded successfully!`);
          }
        },
        'image/jpeg',
        0.95
      );
    } catch (err: any) {
      console.error(err);
      setExportError('Failed to export single page.');
    } finally {
      setIsExporting(null);
    }
  };

  // 4. Print via iframe (popup blocker-safe, iframe-compatible)
  const handlePrint = async () => {
    setIsExporting('print');
    setExportError(null);
    setExportSuccess(null);
    try {
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      iframe.style.visibility = 'hidden';
      document.body.appendChild(iframe);

      const doc = iframe.contentWindow?.document;
      if (!doc) {
        throw new Error('Print frame unavailable');
      }

      doc.open();
      doc.write(`
        <!DOCTYPE html>
        <html>
        <head>
          <title>${documentInfo.name} - Signed Document</title>
          <style>
            @page { margin: 0; size: auto; }
            body { margin: 0; padding: 0; background: #fff; }
            .page-container { page-break-after: always; display: flex; justify-content: center; align-items: center; width: 100vw; height: 100vh; }
            img { max-width: 100%; max-height: 100%; object-fit: contain; }
          </style>
        </head>
        <body>
          <div id="print-content"></div>
        </body>
        </html>
      `);
      doc.close();

      const printContainer = doc.getElementById('print-content');

      for (const page of pages) {
        const canvas = await compositePageToCanvas(page);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
        const pageDiv = doc.createElement('div');
        pageDiv.className = 'page-container';
        const pageImg = doc.createElement('img');
        pageImg.src = dataUrl;
        pageDiv.appendChild(pageImg);
        printContainer?.appendChild(pageDiv);
      }

      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setTimeout(() => {
          iframe.remove();
        }, 1200);
        setIsExporting(null);
      }, 700);
    } catch (err: any) {
      console.error(err);
      setExportError('Print failed to initialize.');
      setIsExporting(null);
    }
  };

  return (
    <GlassDialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <GlassDialogContent
        id="download-signed-documents-section"
        aria-label="Choose Download Format"
        className="max-w-md"
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3 pb-2 border-b border-black/10 dark:border-white/10">
          <div>
            <GlassDialogTitle>Choose Download Format</GlassDialogTitle>
            <GlassDialogDescription className="mt-1">
              Select your preferred export method
            </GlassDialogDescription>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close download dialog"
            className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-zinc-500 dark:text-zinc-400 transition-colors cursor-pointer shrink-0"
          >
            <XIcon className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="min-h-0 max-h-[68vh] overflow-y-auto space-y-3 pr-0.5">
          {/* Option 1: Complete PDF */}
          <button
            type="button"
            disabled={isExporting !== null}
            onClick={handleExportPdf}
            className="w-full flex items-center justify-between p-3.5 rounded-2xl border border-[#0071E3]/25 dark:border-[#0A84FF]/30 bg-[#0071E3]/8 dark:bg-[#0A84FF]/12 hover:bg-[#0071E3]/12 dark:hover:bg-[#0A84FF]/18 active:scale-[0.99] transition-colors text-left group cursor-pointer gap-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-10 h-10 rounded-xl bg-[#0071E3] dark:bg-[#0A84FF] text-white flex items-center justify-center shrink-0">
                {isExporting === 'pdf' ? (
                  <Loader2Icon className="w-5 h-5 animate-spin" />
                ) : (
                  <FileTextIcon className="w-5 h-5" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <span className="block text-xs sm:text-sm font-semibold truncate">
                  Download as Individual PDF File
                </span>
                <span className="block text-[11px] opacity-70 truncate">
                  Complete signed PDF document (.pdf)
                </span>
              </div>
            </div>
            <DownloadIcon className="w-4 h-4 text-[#0071E3] dark:text-[#0A84FF] shrink-0" />
          </button>

          {/* Option 2: Download ZIP of all pages */}
          <button
            type="button"
            disabled={isExporting !== null}
            onClick={handleExportZip}
            className="w-full flex items-center justify-between p-3.5 rounded-2xl border border-black/[0.08] dark:border-white/[0.10] bg-black/[0.03] dark:bg-white/[0.04] hover:border-[#0071E3]/35 dark:hover:border-[#0A84FF]/35 active:scale-[0.99] transition-colors text-left group cursor-pointer gap-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-10 h-10 rounded-xl bg-black/[0.05] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-[#F5F5F7] flex items-center justify-center shrink-0">
                {isExporting === 'zip' ? (
                  <Loader2Icon className="w-5 h-5 animate-spin" />
                ) : (
                  <ArchiveIcon className="w-5 h-5" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <span className="block text-xs sm:text-sm font-semibold truncate">
                  Download as ZIP File
                </span>
                <span className="block text-[11px] opacity-70 truncate">
                  All pages bundled as separate images (.zip)
                </span>
              </div>
            </div>
            <DownloadIcon className="w-4 h-4 opacity-50 group-hover:opacity-100 group-hover:text-[#0071E3] dark:group-hover:text-[#0A84FF] transition-colors shrink-0" />
          </button>

          {/* Success Banner */}
          {exportSuccess && (
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-200 text-xs font-medium rounded-xl flex items-center gap-2 animate-in fade-in animate-success-pulse">
              <CheckCircle2Icon className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="font-bold">{exportSuccess}</span>
            </div>
          )}

          {/* Error Banner */}
          {exportError && (
            <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-rose-800 dark:text-rose-200 text-xs font-medium rounded-xl flex items-start gap-2">
              <AlertCircleIcon className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <p className="text-[11px] text-rose-700 dark:text-rose-300">{exportError}</p>
            </div>
          )}

          {/* Subtle note */}
          <div className="pt-1 flex items-center justify-center gap-1 text-[10px] opacity-70">
            <ShieldCheckIcon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Secure 100% offline client-side generation.</span>
          </div>
        </div>
      </GlassDialogContent>
    </GlassDialog>
  );
};

