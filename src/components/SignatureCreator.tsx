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
    <div className="bg-[#111118] rounded-2xl border border-zinc-800 shadow-xl overflow-hidden">
      {/* Header & Tabs */}
      <div className="p-4 sm:p-5 border-b border-zinc-800/80">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
              <PenTool className="w-4 h-4 text-blue-400" />
              1. Desired Signature Image
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Choose or create the signature to stamp onto all pages
            </p>
          </div>

          {/* Quick Active Badge */}
          {signature?.dataUrl && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-950/60 text-emerald-300 text-xs font-semibold border border-emerald-800/60 self-start sm:self-auto">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              Signature Ready
            </div>
          )}
        </div>

        {/* Tab Buttons */}
        <div className="grid grid-cols-3 gap-1 p-1 bg-zinc-900 rounded-xl border border-zinc-800">
          <button
            type="button"
            onClick={() => setActiveTab('upload')}
            className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition-all duration-150 active:scale-95 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
              activeTab === 'upload'
                ? 'bg-zinc-800 text-blue-300 shadow-xs'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Upload Image</span>
            <span className="sm:hidden">Upload</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('draw')}
            className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition-all duration-150 active:scale-95 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
              activeTab === 'draw'
                ? 'bg-zinc-800 text-blue-300 shadow-xs'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Draw Pad</span>
            <span className="sm:hidden">Draw</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('type');
              updateTypedSignature(typedName, typedFont, typedColor);
            }}
            className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition-all duration-150 active:scale-95 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
              activeTab === 'type'
                ? 'bg-zinc-800 text-blue-300 shadow-xs'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Type className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Type Name</span>
            <span className="sm:hidden">Type</span>
          </button>
        </div>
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
                className="cursor-pointer border-2 border-dashed border-zinc-700 hover:border-blue-500 bg-[#0c0c14] hover:bg-blue-950/20 rounded-xl p-6 sm:p-8 text-center transition-all group"
              >
                <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-blue-950 text-blue-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Upload className="w-6 h-6" />
                </div>
                <p className="text-sm font-semibold text-zinc-200">
                  Tap to upload signature photo or image
                </p>
                <p className="text-xs text-zinc-400 mt-1 max-w-sm mx-auto">
                  Take a photo of your signature on paper with phone, or upload PNG/JPG. Automatic paper background removal will extract clean ink!
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5 text-blue-400" />
                    Automatic Paper Cleaner & Transparency
                  </span>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-xs text-blue-400 font-medium hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" /> Change image
                  </button>
                </div>

                {/* Auto Paper Cleaner Controls */}
                <div className="bg-[#0d0d12] rounded-xl p-3.5 border border-zinc-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-zinc-300 flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cleanBg}
                        onChange={(e) => setCleanBg(e.target.checked)}
                        className="rounded border-zinc-700 bg-zinc-900 text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                      />
                      Make Paper Transparent (Remove Background)
                    </label>
                    <span className="text-[11px] text-zinc-500">
                      {cleanBg ? 'Enabled' : 'Disabled'}
                    </span>
                  </div>

                  {cleanBg && (
                    <>
                      <div>
                        <div className="flex justify-between text-xs text-zinc-400 mb-1">
                          <span>Paper Brightness Cutoff</span>
                          <span className="font-mono">{threshold}</span>
                        </div>
                        <input
                          type="range"
                          min={140}
                          max={245}
                          value={threshold}
                          onChange={(e) => setThreshold(Number(e.target.value))}
                          className="w-full accent-blue-500 h-1.5 bg-zinc-800 rounded-lg cursor-pointer"
                        />
                      </div>

                      <div>
                        <span className="text-xs font-medium text-zinc-400 block mb-1.5">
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
                                  ? 'border-blue-500 bg-zinc-800 shadow-xs text-white'
                                  : 'border-zinc-800 text-zinc-400 hover:bg-zinc-800/50'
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
            <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
              <span className="font-medium">Draw your signature with stylus, finger, or mouse</span>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-zinc-400">Pen Ink:</span>
                {INK_COLORS.filter((c) => c.id !== 'original').map((ink) => (
                  <button
                    key={ink.id}
                    type="button"
                    onClick={() => {
                      setInkTint(ink.id as any);
                    }}
                    title={ink.name}
                    className={`w-5 h-5 rounded-full border-2 transition-transform cursor-pointer ${
                      inkTint === ink.id ? 'scale-110 border-blue-500 ring-2 ring-blue-900' : 'border-zinc-700'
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
              <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                Signer Name / Text
              </label>
              <input
                type="text"
                value={typedName}
                onChange={(e) => {
                  setTypedName(e.target.value);
                  updateTypedSignature(e.target.value, typedFont, typedColor);
                }}
                placeholder="e.g. Alex Mercer"
                className="w-full px-3.5 py-2 text-sm bg-zinc-900 text-white border border-zinc-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-[border-color,box-shadow]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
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
                        ? 'border-blue-500 bg-blue-950/60 text-blue-200 font-bold'
                        : 'border-zinc-800 hover:border-zinc-700 text-zinc-300'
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
                        ? 'border-blue-500 bg-blue-950/60 text-blue-200 font-bold'
                        : 'border-zinc-800 hover:border-zinc-700 text-zinc-300'
                    }`}
                  >
                    Calligraphy
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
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
                      className={`w-8 h-8 rounded-lg border-2 transition-all hover:scale-110 active:scale-95 cursor-pointer ${
                        typedColor === c.hex ? 'border-blue-500 scale-105 shadow-xs' : 'border-zinc-700'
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
          <div className="mt-4 pt-4 border-t border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-col xs:flex-row xs:items-center gap-2.5 xs:gap-3 min-w-0">
              {/* Preview Container: Pure White Paper by default for optimal ink preview and contrast */}
              <div
                className={`w-full xs:w-32 sm:w-40 h-14 rounded-xl border flex items-center justify-center p-1.5 relative overflow-hidden transition-all shadow-xs shrink-0 ${
                  previewBg === 'white'
                    ? 'bg-white border-zinc-600'
                    : 'border-zinc-700 bg-zinc-900'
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
                  <span className="text-xs font-semibold text-zinc-200">
                    Active Signature
                  </span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-950/80 text-blue-300 border border-blue-800">
                    {previewBg === 'white' ? 'White Paper BG' : 'No BG (Grid)'}
                  </span>
                </div>

                {/* Preview BG Switcher: White BG vs No BG */}
                <div className="flex items-center gap-1 mt-1">
                  <span className="text-[10px] text-zinc-400">Preview:</span>
                  <button
                    type="button"
                    onClick={() => setPreviewBg('white')}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold transition-all cursor-pointer ${
                      previewBg === 'white'
                        ? 'bg-blue-600 text-white shadow-2xs'
                        : 'bg-zinc-800 text-zinc-400 hover:text-white'
                    }`}
                  >
                    White BG
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewBg('transparent')}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold transition-all cursor-pointer ${
                      previewBg === 'transparent'
                        ? 'bg-blue-600 text-white shadow-2xs'
                        : 'bg-zinc-800 text-zinc-400 hover:text-white'
                    }`}
                  >
                    No BG
                  </button>
                </div>
              </div>
            </div>

            <div className="text-xs text-zinc-400 flex items-center gap-1.5 self-start sm:self-auto">
              {isProcessing ? (
                <span className="text-blue-400 font-medium flex items-center gap-1">
                  <RefreshCw className="w-3 h-3 animate-spin" /> Processing ink...
                </span>
              ) : (
                <span className="text-emerald-300 bg-emerald-950/60 px-2.5 py-1 rounded-md font-medium border border-emerald-800/50">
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
