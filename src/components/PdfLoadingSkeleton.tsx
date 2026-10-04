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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-white dark:bg-[#111118] rounded-2xl border border-[#E6E6EA] dark:border-zinc-800/90 shadow-[0_2px_12px_rgba(0,0,0,0.04)] dark:shadow-xl relative overflow-hidden">
        {/* Shimmer sweep effect */}
        <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.6s_infinite] bg-gradient-to-r from-transparent via-blue-500/5 dark:via-white/5 to-transparent pointer-events-none" />

        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-900/60 flex items-center justify-center shrink-0">
            <Loader2 className="w-5 h-5 text-blue-600 dark:text-blue-400 animate-spin" />
          </div>
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-[#1F1F24] dark:text-white truncate max-w-xs sm:max-w-md">
                {fileName}
              </span>
              {fileSize && (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                  {fileSize}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-xs text-[#6B6B76] dark:text-zinc-400">
              <div className="w-24 h-2.5 rounded-md bg-[#E6E6EA] dark:bg-zinc-800 animate-pulse" />
              <span>•</span>
              <span className="text-blue-600 dark:text-cyan-400 font-medium text-xs flex items-center gap-1">
                <Cpu className="w-3 h-3 text-blue-600 dark:text-cyan-400 shrink-0" />
                <span className="truncate">{stepMessage}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Action button skeletons */}
        <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
          <div className="w-24 h-8 rounded-xl bg-[#FAFAFB] dark:bg-zinc-800/80 border border-[#E6E6EA] dark:border-zinc-700/60 animate-pulse" />
          <div className="w-28 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/60 animate-pulse" />
        </div>
      </div>

      {/* 2. TWO-COLUMN WORKSPACE SKELETON */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Controls & Creator Skeletons (5 Cols) */}
        <div className="lg:col-span-5 space-y-5">
          {/* Box 1: Signature/Tool Creator Skeleton */}
          <div className="bg-white dark:bg-[#111118] rounded-2xl border border-[#E6E6EA] dark:border-zinc-800 p-5 shadow-[0_2px_12px_rgba(0,0,0,0.04)] dark:shadow-xl space-y-4 relative overflow-hidden">
            <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.8s_infinite] bg-gradient-to-r from-transparent via-blue-500/5 dark:via-white/5 to-transparent pointer-events-none" />
            
            <div className="flex items-center justify-between pb-3 border-b border-[#E6E6EA] dark:border-zinc-800/80">
              <div className="w-36 h-4 rounded-md bg-[#E6E6EA] dark:bg-zinc-800 animate-pulse" />
              <div className="w-16 h-3 rounded-md bg-[#E6E6EA] dark:bg-zinc-800 animate-pulse" />
            </div>

            {/* Mode selection tabs skeleton */}
            <div className="grid grid-cols-3 gap-2">
              <div className="h-9 rounded-xl bg-[#FAFAFB] dark:bg-zinc-800/70 border border-[#E6E6EA] dark:border-zinc-700/50 animate-pulse" />
              <div className="h-9 rounded-xl bg-[#FAFAFB] dark:bg-zinc-800/70 border border-[#E6E6EA] dark:border-zinc-700/50 animate-pulse" />
              <div className="h-9 rounded-xl bg-[#FAFAFB] dark:bg-zinc-800/70 border border-[#E6E6EA] dark:border-zinc-700/50 animate-pulse" />
            </div>

            {/* Canvas pad placeholder skeleton */}
            <div className="h-36 rounded-xl bg-[#FAFAFB] dark:bg-zinc-900/90 border border-[#E6E6EA] dark:border-zinc-800 flex flex-col items-center justify-center gap-2 p-4">
              <div className="w-3/4 h-3 rounded-md bg-[#E6E6EA] dark:bg-zinc-800 animate-pulse" />
              <div className="w-1/2 h-2.5 rounded-md bg-[#E6E6EA]/70 dark:bg-zinc-800/70 animate-pulse" />
            </div>
          </div>

          {/* Box 2: Positioning Controls Skeleton */}
          <div className="bg-white dark:bg-[#111118] rounded-2xl border border-[#E6E6EA] dark:border-zinc-800 p-5 shadow-[0_2px_12px_rgba(0,0,0,0.04)] dark:shadow-xl space-y-4 relative overflow-hidden">
            <div className="absolute inset-0 -translate-x-full animate-[shimmer_2.0s_infinite] bg-gradient-to-r from-transparent via-blue-500/5 dark:via-white/5 to-transparent pointer-events-none" />
            <div className="flex items-center justify-between pb-2 border-b border-[#E6E6EA] dark:border-zinc-800/80">
              <div className="w-32 h-4 rounded-md bg-[#E6E6EA] dark:bg-zinc-800 animate-pulse" />
              <div className="w-20 h-3 rounded-md bg-[#E6E6EA] dark:bg-zinc-800 animate-pulse" />
            </div>

            {/* Placement preset grid skeleton */}
            <div className="grid grid-cols-2 gap-2">
              <div className="h-10 rounded-xl bg-[#FAFAFB] dark:bg-zinc-800/60 border border-[#E6E6EA] dark:border-zinc-700/40 animate-pulse" />
              <div className="h-10 rounded-xl bg-[#FAFAFB] dark:bg-zinc-800/60 border border-[#E6E6EA] dark:border-zinc-700/40 animate-pulse" />
              <div className="h-10 rounded-xl bg-[#FAFAFB] dark:bg-zinc-800/60 border border-[#E6E6EA] dark:border-zinc-700/40 animate-pulse" />
              <div className="h-10 rounded-xl bg-[#FAFAFB] dark:bg-zinc-800/60 border border-[#E6E6EA] dark:border-zinc-700/40 animate-pulse" />
            </div>

            {/* Slider bars skeleton */}
            <div className="space-y-3 pt-2">
              <div className="flex justify-between">
                <div className="w-16 h-3 rounded bg-[#E6E6EA] dark:bg-zinc-800 animate-pulse" />
                <div className="w-8 h-3 rounded bg-[#E6E6EA] dark:bg-zinc-800 animate-pulse" />
              </div>
              <div className="h-2 rounded-full bg-[#E6E6EA] dark:bg-zinc-800 animate-pulse" />
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Main Document Canvas Viewport Skeleton (7 Cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white dark:bg-[#111118] rounded-2xl border border-[#E6E6EA] dark:border-zinc-800 p-4 sm:p-5 shadow-[0_2px_12px_rgba(0,0,0,0.04)] dark:shadow-xl space-y-4 relative overflow-hidden min-h-[580px] flex flex-col justify-between">
            <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.5s_infinite] bg-gradient-to-r from-transparent via-blue-500/5 dark:via-white/5 to-transparent pointer-events-none" />

            {/* Top Toolbar Skeleton */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E6E6EA] dark:border-zinc-800/80">
              <div className="flex items-center gap-2">
                <div className="w-20 h-6 rounded-lg bg-[#E6E6EA] dark:bg-zinc-800 animate-pulse" />
                <div className="w-16 h-6 rounded-lg bg-[#E6E6EA] dark:bg-zinc-800 animate-pulse" />
              </div>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-[#E6E6EA] dark:bg-zinc-800 animate-pulse" />
                <div className="w-12 h-6 rounded-lg bg-[#E6E6EA] dark:bg-zinc-800 animate-pulse" />
                <div className="w-8 h-8 rounded-lg bg-[#E6E6EA] dark:bg-zinc-800 animate-pulse" />
              </div>
            </div>

            {/* Main Document Paper Sheet Skeleton */}
            <div className="flex-1 flex flex-col items-center justify-center p-4">
              <div className="w-full max-w-[440px] aspect-[1/1.414] bg-[#FAFAFB] dark:bg-zinc-900 border border-[#E6E6EA] dark:border-zinc-700/80 rounded-xl shadow-lg dark:shadow-2xl p-6 sm:p-8 flex flex-col justify-between relative overflow-hidden">
                {/* Paper line skeletons simulating authentic PDF contract */}
                <div className="space-y-4 w-full">
                  <div className="flex items-center justify-between border-b border-[#E6E6EA] dark:border-zinc-800 pb-3">
                    <div className="w-28 h-4 rounded bg-[#E6E6EA] dark:bg-zinc-800 animate-pulse" />
                    <div className="w-12 h-3 rounded bg-[#E6E6EA]/60 dark:bg-zinc-800/60 animate-pulse" />
                  </div>

                  <div className="space-y-2 pt-2">
                    <div className="w-full h-2.5 rounded bg-[#E6E6EA]/90 dark:bg-zinc-800/90 animate-pulse" />
                    <div className="w-11/12 h-2.5 rounded bg-[#E6E6EA]/90 dark:bg-zinc-800/90 animate-pulse" />
                    <div className="w-4/5 h-2.5 rounded bg-[#E6E6EA]/80 dark:bg-zinc-800/80 animate-pulse" />
                    <div className="w-5/6 h-2.5 rounded bg-[#E6E6EA]/70 dark:bg-zinc-800/70 animate-pulse" />
                  </div>

                  <div className="space-y-2 pt-4">
                    <div className="w-full h-2 rounded bg-[#E6E6EA]/80 dark:bg-zinc-800/80 animate-pulse" />
                    <div className="w-9/12 h-2 rounded bg-[#E6E6EA]/70 dark:bg-zinc-800/70 animate-pulse" />
                    <div className="w-10/12 h-2 rounded bg-[#E6E6EA]/70 dark:bg-zinc-800/70 animate-pulse" />
                  </div>
                </div>

                {/* Bottom Signature Line Area Skeleton */}
                <div className="flex items-end justify-between pt-6 border-t border-[#E6E6EA] dark:border-zinc-800/60">
                  <div className="space-y-1.5">
                    <div className="w-20 h-2 rounded bg-[#E6E6EA] dark:bg-zinc-800 animate-pulse" />
                    <div className="w-14 h-2 rounded bg-[#E6E6EA]/60 dark:bg-zinc-800/60 animate-pulse" />
                  </div>
                  <div className="w-28 h-10 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 animate-pulse" />
                </div>
              </div>
            </div>

            {/* Bottom Page Thumbnails Strip Skeleton */}
            <div className="pt-3 border-t border-[#E6E6EA] dark:border-zinc-800/80 flex items-center justify-center gap-2">
              {Array.from({ length: Math.min(pageCountEstimate, 5) }).map((_, idx) => (
                <div
                  key={idx}
                  className="w-12 h-16 rounded-md bg-[#FAFAFB] dark:bg-zinc-800/70 border border-[#E6E6EA] dark:border-zinc-700/50 animate-pulse shrink-0"
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
