import { GlassButton } from '@/components/liquid-glass';
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogFooter,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog';
import { GlassSelect } from '@/components/liquid-glass/glass-select';
import React, { useState, useRef } from 'react';
import {
  Home,
  LayoutGrid,
  Upload,
  Download,
  RotateCcw,
  FileText,
  ChevronDown,
  Sparkles,
  Zap,
  Search,
  Command,
  ShieldCheck,
  ArrowLeft,
  X,
  Trash2,
  HelpCircle,
  MessageSquare,
  Keyboard,
  CheckCircle2,
  User,
  LogIn,
  LogOut,
  LockKeyhole,
  BookOpen,
} from 'lucide-react';
import { AppTool, DocumentInfo } from '../types';
import { ThemeToggle } from './ThemeToggle';
import { StudioLogo } from './StudioLogo';
import { TOOL_REGISTRY, TOOL_CATEGORIES } from '../config/toolRegistry';
import { useAuth } from '../context/AuthContext';
import { AuthModal } from './AuthModal';

interface NavbarProps {
  currentTool: AppTool;
  documentInfo: DocumentInfo | null;
  stampedCount: number;
  totalPages: number;
  onSelectTool: (tool: AppTool) => void;
  onOpenExport: () => void;
  onReset: () => void;
  onOpenUploader?: () => void;
  onOpenCommandPalette: () => void;
  onOpenCompliance?: (tab?: 'notice' | 'rights' | 'consent' | 'grievance' | 'nomination' | 'children') => void;
  onLoadDocument?: (info: DocumentInfo, arrayBuffer: ArrayBuffer, password?: string) => Promise<void | boolean>;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTool,
  documentInfo,
  stampedCount,
  totalPages,
  onSelectTool,
  onOpenExport,
  onReset,
  onOpenUploader,
  onOpenCommandPalette,
  onOpenCompliance,
  onLoadDocument,
}) => {
  const { user, signOut } = useAuth();
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [toolMenuOpen, setToolMenuOpen] = useState<boolean>(false);
  const [dropdownOpen, setDropdownOpen] = useState<boolean>(false);
  const toolMenuRef = useRef<HTMLDivElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const sidebarRef = useRef<HTMLDivElement | null>(null);
  const mobileSidebarRef = useRef<HTMLDivElement | null>(null);

  // Sidebar interactive states
  const [isShortcutsOpen, setIsShortcutsOpen] = useState<boolean>(false);
  const [isHelpOpen, setIsHelpOpen] = useState<boolean>(false);
  const [isFeedbackOpen, setIsFeedbackOpen] = useState<boolean>(false);
  const [feedbackText, setFeedbackText] = useState<string>('');
  const [feedbackType, setFeedbackType] = useState<string>('suggestion');
  const [feedbackSubmitted, setFeedbackSubmitted] = useState<boolean>(false);
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState<boolean>(false);
  const [cacheConfirmOpen, setCacheConfirmOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastExiting, setToastExiting] = useState<boolean>(false);

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackText.trim() || isSubmittingFeedback) return;

    setIsSubmittingFeedback(true);

    try {
      await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: feedbackType,
          message: feedbackText.trim(),
          currentTool: currentTool,
          pageUrl: window.location.href,
          viewport: `${window.innerWidth}x${window.innerHeight}`,
        }),
      });
    } catch {
      // Graceful silent fallback
    } finally {
      setIsSubmittingFeedback(false);
      setFeedbackSubmitted(true);
      setFeedbackText('');
      showToast("Thank you for your feedback!");
    }
  };

  const showToast = (msg: string) => {
    setToastExiting(false);
    setToastMessage(msg);
    // Start exit animation 180ms before removal so animate-toast-out completes
    setTimeout(() => setToastExiting(true), 2800);
    setTimeout(() => { setToastMessage(null); setToastExiting(false); }, 3000);
  };

  const handleClearCache = () => {
    // Clear session storage except for active document store keys to keep active file safe!
    const activeDocInfo = sessionStorage.getItem('active-document-info');
    const activeDocPages = sessionStorage.getItem('active-document-pages');
    
    sessionStorage.clear();
    
    if (activeDocInfo) sessionStorage.setItem('active-document-info', activeDocInfo);
    if (activeDocPages) sessionStorage.setItem('active-document-pages', activeDocPages);
    
    setCacheConfirmOpen(false);
    setToolMenuOpen(false);
    showToast("Cache cleared successfully");
  };

  // Close tool dropdown/sidebar on click outside or Escape key
  React.useEffect(() => {
    if (!toolMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      document.body.style.overflow = 'hidden';
    }
    const handleClickOutside = (e: MouseEvent) => {
      // If click was on the toggle button itself, inside either sidebar, or inside tool dropdown, let their own handlers process it
      if (menuButtonRef.current && menuButtonRef.current.contains(e.target as Node)) {
        return;
      }
      if (sidebarRef.current && sidebarRef.current.contains(e.target as Node)) {
        return;
      }
      if (mobileSidebarRef.current && mobileSidebarRef.current.contains(e.target as Node)) {
        return;
      }
      if (toolMenuRef.current && toolMenuRef.current.contains(e.target as Node)) {
        return;
      }
      setToolMenuOpen(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setToolMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [toolMenuOpen]);

  // Close tools dropdown on click outside or Escape key
  React.useEffect(() => {
    if (!dropdownOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (toolMenuRef.current && toolMenuRef.current.contains(e.target as Node)) {
        return;
      }
      setDropdownOpen(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDropdownOpen(false);
        toolMenuRef.current?.querySelector('button')?.focus();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [dropdownOpen]);

  // Global open-feedback-modal event listener
  React.useEffect(() => {
    const handleOpenFeedback = () => {
      setIsFeedbackOpen(true);
      setFeedbackSubmitted(false);
    };
    window.addEventListener('open-feedback-modal', handleOpenFeedback);
    return () => window.removeEventListener('open-feedback-modal', handleOpenFeedback);
  }, []);

  const tools = TOOL_REGISTRY;


  const renderSidebarContent = () => {
    return (
      <div className="p-6 flex flex-col justify-between h-full bg-white dark:bg-[#1C1C1E]">
        <div className="space-y-6">
          {/* Header Row */}
          <div className="flex items-center justify-between border-b border-black/[0.08] dark:border-white/[0.08] pb-4">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#6E6E73] dark:text-[#98989D]">Menu Options</span>
            <GlassButton
              material="tinted"
              size="sm"
              pull={false}
              onClick={() => setToolMenuOpen(false)}
              className="w-8 !px-0 rounded-xl bg-black/[0.05] dark:bg-white/[0.09] text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-black/[0.08] dark:hover:bg-white/[0.14]"
              title="Close navigation"
              aria-label="Close navigation"
            >
              <X className="w-4 h-4" />
            </GlassButton>
          </div>

          {/* User Account / Identity Section (hidden per request) */}

          {/* Navigation Controls */}
          <div className="space-y-1">
            {/* Control 2: Clear Cache */}
            {!cacheConfirmOpen ? (
              <button
                type="button"
                onClick={() => setCacheConfirmOpen(true)}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer text-left hover:bg-black/[0.04] dark:hover:bg-white/[0.06] text-[#1D1D1F] dark:text-[#F5F5F7]"
              >
                <Trash2 className="w-4 h-4 text-rose-500 shrink-0" />
                <span>Clear Cache</span>
              </button>
            ) : (
              <div className="p-3.5 bg-rose-50 dark:bg-rose-950/20 border border-rose-200/80 dark:border-rose-900/50 rounded-xl space-y-2.5">
                <p className="text-[10px] font-semibold text-rose-700 dark:text-rose-300 leading-normal">Confirm clearing session cache? Your active document remains safe.</p>
                <div className="flex items-center gap-2">
                  <GlassButton
                    material="tinted"
                    size="sm"
                    onClick={handleClearCache}
                    className="flex-1 bg-rose-600 hover:bg-rose-700 text-white font-semibold text-[11px] rounded-lg"
                  >
                    Confirm Clear
                  </GlassButton>
                  <GlassButton
                    material="tinted"
                    size="sm"
                    onClick={() => setCacheConfirmOpen(false)}
                    className="flex-1 bg-black/[0.06] dark:bg-white/[0.10] text-[#1D1D1F] dark:text-[#F5F5F7] font-semibold text-[11px] rounded-lg"
                  >
                    Cancel
                  </GlassButton>
                </div>
              </div>
            )}



            {/* Control 4: Keyboard Shortcuts */}
            <button
              type="button"
              onClick={() => setIsShortcutsOpen(true)}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer text-left hover:bg-black/[0.04] dark:hover:bg-white/[0.06] text-[#1D1D1F] dark:text-[#F5F5F7]"
            >
              <Keyboard className="w-4 h-4 text-[#0071E3] dark:text-[#0A84FF] shrink-0" />
              <span>Keyboard Shortcuts</span>
            </button>

            {/* Control 4: Help / FAQ */}
            <button
              type="button"
              onClick={() => setIsHelpOpen(true)}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer text-left hover:bg-black/[0.04] dark:hover:bg-white/[0.06] text-[#1D1D1F] dark:text-[#F5F5F7]"
            >
              <HelpCircle className="w-4 h-4 text-[#6E6E73] dark:text-[#98989D] shrink-0" />
              <span>Help / FAQ</span>
            </button>

            {/* Control 5: Feedback */}
            <button
              type="button"
              onClick={() => setIsFeedbackOpen(true)}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer text-left hover:bg-black/[0.04] dark:hover:bg-white/[0.06] text-[#1D1D1F] dark:text-[#F5F5F7]"
            >
              <MessageSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Feedback</span>
            </button>
          </div>
        </div>

        {/* Appearance Control */}
        <div className="pt-3 pb-3 border-t border-black/[0.08] dark:border-white/[0.08]">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">Appearance</span>
            <ThemeToggle variant="segmented" />
          </div>
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-black/[0.08] dark:border-white/[0.08] text-center">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6E6E73] dark:text-[#98989D]">PDF tools</span>
        </div>
      </div>
    );
  };

  return (
    <>
      <header className="app-navbar sticky top-0 z-40">
      <div className={`w-full mx-auto h-16 flex items-center justify-between gap-1 sm:gap-2.5 min-w-0 relative ${
        currentTool === 'home'
          ? 'px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16'
          : 'max-w-7xl px-2 sm:px-6 lg:px-8'
      }`}>
        {/* Left: Brand Identity (TridentPDF Logo Button with smooth GPU-accelerated morphing) */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 min-w-0">
          <button
            type="button"
            onClick={() => onSelectTool('home')}
            className="brand-control group"
            aria-label={currentTool === 'home' ? "TridentPDF Home" : "Back to Home"}
          >
            <div className={`relative flex items-center justify-center shrink-0 transition-[width,margin,opacity] duration-200 ease-out ${currentTool === 'home' ? 'w-0 opacity-0 mr-0' : 'w-5.5 h-5.5 opacity-100 mr-1.5'}`}>
              {/* Back Arrow Icon (Displays inside any tool) */}
              <div
                className={`absolute transform-gpu transition-all duration-300 ease-in-out will-change-transform ${
                  currentTool !== 'home' ? 'opacity-100 scale-100 rotate-0' : 'opacity-0 scale-50 rotate-90 pointer-events-none'
                }`}
              >
                <ArrowLeft className="w-5.5 h-5.5 text-[#0071E3] dark:text-[#0A84FF] stroke-[2.2]" />
              </div>
            </div>

            {/* Label text that updates context-adaptively */}
            <span className="font-bold tracking-tight text-xs sm:text-sm text-[#1D1D1F] dark:text-[#F5F5F7] group-hover:text-[#0071E3] dark:group-hover:text-[#0A84FF] transition-colors shrink-0 whitespace-nowrap">
              {currentTool === 'home' ? (
                "TridentPDF"
              ) : (
                <>
                  <span className="hidden xs:inline">Back to Home</span>
                  <span className="xs:hidden">Back</span>
                </>
              )}
            </span>
          </button>
        </div>

        {/* Center: Global Search Bar & Command Palette Trigger (Hidden on mobile screen when inside any tool) */}
        <div className={`flex-1 max-w-[110px] xs:max-w-[150px] sm:max-w-md mx-1 sm:mx-2 min-w-0 ${currentTool !== 'home' ? 'hidden sm:block' : ''}`}>
          <button
            type="button"
            onClick={onOpenCommandPalette}
            aria-keyshortcuts="Control+K Meta+K"
            className="nav-search group"
          >
            <div className="flex items-center gap-1.5 min-w-0 truncate">
              <Search className="w-3.5 h-3.5 text-[#6E6E73] dark:text-[#98989D] group-hover:text-[#0071E3] dark:group-hover:text-[#0A84FF] transition-colors shrink-0" />
              <span className="hidden md:inline font-medium truncate">Search PDF tools, OCR, scan, sign...</span>
              <span className="hidden sm:inline md:hidden font-medium truncate">Search tools...</span>
              <span className="hidden xs:inline sm:hidden font-medium truncate">Search...</span>
              <span className="xs:hidden font-medium text-[11px] truncate">Search</span>
            </div>

            <div className="hidden sm:flex items-center gap-1 shrink-0 ml-1.5">
              <kbd className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-mono font-medium bg-black/[0.04] dark:bg-white/[0.08] text-[#6E6E73] dark:text-[#98989D] border border-black/[0.08] dark:border-white/[0.10] rounded-md">
                ⌘K
              </kbd>
            </div>
          </button>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2 shrink-0 min-w-0">
          {/* Quick Tools Dropdown Button */}
          <div ref={toolMenuRef} className={`sm:relative shrink-0 ${currentTool === 'home' ? 'hidden sm:block' : ''}`}>
            <button
              type="button"
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className="w-9 h-9 sm:w-auto sm:h-9 inline-flex items-center justify-center sm:justify-start gap-1 sm:gap-1.5 p-0 sm:px-3 bg-black/[0.04] dark:bg-white/[0.08] hover:bg-black/[0.07] dark:hover:bg-white/[0.12] border border-black/[0.08] dark:border-white/[0.10] rounded-full text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] transition-colors cursor-pointer shrink-0"
              title="Choose a PDF tool"
              aria-label="Choose a PDF tool"
              aria-expanded={dropdownOpen}
              aria-controls="pdf-tool-picker"
            >
              <LayoutGrid className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Tools</span>
              <ChevronDown className={`hidden sm:block w-3 h-3 text-[#6E6E73] dark:text-[#98989D] shrink-0 transition-transform duration-200 ${dropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {/* Dropdown Menu Popup */}
            {dropdownOpen && (
              <nav id="pdf-tool-picker" aria-label="PDF tools by task" className="absolute right-0 top-12 mt-1 w-[calc(100vw-1.5rem)] max-w-sm sm:w-96 bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl shadow-lg z-50 p-3 max-h-[min(65vh,460px)] overflow-y-auto">
                {TOOL_CATEGORIES.filter(category => category.id !== 'all').map(category => (
                  <section key={category.id} className="mb-3 last:mb-0">
                    <h3 className="px-2 py-1 text-xs font-semibold text-[#6E6E73] dark:text-[#98989D]">{category.label}</h3>
                    {tools.filter(tool => tool.category === category.id).map(tool => (
                      <button key={tool.id} type="button" aria-current={tool.id === currentTool ? 'page' : undefined}
                        onClick={() => { onSelectTool(tool.id); setDropdownOpen(false); }}
                        className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] aria-[current=page]:font-semibold">
                        <tool.icon className="h-4 w-4 shrink-0 text-[#6E6E73] dark:text-[#98989D]" />{tool.name}
                      </button>
                    ))}
                  </section>
                ))}
              </nav>
            )}
          </div>

          {/* Navbar User Action (hidden per request) */}

          <ThemeToggle className="flex" />

          {/* Desktop Upload Button (hidden on mobile, visible on desktop) */}
          {onOpenUploader && currentTool !== 'home' && currentTool !== 'split' && currentTool !== 'merge' && (
            <GlassButton
              material="tinted"
              size="sm"
              onClick={onOpenUploader}
              className="hidden lg:inline-flex font-semibold text-white bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#2E96FF]"
              title="Upload PDF Document"
              aria-label="Upload PDF Document"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload</span>
            </GlassButton>
          )}

          {documentInfo && currentTool === 'sign' && (
            <GlassButton
              material="tinted"
              size="sm"
              onClick={onOpenExport}
              className="font-semibold text-white bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#2E96FF] rounded-xl"
            >
              <Download className="w-4 h-4" />
              <span className="hidden xs:inline">Download Signed</span>
            </GlassButton>
          )}

          {/* Animated Menu Tab Toggle Button */}
          <button
            ref={menuButtonRef}
            id="nav-documents-tab"
            type="button"
            role="button"
            aria-expanded={toolMenuOpen}
            aria-label={toolMenuOpen ? "Close menu" : "Open menu"}
            title={toolMenuOpen ? "Close menu" : "Open menu"}
            onClick={() => setToolMenuOpen(!toolMenuOpen)}
            className="h-9 w-9 inline-flex items-center justify-center bg-black/[0.04] dark:bg-white/[0.08] hover:bg-black/[0.07] dark:hover:bg-white/[0.12] border border-black/[0.08] dark:border-white/[0.10] rounded-xl transition-all duration-200 ease-in-out active:scale-[0.97] cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3]/40 relative z-50 overflow-hidden group"
          >
            <div className="relative w-5 h-5 flex flex-col justify-center items-center" style={{ willChange: 'transform, opacity' }}>
              <span
                className={`absolute h-0.5 w-4 bg-[#1D1D1F] dark:bg-[#F5F5F7] rounded-full transform-gpu transition-all duration-200 ease-in-out will-change-transform ${
                  toolMenuOpen ? 'rotate-45 translate-y-0' : '-translate-y-1.5'
                }`}
              />
              <span
                className={`absolute h-0.5 w-4 bg-[#1D1D1F] dark:bg-[#F5F5F7] rounded-full transform-gpu transition-all duration-200 ease-in-out will-change-transform ${
                  toolMenuOpen ? 'opacity-0 scale-0' : 'opacity-100'
                }`}
              />
              <span
                className={`absolute h-0.5 w-4 bg-[#1D1D1F] dark:bg-[#F5F5F7] rounded-full transform-gpu transition-all duration-200 ease-in-out will-change-transform ${
                  toolMenuOpen ? '-rotate-45 translate-y-0' : 'translate-y-1.5'
                }`}
              />
            </div>
          </button>

          {/* Mobile & Desktop Backdrop Overlays */}
          <div
            className={`fixed inset-0 bg-black/35 dark:bg-black/60 z-40 backdrop-blur-2xs transition-opacity duration-200 ${
              toolMenuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
            }`}
            onClick={() => setToolMenuOpen(false)}
            aria-hidden="true"
          />

          {/* Desktop Sidebar Drawer (Slides smoothly from the right) */}
          <div
            ref={sidebarRef}
            className={`hidden lg:block fixed top-0 right-0 h-dvh overflow-y-auto w-80 bg-white dark:bg-[#1C1C1E] border-l border-black/[0.08] dark:border-white/[0.10] shadow-xl z-50 transition-transform duration-[220ms] ease-out transform transform-gpu ${
              toolMenuOpen ? 'translate-x-0' : 'translate-x-full pointer-events-none'
            }`}
            aria-hidden={!toolMenuOpen}
            inert={!toolMenuOpen}
          >
            {renderSidebarContent()}
          </div>

          {/* Mobile Sidebar Drawer (Slides smoothly from the right with mobile dimensions) */}
          <div
            ref={mobileSidebarRef}
            className={`lg:hidden fixed top-0 right-0 h-dvh overflow-y-auto w-[280px] max-w-[85vw] bg-white dark:bg-[#1C1C1E] border-l border-black/[0.08] dark:border-white/[0.10] shadow-xl z-50 transition-transform duration-[220ms] ease-out transform transform-gpu ${
              toolMenuOpen ? 'translate-x-0' : 'translate-x-full pointer-events-none'
            }`}
            aria-hidden={!toolMenuOpen}
            inert={!toolMenuOpen}
          >
            {renderSidebarContent()}
          </div>
        </div>
      </div>
    </header>

    {/* Non-Blocking Local Toast Notification */}
    {toastMessage && (
      <div className={`fixed bottom-4 right-4 z-[99] p-3.5 bg-emerald-600 text-white text-xs font-bold rounded-xl shadow-xl flex items-center gap-2 ${toastExiting ? 'animate-toast-out' : 'animate-toast-in'}`}>
        <CheckCircle2 className="w-4 h-4 shrink-0 text-white" />
        <span>{toastMessage}</span>
      </div>
    )}

    {/* Keyboard Shortcuts Modal */}
    <GlassDialog open={isShortcutsOpen} onOpenChange={setIsShortcutsOpen}>
      <GlassDialogContent className="max-w-sm">
        <div className="flex items-center justify-between pb-2 border-b border-black/10 dark:border-white/10">
          <GlassDialogTitle className="flex items-center gap-1.5">
            <Command className="w-4 h-4 text-[#0071E3] dark:text-[#0A84FF]" />
            <span>Keyboard Shortcuts</span>
          </GlassDialogTitle>
          <button
            type="button"
            onClick={() => setIsShortcutsOpen(false)}
            aria-label="Close shortcuts dialog"
            className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-zinc-500 dark:text-zinc-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="space-y-2.5 text-xs">
          <div className="flex items-center justify-between p-2 hover:bg-black/5 dark:hover:bg-white/5 rounded-lg">
            <span className="font-semibold opacity-80">Focus Search Bar</span>
            <kbd className="px-1.5 py-0.5 font-mono text-[10px] bg-black/5 dark:bg-white/10 border border-black/10 dark:border-white/15 rounded font-bold">/</kbd>
          </div>
          <div className="flex items-center justify-between p-2 hover:bg-black/5 dark:hover:bg-white/5 rounded-lg">
            <span className="font-semibold opacity-80">Search Palette Modal</span>
            <kbd className="px-1.5 py-0.5 font-mono text-[10px] bg-black/5 dark:bg-white/10 border border-black/10 dark:border-white/15 rounded font-bold">Ctrl/Cmd + K</kbd>
          </div>
          <div className="flex items-center justify-between p-2 hover:bg-black/5 dark:hover:bg-white/5 rounded-lg">
            <span className="font-semibold opacity-80">Close Search, Palette</span>
            <kbd className="px-1.5 py-0.5 font-mono text-[10px] bg-black/5 dark:bg-white/10 border border-black/10 dark:border-white/15 rounded font-bold">Esc</kbd>
          </div>
          <div className="flex items-center justify-between p-2 hover:bg-black/5 dark:hover:bg-white/5 rounded-lg">
            <span className="font-semibold opacity-80">Back to Home Page</span>
            <kbd className="px-1.5 py-0.5 font-mono text-[10px] bg-black/5 dark:bg-white/10 border border-black/10 dark:border-white/15 rounded font-bold">Alt + ←</kbd>
          </div>
        </div>
        <GlassDialogFooter>
          <GlassDialogClose variant="solid">Done</GlassDialogClose>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>

    {/* Help / FAQ Modal */}
    <GlassDialog open={isHelpOpen} onOpenChange={setIsHelpOpen}>
      <GlassDialogContent className="max-w-sm">
        <div className="flex items-center justify-between pb-2 border-b border-black/10 dark:border-white/10">
          <GlassDialogTitle className="flex items-center gap-1.5">
            <HelpCircle className="w-4 h-4 text-[#0071E3] dark:text-[#0A84FF]" />
            <span>Help / FAQ</span>
          </GlassDialogTitle>
          <button
            type="button"
            onClick={() => setIsHelpOpen(false)}
            aria-label="Close help dialog"
            className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-zinc-500 dark:text-zinc-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="min-h-0 space-y-4 max-h-[55vh] overflow-y-auto text-xs leading-relaxed pr-1 custom-scrollbar">
          <div className="space-y-1">
            <h4 className="font-bold">Is my document uploaded to a server?</h4>
            <p className="opacity-75 text-[11px]">Tools like Merge and Split work on your device. Some features, including AI tools, use online services.</p>
          </div>
          <div className="space-y-1">
            <h4 className="font-bold">Why does local processing matter?</h4>
            <p className="opacity-75 text-[11px]">When a tool runs on your device, you can work on your file without sending it to a server.</p>
          </div>
          <div className="space-y-1">
            <h4 className="font-bold">What is the maximum file size?</h4>
            <p className="opacity-75 text-[11px]">Large PDFs may take longer to open. The size your browser can handle depends on the memory available on your device.</p>
          </div>
        </div>
        <GlassDialogFooter>
          <GlassDialogClose variant="solid">Back to Sidebar</GlassDialogClose>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>

    {/* Feedback Modal */}
    <GlassDialog
      open={isFeedbackOpen}
      onOpenChange={(open) => {
        setIsFeedbackOpen(open);
        if (!open) setFeedbackSubmitted(false);
      }}
    >
      <GlassDialogContent className="max-w-sm">
        <div className="flex items-center justify-between pb-2 border-b border-black/10 dark:border-white/10">
          <GlassDialogTitle className="flex items-center gap-1.5">
            <MessageSquare className="w-4 h-4 text-[#0071E3] dark:text-[#0A84FF]" />
            <span>Share Feedback</span>
          </GlassDialogTitle>
          <button
            type="button"
            onClick={() => { setIsFeedbackOpen(false); setFeedbackSubmitted(false); }}
            aria-label="Close feedback dialog"
            className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-zinc-500 dark:text-zinc-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {!feedbackSubmitted ? (
          <form onSubmit={handleFeedbackSubmit} className="space-y-3.5">
            <GlassSelect
              label="Category"
              name="feedbackCategory"
              value={feedbackType}
              onValueChange={(next) => next && setFeedbackType(next)}
              className="w-full"
              options={[
                { value: 'suggestion', label: '💡 Suggestion' },
                { value: 'bug', label: '🐛 Bug Report' },
                { value: 'praise', label: '❤️ Praise' },
              ]}
            />
            <div className="space-y-1">
              <label htmlFor="feedback-text-area" className="text-[10px] font-semibold uppercase tracking-wider opacity-70">Your Feedback</label>
              <textarea
                id="feedback-text-area"
                name="feedbackText"
                required
                value={feedbackText}
                onChange={(e) => setFeedbackText(e.target.value)}
                rows={3}
                placeholder="Tell us what you think..."
                className="w-full p-3 bg-white/80 dark:bg-[#2C2C2E]/80 border border-black/[0.08] dark:border-white/[0.10] rounded-2xl text-xs text-[#1D1D1F] dark:text-[#F5F5F7] outline-none resize-none"
              />
            </div>
            <GlassButton
              material="tinted"
              type="submit"
              disabled={isSubmittingFeedback}
              className="w-full bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#2E96FF] text-white font-semibold"
            >
              {isSubmittingFeedback ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin shrink-0" />
                  <span>Submitting...</span>
                </>
              ) : (
                <span>Submit Feedback</span>
              )}
            </GlassButton>
          </form>
        ) : (
          <div className="text-center py-2 space-y-2">
            <div className="text-xl">🎉</div>
            <h4 className="font-bold text-xs">Thank you!</h4>
            <p className="text-[11px] opacity-75">Your feedback has been received. We appreciate your support in improving TridentPDF.</p>
            <GlassDialogFooter>
              <GlassDialogClose
                variant="solid"
                onClick={() => setFeedbackSubmitted(false)}
              >
                Done
              </GlassDialogClose>
            </GlassDialogFooter>
          </div>
        )}
      </GlassDialogContent>
    </GlassDialog>

    {/* Authentication Overlay dialog disabled per request */}
    {false && <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />}
  </>
  );
};

