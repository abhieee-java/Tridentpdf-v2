import React, { useState } from 'react';
import {
  ChevronRight,
  Zap,
  HelpCircle,
  FileCheck,
  CheckCircle2,
  Lock,
  ArrowRight,
  ChevronDown,
  Layers
} from 'lucide-react';
import { SeoPageConfig, getPrimaryPathForTool, getAdditionalSeoLinks } from '../config/seoRegistry';
import { PDF_JSON_EXAMPLE, PDF_JSON_GUIDE } from '../config/pdfJsonGuide';
import { getToolById } from '../config/toolRegistry';
import { AppTool } from '../types';

interface ToolSeoSectionProps {
  config: SeoPageConfig;
  onSwitchTool: (tool: AppTool) => void;
}

export const ToolSeoSection: React.FC<ToolSeoSectionProps> = ({ config, onSwitchTool }) => {
  const additionalPages = getAdditionalSeoLinks(config);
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
    <section className="mt-12 pt-10 border-t border-black/[0.08] dark:border-white/[0.10] space-y-10 text-[#6E6E73] dark:text-[#98989D] antialiased">
      {/* 1. Visible Crawlable Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[#6E6E73] dark:text-[#98989D] flex-wrap">
        <a
          href="/"
          onClick={(e) => handleToolNavigation('home', '/', e)}
          className="hover:text-[#0071E3] dark:hover:text-[#0A84FF] transition-colors cursor-pointer"
        >
          Home
        </a>
        <ChevronRight className="w-3.5 h-3.5 text-[#8E8E93] dark:text-[#6E6E73] shrink-0" />
        <a
          href="/#tools"
          onClick={(e) => handleToolNavigation('home', '/#tools', e)}
          className="hover:text-[#0071E3] dark:hover:text-[#0A84FF] transition-colors cursor-pointer"
        >
          {config.categoryName}
        </a>
        <ChevronRight className="w-3.5 h-3.5 text-[#8E8E93] dark:text-[#6E6E73] shrink-0" />
        <span className="text-[#1D1D1F] dark:text-[#F5F5F7] font-semibold truncate max-w-[130px] xs:max-w-xs">
          {config.h1Title}
        </span>
      </nav>

      {/* 2. Main Title & Fact Card for GEO/AEO */}
      <div className="space-y-4">

        <h2 className="text-xl sm:text-2xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7] tracking-tight">
          About this tool
        </h2>
        <p className="text-sm text-[#6E6E73] dark:text-[#98989D] leading-relaxed max-w-3xl">
          {config.geoAnswer.whatIsIt} {config.geoAnswer.whatItDoes}
        </p>
      </div>

      {/* 3. Quick Facts Grid for Search Engine & AI Extraction */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="p-4 bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            <Lock className="w-4 h-4" />
            <span>What happens to your file</span>
          </div>
          <p className="text-xs text-[#6E6E73] dark:text-[#98989D] leading-normal">
            {config.geoAnswer.whatHappensToFiles}
          </p>
        </div>

        <div className="p-4 bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0071E3] dark:text-[#0A84FF]">
            <FileCheck className="w-4 h-4" />
            <span>File types</span>
          </div>
          <p className="text-xs text-[#6E6E73] dark:text-[#98989D] leading-normal truncate" title={config.geoAnswer.supportedFormats}>
            {config.geoAnswer.supportedFormats}
          </p>
        </div>

        <div className="p-4 bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-700 dark:text-amber-400">
            <CheckCircle2 className="w-4 h-4" />
            <span>Cost</span>
          </div>
          <p className="text-xs text-[#6E6E73] dark:text-[#98989D] leading-normal">
            {config.geoAnswer.isFreeAndPrivate}
          </p>
        </div>
      </div>

      {/* 4. How to Use Step-by-Step Guide */}
      {config.geoAnswer.howToUseSteps.length > 0 && (
        <div className="p-4 xs:p-6 bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-3xl space-y-4">
          <h3 className="text-base font-bold text-[#1D1D1F] dark:text-[#F5F5F7] flex items-center gap-2">
            <Zap className="w-4 h-4 text-[#0071E3] dark:text-[#0A84FF]" />
            How to Use {config.h1Title}
          </h3>
          <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {config.geoAnswer.howToUseSteps.map((step, idx) => (
              <li key={idx} className="flex flex-col space-y-1.5 p-3 rounded-xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08]">
                <span className="w-6 h-6 rounded-lg bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 text-[#0071E3] dark:text-[#0A84FF] text-xs font-bold flex items-center justify-center tabular-nums">
                  {idx + 1}
                </span>
                <p className="text-xs text-[#6E6E73] dark:text-[#98989D] leading-relaxed font-medium">
                  {step}
                </p>
              </li>
            ))}
          </ol>
        </div>
      )}

      {config.path === '/pdf-to-json' && (
        <section aria-labelledby="pdf-json-guide" className="space-y-5">
          <h3 id="pdf-json-guide" className="text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">{PDF_JSON_GUIDE.heading}</h3>
          <p className="text-sm leading-relaxed">{PDF_JSON_GUIDE.intro}</p>
          <pre className="max-h-96 overflow-auto rounded-xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] p-4 text-xs text-[#1D1D1F] dark:text-[#F5F5F7]">{JSON.stringify(PDF_JSON_EXAMPLE, null, 2)}</pre>
          {PDF_JSON_GUIDE.sections.map(item => <div key={item.heading} className="space-y-2"><h4 className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">{item.heading}</h4><p className="text-sm leading-relaxed">{item.text}</p></div>)}
          <h4 className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">Read JSON using Python</h4>
          <pre className="overflow-auto rounded-xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] p-4 text-xs text-[#1D1D1F] dark:text-[#F5F5F7]">{PDF_JSON_GUIDE.python}</pre>
          <h4 className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">Read JSON using C# and .NET</h4>
          <pre className="overflow-auto rounded-xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] p-4 text-xs text-[#1D1D1F] dark:text-[#F5F5F7]">{PDF_JSON_GUIDE.csharp}</pre>
          <ul className="flex flex-wrap gap-4 text-sm">{PDF_JSON_GUIDE.links.map(link => <li key={link.href}><a href={link.href} className="text-[#0071E3] dark:text-[#0A84FF] underline">{link.label}</a></li>)}</ul>
        </section>
      )}

      {/* 5. Frequently Asked Questions Accordion */}
      {config.faqs.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7] flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-[#0071E3] dark:text-[#0A84FF]" />
            Frequently Asked Questions About {config.h1Title}
          </h3>

          <div className="space-y-3">
            {config.faqs.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div
                  key={idx}
                  className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl overflow-hidden transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => toggleFaq(idx)}
                    className="w-full flex items-center justify-between p-4 text-left font-semibold text-xs sm:text-sm text-[#1D1D1F] dark:text-[#F5F5F7] hover:text-[#0071E3] dark:hover:text-[#0A84FF] cursor-pointer"
                  >
                    <span>{faq.question}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#8E8E93] dark:text-[#98989D] transition-transform duration-200 shrink-0 ${
                        isOpen ? 'rotate-180 text-[#0071E3] dark:text-[#0A84FF]' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-4 text-xs sm:text-sm text-[#6E6E73] dark:text-[#98989D] leading-relaxed border-t border-black/[0.08] dark:border-white/[0.10] pt-3 animate-in fade-in">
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
        <div className="p-5 bg-[#F5F5F7] dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#6E6E73] dark:text-[#98989D] flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-[#0071E3] dark:text-[#0A84FF]" />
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
                  className="px-3 py-1.5 text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] hover:text-[#0071E3] dark:hover:text-[#0A84FF] bg-white dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.10] rounded-xl transition-all cursor-pointer flex items-center gap-1.5 group"
                >
                  <span>{toolDef.name}</span>
                  <ArrowRight className="w-3 h-3 text-[#8E8E93] dark:text-[#6E6E73] group-hover:text-[#0071E3] dark:group-hover:text-[#0A84FF] group-hover:translate-x-0.5 transition-transform" />
                </a>
              );
            })}
          </div>
        </div>
      )}
      {additionalPages.length > 0 && (
        <nav aria-label="More PDF tools" className="space-y-3">
          <h3 className="text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">More PDF tools</h3>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {additionalPages.map(page => (
              <li key={page.path}><a className="text-sm text-[#0071E3] dark:text-[#0A84FF] hover:underline" href={page.path}>{page.h1Title}</a></li>
            ))}
          </ul>
        </nav>
      )}
    </section>
  );
};
