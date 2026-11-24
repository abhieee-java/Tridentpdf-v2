import React from 'react';
import { ShieldCheck, Heart, MessageSquare } from 'lucide-react';
import { StudioLogo } from './StudioLogo';

interface FooterProps {
  onOpenCompliance?: (tab?: 'notice' | 'rights' | 'consent' | 'grievance' | 'nomination' | 'children') => void;
  isFullWidth?: boolean;
}

export const Footer: React.FC<FooterProps> = ({ onOpenCompliance, isFullWidth = false }) => {
  return (
    <footer className="mt-16 border-t border-[#E6E6EA] dark:border-zinc-800/90 bg-[#FAFAFB] dark:bg-[#09090f]/90 text-zinc-700 dark:text-zinc-300 text-xs">
      <div className={`w-full mx-auto py-10 sm:py-12 space-y-8 ${
        isFullWidth
          ? 'px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16'
          : 'max-w-7xl px-4 sm:px-6 lg:px-8'
      }`}>
        
        {/* Main Footer Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          
          {/* Brand & Client-Side Architecture Statement */}
          <div className="space-y-3">
            <StudioLogo size="md" showText={true} />

            <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
              Merge, split, and organize PDFs on your device. Choose a tool to get started.
            </p>
          </div>

          {/* Popular Everyday PDF Tools (Crawlable Links for SEO & AdSense Navigation) */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-[#1F1F24] dark:text-white uppercase tracking-wider">
              Popular PDF Tools
            </h4>
            <ul className="space-y-1.5 text-xs text-zinc-700 dark:text-zinc-300">
              <li>
                <a href="/merge-pdf" className="hover:text-blue-600 dark:hover:text-cyan-400 hover:underline transition-colors inline-block py-0.5">
                  Merge PDF (Combine Files)
                </a>
              </li>
              <li>
                <a href="/compress-pdf" className="hover:text-blue-600 dark:hover:text-cyan-400 hover:underline transition-colors inline-block py-0.5">
                  Compress PDF (100KB / 200KB)
                </a>
              </li>
              <li>
                <a href="/split-pdf" className="hover:text-blue-600 dark:hover:text-cyan-400 hover:underline transition-colors inline-block py-0.5">
                  Split PDF (Extract Pages)
                </a>
              </li>
              <li><a href="/pdf-to-json" className="hover:text-blue-600 dark:hover:text-cyan-400 hover:underline transition-colors inline-block py-0.5">PDF to JSON Converter</a></li>
              <li>
                <a href="/pdf-converter" className="hover:text-blue-600 dark:hover:text-cyan-400 hover:underline transition-colors inline-block py-0.5">
                  Convert PDF to Word &amp; JPG
                </a>
              </li>
              <li>
                <a href="/edit-pdf" className="hover:text-blue-600 dark:hover:text-cyan-400 hover:underline transition-colors inline-block py-0.5">
                  Edit PDF (Add Text &amp; Highlight)
                </a>
              </li>
              <li>
                <a href="/sign-and-fill-pdf" className="hover:text-blue-600 dark:hover:text-cyan-400 hover:underline transition-colors inline-block py-0.5">
                  Sign &amp; Fill PDF Forms
                </a>
              </li>
              <li>
                <a href="/compress-jpg" className="hover:text-blue-600 dark:hover:text-cyan-400 hover:underline transition-colors inline-block py-0.5">
                  Compress Photo / JPG (KB)
                </a>
              </li>
            </ul>
          </div>

          {/* Privacy Policy, Terms & DPDP Act 2023 Governance Column */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-[#1F1F24] dark:text-white uppercase tracking-wider flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <span>Privacy, Legal &amp; DPDP</span>
            </h4>
            <ul className="space-y-2 text-xs text-zinc-700 dark:text-zinc-300">
              <li>
                <button
                  type="button"
                  onClick={() => onOpenCompliance?.('notice')}
                  className="hover:text-blue-600 dark:hover:text-cyan-400 hover:underline cursor-pointer transition-colors text-left inline-flex items-center gap-1.5 py-1 min-h-[28px]"
                >
                  <span className="w-1 h-1 rounded-full bg-emerald-600 shrink-0" />
                  <span>Privacy Policy &amp; DPDP Notice</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenCompliance?.('rights')}
                  className="hover:text-blue-600 dark:hover:text-cyan-400 hover:underline cursor-pointer transition-colors text-left inline-flex items-center gap-1.5 py-1 min-h-[28px]"
                >
                  <span className="w-1 h-1 rounded-full bg-emerald-600 shrink-0" />
                  <span>Terms &amp; User Data Rights</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    window.dispatchEvent(new CustomEvent('open-cookie-preferences'));
                    onOpenCompliance?.('consent');
                  }}
                  className="hover:text-blue-600 dark:hover:text-cyan-400 hover:underline cursor-pointer transition-colors text-left inline-flex items-center gap-1.5 py-1 min-h-[28px]"
                >
                  <span className="w-1 h-1 rounded-full bg-emerald-600 shrink-0" />
                  <span>Cookie &amp; Privacy Preferences</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenCompliance?.('grievance')}
                  className="hover:text-blue-600 dark:hover:text-cyan-400 hover:underline cursor-pointer transition-colors text-left inline-flex items-center gap-1.5 py-1 min-h-[28px]"
                >
                  <span className="w-1 h-1 rounded-full bg-emerald-600 shrink-0" />
                  <span>Contact Us &amp; Grievance Desk</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenCompliance?.('nomination')}
                  className="hover:text-blue-600 dark:hover:text-cyan-400 hover:underline cursor-pointer transition-colors text-left inline-flex items-center gap-1.5 py-1 min-h-[28px]"
                >
                  <span className="w-1 h-1 rounded-full bg-emerald-600 shrink-0" />
                  <span>Section 14 Nominee Designation</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenCompliance?.('children')}
                  className="hover:text-blue-600 dark:hover:text-cyan-400 hover:underline cursor-pointer transition-colors text-left inline-flex items-center gap-1.5 py-1 min-h-[28px]"
                >
                  <span className="w-1 h-1 rounded-full bg-emerald-600 shrink-0" />
                  <span>Section 9 Child Data Protection</span>
                </button>
              </li>
            </ul>
          </div>

          {/* About & Contact Column */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-[#1F1F24] dark:text-white uppercase tracking-wider">
              About &amp; Contact
            </h4>
            <div className="space-y-2 text-xs text-zinc-700 dark:text-zinc-300">
              <p>
                <strong className="text-[#1F1F24] dark:text-zinc-200">Publisher:</strong> TridentPDF
              </p>
              <p>
                <a href="/transparency.html" className="text-blue-700 dark:text-cyan-400 hover:underline">Processing, privacy and verification</a>
              </p>
              <p>
                <strong className="text-[#1F1F24] dark:text-zinc-200">Support:</strong> ad4064773@gmail.com
              </p>
              <p className="pt-0.5">
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new CustomEvent('open-feedback-modal'))}
                  className="inline-flex items-center gap-1.5 text-blue-700 dark:text-blue-400 hover:underline font-bold cursor-pointer transition-colors py-1 min-h-[28px]"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Contact / Send Feedback</span>
                </button>
              </p>
              <p className="text-xs text-zinc-700 dark:text-zinc-300 pt-1">
                Many tools run locally. AI and webpage rendering use remote services.
              </p>
            </div>
          </div>

        </div>

        {/* Bottom Bar: Copyright Ribbon & DPDP Badge */}
        <div className="pt-6 border-t border-[#E6E6EA] dark:border-zinc-800/80 flex flex-col sm:flex-row items-center justify-between gap-3 xs:gap-4 text-xs text-zinc-700 dark:text-zinc-300">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5 xs:gap-2 text-center sm:text-left">
            <span>© {new Date().getFullYear()} TridentPDF Technologies. All rights reserved.</span>
          </div>

          <div className="flex items-center justify-center sm:justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onOpenCompliance?.('notice')}
              className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 font-semibold cursor-pointer transition-colors py-1 min-h-[28px]"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>DPDP Act 2023 Privacy Portal</span>
            </button>
          </div>
        </div>

      </div>
    </footer>
  );
};
