import React from 'react';
import { FileText, FolderOpen, CheckCircle2, Trash2, Clock, Lock } from 'lucide-react';
import { GlassButton } from '@/components/liquid-glass';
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
    <aside aria-label="Current document" className="mb-6 bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl p-3.5 sm:p-4 shadow-xs animate-in fade-in slide-in-from-top-2 duration-200">
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3.5">
        {/* Left: Active Document Status */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative shrink-0">
            <div className="w-10 h-10 rounded-xl bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 flex items-center justify-center text-[#0071E3] dark:text-[#0A84FF]">
              <FileText className="w-5 h-5" />
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap text-[11px] text-[#6E6E73] dark:text-[#98989D]">
              <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-3 h-3" />
                Active Document
              </span>
              <span aria-hidden="true">·</span>
              <span
                className="inline-flex items-center gap-1 font-medium tabular-nums"
                title="Your open file is cleared from this browser after one hour."
              >
                <Clock className="w-3 h-3" />
                Clears in {remainingMinutes > 1 ? `${remainingMinutes}m` : '<1m'}
              </span>
              {documentInfo.isDigitallySigned && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-400" title="Contains cryptographic digital signature (DSC/e-Sign). Modifying will invalidate the signature hash.">
                    <Lock className="w-3 h-3" />
                    Digitally Signed
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {documentInfo.totalPages > 0 ? `${documentInfo.totalPages} Pages` : 'PDF'} · {formatFileSize(documentInfo.fileSize)}
              </span>
            </div>
            <h3 className="text-sm sm:text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate w-full max-w-full mt-0.5" title={documentInfo.name}>
              {documentInfo.name}
            </h3>
          </div>
        </div>

        {/* Right: Change Document / Reset Actions */}
        <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 w-full sm:w-auto lg:self-center pt-2 sm:pt-0 border-t sm:border-t-0 border-black/[0.06] dark:border-white/[0.08]">
          <GlassButton
            material="tinted"
            size="sm"
            pull={false}
            onClick={onSwitchDocument || onOpenUploader}
            className="group flex-1 sm:flex-initial font-medium text-[#1D1D1F] dark:text-[#F5F5F7] bg-black/[0.05] hover:bg-black/[0.08] dark:bg-white/[0.09] dark:hover:bg-white/[0.14] rounded-xl"
            title="Upload or switch to a different PDF document"
          >
            <FolderOpen className="w-3.5 h-3.5 text-[#0071E3] dark:text-[#0A84FF]" />
            <span>Switch Document</span>
          </GlassButton>

          <GlassButton
            material="tinted"
            size="sm"
            pull={false}
            onClick={onReset}
            className="w-8 !px-0 text-[#6E6E73] dark:text-[#98989D] hover:text-rose-600 dark:hover:text-rose-400 bg-black/[0.05] dark:bg-white/[0.09] hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl"
            title="Clear active document"
            aria-label="Clear active document"
          >
            <Trash2 className="w-4 h-4" />
          </GlassButton>
        </div>
      </div>

    </aside>
  );
};
