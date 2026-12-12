import React from 'react';
import { StudioLogo } from './StudioLogo';

interface FooterProps {
  onOpenCompliance?: (tab?: 'notice' | 'rights' | 'consent' | 'grievance' | 'nomination' | 'children') => void;
  isFullWidth?: boolean;
}

export const Footer: React.FC<FooterProps> = ({ onOpenCompliance, isFullWidth = false }) => {
  return (
    <footer className="mt-14 border-t border-black/[0.06] dark:border-white/[0.08] bg-[#F5F5F7] dark:bg-[#000000] text-[#6E6E73] dark:text-[#98989D] text-xs">
      <div
        className={`w-full mx-auto py-8 space-y-5 ${
          isFullWidth
            ? 'px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16'
            : 'max-w-7xl px-4 sm:px-6 lg:px-8'
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <StudioLogo size="sm" showText={true} />

          <nav aria-label="Popular tools" className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#48484A] dark:text-[#AEAEB2]">
            <a href="/merge-pdf" className="hover:text-[#0071E3] dark:hover:text-[#0A84FF] transition-colors">Merge</a>
            <a href="/compress-pdf" className="hover:text-[#0071E3] dark:hover:text-[#0A84FF] transition-colors">Compress</a>
            <a href="/split-pdf" className="hover:text-[#0071E3] dark:hover:text-[#0A84FF] transition-colors">Split</a>
            <a href="/pdf-converter" className="hover:text-[#0071E3] dark:hover:text-[#0A84FF] transition-colors">Convert</a>
            <a href="/edit-pdf" className="hover:text-[#0071E3] dark:hover:text-[#0A84FF] transition-colors">Edit</a>
            <a href="/sign-and-fill-pdf" className="hover:text-[#0071E3] dark:hover:text-[#0A84FF] transition-colors">Sign</a>
          </nav>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
            <button
              type="button"
              onClick={() => onOpenCompliance?.('notice')}
              className="hover:text-[#0071E3] dark:hover:text-[#0A84FF] cursor-pointer transition-colors"
            >
              Privacy
            </button>
            <button
              type="button"
              onClick={() => onOpenCompliance?.('rights')}
              className="hover:text-[#0071E3] dark:hover:text-[#0A84FF] cursor-pointer transition-colors"
            >
              Terms
            </button>
            <button
              type="button"
              onClick={() => {
                window.dispatchEvent(new CustomEvent('open-cookie-preferences'));
                onOpenCompliance?.('consent');
              }}
              className="hover:text-[#0071E3] dark:hover:text-[#0A84FF] cursor-pointer transition-colors"
            >
              Cookies
            </button>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('open-feedback-modal'))}
              className="hover:text-[#0071E3] dark:hover:text-[#0A84FF] cursor-pointer transition-colors"
            >
              Feedback
            </button>
          </div>
        </div>

        <div className="pt-4 border-t border-black/[0.06] dark:border-white/[0.08] flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[#8E8E93]">
          <span>© {new Date().getFullYear()} TridentPDF</span>
          <span>Most tools run directly on your device.</span>
        </div>
      </div>
    </footer>
  );
};
