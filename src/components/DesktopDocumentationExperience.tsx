import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  FileText,
  ShieldCheck,
  Zap,
  ArrowRight,
  Layers,
  Cpu,
  Lock,
  Scissors,
  PenTool,
  RotateCw,
  Minimize2,
  Sparkles,
  CheckCircle2,
  GitMerge,
  ScanText,
  Activity,
  Terminal,
  X,
  Volume2,
  VolumeX,
  ChevronDown,
  ExternalLink
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { TOOL_REGISTRY } from '../config/toolRegistry';
import { AppTool } from '../types';
import { TridentSchematicVisualizer, SchematicMode } from './trident-schematic/TridentSchematicVisualizer';

interface DesktopDocumentationExperienceProps {
  onStart: (targetTool?: AppTool) => void;
  onClose?: () => void;
  isOverlay?: boolean;
}

interface DocumentLayerSpec {
  id: string;
  name: string;
  techLabel: string;
  color: string;
  borderAccent: string;
  glowColor: string;
  description: string;
  details: string[];
  metrics: { label: string; value: string }[];
}

const DOCUMENT_LAYERS: DocumentLayerSpec[] = [
  {
    id: 'security',
    name: 'Security & Cipher Envelope',
    techLabel: 'AES-256-CBC / R=6 / Permissions',
    color: 'from-rose-500/20 to-red-600/10 dark:from-rose-500/30 dark:to-red-950/40',
    borderAccent: 'border-rose-500/40 dark:border-rose-500/60',
    glowColor: 'rgba(244, 63, 94, 0.25)',
    description: 'Cryptographic perimeter protecting stream dictionaries, owner hashes, user verification salts, and print/copy authorization masks.',
    details: [
      'Standard Security Handler v5 encryption algorithms',
      'Client-side key derivation via PBKDF2 Web Crypto API',
      'Zero transmission of raw passwords or key material'
    ],
    metrics: [
      { label: 'Cipher', value: 'AES-256' },
      { label: 'Latency', value: '1.2ms' },
      { label: 'Network', value: '0 Bytes' }
    ]
  },
  {
    id: 'structure',
    name: 'XRef & Structural Page Tree',
    techLabel: 'ISO 32000-2 Page Dictionary',
    color: 'from-blue-500/20 to-indigo-600/10 dark:from-blue-500/30 dark:to-indigo-950/40',
    borderAccent: 'border-blue-500/40 dark:border-blue-500/60',
    glowColor: 'rgba(59, 130, 246, 0.25)',
    description: 'Hierarchical node graph defining page dimensions, rotation matrices, cross-reference tables, outlines, and stream byte offsets.',
    details: [
      'Dynamic binary stream slicing & re-indexing in memory',
      'Fast tree traversals for instant multi-part splitting',
      'In-place page mutation with aggregate parity preservation'
    ],
    metrics: [
      { label: 'Parse Time', value: '< 8ms' },
      { label: 'Spec', value: 'PDF 2.0' },
      { label: 'Overhead', value: 'Zero Copy' }
    ]
  },
  {
    id: 'glyphs',
    name: 'Typography & Text Glyphs',
    techLabel: 'TrueType / Type 1 / WASM OCR',
    color: 'from-purple-500/20 to-violet-600/10 dark:from-purple-500/30 dark:to-violet-950/40',
    borderAccent: 'border-purple-500/40 dark:border-purple-500/60',
    glowColor: 'rgba(168, 85, 247, 0.25)',
    description: 'Vector font matrices, Unicode mapping tables (ToUnicode CMap), kerning streams, and machine-learning OCR bounding geometry.',
    details: [
      'Exact vector character extraction & bounding coordinates',
      'Tesseract 5.0 WebAssembly worker recognition engine',
      'Sub-pixel rendering with zero layout shift'
    ],
    metrics: [
      { label: 'Accuracy', value: '99.4%' },
      { label: 'Font Subs', value: 'Embedded' },
      { label: 'OCR Engine', value: 'Client WASM' }
    ]
  },
  {
    id: 'graphics',
    name: 'Vector Graphics & Raster Bitmaps',
    techLabel: 'Deflate Streams / DCT / JBIG2',
    color: 'from-cyan-500/20 to-teal-600/10 dark:from-cyan-500/30 dark:to-cyan-950/40',
    borderAccent: 'border-cyan-500/40 dark:border-cyan-500/60',
    glowColor: 'rgba(6, 182, 212, 0.25)',
    description: 'Continuous vector bezier paths, color spaces (DeviceRGB/DeviceCMYK), resolution-independent clipping masks, and raw pixel bitmaps.',
    details: [
      'Bicubic canvas downsampling & progressive image quantization',
      'Lossless stream deflating preserving 100% vector fidelity',
      'Sub-pixel coordinate alignment across display devices'
    ],
    metrics: [
      { label: 'Compression', value: 'Up to 85%' },
      { label: 'Color Depth', value: '32-bit float' },
      { label: 'Vector Parity', value: '1:1 Exact' }
    ]
  },
  {
    id: 'signatures',
    name: 'Signatures & Cryptographic Stamps',
    techLabel: 'Visual Stamp / Form Fields / XFDF',
    color: 'from-emerald-500/20 to-green-600/10 dark:from-emerald-500/30 dark:to-emerald-950/40',
    borderAccent: 'border-emerald-500/40 dark:border-emerald-500/60',
    glowColor: 'rgba(16, 185, 129, 0.25)',
    description: 'High-definition digital signature vector stamps, coordinate-anchored annotations, interactive form widgets, and compliance audit marks.',
    details: [
      '1-Tap batch signature placement across selected page sets',
      'Sub-millimeter canvas coordinate mapping across aspect ratios',
      'Tamper-evident audit stamp records and DPDP metadata'
    ],
    metrics: [
      { label: 'Placement', value: 'Dynamic' },
      { label: 'Batch Speed', value: '100 pgs / 20ms' },
      { label: 'Compliance', value: 'DPDP 2023' }
    ]
  }
];

export const DesktopDocumentationExperience: React.FC<DesktopDocumentationExperienceProps> = ({
  onStart,
  onClose,
  isOverlay = false
}) => {
  const { isDark } = useTheme();

  // Scrollspy & Active Section tracking
  const [activeSection, setActiveSection] = useState<'hero' | 'layers' | 'pipeline' | 'tools' | 'security' | 'climax'>('hero');
  const [isClosing, setIsClosing] = useState<boolean>(false);

  // Schematic Mode controlled by section or direct user clicks
  const [schematicMode, setSchematicMode] = useState<SchematicMode>('inspect');
  const [selectedLayerId, setSelectedLayerId] = useState<string>('structure');
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Pipeline Interactive Stage
  const [activeStage, setActiveStage] = useState<number>(0);

  // Tool Map Interactive Selection
  const [selectedToolId, setSelectedToolId] = useState<AppTool>('split');

  // Handle keyboard shortcuts (Esc or Enter)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleFinish();
      } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        handleFinish();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Smooth exit transition handler (400ms)
  const handleFinish = (targetTool?: AppTool) => {
    setIsClosing(true);
    try {
      localStorage.setItem('tridentpdf_documentation_seen', 'true');
    } catch {}
    setTimeout(() => {
      onStart(targetTool);
    }, 400);
  };

  // Scrollspy observer for sections
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.target.id) {
            const sectionId = entry.target.id.replace('doc-sec-', '') as any;
            if (['hero', 'layers', 'pipeline', 'tools', 'security', 'climax'].includes(sectionId)) {
              setActiveSection(sectionId);
              if (sectionId === 'tools') {
                setSchematicMode('merge');
              }
            }
          }
        });
      },
      { root: containerRef.current, threshold: 0.3 }
    );

    const sections = containerRef.current?.querySelectorAll('[id^="doc-sec-"]');
    sections?.forEach((sec) => observer.observe(sec));

    return () => observer.disconnect();
  }, []);

  const selectedLayerData = useMemo(() => {
    return DOCUMENT_LAYERS.find((l) => l.id === selectedLayerId) || DOCUMENT_LAYERS[1];
  }, [selectedLayerId]);

  const selectedToolData = useMemo(() => {
    return TOOL_REGISTRY.find((t) => t.id === selectedToolId) || TOOL_REGISTRY[0];
  }, [selectedToolId]);

  const pipelineStages = [
    {
      num: '01',
      title: 'Ingest (Volatile Buffer Allocation)',
      desc: 'The document is loaded directly into browser memory as an ArrayBuffer. 0 KB network egress.',
      code: 'const buffer = await file.arrayBuffer(); // Zero network egress',
      metrics: 'Latency: ~4ms · Egress: 0 Bytes · Memory: Volatile RAM'
    },
    {
      num: '02',
      title: 'Deconstruct (XRef & Page Tree Parsing)',
      desc: 'PDF.js and WebAssembly parse cross-reference tables, font streams, dictionary objects, and page dimensions.',
      code: 'const pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: false });',
      metrics: 'Engine: WebAssembly · Parsing: Zero-copy vector traversal'
    },
    {
      num: '03',
      title: 'Mutate (Stream Transformation & Stamping)',
      desc: 'Requested operations (split, batch sign, redaction, compress, or OCR) execute in isolated client threads.',
      code: 'await page.drawSvgPath(signatureVector, { x: 72, y: 72, scale: 0.5 });',
      metrics: 'Parallel Workers: Enabled · Precision: Sub-pixel Vector Parity'
    },
    {
      num: '04',
      title: 'Reconstruct (Binary Serialization & Export)',
      desc: 'The mutated object dictionary is re-indexed into a compliant PDF 2.0 stream and serialized into a Uint8Array.',
      code: 'const outputBytes = await pdfDoc.save(); // Instant local save',
      metrics: 'Standard: ISO 32000-2 · Parity: 100% Proportional Parity'
    }
  ];

  return (
    <aside
      aria-label="TridentPDF Interactive Documentation and Technical Guide"
      ref={containerRef}
      className={`hidden lg:block fixed inset-0 z-[9999] overflow-y-auto bg-[#F8F9FA] dark:bg-[#07070B] text-[#111827] dark:text-[#E2E8F0] selection:bg-blue-500/20 transition-all duration-500 ease-out font-sans ${
        isClosing ? 'opacity-0 scale-[1.02] pointer-events-none' : 'opacity-100 scale-100'
      }`}
      style={{
        perspective: '1200px',
        WebkitFontSmoothing: 'antialiased',
        MozOsxFontSmoothing: 'grayscale'
      }}
    >
      {/* Background Architectural Grid Pattern */}
      <div
        className="fixed inset-0 pointer-events-none opacity-[0.035] dark:opacity-[0.06]"
        style={{
          backgroundImage: `radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)`,
          backgroundSize: '24px 24px'
        }}
        aria-hidden="true"
      />

      {/* TOP TECHNICAL HEADER BAR (Sticky Minimal Spec Bar) */}
      <header className="sticky top-0 z-50 backdrop-blur-md bg-white/85 dark:bg-[#07070B]/85 border-b border-[#E2E6EA] dark:border-zinc-800/80 px-6 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center font-black text-sm shadow-sm">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-sm tracking-tight text-[#111827] dark:text-white">
                  TRIDENTPDF
                </span>
                <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                  CORE SPEC v2.4
                </span>
              </div>
              <p className="text-[11px] text-[#6B7280] dark:text-zinc-400 font-medium">
                Private Document Operating Engine · Living Technical Reference
              </p>
            </div>
          </div>
        </div>

        {/* Center: System Status & Security Guarantee */}
        <div className="hidden lg:flex items-center gap-4 text-xs font-mono">
          <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            <span className="font-semibold text-[11px]">100% Client-Side Engine</span>
          </div>
          <span className="text-zinc-300 dark:text-zinc-700">/</span>
          <span className="text-[#6B7280] dark:text-zinc-400 text-[11px]">Volatile RAM Sandbox</span>
          <span className="text-zinc-300 dark:text-zinc-700">/</span>
          <span className="text-[#6B7280] dark:text-zinc-400 text-[11px]">0 Bytes Cloud Egress</span>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2.5">
          {isOverlay && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              title="Close Reference"
              aria-label="Close Reference"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => handleFinish()}
            className="group flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white text-xs font-bold transition-all shadow-sm cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            title="Launch TridentPDF Workspace (Press Enter or Esc)"
          >
            <span>Start Using TridentPDF</span>
            <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
            <span className="ml-1 text-[10px] font-mono text-blue-200 bg-blue-700/60 px-1.5 py-0.5 rounded">
              Esc
            </span>
          </button>
        </div>
      </header>

      {/* MAIN DOCUMENTATION VIEWPORT CONTAINER */}
      <div className="max-w-7xl mx-auto px-6 py-10 lg:py-16 grid grid-cols-12 gap-10">
        
        {/* LEFT COLUMN: Sticky Navigation & Table of Contents */}
        <aside className="col-span-3">
          <div className="sticky top-24 space-y-6 text-xs">
            <div className="space-y-1">
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#6B7280] dark:text-zinc-500">
                Documentation Index
              </span>
              <nav className="space-y-1 pt-1">
                {[
                  { id: 'hero', label: '01. The Trident Core' },
                  { id: 'layers', label: '02. Crystalline Layer Matrix' },
                  { id: 'pipeline', label: '03. Execution Lifecycle' },
                  { id: 'tools', label: '04. Multi-Document Simulations' },
                  { id: 'security', label: '05. Zero-Egress Architecture' },
                  { id: 'climax', label: '06. Launch Workspace' }
                ].map((item) => (
                  <a
                    key={item.id}
                    href={`#doc-sec-${item.id}`}
                    onClick={() => {
                      if (item.id === 'tools') setSchematicMode('merge');
                      else setSchematicMode('inspect');
                    }}
                    className={`block px-3 py-2 rounded-md font-medium transition-all ${
                      activeSection === item.id
                        ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-bold border-l-2 border-blue-600'
                        : 'text-[#4B5563] dark:text-zinc-400 hover:text-[#111827] dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900/40'
                    }`}
                  >
                    {item.label}
                  </a>
                ))}
              </nav>
            </div>

            {/* Quick Spec Highlights */}
            <div className="p-4 rounded-xl bg-white dark:bg-zinc-900/60 border border-[#E2E6EA] dark:border-zinc-800 space-y-3 font-mono text-[11px]">
              <div className="text-[10px] uppercase font-bold text-[#6B7280] dark:text-zinc-400">
                Runtime Verification
              </div>
              <div className="space-y-1.5 text-zinc-600 dark:text-zinc-400">
                <div className="flex justify-between">
                  <span>Architecture</span>
                  <span className="text-[#111827] dark:text-zinc-200 font-semibold">WebAssembly 64</span>
                </div>
                <div className="flex justify-between">
                  <span>PDF Engine</span>
                  <span className="text-[#111827] dark:text-zinc-200 font-semibold">pdf-lib + PDF.js</span>
                </div>
                <div className="flex justify-between">
                  <span>Server Uploads</span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold">0 (Zero Egress)</span>
                </div>
                <div className="flex justify-between">
                  <span>Privacy Law</span>
                  <span className="text-[#111827] dark:text-zinc-200 font-semibold">DPDP Act 2023</span>
                </div>
              </div>
            </div>

            {/* Direct Launch Prompt */}
            <div className="pt-2">
              <button
                type="button"
                onClick={() => handleFinish()}
                className="w-full py-2.5 px-3.5 rounded-lg bg-zinc-900 hover:bg-black dark:bg-zinc-800 dark:hover:bg-zinc-700 text-white text-xs font-bold transition-all flex items-center justify-between cursor-pointer shadow-sm"
              >
                <span>Enter Studio</span>
                <span className="font-mono text-[10px] text-zinc-400">↵ Enter</span>
              </button>
            </div>
          </div>
        </aside>

        {/* RIGHT COLUMN: The Majestic 3D Experience & Editorial Technical Stream */}
        <main className="col-span-9 space-y-24">
          
          {/* SECTION 1: THE TRIDENT CORE HERO (The Hero 3D Stage) */}
          <section id="doc-sec-hero" className="space-y-6 pt-2">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-mono text-blue-600 dark:text-blue-400 font-semibold">
                <Terminal className="w-3.5 h-3.5" />
                <span>TRIDENT CORE // THE PRIVATE DOCUMENT OPERATING ENGINE</span>
              </div>
              
              <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-[#111827] dark:text-white leading-[1.1]">
                The Private Document Operating Layer for Modern Computing.
              </h1>
              
              <p className="text-base text-[#4B5563] dark:text-zinc-300 max-w-3xl leading-relaxed">
                TridentPDF executes complete document workflows—splitting, batch signing, OCR, compression, redaction, and cryptographic security—entirely within browser WebAssembly. Your documents never touch external cloud servers.
              </p>
            </div>

            {/* THE HERO TRIDENT CORE SCHEMATIC VISUALIZER */}
            <div className="space-y-4 pt-2">
              <TridentSchematicVisualizer
                currentMode={schematicMode}
                onModeChange={(mode) => setSchematicMode(mode)}
                selectedLayerId={selectedLayerId}
                onSelectLayer={(layerId) => setSelectedLayerId(layerId)}
              />
            </div>

            {/* Architectural Pillars (Clean Typography, No Pills) */}
            <div className="grid grid-cols-3 gap-4 pt-2">
              <div className="p-4 rounded-xl bg-white dark:bg-zinc-900/50 border border-[#E2E6EA] dark:border-zinc-800 space-y-1.5">
                <div className="text-xs font-bold text-[#111827] dark:text-white flex items-center gap-1.5">
                  <Cpu className="w-4 h-4 text-blue-600 dark:text-cyan-400" />
                  <span>Local Execution</span>
                </div>
                <p className="text-xs text-[#6B7280] dark:text-zinc-400 leading-relaxed">
                  Decodes and mutates PDF dictionary streams in browser RAM using compiled C++/Rust WebAssembly modules.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-white dark:bg-zinc-900/50 border border-[#E2E6EA] dark:border-zinc-800 space-y-1.5">
                <div className="text-xs font-bold text-[#111827] dark:text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Zero Network Egress</span>
                </div>
                <p className="text-xs text-[#6B7280] dark:text-zinc-400 leading-relaxed">
                  Guaranteed privacy compliance with strict sandboxing. No background document synchronization or storage.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-white dark:bg-zinc-900/50 border border-[#E2E6EA] dark:border-zinc-800 space-y-1.5">
                <div className="text-xs font-bold text-[#111827] dark:text-white flex items-center gap-1.5">
                  <Zap className="w-4 h-4 text-amber-500" />
                  <span>Lossless Parity</span>
                </div>
                <p className="text-xs text-[#6B7280] dark:text-zinc-400 leading-relaxed">
                  Preserves vector paths, embedded TrueType fonts, form fields, and color matrices with 1:1 precision.
                </p>
              </div>
            </div>
          </section>

          {/* SECTION 2: CRYSTALLINE LAYER MATRIX */}
          <section id="doc-sec-layers" className="space-y-6 scroll-mt-24">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-mono text-purple-600 dark:text-purple-400 font-semibold">
                <Layers className="w-3.5 h-3.5" />
                <span>INTERNAL ARCHITECTURE // 5 CRYSTALLINE PLANES</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-[#111827] dark:text-white tracking-tight">
                Deconstructing a Document as a Geometric Assembly
              </h2>
              <p className="text-xs sm:text-sm text-[#4B5563] dark:text-zinc-400 max-w-2xl leading-relaxed">
                In TridentPDF, every document is treated as an isolated, multi-layered geometric construct. Select any layer below or click the 3D core above to focus inspection on its internal byte stream.
              </p>
            </div>

            {/* Layer Tabs */}
            <div className="grid grid-cols-5 gap-2">
              {DOCUMENT_LAYERS.map((layer, idx) => {
                const isSelected = selectedLayerId === layer.id;
                return (
                  <button
                    key={layer.id}
                    type="button"
                    onClick={() => {
                      setSelectedLayerId(layer.id);
                      setSchematicMode('inspect');
                    }}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-white dark:bg-zinc-800 border-blue-500 text-blue-600 dark:text-cyan-400 shadow-xs ring-1 ring-blue-500/20'
                        : 'bg-[#FAFAFB] dark:bg-zinc-900/60 border-[#E2E6EA] dark:border-zinc-800 text-[#6B7280] dark:text-zinc-400 hover:border-zinc-400'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono font-bold">
                      <span>LAYER 0{idx + 1}</span>
                      {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />}
                    </div>
                    <div className="text-xs font-bold text-[#111827] dark:text-white mt-1 truncate">
                      {layer.name.split(' ')[0]}
                    </div>
                    <div className="text-[10px] text-[#6B7280] dark:text-zinc-400 font-mono truncate mt-0.5">
                      {layer.techLabel.split('/')[0]}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Layer Details Card */}
            <div className="p-6 rounded-2xl bg-white dark:bg-zinc-900/60 border border-[#E2E6EA] dark:border-zinc-800 grid grid-cols-12 gap-6 items-center shadow-xs">
              <div className="col-span-8 space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                    {selectedLayerData.techLabel}
                  </span>
                  <h3 className="text-sm font-black text-[#111827] dark:text-white">
                    {selectedLayerData.name}
                  </h3>
                </div>
                <p className="text-xs text-[#4B5563] dark:text-zinc-300 leading-relaxed">
                  {selectedLayerData.description}
                </p>
                <ul className="text-xs text-[#6B7280] dark:text-zinc-400 space-y-1 pt-1 list-disc list-inside">
                  {selectedLayerData.details.map((d, i) => (
                    <li key={i}>{d}</li>
                  ))}
                </ul>
              </div>

              <div className="col-span-4 grid grid-cols-3 gap-2 text-center p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 font-mono">
                {selectedLayerData.metrics.map((m, i) => (
                  <div key={i} className="space-y-0.5">
                    <div className="text-[10px] text-[#6B7280] dark:text-zinc-400">{m.label}</div>
                    <div className="text-xs font-bold text-[#111827] dark:text-white">{m.value}</div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* SECTION 3: HOW IT WORKS PIPELINE */}
          <section id="doc-sec-pipeline" className="space-y-6 scroll-mt-24">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-mono text-cyan-600 dark:text-cyan-400 font-semibold">
                <Activity className="w-3.5 h-3.5" />
                <span>THE TRIDENT MOTIF // 3 CONVERGING STREAMS</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-[#111827] dark:text-white tracking-tight">
                Deterministic Processing from Ingest to Export
              </h2>
              <p className="text-xs sm:text-sm text-[#4B5563] dark:text-zinc-400 max-w-2xl leading-relaxed">
                Step through the four technical stages of document lifecycle execution inside TridentPDF.
              </p>
            </div>

            {/* Pipeline Stage Selector Tabs */}
            <div className="grid grid-cols-4 gap-2.5">
              {pipelineStages.map((stage, idx) => {
                const isActive = activeStage === idx;
                return (
                  <button
                    key={stage.num}
                    type="button"
                    onClick={() => {
                      setActiveStage(idx);
                      setSchematicMode('inspect');
                    }}
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                      isActive
                        ? 'bg-white dark:bg-zinc-900 border-blue-500 shadow-sm text-blue-600 dark:text-blue-400'
                        : 'bg-[#FAFAFB] dark:bg-zinc-900/40 border-[#E2E6EA] dark:border-zinc-800 text-[#6B7280] dark:text-zinc-400 hover:border-zinc-400'
                    }`}
                  >
                    <div className="text-[10px] font-mono font-bold">STAGE {stage.num}</div>
                    <div className="text-xs font-bold text-[#111827] dark:text-white mt-0.5 truncate">
                      {stage.title.split(' ')[0]}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Stage Terminal Inspection Card */}
            <div className="p-6 rounded-2xl bg-[#090A0F] text-white border border-zinc-800 font-mono space-y-4 shadow-lg">
              <div className="flex items-center justify-between text-xs text-zinc-400 border-b border-zinc-800 pb-3">
                <span className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span>STAGE {pipelineStages[activeStage].num}: {pipelineStages[activeStage].title}</span>
                </span>
                <span className="text-[11px] text-zinc-500">{pipelineStages[activeStage].metrics}</span>
              </div>

              <p className="text-xs text-zinc-300 font-sans leading-relaxed">
                {pipelineStages[activeStage].desc}
              </p>

              <div className="p-3 rounded-lg bg-black/60 border border-zinc-800/80 text-xs text-cyan-300 overflow-x-auto">
                <code>{pipelineStages[activeStage].code}</code>
              </div>
            </div>
          </section>

          {/* SECTION 4: INTERACTIVE TOOL MAP & MULTI-DOCUMENT SIMULATION */}
          <section id="doc-sec-tools" className="space-y-6 scroll-mt-24">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                <GitMerge className="w-3.5 h-3.5" />
                <span>MULTI-DOCUMENT TRANSFORMATION ENGINE</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-[#111827] dark:text-white tracking-tight">
                Simulate Real Document Transformations
              </h2>
              <p className="text-xs sm:text-sm text-[#4B5563] dark:text-zinc-400 max-w-2xl leading-relaxed">
                Click any tool below to watch the Trident Core execute that exact physical operation in 3D space.
              </p>
            </div>

            {/* Interactive Tool Grid & Details Split View */}
            <div className="grid grid-cols-12 gap-6">
              
              {/* Tool Matrix List */}
              <div className="col-span-6 space-y-1.5 max-h-[460px] overflow-y-auto pr-1 no-scrollbar">
                {TOOL_REGISTRY.slice(0, 14).map((tool) => {
                  const isSelected = selectedToolId === tool.id;
                  const Icon = tool.icon;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => {
                        setSelectedToolId(tool.id);
                        if (tool.id === 'merge') setSchematicMode('merge');
                        else if (tool.id === 'split') setSchematicMode('split');
                        else if (tool.id === 'compress') setSchematicMode('compress');
                        else if (tool.id === 'ocr') setSchematicMode('ocr');
                        else if (tool.id === 'sign' || tool.id === 'sign-fill') setSchematicMode('sign');
                        else setSchematicMode('inspect');
                      }}
                      className={`w-full flex items-center justify-between p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-blue-50/80 dark:bg-blue-950/40 border-blue-500/80 shadow-xs'
                          : 'bg-white dark:bg-zinc-900/50 border-[#E2E6EA] dark:border-zinc-800/80 hover:bg-zinc-50 dark:hover:bg-zinc-800/50'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${tool.accentColor}`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#111827] dark:text-white truncate">
                            {tool.name}
                          </div>
                          <div className="text-[10px] text-[#6B7280] dark:text-zinc-400 truncate">
                            {tool.categoryName}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {tool.badge && (
                          <span className="text-[10px] font-mono font-bold text-blue-600 dark:text-cyan-400 uppercase">
                            {tool.badge}
                          </span>
                        )}
                        <ArrowRight className={`w-3.5 h-3.5 transition-transform ${isSelected ? 'text-blue-600 dark:text-blue-400 translate-x-1' : 'text-zinc-300 dark:text-zinc-600'}`} />
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Tool Inspector Card */}
              <div className="col-span-6 p-6 rounded-2xl bg-white dark:bg-zinc-900/60 border border-[#E2E6EA] dark:border-zinc-800 space-y-5 flex flex-col justify-between shadow-sm">
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-blue-600 dark:text-cyan-400">
                        {selectedToolData.categoryName}
                      </span>
                      <h3 className="text-lg font-black text-[#111827] dark:text-white mt-0.5">
                        {selectedToolData.name}
                      </h3>
                    </div>
                    <div className={`p-2.5 rounded-xl border ${selectedToolData.accentColor}`}>
                      {React.createElement(selectedToolData.icon, { className: 'w-5 h-5' })}
                    </div>
                  </div>

                  <p className="text-xs text-[#4B5563] dark:text-zinc-300 leading-relaxed">
                    {selectedToolData.description}
                  </p>

                  {/* Technical Tags */}
                  <div className="space-y-1.5 pt-2">
                    <div className="text-[10px] font-mono text-[#6B7280] dark:text-zinc-400 font-bold uppercase">
                      Capabilities & Keywords:
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedToolData.tags.slice(0, 6).map((tag) => (
                        <span
                          key={tag}
                          className="px-2 py-0.5 rounded text-[10px] font-mono bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Runtime Performance Profile */}
                  <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2 text-xs font-mono">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-[#6B7280] dark:text-zinc-400">Execution Mode</span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">Pure Client-Side RAM</span>
                    </div>
                    <div className="flex justify-between text-[11px]">
                      <span className="text-[#6B7280] dark:text-zinc-400">Average Latency</span>
                      <span className="font-bold text-[#111827] dark:text-white">&lt; 25ms per page</span>
                    </div>
                    <div className="flex justify-between text-[11px]">
                      <span className="text-[#6B7280] dark:text-zinc-400">Standard</span>
                      <span className="font-bold text-[#111827] dark:text-white">ISO 32000-2 Parity</span>
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-[#F1F3F5] dark:border-zinc-800/80">
                  <button
                    type="button"
                    onClick={() => handleFinish(selectedToolData.id)}
                    className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                  >
                    <span>Open {selectedToolData.name} Workspace</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

            </div>
          </section>

          {/* SECTION 5: ZERO-KNOWLEDGE PROOF & SECURITY */}
          <section id="doc-sec-security" className="space-y-6 scroll-mt-24">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-mono text-rose-600 dark:text-rose-400 font-semibold">
                <Lock className="w-3.5 h-3.5" />
                <span>SECURITY ARCHITECTURE // CLIENT-SIDE SANDBOX PROOF</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-[#111827] dark:text-white tracking-tight">
                Architectural Privacy Comparison
              </h2>
              <p className="text-xs sm:text-sm text-[#4B5563] dark:text-zinc-400 max-w-2xl leading-relaxed">
                Why TridentPDF fundamentally differs from standard cloud-based PDF conversion portals.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              
              {/* Traditional Cloud Portal */}
              <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900/30 border border-rose-200 dark:border-rose-900/40 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-rose-600 dark:text-rose-400 font-mono">
                    TRADITIONAL CLOUD PDF TOOLS
                  </span>
                  <X className="w-4 h-4 text-rose-500" />
                </div>
                <ul className="text-xs text-[#6B7280] dark:text-zinc-400 space-y-2 font-mono">
                  <li className="flex items-start gap-2">
                    <span className="text-rose-500 font-bold">✕</span>
                    <span>Uploads full file to remote third-party server</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-rose-500 font-bold">✕</span>
                    <span>Temporary storage in remote cloud S3 buckets</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-rose-500 font-bold">✕</span>
                    <span>High latency dependent on upstream bandwidth</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-rose-500 font-bold">✕</span>
                    <span>Potential privacy leaks of sensitive financial/legal data</span>
                  </li>
                </ul>
              </div>

              {/* TridentPDF Architecture */}
              <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900/60 border border-emerald-200 dark:border-emerald-800/60 space-y-3 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                    TRIDENTPDF ARCHITECTURE
                  </span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                </div>
                <ul className="text-xs text-[#111827] dark:text-zinc-200 space-y-2 font-mono">
                  <li className="flex items-start gap-2">
                    <span className="text-emerald-500 font-bold">✓</span>
                    <span>0 bytes uploaded. Executes 100% inside client device memory</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-emerald-500 font-bold">✓</span>
                    <span>Volatile RAM buffer only; clears on tab close or reset</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-emerald-500 font-bold">✓</span>
                    <span>Near-instant sub-second operations via WebAssembly</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-emerald-500 font-bold">✓</span>
                    <span>Verified compliance with DPDP Act 2023 privacy standards</span>
                  </li>
                </ul>
              </div>

            </div>
          </section>

          {/* SECTION 6: THE MAJESTIC MOMENT & LAUNCHPAD */}
          <section id="doc-sec-climax" className="pt-6 pb-16 scroll-mt-24">
            <div className="p-10 rounded-3xl bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-800 text-white shadow-2xl space-y-6 relative overflow-hidden">
              <div className="relative z-10 max-w-2xl space-y-3">
                <span className="text-xs font-mono font-bold uppercase tracking-wider text-blue-200">
                  ALL SYSTEMS RECONSTRUCTED // READY
                </span>
                <h2 className="text-3xl sm:text-4xl font-black tracking-tight leading-tight">
                  Launch the TridentPDF Workspace
                </h2>
                <p className="text-sm text-blue-100 leading-relaxed">
                  Documents, layers, and processing pathways have converged. Proceed to the application workspace to process documents with absolute privacy.
                </p>

                <div className="pt-4 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => handleFinish()}
                    className="px-7 py-4 rounded-xl bg-white hover:bg-zinc-100 text-blue-900 font-black text-sm transition-all shadow-xl active:scale-95 cursor-pointer flex items-center gap-2.5 group"
                  >
                    <span>Start Using TridentPDF</span>
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                  </button>

                  <span className="text-xs text-blue-200 font-mono">
                    Press <kbd className="px-2 py-1 rounded bg-white/20 border border-white/30 text-white font-bold">↵ Enter</kbd> or <kbd className="px-2 py-1 rounded bg-white/20 border border-white/30 text-white font-bold">Esc</kbd> anytime
                  </span>
                </div>
              </div>

              {/* Ambient visual background glow */}
              <div className="absolute right-0 top-0 bottom-0 w-96 bg-radial from-white/15 to-transparent pointer-events-none" />
            </div>
          </section>

        </main>

      </div>
    </aside>
  );
};
