import React from 'react';
import {
  FileText,
  Sparkles,
  Scissors,
  Minimize2,
  Lock,
  Layers,
  FileCheck2,
  RotateCw,
  FolderOpen,
  ArrowRight,
  Eye,
  CheckCircle2,
  Trash2,
  Repeat,
  RefreshCw,
  FileSearch,
  Zap,
  Clock,
} from 'lucide-react';
import { AppTool, DocumentInfo } from '../types';
import { formatFileSize } from '../utils/byteHelper';

interface ActiveDocumentBarProps {
  currentTool: AppTool;
  documentInfo: DocumentInfo;
  onSwitchTool: (tool: AppTool) => void;
  onOpenUploader: () => void;
  onSwitchDocument?: () => void;
  onReset: () => void;
}

export const ActiveDocumentBar: React.FC<ActiveDocumentBarProps> = ({
  currentTool,
  documentInfo,
  onSwitchTool,
  onOpenUploader,
  onSwitchDocument,
  onReset,
}) => {
  const tools = [
    { id: 'ocr' as AppTool, label: 'OCR Engine', icon: FileSearch, color: 'text-purple-700 dark:text-purple-400 hover:text-purple-900 dark:hover:text-purple-300 bg-purple-50 dark:bg-purple-950/40 hover:bg-purple-100 dark:hover:bg-purple-950/70 border-purple-200 dark:border-purple-800/60 hover:border-purple-300 dark:hover:border-purple-700' },
    { id: 'ai-summarize' as AppTool, label: 'AI Summarize', icon: Sparkles, color: 'text-amber-700 dark:text-amber-400 hover:text-amber-900 dark:hover:text-amber-300 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-950/70 border-amber-200 dark:border-amber-800/60 hover:border-amber-300 dark:hover:border-amber-700' },
    { id: 'ai-chat' as AppTool, label: 'AI Chat', icon: Sparkles, color: 'text-violet-700 dark:text-violet-400 hover:text-violet-900 dark:hover:text-violet-300 bg-violet-50 dark:bg-violet-950/40 hover:bg-violet-100 dark:hover:bg-violet-950/70 border-violet-200 dark:border-violet-800/60 hover:border-violet-300 dark:hover:border-violet-700' },
    { id: 'sign-fill' as AppTool, label: 'Sign & Fill', icon: FileCheck2, color: 'text-emerald-700 dark:text-emerald-400 hover:text-emerald-900 dark:hover:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 border-emerald-200 dark:border-emerald-800/60 hover:border-emerald-300 dark:hover:border-emerald-700' },
    { id: 'sign' as AppTool, label: 'Batch Sign', icon: Zap, color: 'text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-950/70 border-blue-200 dark:border-blue-800/60 hover:border-blue-300 dark:hover:border-blue-700' },
    { id: 'split' as AppTool, label: 'Split PDF', icon: Scissors, color: 'text-cyan-700 dark:text-cyan-400 hover:text-cyan-900 dark:hover:text-cyan-300 bg-cyan-50 dark:bg-cyan-950/40 hover:bg-cyan-100 dark:hover:bg-cyan-950/70 border-cyan-200 dark:border-cyan-800/60 hover:border-cyan-300 dark:hover:border-cyan-700' },
    { id: 'compress' as AppTool, label: 'Compress', icon: Minimize2, color: 'text-orange-700 dark:text-orange-400 hover:text-orange-900 dark:hover:text-orange-300 bg-orange-50 dark:bg-orange-950/40 hover:bg-orange-100 dark:hover:bg-orange-950/70 border-orange-200 dark:border-orange-800/60 hover:border-orange-300 dark:hover:border-orange-700' },
    { id: 'organize' as AppTool, label: 'Organize', icon: RotateCw, color: 'text-indigo-700 dark:text-indigo-400 hover:text-indigo-900 dark:hover:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 dark:hover:bg-indigo-950/70 border-indigo-200 dark:border-indigo-800/60 hover:border-indigo-300 dark:hover:border-indigo-700' },
    { id: 'security' as AppTool, label: 'Protect/Unlock', icon: Lock, color: 'text-rose-700 dark:text-rose-400 hover:text-rose-900 dark:hover:text-rose-300 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950/70 border-rose-200 dark:border-rose-800/60 hover:border-rose-300 dark:hover:border-rose-700' },
    { id: 'watermark' as AppTool, label: 'Watermark', icon: Layers, color: 'text-sky-700 dark:text-sky-400 hover:text-sky-900 dark:hover:text-sky-300 bg-sky-50 dark:bg-sky-950/40 hover:bg-sky-100 dark:hover:bg-sky-950/70 border-sky-200 dark:border-sky-800/60 hover:border-sky-300 dark:hover:border-sky-700' },
    { id: 'convert' as AppTool, label: 'Convert', icon: Repeat, color: 'text-teal-700 dark:text-teal-400 hover:text-teal-900 dark:hover:text-teal-300 bg-teal-50 dark:bg-teal-950/40 hover:bg-teal-100 dark:hover:bg-teal-950/70 border-teal-200 dark:border-teal-800/60 hover:border-teal-300 dark:hover:border-teal-700' },
  ];

  const [remainingMinutes, setRemainingMinutes] = React.useState<number>(() => {
    if (documentInfo.expiresAt) {
      return Math.max(1, Math.ceil((documentInfo.expiresAt - Date.now()) / 60000));
    }
    return 60;
  });

  React.useEffect(() => {
    const updateRemaining = () => {
      if (documentInfo.expiresAt) {
        const left = Math.max(0, Math.ceil((documentInfo.expiresAt - Date.now()) / 60000));
        setRemainingMinutes(left);
      }
    };
    updateRemaining();
    const timer = setInterval(updateRemaining, 30000);
    return () => clearInterval(timer);
  }, [documentInfo.expiresAt]);

  return (
    <aside aria-label="Active document workspace and quick tool launcher" className="mb-6 bg-white dark:bg-gradient-to-r dark:from-zinc-950/95 dark:via-[#111119] dark:to-zinc-950/95 border border-[#E6E6EA] dark:border-blue-900/30 rounded-2xl p-3.5 sm:p-4 shadow-[0_2px_12px_rgba(0,0,0,0.04)] dark:shadow-xl backdrop-blur-md animate-in fade-in slide-in-from-top-2 duration-200">
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3.5">
        {/* Left: Active Document Status */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative shrink-0">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-600/20 border border-blue-200 dark:border-blue-500/40 flex items-center justify-center text-blue-600 dark:text-blue-400 shadow-inner">
              <FileText className="w-5 h-5" />
            </div>
            <span className="absolute -top-1 -right-1 flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
            </span>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/70 px-2 py-0.5 rounded-full">
                <CheckCircle2 className="w-2.5 h-2.5" />
                Active Document Loaded
              </span>
              <span
                className="inline-flex items-center gap-1 text-[10px] font-semibold text-zinc-600 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700/60 px-2 py-0.5 rounded-full"
                title="Privacy Protection: Loaded files automatically purge from browser RAM and storage 1 hour after loading."
              >
                <Clock className="w-2.5 h-2.5 text-zinc-500 dark:text-zinc-400" />
                Auto-expires in {remainingMinutes > 1 ? `${remainingMinutes}m` : '<1m'}
              </span>
              {documentInfo.isDigitallySigned && (
                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold tracking-tight text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/70 px-2 py-0.5 rounded-full" title="Contains cryptographic digital signature (DSC/e-Sign). Modifying will invalidate the signature hash.">
                  <Lock className="w-2.5 h-2.5" />
                  Digitally Signed (DSC)
                </span>
              )}
              <span className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400">
                {documentInfo.totalPages > 0 ? `${documentInfo.totalPages} Pages` : 'PDF'} • {formatFileSize(documentInfo.fileSize)}
              </span>
            </div>
            <h3 className="text-sm sm:text-base font-bold text-[#1F1F24] dark:text-white truncate w-full max-w-full mt-0.5" title={documentInfo.name}>
              {documentInfo.name}
            </h3>
          </div>
        </div>

        {/* Right: Change Document / Reset Actions */}
        <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 w-full sm:w-auto lg:self-center pt-2 sm:pt-0 border-t sm:border-t-0 border-[#F1F3F5] dark:border-zinc-800/60">
          <button
            type="button"
            onClick={onSwitchDocument || onOpenUploader}
            className="group flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#1F1F24] dark:text-zinc-300 hover:text-blue-600 dark:hover:text-white bg-[#FAFAFB] dark:bg-zinc-800 hover:bg-[#F1F1F4] dark:hover:bg-zinc-700 active:scale-95 border border-[#E6E6EA] dark:border-zinc-700 rounded-xl transition-all cursor-pointer shadow-xs"
            title="Upload or switch to a different PDF document"
          >
            <FolderOpen className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 transition-transform group-hover:scale-110" />
            <span>Switch Document</span>
          </button>

          <button
            type="button"
            onClick={onReset}
            className="p-1.5 text-[#8A8A95] dark:text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 border border-transparent hover:border-rose-200 dark:hover:border-rose-900/50 rounded-xl transition-all active:scale-95 cursor-pointer"
            title="Clear active document"
            aria-label="Clear active document"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Quick Launch Strip: Use in Every Other Tool */}
      <div className="mt-3 pt-3 border-t border-[#E6E6EA] dark:border-zinc-800/80 flex items-center gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 shrink-0 hidden sm:inline-flex items-center gap-1">
          <Zap className="w-3 h-3 text-amber-500 dark:text-amber-400" />
          Open Document In:
        </span>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar flex-1 scroll-fade-right">
          {tools.map((t) => {
            const Icon = t.icon;
            const isCurrent = currentTool === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSwitchTool(t.id)}
                disabled={isCurrent}
                className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg border transition-all shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                  isCurrent
                    ? 'bg-blue-600 text-white border-blue-500 shadow-md cursor-default pointer-events-none'
                    : `${t.color} hover:scale-[1.02] active:scale-95`
                }`}
                title={`Open this document in ${t.label}`}
              >
                <Icon className="w-3 h-3" />
                <span>{t.label}</span>
                {isCurrent && <span className="w-1.5 h-1.5 rounded-full bg-white ml-0.5 animate-pulse" />}
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
};
