import React, { useState, useEffect } from 'react';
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
      <div className="bg-white dark:bg-[#0e0e14] border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 sm:p-6 shadow-xs dark:shadow-xl relative overflow-hidden transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-indigo-500 to-purple-600 text-white flex items-center justify-center shrink-0 shadow-lg shadow-indigo-500/20">
              <RotateCw className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                Page Organizer & Rotator
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400">
                Rotate orientation, reorder sequence, or delete unwanted pages.
              </p>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={onOpenUploader}
              className="px-3 py-2 rounded-xl bg-rose-950/60 hover:bg-rose-900/80 text-xs font-bold text-rose-300 border border-rose-800/80 transition-colors cursor-pointer flex items-center gap-1.5 active:scale-95"
              title="Remove or select another PDF file"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-400" />
              <span>Change<span className="hidden xs:inline"> / Remove</span> File</span>
            </button>
            <button
              type="button"
              onClick={rotateAll}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-xs font-bold text-slate-700 dark:text-zinc-200 border border-slate-300 dark:border-zinc-700 transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>Rotate All 90°</span>
            </button>
            <button
              type="button"
              onClick={resetAll}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-xs font-bold text-slate-700 dark:text-zinc-300 border border-slate-300 dark:border-zinc-700 transition-colors cursor-pointer"
            >
              Reset
            </button>
            <button
              type="button"
              disabled={isProcessing}
              onClick={handleExport}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Export<span className="hidden xs:inline"> PDF</span> ({pageOrder.length}<span className="hidden sm:inline"> Pages</span>)</span>
            </button>
          </div>
        </div>
      </div>

      {successMsg && (
        <div className="p-3.5 bg-emerald-950/70 border border-emerald-600 rounded-xl text-emerald-200 text-xs flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 bg-rose-950/70 border border-rose-600 rounded-xl text-rose-200 text-xs flex items-center gap-2 animate-in fade-in">
          <Info className="w-4 h-4 text-rose-400 shrink-0" />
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
              className="bg-white dark:bg-[#111118] border border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700 rounded-2xl p-3 shadow-xs dark:shadow-md space-y-2 flex flex-col justify-between group transition-colors"
            >
              {/* Header inside card */}
              <div className="flex items-center justify-between">
                <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 text-[11px] font-bold font-mono">
                  Pos #{index + 1} (Pg {pageNum})
                </span>
                <button
                  type="button"
                  onClick={() => deletePage(pageNum)}
                  className="p-1 rounded-md text-slate-400 dark:text-zinc-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                  title="Delete page"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Preview Thumbnail with Rotation */}
              <div className="relative aspect-[1/1.414] bg-slate-100 dark:bg-zinc-900 rounded-xl overflow-hidden border border-slate-200 dark:border-zinc-800 flex items-center justify-center">
                {pageObj && (
                  <img
                    src={pageObj.imageUri}
                    alt={`Page ${pageNum}`}
                    className="w-full h-full object-contain transition-transform duration-200"
                    style={{ transform: `rotate(${currentRotation}deg)` }}
                  />
                )}
                {currentRotation > 0 && (
                  <div className="absolute top-1.5 right-1.5 px-1.5 py-0.5 bg-black/80 rounded text-[9px] font-mono text-cyan-300 font-bold">
                    {currentRotation}°
                  </div>
                )}
              </div>

              {/* Bottom Controls: Rotate & Move */}
              <div className="flex items-center justify-between gap-1 pt-1 border-t border-slate-200 dark:border-zinc-800/80">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => movePage(index, 'left')}
                    disabled={index === 0}
                    className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 disabled:opacity-20 text-slate-700 dark:text-zinc-300 transition-colors cursor-pointer"
                    title="Move earlier"
                  >
                    <ArrowLeft className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => movePage(index, 'right')}
                    disabled={index === pageOrder.length - 1}
                    className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 disabled:opacity-20 text-slate-700 dark:text-zinc-300 transition-colors cursor-pointer"
                    title="Move later"
                  >
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => rotatePage(pageNum)}
                  className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-xs text-slate-700 dark:text-zinc-200 transition-colors cursor-pointer flex items-center gap-1"
                  title="Rotate 90 degrees"
                >
                  <RotateCw className="w-3 h-3 text-indigo-600 dark:text-cyan-400" />
                  <span className="text-[11px] font-medium">+90°</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Sticky Bottom Mobile Thumb-Zone Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-40 sm:hidden bg-white/90 dark:bg-[#0e0e14]/90 backdrop-blur-xl border-t border-slate-200 dark:border-zinc-800 shadow-[0_-4px_20px_rgba(0,0,0,0.08)] dark:shadow-[0_-4px_24px_rgba(0,0,0,0.5)] px-4 pt-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] transition-transform duration-200">
        <div className="flex items-center justify-between gap-3 max-w-lg mx-auto">
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-slate-800 dark:text-zinc-200 truncate">
              {documentInfo.name}
            </p>
            <p className="text-[10px] font-semibold text-slate-500 dark:text-zinc-400">
              {pageOrder.length} of {pages.length} pages
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={rotateAll}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 border border-slate-300 dark:border-zinc-700 text-xs font-bold active:scale-95 transition-all cursor-pointer"
              title="Rotate All 90°"
            >
              <RotateCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={isProcessing}
              onClick={handleExport}
              className="px-4 py-2 text-xs font-black text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 active:scale-95 rounded-xl shadow-md shadow-blue-600/30 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export ({pageOrder.length})</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
