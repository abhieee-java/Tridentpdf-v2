import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Home,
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
import { TOOL_REGISTRY, ToolDefinition } from '../config/toolRegistry';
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
  onLoadDocument?: (info: DocumentInfo, arrayBuffer: ArrayBuffer, password?: string) => Promise<void>;
  onOpenDocumentation?: () => void;
  onOpenExplainer?: () => void;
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
  onOpenDocumentation,
  onOpenExplainer,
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
      if (e.key === 'Escape') setDropdownOpen(false);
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

  // Lock body scroll and close on Escape for shortcuts/help/feedback modals
  React.useEffect(() => {
    const isAnyModalOpen = isShortcutsOpen || isHelpOpen || isFeedbackOpen;
    if (!isAnyModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsShortcutsOpen(false);
        setIsHelpOpen(false);
        setIsFeedbackOpen(false);
        setFeedbackSubmitted(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isShortcutsOpen, isHelpOpen, isFeedbackOpen]);

  const tools = TOOL_REGISTRY;
  const currentToolObj = tools.find((t) => t.id === currentTool);

  const renderSidebarContent = () => {
    return (
      <div className="p-6 flex flex-col justify-between h-full bg-white dark:bg-[#09090e]">
        <div className="space-y-6">
          {/* Header Row */}
          <div className="flex items-center justify-between border-b border-[#F1F3F5] dark:border-zinc-800/80 pb-4">
            <span className="text-xs font-black uppercase tracking-wider text-[#585766] dark:text-zinc-500">Menu Options</span>
            <button
              type="button"
              onClick={() => setToolMenuOpen(false)}
              className="w-8 h-8 flex items-center justify-center rounded-xl bg-[#F0EDFA] dark:bg-zinc-900 border border-[#D4CFE8] dark:border-zinc-800/80 text-[#1F1F24] dark:text-zinc-200 hover:bg-[#E8E4F7] dark:hover:bg-zinc-800 transition-all active:scale-95 cursor-pointer"
              title="Close navigation"
              aria-label="Close navigation"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* User Account / Identity Section (hidden per request) */}

          {/* Navigation Controls */}
          <div className="space-y-1">
            {/* Control 2: Clear Cache */}
            {!cacheConfirmOpen ? (
              <button
                type="button"
                onClick={() => setCacheConfirmOpen(true)}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold transition-all cursor-pointer text-left hover:bg-[#F2EFFC] dark:hover:bg-[#1a1a2b] text-[#1F1F24] dark:text-zinc-200"
              >
                <Trash2 className="w-4 h-4 text-rose-500 shrink-0" />
                <span>Clear Cache</span>
              </button>
            ) : (
              <div className="p-3.5 bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/60 rounded-xl space-y-2.5">
                <p className="text-[10px] font-bold text-rose-700 dark:text-rose-300 leading-normal">Confirm clearing session cache? Your active document remains safe.</p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleClearCache}
                    className="flex-1 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-[10px] rounded-lg transition-all active:scale-95 cursor-pointer"
                  >
                    Confirm Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => setCacheConfirmOpen(false)}
                    className="flex-1 py-1.5 bg-slate-200 dark:bg-zinc-800 text-[#1F1F24] dark:text-zinc-200 font-bold text-[10px] rounded-lg transition-all active:scale-95 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* Control 3: Documentation & Architecture Spec (Desktop only, never on mobile) */}
            {onOpenDocumentation && (
              <button
                type="button"
                onClick={() => {
                  setToolMenuOpen(false);
                  onOpenDocumentation();
                }}
                className="w-full hidden lg:flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold transition-all cursor-pointer text-left hover:bg-[#F2EFFC] dark:hover:bg-[#1a1a2b] text-[#1F1F24] dark:text-zinc-200"
              >
                <FileText className="w-4 h-4 text-cyan-500 shrink-0" />
                <span>Documentation / Architecture</span>
              </button>
            )}

            {/* Control 4: Keyboard Shortcuts */}
            <button
              type="button"
              onClick={() => setIsShortcutsOpen(true)}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold transition-all cursor-pointer text-left hover:bg-[#F2EFFC] dark:hover:bg-[#1a1a2b] text-[#1F1F24] dark:text-zinc-200"
            >
              <Keyboard className="w-4 h-4 text-blue-500 shrink-0" />
              <span>Keyboard Shortcuts</span>
            </button>

            {/* Control 4: Help / FAQ */}
            <button
              type="button"
              onClick={() => setIsHelpOpen(true)}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold transition-all cursor-pointer text-left hover:bg-[#F2EFFC] dark:hover:bg-[#1a1a2b] text-[#1F1F24] dark:text-zinc-200"
            >
              <HelpCircle className="w-4 h-4 text-purple-500 shrink-0" />
              <span>Help / FAQ</span>
            </button>

            {/* Control 4.5: Explainer Directory */}
            {onOpenExplainer && (
              <button
                type="button"
                onClick={() => {
                  setToolMenuOpen(false);
                  onOpenExplainer();
                }}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold transition-all cursor-pointer text-left hover:bg-[#F2EFFC] dark:hover:bg-[#1a1a2b] text-[#1F1F24] dark:text-zinc-200"
              >
                <BookOpen className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>Button & Tool Explainer</span>
              </button>
            )}

            {/* Control 5: Feedback */}
            <button
              type="button"
              onClick={() => setIsFeedbackOpen(true)}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold transition-all cursor-pointer text-left hover:bg-[#F2EFFC] dark:hover:bg-[#1a1a2b] text-[#1F1F24] dark:text-zinc-200"
            >
              <MessageSquare className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>Feedback</span>
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-[#F1F3F5] dark:border-zinc-800/40 text-center">
          <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 dark:text-zinc-500">TridentPDF Sandbox</span>
        </div>
      </div>
    );
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/85 dark:bg-[#09090e]/95 backdrop-blur-md border-b border-indigo-100/70 dark:border-zinc-800/90 shadow-[0_2px_12px_rgba(99,102,241,0.04)] dark:shadow-2xl transition-colors overflow-x-clip">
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
            className="h-10 inline-flex items-center gap-2 px-2.5 sm:px-3 rounded-2xl bg-white dark:bg-[#13131f] hover:bg-[#F2EFFC] dark:hover:bg-[#1a1a2b] border border-[#D4CFE8] dark:border-zinc-700/80 shadow-[0_2px_8px_rgba(20,20,40,0.06)] dark:shadow-md text-left group cursor-pointer shrink-0 transition-[background-color,border-color,color,transform] duration-200 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50 overflow-hidden relative"
            aria-label={currentTool === 'home' ? "TridentPDF Home" : "Back to Home"}
          >
            <div className={`relative flex items-center justify-center shrink-0 transition-[width,margin,opacity] duration-200 ease-out ${currentTool === 'home' ? 'w-0 opacity-0 mr-0' : 'w-5.5 h-5.5 opacity-100 mr-1.5'}`}>
              {/* Back Arrow Icon (Displays inside any tool) */}
              <div
                className={`absolute transform-gpu transition-all duration-300 ease-in-out will-change-transform ${
                  currentTool !== 'home' ? 'opacity-100 scale-100 rotate-0' : 'opacity-0 scale-50 rotate-90 pointer-events-none'
                }`}
              >
                <ArrowLeft className="w-5.5 h-5.5 text-blue-600 dark:text-cyan-400 stroke-[2.5]" />
              </div>
            </div>

            {/* Label text that updates context-adaptively */}
            <span className="font-black tracking-tight text-xs sm:text-sm text-[#0F0E1A] dark:text-white group-hover:text-blue-600 dark:group-hover:text-cyan-400 transition-colors shrink-0 whitespace-nowrap">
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
            aria-label="Search all PDF tools (Ctrl+K or Cmd+K)"
            className="w-full h-9 flex items-center justify-between px-2 sm:px-3.5 bg-[#F0EDFA] dark:bg-[#12121c] hover:bg-[#E8E4F7] dark:hover:bg-[#171724] text-[#585766] dark:text-zinc-400 hover:text-[#0F0E1A] dark:hover:text-zinc-200 border border-[#D4CFE8] dark:border-zinc-800 hover:border-blue-400/60 rounded-xl text-xs font-medium transition-all shadow-[0_1px_3px_rgba(20,20,40,0.03)] group cursor-pointer overflow-hidden min-w-0"
          >
            <div className="flex items-center gap-1.5 min-w-0 truncate">
              <Search className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 group-hover:scale-110 transition-transform shrink-0" />
              <span className="hidden md:inline font-medium truncate">Search PDF tools, OCR, scan, sign...</span>
              <span className="hidden sm:inline md:hidden font-medium truncate">Search tools...</span>
              <span className="hidden xs:inline sm:hidden font-medium truncate">Search...</span>
              <span className="xs:hidden font-medium text-[11px] truncate">Search</span>
            </div>

            <div className="hidden sm:flex items-center gap-1 shrink-0 ml-1.5">
              <kbd className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-mono font-semibold bg-white dark:bg-zinc-800/90 text-[#585766] dark:text-zinc-300 border border-[#D4CFE8] dark:border-zinc-700 rounded-md shadow-2xs">
                ⌘K
              </kbd>
            </div>
          </button>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0 min-w-0">
          {/* Quick Tools Dropdown Button */}
          <div ref={toolMenuRef} className={`sm:relative shrink-0 ${currentTool === 'home' ? 'hidden sm:block' : ''}`}>
            <button
              type="button"
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className="w-9 h-9 sm:w-auto sm:h-9 inline-flex items-center justify-center sm:justify-start gap-1 sm:gap-1.5 p-0 sm:px-3 bg-[#E7D8FF]/30 dark:bg-[#14141e] hover:bg-[#E7D8FF]/60 dark:hover:bg-[#1a1a26] border border-[#B8C0FF]/70 dark:border-zinc-700/80 rounded-full text-xs font-extrabold text-indigo-950 dark:text-white transition-all cursor-pointer shrink-0"
              title={currentTool === 'home' ? 'All Tools' : currentToolObj?.shortName || 'Select Tool'}
              aria-label={currentTool === 'home' ? 'All Tools' : currentToolObj?.shortName || 'Select Tool'}
            >
              {currentTool === 'home' ? (
                <Home className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
              ) : (
                currentToolObj && <currentToolObj.icon className="w-4 h-4 text-blue-600 dark:text-cyan-400 shrink-0" />
              )}
              <span className="hidden sm:inline truncate max-w-[110px] text-xs">
                {currentTool === 'home' ? 'All Tools' : currentToolObj?.shortName || 'Tool'}
              </span>
              <ChevronDown className={`hidden sm:block w-3 h-3 text-[#585766] dark:text-zinc-400 shrink-0 transition-transform duration-200 ${dropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {/* Dropdown Menu Popup (Fully Animated, Smooth, and Buttery) */}
            {dropdownOpen && (
              <div className="absolute right-0 top-12 mt-1 w-[calc(100vw-1.5rem)] max-w-sm sm:w-96 bg-white dark:bg-[#11111d] border border-[#D4CFE8] dark:border-zinc-800/80 rounded-2xl shadow-2xl z-50 p-2 max-h-[460px] overflow-y-auto animate-dropdown-in origin-top-right custom-scrollbar">
                <div className="p-2 border-b border-slate-100 dark:border-zinc-800/80 mb-1 flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase tracking-wider text-[#585766] dark:text-zinc-500">Quick Access Tools</span>
                  <span className="text-[9px] px-1.5 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/60 text-indigo-600 dark:text-indigo-400 font-bold">100% Client-Side</span>
                </div>
                <div className="space-y-0.5">
                  {tools.map((t) => {
                    const IconComponent = t.icon;
                    const isSelected = currentTool === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          onSelectTool(t.id);
                          setDropdownOpen(false);
                        }}
                        className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl transition-all text-left cursor-pointer text-xs font-bold ${
                          isSelected
                            ? 'bg-blue-600 text-white shadow-md shadow-blue-600/10'
                            : 'hover:bg-[#F2EFFC] dark:hover:bg-[#1a1a2b] text-[#1F1F24] dark:text-zinc-200'
                        }`}
                      >
                        <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border ${
                          isSelected
                            ? 'bg-white/20 border-white/10 text-white'
                            : 'bg-[#F2EFFC] dark:bg-zinc-800 border-[#D4CFE8]/40 dark:border-zinc-700 text-blue-600 dark:text-cyan-400'
                        }`}>
                          <IconComponent className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate">{t.name}</span>
                            {t.badge && (
                              <span className={`text-[9px] px-1.5 py-0.2 rounded font-extrabold shrink-0 ${
                                isSelected
                                  ? 'bg-white/25 text-white'
                                  : t.badgeType === 'ai'
                                  ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20'
                                  : 'bg-blue-500/10 text-blue-500 border border-blue-500/20'
                              }`}>
                                {t.badge}
                              </span>
                            )}
                          </div>
                          <p className={`text-[10px] font-medium truncate mt-0.5 leading-tight ${
                            isSelected ? 'text-blue-100' : 'text-zinc-500 dark:text-zinc-400'
                          }`}>
                            {t.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Navbar User Action (hidden per request) */}

          <ThemeToggle className="flex" />

          {documentInfo && currentTool === 'sign' && (
            <button
              type="button"
              onClick={onOpenExport}
              className="h-9 flex items-center gap-1.5 px-3 sm:px-3.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 active:scale-95 rounded-xl shadow-md shadow-blue-600/30 transition-all cursor-pointer shrink-0"
            >
              <Download className="w-4 h-4" />
              <span className="hidden xs:inline">Download Signed</span>
            </button>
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
            className="h-9 w-9 inline-flex items-center justify-center bg-white dark:bg-[#11111d] hover:bg-slate-50 dark:hover:bg-[#191929] border-2 border-white dark:border-zinc-800 rounded-xl transition-all duration-200 ease-in-out active:scale-[0.95] shadow-xs cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50 relative z-50 overflow-hidden group"
          >
            <div className="relative w-5 h-5 flex flex-col justify-center items-center" style={{ willChange: 'transform, opacity' }}>
              <span
                className={`absolute h-0.5 w-4 bg-blue-600 dark:bg-cyan-400 rounded-full transform-gpu transition-all duration-200 ease-in-out will-change-transform ${
                  toolMenuOpen ? 'rotate-45 translate-y-0' : '-translate-y-1.5'
                }`}
              />
              <span
                className={`absolute h-0.5 w-4 bg-blue-600 dark:bg-cyan-400 rounded-full transform-gpu transition-all duration-200 ease-in-out will-change-transform ${
                  toolMenuOpen ? 'opacity-0 scale-0' : 'opacity-100'
                }`}
              />
              <span
                className={`absolute h-0.5 w-4 bg-blue-600 dark:bg-cyan-400 rounded-full transform-gpu transition-all duration-200 ease-in-out will-change-transform ${
                  toolMenuOpen ? '-rotate-45 translate-y-0' : 'translate-y-1.5'
                }`}
              />
            </div>
          </button>

          {/* Mobile & Desktop Backdrop Overlays */}
          <div
            className={`fixed inset-0 bg-black/40 dark:bg-black/60 z-40 backdrop-blur-2xs transition-opacity duration-200 ${
              toolMenuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
            }`}
            onClick={() => setToolMenuOpen(false)}
            aria-hidden="true"
          />

          {/* Desktop Sidebar Drawer (Slides smoothly from the right) */}
          <div
            ref={sidebarRef}
            className={`hidden lg:block fixed top-0 right-0 h-screen w-80 bg-white dark:bg-[#09090e] border-l border-[#D4CFE8] dark:border-zinc-800 shadow-2xl z-50 transition-transform duration-[220ms] ease-out transform transform-gpu ${
              toolMenuOpen ? 'translate-x-0' : 'translate-x-full pointer-events-none invisible'
            }`}
            aria-hidden={!toolMenuOpen}
            {...(!toolMenuOpen ? { inert: '' } : {})}
          >
            {renderSidebarContent()}
          </div>

          {/* Mobile Sidebar Drawer (Slides smoothly from the right with mobile dimensions) */}
          <div
            ref={mobileSidebarRef}
            className={`lg:hidden fixed top-0 right-0 h-screen w-[280px] max-w-[85vw] bg-white dark:bg-[#09090e] border-l border-[#D4CFE8] dark:border-zinc-800 shadow-2xl z-50 transition-transform duration-[220ms] ease-out transform transform-gpu ${
              toolMenuOpen ? 'translate-x-0' : 'translate-x-full pointer-events-none invisible'
            }`}
            aria-hidden={!toolMenuOpen}
            {...(!toolMenuOpen ? { inert: '' } : {})}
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
    {isShortcutsOpen && createPortal(
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/40 dark:bg-black/70 backdrop-blur-xs animate-backdrop-in"
        onClick={() => setIsShortcutsOpen(false)}
        style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh', zIndex: 9999, margin: 0 }}
      >
        <div className="bg-white dark:bg-[#111118] border border-[#E6E6EA] dark:border-zinc-800 rounded-2xl shadow-2xl w-full max-w-sm p-5 space-y-4 relative animate-sub-modal-in mx-auto shrink-0" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center justify-between pb-2 border-b border-[#E6E6EA] dark:border-zinc-800">
            <h3 className="text-sm font-extrabold text-[#111827] dark:text-white flex items-center gap-1.5">
              <Command className="w-4 h-4 text-blue-600 dark:text-cyan-400" />
              <span>Keyboard Shortcuts</span>
            </h3>
            <button type="button" onClick={() => setIsShortcutsOpen(false)} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between p-2 hover:bg-slate-50 dark:hover:bg-zinc-900 rounded-lg">
              <span className="text-zinc-500 dark:text-zinc-400 font-semibold">Focus Search Bar</span>
              <kbd className="px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 bg-zinc-100 dark:bg-zinc-850 border border-zinc-200 dark:border-zinc-750 rounded font-bold">/</kbd>
            </div>
            <div className="flex items-center justify-between p-2 hover:bg-slate-50 dark:hover:bg-zinc-900 rounded-lg">
              <span className="text-zinc-500 dark:text-zinc-400 font-semibold">Search Palette Modal</span>
              <kbd className="px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 bg-zinc-100 dark:bg-zinc-850 border border-zinc-200 dark:border-zinc-750 rounded font-bold">Ctrl/Cmd + K</kbd>
            </div>
            <div className="flex items-center justify-between p-2 hover:bg-slate-50 dark:hover:bg-zinc-900 rounded-lg">
              <span className="text-zinc-500 dark:text-zinc-400 font-semibold">Close Search, Palette</span>
              <kbd className="px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 bg-zinc-100 dark:bg-zinc-850 border border-zinc-200 dark:border-zinc-750 rounded font-bold">Esc</kbd>
            </div>
            <div className="flex items-center justify-between p-2 hover:bg-slate-50 dark:hover:bg-zinc-900 rounded-lg">
              <span className="text-zinc-500 dark:text-zinc-400 font-semibold">Back to Home Page</span>
              <kbd className="px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 bg-zinc-100 dark:bg-zinc-850 border border-zinc-200 dark:border-zinc-750 rounded font-bold">Backspace</kbd>
            </div>
          </div>
          <button type="button" onClick={() => setIsShortcutsOpen(false)} className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl transition-all active:scale-95 cursor-pointer">
            Done
          </button>
        </div>
      </div>,
      document.body
    )}

    {/* Help / FAQ Modal */}
    {isHelpOpen && createPortal(
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/40 dark:bg-black/70 backdrop-blur-xs animate-backdrop-in"
        onClick={() => setIsHelpOpen(false)}
        style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh', zIndex: 9999, margin: 0 }}
      >
        <div className="bg-white dark:bg-[#111118] border border-[#E6E6EA] dark:border-zinc-850 rounded-2xl shadow-2xl w-full max-w-sm p-5 space-y-4 relative animate-sub-modal-in mx-auto shrink-0" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center justify-between pb-2 border-b border-[#E6E6EA] dark:border-zinc-800">
            <h3 className="text-sm font-extrabold text-[#111827] dark:text-white flex items-center gap-1.5">
              <HelpCircle className="w-4 h-4 text-blue-600 dark:text-cyan-400" />
              <span>Help / FAQ</span>
            </h3>
            <button type="button" onClick={() => setIsHelpOpen(false)} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="space-y-4 max-h-[60vh] overflow-y-auto text-xs leading-relaxed pr-1 custom-scrollbar">
            <div className="space-y-1">
              <h4 className="font-extrabold text-[#111827] dark:text-white">Is my document uploaded to a server?</h4>
              <p className="text-zinc-500 dark:text-zinc-400 text-[11px]">No. TridentPDF operates 100% client-side in volatile memory. All conversions and modifications are processed locally in your browser sandbox.</p>
            </div>
            <div className="space-y-1">
              <h4 className="font-extrabold text-[#111827] dark:text-white">Why does local processing matter?</h4>
              <p className="text-zinc-500 dark:text-zinc-400 text-[11px]">Local processing is secure, instant, offline-capable, and fully compliant with India's DPDP Act 2023 regulations.</p>
            </div>
            <div className="space-y-1">
              <h4 className="font-extrabold text-[#111827] dark:text-white">What is the maximum file size?</h4>
              <p className="text-zinc-500 dark:text-zinc-400 text-[11px]">Since files are processed directly in browser RAM, TridentPDF supports extremely large documents without server-side memory bottlenecks.</p>
            </div>
          </div>
          <button type="button" onClick={() => setIsHelpOpen(false)} className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl transition-all active:scale-95 cursor-pointer">
            Back to Sidebar
          </button>
        </div>
      </div>,
      document.body
    )}

    {/* Feedback Modal */}
    {isFeedbackOpen && createPortal(
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/40 dark:bg-black/70 backdrop-blur-xs animate-backdrop-in"
        onClick={() => { setIsFeedbackOpen(false); setFeedbackSubmitted(false); }}
        style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh', zIndex: 9999, margin: 0 }}
      >
        <div className="bg-white dark:bg-[#111118] border border-[#E6E6EA] dark:border-zinc-850 rounded-2xl shadow-2xl w-full max-w-sm p-5 space-y-4 relative animate-sub-modal-in mx-auto shrink-0" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center justify-between pb-2 border-b border-[#E6E6EA] dark:border-zinc-800">
            <h3 className="text-sm font-extrabold text-[#111827] dark:text-white flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4 text-blue-600 dark:text-cyan-400" />
              <span>Share Feedback</span>
            </h3>
            <button type="button" onClick={() => { setIsFeedbackOpen(false); setFeedbackSubmitted(false); }} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          {!feedbackSubmitted ? (
            <form onSubmit={handleFeedbackSubmit} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">Category</label>
                <select value={feedbackType} onChange={(e) => setFeedbackType(e.target.value)} className="w-full p-2 bg-[#F0EDFA] dark:bg-zinc-900 border border-[#D4CFE8] dark:border-zinc-800 rounded-xl text-xs text-[#1F1F24] dark:text-zinc-200 outline-none">
                  <option value="suggestion">💡 Suggestion</option>
                  <option value="bug">🐛 Bug Report</option>
                  <option value="praise">❤️ Praise</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">Your Feedback</label>
                <textarea required value={feedbackText} onChange={(e) => setFeedbackText(e.target.value)} rows={3} placeholder="Tell us what you think..." className="w-full p-3 bg-[#F0EDFA] dark:bg-zinc-900 border border-[#D4CFE8] dark:border-zinc-800 rounded-xl text-xs text-[#1F1F24] dark:text-zinc-200 outline-none resize-none" />
              </div>
              <button
                type="submit"
                disabled={isSubmittingFeedback}
                className="w-full py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold text-xs rounded-xl transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-1.5"
              >
                {isSubmittingFeedback ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin shrink-0" />
                    <span>Submitting...</span>
                  </>
                ) : (
                  <span>Submit Feedback</span>
                )}
              </button>
            </form>
          ) : (
            <div className="text-center py-4 space-y-2">
              <div className="text-xl">🎉</div>
              <h4 className="font-extrabold text-xs text-[#111827] dark:text-white">Thank you!</h4>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Your feedback has been received. We appreciate your support in improving TridentPDF.</p>
              <button type="button" onClick={() => { setIsFeedbackOpen(false); setFeedbackSubmitted(false); }} className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl transition-all active:scale-[0.97] cursor-pointer">
                Done
              </button>
            </div>
          )}
        </div>
      </div>,
      document.body
    )}

    {/* Authentication Overlay dialog disabled per request */}
    {false && <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />}
  </>
  );
};

