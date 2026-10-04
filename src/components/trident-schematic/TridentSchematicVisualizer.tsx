import React, { useState } from 'react';
import {
  ShieldCheck,
  Cpu,
  Layers,
  Sparkles,
  GitMerge,
  Scissors,
  Minimize2,
  ScanText,
  PenTool,
  Lock,
  ArrowRight,
  FileText,
  CheckCircle2,
  Activity,
  Terminal
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

export type SchematicMode = 'inspect' | 'merge' | 'split' | 'compress' | 'ocr' | 'sign';

interface TridentSchematicVisualizerProps {
  currentMode: SchematicMode;
  onModeChange: (mode: SchematicMode) => void;
  selectedLayerId: string;
  onSelectLayer: (layerId: string) => void;
}

export const TridentSchematicVisualizer: React.FC<TridentSchematicVisualizerProps> = ({
  currentMode,
  onModeChange,
  selectedLayerId,
  onSelectLayer
}) => {
  const { isDark } = useTheme();

  const toolModes: { id: SchematicMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'inspect', label: 'Core Inspector', icon: Layers },
    { id: 'merge', label: 'Merge Stream', icon: GitMerge },
    { id: 'split', label: 'Split Tree', icon: Scissors },
    { id: 'compress', label: 'Compress Deflate', icon: Minimize2 },
    { id: 'ocr', label: 'OCR Glyphs', icon: ScanText },
    { id: 'sign', label: 'Digital Sign', icon: PenTool }
  ];

  const layers = [
    { id: 'security', name: '01. Security Envelope', spec: 'AES-256 / DPDP 2023', color: 'rose' },
    { id: 'structure', name: '02. XRef Page Tree', spec: 'ISO 32000-2 Parser', color: 'blue' },
    { id: 'glyphs', name: '03. Vector Glyphs', spec: 'TrueType & WASM OCR', color: 'purple' },
    { id: 'graphics', name: '04. Raster Deflate', spec: 'Lossless Bitmap Matrix', color: 'cyan' },
    { id: 'signatures', name: '05. Digital Stamps', spec: 'Audit Signature Spline', color: 'emerald' }
  ];

  return (
    <div className="w-full rounded-2xl bg-white dark:bg-[#0c0d14] border border-[#E2E6EA] dark:border-zinc-800 shadow-xl overflow-hidden">
      
      {/* Top Telemetry Header */}
      <div className="px-5 py-3.5 border-b border-[#E2E6EA] dark:border-zinc-800/80 bg-slate-50/70 dark:bg-zinc-900/50 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-blue-600 dark:bg-cyan-400 animate-pulse" />
          <span className="font-mono text-xs font-bold text-[#111827] dark:text-white uppercase tracking-wider">
            TRIDENT CORE // SCHEMATIC ENGINE
          </span>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 font-bold">
            WASM 64-BIT
          </span>
        </div>

        {/* Mode Switcher Tabs */}
        <div className="flex flex-wrap items-center gap-1">
          {toolModes.map((item) => {
            const isActive = currentMode === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onModeChange(item.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold font-mono flex items-center gap-1.5 transition-all cursor-pointer ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-white/80 dark:bg-zinc-800/80 text-zinc-600 dark:text-zinc-400 hover:text-[#111827] dark:hover:text-white border border-zinc-200 dark:border-zinc-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Schematic Body */}
      <div className="p-6 lg:p-8 grid grid-cols-12 gap-8 items-center">
        
        {/* Left Interactive Document Schematic Slab */}
        <div className="col-span-12 lg:col-span-7 space-y-4">
          
          {currentMode === 'inspect' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs font-mono text-zinc-500 pb-1">
                <span>ACTIVE C-LEVEL MEMORY SLABS</span>
                <span>VOLATILE RAM BUFFER: 0B EGRESS</span>
              </div>

              {layers.map((layer) => {
                const isSelected = selectedLayerId === layer.id;
                return (
                  <div
                    key={layer.id}
                    onClick={() => onSelectLayer(layer.id)}
                    className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between ${
                      isSelected
                        ? 'bg-blue-50/80 dark:bg-blue-950/40 border-blue-500 ring-2 ring-blue-500/20 shadow-xs'
                        : 'bg-white dark:bg-zinc-900/60 border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-3 h-3 rounded-full ${
                        layer.color === 'rose' ? 'bg-rose-500' :
                        layer.color === 'blue' ? 'bg-blue-500' :
                        layer.color === 'purple' ? 'bg-purple-500' :
                        layer.color === 'cyan' ? 'bg-cyan-500' : 'bg-emerald-500'
                      }`} />
                      <div>
                        <div className="text-xs font-black text-[#111827] dark:text-white">
                          {layer.name}
                        </div>
                        <div className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400">
                          {layer.spec}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] text-zinc-400 dark:text-zinc-500">
                        {isSelected ? 'ACTIVE' : 'SELECT'}
                      </span>
                      <ArrowRight className={`w-3.5 h-3.5 ${isSelected ? 'text-blue-600 dark:text-cyan-400' : 'text-zinc-400'}`} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {currentMode === 'merge' && (
            <div className="p-6 rounded-2xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/50 space-y-4">
              <div className="flex items-center gap-2 text-blue-600 dark:text-cyan-400 font-mono text-xs font-bold">
                <GitMerge className="w-4 h-4" />
                <span>MULTI-DOCUMENT VECTOR CONVERGENCE</span>
              </div>
              <div className="grid grid-cols-3 gap-3 text-center font-mono">
                <div className="p-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-1">
                  <div className="text-xs font-bold text-[#111827] dark:text-white">DOC_A.PDF</div>
                  <div className="text-[10px] text-zinc-500">4 Pages · 1.2 MB</div>
                </div>
                <div className="p-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-1">
                  <div className="text-xs font-bold text-[#111827] dark:text-white">DOC_B.PDF</div>
                  <div className="text-[10px] text-zinc-500">6 Pages · 2.8 MB</div>
                </div>
                <div className="p-3 rounded-xl bg-blue-600 text-white space-y-1 shadow-xs">
                  <div className="text-xs font-bold">MERGED.PDF</div>
                  <div className="text-[10px] text-blue-100">10 Pages · 4.0 MB</div>
                </div>
              </div>
              <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed font-sans">
                Cross-reference tables and font descriptors from multiple binary streams are deduplicated and sequentially appended in browser memory with zero server roundtrips.
              </p>
            </div>
          )}

          {currentMode === 'split' && (
            <div className="p-6 rounded-2xl bg-purple-50/50 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-900/50 space-y-4">
              <div className="flex items-center gap-2 text-purple-600 dark:text-purple-400 font-mono text-xs font-bold">
                <Scissors className="w-4 h-4" />
                <span>DYNAMIC TREE SLICING & SPLIT RANGES</span>
              </div>
              <div className="grid grid-cols-4 gap-2 text-center font-mono text-xs">
                <div className="p-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                  <div className="font-bold text-[#111827] dark:text-white">Part 01</div>
                  <div className="text-[10px] text-zinc-500">Pages 1–2</div>
                </div>
                <div className="p-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                  <div className="font-bold text-[#111827] dark:text-white">Part 02</div>
                  <div className="text-[10px] text-zinc-500">Pages 3–5</div>
                </div>
                <div className="p-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                  <div className="font-bold text-[#111827] dark:text-white">Part 03</div>
                  <div className="text-[10px] text-zinc-500">Pages 6–8</div>
                </div>
                <div className="p-2.5 rounded-xl bg-purple-600 text-white">
                  <div className="font-bold">Part 04</div>
                  <div className="text-[10px] text-purple-200">Page 9</div>
                </div>
              </div>
              <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed font-sans">
                Splits are executed by extracting discrete page dictionaries and rebuilding lightweight independent trailer tables in sub-10ms intervals.
              </p>
            </div>
          )}

          {currentMode === 'compress' && (
            <div className="p-6 rounded-2xl bg-cyan-50/50 dark:bg-cyan-950/20 border border-cyan-200 dark:border-cyan-900/50 space-y-4">
              <div className="flex items-center gap-2 text-cyan-600 dark:text-cyan-400 font-mono text-xs font-bold">
                <Minimize2 className="w-4 h-4" />
                <span>LOSSLESS STREAM DEFLATE & DOWNSAMPLING</span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 font-mono text-xs">
                <div>
                  <div className="text-zinc-400 text-[10px]">ORIGINAL BUFFER</div>
                  <div className="font-bold text-rose-500">14.8 MB</div>
                </div>
                <div className="text-zinc-400 font-bold">→ 72% REDUCTION →</div>
                <div>
                  <div className="text-zinc-400 text-[10px]">COMPRESSED BUFFER</div>
                  <div className="font-bold text-emerald-500">4.1 MB</div>
                </div>
              </div>
              <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed font-sans">
                Applies zlib / FlateDecode byte stream re-compression, strips redundant object metadata, and recalibrates raster bitmaps without font degradation.
              </p>
            </div>
          )}

          {currentMode === 'ocr' && (
            <div className="p-6 rounded-2xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 space-y-4">
              <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 font-mono text-xs font-bold">
                <ScanText className="w-4 h-4" />
                <span>WASM OPTICAL CHARACTER RECOGNITION</span>
              </div>
              <div className="p-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 font-mono text-xs space-y-1">
                <div className="text-[10px] text-zinc-400">DETECTED GLYPH BOUNDING BOXES:</div>
                <div className="text-emerald-600 dark:text-emerald-400 font-bold">
                  [CONFIDENCE: 99.4%] · [BOUNDS: X=72 Y=144 W=450 H=22] · UTF-8
                </div>
              </div>
              <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed font-sans">
                Compiles Tesseract 5.0 neural optical weights to WebAssembly. Scanned documents and images become fully selectable, searchable text layers.
              </p>
            </div>
          )}

          {currentMode === 'sign' && (
            <div className="p-6 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/50 space-y-4">
              <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-mono text-xs font-bold">
                <PenTool className="w-4 h-4" />
                <span>BATCH VECTOR SIGNATURE & TAMPER SEALS</span>
              </div>
              <div className="p-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 font-mono text-xs flex items-center justify-between">
                <div>
                  <div className="text-[10px] text-zinc-400">PLACEMENT MATRIX</div>
                  <div className="font-bold text-[#111827] dark:text-white">Bottom Right · Page All (1–100)</div>
                </div>
                <span className="px-2 py-1 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold text-[10px]">
                  1-TAP BATCH APPLIED
                </span>
              </div>
              <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed font-sans">
                Vector signature curves are calculated directly onto target page aspect ratios with sub-millimeter precision, generating immutable, tamper-evident audit coordinates.
              </p>
            </div>
          )}

        </div>

        {/* Right Blueprint Card: ISO 32000-2 Verified Runtime Architecture */}
        <div className="col-span-12 lg:col-span-5 p-6 rounded-2xl bg-[#090A0F] text-white border border-zinc-800 font-mono space-y-5 shadow-lg">
          <div className="flex items-center justify-between text-xs text-zinc-400 border-b border-zinc-800 pb-3">
            <span className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-cyan-400" />
              <span>RUNTIME SPECS</span>
            </span>
            <span className="text-emerald-400 font-bold">ACTIVE</span>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex justify-between border-b border-zinc-900 pb-2">
              <span className="text-zinc-400">Processing Target</span>
              <span className="text-cyan-300 font-semibold">ISO 32000-2 (PDF 2.0)</span>
            </div>
            <div className="flex justify-between border-b border-zinc-900 pb-2">
              <span className="text-zinc-400">Execution Sandbox</span>
              <span className="text-emerald-300 font-semibold">WebAssembly / SIMD</span>
            </div>
            <div className="flex justify-between border-b border-zinc-900 pb-2">
              <span className="text-zinc-400">Network Transmission</span>
              <span className="text-emerald-300 font-semibold">0 Bytes (Zero Egress)</span>
            </div>
            <div className="flex justify-between border-b border-zinc-900 pb-2">
              <span className="text-zinc-400">Regulatory Guardrail</span>
              <span className="text-cyan-300 font-semibold">India DPDP Act 2023</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-400">Session Lifecycle</span>
              <span className="text-amber-300 font-semibold">Volatile RAM Purge</span>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-black/60 border border-zinc-800 text-[11px] text-zinc-400 leading-relaxed font-sans">
            Documents remain strictly client-side. Closing the tab or reloading permanently purges all active document buffers from system memory.
          </div>
        </div>

      </div>
    </div>
  );
};
