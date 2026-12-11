import React, { useState, useEffect } from 'react';
import { GlassButton } from '@/components/liquid-glass';
import {
  RotateCw,
  Trash2,
  Download,
  CheckCircle2,
  RefreshCw,
  FileCheck,
  Eye,
  SlidersHorizontal,
  Layers,
  ArrowLeft,
  ArrowRight,
  Info
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { DocumentInfo, DocumentPage } from '../types';
import { manipulatePdfPages, triggerFileDownload } from '../utils/pdfHelper';

interface PdfOrganizerToolProps {
  documentInfo: DocumentInfo;
  pages: DocumentPage[];
  onSwitchTool: (tool: 'home' | 'split' | 'sign' | 'merge' | 'organize') => void;
  onOpenUploader: () => void;
}

export const PdfOrganizerTool: React.FC<PdfOrganizerToolProps> = ({
  documentInfo,
  pages,
  onSwitchTool,
  onOpenUploader,
}) => {
  // Page sequence and rotations
  const [pageOrder, setPageOrder] = useState<number[]>(() => pages.map((p) => p.pageNumber));
  const [rotations, setRotations] = useState<Record<number, number>>({});
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (successMsg) {
      const t = setTimeout(() => setSuccessMsg(null), 5000);
      return () => clearTimeout(t);
    }
  }, [successMsg]);

  useEffect(() => {
    if (errorMsg) {
      const t = setTimeout(() => setErrorMsg(null), 5000);
      return () => clearTimeout(t);
    }
  }, [errorMsg]);

  const rotatePage = (pageNum: number) => {
    setRotations((prev) => ({
      ...prev,
      [pageNum]: ((prev[pageNum] || 0) + 90) % 360,
    }));
  };

  const rotateAll = () => {
    setRotations((prev) => {
      const next: Record<number, number> = {};
      pages.forEach((p) => {
        next[p.pageNumber] = ((prev[p.pageNumber] || 0) + 90) % 360;
      });
      return next;
    });
  };

  const deletePage = (pageNum: number) => {
    if (pageOrder.length <= 1 || pages.length <= 1) {
      setErrorMsg('Cannot delete the last remaining page in the document.');
      return;
    }
    setPageOrder((prev) => prev.filter((p) => p !== pageNum));
  };

  const movePage = (index: number, direction: 'left' | 'right') => {
    if (direction === 'left' && index === 0) return;
    if (direction === 'right' && index === pageOrder.length - 1) return;

    const targetIndex = direction === 'left' ? index - 1 : index + 1;
    const nextOrder = [...pageOrder];
    const [moved] = nextOrder.splice(index, 1);
    nextOrder.splice(targetIndex, 0, moved);
    setPageOrder(nextOrder);
  };

  const resetAll = () => {
    setPageOrder(pages.map((p) => p.pageNumber));
    setRotations({});
    setErrorMsg(null);
  };

  const handleExport = async () => {
    if (!documentInfo.pdfBytes) return;

    try {
      setIsProcessing(true);
      setErrorMsg(null);
      const outBytes = await manipulatePdfPages(
        documentInfo.pdfBytes,
        pageOrder,
        rotations
      );

      const cleanName = documentInfo.name.replace(/\.[^/.]+$/, '');
      triggerFileDownload(outBytes, `${cleanName}_organized.pdf`, 'application/pdf');

      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.8 },
      });

      setSuccessMsg(`Successfully exported ${pageOrder.length} organized pages!`);
    } catch (err: any) {
      console.error(err);
      setErrorMsg('Export failed: ' + (err?.message || 'Unknown error'));
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-6 pb-20 sm:pb-0 animate-in fade-in duration-200">
      {/* Header */}
      <div className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl p-5 sm:p-6 relative overflow-hidden transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 border border-[#0071E3]/20 dark:border-[#0A84FF]/25 text-[#0071E3] dark:text-[#0A84FF] flex items-center justify-center shrink-0">
              <RotateCw className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7] tracking-tight">
                Page Organizer & Rotator
              </h2>
              <p className="text-xs sm:text-sm text-[#6E6E73] dark:text-[#98989D]">
                Rotate orientation, reorder sequence, or delete unwanted pages.
              </p>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex items-center gap-2 flex-wrap">
            <GlassButton
              type="button"
              size="md"
              material="tinted"
              onClick={onOpenUploader}
              className="bg-rose-500/10 hover:bg-rose-500/15 dark:bg-rose-500/15 dark:hover:bg-rose-500/25 text-xs font-semibold text-rose-600 dark:text-rose-400"
              title="Remove or select another PDF file"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
              <span>Change<span className="hidden xs:inline"> / Remove</span> File</span>
            </GlassButton>
            <GlassButton
              type="button"
              size="md"
              material="tinted"
              onClick={rotateAll}
              className="bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>Rotate All 90°</span>
            </GlassButton>
            <GlassButton
              type="button"
              size="md"
              material="tinted"
              onClick={resetAll}
              className="bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-xs font-semibold text-[#6E6E73] dark:text-[#98989D]"
            >
              Reset
            </GlassButton>
            <GlassButton
              type="button"
              size="md"
              material="tinted"
              disabled={isProcessing}
              onClick={handleExport}
              className="bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#1E8EFF] text-white text-xs font-semibold tabular-nums"
            >
              <Download className="w-4 h-4" />
              <span>Export<span className="hidden xs:inline"> PDF</span> ({pageOrder.length}<span className="hidden sm:inline"> Pages</span>)</span>
            </GlassButton>
          </div>
        </div>
      </div>

      {successMsg && (
        <div className="p-3.5 bg-emerald-500/10 dark:bg-emerald-500/12 border border-emerald-500/25 rounded-xl text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 bg-rose-500/10 dark:bg-rose-500/12 border border-rose-500/25 rounded-xl text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2 animate-in fade-in">
          <Info className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Pages Grid */}
      <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 xs:gap-4">
        {pageOrder.map((pageNum, index) => {
          const pageObj = pages.find((p) => p.pageNumber === pageNum);
          const currentRotation = rotations[pageNum] || 0;

          return (
            <div
              key={`${pageNum}-${index}`}
              className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] hover:border-black/[0.16] dark:hover:border-white/[0.18] rounded-2xl p-3 space-y-2 flex flex-col justify-between group transition-colors"
            >
              {/* Header inside card */}
              <div className="flex items-center justify-between">
                <span className="px-2 py-0.5 rounded-md bg-[#F5F5F7] dark:bg-[#141416] text-[#1D1D1F] dark:text-[#F5F5F7] text-[11px] font-semibold font-mono tabular-nums">
                  Pos #{index + 1} (Pg {pageNum})
                </span>
                <button
                  type="button"
                  onClick={() => deletePage(pageNum)}
                  className="p-1 rounded-md text-[#8E8E93] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                  title="Delete page"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Preview Thumbnail with Rotation */}
              <div className="relative aspect-[1/1.414] bg-[#F5F5F7] dark:bg-[#141416] rounded-xl overflow-hidden border border-black/[0.08] dark:border-white/[0.08] flex items-center justify-center">
                {pageObj && (
                  <img
                    src={pageObj.imageUri}
                    alt={`Page ${pageNum}`}
                    className="w-full h-full object-contain transition-transform duration-200"
                    style={{ transform: `rotate(${currentRotation}deg)` }}
                  />
                )}
                {currentRotation > 0 && (
                  <div className="absolute top-1.5 right-1.5 px-1.5 py-0.5 bg-black/75 rounded text-[9px] font-mono text-white font-semibold tabular-nums">
                    {currentRotation}°
                  </div>
                )}
              </div>

              {/* Bottom Controls: Rotate & Move */}
              <div className="flex items-center justify-between gap-1 pt-1 border-t border-black/[0.06] dark:border-white/[0.08]">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => movePage(index, 'left')}
                    disabled={index === 0}
                    className="p-1.5 rounded-lg bg-[#F5F5F7] hover:bg-black/[0.07] dark:bg-white/[0.06] dark:hover:bg-white/[0.12] disabled:opacity-25 text-[#1D1D1F] dark:text-[#F5F5F7] transition-colors cursor-pointer"
                    title="Move earlier"
                  >
                    <ArrowLeft className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => movePage(index, 'right')}
                    disabled={index === pageOrder.length - 1}
                    className="p-1.5 rounded-lg bg-[#F5F5F7] hover:bg-black/[0.07] dark:bg-white/[0.06] dark:hover:bg-white/[0.12] disabled:opacity-25 text-[#1D1D1F] dark:text-[#F5F5F7] transition-colors cursor-pointer"
                    title="Move later"
                  >
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => rotatePage(pageNum)}
                  className="px-2 py-1 rounded-lg bg-[#F5F5F7] hover:bg-black/[0.07] dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-xs text-[#1D1D1F] dark:text-[#F5F5F7] transition-colors cursor-pointer flex items-center gap-1"
                  title="Rotate 90 degrees"
                >
                  <RotateCw className="w-3 h-3 text-[#0071E3] dark:text-[#0A84FF]" />
                  <span className="text-[11px] font-medium tabular-nums">+90°</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Sticky Bottom Mobile Thumb-Zone Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-40 sm:hidden bg-white/90 dark:bg-[#1C1C1E]/90 backdrop-blur-xl border-t border-black/[0.08] dark:border-white/[0.10] px-4 pt-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] transition-transform duration-200">
        <div className="flex items-center justify-between gap-3 max-w-lg mx-auto">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
              {documentInfo.name}
            </p>
            <p className="text-[10px] font-medium text-[#6E6E73] dark:text-[#98989D] tabular-nums">
              {pageOrder.length} of {pages.length} pages
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <GlassButton
              type="button"
              size="md"
              material="tinted"
              aria-label="Rotate All 90°"
              onClick={rotateAll}
              className="bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-[#1D1D1F] dark:text-[#F5F5F7] text-xs font-semibold"
              title="Rotate All 90°"
            >
              <RotateCw className="w-4 h-4" />
            </GlassButton>
            <GlassButton
              type="button"
              size="md"
              material="tinted"
              disabled={isProcessing}
              onClick={handleExport}
              className="text-xs font-semibold text-white bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#1E8EFF] tabular-nums"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export ({pageOrder.length})</span>
            </GlassButton>
          </div>
        </div>
      </div>
    </div>
  );
};
