import React, { useState, useRef, useEffect } from 'react';
import {
  ArrowLeftRight,
  Upload,
  FileText,
  CheckCircle2,
  ArrowRight,
  Download,
  RefreshCw,
  Sliders,
  ShieldCheck,
  AlertTriangle,
  FileCode,
  FileSpreadsheet,
  Presentation,
  Image as ImageIcon,
  Check,
  X,
  ChevronDown,
  Sparkles,
  Layers,
  FileCheck2,
  Settings2,
  Trash2
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { reportProcessingProgress } from '../utils/processingProgress';
import {
  AppTool,
  ConvertFromFormat,
  ConvertToFormat,
  ConverterOptions,
  ConverterResult,
  PdfClassification
} from '../types';
import {
  classifyPdfDocument,
  convertPdfToWord,
  convertPdfToExcel,
  convertPdfToPowerPoint,
  convertPdfToText,
  convertPdfToCsv,
  convertPdfToHtml,
  convertPdfToMarkdown,
  convertPdfToRtf,
  convertPdfToOdt,
  convertPdfToJson,
  convertPdfToXml,
  convertPdfToZip,
  convertPdfToImages,
  convertWordToPdf,
  convertExcelToPdf,
  convertPowerPointToPdf,
  convertImagesToPdf,
  convertHtmlToPdf
} from '../utils/converterHelper';
import { pdfJsonToJsonl } from '../utils/pdfJsonExport';
import { formatFileSize, inspectPdfQuickly, triggerFileDownload, isPdfFileOrBlob } from '../utils/pdfHelper';
import { setActiveDocument, getActiveDocument } from '../utils/activeDocumentStore';
import { revealElement, scrollToUploadArea } from '../utils/scrollHelper';

interface PdfConverterToolProps {
  initialPdfBytes?: Uint8Array;
  initialDocName?: string;
  initialTargetFormat?: ConvertToFormat;
  onSwitchTool: (tool: AppTool) => void;
  onOpenUploader?: () => void;
  onLoadGlobalDocument?: (bytes: Uint8Array, name: string) => void;
}

interface FormatMeta {
  id: ConvertFromFormat | ConvertToFormat;
  label: string;
  badge: string;
  icon: React.ReactNode;
  accept: string;
}

const FROM_FORMATS: Array<{ id: ConvertFromFormat; label: string; badge: string; accept: string }> = [
  { id: 'pdf', label: 'PDF Document (.pdf)', badge: 'PDF', accept: '.pdf,application/pdf' },
  { id: 'word', label: 'Word Document (.docx, .doc)', badge: 'Word', accept: '.docx,.doc,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword' },
  { id: 'excel', label: 'Excel Spreadsheet (.xlsx, .csv)', badge: 'Excel', accept: '.xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv' },
  { id: 'powerpoint', label: 'PowerPoint (.pptx, .ppt)', badge: 'PPTX', accept: '.pptx,.ppt,application/vnd.openxmlformats-officedocument.presentationml.presentation' },
  { id: 'image', label: 'JPG / PNG Image (.jpg, .png)', badge: 'Image', accept: '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp' },
  { id: 'html', label: 'HTML Web Page (.html, .htm)', badge: 'HTML', accept: '.html,.htm,.txt,text/html,text/plain' },
];

const ALLOWED_MAPPING: Record<ConvertFromFormat, Array<{ id: ConvertToFormat; label: string; ext: string }>> = {
  pdf: [
    { id: 'word', label: 'Word (.docx)', ext: '.docx' },
    { id: 'excel', label: 'Excel (.xlsx)', ext: '.xlsx' },
    { id: 'powerpoint', label: 'PowerPoint (.pptx)', ext: '.pptx' },
    { id: 'txt', label: 'Plain Text (.txt)', ext: '.txt' },
    { id: 'csv', label: 'CSV Data (.csv)', ext: '.csv' },
    { id: 'html', label: 'HTML Web Page (.html)', ext: '.html' },
    { id: 'markdown', label: 'Markdown (.md)', ext: '.md' },
    { id: 'rtf', label: 'Rich Text (.rtf)', ext: '.rtf' },
    { id: 'odt', label: 'OpenDocument (.odt)', ext: '.odt' },
    { id: 'jpg', label: 'JPG Image (.jpg)', ext: '.jpg' },
    { id: 'jpeg', label: 'JPEG Image (.jpeg)', ext: '.jpeg' },
    { id: 'png', label: 'PNG Image (.png)', ext: '.png' },
    { id: 'webp', label: 'WebP Image (.webp)', ext: '.webp' },
    { id: 'tiff', label: 'TIFF Image (.tiff)', ext: '.tiff' },
    { id: 'bmp', label: 'BMP Image (.bmp)', ext: '.bmp' },
    { id: 'json', label: 'Structured JSON (.json)', ext: '.json' },
    { id: 'xml', label: 'Structured XML (.xml)', ext: '.xml' },
    { id: 'zip', label: 'Master ZIP Archive (.zip)', ext: '.zip' },
  ],
  word: [{ id: 'pdf', label: 'PDF Document (.pdf)', ext: '.pdf' }],
  excel: [{ id: 'pdf', label: 'PDF Document (.pdf)', ext: '.pdf' }],
  powerpoint: [{ id: 'pdf', label: 'PDF Document (.pdf)', ext: '.pdf' }],
  image: [{ id: 'pdf', label: 'PDF Document (.pdf)', ext: '.pdf' }],
  html: [{ id: 'pdf', label: 'PDF Document (.pdf)', ext: '.pdf' }],
};

export const PdfConverterTool: React.FC<PdfConverterToolProps> = ({
  initialPdfBytes,
  initialDocName,
  initialTargetFormat,
  onSwitchTool,
  onOpenUploader,
  onLoadGlobalDocument,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const conversionIdRef = useRef<number>(0);
  const [fromFormat, setFromFormat] = useState<ConvertFromFormat>('pdf');
  const [toFormat, setToFormat] = useState<ConvertToFormat>(initialTargetFormat || 'word');

  useEffect(() => {
    if (initialTargetFormat) {
      setToFormat(initialTargetFormat);
    }
  }, [initialTargetFormat]);

  const [pdfClassification, setPdfClassification] = useState<PdfClassification | null>(null);

  // File Upload State
  const [uploadedFile, setUploadedFile] = useState<{
    name: string;
    size: number;
    bytes: Uint8Array;
    type: string;
    totalPages?: number;
    thumbnail?: string;
  } | null>(null);

  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Advanced Options State
  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);
  const [options, setOptions] = useState<ConverterOptions>({
    imageDpi: 150,
    imageQuality: 0.92,
    pageSize: 'a4',
    orientation: 'auto',
    margin: 'none',
  });

  // Execution & Result State
  const [isConverting, setIsConverting] = useState<boolean>(false);
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [progressMessage, setProgressMessage] = useState<string>('');
  const [conversionResult, setConversionResult] = useState<ConverterResult | null>(null);

  // Reveal result card when conversion completes
  useEffect(() => {
    if (conversionResult) {
      revealElement('#converter-result-card', { offset: 80, onlyIfNotVisible: false, focus: true });
    }
  }, [conversionResult]);

  // Prevent memory leaks by revoking generated object URLs when result changes or component unmounts
  useEffect(() => {
    const currentBlobUrl = conversionResult?.blobUrl;
    return () => {
      if (currentBlobUrl) {
        try {
          URL.revokeObjectURL(currentBlobUrl);
        } catch (e) {
          console.warn('Failed to revoke object URL:', e);
        }
      }
    };
  }, [conversionResult]);

  // Cancel any active conversions on component unmount
  useEffect(() => {
    return () => {
      conversionIdRef.current++;
    };
  }, []);

  const prevInitialPdfBytesRef = useRef<Uint8Array | undefined>(initialPdfBytes);

  // Sync initial PDF or global active document
  useEffect(() => {
    if (initialPdfBytes && initialDocName && fromFormat === 'pdf') {
      if (!uploadedFile || uploadedFile.name !== initialDocName) {
        (async () => {
          try {
            const cleanBytes = new Uint8Array(initialPdfBytes.slice(0));
            const quick = await inspectPdfQuickly(cleanBytes, true);
            setUploadedFile({
              name: initialDocName,
              size: cleanBytes.length,
              bytes: quick.pdfBytes,
              type: 'application/pdf',
              totalPages: quick.totalPages,
              thumbnail: quick.firstPageThumbnail,
            });
            const classification = await classifyPdfDocument(cleanBytes);
            setPdfClassification(classification);
          } catch (err) {
            console.error('Error preloading document into converter:', err);
          }
        })();
      }
    } else if (prevInitialPdfBytesRef.current && !initialPdfBytes) {
      // Only clear local file if the global active document was explicitly removed/cleared
      setUploadedFile(null);
      setConversionResult(null);
      setPdfClassification(null);
    }
    prevInitialPdfBytesRef.current = initialPdfBytes;
  }, [initialPdfBytes, initialDocName, fromFormat]);

  // Handle format change and maintain valid 'toFormat'
  const handleFromFormatChange = (newFrom: ConvertFromFormat) => {
    setFromFormat(newFrom);
    const validTargets = ALLOWED_MAPPING[newFrom];
    if (validTargets.length > 0 && !validTargets.some((t) => t.id === toFormat)) {
      setToFormat(validTargets[0].id);
    }
    // Reset file if it doesn't match new format
    setUploadedFile(null);
    setConversionResult(null);
    setErrorMessage(null);
  };

  // File ingestion & validation
  const handleFile = async (file: File) => {
    setErrorMessage(null);
    setConversionResult(null);

    const name = file.name.toLowerCase();

    // Strict format validation based on active 'fromFormat'
    let isValid = false;
    if (fromFormat === 'pdf' && (name.endsWith('.pdf') || (await isPdfFileOrBlob(file)))) {
      isValid = true;
    } else if (
      fromFormat === 'word' &&
      (name.endsWith('.docx') || name.endsWith('.doc') || file.type.includes('word'))
    ) {
      isValid = true;
    } else if (
      fromFormat === 'excel' &&
      (name.endsWith('.xlsx') || name.endsWith('.xls') || name.endsWith('.csv') || file.type.includes('sheet') || file.type.includes('csv'))
    ) {
      isValid = true;
    } else if (
      fromFormat === 'powerpoint' &&
      (name.endsWith('.pptx') || name.endsWith('.ppt') || file.type.includes('presentation'))
    ) {
      isValid = true;
    } else if (
      fromFormat === 'image' &&
      (name.endsWith('.jpg') || name.endsWith('.jpeg') || name.endsWith('.png') || name.endsWith('.webp') || file.type.startsWith('image/'))
    ) {
      isValid = true;
    } else if (
      fromFormat === 'html' &&
      (name.endsWith('.html') || name.endsWith('.htm') || name.endsWith('.txt') || file.type.includes('html') || file.type.includes('text'))
    ) {
      isValid = true;
    }

    if (!isValid) {
      setErrorMessage(
        `Selected file "${file.name}" does not match the active input format (${FROM_FORMATS.find((f) => f.id === fromFormat)?.badge}). Please choose a supported file or switch the "Convert From" selector above.`
      );
      return;
    }

    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);

      let totalPages: number | undefined;
      let thumbnail: string | undefined;

      // Extract PDF page metadata and classification if input is PDF
      if (fromFormat === 'pdf') {
        try {
          const quick = await inspectPdfQuickly(buffer, true);
          totalPages = quick.totalPages;
          thumbnail = quick.firstPageThumbnail;
          const classification = await classifyPdfDocument(bytes);
          setPdfClassification(classification);
        } catch (pdfErr: any) {
          setErrorMessage(`PDF reading notice: ${pdfErr?.message || 'File may be encrypted or corrupted'}`);
          return;
        }
      } else {
        setPdfClassification(null);
      }

      setUploadedFile({
        name: file.name,
        size: file.size,
        bytes,
        type: file.type || 'application/octet-stream',
        totalPages,
        thumbnail,
      });

      if (fromFormat === 'pdf') {
        if (onLoadGlobalDocument) {
          onLoadGlobalDocument(bytes, file.name);
        } else {
          setActiveDocument(
            {
              name: file.name,
              type: 'pdf',
              pdfBytes: bytes,
              totalPages: totalPages || 1,
              fileSize: file.size,
            },
            []
          );
        }
      }
    } catch (err: any) {
      console.error('File load error:', err);
      setErrorMessage(`Failed to read file: ${err?.message || 'Unknown error'}`);
    }
  };

  // Drag & drop
  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await handleFile(e.dataTransfer.files[0]);
    }
  };

  // Primary Conversion Runner
  const handleExecuteConversion = async () => {
    if (!uploadedFile || isConverting) return;

    const currentId = ++conversionIdRef.current;

    setIsConverting(true);
    setProgressPercent(5);
    setProgressMessage('Initializing conversion engine...');
    reportProcessingProgress(5, 'Initializing conversion engine...', true);
    setErrorMessage(null);

    const onProgress = (percent: number, msg: string) => {
      if (conversionIdRef.current !== currentId) return;
      setProgressPercent(percent);
      setProgressMessage(msg);
      reportProcessingProgress(percent, msg, true);
    };

    try {
      let result: ConverterResult;

      if (fromFormat === 'pdf') {
        switch (toFormat) {
          case 'word':
            result = await convertPdfToWord(uploadedFile.bytes, uploadedFile.name, options, onProgress);
            break;
          case 'excel':
            result = await convertPdfToExcel(uploadedFile.bytes, uploadedFile.name, options, onProgress);
            break;
          case 'powerpoint':
            result = await convertPdfToPowerPoint(uploadedFile.bytes, uploadedFile.name, options, onProgress);
            break;
          case 'txt':
            result = await convertPdfToText(uploadedFile.bytes, uploadedFile.name, options, onProgress);
            break;
          case 'csv':
            result = await convertPdfToCsv(uploadedFile.bytes, uploadedFile.name, options, onProgress);
            break;
          case 'html':
            result = await convertPdfToHtml(uploadedFile.bytes, uploadedFile.name, options, onProgress);
            break;
          case 'markdown':
            result = await convertPdfToMarkdown(uploadedFile.bytes, uploadedFile.name, options, onProgress);
            break;
          case 'rtf':
            result = await convertPdfToRtf(uploadedFile.bytes, uploadedFile.name, options, onProgress);
            break;
          case 'odt':
            result = await convertPdfToOdt(uploadedFile.bytes, uploadedFile.name, options, onProgress);
            break;
          case 'jpg':
          case 'jpeg':
          case 'png':
          case 'webp':
          case 'tiff':
          case 'bmp':
            result = await convertPdfToImages(uploadedFile.bytes, uploadedFile.name, toFormat, options, onProgress);
            break;
          case 'json':
            result = await convertPdfToJson(uploadedFile.bytes, uploadedFile.name, options, onProgress);
            break;
          case 'xml':
            result = await convertPdfToXml(uploadedFile.bytes, uploadedFile.name, options, onProgress);
            break;
          case 'zip':
            result = await convertPdfToZip(uploadedFile.bytes, uploadedFile.name, options, onProgress);
            break;
          default:
            throw new Error(`Unsupported conversion target: ${toFormat}`);
        }
      } else {
        // Reverse conversions
        switch (fromFormat) {
          case 'word':
            result = await convertWordToPdf(uploadedFile.bytes, uploadedFile.name, options, onProgress);
            break;
          case 'excel':
            result = await convertExcelToPdf(uploadedFile.bytes, uploadedFile.name, options, onProgress);
            break;
          case 'powerpoint':
            result = await convertPowerPointToPdf(uploadedFile.bytes, uploadedFile.name, options, onProgress);
            break;
          case 'image':
            result = await convertImagesToPdf(
              [{ name: uploadedFile.name, bytes: uploadedFile.bytes, type: uploadedFile.type }],
              uploadedFile.name,
              options,
              onProgress
            );
            break;
          case 'html':
            result = await convertHtmlToPdf(uploadedFile.bytes, uploadedFile.name, options, onProgress);
            break;
          default:
            throw new Error(`Unsupported source format: ${fromFormat}`);
        }
      }

      if (conversionIdRef.current !== currentId) return;

      setConversionResult(result);
      reportProcessingProgress(100, 'Conversion completed!', false);
      revealElement('#converter-result-card', { offset: 80, onlyIfNotVisible: true, focus: true });

      // Celebration
      try {
        confetti({
          particleCount: 50,
          spread: 65,
          origin: { y: 0.7 },
          colors: ['#8b5cf6', '#3b82f6', '#06b6d4', '#10b981'],
        });
      } catch {}
    } catch (err: any) {
      if (conversionIdRef.current !== currentId) return;
      console.error('Conversion failed:', err);
      setErrorMessage(err?.message || 'Conversion failed. Please verify the document structure and try again.');
    } finally {
      if (conversionIdRef.current === currentId) {
        setIsConverting(false);
      }
    }
  };

  // Reset
  const handleReset = () => {
    setUploadedFile(null);
    setConversionResult(null);
    setProgressPercent(0);
    setProgressMessage('');
    setErrorMessage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    scrollToUploadArea();
  };

  // Dynamic button label: [ Convert to Word → ], [ Convert to Excel → ], etc.
  const targetLabel = ALLOWED_MAPPING[fromFormat]?.find((t) => t.id === toFormat)?.label || toFormat.toUpperCase();
  const cleanTargetLabel = targetLabel.replace(/\s*\([^)]*\)/, '');
  const buttonActionText = `Convert to ${cleanTargetLabel}`;

  const currentAcceptedExts = FROM_FORMATS.find((f) => f.id === fromFormat)?.accept || '*';

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Hidden File Input */}
      <input
        id="pdf-converter-file-input"
        name="pdfConverterFileInput"
        aria-label="Upload document to convert"
        ref={fileInputRef}
        type="file"
        accept={currentAcceptedExts}
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files[0]) {
            handleFile(e.target.files[0]);
          }
        }}
      />

      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 xs:p-5 sm:p-6 bg-white dark:bg-[#0e0e14] rounded-2xl border border-slate-200 dark:border-zinc-800 shadow-xs dark:shadow-xl relative overflow-hidden transition-colors">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-violet-100 dark:bg-violet-950/80 border border-violet-200 dark:border-violet-800/80 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0 shadow-xs">
            <ArrowLeftRight className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              {initialTargetFormat === 'json' ? (
                <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">PDF to JSON Converter</h1>
              ) : (
                <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">PDF Converter</h2>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              {initialTargetFormat === 'json' ? 'Extract PDF text and detected tables into JSON, then inspect the result or export JSONL.' : 'Convert your documents to the format you need.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onSwitchTool('home')}
          className="self-end sm:self-auto shrink-0 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-zinc-900 hover:bg-slate-200 dark:hover:bg-zinc-800 border border-slate-200 dark:border-zinc-800 rounded-xl transition-colors cursor-pointer"
        >
          ← Back to Tools
        </button>
      </div>

      {/* Error Banner */}
      {errorMessage && (
        <div className="p-4 bg-rose-950/60 border border-rose-800 text-rose-200 text-xs rounded-2xl flex items-start gap-3 animate-in fade-in">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div className="flex-1 space-y-1">
            <span className="font-bold block">Validation Notice</span>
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

      {/* COMPACT CONVERSION SELECTOR: [ Convert From ▼ ]   [ Convert To ▼ ] */}
      <div className="bg-white dark:bg-[#111118] border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 xs:p-5 shadow-xs dark:shadow-xl transition-colors">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          {/* Convert From Selector */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 flex items-center gap-1.5">
              <span>Convert From:</span>
            </label>
            <div className="relative">
              <select
                disabled={isConverting}
                value={fromFormat}
                onChange={(e) => handleFromFormatChange(e.target.value as ConvertFromFormat)}
                className="w-full appearance-none bg-slate-50 dark:bg-[#0c0c12] hover:bg-slate-100 dark:hover:bg-[#13131c] focus:bg-white dark:focus:bg-[#13131c] text-slate-900 dark:text-white text-xs sm:text-sm font-semibold border border-slate-200 dark:border-zinc-700 hover:border-violet-500 rounded-xl py-2.5 pl-3.5 pr-9 transition-colors cursor-pointer focus:outline-none focus:ring-1 focus:ring-violet-500"
              >
                {FROM_FORMATS.map((fmt) => (
                  <option key={fmt.id} value={fmt.id} className="bg-white dark:bg-[#111118] text-slate-900 dark:text-white">
                    {fmt.label}
                  </option>
                ))}
              </select>
              <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 dark:text-zinc-400">
                <ChevronDown className="w-4 h-4" />
              </div>
            </div>
          </div>

          {/* Convert To Selector (Filtered automatically) */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 flex items-center gap-1.5">
              <span>Convert To:</span>
            </label>
            <div className="relative">
              <select
                disabled={isConverting}
                value={toFormat}
                onChange={(e) => setToFormat(e.target.value as ConvertToFormat)}
                className="w-full appearance-none bg-slate-50 dark:bg-[#0c0c12] hover:bg-slate-100 dark:hover:bg-[#13131c] focus:bg-white dark:focus:bg-[#13131c] text-slate-900 dark:text-white text-xs sm:text-sm font-semibold border border-slate-200 dark:border-zinc-700 hover:border-violet-500 rounded-xl py-2.5 pl-3.5 pr-9 transition-colors cursor-pointer focus:outline-none focus:ring-1 focus:ring-violet-500"
              >
                {ALLOWED_MAPPING[fromFormat]?.map((tgt) => (
                  <option key={tgt.id} value={tgt.id} className="bg-white dark:bg-[#111118] text-slate-900 dark:text-white">
                    {tgt.label}
                  </option>
                ))}
              </select>
              <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 dark:text-zinc-400">
                <ChevronDown className="w-4 h-4" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* MAIN CONVERTER WORKSPACE: Dropzone or File Preview + Result */}
      <div className="bg-white dark:bg-[#111118] border border-slate-200 dark:border-zinc-800 rounded-2xl p-6 sm:p-8 shadow-xs dark:shadow-xl space-y-6 transition-colors">
        {/* CASE A: No File Uploaded Yet -> Dropzone */}
        {!uploadedFile && (
          <div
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
                ? 'border-violet-400 bg-violet-50 dark:bg-violet-950/30 scale-[1.01]'
                : 'border-slate-300 dark:border-zinc-700/80 hover:border-violet-500/80 bg-slate-50 dark:bg-[#0d0d14] hover:bg-violet-50/20 dark:hover:bg-[#12121e]'
            }`}
          >
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-violet-100 dark:bg-violet-950/80 border border-violet-200 dark:border-violet-800/80 text-violet-600 dark:text-violet-400 flex items-center justify-center shadow-md group-hover:scale-110 transition-transform">
              <Upload className="w-8 h-8" />
            </div>

            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mb-1.5">
              Drop your file here
            </h3>

            <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 max-w-md mx-auto leading-relaxed mb-6">
              or <span className="text-violet-600 dark:text-violet-400 font-bold underline">Browse Files</span> from your computer
            </p>

            <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold text-xs shadow-md shadow-violet-600/30 transition-all">
              <span>Select {FROM_FORMATS.find((f) => f.id === fromFormat)?.badge} File</span>
            </div>

            <div className="mt-8 pt-6 border-t border-slate-200 dark:border-zinc-800/80 flex items-center justify-center gap-4 text-[11px] text-slate-500 dark:text-zinc-500">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
                Conversion in browser
              </span>
              <span>•</span>
              <span>Accepts {currentAcceptedExts.split(',').slice(0, 3).join(', ')}</span>
            </div>
          </div>
        )}

        {/* CASE B: File Uploaded -> Compact Preview Card */}
        {uploadedFile && (
          <div className="space-y-6">
            {/* Compact File Preview Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-slate-50 dark:bg-[#0c0c12] border border-slate-200 dark:border-zinc-800">
              <div className="flex items-center gap-3.5 min-w-0">
                {uploadedFile.thumbnail ? (
                  <div className="w-12 h-16 rounded-lg overflow-hidden border border-slate-200 dark:border-zinc-700 bg-white shrink-0">
                    <img src={uploadedFile.thumbnail} alt="Preview" className="w-full h-full object-contain" />
                  </div>
                ) : (
                  <div className="w-11 h-11 rounded-xl bg-violet-100 dark:bg-violet-950/70 border border-violet-200 dark:border-violet-800 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
                    <FileText className="w-6 h-6" />
                  </div>
                )}

                <div className="min-w-0 space-y-0.5">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate" title={uploadedFile.name}>
                    {uploadedFile.name}
                  </h4>
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-zinc-400">
                    <span className="font-mono text-slate-700 dark:text-zinc-300 font-semibold">
                      {formatFileSize(uploadedFile.size)}
                    </span>
                    {uploadedFile.totalPages !== undefined && (
                      <>
                        <span>•</span>
                        <span>{uploadedFile.totalPages} {uploadedFile.totalPages === 1 ? 'page' : 'pages'}</span>
                      </>
                    )}
                    <span>•</span>
                    <span className="capitalize">{fromFormat} format</span>
                  </div>
                </div>
              </div>

              {/* Remove Action */}
              <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                <button
                  type="button"
                  disabled={isConverting}
                  onClick={onOpenUploader || handleReset}
                  className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/60 dark:hover:bg-rose-900/80 border border-rose-200 dark:border-rose-800/80 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 active:scale-95"
                  title="Switch document or select another file"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Change File</span>
                </button>
              </div>
            </div>

            {/* Smart PDF Format Detection Pill & Pipeline Banner */}
            {pdfClassification && (
              <div className="p-3.5 rounded-xl bg-[#09090f] border border-violet-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="flex items-start gap-2.5">
                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wide border shrink-0 ${
                    pdfClassification.category === 'scanned'
                      ? 'bg-amber-950/80 text-amber-300 border-amber-800'
                      : pdfClassification.category === 'table-heavy'
                      ? 'bg-emerald-950/80 text-emerald-300 border-emerald-800'
                      : 'bg-violet-950/80 text-violet-300 border-violet-800'
                  }`}>
                    {pdfClassification.label}
                  </span>
                  <div>
                    <span className="font-semibold text-zinc-200">{pdfClassification.description}</span>
                    <span className="text-zinc-400 block text-[11px]">Recommended pipeline: {pdfClassification.recommendedPipeline}</span>
                  </div>
                </div>
                {pdfClassification.isScanned && (
                  <span className="text-[11px] font-bold text-amber-400 bg-amber-950/40 px-2.5 py-1 rounded-lg border border-amber-800/60 shrink-0">
                    Auto OCR Enabled
                  </span>
                )}
              </div>
            )}

            {/* Collapsible Relevant Advanced Options */}
            <div className="border border-slate-200 dark:border-zinc-800/80 rounded-xl overflow-hidden bg-slate-50/80 dark:bg-[#0c0c12]/60 transition-colors">
              <button
                type="button"
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="w-full p-3.5 flex items-center justify-between text-xs font-bold text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Settings2 className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
                  <span>Advanced options for {cleanTargetLabel}</span>
                </span>
                <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${showAdvanced ? 'rotate-180' : ''}`} />
              </button>

              {showAdvanced && (
                <div className="p-4 pt-1 border-t border-slate-200 dark:border-zinc-800/80 space-y-4 text-xs animate-in fade-in">
                  {/* PDF -> JPG/PNG Options */}
                  {(toFormat === 'jpg' || toFormat === 'png') && fromFormat === 'pdf' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-slate-700 dark:text-zinc-300 font-semibold block">Image DPI Resolution</label>
                        <select
                          value={options.imageDpi}
                          onChange={(e) => setOptions({ ...options, imageDpi: parseInt(e.target.value, 10) })}
                          className="w-full bg-white dark:bg-[#111118] text-slate-900 dark:text-white border border-slate-200 dark:border-zinc-700 rounded-lg p-2 text-xs"
                        >
                          <option value={72} className="bg-white dark:bg-[#111118] text-slate-900 dark:text-white">72 DPI (Standard Web / Smallest)</option>
                          <option value={150} className="bg-white dark:bg-[#111118] text-slate-900 dark:text-white">150 DPI (Balanced / Recommended)</option>
                          <option value={300} className="bg-white dark:bg-[#111118] text-slate-900 dark:text-white">300 DPI (High Print Quality)</option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-slate-700 dark:text-zinc-300 font-semibold block">Quality Compression</label>
                        <select
                          value={options.imageQuality}
                          onChange={(e) => setOptions({ ...options, imageQuality: parseFloat(e.target.value) })}
                          className="w-full bg-white dark:bg-[#111118] text-slate-900 dark:text-white border border-slate-200 dark:border-zinc-700 rounded-lg p-2 text-xs"
                        >
                          <option value={0.8} className="bg-white dark:bg-[#111118] text-slate-900 dark:text-white">Standard (80%)</option>
                          <option value={0.92} className="bg-white dark:bg-[#111118] text-slate-900 dark:text-white">High Quality (92% - Default)</option>
                          <option value={1.0} className="bg-white dark:bg-[#111118] text-slate-900 dark:text-white">Maximum Quality (100%)</option>
                        </select>
                      </div>
                    </div>
                  )}

                  {/* JPG/PNG -> PDF Options */}
                  {fromFormat === 'image' && toFormat === 'pdf' && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-slate-700 dark:text-zinc-300 font-semibold block">Page Size</label>
                        <select
                          value={options.pageSize}
                          onChange={(e) => setOptions({ ...options, pageSize: e.target.value as any })}
                          className="w-full bg-white dark:bg-[#111118] text-slate-900 dark:text-white border border-slate-200 dark:border-zinc-700 rounded-lg p-2 text-xs"
                        >
                          <option value="a4" className="bg-white dark:bg-[#111118] text-slate-900 dark:text-white">A4 Standard</option>
                          <option value="letter" className="bg-white dark:bg-[#111118] text-slate-900 dark:text-white">US Letter</option>
                          <option value="fit" className="bg-white dark:bg-[#111118] text-slate-900 dark:text-white">Fit to Image</option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-slate-700 dark:text-zinc-300 font-semibold block">Orientation</label>
                        <select
                          value={options.orientation}
                          onChange={(e) => setOptions({ ...options, orientation: e.target.value as any })}
                          className="w-full bg-white dark:bg-[#111118] text-slate-900 dark:text-white border border-slate-200 dark:border-zinc-700 rounded-lg p-2 text-xs"
                        >
                          <option value="auto" className="bg-white dark:bg-[#111118] text-slate-900 dark:text-white">Auto (Match Image Ratio)</option>
                          <option value="portrait" className="bg-white dark:bg-[#111118] text-slate-900 dark:text-white">Portrait</option>
                          <option value="landscape" className="bg-white dark:bg-[#111118] text-slate-900 dark:text-white">Landscape</option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-slate-700 dark:text-zinc-300 font-semibold block">Page Margins</label>
                        <select
                          value={options.margin}
                          onChange={(e) => setOptions({ ...options, margin: e.target.value as any })}
                          className="w-full bg-white dark:bg-[#111118] text-slate-900 dark:text-white border border-slate-200 dark:border-zinc-700 rounded-lg p-2 text-xs"
                        >
                          <option value="none" className="bg-white dark:bg-[#111118] text-slate-900 dark:text-white">No Margin (Full Bleed)</option>
                          <option value="small" className="bg-white dark:bg-[#111118] text-slate-900 dark:text-white">Small Margin (15pt)</option>
                          <option value="normal" className="bg-white dark:bg-[#111118] text-slate-900 dark:text-white">Normal Margin (36pt)</option>
                        </select>
                      </div>
                    </div>
                  )}

                  {/* PDF -> Word Options */}
                  {fromFormat === 'pdf' && toFormat === 'word' && (
                    <div className="flex items-center gap-2 text-slate-700 dark:text-zinc-300">
                      <input
                        type="checkbox"
                        id="opt-layout"
                        checked={options.preserveLayout !== false}
                        onChange={(e) => setOptions({ ...options, preserveLayout: e.target.checked })}
                        className="rounded border-slate-300 dark:border-zinc-700 text-violet-600 focus:ring-violet-500"
                      />
                      <label htmlFor="opt-layout" className="cursor-pointer">
                        Preserve document heading hierarchy and line spacing in Word
                      </label>
                    </div>
                  )}

                  {/* Fallback info when no special settings needed */}
                  {!((toFormat === 'jpg' || toFormat === 'png') && fromFormat === 'pdf') &&
                    !(fromFormat === 'image' && toFormat === 'pdf') &&
                    !(fromFormat === 'pdf' && toFormat === 'word') && (
                      <p className="text-slate-500 dark:text-zinc-400 text-[11px]">
                        Smart automatic parameters configured for high-fidelity conversion.
                      </p>
                    )}
                </div>
              )}
            </div>

            {/* PROCESSING PROGRESS BAR */}
            {isConverting && (
              <div className="p-5 rounded-2xl bg-[#0c0c12] border border-violet-800/80 space-y-3 animate-in fade-in">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-300 font-bold flex items-center gap-2">
                    <RefreshCw className="w-3.5 h-3.5 text-violet-400 animate-spin" />
                    <span>{progressMessage}</span>
                  </span>
                  <span className="font-mono font-black text-violet-400">{progressPercent}%</span>
                </div>

                <div className="w-full bg-zinc-900 rounded-full h-2 overflow-hidden border border-zinc-800">
                  <div
                    className="bg-gradient-to-r from-violet-500 via-blue-500 to-cyan-500 h-full rounded-full transition-all duration-200"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            )}

            {/* SUCCESS RESULT SCREEN */}
            {conversionResult && !isConverting && (
              <div
                id="converter-result-card"
                data-result-area="true"
                className="p-6 rounded-2xl bg-[#0c0c12] border border-emerald-800/80 space-y-4 animate-in fade-in zoom-in-98"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-950/80 text-emerald-400 border border-emerald-800/80 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">✓ Conversion complete</h3>
                    <p className="text-xs text-zinc-400">
                      Processed in {(conversionResult.durationMs / 1000).toFixed(1)}s • {formatFileSize(conversionResult.fileSize)}
                      {conversionResult.fileCount && conversionResult.fileCount > 1 ? ` • ${conversionResult.fileCount} files in ZIP` : ''}
                    </p>
                  </div>
                </div>

                <div className="p-3 bg-zinc-900/80 rounded-xl border border-zinc-800 flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-zinc-200 truncate">
                    {conversionResult.fileName}
                  </span>
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-800">
                    Ready
                  </span>
                </div>

                {conversionResult.mimeType === 'application/json' && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-semibold text-zinc-200">JSON output preview</h4>
                    <pre className="max-h-72 overflow-auto rounded-xl border border-zinc-700 bg-black p-3 text-xs leading-relaxed text-emerald-200 whitespace-pre-wrap break-words">{new TextDecoder().decode(conversionResult.fileBytes.slice(0, 16000))}</pre>
                    {conversionResult.fileBytes.length > 16000 && <p className="text-xs text-zinc-400">Preview limited to the first 16 KB. Downloads include the full output.</p>}
                    <button type="button" className="w-full rounded-xl border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-white font-bold text-xs px-4 py-3" onClick={() => {
                      try {
                        const jsonl = pdfJsonToJsonl(new TextDecoder().decode(conversionResult.fileBytes));
                        triggerFileDownload(new TextEncoder().encode(jsonl), conversionResult.fileName.replace(/\.json$/i, '.jsonl'));
                      } catch {
                        setErrorMessage('Unable to export JSONL from this conversion. Download JSON instead.');
                      }
                    }}>Download JSONL (one record per page)</button>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => triggerFileDownload(conversionResult.fileBytes, conversionResult.fileName)}
                    className="w-full sm:w-auto flex-1 py-3 px-5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-extrabold text-xs shadow-lg shadow-emerald-500/20 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>{conversionResult.mimeType === 'application/json' ? 'Download JSON' : 'Download File'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleReset}
                    className="w-full sm:w-auto py-3 px-5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold text-xs border border-zinc-700 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Convert Another</span>
                  </button>
                </div>
              </div>
            )}

            {/* DYNAMIC PRIMARY ACTION BUTTON */}
            {!conversionResult && (
              <div>
                <button
                  type="button"
                  disabled={isConverting}
                  onClick={handleExecuteConversion}
                  className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-violet-600 via-indigo-600 to-blue-600 hover:from-violet-500 hover:to-indigo-500 text-white font-extrabold text-sm shadow-xl shadow-violet-600/25 active:scale-[0.99] transition-all flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isConverting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Converting Document...</span>
                    </>
                  ) : (
                    <>
                      <span>{buttonActionText}</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
