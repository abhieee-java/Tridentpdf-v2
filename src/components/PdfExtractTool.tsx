import React, { useState, useRef, useEffect } from 'react';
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

if (typeof window !== 'undefined' && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
}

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
      const loadingTask = pdfjsLib.getDocument({ data: safeCloneBytes(pristine) });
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 xs:p-5 bg-[#111118] rounded-2xl border border-zinc-800 shadow-xl">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-cyan-950/80 border border-cyan-800/80 text-cyan-400 flex items-center justify-center shrink-0 shadow-xs">
            <Archive className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                PDF Extractor
              </h2>
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-400 border border-cyan-800">
                Text • Images • Tables
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              Extract text, images and tables from your PDF.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto w-full sm:w-auto justify-between sm:justify-end">
          {pdfBytes && (
            <>
              <button
                type="button"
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
                className="px-3 py-1.5 text-xs font-semibold text-rose-300 hover:text-white bg-rose-950/60 hover:bg-rose-900/80 border border-rose-800/80 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 active:scale-95"
                title="Switch document or select another file"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                <span>Change<span className="hidden xs:inline"> File</span></span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1.5 text-xs font-semibold text-zinc-300 hover:text-white bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 rounded-xl transition-colors cursor-pointer"
              >
                Replace<span className="hidden xs:inline"> PDF</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => onSwitchTool('home')}
            className="px-3 py-1.5 text-xs font-semibold text-zinc-400 hover:text-white bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-xl transition-colors cursor-pointer"
          >
            ← Back<span className="hidden xs:inline"> to Tools</span>
          </button>
        </div>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="p-4 bg-rose-950/70 border border-rose-800 text-rose-200 text-xs rounded-2xl flex items-start gap-3 animate-in fade-in">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div className="flex-1 space-y-1">
            <span className="font-bold block">Extraction Notice</span>
            <p>{errorMessage}</p>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-rose-400 hover:text-rose-200 cursor-pointer p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* UPLOAD VIEW (WHEN NO PDF LOADED) */}
      {!pdfBytes && (
        <div data-upload-area="true" className="bg-[#111118] border border-zinc-800 rounded-2xl p-4 xs:p-6 sm:p-8 shadow-xl space-y-6">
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
            className={`cursor-pointer border-2 border-dashed rounded-2xl p-6 xs:p-8 sm:p-10 text-center transition-all group min-h-[200px] xs:min-h-[220px] flex flex-col items-center justify-center ${
              isDraggingFile
                ? 'border-cyan-400 bg-cyan-950/30'
                : 'border-zinc-700/80 hover:border-cyan-500/80 bg-[#0d0d14] hover:bg-[#10101c]'
            }`}
          >
            <div className="w-12 h-12 mb-3 rounded-2xl bg-cyan-950/80 border border-cyan-800/80 text-cyan-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Archive className="w-6 h-6" />
            </div>
            <span className="text-sm font-bold text-white mb-1">
              Drop PDF here or Browse Files
            </span>
            <span className="text-xs text-zinc-400 max-w-sm">
              Upload any PDF to extract clean structured text, embedded images, and data tables.
            </span>
          </div>
        </div>
      )}

      {/* EXTRACTION WORKSPACE (WHEN DOCUMENT LOADED) */}
      {pdfBytes && (
        <div className="bg-[#111118] border border-zinc-800 rounded-2xl p-4 xs:p-5 sm:p-6 shadow-xl space-y-6">
          {/* Top Document Summary & Extraction Type Selector */}
          <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-[#0a0a10] border border-zinc-800/90">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-cyan-950 text-cyan-400 border border-cyan-800 flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <span className="text-xs font-bold text-white truncate block max-w-[130px] xs:max-w-[200px] sm:max-w-[280px]" title={docName}>
                  {docName}
                </span>
                <span className="text-[11px] text-zinc-400 font-mono block">
                  {formatFileSize(docFileSize)} • {totalPages} Page(s)
                </span>
              </div>
            </div>

            {/* Segmented Mode Selector: [ Text ] [ Images ] [ Tables ] */}
            <div className="inline-flex p-1 bg-zinc-900 rounded-xl border border-zinc-800">
              <button
                type="button"
                onClick={() => {
                  setExtractMode('text');
                  setHasExtracted(false);
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  extractMode === 'text'
                    ? 'bg-cyan-600 text-white shadow-xs'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Text</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setExtractMode('images');
                  setHasExtracted(false);
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  extractMode === 'images'
                    ? 'bg-cyan-600 text-white shadow-xs'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Images</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setExtractMode('tables');
                  setHasExtracted(false);
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  extractMode === 'tables'
                    ? 'bg-cyan-600 text-white shadow-xs'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <TableIcon className="w-3.5 h-3.5" />
                <span>Tables</span>
              </button>
            </div>
          </div>

          {/* Page Range & Controls Configuration Panel */}
          <div className="p-4 rounded-xl bg-[#0a0a10] border border-zinc-800/80 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-bold text-zinc-300">Page Range:</span>
              <div className="inline-flex p-1 bg-zinc-900 rounded-lg border border-zinc-800">
                <button
                  type="button"
                  onClick={() => setPageRangeType('all')}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-all cursor-pointer ${
                    pageRangeType === 'all' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  All Pages ({totalPages})
                </button>
                <button
                  type="button"
                  onClick={() => setPageRangeType('custom')}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-all cursor-pointer ${
                    pageRangeType === 'custom' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Custom Range
                </button>
              </div>

              {pageRangeType === 'custom' && (
                <input
                  type="text"
                  value={customRangeStr}
                  onChange={(e) => setCustomRangeStr(e.target.value)}
                  placeholder="e.g. 1-5, 8"
                  className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-700 text-white font-mono text-xs w-32 focus:outline-none focus:border-cyan-500"
                />
              )}
            </div>

            {/* Mode-Specific Quick Filters */}
            {extractMode === 'text' && (
              <div className="flex items-center gap-2">
                <span className="font-bold text-zinc-300">Format:</span>
                <div className="inline-flex p-1 bg-zinc-900 rounded-lg border border-zinc-800">
                  <button
                    type="button"
                    onClick={() => setTextFormat('txt')}
                    className={`px-2.5 py-1 rounded-md font-semibold transition-all cursor-pointer ${
                      textFormat === 'txt' ? 'bg-cyan-600 text-white' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    TXT
                  </button>
                  <button
                    type="button"
                    onClick={() => setTextFormat('md')}
                    className={`px-2.5 py-1 rounded-md font-semibold transition-all cursor-pointer ${
                      textFormat === 'md' ? 'bg-cyan-600 text-white' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Markdown
                  </button>
                </div>
              </div>
            )}

            {/* Run Extraction Button */}
            <button
              type="button"
              disabled={isExtracting}
              onClick={handleRunExtraction}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-bold text-xs shadow-md shadow-cyan-600/25 flex items-center gap-1.5 cursor-pointer transition-all active:scale-95 disabled:opacity-40"
            >
              {isExtracting ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>
                Extract {extractMode === 'text' ? 'Text' : extractMode === 'images' ? 'Images' : 'Tables'} →
              </span>
            </button>
          </div>

          {/* OCR FALLBACK PROMPT IF SCANNED PAGES DETECTED */}
          {scannedPagesDetected > 0 && (
            <div className="p-4 bg-amber-950/50 border border-amber-800 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs text-amber-200 animate-in fade-in">
              <div className="flex items-center gap-2.5">
                <ScanText className="w-5 h-5 text-amber-400 shrink-0" />
                <span>
                  <strong>Notice:</strong> {scannedPagesDetected} page(s) contain scanned or image-only content with no selectable text.
                </span>
              </div>

              <button
                type="button"
                onClick={() => onSwitchTool('ocr')}
                className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-black font-bold cursor-pointer transition-colors flex items-center gap-1"
              >
                <ScanText className="w-3.5 h-3.5" />
                <span>Run OCR Tool →</span>
              </button>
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
              <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-zinc-800">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span className="text-xs font-bold text-white">
                    ✓ Text Extraction Complete ({textStats.words.toLocaleString()} words, {textStats.chars.toLocaleString()} chars)
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyText}
                    className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    {copiedText ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedText ? 'Copied!' : 'Copy Text'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadText}
                    className="px-3.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors shadow-xs"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download {textFormat.toUpperCase()}</span>
                  </button>
                </div>
              </div>

              {/* Text Preview Display */}
              {extractedRawText ? (
                <div className="p-4 rounded-xl bg-[#08080d] border border-zinc-800/90 text-xs font-mono text-zinc-300 max-h-[420px] overflow-auto whitespace-pre-wrap select-text leading-relaxed">
                  {textFormat === 'txt' ? extractedRawText : extractedMarkdown}
                </div>
              ) : (
                <div className="p-8 text-center rounded-xl bg-[#0a0a10] border border-zinc-800 text-zinc-400 text-xs">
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
              <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-zinc-800">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span className="text-xs font-bold text-white">
                    Images found: {extractedImages.length}
                  </span>
                </div>

                {extractedImages.length > 0 && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSelectAllImages}
                      className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-700 text-xs font-semibold cursor-pointer"
                    >
                      {selectedImageIds.size === extractedImages.length ? 'Deselect All' : 'Select All'}
                    </button>

                    <button
                      type="button"
                      disabled={selectedImageIds.size === 0}
                      onClick={handleDownloadImagesZip}
                      className="px-3.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors shadow-xs disabled:opacity-40"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>
                        Download {selectedImageIds.size === 1 ? 'Image' : `Selected (${selectedImageIds.size}) as ZIP`}
                      </span>
                    </button>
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
                        className={`p-3 rounded-xl border transition-all cursor-pointer flex flex-col justify-between space-y-2.5 ${
                          isSelected
                            ? 'bg-cyan-950/30 border-cyan-500 ring-1 ring-cyan-500'
                            : 'bg-[#0a0a10] border-zinc-800 hover:border-zinc-700'
                        }`}
                      >
                        <div className="w-full h-32 bg-black/60 rounded-lg flex items-center justify-center overflow-hidden border border-zinc-800/80">
                          <img
                            src={img.dataUrl}
                            alt={img.name}
                            className="max-h-full max-w-full object-contain"
                          />
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-white truncate max-w-[110px]" title={img.name}>
                              {img.name}
                            </span>
                            <span className="text-[10px] font-mono text-zinc-500">
                              P.{img.pageNumber}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[10px] text-zinc-400 font-mono">
                            <span>{img.width}×{img.height}</span>
                            <span>{formatFileSize(img.sizeBytes)}</span>
                          </div>
                        </div>

                        <div className="pt-1.5 border-t border-zinc-800/80 flex items-center justify-between">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDownloadSingleImage(img);
                            }}
                            className="text-[10px] text-cyan-400 hover:text-cyan-300 font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Download className="w-3 h-3" />
                            Download
                          </button>

                          <div
                            className={`w-4 h-4 rounded border flex items-center justify-center ${
                              isSelected ? 'bg-cyan-600 border-cyan-500 text-white' : 'border-zinc-600'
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
                <div className="p-8 text-center rounded-xl bg-[#0a0a10] border border-zinc-800 text-zinc-400 text-xs">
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
              <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-zinc-800">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span className="text-xs font-bold text-white">
                    Tables detected: {extractedTables.length}
                  </span>
                </div>

                {extractedTables.length > 0 && (
                  <button
                    type="button"
                    onClick={handleDownloadAllTablesZip}
                    className="px-3.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors shadow-xs"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>
                      {extractedTables.length === 1 ? 'Download CSV' : 'Download All CSVs (ZIP)'}
                    </span>
                  </button>
                )}
              </div>

              {extractedTables.length > 0 ? (
                <div className="space-y-4 max-h-[460px] overflow-auto">
                  {extractedTables.map((table, tIdx) => (
                    <div
                      key={table.id}
                      className="p-4 rounded-xl bg-[#0a0a10] border border-zinc-800 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-zinc-800">
                        <div className="flex items-center gap-2">
                          <TableIcon className="w-4 h-4 text-cyan-400" />
                          <span className="text-xs font-bold text-white">
                            Table {tIdx + 1} (Page {table.pageNumber} • {table.rowCount} rows × {table.colCount} cols)
                          </span>
                          <span
                            className={`text-[9.5px] font-bold px-1.5 py-0.5 rounded ${
                              table.confidence === 'high'
                                ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                                : 'bg-amber-950 text-amber-400 border border-amber-800'
                            }`}
                          >
                            {table.confidence === 'high' ? 'High Confidence' : 'Review Recommended'}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleDownloadTableCsv(table, tIdx)}
                          className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-cyan-400 hover:text-cyan-300 border border-zinc-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Download className="w-3 h-3" />
                          <span>Download CSV</span>
                        </button>
                      </div>

                      {/* Preview Table Matrix (Truncated to first 5 rows) */}
                      <div className="overflow-x-auto rounded-lg border border-zinc-800/80">
                        <table className="w-full text-left text-xs border-collapse font-mono">
                          <thead>
                            <tr className="bg-zinc-900/90 border-b border-zinc-800 text-zinc-300">
                              {table.headers.map((h, hIdx) => (
                                <th key={hIdx} className="p-2 font-bold whitespace-nowrap">
                                  {h || `Col ${hIdx + 1}`}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-800/60 text-zinc-300">
                            {table.rows.slice(0, 5).map((row, rIdx) => (
                              <tr key={rIdx} className="hover:bg-zinc-900/40">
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
                        <span className="text-[10px] text-zinc-500 italic block">
                          Showing first 5 rows of {table.rows.length} total rows. Full dataset exported in CSV.
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-8 text-center rounded-xl bg-[#0a0a10] border border-zinc-800 text-zinc-400 text-xs">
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
