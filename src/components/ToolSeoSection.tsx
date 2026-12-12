import React from 'react';
import { ArrowRight } from 'lucide-react';
import { GlassButton } from '@/components/liquid-glass';
import {
  GlassAccordion,
  GlassAccordionContent,
  GlassAccordionItem,
  GlassAccordionTrigger,
} from '@/components/liquid-glass/glass-accordion';
import { SeoPageConfig, getPrimaryPathForTool } from '../config/seoRegistry';
import { PDF_JSON_EXAMPLE, PDF_JSON_GUIDE } from '../config/pdfJsonGuide';
import { getToolById } from '../config/toolRegistry';
import { AppTool } from '../types';

interface ToolSeoSectionProps {
  config: SeoPageConfig;
  onSwitchTool: (tool: AppTool) => void;
}

export const ToolSeoSection: React.FC<ToolSeoSectionProps> = ({ config, onSwitchTool }) => {
  // Home page already displays the full tool directory—skip repetitive below-the-fold text
  if (config.path === '/') return null;

  const handleToolNavigation = (tool: AppTool, targetPath: string, e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    onSwitchTool(tool);
    window.history.pushState(null, '', targetPath);
  };

  const compactFaqs = config.faqs.slice(0, 3);

  return (
    <section className="mt-10 pt-8 border-t border-black/[0.06] dark:border-white/[0.08] space-y-6 text-[#6E6E73] dark:text-[#98989D] antialiased">
      {/* Compact Related Tools */}
      {config.relatedToolIds.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D] mr-1">
            Related:
          </span>
          {config.relatedToolIds.map(tId => {
            const toolDef = getToolById(tId);
            if (!toolDef) return null;
            const targetPath = getPrimaryPathForTool(tId);
            return (
              <GlassButton
                key={tId}
                asChild
                material="tinted"
                size="sm"
                icon={<ArrowRight />}
                iconPosition="end"
                className="rounded-xl bg-white dark:bg-[#1C1C1E] text-[#1D1D1F] dark:text-[#F5F5F7] hover:text-[#0071E3] dark:hover:text-[#0A84FF] text-xs font-medium"
              >
                <a
                  href={targetPath}
                  onClick={(e) => handleToolNavigation(tId, targetPath, e)}
                >
                  {toolDef.shortName || toolDef.name}
                </a>
              </GlassButton>
            );
          })}
        </div>
      )}

      {/* Optional JSON Format Reference (collapsed by default on /pdf-to-json) */}
      {config.path === '/pdf-to-json' && (
        <GlassAccordion variant="tiles" tempo="quick" collapsible>
          <GlassAccordionItem value="json-guide">
            <GlassAccordionTrigger className="text-xs sm:text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
              JSON output example &amp; code snippets
            </GlassAccordionTrigger>
            <GlassAccordionContent className="space-y-4 text-xs text-[#6E6E73] dark:text-[#98989D]">
              <pre className="max-h-72 overflow-auto rounded-xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] p-3 text-xs text-[#1D1D1F] dark:text-[#F5F5F7]">
                {JSON.stringify(PDF_JSON_EXAMPLE, null, 2)}
              </pre>
              <div className="space-y-1.5">
                <h4 className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">Python</h4>
                <pre className="overflow-auto rounded-xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] p-3 text-xs text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {PDF_JSON_GUIDE.python}
                </pre>
              </div>
              <div className="space-y-1.5">
                <h4 className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">C# / .NET</h4>
                <pre className="overflow-auto rounded-xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] p-3 text-xs text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {PDF_JSON_GUIDE.csharp}
                </pre>
              </div>
            </GlassAccordionContent>
          </GlassAccordionItem>
        </GlassAccordion>
      )}

      {/* Collapsed-by-default FAQ */}
      {compactFaqs.length > 0 && (
        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6E6E73] dark:text-[#98989D]">
            FAQ
          </h3>
          <GlassAccordion
            key={config.path}
            variant="tiles"
            tempo="quick"
            collapsible
          >
            {compactFaqs.map((faq, idx) => (
              <GlassAccordionItem key={idx} value={`faq-${idx}`}>
                <GlassAccordionTrigger className="text-xs sm:text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {faq.question}
                </GlassAccordionTrigger>
                <GlassAccordionContent className="text-xs sm:text-sm text-[#6E6E73] dark:text-[#98989D] leading-relaxed">
                  {faq.answer}
                </GlassAccordionContent>
              </GlassAccordionItem>
            ))}
          </GlassAccordion>
        </div>
      )}
    </section>
  );
};
