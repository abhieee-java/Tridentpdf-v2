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
            className="bg-blue-500/12 dark:bg-cyan-400/20 text-blue-700 dark:text-cyan-300 font-semibold rounded-[3px] px-1 py-0.2 not-italic"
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
        inputRef.current?.focus();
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
      if (e.defaultPrevented) return;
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
        className="w-full max-w-2xl bg-white dark:bg-[#0f0f18] border border-[#E1E3EC] dark:border-zinc-700/80 rounded-2xl shadow-[0_12px_40px_rgba(60,70,120,0.12)] dark:shadow-2xl overflow-hidden flex flex-col max-h-[80vh] sm:max-h-[90vh] text-[#1F1F24] dark:text-zinc-100 animate-modal-in gpu-accelerated"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Quick Search PDF Tools"
      >
        {/* Search Input Bar */}
        <div className="relative flex items-center px-3 sm:px-4 py-2.5 sm:py-3.5 border-b border-[#E6E6EA] dark:border-zinc-800 bg-[#FAFAFB] dark:bg-[#131320]/80 focus-within:ring-2 focus-within:ring-blue-500/10 dark:focus-within:ring-cyan-500/15 transition-all">
          <Search className="w-4 h-4 text-blue-600 dark:text-cyan-400 shrink-0 mr-2 sm:mr-3" />
          <input
            id="command-palette-search-input"
            name="commandPaletteSearch"
            aria-label="Search tools, OCR, forms, security, scanner"
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tools, OCR, forms, security, scanner..."
            className="w-full bg-transparent text-sm sm:text-base text-[#1F1F24] dark:text-white placeholder-[#8A8A95] dark:placeholder-zinc-500 focus:outline-none focus:ring-0 border-0 p-0 font-medium"
            autoComplete="off"
            spellCheck="false"
          />

          <div className="flex items-center gap-2 ml-2">
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="p-1 text-[#8A8A95] dark:text-zinc-400 hover:text-[#1F1F24] dark:hover:text-white rounded-lg hover:bg-slate-200 dark:hover:bg-zinc-800/80 transition-colors cursor-pointer"
                title="Clear search"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <kbd className="hidden sm:inline-flex items-center px-2 py-0.5 text-[10px] font-mono font-semibold text-zinc-600 dark:text-zinc-400 bg-slate-100 dark:bg-zinc-800/80 border border-[#E6E6EA] dark:border-zinc-700 rounded-md">
              ESC
            </kbd>
          </div>
        </div>

        {/* Clean, Structurally Consistent Results List */}
        <div ref={listRef} className="flex-1 overflow-y-auto p-1.5 sm:p-2 space-y-1 sm:space-y-1.5 custom-scrollbar max-h-[380px] sm:max-h-none">
          {/* Recent Tools Quick Strip (when query is empty) */}
          {!query && recentTools.length > 0 && (
            <div className="px-2 pt-1 pb-2 mb-1 border-b border-[#E6E6EA] dark:border-zinc-800/70">
              <div className="flex items-center justify-between mb-1.5 px-1">
                <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#8A8A95] dark:text-zinc-500 uppercase tracking-wider">
                  <History className="w-3 h-3 text-zinc-600 dark:text-zinc-400" />
                  <span>Recently Used</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    localStorage.removeItem(RECENT_TOOLS_KEY);
                    setRecentToolIds([]);
                  }}
                  className="text-[10px] text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 transition-colors cursor-pointer"
                >
                  Clear
                </button>
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                {recentTools.map((tool) => {
                  const ToolIcon = tool.icon;
                  return (
                    <button
                      key={`recent-${tool.id}`}
                      type="button"
                      onClick={() => handleExecuteTool(tool.id)}
                      className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-zinc-900/60 hover:bg-blue-50 dark:hover:bg-blue-950/50 border border-slate-200/80 dark:border-zinc-800 hover:border-blue-400 dark:hover:border-cyan-500/50 text-xs font-semibold text-slate-800 dark:text-zinc-200 transition-all cursor-pointer shrink-0 group active:scale-95"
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
                  className={`group flex items-center justify-between gap-2.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl transition-all cursor-pointer select-none text-left border ${
                    isSelected
                      ? 'bg-blue-50/95 dark:bg-blue-950/40 border-blue-400/90 dark:border-cyan-500/70 shadow-xs ring-1 ring-blue-500/10'
                      : 'bg-white/60 dark:bg-zinc-900/30 hover:bg-slate-50 dark:hover:bg-zinc-800/50 border-slate-200/70 dark:border-zinc-800/80 hover:border-slate-300 dark:hover:border-zinc-700 shadow-3xs'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    {/* Consistent Icon Container: 34x34 geometry */}
                    <div
                      className={`w-8.5 h-8.5 rounded-lg flex items-center justify-center shrink-0 border transition-colors ${
                        isSelected
                          ? 'border-blue-400 dark:border-cyan-400 ring-2 ring-blue-500/15'
                          : 'border-slate-200/60 dark:border-zinc-700/50'
                      } ${item.accentColor}`}
                    >
                      <ItemIcon className={`w-4 h-4 stroke-[2] transition-transform duration-150 ${isSelected ? 'scale-110' : 'group-hover:scale-105'}`} />
                    </div>

                    {/* Content Column */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`text-xs sm:text-sm font-bold tracking-tight truncate ${
                            isSelected
                              ? 'text-blue-600 dark:text-cyan-300'
                              : 'text-[#17171C] dark:text-zinc-100 group-hover:text-blue-600 dark:group-hover:text-cyan-300'
                          }`}
                        >
                          {highlightMatch(item.name, query)}
                        </span>

                        {item.type === 'dpdp' && (
                          <span className="inline-flex items-center gap-0.5 px-1 py-0.2 rounded-md text-[8px] font-extrabold uppercase tracking-wider bg-emerald-500 text-zinc-950 shadow-3xs shrink-0">
                            <ShieldCheck className="w-2 h-2" />
                            Statutory
                          </span>
                        )}

                        {item.isNew && (
                          <span className="inline-flex items-center gap-0.5 px-1 py-0.2 rounded-md text-[8px] font-extrabold uppercase tracking-wider bg-emerald-500 text-zinc-950 shadow-3xs shrink-0">
                            <Sparkles className="w-2 h-2" />
                            New
                          </span>
                        )}

                        {item.isAiTool && !item.isNew && (
                          <span className="inline-flex items-center gap-0.5 px-1 py-0.2 rounded-md text-[8px] font-extrabold uppercase tracking-wider bg-[#7C3AED] text-white shadow-3xs shrink-0">
                            <Sparkles className="w-2 h-2" />
                            AI
                          </span>
                        )}

                        {!item.isNew && !item.isAiTool && item.type !== 'dpdp' && item.badge && (
                          <span className="inline-flex items-center px-1 py-0.2 rounded-md text-[8px] font-bold uppercase tracking-wider bg-[#FAFAFD] dark:bg-zinc-800 text-[#17171C] dark:text-zinc-300 border border-[#E7E5ED] dark:border-zinc-700/80 shrink-0">
                            {item.badge}
                          </span>
                        )}
                      </div>

                      <p className="text-[11px] text-[#656570] dark:text-zinc-400 truncate leading-relaxed mt-0.5">
                        {highlightMatch(item.description, query)}
                      </p>
                    </div>
                  </div>

                  {/* Right Action Zone */}
                  <div className="shrink-0 flex items-center gap-2">
                    <span className="hidden sm:inline-block text-[10px] font-medium text-[#8A8A95] dark:text-zinc-500">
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
        <div className="hidden sm:flex px-4 py-2.5 bg-[#FAFAFB] dark:bg-[#0b0b12] border-t border-[#E6E6EA] dark:border-zinc-800 flex-wrap items-center justify-between text-xs text-zinc-600 dark:text-zinc-400 gap-2">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 border border-[#E6E6EA] dark:border-zinc-700 font-mono text-[10px] text-[#1F1F24] dark:text-zinc-400">↑</kbd>
              <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 border border-[#E6E6EA] dark:border-zinc-700 font-mono text-[10px] text-[#1F1F24] dark:text-zinc-400">↓</kbd>
              <span>Navigate</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 border border-[#E6E6EA] dark:border-zinc-700 font-mono text-[10px] text-[#1F1F24] dark:text-zinc-400">↵</kbd>
              <span>Select</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 border border-[#E6E6EA] dark:border-zinc-700 font-mono text-[10px] text-[#1F1F24] dark:text-zinc-400">ESC</kbd>
              <span>Close</span>
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
            <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-cyan-400" />
            <span>{TOOL_REGISTRY.length} Local Tools · Instant Client-Side Search</span>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

