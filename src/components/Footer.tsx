import React from 'react';
import { ShieldCheck, Lock, Cpu, Heart, CheckCircle2, MessageSquare } from 'lucide-react';
import { StudioLogo } from './StudioLogo';

interface FooterProps {
  onOpenCompliance?: (tab?: 'notice' | 'rights' | 'consent' | 'grievance' | 'nomination' | 'children') => void;
  isFullWidth?: boolean;
}

export const Footer: React.FC<FooterProps> = ({ onOpenCompliance, isFullWidth = false }) => {
  return (
    <footer className="mt-16 border-t border-[#E6E6EA] dark:border-zinc-800/90 bg-[#FAFAFB] dark:bg-[#09090f]/90 text-[#6B6B76] dark:text-zinc-400 text-xs">
      <div className={`w-full mx-auto py-10 sm:py-12 space-y-8 ${
        isFullWidth
          ? 'px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16'
          : 'max-w-7xl px-4 sm:px-6 lg:px-8'
      }`}>
        
        {/* Main Footer Grid */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          
          {/* Brand & Client-Side Architecture Statement */}
          <div className="space-y-3">
            <StudioLogo size="md" showText={true} />

            <p className="text-xs text-[#6B6B76] dark:text-zinc-400 leading-relaxed">
              High-performance, full-suite client-side PDF utility engine. Every tool executes directly within your browser utilizing WebAssembly and HTML5 Canvas.
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-[#52525b] dark:text-zinc-400">
              <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                <Lock className="w-3.5 h-3.5" />
                <span>100% Client-Side</span>
              </span>
              <span>•</span>
              <span className="flex items-center gap-1 text-blue-600 dark:text-cyan-400 font-medium">
                <Cpu className="w-3.5 h-3.5" />
                <span>WASM Vector Core</span>
              </span>
            </div>
          </div>

          {/* DPDP Act 2023 Statutory Governance Column */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-[#1F1F24] dark:text-white uppercase tracking-wider flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>DPDP Act 2023 Governance</span>
            </h4>
            <ul className="space-y-2 text-xs text-[#6B6B76] dark:text-zinc-400">
              <li>
                <button
                  type="button"
                  onClick={() => onOpenCompliance?.('notice')}
                  className="hover:text-blue-600 dark:hover:text-cyan-400 hover:underline cursor-pointer transition-colors text-left inline-flex items-center gap-1.5 py-1 min-h-[28px]"
                >
                  <span className="w-1 h-1 rounded-full bg-emerald-500 shrink-0" />
                  <span>Section 5 Statutory Notice (Multilingual)</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenCompliance?.('rights')}
                  className="hover:text-blue-600 dark:hover:text-cyan-400 hover:underline cursor-pointer transition-colors text-left inline-flex items-center gap-1.5 py-1 min-h-[28px]"
                >
                  <span className="w-1 h-1 rounded-full bg-emerald-500 shrink-0" />
                  <span>Data Principal Rights (Access &amp; Erasure)</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenCompliance?.('consent')}
                  className="hover:text-blue-600 dark:hover:text-cyan-400 hover:underline cursor-pointer transition-colors text-left inline-flex items-center gap-1.5 py-1 min-h-[28px]"
                >
                  <span className="w-1 h-1 rounded-full bg-emerald-500 shrink-0" />
                  <span>Consent Manager (1-Click Revocation)</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenCompliance?.('grievance')}
                  className="hover:text-blue-600 dark:hover:text-cyan-400 hover:underline cursor-pointer transition-colors text-left inline-flex items-center gap-1.5 py-1 min-h-[28px]"
                >
                  <span className="w-1 h-1 rounded-full bg-emerald-500 shrink-0" />
                  <span>Grievance Desk (72h SLA / DPO)</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenCompliance?.('nomination')}
                  className="hover:text-blue-600 dark:hover:text-cyan-400 hover:underline cursor-pointer transition-colors text-left inline-flex items-center gap-1.5 py-1 min-h-[28px]"
                >
                  <span className="w-1 h-1 rounded-full bg-emerald-500 shrink-0" />
                  <span>Section 14 Nominee Designation</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenCompliance?.('children')}
                  className="hover:text-blue-600 dark:hover:text-cyan-400 hover:underline cursor-pointer transition-colors text-left inline-flex items-center gap-1.5 py-1 min-h-[28px]"
                >
                  <span className="w-1 h-1 rounded-full bg-emerald-500 shrink-0" />
                  <span>Section 9 Child Data Protection</span>
                </button>
              </li>
            </ul>
          </div>

          {/* Privacy & Security Safeguards Column */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-[#1F1F24] dark:text-white uppercase tracking-wider flex items-center gap-1.5">
              <Lock className="w-4 h-4 text-blue-600 dark:text-cyan-400" />
              <span>Security Safeguards</span>
            </h4>
            <ul className="space-y-2 text-xs text-[#6B6B76] dark:text-zinc-400">
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>Zero Server File Uploads</span>
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>Ephemeral RAM Processing</span>
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>Total Client-Side Sanitization</span>
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>AES-256 PDF Password Support</span>
              </li>
            </ul>
          </div>

          {/* Architecture & Performance Column */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-[#1F1F24] dark:text-white uppercase tracking-wider">
              Architecture &amp; DPO
            </h4>
            <div className="space-y-2 text-xs text-[#6B6B76] dark:text-zinc-400">
              <p>
                <strong className="text-[#1F1F24] dark:text-zinc-300">Data Fiduciary:</strong> TridentPDF
              </p>
              <p>
                <strong className="text-[#1F1F24] dark:text-zinc-300">Jurisdiction:</strong> Republic of India (Act 22 of 2023)
              </p>
              <p>
                <strong className="text-[#1F1F24] dark:text-zinc-300">DPO Contact:</strong> ad4064773@gmail.com
              </p>
              <p className="pt-0.5">
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new CustomEvent('open-feedback-modal'))}
                  className="inline-flex items-center gap-1.5 text-blue-600 dark:text-blue-400 hover:underline font-bold cursor-pointer transition-colors py-1 min-h-[28px]"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Send Product Feedback</span>
                </button>
              </p>
              <p className="text-xs text-[#52525b] dark:text-zinc-400 pt-1">
                Zero telemetry on document contents. Complete compliance with MeitY guidelines.
              </p>
            </div>
          </div>

        </div>

        {/* Bottom Bar: Copyright Ribbon & DPDP Badge */}
        <div className="pt-6 border-t border-[#E6E6EA] dark:border-zinc-800/80 flex flex-col sm:flex-row items-center justify-between gap-3 xs:gap-4 text-xs text-[#52525b] dark:text-zinc-400">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5 xs:gap-2 text-center sm:text-left">
            <span>© {new Date().getFullYear()} TridentPDF Technologies. All rights reserved.</span>
            <span className="hidden xs:inline">·</span>
            <span className="w-full xs:w-auto">India DPDP Act, 2023 Certified Architecture</span>
          </div>

          <div className="flex items-center justify-center sm:justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onOpenCompliance?.('notice')}
              className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 font-semibold cursor-pointer transition-colors py-1 min-h-[28px]"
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
