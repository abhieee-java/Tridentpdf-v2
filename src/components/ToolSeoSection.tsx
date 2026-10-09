import React, { useState } from 'react';
import {
  ChevronRight,
  ShieldCheck,
  Zap,
  HelpCircle,
  FileCheck,
  CheckCircle2,
  Lock,
  ArrowRight,
  ChevronDown,
  Layers
} from 'lucide-react';
import { SeoPageConfig, getPrimaryPathForTool } from '../config/seoRegistry';
import { getToolById } from '../config/toolRegistry';
import { AppTool } from '../types';

interface ToolSeoSectionProps {
  config: SeoPageConfig;
  onSwitchTool: (tool: AppTool) => void;
}

export const ToolSeoSection: React.FC<ToolSeoSectionProps> = ({ config, onSwitchTool }) => {
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const toggleFaq = (idx: number) => {
    setOpenFaqIndex(prev => (prev === idx ? null : idx));
  };

  const handleToolNavigation = (tool: AppTool, targetPath: string, e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey) return; // Allow opening in new tab naturally
    e.preventDefault();
    onSwitchTool(tool);
    window.history.pushState(null, '', targetPath);
  };

  return (
    <section className="mt-12 pt-10 border-t border-[#E6E6EA] dark:border-zinc-800/80 space-y-10 text-zinc-600 dark:text-zinc-300 antialiased">
      {/* 1. Visible Crawlable Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400 flex-wrap">
        <a
          href="/"
          onClick={(e) => handleToolNavigation('home', '/', e)}
          className="hover:text-blue-600 dark:hover:text-cyan-400 transition-colors cursor-pointer"
        >
          Home
        </a>
        <ChevronRight className="w-3.5 h-3.5 text-[#8A8A95] dark:text-zinc-600 shrink-0" />
        <a
          href="/#tools"
          onClick={(e) => handleToolNavigation('home', '/#tools', e)}
          className="hover:text-blue-600 dark:hover:text-cyan-400 transition-colors cursor-pointer"
        >
          {config.categoryName}
        </a>
        <ChevronRight className="w-3.5 h-3.5 text-[#8A8A95] dark:text-zinc-600 shrink-0" />
        <span className="text-[#1F1F24] dark:text-zinc-200 font-semibold truncate max-w-[130px] xs:max-w-xs">
          {config.h1Title}
        </span>
      </nav>

      {/* 2. Main Title & Fact Card for GEO/AEO */}
      <div className="space-y-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 dark:bg-cyan-950/80 text-blue-800 dark:text-cyan-300 border border-blue-200 dark:border-cyan-800/80">
          <ShieldCheck className="w-3.5 h-3.5 text-blue-700 dark:text-cyan-400" />
          <span>Factual Tool Specifications & Security</span>
        </div>

        <h2 className="text-xl sm:text-2xl font-extrabold text-[#1F1F24] dark:text-white tracking-tight">
          About {config.h1Title} & Technical Specifications
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed max-w-3xl">
          {config.geoAnswer.whatIsIt} {config.geoAnswer.whatItDoes}
        </p>
      </div>

      {/* 3. Quick Facts Grid for Search Engine & AI Extraction */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white dark:bg-[#111118] border border-[#E6E6EA] dark:border-zinc-800 rounded-2xl space-y-1.5 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold text-blue-700 dark:text-cyan-400">
            <Zap className="w-4 h-4" />
            <span>Processing Model</span>
          </div>
          <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-normal">
            100% Client-Side WebAssembly (Zero Server Upload)
          </p>
        </div>

        <div className="p-4 bg-white dark:bg-[#111118] border border-[#E6E6EA] dark:border-zinc-800 rounded-2xl space-y-1.5 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-400">
            <Lock className="w-4 h-4" />
            <span>Privacy & Storage</span>
          </div>
          <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-normal">
            {config.geoAnswer.whatHappensToFiles}
          </p>
        </div>

        <div className="p-4 bg-white dark:bg-[#111118] border border-[#E6E6EA] dark:border-zinc-800 rounded-2xl space-y-1.5 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold text-purple-700 dark:text-purple-400">
            <FileCheck className="w-4 h-4" />
            <span>Supported Formats</span>
          </div>
          <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-normal truncate" title={config.geoAnswer.supportedFormats}>
            {config.geoAnswer.supportedFormats}
          </p>
        </div>

        <div className="p-4 bg-white dark:bg-[#111118] border border-[#E6E6EA] dark:border-zinc-800 rounded-2xl space-y-1.5 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-800 dark:text-amber-400">
            <CheckCircle2 className="w-4 h-4" />
            <span>Pricing & Access</span>
          </div>
          <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-normal">
            {config.geoAnswer.isFreeAndPrivate}
          </p>
        </div>
      </div>

      {/* 4. How to Use Step-by-Step Guide */}
      {config.geoAnswer.howToUseSteps.length > 0 && (
        <div className="p-4 xs:p-6 bg-white dark:bg-[#111118] border border-[#E6E6EA] dark:border-zinc-800 rounded-3xl space-y-4 shadow-xs">
          <h3 className="text-base font-bold text-[#1F1F24] dark:text-white flex items-center gap-2">
            <Zap className="w-4 h-4 text-blue-600 dark:text-cyan-400" />
            How to Use {config.h1Title}
          </h3>
          <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {config.geoAnswer.howToUseSteps.map((step, idx) => (
              <li key={idx} className="flex flex-col space-y-1.5 p-3 rounded-xl bg-[#FAFAFB] dark:bg-[#09090e] border border-[#E6E6EA] dark:border-zinc-800/80">
                <span className="w-6 h-6 rounded-lg bg-blue-100 dark:bg-cyan-950 text-blue-700 dark:text-cyan-400 text-xs font-extrabold flex items-center justify-center border border-blue-200 dark:border-cyan-800">
                  {idx + 1}
                </span>
                <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed font-medium">
                  {step}
                </p>
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* 5. Frequently Asked Questions Accordion */}
      {config.faqs.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-[#1F1F24] dark:text-white flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-purple-600 dark:text-purple-400" />
            Frequently Asked Questions About {config.h1Title}
          </h3>

          <div className="space-y-3">
            {config.faqs.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div
                  key={idx}
                  className="bg-white dark:bg-[#111118] border border-[#E6E6EA] dark:border-zinc-800 rounded-2xl overflow-hidden transition-colors shadow-xs"
                >
                  <button
                    type="button"
                    onClick={() => toggleFaq(idx)}
                    className="w-full flex items-center justify-between p-4 text-left font-semibold text-xs sm:text-sm text-[#1F1F24] dark:text-zinc-200 hover:text-blue-600 dark:hover:text-white cursor-pointer"
                  >
                    <span>{faq.question}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#8A8A95] dark:text-zinc-400 transition-transform duration-200 shrink-0 ${
                        isOpen ? 'rotate-180 text-blue-600 dark:text-cyan-400' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-4 text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed border-t border-[#E6E6EA] dark:border-zinc-800/60 pt-3 animate-in fade-in">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 6. Contextual Internal Tool Links (Refined, Restrained Related Tools Section) */}
      {config.relatedToolIds.length > 0 && (
        <div className="p-5 bg-[#FAFAFB] dark:bg-[#101018] border border-[#E6E6EA] dark:border-zinc-800/90 rounded-2xl space-y-3">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-zinc-600 dark:text-zinc-300 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-blue-600 dark:text-cyan-400" />
            Related PDF Tools
          </h4>
          <div className="flex flex-wrap gap-2">
            {config.relatedToolIds.map(tId => {
              const toolDef = getToolById(tId);
              if (!toolDef) return null;
              const targetPath = getPrimaryPathForTool(tId);
              return (
                <a
                  key={tId}
                  href={targetPath}
                  onClick={(e) => handleToolNavigation(tId, targetPath, e)}
                  className="px-3 py-1.5 text-xs font-semibold text-[#1F1F24] dark:text-zinc-300 hover:text-blue-600 dark:hover:text-white bg-white dark:bg-zinc-900 hover:bg-[#FAFAFB] dark:hover:bg-zinc-800 border border-[#E6E6EA] dark:border-zinc-700/70 hover:border-blue-500/50 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 group shadow-xs"
                >
                  <span>{toolDef.name}</span>
                  <ArrowRight className="w-3 h-3 text-[#8A8A95] dark:text-zinc-500 group-hover:text-blue-600 dark:group-hover:text-cyan-400 group-hover:translate-x-0.5 transition-transform" />
                </a>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
