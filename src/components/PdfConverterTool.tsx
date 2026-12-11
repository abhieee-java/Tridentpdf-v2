import React, { useState, useRef, useEffect } from 'react';
import { GlassButton } from '@/components/liquid-glass';
import { GlassSelect } from '@/components/liquid-glass/glass-select';
import { Checkbox } from '@/components/liquid-glass/controls/Checkbox';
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 xs:p-5 sm:p-6 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.08] dark:border-white/[0.10] relative overflow-hidden transition-colors">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 border border-[#0071E3]/20 dark:border-[#0A84FF]/25 text-[#0071E3] dark:text-[#0A84FF] flex items-center justify-center shrink-0">
            <ArrowLeftRight className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              {initialTargetFormat === 'json' ? (
                <h1 className="text-base sm:text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7] tracking-tight">PDF to JSON Converter</h1>
              ) : (
                <h2 className="text-base sm:text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7] tracking-tight">PDF Converter</h2>
              )}
            </div>
            <p className="text-xs text-[#6E6E73] dark:text-[#98989D] mt-0.5">
              {initialTargetFormat === 'json' ? 'Extract PDF text and detected tables into JSON, then inspect the result or export JSONL.' : 'Convert your documents to the format you need.'}
            </p>
          </div>
        </div>
      </div>

      {/* Error Banner */}
      {errorMessage && (
        <div className="p-4 bg-rose-500/12 border border-rose-500/25 text-rose-800 dark:text-rose-200 text-xs rounded-2xl flex items-start gap-3 animate-in fade-in">
          <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          <div className="flex-1 space-y-1">
            <span className="font-semibold block">Validation Notice</span>
            <p>{errorMessage}</p>
          </div>
          <GlassButton
            type="button"
            size="sm"
            material="tinted"
            aria-label="Dismiss error"
            onClick={() => setErrorMessage(null)}
            className="bg-rose-500/15 hover:bg-rose-500/25 text-rose-800 dark:text-rose-200"
          >
            <X className="w-4 h-4" />
          </GlassButton>
        </div>
      )}

      {/* COMPACT CONVERSION SELECTOR: [ Convert From ▼ ]   [ Convert To ▼ ] */}
      <div className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl p-4 xs:p-5 transition-colors">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          {/* Convert From Selector */}
          <GlassSelect
            label={<span className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">Convert From:</span>}
            disabled={isConverting}
            value={fromFormat}
            onValueChange={(val) => val && handleFromFormatChange(val as ConvertFromFormat)}
            className="w-full"
            options={FROM_FORMATS.map((fmt) => ({ value: fmt.id, label: fmt.label }))}
          />

          {/* Convert To Selector (Filtered automatically) */}
          <GlassSelect
            label={<span className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">Convert To:</span>}
            disabled={isConverting}
            value={toFormat}
            onValueChange={(val) => val && setToFormat(val as ConvertToFormat)}
            className="w-full"
            options={(ALLOWED_MAPPING[fromFormat] || []).map((tgt) => ({ value: tgt.id, label: tgt.label }))}
          />
        </div>
      </div>

      {/* MAIN CONVERTER WORKSPACE: Dropzone or File Preview + Result */}
      <div className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl p-6 sm:p-8 space-y-6 transition-colors">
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
            className={`cursor-pointer border border-dashed rounded-3xl p-8 sm:p-12 text-center transition-all group ${
              isDragging
                ? 'border-[#0071E3] dark:border-[#0A84FF] bg-[#0071E3]/[0.06] dark:bg-[#0A84FF]/[0.10]'
                : 'border-black/[0.16] dark:border-white/[0.16] hover:border-[#0071E3]/60 dark:hover:border-[#0A84FF]/60 bg-[#F5F5F7] dark:bg-[#141416] hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
            }`}
          >
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 border border-[#0071E3]/20 dark:border-[#0A84FF]/25 text-[#0071E3] dark:text-[#0A84FF] flex items-center justify-center group-hover:scale-105 transition-transform">
              <Upload className="w-8 h-8" />
            </div>

            <h3 className="text-base sm:text-lg font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] mb-1.5">
              Drop your file here
            </h3>

            <p className="text-xs sm:text-sm text-[#6E6E73] dark:text-[#98989D] max-w-md mx-auto leading-relaxed mb-6">
              or <span className="text-[#0071E3] dark:text-[#0A84FF] font-semibold underline">Browse Files</span> from your computer
            </p>

            <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#1E8EFF] text-white font-semibold text-xs transition-colors">
              <span>Select {FROM_FORMATS.find((f) => f.id === fromFormat)?.badge} File</span>
            </div>

            <div className="mt-8 pt-6 border-t border-black/[0.08] dark:border-white/[0.08] flex items-center justify-center gap-4 text-[11px] text-[#6E6E73] dark:text-[#98989D]">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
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
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.10]">
              <div className="flex items-center gap-3.5 min-w-0">
                {uploadedFile.thumbnail ? (
                  <div className="w-12 h-16 rounded-lg overflow-hidden border border-black/[0.08] dark:border-white/[0.10] bg-white shrink-0">
                    <img src={uploadedFile.thumbnail} alt="Preview" className="w-full h-full object-contain" />
                  </div>
                ) : (
                  <div className="w-11 h-11 rounded-xl bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 border border-[#0071E3]/20 dark:border-[#0A84FF]/25 text-[#0071E3] dark:text-[#0A84FF] flex items-center justify-center shrink-0">
                    <FileText className="w-6 h-6" />
                  </div>
                )}

                <div className="min-w-0 space-y-0.5">
                  <h4 className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate" title={uploadedFile.name}>
                    {uploadedFile.name}
                  </h4>
                  <div className="flex items-center gap-2 text-xs text-[#6E6E73] dark:text-[#98989D] tabular-nums">
                    <span className="font-mono text-[#1D1D1F] dark:text-[#F5F5F7] font-semibold">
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
                <GlassButton
                  type="button"
                  size="sm"
                  material="tinted"
                  disabled={isConverting}
                  onClick={onOpenUploader || handleReset}
                  className="bg-rose-500/12 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 text-xs font-semibold"
                  title="Switch document or select another file"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Change File</span>
                </GlassButton>
              </div>
            </div>

            {/* Smart PDF Format Detection Pill & Pipeline Banner */}
            {pdfClassification && (
              <div className="p-3.5 rounded-xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.10] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="flex items-start gap-2.5">
                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wide border shrink-0 ${
                    pdfClassification.category === 'scanned'
                      ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25'
                      : pdfClassification.category === 'table-heavy'
                      ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                      : 'bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 text-[#0071E3] dark:text-[#0A84FF] border-[#0071E3]/20 dark:border-[#0A84FF]/25'
                  }`}>
                    {pdfClassification.label}
                  </span>
                  <div>
                    <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">{pdfClassification.description}</span>
                    <span className="text-[#6E6E73] dark:text-[#98989D] block text-[11px]">Recommended pipeline: {pdfClassification.recommendedPipeline}</span>
                  </div>
                </div>
                {pdfClassification.isScanned && (
                  <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-500/12 px-2.5 py-1 rounded-lg border border-amber-500/25 shrink-0">
                    Auto OCR Enabled
                  </span>
                )}
              </div>
            )}

            {/* Collapsible Relevant Advanced Options */}
            <div className="border border-black/[0.08] dark:border-white/[0.10] rounded-xl overflow-hidden bg-[#F5F5F7] dark:bg-[#141416] transition-colors">
              <button
                type="button"
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="w-full p-3.5 flex items-center justify-between text-xs font-semibold text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Settings2 className="w-3.5 h-3.5 text-[#0071E3] dark:text-[#0A84FF]" />
                  <span>Advanced options for {cleanTargetLabel}</span>
                </span>
                <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${showAdvanced ? 'rotate-180' : ''}`} />
              </button>

              {showAdvanced && (
                <div className="p-4 pt-1 border-t border-black/[0.08] dark:border-white/[0.08] space-y-4 text-xs animate-in fade-in">
                  {/* PDF -> JPG/PNG Options */}
                  {(toFormat === 'jpg' || toFormat === 'png') && fromFormat === 'pdf' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <GlassSelect
                        label={<span className="text-xs text-[#1D1D1F] dark:text-[#F5F5F7] font-semibold">Image DPI Resolution</span>}
                        value={String(options.imageDpi)}
                        onValueChange={(val) => val && setOptions({ ...options, imageDpi: parseInt(val, 10) })}
                        className="w-full"
                        options={[
                          { value: '72', label: '72 DPI (Standard Web / Smallest)' },
                          { value: '150', label: '150 DPI (Balanced / Recommended)' },
                          { value: '300', label: '300 DPI (High Print Quality)' },
                        ]}
                      />

                      <GlassSelect
                        label={<span className="text-xs text-[#1D1D1F] dark:text-[#F5F5F7] font-semibold">Quality Compression</span>}
                        value={String(options.imageQuality)}
                        onValueChange={(val) => val && setOptions({ ...options, imageQuality: parseFloat(val) })}
                        className="w-full"
                        options={[
                          { value: '0.8', label: 'Standard (80%)' },
                          { value: '0.92', label: 'High Quality (92% - Default)' },
                          { value: '1', label: 'Maximum Quality (100%)' },
                        ]}
                      />
                    </div>
                  )}

                  {/* JPG/PNG -> PDF Options */}
                  {fromFormat === 'image' && toFormat === 'pdf' && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <GlassSelect
                        label={<span className="text-xs text-[#1D1D1F] dark:text-[#F5F5F7] font-semibold">Page Size</span>}
                        value={options.pageSize}
                        onValueChange={(val) => val && setOptions({ ...options, pageSize: val as any })}
                        className="w-full"
                        options={[
                          { value: 'a4', label: 'A4 Standard' },
                          { value: 'letter', label: 'US Letter' },
                          { value: 'fit', label: 'Fit to Image' },
                        ]}
                      />

                      <GlassSelect
                        label={<span className="text-xs text-[#1D1D1F] dark:text-[#F5F5F7] font-semibold">Orientation</span>}
                        value={options.orientation}
                        onValueChange={(val) => val && setOptions({ ...options, orientation: val as any })}
                        className="w-full"
                        options={[
                          { value: 'auto', label: 'Auto (Match Image Ratio)' },
                          { value: 'portrait', label: 'Portrait' },
                          { value: 'landscape', label: 'Landscape' },
                        ]}
                      />

                      <GlassSelect
                        label={<span className="text-xs text-[#1D1D1F] dark:text-[#F5F5F7] font-semibold">Page Margins</span>}
                        value={options.margin}
                        onValueChange={(val) => val && setOptions({ ...options, margin: val as any })}
                        className="w-full"
                        options={[
                          { value: 'none', label: 'No Margin (Full Bleed)' },
                          { value: 'small', label: 'Small Margin (15pt)' },
                          { value: 'normal', label: 'Normal Margin (36pt)' },
                        ]}
                      />
                    </div>
                  )}

                  {/* PDF -> Word Options */}
                  {fromFormat === 'pdf' && toFormat === 'word' && (
                    <div className="pt-1">
                      <Checkbox
                        size="sm"
                        color="#0A84FF"
                        checked={options.preserveLayout !== false}
                        onChange={(checked) => setOptions({ ...options, preserveLayout: checked })}
                        label="Preserve document heading hierarchy and line spacing in Word"
                      />
                    </div>
                  )}

                  {/* Fallback info when no special settings needed */}
                  {!((toFormat === 'jpg' || toFormat === 'png') && fromFormat === 'pdf') &&
                    !(fromFormat === 'image' && toFormat === 'pdf') &&
                    !(fromFormat === 'pdf' && toFormat === 'word') && (
                      <p className="text-[#6E6E73] dark:text-[#98989D] text-[11px]">
                        Smart automatic parameters configured for high-fidelity conversion.
                      </p>
                    )}
                </div>
              )}
            </div>

            {/* PROCESSING PROGRESS BAR */}
            {isConverting && (
              <div className="p-5 rounded-2xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.10] space-y-3 animate-in fade-in">
                <div className="flex items-center justify-between text-xs tabular-nums">
                  <span className="text-[#1D1D1F] dark:text-[#F5F5F7] font-semibold flex items-center gap-2">
                    <RefreshCw className="w-3.5 h-3.5 text-[#0071E3] dark:text-[#0A84FF] animate-spin" />
                    <span>{progressMessage}</span>
                  </span>
                  <span className="font-mono font-semibold text-[#0071E3] dark:text-[#0A84FF]">{progressPercent}%</span>
                </div>

                <div className="w-full bg-black/[0.06] dark:bg-white/[0.08] rounded-full h-2 overflow-hidden">
                  <div
                    className="bg-[#0071E3] dark:bg-[#0A84FF] h-full rounded-full transition-all duration-200"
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
                className="p-6 rounded-2xl bg-[#F5F5F7] dark:bg-[#141416] border border-emerald-500/25 space-y-4 animate-in fade-in zoom-in-98"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">✓ Conversion complete</h3>
                    <p className="text-xs text-[#6E6E73] dark:text-[#98989D] tabular-nums">
                      Processed in {(conversionResult.durationMs / 1000).toFixed(1)}s • {formatFileSize(conversionResult.fileSize)}
                      {conversionResult.fileCount && conversionResult.fileCount > 1 ? ` • ${conversionResult.fileCount} files in ZIP` : ''}
                    </p>
                  </div>
                </div>

                <div className="p-3 bg-white dark:bg-[#1C1C1E] rounded-xl border border-black/[0.08] dark:border-white/[0.10] flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                    {conversionResult.fileName}
                  </span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 shrink-0">
                    Ready
                  </span>
                </div>

                {conversionResult.mimeType === 'application/json' && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">JSON output preview</h4>
                    <pre className="max-h-72 overflow-auto rounded-xl border border-black/[0.08] dark:border-white/[0.10] bg-white dark:bg-[#0D0D0F] p-3 text-xs leading-relaxed text-emerald-700 dark:text-emerald-300 whitespace-pre-wrap break-words font-mono">{new TextDecoder().decode(conversionResult.fileBytes.slice(0, 16000))}</pre>
                    {conversionResult.fileBytes.length > 16000 && <p className="text-xs text-[#6E6E73] dark:text-[#98989D]">Preview limited to the first 16 KB. Downloads include the full output.</p>}
                    <GlassButton
                      type="button"
                      size="md"
                      material="tinted"
                      className="w-full bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-[#1D1D1F] dark:text-[#F5F5F7] font-semibold text-xs"
                      onClick={() => {
                        try {
                          const jsonl = pdfJsonToJsonl(new TextDecoder().decode(conversionResult.fileBytes));
                          triggerFileDownload(new TextEncoder().encode(jsonl), conversionResult.fileName.replace(/\.json$/i, '.jsonl'));
                        } catch {
                          setErrorMessage('Unable to export JSONL from this conversion. Download JSON instead.');
                        }
                      }}
                    >
                      Download JSONL (one record per page)
                    </GlassButton>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
                  <GlassButton
                    type="button"
                    size="lg"
                    material="tinted"
                    onClick={() => triggerFileDownload(conversionResult.fileBytes, conversionResult.fileName)}
                    className="w-full sm:w-auto flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs"
                  >
                    <Download className="w-4 h-4" />
                    <span>{conversionResult.mimeType === 'application/json' ? 'Download JSON' : 'Download File'}</span>
                  </GlassButton>

                  <GlassButton
                    type="button"
                    size="lg"
                    material="tinted"
                    onClick={handleReset}
                    className="w-full sm:w-auto bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-[#1D1D1F] dark:text-[#F5F5F7] font-semibold text-xs"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Convert Another</span>
                  </GlassButton>
                </div>
              </div>
            )}

            {/* DYNAMIC PRIMARY ACTION BUTTON */}
            {!conversionResult && (
              <div>
                <GlassButton
                  type="button"
                  size="xl"
                  material="tinted"
                  disabled={isConverting}
                  onClick={handleExecuteConversion}
                  className="w-full bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#1E8EFF] text-white font-semibold text-sm"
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
                </GlassButton>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
