import React, { useState, useRef, useEffect } from 'react';
import { GlassButton, GlassTabs } from '@/components/liquid-glass';
import { GlassInput } from '@/components/liquid-glass/glass-input';
import {
  FileText,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Download,
  X,
  Copy,
  Check,
  Image as ImageIcon,
  Table as TableIcon,
  Layers,
  Sparkles,
  ArrowRight,
  Eye,
  FileCode,
  ScanText,
  Archive,
  Grid,
  List,
  Sliders,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import {
  AppTool,
  ExtractedImageItem,
  ExtractedTableItem,
  ExtractMode,
  TextExportFormat,
} from '../types';
import { formatFileSize, triggerBlobDownload, triggerFileDownload, safeCloneBytes, isPdfFileOrBlob } from '../utils/pdfHelper';
import {
  createImagesZip,
  createTablesZip,
  extractImagesFromPdf,
  extractTablesFromPdf,
  extractTextFromPdf,
  parsePageRange,
} from '../utils/extractEngine';
import * as pdfjsLib from 'pdfjs-dist';
import { setActiveDocument, getActiveDocument } from '../utils/activeDocumentStore';
import { revealElement, scrollToUploadArea } from '../utils/scrollHelper';

interface PdfExtractToolProps {
  initialPdfBytes?: Uint8Array;
  initialDocName?: string;
  onSwitchTool: (tool: AppTool) => void;
  onOpenUploader?: () => void;
  onLoadGlobalDocument?: (bytes: Uint8Array, name: string) => void;
}

export const PdfExtractTool: React.FC<PdfExtractToolProps> = ({
  initialPdfBytes,
  initialDocName,
  onSwitchTool,
  onOpenUploader,
  onLoadGlobalDocument,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Document State
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [docName, setDocName] = useState<string>('document.pdf');
  const [docFileSize, setDocFileSize] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
  const [isLoadingDoc, setIsLoadingDoc] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Extraction Mode: 'text' | 'images' | 'tables'
  const [extractMode, setExtractMode] = useState<ExtractMode>('text');

  // Page Range
  const [pageRangeType, setPageRangeType] = useState<'all' | 'custom'>('all');
  const [customRangeStr, setCustomRangeStr] = useState<string>('');

  // Processing State
  const [isExtracting, setIsExtracting] = useState<boolean>(false);
  const [hasExtracted, setHasExtracted] = useState<boolean>(false);

  // Reveal result area when extraction completes
  useEffect(() => {
    if (hasExtracted) {
      revealElement('#extract-result-area', { offset: 80, onlyIfNotVisible: false, focus: true });
    }
  }, [hasExtracted]);

  // Text Extraction State
  const [textFormat, setTextFormat] = useState<TextExportFormat>('txt');
  const [extractedRawText, setExtractedRawText] = useState<string>('');
  const [extractedMarkdown, setExtractedMarkdown] = useState<string>('');
  const [textStats, setTextStats] = useState<{ chars: number; words: number }>({ chars: 0, words: 0 });
  const [scannedPagesDetected, setScannedPagesDetected] = useState<number>(0);
  const [copiedText, setCopiedText] = useState<boolean>(false);

  // Image Extraction State
  const [extractedImages, setExtractedImages] = useState<ExtractedImageItem[]>([]);
  const [selectedImageIds, setSelectedImageIds] = useState<Set<string>>(new Set());

  // Table Extraction State
  const [extractedTables, setExtractedTables] = useState<ExtractedTableItem[]>([]);

  // Load document
  const loadDocument = async (bytes: Uint8Array, name: string, notifyGlobal = true) => {
    setIsLoadingDoc(true);
    setErrorMessage(null);
    setHasExtracted(false);
    setExtractedRawText('');
    setExtractedMarkdown('');
    setExtractedImages([]);
    setSelectedImageIds(new Set());
    setExtractedTables([]);
    setScannedPagesDetected(0);

    try {
      const pristine = safeCloneBytes(bytes);
      const loadingTask = pdfjsLib.getDocument({ isEvalSupported: false, data: safeCloneBytes(pristine) });
      const pdf = await loadingTask.promise;

      setPdfBytes(safeCloneBytes(pristine));
      setDocName(name);
      setDocFileSize(bytes.byteLength);
      setTotalPages(pdf.numPages);
      setCustomRangeStr(`1-${pdf.numPages}`);

      if (notifyGlobal) {
        if (onLoadGlobalDocument) {
          onLoadGlobalDocument(safeCloneBytes(pristine), name);
        } else {
          setActiveDocument(
            {
              name,
              type: 'pdf',
              pdfBytes: safeCloneBytes(pristine),
              totalPages: pdf.numPages,
              fileSize: bytes.byteLength,
            },
            []
          );
        }
      }
    } catch (err: any) {
      console.error('Failed to open PDF for extraction:', err);
      setErrorMessage(
        `Failed to open PDF: ${err?.message || 'Unsupported or password-protected document.'}`
      );
    } finally {
      setIsLoadingDoc(false);
    }
  };

  const prevInitialPdfBytesRef = useRef<Uint8Array | undefined>(initialPdfBytes);

  // Preload initial document or sync from global active store
  useEffect(() => {
    if (initialPdfBytes && initialDocName) {
      if (!pdfBytes || docName !== initialDocName) {
        loadDocument(initialPdfBytes, initialDocName, false);
      }
    } else if (prevInitialPdfBytesRef.current && !initialPdfBytes) {
      setPdfBytes(null);
      setDocName('');
      setDocFileSize(0);
      setExtractedRawText('');
      setExtractedMarkdown('');
      setExtractedImages([]);
      setHasExtracted(false);
    }
    prevInitialPdfBytesRef.current = initialPdfBytes;
  }, [initialPdfBytes, initialDocName]);

  // Execute extraction based on active mode
  const handleRunExtraction = async () => {
    if (!pdfBytes) return;

    setIsExtracting(true);
    setErrorMessage(null);
    setHasExtracted(false);

    try {
      const pagesToProcess =
        pageRangeType === 'all'
          ? Array.from({ length: totalPages }, (_, i) => i + 1)
          : parsePageRange(customRangeStr, totalPages);

      if (extractMode === 'text') {
        const result = await extractTextFromPdf(pdfBytes, pagesToProcess);
        setExtractedRawText(result.rawText);
        setExtractedMarkdown(result.markdown);
        setTextStats({ chars: result.charCount, words: result.wordCount });
        setScannedPagesDetected(result.scannedPagesCount);
        setHasExtracted(true);
      } else if (extractMode === 'images') {
        const images = await extractImagesFromPdf(pdfBytes, pagesToProcess);
        setExtractedImages(images);
        setSelectedImageIds(new Set(images.map((img) => img.id)));
        setHasExtracted(true);
      } else if (extractMode === 'tables') {
        const tables = await extractTablesFromPdf(pdfBytes, pagesToProcess);
        setExtractedTables(tables);
        setHasExtracted(true);
      }
      revealElement('#extract-result-area', { offset: 80, onlyIfNotVisible: true, focus: true });

      try {
        confetti({
          particleCount: 45,
          spread: 60,
          origin: { y: 0.7 },
          colors: ['#06b6d4', '#10b981', '#3b82f6'],
        });
      } catch {}
    } catch (err: any) {
      console.error('Extraction failed:', err);
      setErrorMessage(`Extraction failed: ${err?.message || 'Error parsing document streams.'}`);
    } finally {
      setIsExtracting(false);
    }
  };

  // Copy text to clipboard
  const handleCopyText = async () => {
    const textToCopy = textFormat === 'txt' ? extractedRawText : extractedMarkdown;
    if (!textToCopy) return;

    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2000);
    } catch {
      // Fallback
      const textarea = document.createElement('textarea');
      textarea.value = textToCopy;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2000);
    }
  };

  // Download Text / Markdown
  const handleDownloadText = () => {
    const isMd = textFormat === 'md';
    const content = isMd ? extractedMarkdown : extractedRawText;
    const ext = isMd ? 'md' : 'txt';
    const mime = isMd ? 'text/markdown' : 'text/plain';
    const cleanName = docName.replace(/\.pdf$/i, '');
    const filename = `${cleanName}.${ext}`;

    const blob = new Blob([content], { type: `${mime};charset=utf-8` });
    triggerBlobDownload(blob, filename);
  };

  // Toggle image selection
  const handleToggleImage = (id: string) => {
    setSelectedImageIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAllImages = () => {
    if (selectedImageIds.size === extractedImages.length) {
      setSelectedImageIds(new Set());
    } else {
      setSelectedImageIds(new Set(extractedImages.map((i) => i.id)));
    }
  };

  // Download single image
  const handleDownloadSingleImage = (image: ExtractedImageItem) => {
    triggerFileDownload(image.bytes, image.name, 'image/png');
  };

  // Download selected / all images as ZIP
  const handleDownloadImagesZip = async () => {
    const targets = extractedImages.filter((img) => selectedImageIds.has(img.id));
    if (targets.length === 0) return;

    if (targets.length === 1) {
      handleDownloadSingleImage(targets[0]);
      return;
    }

    setIsExtracting(true);
    try {
      const zipBytes = await createImagesZip(targets, docName);
      const cleanName = docName.replace(/\.pdf$/i, '');
      triggerFileDownload(zipBytes, `${cleanName}-images.zip`, 'application/zip');
    } catch (err: any) {
      setErrorMessage(`ZIP bundling failed: ${err?.message}`);
    } finally {
      setIsExtracting(false);
    }
  };

  // Download single table CSV
  const handleDownloadTableCsv = (table: ExtractedTableItem, idx: number) => {
    const cleanName = docName.replace(/\.pdf$/i, '');
    const blob = new Blob([table.csvContent], { type: 'text/csv;charset=utf-8' });
    triggerBlobDownload(blob, `${cleanName}-table-p${table.pageNumber}-${idx + 1}.csv`);
  };

  // Download all tables as ZIP
  const handleDownloadAllTablesZip = async () => {
    if (extractedTables.length === 0) return;
    if (extractedTables.length === 1) {
      handleDownloadTableCsv(extractedTables[0], 0);
      return;
    }

    setIsExtracting(true);
    try {
      const zipBytes = await createTablesZip(extractedTables, docName);
      const cleanName = docName.replace(/\.pdf$/i, '');
      triggerFileDownload(zipBytes, `${cleanName}-tables.zip`, 'application/zip');
    } catch (err: any) {
      setErrorMessage(`Tables ZIP bundling failed: ${err?.message}`);
    } finally {
      setIsExtracting(false);
    }
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files[0]) {
            const file = e.target.files[0];
            file.arrayBuffer().then((buf) => {
              loadDocument(new Uint8Array(buf), file.name, true);
            });
          }
        }}
      />

      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 xs:p-5 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.08] dark:border-white/[0.10]">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#0A84FF]/12 border border-[#0A84FF]/20 text-[#0A84FF] flex items-center justify-center shrink-0">
            <Archive className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] tracking-tight">
                PDF Extractor
              </h2>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.06] text-zinc-600 dark:text-[#AEAEB2] border border-black/[0.08] dark:border-white/[0.08]">
                Text • Images • Tables
              </span>
            </div>
            <p className="text-xs text-[#6E6E73] dark:text-[#98989D] mt-0.5">
              Extract text, images and tables from your PDF.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto w-full sm:w-auto justify-between sm:justify-end">
          {pdfBytes && (
            <>
              <GlassButton
                type="button"
                size="sm"
                material="tinted"
                onClick={onOpenUploader || (() => {
                  setPdfBytes(null);
                  setDocName('');
                  setDocFileSize(0);
                  setExtractedRawText('');
                  setExtractedMarkdown('');
                  setExtractedImages([]);
                  setExtractedTables([]);
                  setHasExtracted(false);
                  scrollToUploadArea();
                })}
                className="text-xs font-semibold text-rose-400 hover:text-rose-300 bg-rose-500/12 hover:bg-rose-500/20"
                title="Switch document or select another file"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                <span>Change<span className="hidden xs:inline"> File</span></span>
              </GlassButton>
              <GlassButton
                type="button"
                size="sm"
                material="tinted"
                onClick={() => fileInputRef.current?.click()}
                className="text-xs font-semibold text-[#F5F5F7] bg-white/[0.08] hover:bg-white/[0.14]"
              >
                Replace<span className="hidden xs:inline"> PDF</span>
              </GlassButton>
            </>
          )}

          <GlassButton
            type="button"
            size="sm"
            material="tinted"
            onClick={() => onSwitchTool('home')}
            className="text-xs font-semibold text-[#AEAEB2] hover:text-[#F5F5F7] bg-white/[0.08] hover:bg-white/[0.14]"
          >
            ← Back<span className="hidden xs:inline"> to Tools</span>
          </GlassButton>
        </div>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="p-4 bg-rose-500/10 border border-rose-500/25 text-rose-200 text-xs rounded-2xl flex items-start gap-3 animate-in fade-in">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div className="flex-1 space-y-1">
            <span className="font-semibold block text-[#F5F5F7]">Extraction Notice</span>
            <p className="text-rose-200/90">{errorMessage}</p>
          </div>
          <GlassButton
            type="button"
            size="sm"
            material="tinted"
            aria-label="Dismiss error"
            onClick={() => setErrorMessage(null)}
            className="bg-rose-500/15 hover:bg-rose-500/25 text-rose-300"
          >
            <X className="w-4 h-4" />
          </GlassButton>
        </div>
      )}

      {/* UPLOAD VIEW (WHEN NO PDF LOADED) */}
      {!pdfBytes && (
        <div data-upload-area="true" className="bg-[#1C1C1E] border border-white/[0.10] rounded-2xl p-4 xs:p-6 sm:p-8 space-y-6">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingFile(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              setIsDraggingFile(false);
            }}
            onDrop={async (e) => {
              e.preventDefault();
              setIsDraggingFile(false);
              if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                const file = e.dataTransfer.files[0];
                if (await isPdfFileOrBlob(file)) {
                  try {
                    const buf = await file.arrayBuffer();
                    loadDocument(new Uint8Array(buf), file.name);
                  } catch (err: any) {
                    setErrorMessage(err?.message || 'Failed to read document.');
                  }
                } else {
                  setErrorMessage('Invalid file format. Please upload a valid PDF document.');
                }
              }
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer border border-dashed rounded-2xl p-6 xs:p-8 sm:p-10 text-center transition-colors group min-h-[200px] xs:min-h-[220px] flex flex-col items-center justify-center ${
              isDraggingFile
                ? 'border-[#0A84FF] bg-[#0A84FF]/10'
                : 'border-white/[0.16] hover:border-[#0A84FF]/60 bg-[#141416] hover:bg-white/[0.03]'
            }`}
          >
            <div className="w-12 h-12 mb-3 rounded-2xl bg-[#0A84FF]/12 border border-[#0A84FF]/20 text-[#0A84FF] flex items-center justify-center group-hover:scale-105 transition-transform">
              <Archive className="w-6 h-6" />
            </div>
            <span className="text-sm font-semibold text-[#F5F5F7] mb-1">
              Drop PDF here or Browse Files
            </span>
            <span className="text-xs text-[#98989D] max-w-sm">
              Upload any PDF to extract clean structured text, embedded images, and data tables.
            </span>
          </div>
        </div>
      )}

      {/* EXTRACTION WORKSPACE (WHEN DOCUMENT LOADED) */}
      {pdfBytes && (
        <div className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl p-4 xs:p-5 sm:p-6 space-y-6">
          {/* Top Document Summary & Extraction Type Selector */}
          <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-black/[0.03] dark:bg-[#141416] border border-black/[0.06] dark:border-white/[0.08]">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#0071E3]/12 dark:bg-[#0A84FF]/12 text-[#0071E3] dark:text-[#0A84FF] border border-[#0071E3]/20 dark:border-[#0A84FF]/20 flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <span className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate block max-w-[130px] xs:max-w-[200px] sm:max-w-[280px]" title={docName}>
                  {docName}
                </span>
                <span className="text-[11px] text-[#6E6E73] dark:text-[#98989D] font-mono tabular-nums block">
                  {formatFileSize(docFileSize)} • {totalPages} Page(s)
                </span>
              </div>
            </div>

            {/* Segmented Mode Selector: [ Text ] [ Images ] [ Tables ] */}
            <GlassTabs<ExtractMode>
              aria-label="Extraction mode"
              size="sm"
              value={extractMode}
              onValueChange={(mode) => {
                setExtractMode(mode);
                setHasExtracted(false);
              }}
              highlightClassName="bg-[#0071E3] dark:bg-[#0A84FF] text-white"
              options={[
                { value: 'text', label: 'Text', icon: <FileText className="w-3.5 h-3.5" /> },
                { value: 'images', label: 'Images', icon: <ImageIcon className="w-3.5 h-3.5" /> },
                { value: 'tables', label: 'Tables', icon: <TableIcon className="w-3.5 h-3.5" /> },
              ]}
            />
          </div>

          {/* Page Range & Controls Configuration Panel */}
          <div className="p-4 rounded-xl bg-black/[0.03] dark:bg-[#141416] border border-black/[0.06] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-semibold text-[#6E6E73] dark:text-[#AEAEB2]">Page Range:</span>
              <GlassTabs<'all' | 'custom'>
                aria-label="Page range selection"
                size="sm"
                value={pageRangeType}
                onValueChange={setPageRangeType}
                highlightClassName="bg-white dark:bg-white/[0.14] text-[#1D1D1F] dark:text-[#F5F5F7] shadow-xs"
                options={[
                  { value: 'all', label: `All Pages (${totalPages})` },
                  { value: 'custom', label: 'Custom Range' },
                ]}
              />

              {pageRangeType === 'custom' && (
                <GlassInput
                  size="sm"
                  material="tinted"
                  clearable={false}
                  value={customRangeStr}
                  onValueChange={setCustomRangeStr}
                  placeholder="e.g. 1-5, 8"
                  className="w-32 bg-white dark:bg-[#0D0D0F] border border-black/[0.08] dark:border-white/[0.10] text-[#1D1D1F] dark:text-[#F5F5F7]"
                  inputClassName="font-mono text-xs text-[#1D1D1F] dark:text-[#F5F5F7] tabular-nums"
                />
              )}
            </div>

            {/* Mode-Specific Quick Filters */}
            {extractMode === 'text' && (
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[#6E6E73] dark:text-[#AEAEB2]">Format:</span>
                <GlassTabs<TextExportFormat>
                  aria-label="Text export format"
                  size="sm"
                  value={textFormat}
                  onValueChange={setTextFormat}
                  highlightClassName="bg-[#0071E3] dark:bg-[#0A84FF] text-white"
                  options={[
                    { value: 'txt', label: 'TXT' },
                    { value: 'md', label: 'Markdown' },
                  ]}
                />
              </div>
            )}

            {/* Run Extraction Button */}
            <GlassButton
              type="button"
              size="md"
              material="tinted"
              disabled={isExtracting}
              onClick={handleRunExtraction}
              className="bg-[#0A84FF] hover:bg-[#1E8EFF] text-white font-semibold text-xs"
            >
              {isExtracting ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>
                Extract {extractMode === 'text' ? 'Text' : extractMode === 'images' ? 'Images' : 'Tables'} →
              </span>
            </GlassButton>
          </div>

          {/* OCR FALLBACK PROMPT IF SCANNED PAGES DETECTED */}
          {scannedPagesDetected > 0 && (
            <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs text-amber-200 animate-in fade-in">
              <div className="flex items-center gap-2.5">
                <ScanText className="w-5 h-5 text-amber-400 shrink-0" />
                <span>
                  <strong className="font-semibold text-amber-300">Notice:</strong> {scannedPagesDetected} page(s) contain scanned or image-only content with no selectable text.
                </span>
              </div>

              <GlassButton
                type="button"
                size="sm"
                material="tinted"
                onClick={() => onSwitchTool('ocr')}
                className="bg-amber-500 hover:bg-amber-400 text-black font-semibold text-xs"
              >
                <ScanText className="w-3.5 h-3.5" />
                <span>Run OCR Tool →</span>
              </GlassButton>
            </div>
          )}

          {/* ========================================================= */}
          {/* TEXT EXTRACTION RESULTS & PREVIEW */}
          {/* ========================================================= */}
          {extractMode === 'text' && hasExtracted && (
            <div
              id="extract-result-area"
              data-result-area="true"
              className="space-y-4 animate-in fade-in"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-white/[0.08]">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span className="text-xs font-semibold text-[#F5F5F7] tabular-nums">
                    Text Extraction Complete ({textStats.words.toLocaleString()} words, {textStats.chars.toLocaleString()} chars)
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <GlassButton
                    type="button"
                    size="sm"
                    material="tinted"
                    onClick={handleCopyText}
                    className="bg-white/[0.08] hover:bg-white/[0.14] text-[#F5F5F7] text-xs font-semibold"
                  >
                    {copiedText ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedText ? 'Copied!' : 'Copy Text'}</span>
                  </GlassButton>

                  <GlassButton
                    type="button"
                    size="sm"
                    material="tinted"
                    onClick={handleDownloadText}
                    className="bg-[#0A84FF] hover:bg-[#1E8EFF] text-white text-xs font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download {textFormat.toUpperCase()}</span>
                  </GlassButton>
                </div>
              </div>

              {/* Text Preview Display */}
              {extractedRawText ? (
                <div className="p-4 rounded-xl bg-[#0D0D0F] border border-white/[0.08] text-xs font-mono text-[#AEAEB2] max-h-[420px] overflow-auto whitespace-pre-wrap select-text leading-relaxed">
                  {textFormat === 'txt' ? extractedRawText : extractedMarkdown}
                </div>
              ) : (
                <div className="p-8 text-center rounded-xl bg-[#141416] border border-white/[0.08] text-[#98989D] text-xs">
                  No selectable text was found in the specified pages.
                </div>
              )}
            </div>
          )}

          {/* ========================================================= */}
          {/* IMAGE EXTRACTION RESULTS & PREVIEW */}
          {/* ========================================================= */}
          {extractMode === 'images' && hasExtracted && (
            <div className="space-y-4 animate-in fade-in">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-white/[0.08]">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span className="text-xs font-semibold text-[#F5F5F7] tabular-nums">
                    Images found: {extractedImages.length}
                  </span>
                </div>

                {extractedImages.length > 0 && (
                  <div className="flex items-center gap-2">
                    <GlassButton
                      type="button"
                      size="sm"
                      material="tinted"
                      onClick={handleSelectAllImages}
                      className="bg-white/[0.08] hover:bg-white/[0.14] text-[#F5F5F7] text-xs font-semibold"
                    >
                      {selectedImageIds.size === extractedImages.length ? 'Deselect All' : 'Select All'}
                    </GlassButton>

                    <GlassButton
                      type="button"
                      size="sm"
                      material="tinted"
                      disabled={selectedImageIds.size === 0}
                      onClick={handleDownloadImagesZip}
                      className="bg-[#0A84FF] hover:bg-[#1E8EFF] text-white text-xs font-semibold"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>
                        Download {selectedImageIds.size === 1 ? 'Image' : `Selected (${selectedImageIds.size}) as ZIP`}
                      </span>
                    </GlassButton>
                  </div>
                )}
              </div>

              {extractedImages.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 max-h-[460px] overflow-auto p-1">
                  {extractedImages.map((img) => {
                    const isSelected = selectedImageIds.has(img.id);
                    return (
                      <div
                        key={img.id}
                        onClick={() => handleToggleImage(img.id)}
                        className={`p-3 rounded-xl border transition-colors cursor-pointer flex flex-col justify-between space-y-2.5 ${
                          isSelected
                            ? 'bg-[#0A84FF]/10 border-[#0A84FF]/60'
                            : 'bg-[#141416] border-white/[0.08] hover:border-white/[0.18]'
                        }`}
                      >
                        <div className="w-full h-32 bg-[#0D0D0F] rounded-lg flex items-center justify-center overflow-hidden border border-white/[0.06]">
                          <img
                            src={img.dataUrl}
                            alt={img.name}
                            className="max-h-full max-w-full object-contain"
                          />
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-[#F5F5F7] truncate max-w-[110px]" title={img.name}>
                              {img.name}
                            </span>
                            <span className="text-[10px] font-mono text-[#98989D] tabular-nums">
                              P.{img.pageNumber}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[10px] text-[#98989D] font-mono tabular-nums">
                            <span>{img.width}×{img.height}</span>
                            <span>{formatFileSize(img.sizeBytes)}</span>
                          </div>
                        </div>

                        <div className="pt-1.5 border-t border-white/[0.06] flex items-center justify-between">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDownloadSingleImage(img);
                            }}
                            className="text-[10px] text-[#0A84FF] hover:text-[#409CFF] font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            <Download className="w-3 h-3" />
                            Download
                          </button>

                          <div
                            className={`w-4 h-4 rounded border flex items-center justify-center ${
                              isSelected ? 'bg-[#0A84FF] border-[#0A84FF] text-white' : 'border-white/[0.25]'
                            }`}
                          >
                            {isSelected && <Check className="w-3 h-3" />}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-8 text-center rounded-xl bg-[#141416] border border-white/[0.08] text-[#98989D] text-xs">
                  No embedded images were found in the specified pages.
                </div>
              )}
            </div>
          )}

          {/* ========================================================= */}
          {/* TABLE EXTRACTION RESULTS & PREVIEW */}
          {/* ========================================================= */}
          {extractMode === 'tables' && hasExtracted && (
            <div className="space-y-4 animate-in fade-in">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-white/[0.08]">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span className="text-xs font-semibold text-[#F5F5F7] tabular-nums">
                    Tables detected: {extractedTables.length}
                  </span>
                </div>

                {extractedTables.length > 0 && (
                  <GlassButton
                    type="button"
                    size="sm"
                    material="tinted"
                    onClick={handleDownloadAllTablesZip}
                    className="bg-[#0A84FF] hover:bg-[#1E8EFF] text-white text-xs font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>
                      {extractedTables.length === 1 ? 'Download CSV' : 'Download All CSVs (ZIP)'}
                    </span>
                  </GlassButton>
                )}
              </div>

              {extractedTables.length > 0 ? (
                <div className="space-y-4 max-h-[460px] overflow-auto">
                  {extractedTables.map((table, tIdx) => (
                    <div
                      key={table.id}
                      className="p-4 rounded-xl bg-[#141416] border border-white/[0.08] space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/[0.08]">
                        <div className="flex items-center gap-2">
                          <TableIcon className="w-4 h-4 text-[#0A84FF]" />
                          <span className="text-xs font-semibold text-[#F5F5F7] tabular-nums">
                            Table {tIdx + 1} (Page {table.pageNumber} • {table.rowCount} rows × {table.colCount} cols)
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                              table.confidence === 'high'
                                ? 'bg-emerald-500/12 text-emerald-400 border border-emerald-500/20'
                                : 'bg-amber-500/12 text-amber-400 border border-amber-500/20'
                            }`}
                          >
                            {table.confidence === 'high' ? 'High Confidence' : 'Review Recommended'}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleDownloadTableCsv(table, tIdx)}
                          className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-[#0A84FF] hover:text-[#409CFF] border border-white/[0.08] text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Download className="w-3 h-3" />
                          <span>Download CSV</span>
                        </button>
                      </div>

                      {/* Preview Table Matrix (Truncated to first 5 rows) */}
                      <div className="overflow-x-auto rounded-lg border border-white/[0.08]">
                        <table className="w-full text-left text-xs border-collapse font-mono tabular-nums">
                          <thead>
                            <tr className="bg-white/[0.04] border-b border-white/[0.08] text-[#AEAEB2]">
                              {table.headers.map((h, hIdx) => (
                                <th key={hIdx} className="p-2 font-semibold whitespace-nowrap">
                                  {h || `Col ${hIdx + 1}`}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/[0.06] text-[#AEAEB2]">
                            {table.rows.slice(0, 5).map((row, rIdx) => (
                              <tr key={rIdx} className="hover:bg-white/[0.03]">
                                {row.map((cell, cIdx) => (
                                  <td key={cIdx} className="p-2 whitespace-nowrap">
                                    {cell || '—'}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {table.rows.length > 5 && (
                        <span className="text-[10px] text-[#98989D] italic block tabular-nums">
                          Showing first 5 rows of {table.rows.length} total rows. Full dataset exported in CSV.
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-8 text-center rounded-xl bg-[#141416] border border-white/[0.08] text-[#98989D] text-xs">
                  No tables could be reliably detected in the specified pages.
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
