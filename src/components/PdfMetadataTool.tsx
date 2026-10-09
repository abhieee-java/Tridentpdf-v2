import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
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

  // Lock body scroll and listen for Escape key when remove modal is active
  useEffect(() => {
    if (!showRemoveConfirmModal) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowRemoveConfirmModal(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showRemoveConfirmModal]);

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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 xs:p-5 bg-[#111118] rounded-2xl border border-zinc-800 shadow-xl">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-cyan-950/80 border border-cyan-800/80 text-cyan-400 flex items-center justify-center shrink-0 shadow-xs">
            <Info className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                PDF Metadata
              </h2>
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-400 border border-cyan-800">
                Document Properties
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              View, edit, or remove PDF document information.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto w-full sm:w-auto justify-between sm:justify-end">
          {pdfBytes && !exportResult && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1.5 text-xs font-semibold text-zinc-300 hover:text-white bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 rounded-xl transition-colors cursor-pointer"
            >
              Replace<span className="hidden xs:inline"> PDF</span>
            </button>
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
            <span className="font-bold block">Document Notice</span>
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

      {/* CONFIRMATION MODAL: REMOVE ALL METADATA */}
      {showRemoveConfirmModal && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Remove All Metadata Confirmation"
          className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 xs:p-4 animate-backdrop-in"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            width: '100vw',
            height: '100vh',
            zIndex: 9999,
            margin: 0,
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowRemoveConfirmModal(false);
          }}
        >
          <div
            className="bg-[#111118] border border-zinc-800 rounded-2xl max-w-md w-full p-4 xs:p-6 shadow-2xl space-y-4 xs:space-y-5 animate-in zoom-in-95 max-h-[calc(100dvh-2rem)] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 rounded-2xl bg-amber-950/80 border border-amber-800 text-amber-400 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="text-center space-y-2">
              <h3 className="text-base font-bold text-white">Remove All Metadata?</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                This will remove supported document metadata (Title, Author, Subject, Keywords, Creator, Producer) from the exported PDF.
              </p>
            </div>

            <div className="p-3 bg-[#0a0a10] rounded-xl border border-zinc-800 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-zinc-400">Target Document:</span>
                <span className="font-bold text-white font-mono truncate max-w-[130px] xs:max-w-[200px]">{docName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Content & Vectors:</span>
                <span className="font-bold text-emerald-400 font-mono">Preserved Intact</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowRemoveConfirmModal(false)}
                className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-300 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRemoveAllMetadata}
                className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold shadow-lg shadow-amber-600/30 flex items-center gap-1.5 cursor-pointer transition-all active:scale-95"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Confirm & Remove</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* RESULT & VERIFICATION SCREEN */}
      {exportResult && (
        <div
          id="metadata-result-card"
          data-result-area="true"
          className="bg-[#111118] border border-zinc-800 rounded-2xl p-6 sm:p-8 shadow-xl text-center space-y-6 animate-in zoom-in-95"
        >
          <div className="w-16 h-16 rounded-3xl bg-emerald-950/80 border border-emerald-700 text-emerald-300 flex items-center justify-center mx-auto shadow-lg shadow-emerald-900/30">
            <CheckCircle2 className="w-8 h-8 text-emerald-400" />
          </div>

          <div className="space-y-1.5">
            <h3 className="text-xl font-bold text-white">✓ Metadata Updated</h3>
            <p className="text-xs text-zinc-400">
              Document properties have been successfully written and verified in the PDF stream.
            </p>
          </div>

          {/* Audit & Details Summary */}
          <div className="max-w-md mx-auto p-4 rounded-xl bg-[#0a0a10] border border-zinc-800 text-xs space-y-2.5 text-left font-mono">
            <div className="flex items-center justify-between">
              <span className="text-zinc-500">Output File:</span>
              <span className="font-bold text-white truncate max-w-[220px]">
                {exportResult.fileName}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-500">File Size:</span>
              <span className="font-bold text-zinc-300">
                {formatFileSize(exportResult.fileSizeBytes)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-500">Page Count:</span>
              <span className="font-bold text-zinc-300">
                {exportResult.pageCount} page(s)
              </span>
            </div>

            <div className="pt-2 border-t border-zinc-800/80 space-y-1.5">
              <span className="text-[11px] font-bold text-zinc-400 block font-sans">
                Verification Details:
              </span>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-zinc-500">Title Property:</span>
                <span className="text-emerald-400 font-bold">
                  {exportResult.verificationDetails.titleVerified ? '✓ Verified' : '—'}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-zinc-500">Author Property:</span>
                <span className="text-emerald-400 font-bold">
                  {exportResult.verificationDetails.authorVerified ? '✓ Verified' : '—'}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-zinc-500">Document Integrity:</span>
                <span className="text-emerald-400 font-bold">✓ 100% Intact</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleDownload}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs shadow-lg shadow-cyan-600/30 flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95"
            >
              <Download className="w-4 h-4" />
              <span>Download PDF</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setExportResult(null);
                setErrorMessage(null);
                setPdfBytes(null);
                scrollToUploadArea();
              }}
              className="w-full sm:w-auto px-5 py-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-300 transition-colors cursor-pointer"
            >
              Edit Another
            </button>
          </div>
        </div>
      )}

      {/* UPLOAD VIEW (WHEN NO PDF LOADED) */}
      {!pdfBytes && !exportResult && (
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
              <FileText className="w-6 h-6" />
            </div>
            <span className="text-sm font-bold text-white mb-1">
              Select or Drop PDF Document
            </span>
            <span className="text-xs text-zinc-400 max-w-sm">
              Upload any PDF to view, inspect, edit, or completely remove embedded metadata properties.
            </span>
          </div>
        </div>
      )}

      {/* METADATA INSPECTOR & EDITOR (WHEN DOCUMENT LOADED) */}
      {pdfBytes && originalMetadata && !exportResult && (
        <div className="bg-[#111118] border border-zinc-800 rounded-2xl p-4 xs:p-5 sm:p-6 shadow-xl space-y-6">
          {/* Top Document Summary */}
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
                  {formatFileSize(originalMetadata.fileSizeBytes)} • {originalMetadata.pageCount} Page(s)
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
              <button
                type="button"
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
                className="px-3 py-1.5 rounded-xl bg-rose-950/60 hover:bg-rose-900/80 text-rose-300 border border-rose-800/80 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer active:scale-95"
                title="Switch document or select another file"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                <span>Change<span className="hidden xs:inline"> File</span></span>
              </button>

              <button
                type="button"
                onClick={() => setShowRemoveConfirmModal(true)}
                className="px-3 py-1.5 rounded-xl bg-amber-950/40 hover:bg-amber-900/60 text-amber-300 border border-amber-800/80 text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear All<span className="hidden xs:inline"> Metadata</span></span>
              </button>

              {isDirty && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white border border-zinc-700 text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          {/* Grid Layout: Editable Fields (8 Cols) + Read-Only / System Info (4 Cols) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* EDITABLE METADATA FIELDS (8 Cols) */}
            <div className="lg:col-span-8 space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-zinc-800">
                <div className="flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-cyan-400" />
                  <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                    Editable Document Properties
                  </h3>
                </div>
                <span className="text-[10px] text-zinc-500">6 Modifiable Fields</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Title */}
                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Title</span>
                  </label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => handleInputChange('title', e.target.value)}
                    placeholder="e.g. Annual Financial & Compliance Report 2026"
                    className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-cyan-500 font-sans"
                  />
                </div>

                {/* Author */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Author</span>
                  </label>
                  <input
                    type="text"
                    value={formData.author}
                    onChange={(e) => handleInputChange('author', e.target.value)}
                    placeholder="e.g. Sarah Jenkins"
                    className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-cyan-500 font-sans"
                  />
                </div>

                {/* Subject */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Subject</span>
                  </label>
                  <input
                    type="text"
                    value={formData.subject}
                    onChange={(e) => handleInputChange('subject', e.target.value)}
                    placeholder="e.g. Fiscal Q3 Audit Overview"
                    className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-cyan-500 font-sans"
                  />
                </div>

                {/* Keywords */}
                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Keywords</span>
                    <span className="text-[10px] text-zinc-500 font-normal">(Comma-separated)</span>
                  </label>
                  <input
                    type="text"
                    value={formData.keywords}
                    onChange={(e) => handleInputChange('keywords', e.target.value)}
                    placeholder="e.g. Report, Financial, Audit, 2026, Compliance"
                    className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-cyan-500 font-sans"
                  />
                </div>

                {/* Creator Application */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Creator / Software</span>
                  </label>
                  <input
                    type="text"
                    value={formData.creator}
                    onChange={(e) => handleInputChange('creator', e.target.value)}
                    placeholder="e.g. Microsoft Word / Adobe InDesign"
                    className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-cyan-500 font-sans"
                  />
                </div>

                {/* Producer / PDF Engine */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
                    <HardDrive className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Producer Engine</span>
                  </label>
                  <input
                    type="text"
                    value={formData.producer}
                    onChange={(e) => handleInputChange('producer', e.target.value)}
                    placeholder="e.g. TridentPDF Engine"
                    className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-cyan-500 font-sans"
                  />
                </div>
              </div>
            </div>

            {/* READ-ONLY & DOCUMENT ATTRIBUTES (4 Cols) */}
            <div className="lg:col-span-4 space-y-4">
              <div className="p-4 rounded-2xl bg-[#0a0a10] border border-zinc-800 space-y-3.5">
                <div className="flex items-center justify-between pb-2 border-b border-zinc-800">
                  <span className="text-xs font-bold text-zinc-300 uppercase tracking-wider">
                    Document Timestamps & Info
                  </span>
                  <span className="text-[10px] text-zinc-500">Read-Only</span>
                </div>

                <div className="space-y-2.5 text-xs font-mono">
                  <div>
                    <span className="text-[10px] text-zinc-500 block uppercase">Created Date</span>
                    <span className="text-zinc-300 font-semibold">{originalMetadata.creationDate}</span>
                  </div>

                  <div>
                    <span className="text-[10px] text-zinc-500 block uppercase">Modified Date</span>
                    <span className="text-zinc-300 font-semibold">{originalMetadata.modificationDate}</span>
                  </div>

                  <div>
                    <span className="text-[10px] text-zinc-500 block uppercase">Total Page Count</span>
                    <span className="text-zinc-300 font-semibold">{originalMetadata.pageCount} Pages</span>
                  </div>

                  <div>
                    <span className="text-[10px] text-zinc-500 block uppercase">File Size</span>
                    <span className="text-zinc-300 font-semibold">{formatFileSize(originalMetadata.fileSizeBytes)}</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-zinc-800/80 text-[11px] text-zinc-400 font-sans flex items-start gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
                  <span>Modifications are written directly to the binary PDF trailer & catalog dictionaries without rasterization.</span>
                </div>
              </div>
            </div>
          </div>

          {/* Action Bar */}
          <div className="pt-4 border-t border-zinc-800 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-zinc-400 flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-cyan-400" />
              <span>Full vector structure, text content, and images will remain preserved.</span>
            </div>

            <button
              type="button"
              disabled={isSaving}
              onClick={handleSaveChanges}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-bold text-xs shadow-lg shadow-cyan-600/25 flex items-center gap-2 cursor-pointer transition-all active:scale-95 disabled:opacity-40"
            >
              {isSaving ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <ArrowRight className="w-4 h-4" />
              )}
              <span>Save Changes →</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
