import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Search,
  X,
  ArrowRight,
  Sparkles,
  Command,
  History,
  CornerDownLeft,
  ChevronRight,
  ExternalLink,
  Layers,
  Scissors,
  Stamp,
  Scan,
  Globe,
  PenTool,
  Lock,
  ScanText,
  RotateCw,
  Minimize2,
  ArrowLeftRight,
  Edit3,
  Crop,
  GitCompare,
  CheckSquare,
  EyeOff,
  Info,
  Archive,
  ShieldCheck,
  FileSpreadsheet
} from 'lucide-react';
import { AppTool } from '../types';
import {
  TOOL_REGISTRY,
  ToolDefinition,
  searchTools,
} from '../config/toolRegistry';
import { EmptySearchIllustration } from './EmptySearchIllustration';
import { GlassButton } from '@/components/liquid-glass';
import { GlassInput } from '@/components/liquid-glass/glass-input';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTool: (tool: AppTool) => void;
  onOpenCompliance?: (tab?: 'notice' | 'rights' | 'consent' | 'grievance' | 'nomination' | 'children') => void;
}

const RECENT_TOOLS_KEY = 'trident_pdf_recent_tools';

/**
 * Highlights matching search query tokens safely without regex crashes
 */
function highlightMatch(text: string, query: string): React.ReactNode {
  if (!text || !query || !query.trim()) return text;
  const words = query
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (words.length === 0) return text;

  const regex = new RegExp(`(${words.join('|')})`, 'gi');
  const parts = text.split(regex);
  if (parts.length <= 1) return text;

  return (
    <>
      {parts.map((part, i) =>
        regex.test(part) ? (
          <mark
            key={i}
            className="bg-[#0071E3]/12 dark:bg-[#0A84FF]/20 text-[#0071E3] dark:text-[#409CFF] font-semibold rounded-[3px] px-1 py-0.2 not-italic"
          >
            {part}
          </mark>
        ) : (
          part
        )
      )}
    </>
  );
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onSelectTool,
  onOpenCompliance,
}) => {
  const [query, setQuery] = useState<string>('');
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const [recentToolIds, setRecentToolIds] = useState<AppTool[]>([]);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  // Load recent tools from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem(RECENT_TOOLS_KEY);
      if (saved) {
        const parsed: AppTool[] = JSON.parse(saved);
        setRecentToolIds(parsed.filter((id) => TOOL_REGISTRY.some((t) => t.id === id)).slice(0, 4));
      }
    } catch {}
  }, [isOpen]);

  const saveRecentTool = (toolId: AppTool) => {
    try {
      const updated = [toolId, ...recentToolIds.filter((id) => id !== toolId)].slice(0, 5);
      setRecentToolIds(updated);
      localStorage.setItem(RECENT_TOOLS_KEY, JSON.stringify(updated));
    } catch {}
  };

  // Filter tools across all tools
  const filteredTools = useMemo(() => {
    return searchTools(query, 'all');
  }, [query]);

  // Check if query matches DPDP Act 2023 compliance keywords
  const isDpdpMatch = useMemo(() => {
    if (!query || !query.trim()) return false;
    const q = query.trim().toLowerCase();
    return (
      q.includes('dpdp') ||
      q.includes('priva') ||
      q.includes('data') ||
      q.includes('consent') ||
      q.includes('right') ||
      q.includes('griev') ||
      q.includes('dpo') ||
      q.includes('nominee') ||
      q.includes('erasure')
    );
  }, [query]);

  // Combined, structurally consistent search results list
  const resultsList = useMemo(() => {
    const list: Array<{
      type: 'tool' | 'dpdp';
      id: string;
      name: string;
      categoryName: string;
      description: string;
      badge?: string;
      badgeType?: string;
      isNew?: boolean;
      isAiTool?: boolean;
      icon: React.ComponentType<{ className?: string }>;
      accentColor: string;
    }> = [];

    if (isDpdpMatch) {
      list.push({
        type: 'dpdp',
        id: 'dpdp-compliance',
        name: 'DPDP Act 2023 Compliance Center',
        categoryName: 'Legal & Privacy',
        description: 'Section 5 Notice, Data Principal Rights Portal, Erasure, Consent & DPO Redressal',
        badge: 'Statutory',
        badgeType: 'emerald',
        icon: ShieldCheck,
        accentColor: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/70 border-emerald-200 dark:border-emerald-800/60',
      });
    }

    for (const tool of filteredTools) {
      list.push({
        type: 'tool',
        id: tool.id,
        name: tool.name,
        categoryName: tool.categoryName,
        description: tool.description,
        badge: tool.badge,
        badgeType: tool.badgeType,
        isNew: tool.isNew || tool.featuredTag === 'New' || tool.id === 'webpage-pdf',
        isAiTool: tool.isAiTool || tool.featuredTag === 'AI-Powered',
        icon: tool.icon,
        accentColor: tool.accentColor,
      });
    }

    return list;
  }, [filteredTools, isDpdpMatch]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => {
        const el = inputRef.current ?? (document.getElementById('command-palette-search-input') as HTMLInputElement | null);
        el?.focus();
      }, 50);
    }
  }, [isOpen]);

  // Reset selected index when results change
  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  // Scroll active item into view
  useEffect(() => {
    if (listRef.current) {
      const activeEl = listRef.current.querySelector('[data-active="true"]');
      if (activeEl) {
        activeEl.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [selectedIndex]);

  // Global keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Toggle palette with Cmd+K or Ctrl+K
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isOpen) {
          onClose();
        } else {
          const event = new CustomEvent('open-command-palette');
          window.dispatchEvent(event);
        }
        return;
      }

      // Open with "/" when not in an input or textarea
      if (
        e.key === '/' &&
        !isOpen &&
        !(
          document.activeElement instanceof HTMLInputElement ||
          document.activeElement instanceof HTMLTextAreaElement ||
          document.activeElement?.getAttribute('contenteditable') === 'true'
        )
      ) {
        e.preventDefault();
        const event = new CustomEvent('open-command-palette');
        window.dispatchEvent(event);
        return;
      }

      if (!isOpen) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (resultsList.length > 0 ? (prev + 1) % resultsList.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          resultsList.length > 0 ? (prev - 1 + resultsList.length) % resultsList.length : 0
        );
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const activeItem = resultsList[selectedIndex];
        if (activeItem) {
          if (activeItem.type === 'dpdp') {
            onClose();
            onOpenCompliance?.('notice');
          } else {
            handleExecuteTool(activeItem.id as AppTool);
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, resultsList, selectedIndex, onClose, onOpenCompliance]);

  // Lock body scroll when palette is active
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  const handleExecuteTool = (toolId: AppTool) => {
    saveRecentTool(toolId);
    onClose();
    onSelectTool(toolId);
  };

  if (!isOpen) return null;

  const recentTools = recentToolIds
    .map((id) => TOOL_REGISTRY.find((t) => t.id === id))
    .filter((t): t is ToolDefinition => !!t);

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-start justify-center pt-4 xs:pt-6 sm:pt-20 p-2.5 sm:p-4 bg-black/40 dark:bg-black/75 backdrop-blur-md animate-backdrop-in"
      onClick={onClose}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: '100vw',
        height: '100vh',
        zIndex: 9999,
        margin: 0,
      }}
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[80vh] sm:max-h-[90vh] text-[#1D1D1F] dark:text-[#F5F5F7] animate-modal-in gpu-accelerated"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Quick Search PDF Tools"
      >
        {/* Search Input Bar */}
        <div className="relative flex items-center gap-2 px-3 sm:px-4 py-2.5 sm:py-3 border-b border-black/[0.08] dark:border-white/[0.08] bg-[#F5F5F7]/70 dark:bg-[#2C2C2E]/60">
          <GlassInput
            id="command-palette-search-input"
            name="commandPaletteSearch"
            aria-label="Search tools, OCR, forms, security, scanner"
            size="md"
            material="tinted"
            start={<Search className="w-4 h-4 text-[#6E6E73] dark:text-[#98989D]" />}
            clearLabel="Clear search"
            value={query}
            onValueChange={setQuery}
            placeholder="Search tools, OCR, forms, security, scanner..."
            autoComplete="off"
            spellCheck={false}
            className="w-full flex-1 bg-white dark:bg-[#1C1C1E] text-[#1D1D1F] dark:text-[#F5F5F7]"
          />

          <kbd className="hidden sm:inline-flex shrink-0 items-center px-2 py-0.5 text-[10px] font-mono font-medium text-[#6E6E73] dark:text-[#98989D] bg-black/[0.04] dark:bg-white/[0.08] border border-black/[0.08] dark:border-white/[0.10] rounded-md">
            ESC
          </kbd>
        </div>

        {/* Clean, Structurally Consistent Results List */}
        <div ref={listRef} className="flex-1 overflow-y-auto p-1.5 sm:p-2 space-y-1 sm:space-y-1.5 custom-scrollbar max-h-[380px] sm:max-h-none">
          {/* Recent Tools Quick Strip (when query is empty) */}
          {!query && recentTools.length > 0 && (
            <div className="px-2 pt-1 pb-2 mb-1 border-b border-black/[0.06] dark:border-white/[0.08]">
              <div className="flex items-center justify-between mb-1.5 px-1">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold text-[#6E6E73] dark:text-[#98989D] uppercase tracking-wider">
                  <History className="w-3 h-3" />
                  <span>Recently Used</span>
                </div>
                <GlassButton
                  type="button"
                  material="tinted"
                  size="sm"
                  pull={false}
                  onClick={() => {
                    localStorage.removeItem(RECENT_TOOLS_KEY);
                    setRecentToolIds([]);
                  }}
                  className="bg-black/[0.05] dark:bg-white/[0.09] text-[10px] text-[#48484A] dark:text-[#AEAEB2]"
                >
                  Clear
                </GlassButton>
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                {recentTools.map((tool) => {
                  const ToolIcon = tool.icon;
                  return (
                    <button
                      key={`recent-${tool.id}`}
                      type="button"
                      onClick={() => handleExecuteTool(tool.id)}
                      className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.05] hover:bg-black/[0.06] dark:hover:bg-white/[0.09] border border-black/[0.06] dark:border-white/[0.08] text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] transition-colors cursor-pointer shrink-0 group active:scale-97"
                    >
                      <div className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${tool.accentColor}`}>
                        <ToolIcon className="w-3 h-3" />
                      </div>
                      <span className="truncate max-w-[120px]">{tool.shortName || tool.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Section Header */}
          <div className="flex items-center justify-between px-2.5 py-1 text-[10px] font-bold text-[#8A8A95] dark:text-zinc-500 uppercase tracking-wider">
            <span>
              {query ? `Results (${resultsList.length})` : `All Tools (${resultsList.length})`}
            </span>
            <span className="hidden sm:inline text-[10px] lowercase text-[#8A8A95] dark:text-zinc-500 font-normal">
              ↑↓ navigate · ↵ open
            </span>
          </div>

          {resultsList.length === 0 ? (
            <div className="py-6 px-4 text-center">
              <EmptySearchIllustration
                query={query}
                title="No Matching PDF Tools"
                description={`No tools matching "${query}". Try searching by action like "split", "sign", "convert", or "compress".`}
                onSelectSuggestion={(sug) => {
                  setQuery(sug);
                }}
                onClear={() => {
                  setQuery('');
                }}
              />
            </div>
          ) : (
            resultsList.map((item, index) => {
              const isSelected = index === selectedIndex;
              const ItemIcon = item.icon;

              return (
                <div
                  key={item.id}
                  data-active={isSelected ? 'true' : 'false'}
                  onClick={() => {
                    if (item.type === 'dpdp') {
                      onClose();
                      onOpenCompliance?.('notice');
                    } else {
                      handleExecuteTool(item.id as AppTool);
                    }
                  }}
                  onMouseEnter={() => setSelectedIndex(index)}
                  className={`group flex items-center justify-between gap-2.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl transition-colors cursor-pointer select-none text-left border ${
                    isSelected
                      ? 'bg-[#0071E3]/8 dark:bg-[#0A84FF]/15 border-[#0071E3]/30 dark:border-[#0A84FF]/35'
                      : 'bg-transparent hover:bg-black/[0.03] dark:hover:bg-white/[0.05] border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    {/* Consistent Icon Container: 34x34 geometry */}
                    <div
                      className={`w-8.5 h-8.5 rounded-lg flex items-center justify-center shrink-0 border transition-colors ${
                        isSelected
                          ? 'border-[#0071E3]/40 dark:border-[#0A84FF]/40'
                          : 'border-black/[0.06] dark:border-white/[0.08]'
                      } ${item.accentColor}`}
                    >
                      <ItemIcon className="w-4 h-4 stroke-[2]" />
                    </div>

                    {/* Content Column */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`text-xs sm:text-sm font-semibold tracking-tight truncate ${
                            isSelected
                              ? 'text-[#0071E3] dark:text-[#409CFF]'
                              : 'text-[#1D1D1F] dark:text-[#F5F5F7] group-hover:text-[#0071E3] dark:group-hover:text-[#409CFF]'
                          }`}
                        >
                          {highlightMatch(item.name, query)}
                        </span>

                        {item.type === 'dpdp' && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[9px] font-semibold uppercase tracking-wider bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 shrink-0">
                            <ShieldCheck className="w-2.5 h-2.5" />
                            Statutory
                          </span>
                        )}

                        {item.isNew && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[9px] font-semibold uppercase tracking-wider bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 shrink-0">
                            <Sparkles className="w-2.5 h-2.5" />
                            New
                          </span>
                        )}

                        {item.isAiTool && !item.isNew && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[9px] font-semibold uppercase tracking-wider bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 text-[#0071E3] dark:text-[#409CFF] border border-[#0071E3]/20 dark:border-[#0A84FF]/25 shrink-0">
                            <Sparkles className="w-2.5 h-2.5" />
                            AI
                          </span>
                        )}

                        {!item.isNew && !item.isAiTool && item.type !== 'dpdp' && item.badge && (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[9px] font-semibold uppercase tracking-wider bg-black/[0.04] dark:bg-white/[0.07] text-[#1D1D1F] dark:text-[#F5F5F7] border border-black/[0.08] dark:border-white/[0.10] shrink-0">
                            {item.badge}
                          </span>
                        )}
                      </div>

                      <p className="text-[11px] text-[#6E6E73] dark:text-[#98989D] truncate leading-relaxed mt-0.5">
                        {highlightMatch(item.description, query)}
                      </p>
                    </div>
                  </div>

                  {/* Right Action Zone */}
                  <div className="shrink-0 flex items-center gap-2">
                    <span className="hidden sm:inline-block text-[10px] font-medium text-[#86868B] dark:text-[#6E6E73]">
                      {item.categoryName}
                    </span>

                    {/* Desktop "Open" Button / Mobile Circular Icon */}
                    <div
                      className={`h-6 sm:h-7 px-1.5 sm:px-2.5 rounded-full sm:rounded-lg flex items-center justify-center gap-1 text-[10px] font-bold transition-all ${
                        isSelected
                          ? 'bg-blue-600 text-white shadow-3xs'
                          : 'text-slate-400 dark:text-zinc-500 bg-slate-50 dark:bg-zinc-800/50 hover:bg-blue-50 dark:hover:bg-zinc-800'
                      }`}
                    >
                      <span className="hidden sm:inline">Open</span>
                      <ChevronRight className="w-3.5 h-3.5 sm:w-3 sm:h-3 stroke-[2.5]" />
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer info & shortcut guide (Hidden on mobile) */}
        <div className="hidden sm:flex px-4 py-2.5 bg-[#F5F5F7]/70 dark:bg-[#1C1C1E] border-t border-black/[0.08] dark:border-white/[0.08] flex-wrap items-center justify-between text-xs text-[#6E6E73] dark:text-[#98989D] gap-2">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-black/[0.04] dark:bg-white/[0.08] border border-black/[0.08] dark:border-white/[0.10] font-mono text-[10px] text-[#1D1D1F] dark:text-[#F5F5F7]">↑</kbd>
              <kbd className="px-1.5 py-0.5 rounded bg-black/[0.04] dark:bg-white/[0.08] border border-black/[0.08] dark:border-white/[0.10] font-mono text-[10px] text-[#1D1D1F] dark:text-[#F5F5F7]">↓</kbd>
              <span>Navigate</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-black/[0.04] dark:bg-white/[0.08] border border-black/[0.08] dark:border-white/[0.10] font-mono text-[10px] text-[#1D1D1F] dark:text-[#F5F5F7]">↵</kbd>
              <span>Select</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-black/[0.04] dark:bg-white/[0.08] border border-black/[0.08] dark:border-white/[0.10] font-mono text-[10px] text-[#1D1D1F] dark:text-[#F5F5F7]">ESC</kbd>
              <span>Close</span>
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-[#6E6E73] dark:text-[#98989D]">
            <Sparkles className="w-3.5 h-3.5 text-[#0071E3] dark:text-[#0A84FF]" />
            <span>{TOOL_REGISTRY.length} Local Tools · Instant Client-Side Search</span>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

