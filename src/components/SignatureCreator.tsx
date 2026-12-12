import React, { useState, useEffect, useRef } from 'react';
import {
  Upload,
  PenTool,
  Type,
  Sliders,
  CheckCircle2,
  Maximize2,
  RefreshCw,
  Image as ImageIcon
} from 'lucide-react';
import { SignatureData, SignatureSource } from '../types';
import { SignatureCanvas } from './SignatureCanvas';
import { removeImageBackground, createSignatureFromText } from '../utils/imageHelper';
import { GlassButton, GlassTabs } from '@/components/liquid-glass';
import { Switch } from '@/components/liquid-glass/controls/Switch';
import { RangeSlider } from '@/components/liquid-glass/controls/RangeSlider';
import { GlassInput } from '@/components/liquid-glass/glass-input';

interface SignatureCreatorProps {
  signature: SignatureData | null;
  onSignatureChange: (sig: SignatureData) => void;
}

const INK_COLORS = [
  { id: 'original', name: 'Original', hex: '#1e293b' },
  { id: 'blue', name: 'Royal Blue', hex: '#1d4ed8' },
  { id: 'navy', name: 'Deep Navy', hex: '#0f2b5c' },
  { id: 'black', name: 'Pitch Black', hex: '#09090b' },
  { id: 'red', name: 'Official Red', hex: '#b91c1c' },
];

export const SignatureCreator: React.FC<SignatureCreatorProps> = ({
  signature,
  onSignatureChange,
}) => {
  const [activeTab, setActiveTab] = useState<SignatureSource>('draw');
  const [uploadedRawUrl, setUploadedRawUrl] = useState<string | null>(null);
  const [cleanBg, setCleanBg] = useState<boolean>(true);
  const [threshold, setThreshold] = useState<number>(205);
  const [inkTint, setInkTint] = useState<'original' | 'black' | 'blue' | 'navy' | 'red'>('blue');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [previewBg, setPreviewBg] = useState<'white' | 'transparent'>('white');

  // Type tab state
  const [typedName, setTypedName] = useState<string>('Alex J. Mercer');
  const [typedFont, setTypedFont] = useState<string>('Caveat');
  const [typedColor, setTypedColor] = useState<string>('#1d4ed8');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    // Dynamically load signature cursive fonts if not loaded yet
    if (!document.getElementById('signature-fonts')) {
      const link = document.createElement('link');
      link.id = 'signature-fonts';
      link.rel = 'stylesheet';
      link.href = 'https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Dancing+Script:wght@600;700&display=swap';
      document.head.appendChild(link);
    }

    // If no signature is set yet, initialize with default typed signature
    if (!signature) {
      updateTypedSignature('Alex J. Mercer', 'Caveat', '#1d4ed8');
    }
  }, []);

  // When upload settings change (threshold, ink color, cleanBg), re-process uploaded image
  useEffect(() => {
    if (activeTab !== 'upload' || !uploadedRawUrl) return;

    let isMounted = true;
    setIsProcessing(true);

    const timer = setTimeout(async () => {
      try {
        if (!cleanBg) {
          if (isMounted) {
            onSignatureChange({
              source: 'upload',
              dataUrl: uploadedRawUrl,
              width: 500,
              height: 200,
              cleanBackground: false,
            });
            setIsProcessing(false);
          }
          return;
        }

        const processed = await removeImageBackground(uploadedRawUrl, threshold, inkTint);
        if (isMounted) {
          onSignatureChange({
            source: 'upload',
            dataUrl: processed,
            width: 500,
            height: 200,
            cleanBackground: true,
            threshold,
            penColor: inkTint,
          });
          setIsProcessing(false);
        }
      } catch (e) {
        console.error('Failed to process signature image', e);
        if (isMounted) setIsProcessing(false);
      }
    }, 150);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [uploadedRawUrl, cleanBg, threshold, inkTint, activeTab]);

  // When typed signature changes
  const updateTypedSignature = async (name: string, font: string, color: string) => {
    if (!name.trim()) return;
    try {
      const dataUrl = await createSignatureFromText(name, font, color);
      onSignatureChange({
        source: 'type',
        dataUrl,
        width: 700,
        height: 240,
        penColor: color,
      });
    } catch (e) {
      console.error(e);
    }
  };

  const handleFileUpload = (file: File) => {
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      setUploadedRawUrl(result);
      setActiveTab('upload');
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.08] dark:border-white/[0.10] overflow-hidden">
      {/* Header & Tabs */}
      <div className="p-4 sm:p-5 border-b border-black/[0.08] dark:border-white/[0.08]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-bold text-[#1D1D1F] dark:text-[#F5F5F7] tracking-tight flex items-center gap-2">
              <PenTool className="w-4 h-4 text-[#0A84FF]" />
              1. Desired Signature Image
            </h2>
            <p className="text-xs text-[#6E6E73] dark:text-[#98989D] mt-0.5">
              Choose or create the signature to stamp onto all pages
            </p>
          </div>

          {/* Quick Active Badge */}
          {signature?.dataUrl && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/12 text-emerald-300 text-xs font-semibold border border-emerald-500/25 self-start sm:self-auto">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              Signature Ready
            </div>
          )}
        </div>

        {/* Tab Buttons */}
        <GlassTabs<SignatureSource>
          aria-label="Signature creation method"
          size="md"
          className="w-full"
          highlightClassName="bg-[#0071E3] dark:bg-[#0A84FF] text-white"
          value={activeTab}
          onValueChange={(tab) => {
            setActiveTab(tab);
            if (tab === 'type') {
              updateTypedSignature(typedName, typedFont, typedColor);
            }
          }}
          options={[
            { value: 'upload', label: 'Upload', icon: <Upload className="w-3.5 h-3.5" /> },
            { value: 'draw', label: 'Draw', icon: <PenTool className="w-3.5 h-3.5" /> },
            { value: 'type', label: 'Type', icon: <Type className="w-3.5 h-3.5" /> },
          ]}
        />
      </div>

      {/* Tab Contents */}
      <div className="p-4 sm:p-5">
        {/* TAB 1: UPLOAD IMAGE */}
        {activeTab === 'upload' && (
          <div className="space-y-4">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  handleFileUpload(e.target.files[0]);
                }
              }}
            />

            {!uploadedRawUrl ? (
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                    handleFileUpload(e.dataTransfer.files[0]);
                  }
                }}
                className="cursor-pointer border border-dashed border-black/[0.12] dark:border-white/[0.16] hover:border-[#0A84FF]/60 bg-[#FAFAFC] dark:bg-[#141416] hover:bg-[#0A84FF]/[0.06] rounded-xl p-6 sm:p-8 text-center transition-all group"
              >
                <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-[#0A84FF]/15 border border-[#0A84FF]/25 text-[#0A84FF] flex items-center justify-center group-hover:scale-105 transition-transform">
                  <Upload className="w-6 h-6" />
                </div>
                <p className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Tap to upload signature photo or image
                </p>
                <p className="text-xs text-[#6E6E73] dark:text-[#98989D] mt-1 max-w-sm mx-auto">
                  Take a photo of your signature on paper with phone, or upload PNG/JPG. Automatic paper background removal will extract clean ink!
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5 text-[#0A84FF]" />
                    Automatic Paper Cleaner & Transparency
                  </span>
                  <GlassButton
                    type="button"
                    material="tinted"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    icon={<RefreshCw className="w-3 h-3" />}
                    className="bg-white/[0.08] text-[#0A84FF] hover:bg-white/[0.12]"
                  >
                    Change image
                  </GlassButton>
                </div>

                {/* Auto Paper Cleaner Controls */}
                <div className="bg-[#F5F5F7] dark:bg-[#141416] rounded-xl p-3.5 border border-black/[0.08] dark:border-white/[0.08] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <Switch
                      size="sm"
                      color="#0A84FF"
                      labelSide="right"
                      checked={cleanBg}
                      onChange={setCleanBg}
                      label="Make Paper Transparent (Remove Background)"
                    />
                    <span className="text-[11px] text-[#6E6E73] dark:text-[#98989D] shrink-0">
                      {cleanBg ? 'Enabled' : 'Disabled'}
                    </span>
                  </div>

                  {cleanBg && (
                    <>
                      <RangeSlider
                        size="sm"
                        color="#0A84FF"
                        min={140}
                        max={245}
                        value={threshold}
                        onChange={setThreshold}
                        label="Paper Brightness Cutoff"
                      />

                      <div>
                        <span className="text-xs font-medium text-[#98989D] block mb-1.5">
                          Ink Color Tint
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {INK_COLORS.map((ink) => (
                            <button
                              key={ink.id}
                              type="button"
                              onClick={() => setInkTint(ink.id as any)}
                              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                                inkTint === ink.id
                                  ? 'border-[#0A84FF] bg-[#0A84FF]/15 text-[#F5F5F7]'
                                  : 'border-white/[0.10] text-[#98989D] hover:bg-white/[0.06]'
                              }`}
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-full"
                                style={{ backgroundColor: ink.hex }}
                              />
                              {ink.name}
                            </button>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: DRAW ON PAD */}
        {activeTab === 'draw' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-[#98989D] mb-1">
              <span className="font-medium">Draw your signature with stylus, finger, or mouse</span>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-[#98989D]">Pen Ink:</span>
                {INK_COLORS.filter((c) => c.id !== 'original').map((ink) => (
                  <button
                    key={ink.id}
                    type="button"
                    onClick={() => {
                      setInkTint(ink.id as any);
                    }}
                    title={ink.name}
                    className={`w-5 h-5 rounded-full border transition-transform cursor-pointer ${
                      inkTint === ink.id ? 'scale-110 border-[#0A84FF] ring-2 ring-[#0A84FF]/40' : 'border-white/20'
                    }`}
                    style={{ backgroundColor: ink.hex }}
                  />
                ))}
              </div>
            </div>

            <SignatureCanvas
              inkColor={
                inkTint === 'black'
                  ? '#09090b'
                  : inkTint === 'red'
                  ? '#b91c1c'
                  : inkTint === 'navy'
                  ? '#0f2b5c'
                  : '#1d4ed8'
              }
              onSave={(dataUrl) => {
                onSignatureChange({
                  source: 'draw',
                  dataUrl,
                  width: 600,
                  height: 220,
                  penColor: inkTint,
                });
              }}
            />
          </div>
        )}

        {/* TAB 3: TYPE NAME */}
        {activeTab === 'type' && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] mb-1.5">
                Signer Name / Text
              </label>
              <GlassInput
                size="md"
                material="tinted"
                aria-label="Signer Name / Text"
                value={typedName}
                onValueChange={(val) => {
                  setTypedName(val);
                  updateTypedSignature(val, typedFont, typedColor);
                }}
                placeholder="e.g. Alex Mercer"
                className="w-full bg-white/[0.07] text-[#F5F5F7]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#F5F5F7] mb-1.5">
                  Handwriting Style
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTypedFont('Caveat');
                      updateTypedSignature(typedName, 'Caveat', typedColor);
                    }}
                    className={`py-2 px-3 rounded-xl border text-sm text-center font-caveat text-lg transition-all active:scale-95 cursor-pointer ${
                      typedFont === 'Caveat'
                        ? 'border-[#0A84FF] bg-[#0A84FF]/15 text-[#F5F5F7] font-semibold'
                        : 'border-white/[0.10] hover:border-white/[0.18] text-[#98989D]'
                    }`}
                  >
                    Casual Pen
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setTypedFont('Dancing Script');
                      updateTypedSignature(typedName, 'Dancing Script', typedColor);
                    }}
                    className={`py-2 px-3 rounded-xl border text-sm text-center font-dancing text-base transition-all active:scale-95 cursor-pointer ${
                      typedFont === 'Dancing Script'
                        ? 'border-[#0A84FF] bg-[#0A84FF]/15 text-[#F5F5F7] font-semibold'
                        : 'border-white/[0.10] hover:border-white/[0.18] text-[#98989D]'
                    }`}
                  >
                    Calligraphy
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#F5F5F7] mb-1.5">
                  Ink Color
                </label>
                <div className="flex gap-2 pt-1">
                  {[
                    { name: 'Royal Blue', hex: '#1d4ed8' },
                    { name: 'Black', hex: '#09090b' },
                    { name: 'Navy', hex: '#0f2b5c' },
                    { name: 'Red', hex: '#b91c1c' },
                  ].map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => {
                        setTypedColor(c.hex);
                        updateTypedSignature(typedName, typedFont, c.hex);
                      }}
                      className={`w-8 h-8 rounded-lg border transition-all hover:scale-105 active:scale-95 cursor-pointer ${
                        typedColor === c.hex ? 'border-[#0A84FF] ring-2 ring-[#0A84FF]/40 scale-105' : 'border-white/20'
                      }`}
                      style={{ backgroundColor: c.hex }}
                      title={c.name}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* LIVE SIGNATURE PREVIEW DISPLAY */}
        {signature?.dataUrl && (
          <div className="mt-4 pt-4 border-t border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-col xs:flex-row xs:items-center gap-2.5 xs:gap-3 min-w-0">
              {/* Preview Container: Pure White Paper by default for optimal ink preview and contrast */}
              <div
                className={`w-full xs:w-32 sm:w-40 h-14 rounded-xl border flex items-center justify-center p-1.5 relative overflow-hidden transition-all shrink-0 ${
                  previewBg === 'white'
                    ? 'bg-white border-white/20'
                    : 'border-white/[0.14] bg-[#141416]'
                }`}
                style={
                  previewBg === 'transparent'
                    ? {
                        backgroundImage: `linear-gradient(45deg, #cbd5e1 25%, transparent 25%), 
                                         linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), 
                                         linear-gradient(45deg, transparent 75%, #cbd5e1 75%), 
                                         linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)`,
                        backgroundSize: '10px 10px',
                        backgroundPosition: '0 0, 0 5px, 5px -5px, -5px 0px',
                      }
                    : undefined
                }
              >
                <img
                  src={signature.dataUrl}
                  alt="Active signature"
                  className="max-h-full max-w-full object-contain"
                />
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs font-semibold text-[#F5F5F7]">
                    Active Signature
                  </span>
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#0A84FF]/15 text-[#0A84FF] border border-[#0A84FF]/25">
                    {previewBg === 'white' ? 'White Paper BG' : 'No BG (Grid)'}
                  </span>
                </div>

                {/* Preview BG Switcher: White BG vs No BG */}
                <div className="flex items-center gap-2 mt-1.5">
                  <span className="text-[10px] text-[#98989D]">Preview:</span>
                  <GlassTabs<'white' | 'transparent'>
                    aria-label="Signature preview background"
                    size="sm"
                    highlightClassName="bg-[#0071E3] dark:bg-[#0A84FF] text-white"
                    value={previewBg}
                    onValueChange={setPreviewBg}
                    options={[
                      { value: 'white', label: 'White BG' },
                      { value: 'transparent', label: 'No BG' },
                    ]}
                  />
                </div>
              </div>
            </div>

            <div className="text-xs text-[#98989D] flex items-center gap-1.5 self-start sm:self-auto">
              {isProcessing ? (
                <span className="text-[#0A84FF] font-medium flex items-center gap-1">
                  <RefreshCw className="w-3 h-3 animate-spin" /> Processing ink...
                </span>
              ) : (
                <span className="text-emerald-300 bg-emerald-500/12 px-2.5 py-1 rounded-md font-medium border border-emerald-500/25">
                  Ready to stamp all pages
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
