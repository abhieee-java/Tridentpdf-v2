import React from 'react';
import { FileText, FolderOpen, CheckCircle2, Trash2, Clock, Lock } from 'lucide-react';
import { DocumentInfo } from '../types';
import { formatFileSize } from '../utils/byteHelper';

interface ActiveDocumentBarProps {
  documentInfo: DocumentInfo;
  onOpenUploader: () => void;
  onSwitchDocument?: () => void;
  onReset: () => void;
}

export const ActiveDocumentBar: React.FC<ActiveDocumentBarProps> = ({
  documentInfo,
  onOpenUploader,
  onSwitchDocument,
  onReset,
}) => {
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
    <aside aria-label="Current document" className="mb-6 bg-white dark:bg-gradient-to-r dark:from-zinc-950/95 dark:via-[#111119] dark:to-zinc-950/95 border border-[#E6E6EA] dark:border-blue-900/30 rounded-2xl p-3.5 sm:p-4 shadow-[0_2px_12px_rgba(0,0,0,0.04)] dark:shadow-xl backdrop-blur-md animate-in fade-in slide-in-from-top-2 duration-200">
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
                title="Your open file is cleared from this browser after one hour."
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

    </aside>
  );
};
