import React from 'react';
import { FileText, Loader2, Sparkles, Cpu, Layers } from 'lucide-react';

interface PdfLoadingSkeletonProps {
  fileName?: string;
  fileSize?: string;
  stepMessage?: string;
  pageCountEstimate?: number;
}

/**
 * Ultra-fast, hardware-accelerated Loading Skeleton Effect for PDF uploading & rendering.
 * Matches exact dimensions of the target Document Workspace (Header banner, Sidebar controls, Main Canvas).
 * Renders instantly without causing any JS lag or slowing down pdf-lib/pdfjs WebAssembly rendering.
 */
export const PdfLoadingSkeleton: React.FC<PdfLoadingSkeletonProps> = ({
  fileName = 'Processing Document...',
  fileSize,
  stepMessage = 'Decoding PDF structure & rasterizing vector page canvases...',
  pageCountEstimate = 3,
}) => {
  return (
    <div className="space-y-6 animate-fadeIn w-full max-w-7xl mx-auto" aria-busy="true" aria-label="Loading document workspace">
      {/* 1. TOP DOCUMENT BANNER SKELETON */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.08] dark:border-white/[0.10] relative overflow-hidden">
        {/* Shimmer sweep effect */}
        <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.6s_infinite] bg-gradient-to-r from-transparent via-black/[0.04] dark:via-white/[0.05] to-transparent pointer-events-none" />

        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 border border-[#0071E3]/20 dark:border-[#0A84FF]/25 flex items-center justify-center shrink-0">
            <Loader2 className="w-5 h-5 text-[#0071E3] dark:text-[#0A84FF] animate-spin" />
          </div>
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate max-w-xs sm:max-w-md">
                {fileName}
              </span>
              {fileSize && (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 text-[#0071E3] dark:text-[#0A84FF] border border-[#0071E3]/20 dark:border-[#0A84FF]/25 tabular-nums">
                  {fileSize}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-xs text-[#6E6E73] dark:text-[#98989D]">
              <div className="w-24 h-2.5 rounded-md bg-black/[0.08] dark:bg-white/[0.10] animate-pulse" />
              <span>•</span>
              <span className="text-[#0071E3] dark:text-[#0A84FF] font-medium text-xs flex items-center gap-1">
                <Cpu className="w-3 h-3 text-[#0071E3] dark:text-[#0A84FF] shrink-0" />
                <span className="truncate">{stepMessage}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Action button skeletons */}
        <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
          <div className="w-24 h-8 rounded-xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.10] animate-pulse" />
          <div className="w-28 h-8 rounded-xl bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 border border-[#0071E3]/20 dark:border-[#0A84FF]/25 animate-pulse" />
        </div>
      </div>

      {/* 2. TWO-COLUMN WORKSPACE SKELETON */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Controls & Creator Skeletons (5 Cols) */}
        <div className="lg:col-span-5 space-y-5">
          {/* Box 1: Signature/Tool Creator Skeleton */}
          <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.08] dark:border-white/[0.10] p-5 space-y-4 relative overflow-hidden">
            <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.8s_infinite] bg-gradient-to-r from-transparent via-black/[0.04] dark:via-white/[0.05] to-transparent pointer-events-none" />
            
            <div className="flex items-center justify-between pb-3 border-b border-black/[0.08] dark:border-white/[0.08]">
              <div className="w-36 h-4 rounded-md bg-black/[0.08] dark:bg-white/[0.10] animate-pulse" />
              <div className="w-16 h-3 rounded-md bg-black/[0.08] dark:bg-white/[0.10] animate-pulse" />
            </div>

            {/* Mode selection tabs skeleton */}
            <div className="grid grid-cols-3 gap-2">
              <div className="h-9 rounded-xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] animate-pulse" />
              <div className="h-9 rounded-xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] animate-pulse" />
              <div className="h-9 rounded-xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] animate-pulse" />
            </div>

            {/* Canvas pad placeholder skeleton */}
            <div className="h-36 rounded-xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.10] flex flex-col items-center justify-center gap-2 p-4">
              <div className="w-3/4 h-3 rounded-md bg-black/[0.08] dark:bg-white/[0.10] animate-pulse" />
              <div className="w-1/2 h-2.5 rounded-md bg-black/[0.06] dark:bg-white/[0.08] animate-pulse" />
            </div>
          </div>

          {/* Box 2: Positioning Controls Skeleton */}
          <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.08] dark:border-white/[0.10] p-5 space-y-4 relative overflow-hidden">
            <div className="absolute inset-0 -translate-x-full animate-[shimmer_2.0s_infinite] bg-gradient-to-r from-transparent via-black/[0.04] dark:via-white/[0.05] to-transparent pointer-events-none" />
            <div className="flex items-center justify-between pb-2 border-b border-black/[0.08] dark:border-white/[0.08]">
              <div className="w-32 h-4 rounded-md bg-black/[0.08] dark:bg-white/[0.10] animate-pulse" />
              <div className="w-20 h-3 rounded-md bg-black/[0.08] dark:bg-white/[0.10] animate-pulse" />
            </div>

            {/* Placement preset grid skeleton */}
            <div className="grid grid-cols-2 gap-2">
              <div className="h-10 rounded-xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] animate-pulse" />
              <div className="h-10 rounded-xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] animate-pulse" />
              <div className="h-10 rounded-xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] animate-pulse" />
              <div className="h-10 rounded-xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] animate-pulse" />
            </div>

            {/* Slider bars skeleton */}
            <div className="space-y-3 pt-2">
              <div className="flex justify-between">
                <div className="w-16 h-3 rounded bg-black/[0.08] dark:bg-white/[0.10] animate-pulse" />
                <div className="w-8 h-3 rounded bg-black/[0.08] dark:bg-white/[0.10] animate-pulse" />
              </div>
              <div className="h-2 rounded-full bg-black/[0.08] dark:bg-white/[0.10] animate-pulse" />
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Main Document Canvas Viewport Skeleton (7 Cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.08] dark:border-white/[0.10] p-4 sm:p-5 space-y-4 relative overflow-hidden min-h-[580px] flex flex-col justify-between">
            <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.5s_infinite] bg-gradient-to-r from-transparent via-black/[0.04] dark:via-white/[0.05] to-transparent pointer-events-none" />

            {/* Top Toolbar Skeleton */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-black/[0.08] dark:border-white/[0.08]">
              <div className="flex items-center gap-2">
                <div className="w-20 h-6 rounded-lg bg-black/[0.08] dark:bg-white/[0.10] animate-pulse" />
                <div className="w-16 h-6 rounded-lg bg-black/[0.08] dark:bg-white/[0.10] animate-pulse" />
              </div>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-black/[0.08] dark:bg-white/[0.10] animate-pulse" />
                <div className="w-12 h-6 rounded-lg bg-black/[0.08] dark:bg-white/[0.10] animate-pulse" />
                <div className="w-8 h-8 rounded-lg bg-black/[0.08] dark:bg-white/[0.10] animate-pulse" />
              </div>
            </div>

            {/* Main Document Paper Sheet Skeleton */}
            <div className="flex-1 flex flex-col items-center justify-center p-4">
              <div className="w-full max-w-[440px] aspect-[1/1.414] bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.10] rounded-xl p-6 sm:p-8 flex flex-col justify-between relative overflow-hidden">
                {/* Paper line skeletons simulating authentic PDF contract */}
                <div className="space-y-4 w-full">
                  <div className="flex items-center justify-between border-b border-black/[0.08] dark:border-white/[0.08] pb-3">
                    <div className="w-28 h-4 rounded bg-black/[0.08] dark:bg-white/[0.10] animate-pulse" />
                    <div className="w-12 h-3 rounded bg-black/[0.06] dark:bg-white/[0.08] animate-pulse" />
                  </div>

                  <div className="space-y-2 pt-2">
                    <div className="w-full h-2.5 rounded bg-black/[0.08] dark:bg-white/[0.10] animate-pulse" />
                    <div className="w-11/12 h-2.5 rounded bg-black/[0.08] dark:bg-white/[0.10] animate-pulse" />
                    <div className="w-4/5 h-2.5 rounded bg-black/[0.06] dark:bg-white/[0.08] animate-pulse" />
                    <div className="w-5/6 h-2.5 rounded bg-black/[0.06] dark:bg-white/[0.08] animate-pulse" />
                  </div>

                  <div className="space-y-2 pt-4">
                    <div className="w-full h-2 rounded bg-black/[0.06] dark:bg-white/[0.08] animate-pulse" />
                    <div className="w-9/12 h-2 rounded bg-black/[0.05] dark:bg-white/[0.07] animate-pulse" />
                    <div className="w-10/12 h-2 rounded bg-black/[0.05] dark:bg-white/[0.07] animate-pulse" />
                  </div>
                </div>

                {/* Bottom Signature Line Area Skeleton */}
                <div className="flex items-end justify-between pt-6 border-t border-black/[0.08] dark:border-white/[0.08]">
                  <div className="space-y-1.5">
                    <div className="w-20 h-2 rounded bg-black/[0.08] dark:bg-white/[0.10] animate-pulse" />
                    <div className="w-14 h-2 rounded bg-black/[0.06] dark:bg-white/[0.08] animate-pulse" />
                  </div>
                  <div className="w-28 h-10 rounded-lg bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 border border-[#0071E3]/20 dark:border-[#0A84FF]/25 animate-pulse" />
                </div>
              </div>
            </div>

            {/* Bottom Page Thumbnails Strip Skeleton */}
            <div className="pt-3 border-t border-black/[0.08] dark:border-white/[0.08] flex items-center justify-center gap-2">
              {Array.from({ length: Math.min(pageCountEstimate, 5) }).map((_, idx) => (
                <div
                  key={idx}
                  className="w-12 h-16 rounded-md bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] animate-pulse shrink-0"
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
