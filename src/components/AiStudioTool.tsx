import React, { useState, useEffect, useRef } from 'react';
import { GlassButton, GlassTabs } from '@/components/liquid-glass';
import { GlassInput } from '@/components/liquid-glass/glass-input';
import { GlassSelect } from '@/components/liquid-glass/glass-select';
import {
  Sparkles,
  Upload,
  FileText,
  AlertTriangle,
  X,
  ShieldCheck,
  Send,
  Copy,
  Check,
  Download,
  Languages,
  EyeOff,
  Table,
  Bot,
  User,
  RefreshCw,
  ArrowRight,
  FileSearch,
  ListFilter,
  Trash2
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { AppTool } from '../types';
import { formatFileSize, inspectPdfQuickly, triggerFileDownload } from '../utils/pdfHelper';
import { extractTextFromPdf } from '../utils/extractEngine';
import {
  summarizeDocument,
  askDocumentQuestion,
  extractDocumentData,
  translateDocumentText,
  detectSensitiveTerms,
  checkAiHealth,
  getAiUsageStatus,
  DAILY_AI_LIMIT,
  AiSummarizeResult,
  AiExtractResult,
  AiHealthResult,
  AiUsageStatus,
} from '../services/aiService';

import { setActiveDocument, getActiveDocument } from '../utils/activeDocumentStore';
import { revealElement, scrollToUploadArea } from '../utils/scrollHelper';
import { isPdfFileOrBlob } from '../utils/pdfHelper';

interface AiStudioToolProps {
  currentTool: AppTool;
  initialPdfBytes?: Uint8Array;
  initialDocName?: string;
  onSwitchTool: (tool: AppTool) => void;
  onOpenUploader?: () => void;
  onLoadGlobalDocument?: (bytes: Uint8Array, name: string) => void;
}

export const AiStudioTool: React.FC<AiStudioToolProps> = ({
  currentTool,
  initialPdfBytes,
  initialDocName,
  onSwitchTool,
  onOpenUploader,
  onLoadGlobalDocument,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const chatContainerRef = useRef<HTMLDivElement | null>(null);

  // Document State
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [fileSize, setFileSize] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [extractedText, setExtractedText] = useState<string>('');
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isLoadingDoc, setIsLoadingDoc] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Active Tab State (syncs with currentTool)
  const [activeTab, setActiveTab] = useState<'summarize' | 'chat' | 'extract' | 'translate' | 'redact'>(
    currentTool === 'ai-chat'
      ? 'chat'
      : currentTool === 'ai-extract'
      ? 'extract'
      : currentTool === 'ai-translate'
      ? 'translate'
      : currentTool === 'ai-redact'
      ? 'redact'
      : 'summarize'
  );

  // Sync tab with tool changes
  useEffect(() => {
    if (currentTool === 'ai-chat') setActiveTab('chat');
    else if (currentTool === 'ai-extract') setActiveTab('extract');
    else if (currentTool === 'ai-translate') setActiveTab('translate');
    else if (currentTool === 'ai-redact') setActiveTab('redact');
    else if (currentTool === 'ai-summarize') setActiveTab('summarize');
  }, [currentTool]);

  // Summarize State
  const [isSummarizing, setIsSummarizing] = useState<boolean>(false);
  const [summaryResult, setSummaryResult] = useState<AiSummarizeResult | null>(null);

  useEffect(() => {
    if (summaryResult) {
      revealElement('#ai-summary-card', { offset: 80, onlyIfNotVisible: false, focus: true });
    }
  }, [summaryResult]);

  // Chat State
  const [chatMessages, setChatMessages] = useState<
    Array<{ id: string; role: 'user' | 'assistant'; content: string; timestamp: string }>
  >([]);
  const [chatInput, setChatInput] = useState<string>('');
  const [isAsking, setIsAsking] = useState<boolean>(false);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);

  // Extract State
  const [isExtracting, setIsExtracting] = useState<boolean>(false);
  const [extractResult, setExtractResult] = useState<AiExtractResult | null>(null);

  useEffect(() => {
    if (extractResult) {
      revealElement('#ai-extract-card', { offset: 80, onlyIfNotVisible: false, focus: true });
    }
  }, [extractResult]);

  // Translate State
  const [selectedLanguage, setSelectedLanguage] = useState<string>('Spanish');
  const [isTranslating, setIsTranslating] = useState<boolean>(false);
  const [translatedText, setTranslatedText] = useState<string | null>(null);

  useEffect(() => {
    if (translatedText) {
      revealElement('#ai-translate-card', { offset: 80, onlyIfNotVisible: false, focus: true });
    }
  }, [translatedText]);

  // Redact Detection State
  const [isDetectingRedact, setIsDetectingRedact] = useState<boolean>(false);
  const [detectedPiiTerms, setDetectedPiiTerms] = useState<string[]>([]);

  // UI state
  const [isCopied, setIsCopied] = useState<boolean>(false);

  // Temporary API Health Metric State
  const [apiHealth, setApiHealth] = useState<AiHealthResult | null>(null);

  // AI Usage Rate Limiting State
  const [usageStatus, setUsageStatus] = useState<AiUsageStatus | null>(null);

  const prevInitialPdfBytesRef = useRef<Uint8Array | undefined>(initialPdfBytes);

  const refreshUsageStatus = () => {
    setUsageStatus(getAiUsageStatus());
  };

  // Ping API Health & fetch Usage Status on mount
  useEffect(() => {
    checkAiHealth().then((res) => setApiHealth(res));
    refreshUsageStatus();
  }, []);

  // Preload initial document or sync from global active store
  useEffect(() => {
    if (initialPdfBytes && initialDocName) {
      if (!pdfBytes || fileName !== initialDocName) {
        loadDocument(initialPdfBytes, initialDocName, false);
      }
    } else if (prevInitialPdfBytesRef.current && !initialPdfBytes) {
      handleReset();
    }
    prevInitialPdfBytesRef.current = initialPdfBytes;
  }, [initialPdfBytes, initialDocName]);

  const loadDocument = async (bytes: Uint8Array, name: string, notifyGlobal = true) => {
    setIsLoadingDoc(true);
    setErrorMessage(null);

    try {
      const cleanBytes = new Uint8Array(bytes.slice(0));
      const info = await inspectPdfQuickly(cleanBytes);
      setPdfBytes(cleanBytes);
      setFileName(name);
      setFileSize(cleanBytes.length);
      setTotalPages(info.totalPages);

      if (notifyGlobal) {
        if (onLoadGlobalDocument) {
          onLoadGlobalDocument(cleanBytes, name);
        } else {
          setActiveDocument(
            {
              name,
              type: 'pdf',
              pdfBytes: cleanBytes,
              totalPages: info.totalPages,
              fileSize: cleanBytes.length,
            },
            []
          );
        }
      }

      // Extract text content for AI engine
      const textResult = await extractTextFromPdf(
        cleanBytes,
        Array.from({ length: info.totalPages }, (_, i) => i + 1)
      );
      setExtractedText(textResult.rawText);

      // Auto trigger default action based on current tool
      if (textResult.rawText.trim()) {
        if (activeTab === 'summarize') {
          handleSummarize(textResult.rawText, name);
        } else if (activeTab === 'extract') {
          handleExtract(textResult.rawText);
        } else if (activeTab === 'redact') {
          handleDetectRedact(textResult.rawText);
        }
      }
    } catch (err: any) {
      console.error('Failed to load PDF in AI tool:', err);
      setErrorMessage(
        err?.message ||
          'Failed to read PDF document. The file may be password-protected or corrupted.'
      );
    } finally {
      setIsLoadingDoc(false);
    }
  };

  const handleFileChange = async (file: File) => {
    if (!(await isPdfFileOrBlob(file))) {
      setErrorMessage('Please upload a valid PDF document (.pdf).');
      return;
    }
    const buffer = await file.arrayBuffer();
    await loadDocument(new Uint8Array(buffer), file.name, true);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await handleFileChange(e.dataTransfer.files[0]);
    }
  };

  const handleReset = () => {
    setPdfBytes(null);
    setFileName('');
    setFileSize(0);
    setTotalPages(0);
    setExtractedText('');
    setSummaryResult(null);
    setChatMessages([]);
    setExtractResult(null);
    setTranslatedText(null);
    setDetectedPiiTerms([]);
    setErrorMessage(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    scrollToUploadArea();
  };

  // AI ACTIONS
  const handleSummarize = async (textToUse?: string, docName?: string) => {
    const text = textToUse || extractedText;
    if (!text || !text.trim()) {
      setErrorMessage('No readable text content found in document to summarize.');
      return;
    }

    setIsSummarizing(true);
    setErrorMessage(null);

    try {
      const res = await summarizeDocument(text, docName || fileName);
      setSummaryResult(res);
      revealElement('#ai-summary-card', { offset: 80, onlyIfNotVisible: true, focus: true });

      try {
        confetti({
          particleCount: 40,
          spread: 60,
          origin: { y: 0.7 },
          colors: ['#a855f7', '#6366f1', '#06b6d4'],
        });
      } catch {}
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to process the document right now. Please try again.');
    } finally {
      setIsSummarizing(false);
      refreshUsageStatus();
    }
  };

  const handleSendMessage = async (promptToSend?: string) => {
    const query = promptToSend || chatInput;
    if (!query.trim()) return;

    if (!extractedText.trim()) {
      setErrorMessage('Please upload a PDF document first.');
      return;
    }

    const userMsg = {
      id: `user_${Date.now()}`,
      role: 'user' as const,
      content: query.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setChatMessages((prev) => [...prev, userMsg]);
    if (!promptToSend) setChatInput('');
    setIsAsking(true);
    setErrorMessage(null);

    try {
      const res = await askDocumentQuestion(extractedText, query.trim());
      const botMsg = {
        id: `bot_${Date.now()}`,
        role: 'assistant' as const,
        content: res.answer,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setChatMessages((prev) => [...prev, botMsg]);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to prepare your answer right now. Please try again.');
    } finally {
      setIsAsking(false);
      refreshUsageStatus();
      setTimeout(() => {
        if (chatContainerRef.current) {
          chatContainerRef.current.scrollTo({
            top: chatContainerRef.current.scrollHeight,
            behavior: 'smooth',
          });
        }
      }, 100);
    }
  };

  const handleExtract = async (textToUse?: string) => {
    const text = textToUse || extractedText;
    if (!text || !text.trim()) {
      setErrorMessage('No readable text found in document for extraction.');
      return;
    }

    setIsExtracting(true);
    setErrorMessage(null);

    try {
      const res = await extractDocumentData(text, 'tables');
      setExtractResult(res);
      revealElement('#ai-extract-card', { offset: 80, onlyIfNotVisible: true, focus: true });
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to extract structured data from this document. Please try again.');
    } finally {
      setIsExtracting(false);
      refreshUsageStatus();
    }
  };

  const handleTranslate = async () => {
    if (!extractedText || !extractedText.trim()) {
      setErrorMessage('No readable text found in document to translate.');
      return;
    }

    setIsTranslating(true);
    setErrorMessage(null);

    try {
      const res = await translateDocumentText(extractedText, selectedLanguage);
      setTranslatedText(res.translatedText);
      revealElement('#ai-translate-card', { offset: 80, onlyIfNotVisible: true, focus: true });
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to translate document content right now. Please try again.');
    } finally {
      setIsTranslating(false);
      refreshUsageStatus();
    }
  };

  const handleDetectRedact = async (textToUse?: string) => {
    const text = textToUse || extractedText;
    if (!text || !text.trim()) {
      setErrorMessage('No readable text found in document for PII detection.');
      return;
    }

    setIsDetectingRedact(true);
    setErrorMessage(null);

    try {
      const res = await detectSensitiveTerms(text);
      setDetectedPiiTerms(res.detectedTerms);
      revealElement('#ai-redact-card', { offset: 80, onlyIfNotVisible: true, focus: true });
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to analyze sensitive terms right now. Please try again.');
    } finally {
      setIsDetectingRedact(false);
      refreshUsageStatus();
    }
  };

  const handleCopyText = (text: string) => {
    navigator.clipboard.writeText(text);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleDownloadSummary = () => {
    if (!summaryResult) return;
    const content = `# Document Summary: ${fileName}

## Summary
${summaryResult.summary}

## Key Points
${summaryResult.keyPoints.map((kp) => `- ${kp}`).join('\n')}

## Action Items
${summaryResult.actionItems.map((ai) => `- ${ai}`).join('\n')}
`;
    const blob = new Blob([content], { type: 'text/markdown' });
    const bytes = new Uint8Array(content.length);
    for (let i = 0; i < content.length; i++) {
      bytes[i] = content.charCodeAt(i);
    }
    triggerFileDownload(bytes, `${fileName.replace(/\.pdf$/i, '')}_summary.md`);
  };

  const handleDownloadCsv = () => {
    if (!extractResult || !extractResult.csv) return;
    const csvContent = extractResult.csv;
    const bytes = new Uint8Array(csvContent.length);
    for (let i = 0; i < csvContent.length; i++) {
      bytes[i] = csvContent.charCodeAt(i);
    }
    triggerFileDownload(bytes, `${fileName.replace(/\.pdf$/i, '')}_extracted_data.csv`);
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      {/* Hidden File Input */}
      <input
        id="ai-studio-file-input"
        name="aiStudioFileInput"
        aria-label="Upload PDF document for AI analysis"
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files[0]) {
            handleFileChange(e.target.files[0]);
          }
        }}
      />

      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.08] dark:border-white/[0.10] relative overflow-hidden transition-colors">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 border border-[#0071E3]/20 dark:border-[#0A84FF]/25 text-[#0071E3] dark:text-[#0A84FF] flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white tracking-tight">
                TridentPDF AI Document Assistant
              </h2>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.06] text-slate-700 dark:text-zinc-300 border border-black/[0.08] dark:border-white/[0.10]">
                TridentPDF AI Engine
              </span>
              {apiHealth && (
                <button
                  type="button"
                  onClick={() => checkAiHealth().then((res) => setApiHealth(res))}
                  className={`text-[10px] font-mono px-2 py-0.5 rounded-full border transition-all flex items-center gap-1 cursor-pointer ${
                    apiHealth.status === 'active'
                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                      : 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25'
                  }`}
                  title="Click to re-ping API Health metric"
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${apiHealth.status === 'active' ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                  <span>API: {apiHealth.status === 'active' ? `Active (${apiHealth.latencyMs}ms)` : 'Connecting'}</span>
                </button>
              )}
              {usageStatus && (
                <span
                  className={`text-[10px] font-mono font-semibold px-2.5 py-0.5 rounded-full border transition-all flex items-center gap-1 ${
                    usageStatus.isLimitReached
                      ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/25'
                      : 'bg-black/[0.04] dark:bg-white/[0.06] text-slate-700 dark:text-zinc-300 border-black/[0.08] dark:border-white/[0.10]'
                  }`}
                  title="Daily AI Request Limit"
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${usageStatus.isLimitReached ? 'bg-rose-500' : 'bg-[#0071E3] dark:bg-[#0A84FF]'}`} />
                  <span>Quota: {usageStatus.usedCount}/{usageStatus.limit} (24h)</span>
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              Summarize, query, translate, and extract PDF text. Requests send extracted text to our server and a configured AI provider (Groq or Google Gemini). Avoid submitting sensitive content; verify AI results.
            </p>
          </div>
        </div>
      </div>

      {/* Limit Reached Warning Banner */}
      {usageStatus?.isLimitReached && (
        <div className="p-4 bg-amber-50 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs rounded-2xl flex items-start gap-3 animate-in fade-in">
          <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-semibold text-amber-950 dark:text-amber-100 block">Daily AI Usage Limit Reached</span>
            <p>Daily AI usage limit reached. Please try again after 24 hours.</p>
          </div>
        </div>
      )}

      {/* Navigation Sub-Tabs */}
      <div className="overflow-x-auto pb-1">
        <GlassTabs<'summarize' | 'chat' | 'extract' | 'translate' | 'redact'>
          aria-label="AI assistant tools"
          size="md"
          value={activeTab}
          onValueChange={(tab) => {
            setActiveTab(tab);
            onSwitchTool(
              tab === 'chat'
                ? 'ai-chat'
                : tab === 'extract'
                ? 'ai-extract'
                : tab === 'translate'
                ? 'ai-translate'
                : tab === 'redact'
                ? 'ai-redact'
                : 'ai-summarize'
            );
          }}
          highlightClassName="bg-[#0071E3] dark:bg-[#0A84FF] text-white"
          options={[
            { value: 'summarize', label: 'AI Summarizer', icon: <Sparkles className="w-3.5 h-3.5" /> },
            { value: 'chat', label: 'Ask AI (Q&A)', icon: <Bot className="w-3.5 h-3.5" /> },
            { value: 'extract', label: 'Table & Invoice Extractor', icon: <Table className="w-3.5 h-3.5" /> },
            { value: 'translate', label: 'AI Translator', icon: <Languages className="w-3.5 h-3.5" /> },
            { value: 'redact', label: 'Smart PII Detection', icon: <EyeOff className="w-3.5 h-3.5" /> },
          ]}
        />
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="p-4 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs rounded-2xl flex items-start gap-3 animate-in fade-in">
          <AlertTriangle className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0 mt-0.5" />
          <div className="flex-1 space-y-1">
            <span className="font-bold block">Processing Notice</span>
            <p>{errorMessage}</p>
          </div>
          <GlassButton
            type="button"
            size="sm"
            material="tinted"
            aria-label="Dismiss notice"
            onClick={() => setErrorMessage(null)}
            className="bg-rose-100 hover:bg-rose-200 dark:bg-rose-900/60 dark:hover:bg-rose-800 text-rose-600 dark:text-rose-200"
          >
            <X className="w-4 h-4" />
          </GlassButton>
        </div>
      )}

      {/* Main Workspace Card */}
      <div className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl p-6 sm:p-8 space-y-6 transition-colors">
        {/* STEP 1: UPLOAD AREA OR COMPACT FILE PREVIEW */}
        {!pdfBytes ? (
          <div
            id="ai-upload-area"
            data-upload-area="true"
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              setIsDragging(false);
            }}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer border border-dashed rounded-3xl p-8 sm:p-12 text-center transition-all group ${
              isDragging
                ? 'border-[#0071E3] dark:border-[#0A84FF] bg-[#0071E3]/5 dark:bg-[#0A84FF]/10 scale-[1.01]'
                : 'border-black/[0.16] dark:border-white/[0.16] hover:border-[#0071E3]/60 dark:hover:border-[#0A84FF]/50 bg-[#F5F5F7] dark:bg-[#141416] hover:bg-[#EFEFF2] dark:hover:bg-[#1A1A1D]'
            }`}
          >
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 border border-[#0071E3]/20 dark:border-[#0A84FF]/25 text-[#0071E3] dark:text-[#0A84FF] flex items-center justify-center group-hover:scale-105 transition-transform">
              <Upload className="w-8 h-8" />
            </div>

            <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white mb-1.5">
              Drop your PDF document here
            </h3>

            <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 max-w-md mx-auto leading-relaxed mb-6">
              or <span className="text-[#0071E3] dark:text-[#0A84FF] font-semibold underline">Browse Files</span> to analyze with TridentPDF AI
            </p>

            <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#1E8EFF] text-white font-semibold text-xs transition-all">
              <span>Select PDF Document</span>
            </div>

            <div className="mt-8 pt-6 border-t border-black/[0.08] dark:border-white/[0.08] flex items-center justify-center gap-4 text-[11px] text-slate-500 dark:text-zinc-500">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
                PDF text sent to AI services
              </span>
              <span>•</span>
              <span>Remote processing</span>
            </div>
          </div>
        ) : (
          /* COMPACT FILE PREVIEW */
          <div className="p-4 sm:p-5 rounded-2xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 text-[#0071E3] dark:text-[#0A84FF] border border-[#0071E3]/20 dark:border-[#0A84FF]/25 flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white truncate" title={fileName}>
                  {fileName}
                </h4>
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                  <span>{formatFileSize(fileSize)}</span>
                  <span>•</span>
                  <span>{totalPages} {totalPages === 1 ? 'Page' : 'Pages'}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
              <GlassButton
                type="button"
                size="sm"
                material="tinted"
                onClick={onOpenUploader || handleReset}
                className="bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 text-xs font-semibold"
                title="Switch document or select another file"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
                <span>Change File</span>
              </GlassButton>
            </div>
          </div>
        )}

        {/* TAB 1: AI SUMMARIZER */}
        {pdfBytes && activeTab === 'summarize' && (
          <div className="space-y-6 pt-2">
            {!summaryResult && !isSummarizing && (
              <div className="flex justify-center py-6">
                <GlassButton
                  type="button"
                  size="lg"
                  material="tinted"
                  onClick={() => handleSummarize()}
                  className="bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#1E8EFF] text-white font-semibold text-sm"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Generate Document Summary</span>
                </GlassButton>
              </div>
            )}

            {isSummarizing && (
              <div className="p-6 rounded-2xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] space-y-5 animate-pulse transition-colors">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <RefreshCw className="w-4 h-4 text-[#0071E3] dark:text-[#0A84FF] animate-spin shrink-0" />
                    <span className="text-xs font-semibold text-[#0071E3] dark:text-[#0A84FF]">Generating Executive Summary...</span>
                  </div>
                  <div className="flex gap-2">
                    <div className="h-7 bg-slate-200 dark:bg-zinc-800/80 rounded-xl w-16" />
                    <div className="h-7 bg-slate-200 dark:bg-zinc-800/80 rounded-xl w-24" />
                  </div>
                </div>
                <div className="space-y-2.5 pt-1">
                  <div className="h-4 bg-slate-200 dark:bg-zinc-800/90 rounded-md w-full" />
                  <div className="h-4 bg-slate-200 dark:bg-zinc-800/80 rounded-md w-11/12" />
                  <div className="h-4 bg-slate-200 dark:bg-zinc-800/70 rounded-md w-4/5" />
                </div>
                <div className="space-y-3 pt-2">
                  <div className="h-3.5 bg-slate-200 dark:bg-zinc-800 rounded-md w-40" />
                  <div className="h-9 bg-slate-100 dark:bg-zinc-900/80 rounded-xl w-full border border-black/[0.06] dark:border-white/[0.06]" />
                  <div className="h-9 bg-slate-100 dark:bg-zinc-900/80 rounded-xl w-full border border-black/[0.06] dark:border-white/[0.06]" />
                </div>
              </div>
            )}

            {summaryResult && (
              <div
                id="ai-summary-card"
                data-result-area="true"
                className="space-y-6 animate-in fade-in"
              >
                <div className="flex items-center justify-between border-b border-black/[0.08] dark:border-white/[0.08] pb-4">
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-[#0071E3] dark:text-[#0A84FF]" />
                    <span>Executive Summary</span>
                  </h3>
                  <div className="flex items-center gap-2">
                    <GlassButton
                      type="button"
                      size="sm"
                      material="tinted"
                      onClick={() => handleCopyText(summaryResult.summary)}
                      className="bg-black/[0.05] hover:bg-black/[0.08] dark:bg-white/[0.08] dark:hover:bg-white/[0.12] text-xs font-semibold text-slate-700 dark:text-zinc-200"
                    >
                      {isCopied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
                          <span className="text-emerald-600 dark:text-emerald-400">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </GlassButton>
                    <GlassButton
                      type="button"
                      size="sm"
                      material="tinted"
                      onClick={handleDownloadSummary}
                      className="bg-[#0071E3]/10 hover:bg-[#0071E3]/20 dark:bg-[#0A84FF]/15 dark:hover:bg-[#0A84FF]/25 text-xs font-semibold text-[#0071E3] dark:text-[#0A84FF]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download MD</span>
                    </GlassButton>
                  </div>
                </div>

                <div className="p-5 rounded-2xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] text-sm text-slate-800 dark:text-zinc-200 leading-relaxed whitespace-pre-wrap transition-colors">
                  {summaryResult.summary}
                </div>

                {summaryResult.keyPoints && summaryResult.keyPoints.length > 0 && (
                  <div className="space-y-3">
                    <h4 className="text-xs font-semibold text-[#0071E3] dark:text-[#0A84FF] uppercase tracking-wider flex items-center gap-1.5">
                      <ListFilter className="w-4 h-4" />
                      <span>Key Findings & Takeaways</span>
                    </h4>
                    <ul className="space-y-2">
                      {summaryResult.keyPoints.map((point, idx) => (
                        <li
                          key={idx}
                          className="p-3 rounded-xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] text-xs text-slate-700 dark:text-zinc-300 flex items-start gap-2.5 transition-colors"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-[#0071E3] dark:bg-[#0A84FF] mt-1.5 shrink-0" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: ASK AI (CHAT WITH PDF) */}
        {pdfBytes && activeTab === 'chat' && (
          <div className="space-y-4 pt-2">
            <div ref={chatContainerRef} className="h-96 rounded-2xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] p-4 overflow-y-auto space-y-4 transition-colors">
              {chatMessages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-4">
                  <div className="w-12 h-12 rounded-2xl bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 border border-[#0071E3]/20 dark:border-[#0A84FF]/25 text-[#0071E3] dark:text-[#0A84FF] flex items-center justify-center">
                    <Bot className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">Ask questions about this PDF</h4>
                    <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 max-w-sm">
                      Get direct answers, citation references, and context analysis for your document.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2 pt-2 max-w-md">
                    <GlassButton
                      type="button"
                      size="sm"
                      material="tinted"
                      onClick={() => handleSendMessage('What are the main key points of this document?')}
                      className="bg-black/[0.05] hover:bg-black/[0.08] dark:bg-white/[0.08] dark:hover:bg-white/[0.12] text-xs text-slate-700 dark:text-zinc-200"
                    >
                      💡 Key points overview
                    </GlassButton>
                    <GlassButton
                      type="button"
                      size="sm"
                      material="tinted"
                      onClick={() => handleSendMessage('Are there any critical dates or deadlines mentioned?')}
                      className="bg-black/[0.05] hover:bg-black/[0.08] dark:bg-white/[0.08] dark:hover:bg-white/[0.12] text-xs text-slate-700 dark:text-zinc-200"
                    >
                      📅 Critical dates & deadlines
                    </GlassButton>
                    <GlassButton
                      type="button"
                      size="sm"
                      material="tinted"
                      onClick={() => handleSendMessage('Summarize the main financial or contractual terms.')}
                      className="bg-black/[0.05] hover:bg-black/[0.08] dark:bg-white/[0.08] dark:hover:bg-white/[0.12] text-xs text-slate-700 dark:text-zinc-200"
                    >
                      📄 Contractual terms summary
                    </GlassButton>
                  </div>
                </div>
              ) : (
                chatMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex items-start gap-3 ${
                      msg.role === 'user' ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    {msg.role === 'assistant' && (
                      <div className="w-8 h-8 rounded-xl bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 border border-[#0071E3]/20 dark:border-[#0A84FF]/25 text-[#0071E3] dark:text-[#0A84FF] flex items-center justify-center shrink-0 mt-0.5">
                        <Bot className="w-4 h-4" />
                      </div>
                    )}

                    <div
                      className={`max-w-xl p-3.5 rounded-2xl text-xs leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-[#0071E3] dark:bg-[#0A84FF] text-white font-medium rounded-tr-xs'
                          : 'bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.08] text-slate-800 dark:text-zinc-200 rounded-tl-xs whitespace-pre-wrap'
                      }`}
                    >
                      {msg.content}
                      <span className="block text-[10px] opacity-60 text-right mt-1.5">
                        {msg.timestamp}
                      </span>
                    </div>

                    {msg.role === 'user' && (
                      <div className="w-8 h-8 rounded-xl bg-slate-200 dark:bg-zinc-800 border border-black/[0.08] dark:border-white/[0.10] text-slate-700 dark:text-zinc-300 flex items-center justify-center shrink-0 mt-0.5">
                        <User className="w-4 h-4" />
                      </div>
                    )}
                  </div>
                ))
              )}

              {isAsking && (
                <div className="flex items-start gap-3 justify-start animate-pulse">
                  <div className="w-8 h-8 rounded-xl bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 border border-[#0071E3]/20 dark:border-[#0A84FF]/25 flex items-center justify-center shrink-0 mt-0.5">
                    <Bot className="w-4 h-4 text-[#0071E3] dark:text-[#0A84FF]" />
                  </div>
                  <div className="w-full max-w-md p-4 rounded-2xl bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.08] space-y-2.5">
                    <div className="flex items-center gap-2">
                      <RefreshCw className="w-3 h-3 text-[#0071E3] dark:text-[#0A84FF] animate-spin" />
                      <span className="text-[11px] font-semibold text-[#0071E3] dark:text-[#0A84FF]">Thinking & analyzing context...</span>
                    </div>
                    <div className="h-3.5 bg-slate-200 dark:bg-zinc-800/80 rounded-md w-full" />
                    <div className="h-3.5 bg-slate-200 dark:bg-zinc-800/60 rounded-md w-4/5" />
                  </div>
                </div>
              )}
              <div ref={chatBottomRef} />
            </div>

            {/* Chat Input Box */}
            <div className="flex items-center gap-2">
              <GlassInput
                size="lg"
                material="tinted"
                clearable={false}
                disabled={isAsking}
                value={chatInput}
                onValueChange={setChatInput}
                onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                placeholder="Ask anything about this document..."
                className="flex-1 bg-black/[0.04] dark:bg-white/[0.06] text-slate-900 dark:text-zinc-100"
                inputClassName="text-xs font-medium text-slate-900 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500"
              />
              <GlassButton
                type="button"
                size="lg"
                material="tinted"
                disabled={isAsking || !chatInput.trim()}
                onClick={() => handleSendMessage()}
                className="bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#1E8EFF] text-white font-semibold text-xs"
              >
                <span>Send</span>
                <Send className="w-3.5 h-3.5" />
              </GlassButton>
            </div>
          </div>
        )}

        {/* TAB 3: TABLE & INVOICE EXTRACTOR */}
        {pdfBytes && activeTab === 'extract' && (
          <div className="space-y-6 pt-2">
            {!extractResult && !isExtracting && (
              <div className="flex justify-center py-6">
                <GlassButton
                  type="button"
                  size="lg"
                  material="tinted"
                  onClick={() => handleExtract()}
                  className="bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#1E8EFF] text-white font-semibold text-sm"
                >
                  <Table className="w-4 h-4" />
                  <span>Extract Structured Data & CSV</span>
                </GlassButton>
              </div>
            )}

            {isExtracting && (
              <div className="p-6 rounded-2xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] space-y-4 animate-pulse transition-colors">
                <div className="flex items-center gap-2">
                  <RefreshCw className="w-4 h-4 text-[#0071E3] dark:text-[#0A84FF] animate-spin shrink-0" />
                  <span className="text-xs font-semibold text-[#0071E3] dark:text-[#0A84FF]">Extracting Tables & Financial Data...</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="p-3 bg-slate-100 dark:bg-zinc-900/80 rounded-xl border border-black/[0.06] dark:border-white/[0.06] space-y-1.5">
                    <div className="h-2.5 bg-slate-200 dark:bg-zinc-800 rounded w-16" />
                    <div className="h-4 bg-slate-300 dark:bg-zinc-700/80 rounded w-24" />
                  </div>
                  <div className="p-3 bg-slate-100 dark:bg-zinc-900/80 rounded-xl border border-black/[0.06] dark:border-white/[0.06] space-y-1.5">
                    <div className="h-2.5 bg-slate-200 dark:bg-zinc-800 rounded w-16" />
                    <div className="h-4 bg-slate-300 dark:bg-zinc-700/80 rounded w-20" />
                  </div>
                  <div className="p-3 bg-slate-100 dark:bg-zinc-900/80 rounded-xl border border-black/[0.06] dark:border-white/[0.06] space-y-1.5">
                    <div className="h-2.5 bg-slate-200 dark:bg-zinc-800 rounded w-16" />
                    <div className="h-4 bg-slate-300 dark:bg-zinc-700/80 rounded w-28" />
                  </div>
                </div>
                <div className="h-24 bg-slate-100 dark:bg-zinc-900/60 rounded-xl border border-black/[0.06] dark:border-white/[0.06] w-full" />
              </div>
            )}

            {extractResult && (
              <div
                id="ai-extract-card"
                data-result-area="true"
                className="space-y-6 animate-in fade-in"
              >
                <div className="flex items-center justify-between border-b border-black/[0.08] dark:border-white/[0.08] pb-4">
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <Table className="w-5 h-5 text-[#0071E3] dark:text-[#0A84FF]" />
                    <span>Extracted Financial & Table Data</span>
                  </h3>

                  {extractResult.csv && (
                    <GlassButton
                      type="button"
                      size="sm"
                      material="tinted"
                      onClick={handleDownloadCsv}
                      className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download CSV</span>
                    </GlassButton>
                  )}
                </div>

                {extractResult.data?.extractedFields && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {Object.entries(extractResult.data.extractedFields).map(([key, value]) => (
                      <div key={key} className="p-3 bg-[#F5F5F7] dark:bg-[#141416] rounded-xl border border-black/[0.08] dark:border-white/[0.08] transition-colors">
                        <span className="text-[10px] font-semibold text-slate-500 dark:text-zinc-500 uppercase block">
                          {key}
                        </span>
                        <span className="text-xs font-semibold text-slate-900 dark:text-white block mt-0.5">
                          {String(value)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {extractResult.csv && (
                  <div className="p-4 rounded-2xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] space-y-2 transition-colors">
                    <span className="text-xs font-semibold text-slate-600 dark:text-zinc-400 block">CSV Preview</span>
                    <pre className="text-xs font-mono text-slate-800 dark:text-zinc-300 p-3 bg-white dark:bg-[#0D0D0F] border border-black/[0.08] dark:border-white/[0.08] rounded-xl overflow-x-auto leading-relaxed">
                      {extractResult.csv}
                    </pre>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: AI TRANSLATOR */}
        {pdfBytes && activeTab === 'translate' && (
          <div className="space-y-6 pt-2">
            <div className="p-4 rounded-2xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors">
              <div>
                <label className="text-xs font-semibold text-slate-900 dark:text-white block mb-0.5">Target Language</label>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400">Select target translation language</p>
              </div>

              <div className="flex items-center gap-2">
                <GlassSelect
                  label={<span className="sr-only">Target Language</span>}
                  value={selectedLanguage}
                  onValueChange={(val) => val && setSelectedLanguage(val)}
                  className="w-56"
                  options={[
                    { value: 'Spanish', label: 'Spanish (Español)' },
                    { value: 'French', label: 'French (Français)' },
                    { value: 'German', label: 'German (Deutsch)' },
                    { value: 'Japanese', label: 'Japanese (日本語)' },
                    { value: 'Hindi', label: 'Hindi (हिन्दी)' },
                    { value: 'Portuguese', label: 'Portuguese (Português)' },
                    { value: 'Italian', label: 'Italian (Italiano)' },
                    { value: 'Chinese', label: 'Chinese (中文)' },
                  ]}
                />

                <GlassButton
                  type="button"
                  size="lg"
                  material="tinted"
                  disabled={isTranslating}
                  onClick={handleTranslate}
                  className="bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#1E8EFF] text-white font-semibold text-xs"
                >
                  {isTranslating ? 'Translating...' : 'Translate'}
                </GlassButton>
              </div>
            </div>

            {isTranslating && (
              <div className="p-6 rounded-2xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] space-y-3.5 animate-pulse transition-colors">
                <div className="flex items-center gap-2">
                  <RefreshCw className="w-4 h-4 text-[#0071E3] dark:text-[#0A84FF] animate-spin shrink-0" />
                  <span className="text-xs font-semibold text-[#0071E3] dark:text-[#0A84FF]">Translating text to {selectedLanguage}...</span>
                </div>
                <div className="space-y-2 pt-1">
                  <div className="h-3.5 bg-slate-200 dark:bg-zinc-800/90 rounded w-full" />
                  <div className="h-3.5 bg-slate-200 dark:bg-zinc-800/80 rounded w-11/12" />
                  <div className="h-3.5 bg-slate-200 dark:bg-zinc-800/70 rounded w-4/5" />
                </div>
              </div>
            )}

            {translatedText && (
              <div
                id="ai-translate-card"
                data-result-area="true"
                className="space-y-4 animate-in fade-in"
              >
                <div className="flex items-center justify-between border-b border-black/[0.08] dark:border-white/[0.08] pb-3">
                  <h4 className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <Languages className="w-4 h-4 text-[#0071E3] dark:text-[#0A84FF]" />
                    <span>Translated Output ({selectedLanguage})</span>
                  </h4>

                  <GlassButton
                    type="button"
                    size="sm"
                    material="tinted"
                    onClick={() => handleCopyText(translatedText)}
                    className="bg-black/[0.05] hover:bg-black/[0.08] dark:bg-white/[0.08] dark:hover:bg-white/[0.12] text-xs font-semibold text-slate-700 dark:text-zinc-200"
                  >
                    {isCopied ? 'Copied!' : 'Copy Translation'}
                  </GlassButton>
                </div>

                <div className="p-5 rounded-2xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] text-sm text-slate-800 dark:text-zinc-200 leading-relaxed whitespace-pre-wrap max-h-96 overflow-y-auto transition-colors">
                  {translatedText}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 5: SMART PII DETECTION */}
        {pdfBytes && activeTab === 'redact' && (
          <div className="space-y-6 pt-2">
            {!isDetectingRedact && detectedPiiTerms.length === 0 && (
              <div className="flex justify-center py-6">
                <GlassButton
                  type="button"
                  size="lg"
                  material="tinted"
                  onClick={() => handleDetectRedact()}
                  className="bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#1E8EFF] text-white font-semibold text-sm"
                >
                  <EyeOff className="w-4 h-4" />
                  <span>Detect Sensitive PII Terms</span>
                </GlassButton>
              </div>
            )}

            {isDetectingRedact && (
              <div className="p-6 rounded-2xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] space-y-3.5 animate-pulse transition-colors">
                <div className="flex items-center gap-2">
                  <RefreshCw className="w-4 h-4 text-[#0071E3] dark:text-[#0A84FF] animate-spin shrink-0" />
                  <span className="text-xs font-semibold text-[#0071E3] dark:text-[#0A84FF]">Scanning document for sensitive PII & terms...</span>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <div className="h-8 bg-slate-200 dark:bg-zinc-800 rounded-xl w-24 border border-black/[0.06] dark:border-white/[0.06]" />
                  <div className="h-8 bg-slate-200 dark:bg-zinc-800 rounded-xl w-32 border border-black/[0.06] dark:border-white/[0.06]" />
                  <div className="h-8 bg-slate-200 dark:bg-zinc-800 rounded-xl w-28 border border-black/[0.06] dark:border-white/[0.06]" />
                </div>
              </div>
            )}

            {detectedPiiTerms.length > 0 && (
              <div
                id="ai-redact-card"
                data-result-area="true"
                className="space-y-4 animate-in fade-in"
              >
                <div className="flex items-center justify-between border-b border-black/[0.08] dark:border-white/[0.08] pb-3">
                  <h4 className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <EyeOff className="w-4 h-4 text-[#0071E3] dark:text-[#0A84FF]" />
                    <span>Detected Sensitive Terms ({detectedPiiTerms.length})</span>
                  </h4>

                  <GlassButton
                    type="button"
                    size="sm"
                    material="tinted"
                    onClick={() => onSwitchTool('redact')}
                    className="bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#1E8EFF] text-white font-semibold text-xs"
                  >
                    <span>Proceed to Redact Tool</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </GlassButton>
                </div>

                <div className="p-4 rounded-2xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.08] flex flex-wrap gap-2 transition-colors">
                  {detectedPiiTerms.map((term, idx) => (
                    <span
                      key={idx}
                      className="px-3 py-1.5 rounded-xl bg-black/[0.05] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.10] text-slate-800 dark:text-zinc-200 text-xs font-mono font-medium"
                    >
                      {term}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
