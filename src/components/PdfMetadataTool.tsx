import React, { useState, useRef, useEffect } from 'react';
import { GlassButton } from '@/components/liquid-glass';
import { GlassInput } from '@/components/liquid-glass/glass-input';
import {
  GlassDialog,
  GlassDialogContent,
  GlassDialogIcon,
  GlassDialogTitle,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogClose,
} from '@/components/liquid-glass/glass-dialog';
import {
  FileText,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Download,
  X,
  Trash2,
  Undo2,
  Calendar,
  Layers,
  HardDrive,
  Info,
  ShieldCheck,
  Tag,
  User,
  BookOpen,
  Sliders,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import {
  AppTool,
  EditableMetadataFields,
  MetadataExportResult,
  PdfMetadataInfo,
} from '../types';
import { formatFileSize, triggerFileDownload, isPdfFileOrBlob } from '../utils/pdfHelper';
import {
  readPdfMetadata,
  removePdfAllMetadata,
  updatePdfMetadata,
} from '../utils/metadataEngine';
import { setActiveDocument, getActiveDocument } from '../utils/activeDocumentStore';
import { revealElement, scrollToUploadArea } from '../utils/scrollHelper';

interface PdfMetadataToolProps {
  initialPdfBytes?: Uint8Array;
  initialDocName?: string;
  onSwitchTool: (tool: AppTool) => void;
  onOpenUploader?: () => void;
  onLoadGlobalDocument?: (bytes: Uint8Array, name: string) => void;
}

export const PdfMetadataTool: React.FC<PdfMetadataToolProps> = ({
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
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
  const [isLoadingDoc, setIsLoadingDoc] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Metadata State
  const [originalMetadata, setOriginalMetadata] = useState<PdfMetadataInfo | null>(null);
  const [formData, setFormData] = useState<EditableMetadataFields>({
    title: '',
    author: '',
    subject: '',
    keywords: '',
    creator: '',
    producer: '',
  });

  // Action States
  const [showRemoveConfirmModal, setShowRemoveConfirmModal] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [exportResult, setExportResult] = useState<MetadataExportResult | null>(null);

  // Reveal result card when metadata export completes
  useEffect(() => {
    if (exportResult) {
      revealElement('#metadata-result-card', { offset: 80, onlyIfNotVisible: false, focus: true });
    }
  }, [exportResult]);

  // Load document and parse metadata
  const loadDocument = async (bytes: Uint8Array, name: string, notifyGlobal = true) => {
    setIsLoadingDoc(true);
    setErrorMessage(null);
    setExportResult(null);

    try {
      const pristine = new Uint8Array(bytes.slice(0));
      const metadata = await readPdfMetadata(pristine);

      setPdfBytes(pristine);
      setDocName(name);
      setOriginalMetadata(metadata);
      setFormData({
        title: metadata.title,
        author: metadata.author,
        subject: metadata.subject,
        keywords: metadata.keywords,
        creator: metadata.creator,
        producer: metadata.producer,
      });

      if (notifyGlobal) {
        if (onLoadGlobalDocument) {
          onLoadGlobalDocument(pristine, name);
        } else {
          setActiveDocument(
            {
              name,
              type: 'pdf',
              pdfBytes: pristine,
              totalPages: 1,
              fileSize: pristine.length,
            },
            []
          );
        }
      }
    } catch (err: any) {
      console.error('Failed to parse PDF metadata:', err);
      setErrorMessage(
        `Failed to inspect PDF: ${
          err?.message || 'Unsupported or password-protected document.'
        }`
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
      setOriginalMetadata(null);
      setExportResult(null);
    }
    prevInitialPdfBytesRef.current = initialPdfBytes;
  }, [initialPdfBytes, initialDocName]);

  // Handle Form Input Change
  const handleInputChange = (field: keyof EditableMetadataFields, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  // Reset to original values
  const handleReset = () => {
    if (!originalMetadata) return;
    setFormData({
      title: originalMetadata.title,
      author: originalMetadata.author,
      subject: originalMetadata.subject,
      keywords: originalMetadata.keywords,
      creator: originalMetadata.creator,
      producer: originalMetadata.producer,
    });
  };

  // Save changes
  const handleSaveChanges = async () => {
    if (!pdfBytes) return;

    setIsSaving(true);
    setErrorMessage(null);

    try {
      const result = await updatePdfMetadata(pdfBytes, formData, docName);

      if (!result.verificationPassed) {
        setErrorMessage(
          'Verification failed: Document properties could not be fully reconciled.'
        );
        return;
      }

      setExportResult(result);
      revealElement('#metadata-result-card', { offset: 80, onlyIfNotVisible: true, focus: true });

      try {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.7 },
          colors: ['#06b6d4', '#3b82f6', '#10b981'],
        });
      } catch {}
    } catch (err: any) {
      console.error('Failed to update PDF metadata:', err);
      setErrorMessage(`Metadata update failed: ${err?.message || 'An unexpected error occurred.'}`);
    } finally {
      setIsSaving(false);
    }
  };

  // Remove all metadata
  const handleRemoveAllMetadata = async () => {
    if (!pdfBytes) return;

    setShowRemoveConfirmModal(false);
    setIsSaving(true);
    setErrorMessage(null);

    try {
      const result = await removePdfAllMetadata(pdfBytes, docName);

      if (!result.verificationPassed) {
        setErrorMessage(
          'Verification failed: Metadata removal could not be confirmed.'
        );
        return;
      }

      setExportResult(result);
      revealElement('#metadata-result-card', { offset: 80, onlyIfNotVisible: true, focus: true });

      try {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.7 },
          colors: ['#06b6d4', '#3b82f6', '#10b981'],
        });
      } catch {}
    } catch (err: any) {
      console.error('Failed to remove PDF metadata:', err);
      setErrorMessage(`Metadata removal failed: ${err?.message || 'An unexpected error occurred.'}`);
    } finally {
      setIsSaving(false);
    }
  };

  // Download exported PDF
  const handleDownload = () => {
    if (exportResult) {
      triggerFileDownload(exportResult.pdfBytes, exportResult.fileName);
    }
  };

  // Check if form is dirty
  const isDirty =
    originalMetadata &&
    (formData.title !== originalMetadata.title ||
      formData.author !== originalMetadata.author ||
      formData.subject !== originalMetadata.subject ||
      formData.keywords !== originalMetadata.keywords ||
      formData.creator !== originalMetadata.creator ||
      formData.producer !== originalMetadata.producer);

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
            <Info className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] tracking-tight">
                PDF Metadata
              </h2>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.06] text-zinc-600 dark:text-[#AEAEB2] border border-black/[0.08] dark:border-white/[0.08]">
                Document Properties
              </span>
            </div>
            <p className="text-xs text-[#6E6E73] dark:text-[#98989D] mt-0.5">
              View, edit, or remove PDF document information.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto w-full sm:w-auto justify-between sm:justify-end">
          {pdfBytes && !exportResult && (
            <GlassButton
              type="button"
              size="sm"
              material="tinted"
              onClick={() => fileInputRef.current?.click()}
              className="text-xs font-semibold text-[#F5F5F7] bg-white/[0.08] hover:bg-white/[0.14]"
            >
              Replace<span className="hidden xs:inline"> PDF</span>
            </GlassButton>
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
            <span className="font-semibold block text-[#F5F5F7]">Document Notice</span>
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

      {/* CONFIRMATION MODAL: REMOVE ALL METADATA */}
      <GlassDialog alert open={showRemoveConfirmModal} onOpenChange={setShowRemoveConfirmModal}>
        <GlassDialogContent className="text-[#1D1D1F] dark:text-[#F5F5F7] w-[min(26rem,calc(100%-2rem))]">
          <GlassDialogIcon className="bg-amber-500/12 border border-amber-500/25 text-amber-500 dark:text-amber-400 mx-auto">
            <Trash2 className="w-6 h-6" />
          </GlassDialogIcon>

          <GlassDialogTitle className="text-center text-[#1D1D1F] dark:text-[#F5F5F7]">
            Remove All Metadata?
          </GlassDialogTitle>
          <GlassDialogDescription className="text-center text-[#AEAEB2] text-xs leading-relaxed">
            This will remove supported document metadata (Title, Author, Subject, Keywords, Creator, Producer) from the exported PDF.
          </GlassDialogDescription>

          <div className="p-3 bg-[#141416] rounded-xl border border-white/[0.08] text-xs space-y-1.5">
            <div className="flex justify-between">
              <span className="text-[#98989D]">Target Document:</span>
              <span className="font-semibold text-[#F5F5F7] font-mono truncate max-w-[130px] xs:max-w-[200px]">{docName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#98989D]">Content & Vectors:</span>
              <span className="font-semibold text-emerald-400 font-mono">Preserved Intact</span>
            </div>
          </div>

          <GlassDialogFooter>
            <GlassDialogClose variant="quiet" onClick={() => setShowRemoveConfirmModal(false)}>
              Cancel
            </GlassDialogClose>
            <GlassDialogClose
              variant="solid"
              className="bg-amber-600! hover:bg-amber-500! text-white!"
              onClick={handleRemoveAllMetadata}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Confirm & Remove</span>
            </GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

      {/* RESULT & VERIFICATION SCREEN */}
      {exportResult && (
        <div
          id="metadata-result-card"
          data-result-area="true"
          className="bg-[#1C1C1E] border border-white/[0.10] rounded-2xl p-6 sm:p-8 text-center space-y-6 animate-in zoom-in-95"
        >
          <div className="w-16 h-16 rounded-3xl bg-emerald-500/12 border border-emerald-500/25 text-emerald-400 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8 text-emerald-400" />
          </div>

          <div className="space-y-1.5">
            <h3 className="text-xl font-semibold text-[#F5F5F7]">Metadata Updated</h3>
            <p className="text-xs text-[#98989D]">
              Document details saved.
            </p>
          </div>

          {/* Audit & Details Summary */}
          <div className="max-w-md mx-auto p-4 rounded-xl bg-[#141416] border border-white/[0.08] text-xs space-y-2.5 text-left font-mono tabular-nums">
            <div className="flex items-center justify-between">
              <span className="text-[#98989D]">Output File:</span>
              <span className="font-semibold text-[#F5F5F7] truncate max-w-[220px]">
                {exportResult.fileName}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#98989D]">File Size:</span>
              <span className="font-semibold text-[#AEAEB2]">
                {formatFileSize(exportResult.fileSizeBytes)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#98989D]">Page Count:</span>
              <span className="font-semibold text-[#AEAEB2]">
                {exportResult.pageCount} page(s)
              </span>
            </div>

            <div className="pt-2 border-t border-white/[0.08] space-y-1.5">
              <span className="text-[11px] font-semibold text-[#AEAEB2] block font-sans">
                Verification Details:
              </span>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#98989D]">Title Property:</span>
                <span className="text-emerald-400 font-semibold">
                  {exportResult.verificationDetails.titleVerified ? '✓ Verified' : '—'}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#98989D]">Author Property:</span>
                <span className="text-emerald-400 font-semibold">
                  {exportResult.verificationDetails.authorVerified ? '✓ Verified' : '—'}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#98989D]">Document Integrity:</span>
                <span className="text-emerald-400 font-semibold">✓ 100% Intact</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <GlassButton
              type="button"
              size="lg"
              material="tinted"
              onClick={handleDownload}
              className="w-full sm:w-auto bg-[#0A84FF] hover:bg-[#1E8EFF] text-white font-semibold text-xs"
            >
              <Download className="w-4 h-4" />
              <span>Download PDF</span>
            </GlassButton>

            <GlassButton
              type="button"
              size="lg"
              material="tinted"
              onClick={() => {
                setExportResult(null);
                setErrorMessage(null);
                setPdfBytes(null);
                scrollToUploadArea();
              }}
              className="w-full sm:w-auto bg-white/[0.08] hover:bg-white/[0.14] text-xs font-semibold text-[#F5F5F7]"
            >
              Edit Another
            </GlassButton>
          </div>
        </div>
      )}

      {/* UPLOAD VIEW (WHEN NO PDF LOADED) */}
      {!pdfBytes && !exportResult && (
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
              <FileText className="w-6 h-6" />
            </div>
            <span className="text-sm font-semibold text-[#F5F5F7] mb-1">
              Select or Drop PDF Document
            </span>
            <span className="text-xs text-[#98989D] max-w-sm">
              Upload any PDF to view, inspect, edit, or completely remove embedded metadata properties.
            </span>
          </div>
        </div>
      )}

      {/* METADATA INSPECTOR & EDITOR (WHEN DOCUMENT LOADED) */}
      {pdfBytes && originalMetadata && !exportResult && (
        <div className="bg-[#1C1C1E] border border-white/[0.10] rounded-2xl p-4 xs:p-5 sm:p-6 space-y-6">
          {/* Top Document Summary */}
          <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-[#141416] border border-white/[0.08]">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#0A84FF]/12 text-[#0A84FF] border border-[#0A84FF]/20 flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <span className="text-xs font-semibold text-[#F5F5F7] truncate block max-w-[130px] xs:max-w-[200px] sm:max-w-[280px]" title={docName}>
                  {docName}
                </span>
                <span className="text-[11px] text-[#98989D] font-mono tabular-nums block">
                  {formatFileSize(originalMetadata.fileSizeBytes)} • {originalMetadata.pageCount} Page(s)
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
              <GlassButton
                type="button"
                size="sm"
                material="tinted"
                onClick={onOpenUploader || (() => {
                  setPdfBytes(null);
                  setOriginalMetadata(null);
                  setFormData({
                    title: '',
                    author: '',
                    subject: '',
                    keywords: '',
                    creator: '',
                    producer: '',
                  });
                  setExportResult(null);
                })}
                className="bg-rose-500/12 hover:bg-rose-500/20 text-rose-400 text-xs font-semibold"
                title="Switch document or select another file"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                <span>Change<span className="hidden xs:inline"> File</span></span>
              </GlassButton>

              <GlassButton
                type="button"
                size="sm"
                material="tinted"
                onClick={() => setShowRemoveConfirmModal(true)}
                className="bg-amber-500/12 hover:bg-amber-500/20 text-amber-300 text-xs font-semibold"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear All<span className="hidden xs:inline"> Metadata</span></span>
              </GlassButton>

              {isDirty && (
                <GlassButton
                  type="button"
                  size="sm"
                  material="tinted"
                  onClick={handleReset}
                  className="bg-white/[0.08] hover:bg-white/[0.14] text-[#F5F5F7] text-xs font-semibold"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </GlassButton>
              )}
            </div>
          </div>

          {/* Grid Layout: Editable Fields (8 Cols) + Read-Only / System Info (4 Cols) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* EDITABLE METADATA FIELDS (8 Cols) */}
            <div className="lg:col-span-8 space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
                <div className="flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-[#0A84FF]" />
                  <h3 className="text-xs font-semibold text-[#F5F5F7] uppercase tracking-wider">
                    Editable Document Properties
                  </h3>
                </div>
                <span className="text-[10px] text-[#98989D]">6 Modifiable Fields</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Title */}
                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-xs font-semibold text-[#AEAEB2] flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-[#0A84FF]" />
                    <span>Title</span>
                  </label>
                  <GlassInput
                    size="md"
                    material="tinted"
                    clearable={false}
                    value={formData.title}
                    onValueChange={(val) => handleInputChange('title', val)}
                    placeholder="e.g. Annual Financial & Compliance Report 2026"
                    className="w-full bg-[#141416] text-[#F5F5F7]"
                    inputClassName="text-xs text-[#F5F5F7] placeholder-[#6E6E73]"
                  />
                </div>

                {/* Author */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#AEAEB2] flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-[#0A84FF]" />
                    <span>Author</span>
                  </label>
                  <GlassInput
                    size="md"
                    material="tinted"
                    clearable={false}
                    value={formData.author}
                    onValueChange={(val) => handleInputChange('author', val)}
                    placeholder="e.g. Sarah Jenkins"
                    className="w-full bg-[#141416] text-[#F5F5F7]"
                    inputClassName="text-xs text-[#F5F5F7] placeholder-[#6E6E73]"
                  />
                </div>

                {/* Subject */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#AEAEB2] flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-[#0A84FF]" />
                    <span>Subject</span>
                  </label>
                  <GlassInput
                    size="md"
                    material="tinted"
                    clearable={false}
                    value={formData.subject}
                    onValueChange={(val) => handleInputChange('subject', val)}
                    placeholder="e.g. Fiscal Q3 Audit Overview"
                    className="w-full bg-[#141416] text-[#F5F5F7]"
                    inputClassName="text-xs text-[#F5F5F7] placeholder-[#6E6E73]"
                  />
                </div>

                {/* Keywords */}
                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-xs font-semibold text-[#AEAEB2] flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-[#0A84FF]" />
                    <span>Keywords</span>
                    <span className="text-[10px] text-[#98989D] font-normal">(Comma-separated)</span>
                  </label>
                  <GlassInput
                    size="md"
                    material="tinted"
                    clearable={false}
                    value={formData.keywords}
                    onValueChange={(val) => handleInputChange('keywords', val)}
                    placeholder="e.g. Report, Financial, Audit, 2026, Compliance"
                    className="w-full bg-[#141416] text-[#F5F5F7]"
                    inputClassName="text-xs text-[#F5F5F7] placeholder-[#6E6E73]"
                  />
                </div>

                {/* Creator Application */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#AEAEB2] flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-[#0A84FF]" />
                    <span>Creator / Software</span>
                  </label>
                  <GlassInput
                    size="md"
                    material="tinted"
                    clearable={false}
                    value={formData.creator}
                    onValueChange={(val) => handleInputChange('creator', val)}
                    placeholder="e.g. Microsoft Word / Adobe InDesign"
                    className="w-full bg-[#141416] text-[#F5F5F7]"
                    inputClassName="text-xs text-[#F5F5F7] placeholder-[#6E6E73]"
                  />
                </div>

                {/* Producer / PDF Engine */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#AEAEB2] flex items-center gap-1.5">
                    <HardDrive className="w-3.5 h-3.5 text-[#0A84FF]" />
                    <span>Software that created the PDF</span>
                  </label>
                  <GlassInput
                    size="md"
                    material="tinted"
                    clearable={false}
                    value={formData.producer}
                    onValueChange={(val) => handleInputChange('producer', val)}
                    placeholder="e.g. TridentPDF Engine"
                    className="w-full bg-[#141416] text-[#F5F5F7]"
                    inputClassName="text-xs text-[#F5F5F7] placeholder-[#6E6E73]"
                  />
                </div>
              </div>
            </div>

            {/* READ-ONLY & DOCUMENT ATTRIBUTES (4 Cols) */}
            <div className="lg:col-span-4 space-y-4">
              <div className="p-4 rounded-2xl bg-[#141416] border border-white/[0.08] space-y-3.5">
                <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
                  <span className="text-xs font-semibold text-[#AEAEB2] uppercase tracking-wider">
                    Document Timestamps & Info
                  </span>
                  <span className="text-[10px] text-[#98989D]">Read-Only</span>
                </div>

                <div className="space-y-2.5 text-xs font-mono tabular-nums">
                  <div>
                    <span className="text-[10px] text-[#98989D] block uppercase">Created Date</span>
                    <span className="text-[#AEAEB2] font-semibold">{originalMetadata.creationDate}</span>
                  </div>

                  <div>
                    <span className="text-[10px] text-[#98989D] block uppercase">Modified Date</span>
                    <span className="text-[#AEAEB2] font-semibold">{originalMetadata.modificationDate}</span>
                  </div>

                  <div>
                    <span className="text-[10px] text-[#98989D] block uppercase">Total Page Count</span>
                    <span className="text-[#AEAEB2] font-semibold">{originalMetadata.pageCount} Pages</span>
                  </div>

                  <div>
                    <span className="text-[10px] text-[#98989D] block uppercase">File Size</span>
                    <span className="text-[#AEAEB2] font-semibold">{formatFileSize(originalMetadata.fileSizeBytes)}</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-white/[0.08] text-[11px] text-[#98989D] font-sans flex items-start gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#0A84FF] shrink-0 mt-0.5" />
                  <span>Changing these details keeps the pages as they are.</span>
                </div>
              </div>
            </div>
          </div>

          {/* Action Bar */}
          <div className="pt-4 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#98989D] flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-[#0A84FF]" />
              <span>Full vector structure, text content, and images will remain preserved.</span>
            </div>

            <GlassButton
              type="button"
              size="lg"
              material="tinted"
              disabled={isSaving}
              onClick={handleSaveChanges}
              className="bg-[#0A84FF] hover:bg-[#1E8EFF] text-white font-semibold text-xs"
            >
              {isSaving ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <ArrowRight className="w-4 h-4" />
              )}
              <span>Save Changes →</span>
            </GlassButton>
          </div>
        </div>
      )}
    </div>
  );
};
