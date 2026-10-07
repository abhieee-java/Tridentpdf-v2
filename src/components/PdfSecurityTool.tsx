import React, { useState, useRef, useEffect } from 'react';
import {
  Lock,
  Unlock,
  KeyRound,
  ShieldCheck,
  ShieldAlert,
  Upload,
  FileText,
  CheckCircle2,
  RefreshCw,
  Download,
  X,
  AlertTriangle,
  Eye,
  EyeOff,
  Printer,
  Copy,
  Edit,
  PenTool,
  CheckSquare,
  ArrowRight,
  Shield,
  FileCheck,
  Trash2
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { AppTool, SecurityMode, SecurityProtectOptions, SecurityResult } from '../types';
import { formatFileSize, inspectPdfQuickly, triggerFileDownload } from '../utils/pdfHelper';
import { inspectPdfEncryption, protectPdf, unlockPdf, PdfEncryptionStatus } from '../utils/securityHelper';
import { setActiveDocument, getActiveDocument } from '../utils/activeDocumentStore';
import { revealElement, scrollToUploadArea } from '../utils/scrollHelper';

interface PdfSecurityToolProps {
  initialPdfBytes?: Uint8Array;
  initialDocName?: string;
  onSwitchTool: (tool: AppTool) => void;
  onOpenUploader?: () => void;
  onLoadGlobalDocument?: (bytes: Uint8Array, name: string) => void;
}

export const PdfSecurityTool: React.FC<PdfSecurityToolProps> = ({
  initialPdfBytes,
  initialDocName,
  onSwitchTool,
  onOpenUploader,
  onLoadGlobalDocument,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Active Tab Mode: Protect vs Unlock
  const [activeMode, setActiveMode] = useState<SecurityMode>('protect');

  // Document State
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [fileSize, setFileSize] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isLoadingDoc, setIsLoadingDoc] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [encryptionStatus, setEncryptionStatus] = useState<PdfEncryptionStatus | null>(null);

  // Password Input States (Protect Mode)
  const [protectPassword, setProtectPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [showProtectPassword, setShowProtectPassword] = useState<boolean>(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState<boolean>(false);

  // Permissions (Protect Mode)
  const [allowPrinting, setAllowPrinting] = useState<boolean>(true);
  const [allowCopying, setAllowCopying] = useState<boolean>(true);
  const [allowModifying, setAllowModifying] = useState<boolean>(false);
  const [allowAnnotating, setAllowAnnotating] = useState<boolean>(true);
  const [allowFillingForms, setAllowFillingForms] = useState<boolean>(true);

  // Password Input State (Unlock Mode)
  const [unlockPassword, setUnlockPassword] = useState<string>('');
  const [showUnlockPassword, setShowUnlockPassword] = useState<boolean>(false);

  // Processing & Result States
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [result, setResult] = useState<SecurityResult | null>(null);

  // Revoke security result blob URL when result changes or unmounts
  useEffect(() => {
    return () => {
      if (result?.blobUrl) {
        try {
          URL.revokeObjectURL(result.blobUrl);
        } catch {}
      }
    };
  }, [result]);

  // Reveal result card when security operation completes
  useEffect(() => {
    if (result) {
      revealElement('#security-result-card', { offset: 80, onlyIfNotVisible: false, focus: true });
    }
  }, [result]);

  const prevInitialPdfBytesRef = useRef<Uint8Array | undefined>(initialPdfBytes);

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
    setResult(null);

    try {
      const cleanBytes = new Uint8Array(bytes.slice(0));
      const encStatus = await inspectPdfEncryption(cleanBytes);
      setEncryptionStatus(encStatus);

      // Auto switch mode if encrypted document is uploaded
      if (encStatus.isProtected && activeMode === 'protect') {
        setActiveMode('unlock');
      } else if (!encStatus.isProtected && activeMode === 'unlock') {
        // keep user selection or suggest protect
      }

      setPdfBytes(cleanBytes);
      setFileName(name);
      setFileSize(cleanBytes.length);

      let detectedPages = 1;
      if (!encStatus.isProtected) {
        const info = await inspectPdfQuickly(cleanBytes, false);
        detectedPages = info.totalPages;
        setTotalPages(info.totalPages);
      } else {
        setTotalPages(1); // will be confirmed upon unlock
      }

      if (notifyGlobal) {
        if (onLoadGlobalDocument) {
          onLoadGlobalDocument(cleanBytes, name);
        } else {
          setActiveDocument(
            {
              name,
              type: 'pdf',
              pdfBytes: cleanBytes,
              totalPages: detectedPages,
              fileSize: cleanBytes.length,
            },
            []
          );
        }
      }
    } catch (err: any) {
      console.error('Failed to load PDF in security tool:', err);
      setErrorMessage(
        err?.message ||
          'Failed to read PDF document. The file may be malformed or corrupted.'
      );
    } finally {
      setIsLoadingDoc(false);
    }
  };

  const handleFileChange = async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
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
    setResult(null);
    setErrorMessage(null);
    setEncryptionStatus(null);
    setProtectPassword('');
    setConfirmPassword('');
    setUnlockPassword('');
    if (fileInputRef.current) fileInputRef.current.value = '';
    scrollToUploadArea();
  };

  const handleProtect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pdfBytes) return;

    if (!protectPassword) {
      setErrorMessage('Please enter a security password for your PDF.');
      return;
    }

    if (protectPassword !== confirmPassword) {
      setErrorMessage('Passwords do not match. Please verify both password fields.');
      return;
    }

    setIsProcessing(true);
    setErrorMessage(null);

    const options: SecurityProtectOptions = {
      password: protectPassword,
      confirmPassword: confirmPassword,
      algorithm: 'AES-256',
      allowPrinting,
      allowCopying,
      allowModifying,
      allowAnnotating,
      allowFillingForms,
    };

    try {
      const res = await protectPdf(pdfBytes, fileName, options);
      setResult(res);
      revealElement('#security-result-card', { offset: 80, onlyIfNotVisible: true, focus: true });

      try {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.7 },
          colors: ['#3b82f6', '#10b981', '#6366f1'],
        });
      } catch {}
    } catch (err: any) {
      console.error('Protect error:', err);
      setErrorMessage(err?.message || 'Failed to encrypt and protect PDF.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pdfBytes) return;

    if (!unlockPassword) {
      setErrorMessage('Please enter the password to unlock this document.');
      return;
    }

    setIsProcessing(true);
    setErrorMessage(null);

    try {
      const res = await unlockPdf(pdfBytes, fileName, unlockPassword);
      setResult(res);
      revealElement('#security-result-card', { offset: 80, onlyIfNotVisible: true, focus: true });

      try {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.7 },
          colors: ['#10b981', '#3b82f6', '#06b6d4'],
        });
      } catch {}
    } catch (err: any) {
      console.error('Unlock error:', err);
      setErrorMessage(err?.message || 'Incorrect password. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownload = () => {
    if (result) {
      triggerFileDownload(result.fileBytes, result.fileName);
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
            handleFileChange(e.target.files[0]);
          }
        }}
      />

      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 xs:p-5 bg-[#111118] rounded-2xl border border-zinc-800 shadow-xl">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-blue-950/80 border border-blue-800/80 text-blue-400 flex items-center justify-center shrink-0 shadow-xs">
            <Lock className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                PDF Security
              </h2>
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-blue-950 text-blue-400 border border-blue-800">
                AES-256 Encryption
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              Protect documents with encryption or remove password restrictions.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onSwitchTool('home')}
          className="self-start sm:self-auto px-3 py-1.5 text-xs font-semibold text-zinc-400 hover:text-white bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-xl transition-colors cursor-pointer"
        >
          ← Back<span className="hidden xs:inline"> to Tools</span>
        </button>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="p-4 bg-rose-950/60 border border-rose-800 text-rose-200 text-xs rounded-2xl flex items-start gap-3 animate-in fade-in">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div className="flex-1 space-y-1">
            <span className="font-bold block">Security Notice</span>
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

      {/* Mode Selector (Segmented Control) */}
      <div className="flex items-center justify-center">
        <div className="bg-[#111118] p-1 rounded-2xl border border-zinc-800 inline-flex shadow-lg">
          <button
            type="button"
            onClick={() => {
              setActiveMode('protect');
              setResult(null);
              setErrorMessage(null);
            }}
            className={`px-3.5 xs:px-5 py-2 xs:py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              activeMode === 'protect'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Protect PDF</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveMode('unlock');
              setResult(null);
              setErrorMessage(null);
            }}
            className={`px-3.5 xs:px-5 py-2 xs:py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              activeMode === 'unlock'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Unlock className="w-3.5 h-3.5" />
            <span>Unlock PDF</span>
          </button>
        </div>
      </div>

      {/* Main Card */}
      <div className="bg-[#111118] border border-zinc-800 rounded-2xl p-4 xs:p-6 sm:p-8 shadow-xl space-y-6">
        {/* STEP 1: UPLOAD AREA OR FILE PREVIEW */}
        {!pdfBytes ? (
          <div
            id="security-upload-area"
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
            className={`cursor-pointer border-2 border-dashed rounded-3xl p-6 xs:p-8 sm:p-12 text-center transition-all group ${
              isDragging
                ? 'border-blue-400 bg-blue-950/30 scale-[1.01]'
                : 'border-zinc-700/80 hover:border-blue-500/80 bg-[#0d0d14] hover:bg-[#10101c]'
            }`}
          >
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-blue-950/80 border border-blue-800/80 text-blue-400 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
              {activeMode === 'protect' ? (
                <Lock className="w-8 h-8" />
              ) : (
                <Unlock className="w-8 h-8" />
              )}
            </div>

            <h3 className="text-base sm:text-lg font-bold text-white mb-1.5">
              Drop your PDF here
            </h3>

            <p className="text-xs sm:text-sm text-zinc-400 max-w-md mx-auto leading-relaxed mb-6">
              or <span className="text-blue-400 font-bold underline">Browse Files</span> to {activeMode === 'protect' ? 'apply military-grade encryption' : 'remove password protection'}
            </p>

            <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-md shadow-blue-600/30 transition-all">
              <span>Select PDF Document</span>
            </div>

            <div className="mt-8 pt-6 border-t border-zinc-800/80 flex items-center justify-center gap-4 text-[11px] text-zinc-500">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                100% Client-Side Privacy
              </span>
              <span>•</span>
              <span>AES-256 Bit Encryption</span>
            </div>
          </div>
        ) : (
          /* COMPACT FILE PREVIEW */
          <div className="p-4 sm:p-5 rounded-2xl bg-[#0e0e16] border border-zinc-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-blue-950 text-blue-400 border border-blue-800 flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-white truncate" title={fileName}>
                  {fileName}
                </h4>
                <div className="flex items-center gap-2 text-xs text-zinc-400 mt-0.5">
                  <span>{formatFileSize(fileSize)}</span>
                  <span>•</span>
                  <span>{totalPages} {totalPages === 1 ? 'Page' : 'Pages'}</span>
                  {encryptionStatus?.isProtected && (
                    <>
                      <span>•</span>
                      <span className="text-amber-400 font-bold flex items-center gap-1">
                        <Lock className="w-3 h-3" /> Password Protected
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto shrink-0 w-full sm:w-auto justify-end">
              <button
                type="button"
                disabled={isProcessing}
                onClick={onOpenUploader || handleReset}
                className="px-3 py-1.5 rounded-xl bg-rose-950/60 hover:bg-rose-900/80 border border-rose-800/80 text-rose-300 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 active:scale-95"
                title="Switch document or select another file"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                <span>Change<span className="hidden xs:inline"> File</span></span>
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: PROTECT MODE FORM */}
        {pdfBytes && activeMode === 'protect' && !result && (
          <form onSubmit={handleProtect} className="space-y-6 pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Password */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-white block">
                  Document Password <span className="text-rose-400">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showProtectPassword ? 'text' : 'password'}
                    value={protectPassword}
                    onChange={(e) => setProtectPassword(e.target.value)}
                    placeholder="Enter document password"
                    required
                    className="w-full bg-zinc-900 text-white placeholder-zinc-500 border border-zinc-700 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none focus:border-blue-500 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowProtectPassword(!showProtectPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200 cursor-pointer p-1"
                  >
                    {showProtectPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Confirm Password */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-white block">
                  Confirm Password <span className="text-rose-400">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat password"
                    required
                    className="w-full bg-zinc-900 text-white placeholder-zinc-500 border border-zinc-700 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none focus:border-blue-500 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200 cursor-pointer p-1"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Granular Permissions Section */}
            <div className="p-4 rounded-2xl bg-[#0a0a10] border border-zinc-800 space-y-3">
              <div className="flex items-center justify-between border-b border-zinc-800/80 pb-2.5">
                <span className="text-xs font-bold text-white flex items-center gap-2">
                  <Shield className="w-3.5 h-3.5 text-blue-400" />
                  <span>Document Access Permissions</span>
                </span>
                <span className="text-[10px] text-zinc-500 uppercase font-mono">
                  AES-256 Standard
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="flex items-center gap-2.5 p-2 rounded-xl bg-zinc-900/50 hover:bg-zinc-900 border border-zinc-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowPrinting}
                    onChange={(e) => setAllowPrinting(e.target.checked)}
                    className="w-4 h-4 accent-blue-500 rounded cursor-pointer"
                  />
                  <div className="flex items-center gap-1.5 text-zinc-300">
                    <Printer className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Allow printing</span>
                  </div>
                </label>

                <label className="flex items-center gap-2.5 p-2 rounded-xl bg-zinc-900/50 hover:bg-zinc-900 border border-zinc-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowCopying}
                    onChange={(e) => setAllowCopying(e.target.checked)}
                    className="w-4 h-4 accent-blue-500 rounded cursor-pointer"
                  />
                  <div className="flex items-center gap-1.5 text-zinc-300">
                    <Copy className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Allow copying text/content</span>
                  </div>
                </label>

                <label className="flex items-center gap-2.5 p-2 rounded-xl bg-zinc-900/50 hover:bg-zinc-900 border border-zinc-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowModifying}
                    onChange={(e) => setAllowModifying(e.target.checked)}
                    className="w-4 h-4 accent-blue-500 rounded cursor-pointer"
                  />
                  <div className="flex items-center gap-1.5 text-zinc-300">
                    <Edit className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Allow editing</span>
                  </div>
                </label>

                <label className="flex items-center gap-2.5 p-2 rounded-xl bg-zinc-900/50 hover:bg-zinc-900 border border-zinc-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowAnnotating}
                    onChange={(e) => setAllowAnnotating(e.target.checked)}
                    className="w-4 h-4 accent-blue-500 rounded cursor-pointer"
                  />
                  <div className="flex items-center gap-1.5 text-zinc-300">
                    <PenTool className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Allow annotations</span>
                  </div>
                </label>

                <label className="flex items-center gap-2.5 p-2 rounded-xl bg-zinc-900/50 hover:bg-zinc-900 border border-zinc-800 cursor-pointer sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={allowFillingForms}
                    onChange={(e) => setAllowFillingForms(e.target.checked)}
                    className="w-4 h-4 accent-blue-500 rounded cursor-pointer"
                  />
                  <div className="flex items-center gap-1.5 text-zinc-300">
                    <CheckSquare className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Allow form filling</span>
                  </div>
                </label>
              </div>
            </div>

            {/* Action Button */}
            <button
              type="submit"
              disabled={isProcessing}
              className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-extrabold text-sm shadow-xl shadow-blue-600/25 active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isProcessing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Encrypting Document...</span>
                </>
              ) : (
                <>
                  <span>Protect PDF</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        )}

        {/* STEP 2: UNLOCK MODE FORM */}
        {pdfBytes && activeMode === 'unlock' && !result && (
          <form onSubmit={handleUnlock} className="space-y-6 pt-2">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-white block">
                Document Password <span className="text-rose-400">*</span>
              </label>
              <div className="relative">
                <input
                  type={showUnlockPassword ? 'text' : 'password'}
                  value={unlockPassword}
                  onChange={(e) => setUnlockPassword(e.target.value)}
                  placeholder="Enter the password to decrypt document"
                  required
                  className="w-full bg-zinc-900 text-white placeholder-zinc-500 border border-zinc-700 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none focus:border-blue-500 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowUnlockPassword(!showUnlockPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200 cursor-pointer p-1"
                >
                  {showUnlockPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
              <p className="text-[11px] text-zinc-400 mt-1">
                Decrypts the PDF to remove password requirements permanently.
              </p>
            </div>

            {/* Action Button */}
            <button
              type="submit"
              disabled={isProcessing}
              className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-sm shadow-xl shadow-emerald-600/25 active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isProcessing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Decrypting Document...</span>
                </>
              ) : (
                <>
                  <span>Unlock PDF</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        )}

        {/* STEP 3: RESULT DASHBOARD */}
        {result && (
          <div
            id="security-result-card"
            data-result-area="true"
            className="space-y-6 animate-in fade-in"
          >
            <div className="p-6 rounded-2xl bg-gradient-to-b from-blue-950/40 to-[#0e0e16] border border-blue-800/80 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-900/60 border border-blue-600 text-blue-300 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5 text-blue-400" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <span>
                      {result.mode === 'protect' ? '✓ PDF Protected' : '✓ PDF Unlocked'}
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-950 text-blue-400 border border-blue-800">
                      {result.mode === 'protect' ? 'AES-256 Encrypted' : 'Decrypted'}
                    </span>
                  </h3>
                  <p className="text-xs text-zinc-400 mt-0.5 font-mono truncate max-w-md">
                    {result.fileName}
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleDownload}
                  className="w-full sm:flex-1 py-3.5 px-5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-extrabold text-xs shadow-lg shadow-emerald-500/20 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    {result.mode === 'protect'
                      ? 'Download Protected PDF'
                      : 'Download Unlocked PDF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleReset}
                  className="w-full sm:w-auto py-3.5 px-5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-700 font-bold text-xs transition-colors cursor-pointer"
                >
                  {result.mode === 'protect' ? 'Protect Another' : 'Unlock Another'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
