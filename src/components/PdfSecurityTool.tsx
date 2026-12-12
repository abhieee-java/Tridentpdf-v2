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
import { formatFileSize, inspectPdfQuickly, triggerFileDownload, isPdfFileOrBlob } from '../utils/pdfHelper';
import { inspectPdfEncryption, protectPdf, unlockPdf, PdfEncryptionStatus } from '../utils/securityHelper';
import { setActiveDocument, getActiveDocument } from '../utils/activeDocumentStore';
import { revealElement, scrollToUploadArea } from '../utils/scrollHelper';
import { GlassButton, GlassTabs } from '@/components/liquid-glass';
import { GlassInput } from '@/components/liquid-glass/glass-input';
import { Checkbox } from '@/components/liquid-glass/controls/Checkbox';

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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 xs:p-5 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.08] dark:border-white/[0.10]">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#0A84FF]/12 border border-[#0A84FF]/20 text-[#0A84FF] flex items-center justify-center shrink-0">
            <Lock className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-semibold text-[#1D1D1F] dark:text-white tracking-tight">
                PDF Security
              </h2>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#0A84FF]/12 text-[#0A84FF] border border-[#0A84FF]/20">
                AES-256 Encryption
              </span>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Protect documents with encryption or remove password restrictions.
            </p>
          </div>
        </div>

        <GlassButton
          type="button"
          material="tinted"
          size="sm"
          onClick={() => onSwitchTool('home')}
          className="self-start sm:self-auto text-zinc-700 dark:text-zinc-300 hover:text-black dark:hover:text-white bg-black/[0.05] dark:bg-white/[0.08] hover:bg-black/[0.10] dark:hover:bg-white/[0.14] font-semibold"
        >
          ← Back<span className="hidden xs:inline"> to Tools</span>
        </GlassButton>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="p-4 bg-rose-500/10 border border-rose-500/20 text-rose-200 text-xs rounded-2xl flex items-start gap-3 animate-in fade-in">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div className="flex-1 space-y-1">
            <span className="font-semibold block">Security Notice</span>
            <p>{errorMessage}</p>
          </div>
          <GlassButton
            type="button"
            material="tinted"
            size="sm"
            aria-label="Dismiss error"
            onClick={() => setErrorMessage(null)}
            className="bg-rose-500/15 text-rose-700 dark:text-rose-200 hover:bg-rose-500/25"
          >
            <X className="w-4 h-4" />
          </GlassButton>
        </div>
      )}

      {/* Mode Selector (Segmented Control) */}
      <div className="flex items-center justify-center">
        <GlassTabs<SecurityMode>
          aria-label="Security mode"
          size="lg"
          highlightClassName="bg-[#0071E3] dark:bg-[#0A84FF] text-white"
          value={activeMode}
          onValueChange={(mode) => {
            setActiveMode(mode);
            setResult(null);
            setErrorMessage(null);
          }}
          options={[
            { value: 'protect', label: 'Protect PDF', icon: <Lock className="w-3.5 h-3.5" /> },
            { value: 'unlock', label: 'Unlock PDF', icon: <Unlock className="w-3.5 h-3.5" /> },
          ]}
        />
      </div>

      {/* Main Card */}
      <div className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl p-4 xs:p-6 sm:p-8 space-y-6">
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
            className={`cursor-pointer border border-dashed rounded-3xl p-6 xs:p-8 sm:p-12 text-center transition-all group ${
              isDragging
                ? 'border-[#0A84FF] bg-[#0A84FF]/10 scale-[1.005]'
                : 'border-white/[0.16] hover:border-[#0A84FF]/60 bg-[#141416] hover:bg-white/[0.04]'
            }`}
          >
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-[#0A84FF]/12 border border-[#0A84FF]/20 text-[#0A84FF] flex items-center justify-center group-hover:scale-105 transition-transform">
              {activeMode === 'protect' ? (
                <Lock className="w-8 h-8" />
              ) : (
                <Unlock className="w-8 h-8" />
              )}
            </div>

            <h3 className="text-base sm:text-lg font-semibold text-white mb-1.5">
              Drop your PDF here
            </h3>

            <p className="text-xs sm:text-sm text-zinc-400 max-w-md mx-auto leading-relaxed mb-6">
              or <span className="text-[#0A84FF] font-semibold underline">Browse Files</span> to {activeMode === 'protect' ? 'apply password protection' : 'remove password protection'}
            </p>

            <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0A84FF] hover:bg-[#1E8EFF] text-white font-semibold text-xs transition-colors">
              <span>Select PDF Document</span>
            </div>

            <div className="mt-8 pt-6 border-t border-white/[0.08] flex items-center justify-center gap-4 text-[11px] text-zinc-500">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                Browser-based processing
              </span>
              <span>•</span>
              <span>AES-256 Bit Encryption</span>
            </div>
          </div>
        ) : (
          /* COMPACT FILE PREVIEW */
          <div className="p-4 sm:p-5 rounded-2xl bg-[#141416] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-[#0A84FF]/12 text-[#0A84FF] border border-[#0A84FF]/20 flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h4 className="text-sm font-semibold text-white truncate" title={fileName}>
                  {fileName}
                </h4>
                <div className="flex items-center gap-2 text-xs text-zinc-400 mt-0.5">
                  <span>{formatFileSize(fileSize)}</span>
                  <span>•</span>
                  <span>{totalPages} {totalPages === 1 ? 'Page' : 'Pages'}</span>
                  {encryptionStatus?.isProtected && (
                    <>
                      <span>•</span>
                      <span className="text-amber-400 font-semibold flex items-center gap-1">
                        <Lock className="w-3 h-3" /> Password Protected
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto shrink-0 w-full sm:w-auto justify-end">
              <GlassButton
                type="button"
                material="tinted"
                size="sm"
                disabled={isProcessing}
                onClick={onOpenUploader || handleReset}
                className="bg-rose-500/12 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 font-semibold"
                title="Switch document or select another file"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                <span>Change<span className="hidden xs:inline"> File</span></span>
              </GlassButton>
            </div>
          </div>
        )}

        {/* STEP 2: PROTECT MODE FORM */}
        {pdfBytes && activeMode === 'protect' && !result && (
          <form onSubmit={handleProtect} className="space-y-6 pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Password */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#1D1D1F] dark:text-white block">
                  Document Password <span className="text-rose-400">*</span>
                </label>
                <GlassInput
                  size="md"
                  material="tinted"
                  clearable={false}
                  type={showProtectPassword ? 'text' : 'password'}
                  aria-label="Document Password"
                  value={protectPassword}
                  onValueChange={setProtectPassword}
                  placeholder="Enter document password"
                  required
                  className="w-full bg-[#F5F5F7] dark:bg-[#141416] text-[#1D1D1F] dark:text-white border border-black/[0.10] dark:border-white/[0.10]"
                  end={
                    <button
                      type="button"
                      aria-label={showProtectPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowProtectPassword(!showProtectPassword)}
                      className="text-zinc-500 dark:text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer p-1"
                    >
                      {showProtectPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  }
                />
              </div>

              {/* Confirm Password */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#1D1D1F] dark:text-white block">
                  Confirm Password <span className="text-rose-400">*</span>
                </label>
                <GlassInput
                  size="md"
                  material="tinted"
                  clearable={false}
                  type={showConfirmPassword ? 'text' : 'password'}
                  aria-label="Confirm Password"
                  value={confirmPassword}
                  onValueChange={setConfirmPassword}
                  placeholder="Repeat password"
                  required
                  className="w-full bg-[#141416] text-white border border-white/[0.10]"
                  end={
                    <button
                      type="button"
                      aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="text-zinc-400 hover:text-zinc-200 cursor-pointer p-1"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  }
                />
              </div>
            </div>

            {/* Granular Permissions Section */}
            <div className="p-4 rounded-2xl bg-[#141416] border border-white/[0.08] space-y-3">
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-2.5">
                <span className="text-xs font-semibold text-white flex items-center gap-2">
                  <Shield className="w-3.5 h-3.5 text-[#0A84FF]" />
                  <span>Document Access Permissions</span>
                </span>
                <span className="text-[10px] text-zinc-500 uppercase font-mono">
                  AES-256 Standard
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-black/[0.02] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.08]">
                  <Checkbox
                    size="sm"
                    color="#0A84FF"
                    checked={Boolean(allowPrinting)}
                    onChange={setAllowPrinting}
                    label="Allow printing"
                  />
                  <Printer className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                </div>

                <div className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-black/[0.02] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.08]">
                  <Checkbox
                    size="sm"
                    color="#0A84FF"
                    checked={Boolean(allowCopying)}
                    onChange={setAllowCopying}
                    label="Allow copying text/content"
                  />
                  <Copy className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                </div>

                <div className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-black/[0.02] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.08]">
                  <Checkbox
                    size="sm"
                    color="#0A84FF"
                    checked={Boolean(allowModifying)}
                    onChange={setAllowModifying}
                    label="Allow editing"
                  />
                  <Edit className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                </div>

                <div className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-black/[0.02] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.08]">
                  <Checkbox
                    size="sm"
                    color="#0A84FF"
                    checked={Boolean(allowAnnotating)}
                    onChange={setAllowAnnotating}
                    label="Allow annotations"
                  />
                  <PenTool className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                </div>

                <div className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-black/[0.02] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.08] sm:col-span-2">
                  <Checkbox
                    size="sm"
                    color="#0A84FF"
                    checked={Boolean(allowFillingForms)}
                    onChange={setAllowFillingForms}
                    label="Allow form filling"
                  />
                  <CheckSquare className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                </div>
              </div>
            </div>

            {/* Action Button */}
            <GlassButton
              type="submit"
              material="tinted"
              size="xl"
              disabled={isProcessing}
              className="w-full bg-[#0071E3] dark:bg-[#0A84FF] hover:bg-[#0077ED] dark:hover:bg-[#1E8EFF] text-white font-semibold"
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
            </GlassButton>
          </form>
        )}

        {/* STEP 2: UNLOCK MODE FORM */}
        {pdfBytes && activeMode === 'unlock' && !result && (
          <form onSubmit={handleUnlock} className="space-y-6 pt-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#1D1D1F] dark:text-white block">
                Document Password <span className="text-rose-400">*</span>
              </label>
              <GlassInput
                size="md"
                material="tinted"
                clearable={false}
                type={showUnlockPassword ? 'text' : 'password'}
                aria-label="Unlock Document Password"
                value={unlockPassword}
                onValueChange={setUnlockPassword}
                placeholder="Enter the password to decrypt document"
                required
                className="w-full bg-[#141416] text-white border border-white/[0.10]"
                end={
                  <button
                    type="button"
                    aria-label={showUnlockPassword ? 'Hide unlock password' : 'Show unlock password'}
                    onClick={() => setShowUnlockPassword(!showUnlockPassword)}
                    className="text-zinc-400 hover:text-zinc-200 cursor-pointer p-1"
                  >
                    {showUnlockPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                }
              />
              <p className="text-[11px] text-zinc-400 mt-1">
                Decrypts the PDF to remove password requirements permanently.
              </p>
            </div>

            {/* Action Button */}
            <GlassButton
              type="submit"
              material="tinted"
              size="xl"
              disabled={isProcessing}
              className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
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
            </GlassButton>
          </form>
        )}

        {/* STEP 3: RESULT DASHBOARD */}
        {result && (
          <div
            id="security-result-card"
            data-result-area="true"
            className="space-y-6 animate-in fade-in"
          >
            <div className="p-6 rounded-2xl bg-[#141416] border border-[#0A84FF]/25 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#0A84FF]/12 border border-[#0A84FF]/20 text-[#0A84FF] flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-white flex items-center gap-2">
                    <span>
                      {result.mode === 'protect' ? '✓ PDF Protected' : '✓ PDF Unlocked'}
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#0A84FF]/12 text-[#0A84FF] border border-[#0A84FF]/20">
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
                <GlassButton
                  type="button"
                  material="tinted"
                  size="lg"
                  onClick={handleDownload}
                  className="w-full sm:flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    {result.mode === 'protect'
                      ? 'Download Protected PDF'
                      : 'Download Unlocked PDF'}
                  </span>
                </GlassButton>

                <GlassButton
                  type="button"
                  material="tinted"
                  size="lg"
                  onClick={handleReset}
                  className="w-full sm:w-auto bg-black/[0.05] dark:bg-white/[0.08] hover:bg-black/[0.10] dark:hover:bg-white/[0.14] text-zinc-700 dark:text-zinc-300 hover:text-black dark:hover:text-white font-semibold"
                >
                  {result.mode === 'protect' ? 'Protect Another' : 'Unlock Another'}
                </GlassButton>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
