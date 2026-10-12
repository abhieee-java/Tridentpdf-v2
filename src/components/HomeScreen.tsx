import React, { useRef, useState, useMemo, useEffect } from 'react';
import {
  Upload,
  FileCheck,
  ShieldCheck,
  Zap,
  Sparkles,
  ArrowRight,
  Lock,
  Cpu,
  FolderOpen,
  CheckCircle2,
  FileText,
  Search,
  X,
  Star,
  RefreshCw,
  HelpCircle,
  Activity,
  Command,
  Trash2,
  LayoutGrid,
  FileSpreadsheet,
  Scissors,
  RotateCw,
  ArrowLeftRight,
  PenTool,
  ScanText,
  ChevronRight
} from 'lucide-react';
import { AppTool, DocumentInfo } from '../types';
import {
  TOOL_REGISTRY,
  ToolDefinition,
  TOOL_CATEGORIES,
  ToolCategory,
  searchTools,
  getCategoryMatchCounts
} from '../config/toolRegistry';
import { getPrimaryPathForTool } from '../config/seoRegistry';
import { PdfLoadingSkeleton } from './PdfLoadingSkeleton';
import { EmptySearchIllustration } from './EmptySearchIllustration';
import { useRafHover } from '../hooks/useRafHover';
import { formatFileSize, getPerformanceAssessment } from '../utils/byteHelper';
import { revealElement } from '../utils/scrollHelper';
import { createSamplePdf, isPdfFileOrBlob } from '../utils/pdfHelper';

/**
 * Highlights matching search query tokens safely without regex crashes
 */
function highlightMatch(text: string, query?: string): React.ReactNode {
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

interface SmoothToolCardProps {
  tool: ToolDefinition;
  isDirectTool: boolean;
  hasDocument: boolean;
  searchQuery?: string;
  onSelectTool: (tool: AppTool) => void;
  openUploaderWithTool: (toolId: AppTool) => void;
}

/**
 * Desktop Large Tool Card Component (3-column layout on laptop/desktop)
 */
const SmoothToolCard: React.FC<SmoothToolCardProps> = React.memo(({
  tool,
  isDirectTool,
  hasDocument,
  searchQuery,
  onSelectTool,
  openUploaderWithTool,
}) => {
  const { isHovered, handleMouseEnter, handleMouseLeave } = useRafHover(20);

  const ToolIcon = tool.icon;
  const isNewTool = tool.id === 'webpage-pdf' || tool.isNew || tool.featuredTag === 'New';
  const isAiPoweredTool = tool.id === 'ocr' || tool.featuredTag === 'AI-Powered' || (tool.isAiTool && !isNewTool);
  const targetPath = getPrimaryPathForTool(tool.id);

  const handleClick = (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
      return;
    }
    e.preventDefault();
    if (hasDocument || isDirectTool) {
      onSelectTool(tool.id);
    } else {
      openUploaderWithTool(tool.id);
    }
  };

  return (
    <a
      href={targetPath}
      onClick={handleClick}
      role="link"
      tabIndex={0}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          handleClick(e as any);
        }
      }}
      className={`group tool-card-interactive bg-white dark:bg-[#11111b] border no-underline text-inherit ${
        isAiPoweredTool
          ? 'border-purple-200/90 hover:border-purple-600 dark:border-purple-900/30 dark:hover:border-purple-500/80 hover:shadow-[0_12px_24px_rgba(125,42,232,0.06)]'
          : isNewTool
          ? 'border-cyan-200/90 hover:border-cyan-500 dark:border-cyan-900/30 dark:hover:border-cyan-500/80 hover:shadow-[0_12px_24px_rgba(6,182,212,0.06)]'
          : 'border-[#EBE7F7] hover:border-blue-600 dark:border-zinc-850 dark:hover:border-blue-500/80 hover:shadow-[0_12px_24px_rgba(37,99,235,0.06)]'
      } rounded-2xl p-5 cursor-pointer flex flex-col justify-between h-full relative overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 shadow-sm active:scale-[0.98] transition-all duration-200 ${
        isHovered ? '-translate-y-0.5 shadow-md' : ''
      }`}
    >
      {/* Dynamic top bar border line */}
      <div
        className={`absolute top-0 inset-x-0 h-1 transition-opacity duration-200 ${
          isHovered ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          backgroundImage: isAiPoweredTool
            ? 'linear-gradient(to right, #7D2AE8, #E056FD)'
            : isNewTool
            ? 'linear-gradient(to right, #06b6d4, #3b82f6)'
            : 'linear-gradient(to right, #2563eb, #3b82f6)'
        }}
      />

      <div className="space-y-4">
        {/* Row 1: Icon & Feature Flags */}
        <div className="flex items-start justify-between gap-3">
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center border shadow-2xs transition-all duration-200 shrink-0 ${
              isHovered ? 'scale-105 shadow-xs' : ''
            } ${tool.accentColor}`}
          >
            <ToolIcon className="w-5.5 h-5.5" />
          </div>

          <div className="shrink-0 flex items-center gap-1.5 pt-0.5 text-[10px] font-bold">
            {tool.badge && (
              <span
                className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold tracking-wide ${
                  isAiPoweredTool
                    ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200/80 dark:border-purple-800/60'
                    : isNewTool
                    ? 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border-cyan-200/80 dark:border-cyan-800/60'
                    : 'bg-blue-50/90 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border-blue-200/70 dark:border-blue-800/60'
                }`}
              >
                {tool.badge}
              </span>
            )}
          </div>
        </div>

        {/* Title & Description */}
        <div className="space-y-1.5">
          <h3
            className={`text-sm font-extrabold transition-colors leading-snug line-clamp-1 ${
              isHovered ? 'text-blue-600 dark:text-blue-400' : 'text-[#111827] dark:text-white'
            }`}
          >
            {highlightMatch(tool.name, searchQuery)}
          </h3>

          <p className="text-xs text-[#4B5563] dark:text-zinc-400 leading-relaxed line-clamp-2 min-h-[2.5rem]">
            {highlightMatch(tool.description, searchQuery)}
          </p>
        </div>
      </div>

      {/* Footer link line */}
      <div className="pt-3.5 mt-2.5 border-t border-[#F1F3F5] dark:border-zinc-800/50 flex items-center justify-between text-[11px] font-bold">
        <span
          className={`transition-colors ${
            isHovered ? 'text-blue-600 dark:text-blue-400' : 'text-zinc-700 dark:text-zinc-300'
          }`}
        >
          {hasDocument || isDirectTool ? 'Open Tool' : 'Select & Start'}
        </span>
        <ArrowRight
          className={`w-3.5 h-3.5 transition-all duration-200 ${
            isHovered ? 'text-blue-600 dark:text-blue-400 translate-x-1' : 'text-[#9CA3AF] dark:text-zinc-500'
          }`}
        />
      </div>
    </a>
  );
});

/**
 * Mobile Tool Card Component (Clean, perfectly aligned 2-column or 1-column layout)
 */
const MobileToolCard: React.FC<SmoothToolCardProps> = React.memo(({
  tool,
  isDirectTool,
  hasDocument,
  searchQuery,
  onSelectTool,
  openUploaderWithTool,
}) => {
  const ToolIcon = tool.icon;
  const isNewTool = tool.id === 'webpage-pdf' || tool.isNew || tool.featuredTag === 'New';
  const isAiPoweredTool = tool.id === 'ocr' || tool.featuredTag === 'AI-Powered' || (tool.isAiTool && !isNewTool);
  const targetPath = getPrimaryPathForTool(tool.id);

  const handleClick = (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
      return;
    }
    e.preventDefault();
    if (hasDocument || isDirectTool) {
      onSelectTool(tool.id);
    } else {
      openUploaderWithTool(tool.id);
    }
  };

  return (
    <a
      href={targetPath}
      onClick={handleClick}
      role="link"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          handleClick(e as any);
        }
      }}
      className="group w-full h-full text-left p-3 xs:p-3.5 bg-white dark:bg-[#11111b] border border-[#EBE7F7] dark:border-zinc-800/90 hover:border-blue-400 dark:hover:border-zinc-700 active:border-blue-500 rounded-2xl flex flex-col justify-between gap-2.5 shadow-2xs dark:shadow-none hover:shadow-xs active:scale-[0.98] transition-all duration-150 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 no-underline text-inherit"
    >
      <div className="space-y-2 xs:space-y-2.5 w-full">
        {/* Top Header: Icon and Badges */}
        <div className="flex items-center justify-between gap-1.5 w-full h-9">
          <div className={`w-8.5 h-8.5 xs:w-9 xs:h-9 rounded-xl flex items-center justify-center border shrink-0 transition-transform duration-150 group-hover:scale-105 ${tool.accentColor}`}>
            <ToolIcon className="w-4 h-4 xs:w-4.5 xs:h-4.5" />
          </div>
          <div className="flex items-center gap-1 shrink-0 flex-wrap justify-end">
            {isNewTool && (
              <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-400 border border-cyan-200/60 dark:border-cyan-800/60">
                New
              </span>
            )}
            {isAiPoweredTool && (
              <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-400 border border-purple-200/60 dark:border-purple-800/60 flex items-center gap-0.5">
                <Sparkles className="w-2.5 h-2.5" /> AI
              </span>
            )}
            {!isNewTool && !isAiPoweredTool && tool.badge && (
              <span className="text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-blue-50/80 dark:bg-zinc-800/80 text-blue-700 dark:text-zinc-300 border border-blue-100/80 dark:border-zinc-700/60">
                {tool.badge}
              </span>
            )}
          </div>
        </div>

        {/* Title & Description with guaranteed fixed heights for row alignment & zero CLS */}
        <div className="space-y-1 w-full min-w-0">
          <h2 className="text-xs font-bold text-[#111827] dark:text-white line-clamp-1 h-4 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
            {highlightMatch(tool.name, searchQuery)}
          </h2>
          <p className="text-xs text-[#4B5563] dark:text-zinc-400 line-clamp-2 leading-snug h-[2.35rem]">
            {highlightMatch(tool.description, searchQuery)}
          </p>
        </div>
      </div>

      {/* Compact Bottom Footer */}
      <div className="pt-2 border-t border-[#F1F3F5] dark:border-zinc-800/60 flex items-center justify-between text-xs font-semibold text-zinc-700 dark:text-zinc-300 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
        <span>Open</span>
        <ArrowRight className="w-3.5 h-3.5 text-[#9CA3AF] dark:text-zinc-500 transition-transform duration-150 group-hover:translate-x-0.5 group-active:translate-x-0.5" />
      </div>
    </a>
  );
});

const CategoryIcon = ({ id, className }: { id: string; className?: string }) => {
  switch (id) {
    case 'core':
      return <Scissors className={className} />;
    case 'organize':
      return <RotateCw className={className} />;
    case 'convert':
      return <ArrowLeftRight className={className} />;
    case 'sign_forms':
      return <PenTool className={className} />;
    case 'security':
      return <Lock className={className} />;
    case 'extract_ocr':
      return <ScanText className={className} />;
    case 'ai_smart':
      return <Sparkles className={className} />;
    default:
      return <LayoutGrid className={className} />;
  }
};

interface HomeScreenProps {
  onSelectTool: (tool: AppTool) => void;
  onLoadDocument: (info: DocumentInfo, arrayBuffer: ArrayBuffer) => Promise<void>;
  onOpenCommandPalette?: () => void;
  onOpenComplianceCenter?: (tab?: 'notice' | 'rights' | 'consent' | 'grievance' | 'nomination' | 'children') => void;
  isLoading?: boolean;
  documentInfo?: DocumentInfo | null;
  onReset?: () => void;
  onSwitchDocument?: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onSelectTool,
  onLoadDocument,
  onOpenCommandPalette,
  onOpenComplianceCenter,
  isLoading = false,
  documentInfo,
  onReset,
  onSwitchDocument,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement | null>(null);
  
  const [selectedToolForUpload, setSelectedToolForUpload] = useState<AppTool | null>(null);
  const [uploadingFileName, setUploadingFileName] = useState<string>('');
  const [uploadingFileSize, setUploadingFileSize] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<ToolCategory>('all');
  const [isDragging, setIsDragging] = useState<boolean>(false);

  // Set keyboard shortcuts '/' and 'Cmd+K' to focus search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isFocused =
        document.activeElement === searchInputRef.current ||
        document.activeElement === mobileSearchInputRef.current;
      const target = e.target as HTMLElement;
      const isEditingText =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if (isEditingText && !isFocused) return;

      if (e.key === '/' && !isFocused) {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        mobileSearchInputRef.current?.focus();
        mobileSearchInputRef.current?.select();
      } else if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const scrollToToolsSection = () => {
    revealElement('#studio-tools-section', { offset: 80, onlyIfNotVisible: false, focus: true });
  };

  const [loadingSample, setLoadingSample] = useState<boolean>(false);

  const handleGenericSelectPdf = () => {
    setSelectedToolForUpload(null);
    fileInputRef.current?.click();
  };

  const handleLoadSamplePdf = async () => {
    if (loadingSample) return;
    try {
      setLoadingSample(true);
      setUploadingFileName('TridentPDF-Interactive-Sample.pdf');
      setUploadingFileSize('18 KB');
      const sampleBytes = await createSamplePdf();
      await onLoadDocument(
        {
          name: 'TridentPDF-Interactive-Sample.pdf',
          type: 'pdf',
          fileSize: sampleBytes.byteLength,
          totalPages: 3,
          pdfBytes: sampleBytes,
        },
        sampleBytes.buffer.slice(0) as ArrayBuffer
      );
      scrollToToolsSection();
    } catch (err) {
      console.error('Failed to generate sample PDF:', err);
    } finally {
      setLoadingSample(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    await processSelectedFile(file);
  };

  const processSelectedFile = async (file: File) => {
    setUploadingFileName(file.name);
    setUploadingFileSize(
      file.size > 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.round(file.size / 1024)} KB`
    );

    const arrayBuffer = await file.arrayBuffer();

    await onLoadDocument(
      {
        name: file.name,
        type: 'pdf',
        fileSize: file.size,
        totalPages: 0,
      },
      arrayBuffer
    );

    if (selectedToolForUpload) {
      onSelectTool(selectedToolForUpload);
    } else {
      scrollToToolsSection();
    }
    
    // Clear input so same file can be chosen again
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const openUploaderWithTool = (tool: AppTool) => {
    setSelectedToolForUpload(tool);
    fileInputRef.current?.click();
  };

  // Drag over handlers for local dropzone visual feedback
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      const file = files[0];
      if (await isPdfFileOrBlob(file)) {
        await processSelectedFile(file);
      }
    }
  };

  // Dynamic filter query + selected category count
  const filteredTools = useMemo(() => {
    if (searchQuery.trim()) {
      return searchTools(searchQuery, 'all');
    }
    if (selectedCategory === 'all') {
      return TOOL_REGISTRY;
    }
    return TOOL_REGISTRY.filter((t) => t.category === selectedCategory);
  }, [searchQuery, selectedCategory]);

  // Dynamic search categories match count
  const categoryMatchCounts = useMemo(() => {
    return getCategoryMatchCounts(searchQuery);
  }, [searchQuery]);

  // Highlight frequently used / recommended tools
  const recommendedTools = useMemo(() => {
    return TOOL_REGISTRY.filter((t) => ['merge', 'compress', 'split', 'convert', 'edit', 'sign-fill'].includes(t.id));
  }, []);

  // Grouped sections for Desktop when "All Tools" is active and no search query is entered
  const desktopToolGroups = useMemo(() => {
    const groups: {
      id: string;
      title: string;
      subtitle: string;
      badge: string;
      toolIds: AppTool[];
    }[] = [
      {
        id: 'everyday-popular',
        title: '1. Most Used Everyday Tools',
        subtitle: 'Start here for the most common tasks: combine PDFs, reduce file size in KB, separate pages, or convert to Word/JPG.',
        badge: 'Start Here',
        toolIds: ['merge', 'compress', 'split', 'convert', 'compress-jpg'],
      },
      {
        id: 'edit-sign-pages',
        title: '2. Edit Text, Sign & Fix Pages',
        subtitle: 'Write text on your PDF, add your signature, fill out forms, rotate upside-down pages, or delete unwanted pages.',
        badge: 'Edit & Sign',
        toolIds: ['edit', 'sign-fill', 'organize', 'forms', 'sign', 'crop', 'compare'],
      },
      {
        id: 'scan-ocr-extract',
        title: '3. Camera Scan, Copy Text (OCR) & Save Pictures',
        subtitle: 'Scan paper documents with your camera, copy text from scanned pages, or save images and websites as PDF.',
        badge: 'Scan & Copy Text',
        toolIds: ['scanner', 'ocr', 'extract', 'webpage-pdf'],
      },
      {
        id: 'password-privacy',
        title: '4. Password Lock, Watermark & Privacy',
        subtitle: 'Add or remove PDF passwords, stamp your logo/watermark, or permanently black out private details.',
        badge: 'Password & Privacy',
        toolIds: ['security', 'watermark', 'redact', 'metadata'],
      },
      {
        id: 'ai-smart-helpers',
        title: '5. AI Smart Assistant Tools',
        subtitle: 'Summarize long PDFs into bullet points, ask questions to your PDF, translate languages, or extract bills to Excel.',
        badge: 'AI Helpers',
        toolIds: ['ai-summarize', 'ai-chat', 'ai-translate', 'ai-extract', 'ai-redact'],
      },
    ];

    return groups.map((g) => ({
      ...g,
      tools: g.toolIds
        .map((id) => TOOL_REGISTRY.find((t) => t.id === id))
        .filter((t): t is ToolDefinition => Boolean(t)),
    }));
  }, []);

  // Quick 1-click tasks for non-technical users on Desktop
  const quickStartTasks: { label: string; sub: string; toolId: AppTool; isDirect: boolean }[] = [
    { label: 'Combine 2+ PDFs', sub: 'Merge PDF', toolId: 'merge', isDirect: true },
    { label: 'Reduce Size (100KB)', sub: 'Compress PDF', toolId: 'compress', isDirect: false },
    { label: 'Separate Pages', sub: 'Split PDF', toolId: 'split', isDirect: false },
    { label: 'PDF to Word / JPG', sub: 'Convert PDF', toolId: 'convert', isDirect: false },
    { label: 'Write or Edit Text', sub: 'Edit PDF', toolId: 'edit', isDirect: false },
    { label: 'Add Signature', sub: 'Sign & Fill', toolId: 'sign-fill', isDirect: true },
    { label: 'Rotate / Delete Pages', sub: 'Fix Pages', toolId: 'organize', isDirect: false },
    { label: 'Shrink Photo KB', sub: 'Compress JPG', toolId: 'compress-jpg', isDirect: true },
  ];

  const performanceRating = useMemo(() => {
    if (!documentInfo) return null;
    return getPerformanceAssessment(documentInfo.fileSize, documentInfo.totalPages);
  }, [documentInfo]);

  if (isLoading) {
    return (
      <div className="py-6 sm:py-8 space-y-6 animate-fadeIn">
        <PdfLoadingSkeleton
          fileName={uploadingFileName || 'Processing PDF Document...'}
          fileSize={uploadingFileSize || undefined}
          stepMessage="Rasterizing high-definition page canvases & preparing tools..."
          pageCountEstimate={3}
        />
      </div>
    );
  }

  return (
    <div className="home-screen-container w-full pb-12 animate-in fade-in duration-300">
      <input
        id="home-pdf-file-input"
        name="homePdfFileInput"
        aria-label="Select PDF file"
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* ========================================================================= */}
      {/* 1. MOBILE-ONLY HOME SCREEN (Clean, perfectly aligned, thumb-friendly)     */}
      {/* ========================================================================= */}
      <div className="lg:hidden space-y-5 w-full max-w-full">
        
        {/* Mobile Header & Action */}
        {!documentInfo ? (
          <div className="text-center space-y-3 pt-1 px-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-semibold bg-blue-50/75 dark:bg-zinc-900/90 border-blue-200/60 dark:border-zinc-800 text-blue-700 dark:text-blue-300 shadow-2xs">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span>100% Private Client-Side PDF Tools</span>
            </div>

            <div className="space-y-2">
              <h1 className="text-2.5xl xs:text-3.5xl font-black tracking-tight text-[#111827] dark:text-white">
                <span className="bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 dark:from-blue-400 dark:via-cyan-400 dark:to-violet-400 bg-clip-text text-transparent">TridentPDF</span>
                <span className="block text-xs xs:text-sm font-bold text-[#4B5563] dark:text-zinc-300 mt-1">
                  Complete Private PDF Toolkit in Your Browser
                </span>
              </h1>
              <p className="text-xs sm:text-sm text-[#4B5563] dark:text-zinc-400 max-w-sm mx-auto leading-relaxed">
                Everything you need to work with PDFs directly in your browser. Split, merge, compress, convert, sign, and edit documents with 100% private, client-side WebAssembly processing. Zero server uploads.
              </p>
            </div>

            <div className="pt-1 flex justify-center">
              <button
                type="button"
                onClick={handleGenericSelectPdf}
                className="w-full xs:w-auto px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-[0.98] text-white font-semibold text-xs shadow-sm hover:shadow transition-all cursor-pointer inline-flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <FolderOpen className="w-4 h-4" />
                <span>Select PDF File</span>
              </button>
            </div>
          </div>
        ) : (
          /* Mobile Active Document Card with gorgeous high-contrast backdrop and vibrant typography */
          <div className="p-4 rounded-2xl bg-[#f4f1ff] dark:bg-[#10101c] border-2 border-blue-600/70 dark:border-cyan-400/70 text-[#1F1F24] dark:text-white shadow-md space-y-3 w-full animate-in fade-in duration-200">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-600/10 dark:bg-cyan-500/10 border border-blue-600/20 dark:border-cyan-400/20 flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5 text-blue-700 dark:text-cyan-400" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300 flex items-center gap-1 drop-shadow-2xs" style={{ background: 'transparent', backgroundColor: 'transparent', boxShadow: 'none', border: 'none', textShadow: 'none' }}>
                  <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> Active PDF Loaded
                </span>
                <p className="text-xs font-black truncate text-blue-950 dark:text-white leading-normal mt-0.5 drop-shadow-2xs" style={{ background: 'transparent', backgroundColor: 'transparent', boxShadow: 'none', border: 'none', textShadow: 'none' }}>
                  {documentInfo.name}
                </p>
                <p className="text-[10px] text-blue-800 dark:text-cyan-300 font-extrabold font-mono mt-0.5" style={{ background: 'transparent', backgroundColor: 'transparent', boxShadow: 'none', border: 'none', textShadow: 'none' }}>
                  {formatFileSize(documentInfo.fileSize)} · {documentInfo.totalPages > 0 ? `${documentInfo.totalPages} pages` : 'Scanning...'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2.5 border-t border-blue-200/60 dark:border-zinc-800/80">
              {onSwitchDocument && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex-1 py-2 text-center text-xs font-black bg-blue-600 hover:bg-blue-700 dark:bg-cyan-500 dark:hover:bg-cyan-600 text-white dark:text-zinc-950 rounded-xl active:scale-95 transition-all cursor-pointer"
                >
                  Switch File
                </button>
              )}
              {onReset && (
                <button
                  type="button"
                  onClick={onReset}
                  className="px-3.5 py-2 text-center text-xs font-black bg-rose-600 hover:bg-rose-700 text-white rounded-xl active:scale-95 transition-all cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        )}

        {/* Mobile Search Input */}
        <div className="relative w-full group/mobsearch">
          <Search className="w-4 h-4 text-blue-600 dark:text-cyan-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition-transform duration-200 group-focus-within/mobsearch:scale-110" />
          <input
            id="mobile-tool-search-input"
            name="mobileToolSearch"
            aria-label="Search PDF tools"
            ref={mobileSearchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tools (split, sign, ocr, edit...)"
            className="w-full pl-9 pr-9 py-2.5 rounded-xl bg-white/90 dark:bg-[#11111b] border border-[#EBE7F7] dark:border-zinc-800 text-xs text-[#111827] dark:text-white placeholder-[#9CA3AF] dark:placeholder-zinc-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 shadow-2xs font-medium transition-all duration-200"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:scale-110 active:scale-95 transition-all duration-150 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Mobile Category Chips */}
        {!searchQuery && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1.5 pt-0.5 no-scrollbar w-full">
            {TOOL_CATEGORIES.map((cat) => {
              const isActive = selectedCategory === cat.id;
              return (
                <button
                  key={`mob-cat-${cat.id}`}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all shrink-0 cursor-pointer border ${
                    isActive
                      ? 'bg-blue-700 dark:bg-blue-600 text-white border-blue-700 dark:border-blue-600 shadow-xs'
                      : 'bg-white dark:bg-[#11111b] hover:bg-slate-50 dark:hover:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-[#EBE7F7] dark:border-zinc-800 shadow-2xs'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Mobile Search Match Counter Helper */}
        {searchQuery && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar text-[11px] text-zinc-500 font-semibold">
            <span>Found {filteredTools.length} {filteredTools.length === 1 ? 'tool' : 'tools'}</span>
          </div>
        )}

        {/* Mobile 2-Column / 1-Column Tool Grid */}
        {filteredTools.length === 0 ? (
          <div className="bg-white dark:bg-[#11111b] border border-[#EBE7F7] dark:border-zinc-800/90 rounded-2xl p-6 text-center shadow-2xs">
            <EmptySearchIllustration
              query={searchQuery}
              title="No Matching PDF Tools"
              description={`No tools found for "${searchQuery}". Try searching for split, compress, sign, or ocr.`}
              onSelectSuggestion={(sug) => setSearchQuery(sug)}
              onClear={() => setSearchQuery('')}
            />
          </div>
        ) : (
          <div key={`mob-grid-${selectedCategory}-${Boolean(searchQuery)}`} className="grid grid-cols-1 xs:grid-cols-2 gap-2.5 sm:gap-3 w-full animate-tool-grid">
            {filteredTools.map((tool) => {
              const isDirectTool = ['merge', 'scanner', 'webpage-pdf', 'sign-fill', 'compress-jpg', 'image-to-pdf', 'pdf-compare'].includes(tool.id);
              return (
                <MobileToolCard
                  key={`mob-tool-${tool.id}`}
                  tool={tool}
                  isDirectTool={isDirectTool}
                  hasDocument={tool.id === 'compress-jpg' || tool.id === 'merge' ? false : Boolean(documentInfo)}
                  searchQuery={searchQuery}
                  onSelectTool={onSelectTool}
                  openUploaderWithTool={openUploaderWithTool}
                />
              );
            })}
          </div>
        )}

        {/* Mobile Compliance Footer Link */}
        <div className="pt-3 pb-1 text-center flex justify-center">
          <button
            type="button"
            onClick={() => onOpenComplianceCenter?.('notice')}
            className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400 hover:text-blue-600 dark:hover:text-blue-400 inline-flex items-center gap-1 cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            <span>DPDP Act 2023 Compliant & Verified</span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. DESKTOP / LAPTOP HOME SCREEN (Spacious, rich, drag & drop, HUD cards)  */}
      {/* ========================================================================= */}
      <div className="hidden lg:block space-y-10 w-full">
        
        {/* Desktop Hero Banner with Drag-and-Drop Dropzone UI */}
        {!documentInfo && (
          <div
            className="home-screen-hero-banner relative rounded-3xl bg-white dark:bg-[#08090E] p-8 lg:p-10 overflow-hidden border border-[#E2E8F0] dark:border-zinc-800 shadow-xl dark:shadow-2xl"
          >
            {/* Ambient Glows */}
            <div className="absolute -top-32 right-1/4 w-72 h-72 bg-blue-600/5 dark:bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-24 left-10 w-64 h-64 bg-cyan-600/5 dark:bg-cyan-600/10 rounded-full blur-3xl pointer-events-none" />

            <div className="relative z-10 grid grid-cols-12 gap-8 lg:gap-12 items-center w-full">
              
              {/* Hero Left: Product Copy & Trust Flags */}
              <div className="col-span-12 xl:col-span-7 2xl:col-span-8 space-y-5 text-left">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-bold shadow-2xs bg-blue-50/80 dark:bg-zinc-900/90 border-blue-100 dark:border-zinc-800 text-blue-900 dark:text-zinc-300">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>100% Free &amp; Private</span>
                  <span className="w-1 h-1 rounded-full bg-zinc-400" />
                  <span className="flex items-center gap-0.5 text-zinc-700 dark:text-zinc-300">
                    <Zap className="w-3 h-3 text-amber-500 fill-amber-500" /> Files Stay on Your Computer
                  </span>
                </div>

                <div className="space-y-2.5">
                  <h1 className="text-3xl lg:text-4xl xl:text-5xl font-extrabold tracking-tight leading-tight text-[#111827] dark:text-white">
                    Simple, Private PDF Tools for Everyone
                  </h1>
                  <p className="text-sm lg:text-base xl:text-lg font-medium leading-relaxed max-w-3xl text-[#4B5563] dark:text-zinc-300">
                    Combine PDFs, reduce file size (to 100KB or 200KB), convert to Word or JPG, edit text, or sign documents in seconds — with zero sign-up and zero server uploads.
                  </p>
                </div>

                {/* Step Highlights */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1 text-xs">
                  <div className="p-3 rounded-xl bg-slate-50/90 dark:bg-zinc-900/60 border border-slate-200/70 dark:border-zinc-800/80 space-y-1">
                    <div className="font-extrabold text-blue-600 dark:text-blue-400">Step 1: Pick a Tool or File</div>
                    <div className="text-zinc-600 dark:text-zinc-400 leading-normal">Click any tool below or drop your PDF on the right.</div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50/90 dark:bg-zinc-900/60 border border-slate-200/70 dark:border-zinc-800/80 space-y-1">
                    <div className="font-extrabold text-blue-600 dark:text-blue-400">Step 2: Make Changes</div>
                    <div className="text-zinc-600 dark:text-zinc-400 leading-normal">Combine, shrink size, edit text, sign, or convert easily.</div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50/90 dark:bg-zinc-900/60 border border-slate-200/70 dark:border-zinc-800/80 space-y-1">
                    <div className="font-extrabold text-blue-600 dark:text-blue-400">Step 3: Download Ready File</div>
                    <div className="text-zinc-600 dark:text-zinc-400 leading-normal">Save your finished file immediately — ready for any portal.</div>
                  </div>
                </div>

                {/* Hero Action Buttons */}
                <div className="pt-1 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleGenericSelectPdf}
                    className="px-6 py-3 rounded-full bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs sm:text-sm shadow-lg shadow-blue-600/30 transition-all active:scale-95 cursor-pointer flex items-center gap-2"
                  >
                    <FolderOpen className="w-4 h-4" />
                    <span>Choose PDF File</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleLoadSamplePdf}
                    disabled={loadingSample}
                    className="px-5 py-3 rounded-full bg-emerald-50 dark:bg-[#0E1A17] hover:bg-emerald-100 dark:hover:bg-[#132621] border border-emerald-300 dark:border-emerald-800/80 text-emerald-700 dark:text-emerald-400 font-bold text-xs sm:text-sm transition-all active:scale-95 cursor-pointer flex items-center gap-2 disabled:opacity-60"
                  >
                    {loadingSample ? (
                      <RefreshCw className="w-4 h-4 animate-spin text-emerald-400" />
                    ) : (
                      <Sparkles className="w-4 h-4 text-emerald-400" />
                    )}
                    <span>{loadingSample ? 'Loading Sample...' : 'Try With a Sample PDF'}</span>
                  </button>
                </div>
              </div>

              {/* Hero Right: Modern Drag & Drop Zone Container */}
              <div className="col-span-12 xl:col-span-5 2xl:col-span-4 w-full">
                <div
                  id="hero-drag-drop-zone"
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onClick={handleGenericSelectPdf}
                  className={`relative group/zone border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all duration-200 flex flex-col items-center justify-center min-h-[220px] ${
                    isDragging
                      ? 'border-blue-500 bg-blue-500/10 scale-[1.01] shadow-xl'
                      : 'border-blue-300 dark:border-zinc-700 hover:border-blue-500 dark:hover:border-blue-400 bg-blue-50/30 dark:bg-[#0E0F17]/95 hover:bg-blue-50/60 dark:hover:bg-[#131522]'
                  }`}
                >
                  <div className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-4 transition-transform duration-200 ${
                    isDragging ? 'scale-110 bg-blue-500/10 text-blue-500' : 'bg-blue-100/80 dark:bg-zinc-800/80 text-blue-600 dark:text-blue-400 group-hover/zone:scale-105'
                  }`}>
                    <Upload className="w-6 h-6" />
                  </div>

                  <p className="text-base font-extrabold text-[#111827] dark:text-white">
                    {isDragging ? 'Drop your PDF file here!' : 'Drop your PDF here, or click to browse'}
                  </p>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1.5 leading-relaxed max-w-xs mx-auto">
                    Your file stays 100% on your computer — never uploaded to any server.
                  </p>

                  <div className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-400 font-bold">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Safe for IDs, Bank Statements &amp; Official Forms</span>
                  </div>
                </div>
              </div>

            </div>
          </div>
        )}

        {/* Desktop Active Document Workspace Hub */}
        {documentInfo && (
          <div className="active-document-hub bg-gradient-to-r from-blue-600 to-indigo-700 rounded-3xl p-6 text-white shadow-xl flex items-center justify-between gap-6 animate-in fade-in duration-300">
            <div className="flex items-center gap-4 min-w-0 flex-1">
              <div className="w-14 h-14 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center shrink-0 border border-white/20">
                <FileText className="w-7 h-7 text-white" />
              </div>
              
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-400/20 text-emerald-200 border border-emerald-400/30 font-extrabold text-[10px] uppercase tracking-wider flex items-center gap-1 shadow-inner">
                    <CheckCircle2 className="w-3 h-3 text-emerald-400" /> PDF Ready — Click Any Tool Below
                  </span>
                  
                  {performanceRating && (
                    <span 
                      className={`px-2.5 py-0.5 rounded-full border font-extrabold text-[10px] uppercase tracking-wider shadow-inner ${performanceRating.colorClass}`}
                    >
                      {performanceRating.label}
                    </span>
                  )}
                </div>

                <h2 
                  className="text-xl font-extrabold truncate w-full text-white" 
                  title={documentInfo.name}
                >
                  {documentInfo.name}
                </h2>

                <p 
                  className="text-xs text-blue-100 font-semibold flex items-center gap-1 text-white"
                >
                  <span className="font-mono tabular-nums">{formatFileSize(documentInfo.fileSize)}</span>
                  <span>·</span>
                  <span className="font-mono">{documentInfo.totalPages > 0 ? `${documentInfo.totalPages} pages` : 'Reading pages...'}</span>
                </p>
              </div>
            </div>

            {/* Quick interactive workspace utilities */}
            <div className="flex items-center gap-2 shrink-0">
              {onSwitchDocument && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2 text-xs font-bold bg-white/10 hover:bg-white/20 border border-white/15 rounded-xl transition-all active:scale-95 cursor-pointer flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Choose Another PDF</span>
                </button>
              )}

              {onReset && (
                <button
                  type="button"
                  onClick={onReset}
                  className="px-4 py-2 text-xs font-bold bg-rose-600/30 hover:bg-rose-600/50 border border-rose-500/20 text-rose-100 rounded-xl transition-all active:scale-95 cursor-pointer flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-300" />
                  <span>Close PDF</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Recommended Actions Section (If document is loaded) */}
        {documentInfo && (
          <div className="space-y-4 animate-in fade-in duration-300">
            <h3 className="text-xs font-black uppercase tracking-wider text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
              <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
              What would you like to do with this PDF?
            </h3>
            <div className="grid grid-cols-3 gap-4">
              {recommendedTools.map((tool) => {
                const targetPath = getPrimaryPathForTool(tool.id);
                return (
                  <a
                    key={`rec-${tool.id}`}
                    href={targetPath}
                    onClick={(e) => {
                      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                      e.preventDefault();
                      onSelectTool(tool.id);
                    }}
                    className="p-4 bg-white dark:bg-[#11111b] border border-[#EBE7F7] dark:border-zinc-850 hover:border-blue-500 dark:hover:border-blue-400/80 rounded-xl cursor-pointer transition-all hover:shadow-xs active:scale-98 flex items-center justify-between group no-underline text-inherit"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-9 h-9 rounded-lg flex items-center justify-center border shrink-0 ${tool.accentColor}`}>
                        {React.createElement(tool.icon, { className: 'w-4.5 h-4.5' })}
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-xs font-extrabold text-[#111827] dark:text-white truncate group-hover:text-blue-500 dark:group-hover:text-blue-400 transition-colors">
                          {tool.name}
                        </h4>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                          {tool.description}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-zinc-400 group-hover:text-blue-500 dark:group-hover:text-blue-400 group-hover:translate-x-0.5 transition-all shrink-0 ml-2" />
                  </a>
                );
              })}
            </div>
          </div>
        )}

        {/* Quick Start Task Bar for Non-Technical Users */}
        {!documentInfo && !searchQuery && (
          <div className="bg-white dark:bg-[#11111b] border border-[#E2E8F0] dark:border-zinc-800/90 rounded-2xl p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 text-[11px] font-extrabold">
                  Quick Start
                </span>
                <h2 className="text-sm font-extrabold text-[#111827] dark:text-white">
                  What do you want to do today? (Click any task to start immediately)
                </h2>
              </div>
              <span className="text-xs text-zinc-500 dark:text-zinc-400 font-medium">
                No technical skills needed
              </span>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {quickStartTasks.map((task) => {
                const toolObj = TOOL_REGISTRY.find((t) => t.id === task.toolId);
                if (!toolObj) return null;
                const TaskIcon = toolObj.icon;
                return (
                  <button
                    key={`quick-${task.toolId}`}
                    type="button"
                    onClick={() => {
                      if (task.isDirect || documentInfo) {
                        onSelectTool(task.toolId);
                      } else {
                        openUploaderWithTool(task.toolId);
                      }
                    }}
                    className="group flex items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50/80 dark:bg-zinc-900/70 hover:bg-blue-50/90 dark:hover:bg-blue-950/40 border border-slate-200/80 dark:border-zinc-800 hover:border-blue-400 dark:hover:border-blue-500/70 transition-all text-left cursor-pointer active:scale-98"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center border shrink-0 ${toolObj.accentColor}`}>
                        <TaskIcon className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-[#111827] dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                          {task.label}
                        </div>
                        <div className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 mt-0.5">
                          {task.sub}
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-zinc-400 group-hover:text-blue-500 group-hover:translate-x-0.5 transition-all shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Desktop Studio Tools Directory */}
        <div id="studio-tools-section" tabIndex={-1} className="space-y-6 focus:outline-none scroll-mt-20">
          
          {/* Dynamic Navigation Toolbar & Search HUD */}
          <div className="flex items-center justify-between gap-4 border-b border-[#F1F3F5] dark:border-zinc-800/80 pb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-extrabold text-[#111827] dark:text-white tracking-tight">
                  {documentInfo ? 'Choose a Tool for Your Loaded PDF' : 'All PDF Tools (Organized by Simple Tasks)'}
                </h2>
                <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700/60 tabular-nums">
                  {filteredTools.length} {filteredTools.length === 1 ? 'Tool' : 'Tools'}
                </span>
              </div>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                {documentInfo
                  ? 'Click any tool below — your loaded PDF will open inside it automatically.'
                  : 'Grouped clearly into 5 simple sections so you can find the exact tool you need in seconds.'}
              </p>
            </div>

            {/* Desktop Search HUD */}
            <div className="relative w-80 lg:w-96 xl:w-[440px] group/search">
              <Search className="w-4 h-4 text-blue-600 dark:text-cyan-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none transition-transform duration-200 group-focus-within/search:scale-110" />
              <input
                id="desktop-tool-search-input"
                name="desktopToolSearch"
                aria-label="Search PDF tools"
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setSearchQuery('');
                  }
                }}
                placeholder="Type what you want to do (e.g. combine, 100kb, word, sign, password)..."
                className="w-full pl-9 pr-14 py-2.5 rounded-xl bg-white dark:bg-[#11111b] border border-[#E2E6EA] dark:border-zinc-800 text-xs text-[#111827] dark:text-white placeholder-[#9CA3AF] dark:placeholder-zinc-500 focus:outline-none focus:border-blue-500 dark:focus:border-blue-400 focus:ring-2 focus:ring-blue-500/15 shadow-3xs font-semibold transition-all duration-200"
              />
              <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="p-1 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:scale-110 active:scale-95 cursor-pointer transition-all duration-150"
                    title="Clear search (ESC)"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <kbd className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-mono font-bold text-zinc-400 bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-750 rounded">
                    <Command className="w-2.5 h-2.5" />
                    <span>/</span>
                  </kbd>
                )}
              </div>
            </div>
          </div>

          {/* Desktop Categories Tab Selector */}
          {!searchQuery && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-2 no-scrollbar border-b border-[#F1F3F5] dark:border-zinc-800/40">
              {TOOL_CATEGORIES.map((cat) => {
                const isActive = selectedCategory === cat.id;
                return (
                  <button
                    key={`desk-cat-${cat.id}`}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer border ${
                      isActive
                        ? 'bg-blue-600 text-white border-blue-500 shadow-sm'
                        : 'bg-white dark:bg-[#11111b] hover:bg-slate-50 dark:hover:bg-zinc-850 text-[#4B5563] dark:text-zinc-400 border-[#E2E6EA] dark:border-zinc-850 hover:border-zinc-300'
                    }`}
                  >
                    <CategoryIcon id={cat.id} className="w-3.5 h-3.5 shrink-0" />
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Desktop Search Helper Filter HUD */}
          {searchQuery && (
            <div className="flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar">
              <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400">Match counts:</span>
              {TOOL_CATEGORIES.map((cat) => {
                const count = categoryMatchCounts[cat.id];
                if (count === 0) return null;
                return (
                  <div
                    key={`match-${cat.id}`}
                    className="flex items-center gap-1.5 px-2.5 py-1 bg-blue-500/10 dark:bg-blue-400/10 text-blue-700 dark:text-blue-300 rounded-lg text-[11px] font-bold border border-blue-500/15"
                  >
                    <CategoryIcon id={cat.id} className="w-3 h-3" />
                    <span>{cat.label}</span>
                    <span className="px-1 py-0.2 bg-blue-600/10 dark:bg-blue-400/20 rounded-md font-mono text-[10px]">{count}</span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Dynamic Grid of Responsive Columns: Grouped Sections when viewing All Tools, or Filtered Grid */}
          {filteredTools.length === 0 ? (
            <div className="bg-white dark:bg-[#11111b] border border-[#EBE7F7] dark:border-zinc-850 rounded-3xl p-12 text-center shadow-xs animate-fadeIn">
              <EmptySearchIllustration
                query={searchQuery}
                title="No Matching PDF Tools Found"
                description={`We couldn't find any tools matching "${searchQuery}". Try typing simple words like "combine", "100kb", "sign", "word", or "password".`}
                onSelectSuggestion={(sug) => setSearchQuery(sug)}
                onClear={() => setSearchQuery('')}
              />
            </div>
          ) : selectedCategory === 'all' && !searchQuery ? (
            <div className="space-y-8 w-full">
              {desktopToolGroups.map((group) => (
                <div
                  key={group.id}
                  className="space-y-4 p-6 rounded-3xl bg-white/80 dark:bg-[#0c0d14] border border-[#E2E8F0] dark:border-zinc-800/80 shadow-xs"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/70 dark:border-zinc-800/70 pb-3.5">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2.5">
                        <h3 className="text-base lg:text-lg font-extrabold text-[#111827] dark:text-white">
                          {group.title}
                        </h3>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800/60">
                          {group.badge}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-600 dark:text-zinc-400">
                        {group.subtitle}
                      </p>
                    </div>
                    <span className="text-xs font-bold text-zinc-500 dark:text-zinc-400 shrink-0">
                      {group.tools.length} {group.tools.length === 1 ? 'Tool' : 'Tools'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-5 w-full">
                    {group.tools.map((tool) => {
                      const isDirectTool = ['merge', 'scanner', 'webpage-pdf', 'sign-fill', 'compress-jpg', 'image-to-pdf', 'pdf-compare'].includes(tool.id);
                      return (
                        <SmoothToolCard
                          key={tool.id}
                          tool={tool}
                          isDirectTool={isDirectTool}
                          hasDocument={tool.id === 'compress-jpg' || tool.id === 'merge' ? false : Boolean(documentInfo)}
                          searchQuery={searchQuery}
                          onSelectTool={onSelectTool}
                          openUploaderWithTool={openUploaderWithTool}
                        />
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div key={`desk-grid-${selectedCategory}-${Boolean(searchQuery)}`} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-5 sm:gap-6 animate-tool-grid w-full">
              {filteredTools.map((tool) => {
                const isDirectTool = ['merge', 'scanner', 'webpage-pdf', 'sign-fill', 'compress-jpg', 'image-to-pdf', 'pdf-compare'].includes(tool.id);
                return (
                  <SmoothToolCard
                    key={tool.id}
                    tool={tool}
                    isDirectTool={isDirectTool}
                    hasDocument={tool.id === 'compress-jpg' || tool.id === 'merge' ? false : Boolean(documentInfo)}
                    searchQuery={searchQuery}
                    onSelectTool={onSelectTool}
                    openUploaderWithTool={openUploaderWithTool}
                  />
                );
              })}
            </div>
          )}

        </div>

        {/* Desktop Privacy, Architecture & Stepper Educational Cards */}
        <div className="grid grid-cols-3 gap-6 pt-4">
          
          {/* Visual Stepper Card */}
          <div className="col-span-2 p-6 rounded-2xl bg-white dark:bg-[#11111b] border border-[#EBE7F7] dark:border-zinc-850 shadow-xs flex flex-col justify-between">
            <div>
              <h4 className="text-sm font-extrabold text-[#111827] dark:text-white mb-2 flex items-center gap-1.5">
                <Activity className="w-4.5 h-4.5 text-blue-600 dark:text-cyan-400" />
                <span>Why TridentPDF is 100% Safe for Private Documents</span>
              </h4>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed mb-6">
                Unlike other PDF websites that upload your personal files to their cloud servers, TridentPDF does all the work right inside your own web browser:
              </p>

              <div className="grid grid-cols-3 gap-4 text-xs">
                <div className="p-3 bg-[#F8FAFC] dark:bg-zinc-900/60 rounded-xl space-y-1.5 border border-[#EBE7F7] dark:border-zinc-800">
                  <div className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">1</div>
                  <h5 className="font-bold text-[#111827] dark:text-white">Opens on Your Device</h5>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-normal">Your PDF stays inside your own computer or phone browser.</p>
                </div>

                <div className="p-3 bg-[#F8FAFC] dark:bg-zinc-900/60 rounded-xl space-y-1.5 border border-[#EBE7F7] dark:border-zinc-800">
                  <div className="w-6 h-6 rounded-full bg-cyan-100 dark:bg-cyan-900/40 text-cyan-600 dark:text-cyan-400 flex items-center justify-center font-bold">2</div>
                  <h5 className="font-bold text-[#111827] dark:text-white">Instant Editing</h5>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-normal">No waiting in queues or slow uploads — tools work right away.</p>
                </div>

                <div className="p-3 bg-[#F8FAFC] dark:bg-zinc-900/60 rounded-xl space-y-1.5 border border-[#EBE7F7] dark:border-zinc-800">
                  <div className="w-6 h-6 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">3</div>
                  <h5 className="font-bold text-[#111827] dark:text-white">Save Directly</h5>
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-300 leading-normal">Download your finished file with zero copies stored anywhere online.</p>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-[#F1F3F5] dark:border-zinc-800/40 flex items-center justify-between text-[11px] text-zinc-700 dark:text-zinc-300">
              <span className="flex items-center gap-1">
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                Complies with India's DPDP Act 2023 privacy rules
              </span>
              <button
                type="button"
                onClick={() => onOpenComplianceCenter?.('notice')}
                className="font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                Privacy &amp; Data Protection Details
              </button>
            </div>
          </div>

          {/* Tips & Keyboard Shortcuts HUD */}
          <div className="p-6 rounded-2xl bg-white dark:bg-[#11111b] border border-[#EBE7F7] dark:border-zinc-850 shadow-xs flex flex-col justify-between">
            <div>
              <h4 className="text-sm font-extrabold text-[#111827] dark:text-white mb-2 flex items-center gap-1.5">
                <Command className="w-4.5 h-4.5 text-blue-600 dark:text-cyan-400" />
                <span>Keyboard Shortcuts & Tips</span>
              </h4>
              <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed mb-4">
                Designed for speed. Use these shortcuts to pilot TridentPDF instantly:
              </p>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between p-2 hover:bg-slate-50 dark:hover:bg-zinc-900 rounded-lg transition-colors">
                  <span className="text-zinc-700 dark:text-zinc-300 font-medium">Focus Search Bar</span>
                  <kbd className="px-1.5 py-0.5 font-mono text-[10px] text-zinc-700 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 rounded font-bold">/</kbd>
                </div>
                <div className="flex items-center justify-between p-2 hover:bg-slate-50 dark:hover:bg-zinc-900 rounded-lg transition-colors">
                  <span className="text-zinc-700 dark:text-zinc-300 font-medium">Search Palette Modal</span>
                  <kbd className="px-1.5 py-0.5 font-mono text-[10px] text-zinc-700 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 rounded font-bold">Ctrl/Cmd + K</kbd>
                </div>
                <div className="flex items-center justify-between p-2 hover:bg-slate-50 dark:hover:bg-zinc-900 rounded-lg transition-colors">
                  <span className="text-zinc-700 dark:text-zinc-300 font-medium">Clear Search Input</span>
                  <kbd className="px-1.5 py-0.5 font-mono text-[10px] text-zinc-700 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 rounded font-bold">Esc</kbd>
                </div>
                <div className="flex items-center justify-between p-2 hover:bg-slate-50 dark:hover:bg-zinc-900 rounded-lg transition-colors">
                  <span className="text-zinc-700 dark:text-zinc-300 font-medium">Drag File Import</span>
                  <span className="text-[10px] text-zinc-700 dark:text-zinc-300 font-bold uppercase tracking-wider">Drag Anywhere</span>
                </div>
              </div>
            </div>

            <div className="text-[10px] text-zinc-700 dark:text-zinc-300 font-bold uppercase tracking-wider pt-3 border-t border-[#F1F3F5] dark:border-zinc-800/40 text-center">
              Zero latency volatile RAM memory
            </div>
          </div>

        </div>

        {/* Bottom Trust Grid */}
        <div className="grid grid-cols-4 gap-4 pt-2">
          <div
            onClick={() => onOpenComplianceCenter?.('notice')}
            role="button"
            tabIndex={0}
            className="home-screen-trust-card p-4 rounded-2xl bg-white dark:bg-[#11111b] border border-[#EBE7F7] dark:border-zinc-850 hover:border-emerald-500 dark:hover:border-emerald-600 flex items-start gap-3 transition-all cursor-pointer group shadow-2xs hover:shadow-xs"
          >
            <div className="w-8.5 h-8.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/40 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-[#111827] dark:text-white mb-0.5 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors flex items-center gap-1">
                <span>DPDP Act 2023</span>
                <ChevronRight className="w-3 h-3 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all text-emerald-600 dark:text-emerald-400" />
              </h4>
              <p className="text-[11px] text-[#4B5563] dark:text-zinc-400 leading-snug">
                Compliant with Section 5 Notice, Section 6 Consent & Section 12 Erasure.
              </p>
            </div>
          </div>

          <div className="home-screen-trust-card p-4 rounded-2xl bg-white dark:bg-[#11111b] border border-[#EBE7F7] dark:border-zinc-850 flex items-start gap-3 shadow-2xs">
            <div className="w-8.5 h-8.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/40 flex items-center justify-center shrink-0">
              <Cpu className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-[#111827] dark:text-white mb-0.5">
                100% Client-Side
              </h4>
              <p className="text-[11px] text-[#4B5563] dark:text-zinc-400 leading-snug">
                Executes locally in browser RAM memory via WebAssembly and HTML5 Canvas.
              </p>
            </div>
          </div>

          <div className="home-screen-trust-card p-4 rounded-2xl bg-white dark:bg-[#11111b] border border-[#EBE7F7] dark:border-zinc-850 flex items-start gap-3 shadow-2xs">
            <div className="w-8.5 h-8.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border border-amber-100 dark:border-amber-900/40 flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-[#111827] dark:text-white mb-0.5">
                Zero Server Storage
              </h4>
              <p className="text-[11px] text-[#4B5563] dark:text-zinc-400 leading-snug">
                Your private files and passwords are never uploaded or stored remotely.
              </p>
            </div>
          </div>

          <div className="home-screen-trust-card p-4 rounded-2xl bg-white dark:bg-[#11111b] border border-[#EBE7F7] dark:border-zinc-850 flex items-start gap-3 shadow-2xs">
            <div className="w-8.5 h-8.5 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 border border-purple-100 dark:border-purple-900/40 flex items-center justify-center shrink-0">
              <Zap className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-[#111827] dark:text-white mb-0.5">
                Instant Processing
              </h4>
              <p className="text-[11px] text-[#4B5563] dark:text-zinc-400 leading-snug">
                Ultra-low latency operations without network bottlenecks.
              </p>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
