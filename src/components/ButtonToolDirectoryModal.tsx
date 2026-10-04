import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  BookOpen,
  Info,
  Layers,
  Search,
  CheckCircle2,
  FolderOpen,
  RefreshCw,
  Trash2,
  Download,
  Scissors,
  PenTool,
  ScanText,
  Minimize2,
  Lock,
  Cpu
} from 'lucide-react';

interface ButtonToolDirectoryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ButtonToolDirectoryModal: React.FC<ButtonToolDirectoryModalProps> = ({
  isOpen,
  onClose
}) => {
  const [activeTab, setActiveTab] = useState<'home' | 'actions' | 'tools'>('home');
  const [searchQuery, setSearchQuery] = useState('');
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [activeTab]);

  if (!isOpen) return null;

  const explainerItems = {
    home: [
      {
        buttonName: "Select PDF File / Choose PDF File",
        description: "Loads any PDF document directly into the secure browser volatile sandbox memory. It initiates the local page-scanning and vector structure extraction.",
        usage: "Tap on the home screen hero banner or uploader zone to open your local system file selector.",
        icon: FolderOpen,
        color: "text-blue-600"
      },
      {
        buttonName: "Search Tools Bar",
        description: "Instantly filters our 14+ tools directory based on your keyboard entries. It supports keyword mapping so tags like 'split', 'sign', 'ocr', or 'compress' yield results.",
        usage: "Type in the search input at the top. Use shortcut '/' or 'Cmd+K' to focus instantly.",
        icon: Search,
        color: "text-purple-600"
      },
      {
        buttonName: "Category Tabs",
        description: "Sorts the tools directory into specialized categories: All, Edit, Sign, Security, and Conversion.",
        usage: "Tap on 'All', 'Edit', 'Sign', or 'Security' tabs directly under the search bar to organize your studio view.",
        icon: Layers,
        color: "text-cyan-600"
      }
    ],
    actions: [
      {
        buttonName: "Switch File / Replace File",
        description: "Swaps out the active PDF stored in browser memory with a new document while maintaining your active tool context.",
        usage: "Tap 'Switch File' inside the active file header to load a different document immediately.",
        icon: RefreshCw,
        color: "text-amber-500"
      },
      {
        buttonName: "Clear Document / Clear",
        description: "Triggers a volatile RAM flush, purging the active document buffer, render canvases, and signatures from the browser session.",
        usage: "Tap the red 'Clear' or 'Clear Document' button to completely wipe out loaded file traces.",
        icon: Trash2,
        color: "text-rose-500"
      },
      {
        buttonName: "Download / Export / Save",
        description: "Directly compiles the mutated object dictionary into a standard ISO 32000-2 PDF stream, serializing it to a binary file downloaded to your downloads folder.",
        usage: "Tap the 'Download Signed', 'Download Merged', or 'Export' button at the bottom of active tools.",
        icon: Download,
        color: "text-emerald-500"
      }
    ],
    tools: [
      {
        buttonName: "Custom Split / Split Into Parts",
        description: "Allows partitioning the document at exact page metrics. You can isolate page ranges or split into individual pieces.",
        usage: "Inside the PDF Splitter, enter page bounds or check 'Extract Single Pages', then tap Split.",
        icon: Scissors,
        color: "text-indigo-600"
      },
      {
        buttonName: "Batch Sign & Single-Tap Stamp",
        description: "Stencils your custom drawn or text signature on the active page canvas. The Batch Stamp duplicates this placement across all pages instantly.",
        usage: "Double-tap or drag signature box onto the viewer page, then optionally tap 'Single-Tap Stamp All Pages'.",
        icon: PenTool,
        color: "text-emerald-600"
      },
      {
        buttonName: "Run Local OCR Recognition",
        description: "Triggers local machine-learning character segmentation over image substrates to recognize embedded characters in scanned documents.",
        usage: "Inside the PDF OCR Scanner tool, click 'Run Local OCR Recognition' to generate selectable and copyable text.",
        icon: ScanText,
        color: "text-cyan-600"
      },
      {
        buttonName: "Compress / Deflate Buffer",
        description: "Strips redundant object dictionaries, clears unused font references, and optimizes raster bitmaps using lossless deflate algorithms.",
        usage: "Open the Compressor tool, select your compression preference, and click 'Compress Buffer'.",
        icon: Minimize2,
        color: "text-amber-600"
      }
    ]
  };

  const currentItems = explainerItems[activeTab].filter(item =>
    item.buttonName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="explainer-title"
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-black/60 dark:bg-black/80 backdrop-blur-xs animate-backdrop-in"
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
        className="bg-white dark:bg-[#0c0d14] border border-[#E2E6EA] dark:border-zinc-800 rounded-3xl shadow-2xl w-full max-w-lg p-5 sm:p-6 relative animate-modal-in max-h-[85vh] sm:max-h-[90vh] overflow-hidden flex flex-col mx-auto shrink-0"
        onClick={(e) => e.stopPropagation()}
        style={{ maxHeight: 'min(90vh, 760px)' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#E2E6EA] dark:border-zinc-850 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
              <BookOpen className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 id="explainer-title" className="text-sm sm:text-base font-black text-[#111827] dark:text-white leading-tight">
                Button & Tool Directory
              </h2>
              <p className="text-[10px] text-zinc-500 dark:text-zinc-400 font-mono">
                Comprehensive Explainer of Every Interaction
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 transition-colors cursor-pointer"
            aria-label="Close directory"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Selectors */}
        <div className="flex gap-1.5 p-1 bg-slate-50 dark:bg-zinc-900/50 rounded-xl border border-slate-200/50 dark:border-zinc-800/80 mt-4 shrink-0">
          {[
            { id: 'home', label: 'Home Screen' },
            { id: 'actions', label: 'Action Buttons' },
            { id: 'tools', label: 'PDF Tools' }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => { setActiveTab(tab.id as any); setSearchQuery(''); }}
              className={`flex-1 py-2 text-center text-xs font-bold rounded-lg transition-all cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-white dark:bg-zinc-800 text-blue-600 dark:text-cyan-400 shadow-xs'
                  : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search filter input */}
        <div className="relative mt-3 shrink-0">
          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search explainers..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-4 py-2 rounded-lg bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-xs text-[#111827] dark:text-white placeholder-zinc-400 outline-none"
          />
        </div>

        {/* Explainer Scroll Area */}
        <div ref={scrollContainerRef} className="flex-1 overflow-y-auto mt-4 pr-1 space-y-4 max-h-[50vh] min-h-[220px] no-scrollbar">
          {currentItems.length > 0 ? (
            currentItems.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.buttonName}
                  className="p-4 rounded-2xl bg-slate-50/50 dark:bg-zinc-900/30 border border-slate-100 dark:border-zinc-800/60 space-y-2 hover:border-blue-500/20 transition-all duration-200"
                >
                  <div className="flex items-center gap-2">
                    <div className={`p-1.5 rounded-lg bg-white dark:bg-zinc-850 border border-slate-200/40 dark:border-zinc-800 ${item.color}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <h3 className="text-xs font-extrabold text-[#111827] dark:text-white">
                      {item.buttonName}
                    </h3>
                  </div>

                  <p className="text-[11px] text-zinc-600 dark:text-zinc-300 leading-relaxed">
                    {item.description}
                  </p>

                  <div className="p-2.5 rounded-xl bg-white dark:bg-zinc-900/60 border border-slate-200/30 dark:border-zinc-800/40 text-[10px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
                    <strong>How to trigger:</strong> {item.usage}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="text-center py-12 text-zinc-400 dark:text-zinc-500 text-xs font-mono">
              No matching explainers found.
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-[#E2E6EA] dark:border-zinc-850 shrink-0 text-center flex items-center justify-between text-[10px] text-zinc-400">
          <span className="flex items-center gap-1">
            <Lock className="w-3.5 h-3.5 text-emerald-500" />
            100% Secure Local Memory Sandbox
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-blue-600 text-white font-bold text-xs cursor-pointer active:scale-95"
          >
            Close Directory
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
