import React, { useState, useEffect, useRef } from 'react';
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 bg-white dark:bg-[#111118] rounded-2xl border border-slate-200 dark:border-zinc-800 shadow-xs dark:shadow-xl relative overflow-hidden transition-colors">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-purple-100 dark:bg-purple-950/80 border border-purple-200 dark:border-purple-800/80 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0 shadow-xs">
            <Sparkles className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                TridentPDF AI Document Assistant
              </h2>
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 border border-purple-300 dark:border-purple-800">
                TridentPDF AI Engine
              </span>
              {apiHealth && (
                <button
                  type="button"
                  onClick={() => checkAiHealth().then((res) => setApiHealth(res))}
                  className={`text-[10px] font-mono px-2 py-0.5 rounded-full border transition-all flex items-center gap-1 cursor-pointer ${
                    apiHealth.status === 'active'
                      ? 'bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                      : 'bg-amber-50 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-800'
                  }`}
                  title="Click to re-ping API Health metric"
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${apiHealth.status === 'active' ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
                  <span>API: {apiHealth.status === 'active' ? `Active (${apiHealth.latencyMs}ms)` : 'Connecting'}</span>
                </button>
              )}
              {usageStatus && (
                <span
                  className={`text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full border transition-all flex items-center gap-1 ${
                    usageStatus.isLimitReached
                      ? 'bg-rose-50 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-800'
                      : 'bg-indigo-50 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800'
                  }`}
                  title="Daily AI Request Limit"
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${usageStatus.isLimitReached ? 'bg-rose-500' : 'bg-indigo-500'}`} />
                  <span>Quota: {usageStatus.usedCount}/{usageStatus.limit} (24h)</span>
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              Summarize, query, translate, and extract PDF text. Requests send extracted text to our server and a configured AI provider (Groq or Google Gemini). Avoid submitting sensitive content; verify AI results.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onSwitchTool('home')}
          className="self-end sm:self-auto px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-zinc-900 hover:bg-slate-200 dark:hover:bg-zinc-800 border border-slate-200 dark:border-zinc-800 rounded-xl transition-colors cursor-pointer"
        >
          ← Back to Tools
        </button>
      </div>

      {/* Limit Reached Warning Banner */}
      {usageStatus?.isLimitReached && (
        <div className="p-4 bg-amber-50 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs rounded-2xl flex items-start gap-3 shadow-sm animate-in fade-in">
          <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-extrabold text-amber-950 dark:text-amber-100 block">Daily AI Usage Limit Reached</span>
            <p>Daily AI usage limit reached. Please try again after 24 hours.</p>
          </div>
        </div>
      )}

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-2 p-1.5 bg-slate-100 dark:bg-[#0e0e16] border border-slate-200 dark:border-zinc-800 rounded-2xl overflow-x-auto transition-colors">
        <button
          type="button"
          onClick={() => {
            setActiveTab('summarize');
            onSwitchTool('ai-summarize');
          }}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
            activeTab === 'summarize'
              ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
              : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-zinc-900'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>AI Summarizer</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('chat');
            onSwitchTool('ai-chat');
          }}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
            activeTab === 'chat'
              ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
              : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-zinc-900'
          }`}
        >
          <Bot className="w-3.5 h-3.5" />
          <span>Ask AI (Q&A)</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('extract');
            onSwitchTool('ai-extract');
          }}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
            activeTab === 'extract'
              ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
              : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-zinc-900'
          }`}
        >
          <Table className="w-3.5 h-3.5" />
          <span>Table & Invoice Extractor</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('translate');
            onSwitchTool('ai-translate');
          }}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
            activeTab === 'translate'
              ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
              : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-zinc-900'
          }`}
        >
          <Languages className="w-3.5 h-3.5" />
          <span>AI Translator</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('redact');
            onSwitchTool('ai-redact');
          }}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
            activeTab === 'redact'
              ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
              : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-zinc-900'
          }`}
        >
          <EyeOff className="w-3.5 h-3.5" />
          <span>Smart PII Detection</span>
        </button>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="p-4 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs rounded-2xl flex items-start gap-3 animate-in fade-in">
          <AlertTriangle className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0 mt-0.5" />
          <div className="flex-1 space-y-1">
            <span className="font-bold block">Processing Notice</span>
            <p>{errorMessage}</p>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-rose-500 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-200 cursor-pointer p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Workspace Card */}
      <div className="bg-white dark:bg-[#111118] border border-slate-200 dark:border-zinc-800 rounded-2xl p-6 sm:p-8 shadow-xs dark:shadow-xl space-y-6 transition-colors">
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
            className={`cursor-pointer border-2 border-dashed rounded-3xl p-8 sm:p-12 text-center transition-all group ${
              isDragging
                ? 'border-purple-400 bg-purple-50 dark:bg-purple-950/30 scale-[1.01]'
                : 'border-slate-300 dark:border-zinc-700/80 hover:border-purple-500/80 bg-slate-50 dark:bg-[#0d0d14] hover:bg-purple-50/20 dark:hover:bg-[#10101c]'
            }`}
          >
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-purple-100 dark:bg-purple-950/80 border border-purple-200 dark:border-purple-800/80 text-purple-600 dark:text-purple-400 flex items-center justify-center shadow-md group-hover:scale-110 transition-transform">
              <Upload className="w-8 h-8" />
            </div>

            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mb-1.5">
              Drop your PDF document here
            </h3>

            <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 max-w-md mx-auto leading-relaxed mb-6">
              or <span className="text-purple-600 dark:text-purple-400 font-bold underline">Browse Files</span> to analyze with TridentPDF AI
            </p>

            <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow-md shadow-purple-600/30 transition-all">
              <span>Select PDF Document</span>
            </div>

            <div className="mt-8 pt-6 border-t border-slate-200 dark:border-zinc-800/80 flex items-center justify-center gap-4 text-[11px] text-slate-500 dark:text-zinc-500">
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
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-[#0e0e16] border border-slate-200 dark:border-zinc-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-purple-100 dark:bg-purple-950 text-purple-600 dark:text-purple-400 border border-purple-200 dark:border-purple-800 flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate" title={fileName}>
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
              <button
                type="button"
                onClick={onOpenUploader || handleReset}
                className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/60 dark:hover:bg-rose-900/80 border border-rose-200 dark:border-rose-800/80 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer active:scale-95"
                title="Switch document or select another file"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
                <span>Change File</span>
              </button>
            </div>
          </div>
        )}

        {/* TAB 1: AI SUMMARIZER */}
        {pdfBytes && activeTab === 'summarize' && (
          <div className="space-y-6 pt-2">
            {!summaryResult && !isSummarizing && (
              <div className="text-center py-6">
                <button
                  type="button"
                  onClick={() => handleSummarize()}
                  className="py-3.5 px-8 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-extrabold text-sm shadow-xl shadow-purple-600/30 transition-all flex items-center gap-2 mx-auto cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Generate Document Summary</span>
                </button>
              </div>
            )}

            {isSummarizing && (
              <div className="p-6 rounded-2xl bg-purple-50/50 dark:bg-[#090912] border border-purple-200 dark:border-purple-800/40 space-y-5 animate-pulse transition-colors">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <RefreshCw className="w-4 h-4 text-purple-600 dark:text-purple-400 animate-spin shrink-0" />
                    <span className="text-xs font-bold text-purple-700 dark:text-purple-300">Generating Executive Summary...</span>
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
                  <div className="h-3.5 bg-purple-200 dark:bg-purple-950/60 rounded-md w-40" />
                  <div className="h-9 bg-slate-100 dark:bg-zinc-900/80 rounded-xl w-full border border-slate-200 dark:border-zinc-800/50" />
                  <div className="h-9 bg-slate-100 dark:bg-zinc-900/80 rounded-xl w-full border border-slate-200 dark:border-zinc-800/50" />
                </div>
              </div>
            )}

            {summaryResult && (
              <div
                id="ai-summary-card"
                data-result-area="true"
                className="space-y-6 animate-in fade-in"
              >
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-zinc-800 pb-4">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                    <span>Executive Summary</span>
                  </h3>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyText(summaryResult.summary)}
                      className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-xs font-semibold text-slate-700 dark:text-zinc-300 flex items-center gap-1.5 cursor-pointer transition-colors"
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
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadSummary}
                      className="px-3 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 dark:bg-purple-950 dark:hover:bg-purple-900 border border-purple-200 dark:border-purple-800 text-xs font-semibold text-purple-700 dark:text-purple-300 flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download MD</span>
                    </button>
                  </div>
                </div>

                <div className="p-5 rounded-2xl bg-slate-50 dark:bg-[#080810] border border-slate-200 dark:border-zinc-800 text-sm text-slate-800 dark:text-zinc-200 leading-relaxed whitespace-pre-wrap transition-colors">
                  {summaryResult.summary}
                </div>

                {summaryResult.keyPoints && summaryResult.keyPoints.length > 0 && (
                  <div className="space-y-3">
                    <h4 className="text-xs font-bold text-purple-600 dark:text-purple-400 uppercase tracking-wider flex items-center gap-1.5">
                      <ListFilter className="w-4 h-4" />
                      <span>Key Findings & Takeaways</span>
                    </h4>
                    <ul className="space-y-2">
                      {summaryResult.keyPoints.map((point, idx) => (
                        <li
                          key={idx}
                          className="p-3 rounded-xl bg-slate-50 dark:bg-[#0a0a12] border border-slate-200 dark:border-zinc-800/80 text-xs text-slate-700 dark:text-zinc-300 flex items-start gap-2.5 transition-colors"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-purple-500 dark:bg-purple-400 mt-1.5 shrink-0" />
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
            <div ref={chatContainerRef} className="h-96 rounded-2xl bg-slate-50 dark:bg-[#090912] border border-slate-200 dark:border-zinc-800 p-4 overflow-y-auto space-y-4 transition-colors">
              {chatMessages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-4">
                  <div className="w-12 h-12 rounded-2xl bg-purple-100 dark:bg-purple-950 border border-purple-200 dark:border-purple-800 text-purple-600 dark:text-purple-400 flex items-center justify-center shadow-xs">
                    <Bot className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">Ask questions about this PDF</h4>
                    <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 max-w-sm">
                      Get direct answers, citation references, and context analysis for your document.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2 pt-2 max-w-md">
                    <button
                      type="button"
                      onClick={() => handleSendMessage('What are the main key points of this document?')}
                      className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-slate-200 dark:border-zinc-800 text-xs text-slate-700 dark:text-zinc-300 cursor-pointer text-left shadow-xs transition-colors"
                    >
                      💡 Key points overview
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSendMessage('Are there any critical dates or deadlines mentioned?')}
                      className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-slate-200 dark:border-zinc-800 text-xs text-slate-700 dark:text-zinc-300 cursor-pointer text-left shadow-xs transition-colors"
                    >
                      📅 Critical dates & deadlines
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSendMessage('Summarize the main financial or contractual terms.')}
                      className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-slate-200 dark:border-zinc-800 text-xs text-slate-700 dark:text-zinc-300 cursor-pointer text-left shadow-xs transition-colors"
                    >
                      📄 Contractual terms summary
                    </button>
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
                      <div className="w-8 h-8 rounded-xl bg-purple-100 dark:bg-purple-950 border border-purple-200 dark:border-purple-800 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0 mt-0.5">
                        <Bot className="w-4 h-4" />
                      </div>
                    )}

                    <div
                      className={`max-w-xl p-3.5 rounded-2xl text-xs leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-purple-600 text-white font-medium rounded-tr-xs shadow-xs'
                          : 'bg-white dark:bg-[#11111c] border border-slate-200 dark:border-zinc-800 text-slate-800 dark:text-zinc-200 rounded-tl-xs whitespace-pre-wrap shadow-xs'
                      }`}
                    >
                      {msg.content}
                      <span className="block text-[10px] opacity-60 text-right mt-1.5">
                        {msg.timestamp}
                      </span>
                    </div>

                    {msg.role === 'user' && (
                      <div className="w-8 h-8 rounded-xl bg-slate-200 dark:bg-zinc-800 border border-slate-300 dark:border-zinc-700 text-slate-700 dark:text-zinc-300 flex items-center justify-center shrink-0 mt-0.5">
                        <User className="w-4 h-4" />
                      </div>
                    )}
                  </div>
                ))
              )}

              {isAsking && (
                <div className="flex items-start gap-3 justify-start animate-pulse">
                  <div className="w-8 h-8 rounded-xl bg-purple-100 dark:bg-purple-950/80 border border-purple-200 dark:border-purple-800/60 flex items-center justify-center shrink-0 mt-0.5">
                    <Bot className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                  </div>
                  <div className="w-full max-w-md p-4 rounded-2xl bg-white dark:bg-[#11111c] border border-slate-200 dark:border-zinc-800 space-y-2.5 shadow-xs">
                    <div className="flex items-center gap-2">
                      <RefreshCw className="w-3 h-3 text-purple-600 dark:text-purple-400 animate-spin" />
                      <span className="text-[11px] font-bold text-purple-700 dark:text-purple-300">Thinking & analyzing context...</span>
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
              <input
                type="text"
                disabled={isAsking}
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                placeholder="Ask anything about this document..."
                className="flex-1 bg-slate-50 dark:bg-[#090910] text-slate-900 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 border border-slate-200 dark:border-zinc-800 rounded-2xl px-4 py-3 text-xs font-medium focus:outline-none focus:border-purple-500 disabled:opacity-50 transition-colors"
              />
              <button
                type="button"
                disabled={isAsking || !chatInput.trim()}
                onClick={() => handleSendMessage()}
                className="py-3 px-5 rounded-2xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow-lg shadow-purple-600/30 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <span>Send</span>
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* TAB 3: TABLE & INVOICE EXTRACTOR */}
        {pdfBytes && activeTab === 'extract' && (
          <div className="space-y-6 pt-2">
            {!extractResult && !isExtracting && (
              <div className="text-center py-6">
                <button
                  type="button"
                  onClick={() => handleExtract()}
                  className="py-3.5 px-8 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-extrabold text-sm shadow-xl shadow-purple-600/30 transition-all flex items-center gap-2 mx-auto cursor-pointer"
                >
                  <Table className="w-4 h-4" />
                  <span>Extract Structured Data & CSV</span>
                </button>
              </div>
            )}

            {isExtracting && (
              <div className="p-6 rounded-2xl bg-purple-50/50 dark:bg-[#090912] border border-purple-200 dark:border-purple-800/40 space-y-4 animate-pulse transition-colors">
                <div className="flex items-center gap-2">
                  <RefreshCw className="w-4 h-4 text-purple-600 dark:text-purple-400 animate-spin shrink-0" />
                  <span className="text-xs font-bold text-purple-700 dark:text-purple-300">Extracting Tables & Financial Data...</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="p-3 bg-slate-100 dark:bg-zinc-900/80 rounded-xl border border-slate-200 dark:border-zinc-800/60 space-y-1.5">
                    <div className="h-2.5 bg-slate-200 dark:bg-zinc-800 rounded w-16" />
                    <div className="h-4 bg-slate-300 dark:bg-zinc-700/80 rounded w-24" />
                  </div>
                  <div className="p-3 bg-slate-100 dark:bg-zinc-900/80 rounded-xl border border-slate-200 dark:border-zinc-800/60 space-y-1.5">
                    <div className="h-2.5 bg-slate-200 dark:bg-zinc-800 rounded w-16" />
                    <div className="h-4 bg-slate-300 dark:bg-zinc-700/80 rounded w-20" />
                  </div>
                  <div className="p-3 bg-slate-100 dark:bg-zinc-900/80 rounded-xl border border-slate-200 dark:border-zinc-800/60 space-y-1.5">
                    <div className="h-2.5 bg-slate-200 dark:bg-zinc-800 rounded w-16" />
                    <div className="h-4 bg-slate-300 dark:bg-zinc-700/80 rounded w-28" />
                  </div>
                </div>
                <div className="h-24 bg-slate-100 dark:bg-zinc-900/60 rounded-xl border border-slate-200 dark:border-zinc-800/50 w-full" />
              </div>
            )}

            {extractResult && (
              <div
                id="ai-extract-card"
                data-result-area="true"
                className="space-y-6 animate-in fade-in"
              >
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-zinc-800 pb-4">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Table className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                    <span>Extracted Financial & Table Data</span>
                  </h3>

                  {extractResult.csv && (
                    <button
                      type="button"
                      onClick={handleDownloadCsv}
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-extrabold text-xs shadow-md shadow-emerald-500/20 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download CSV</span>
                    </button>
                  )}
                </div>

                {extractResult.data?.extractedFields && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {Object.entries(extractResult.data.extractedFields).map(([key, value]) => (
                      <div key={key} className="p-3 bg-slate-50 dark:bg-[#080810] rounded-xl border border-slate-200 dark:border-zinc-800 transition-colors">
                        <span className="text-[10px] font-semibold text-slate-500 dark:text-zinc-500 uppercase block">
                          {key}
                        </span>
                        <span className="text-xs font-bold text-slate-900 dark:text-white block mt-0.5">
                          {String(value)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {extractResult.csv && (
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#080810] border border-slate-200 dark:border-zinc-800 space-y-2 transition-colors">
                    <span className="text-xs font-bold text-slate-600 dark:text-zinc-400 block">CSV Preview</span>
                    <pre className="text-xs font-mono text-slate-800 dark:text-zinc-300 p-3 bg-white dark:bg-[#040408] border border-slate-200 dark:border-zinc-800 rounded-xl overflow-x-auto leading-relaxed">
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
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#0a0a10] border border-slate-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors">
              <div>
                <label className="text-xs font-bold text-slate-900 dark:text-white block mb-0.5">Target Language</label>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400">Select target translation language</p>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={selectedLanguage}
                  onChange={(e) => setSelectedLanguage(e.target.value)}
                  className="bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-purple-500"
                >
                  <option value="Spanish" className="bg-white dark:bg-zinc-900 text-slate-900 dark:text-white">Spanish (Español)</option>
                  <option value="French" className="bg-white dark:bg-zinc-900 text-slate-900 dark:text-white">French (Français)</option>
                  <option value="German" className="bg-white dark:bg-zinc-900 text-slate-900 dark:text-white">German (Deutsch)</option>
                  <option value="Japanese" className="bg-white dark:bg-zinc-900 text-slate-900 dark:text-white">Japanese (日本語)</option>
                  <option value="Hindi" className="bg-white dark:bg-zinc-900 text-slate-900 dark:text-white">Hindi (हिन्दी)</option>
                  <option value="Portuguese" className="bg-white dark:bg-zinc-900 text-slate-900 dark:text-white">Portuguese (Português)</option>
                  <option value="Italian" className="bg-white dark:bg-zinc-900 text-slate-900 dark:text-white">Italian (Italiano)</option>
                  <option value="Chinese" className="bg-white dark:bg-zinc-900 text-slate-900 dark:text-white">Chinese (中文)</option>
                </select>

                <button
                  type="button"
                  disabled={isTranslating}
                  onClick={handleTranslate}
                  className="py-2 px-5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow-md cursor-pointer disabled:opacity-50"
                >
                  {isTranslating ? 'Translating...' : 'Translate'}
                </button>
              </div>
            </div>

            {isTranslating && (
              <div className="p-6 rounded-2xl bg-purple-50/50 dark:bg-[#090912] border border-purple-200 dark:border-purple-800/40 space-y-3.5 animate-pulse transition-colors">
                <div className="flex items-center gap-2">
                  <RefreshCw className="w-4 h-4 text-purple-600 dark:text-purple-400 animate-spin shrink-0" />
                  <span className="text-xs font-bold text-purple-700 dark:text-purple-300">Translating text to {selectedLanguage}...</span>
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
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-zinc-800 pb-3">
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Languages className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                    <span>Translated Output ({selectedLanguage})</span>
                  </h4>

                  <button
                    type="button"
                    onClick={() => handleCopyText(translatedText)}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-xs font-semibold text-slate-700 dark:text-zinc-300 flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    {isCopied ? 'Copied!' : 'Copy Translation'}
                  </button>
                </div>

                <div className="p-5 rounded-2xl bg-slate-50 dark:bg-[#080810] border border-slate-200 dark:border-zinc-800 text-sm text-slate-800 dark:text-zinc-200 leading-relaxed whitespace-pre-wrap max-h-96 overflow-y-auto transition-colors">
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
              <div className="text-center py-6">
                <button
                  type="button"
                  onClick={() => handleDetectRedact()}
                  className="py-3.5 px-8 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-extrabold text-sm shadow-xl shadow-purple-600/30 transition-all flex items-center gap-2 mx-auto cursor-pointer"
                >
                  <EyeOff className="w-4 h-4" />
                  <span>Detect Sensitive PII Terms</span>
                </button>
              </div>
            )}

            {isDetectingRedact && (
              <div className="p-6 rounded-2xl bg-purple-50/50 dark:bg-[#090912] border border-purple-200 dark:border-purple-800/40 space-y-3.5 animate-pulse transition-colors">
                <div className="flex items-center gap-2">
                  <RefreshCw className="w-4 h-4 text-purple-600 dark:text-purple-400 animate-spin shrink-0" />
                  <span className="text-xs font-bold text-purple-700 dark:text-purple-300">Scanning document for sensitive PII & terms...</span>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <div className="h-8 bg-purple-100 dark:bg-purple-950/60 rounded-xl w-24 border border-purple-200 dark:border-purple-800/40" />
                  <div className="h-8 bg-purple-100 dark:bg-purple-950/60 rounded-xl w-32 border border-purple-200 dark:border-purple-800/40" />
                  <div className="h-8 bg-purple-100 dark:bg-purple-950/60 rounded-xl w-28 border border-purple-200 dark:border-purple-800/40" />
                </div>
              </div>
            )}

            {detectedPiiTerms.length > 0 && (
              <div
                id="ai-redact-card"
                data-result-area="true"
                className="space-y-4 animate-in fade-in"
              >
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-zinc-800 pb-3">
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <EyeOff className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                    <span>Detected Sensitive Terms ({detectedPiiTerms.length})</span>
                  </h4>

                  <button
                    type="button"
                    onClick={() => onSwitchTool('redact')}
                    className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-extrabold text-xs shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Proceed to Redact Tool</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#080810] border border-slate-200 dark:border-zinc-800 flex flex-wrap gap-2 transition-colors">
                  {detectedPiiTerms.map((term, idx) => (
                    <span
                      key={idx}
                      className="px-3 py-1.5 rounded-xl bg-purple-100 dark:bg-purple-950/80 border border-purple-200 dark:border-purple-800 text-purple-800 dark:text-purple-200 text-xs font-mono font-medium"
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
