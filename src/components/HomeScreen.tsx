import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, ChevronRight, FileText, LayoutGrid, Lock, Search, ShieldCheck, Sparkles, Upload, X } from 'lucide-react';
import { AppTool, DocumentInfo } from '../types';
import { TOOL_CATEGORIES, ToolCategory, searchTools } from '../config/toolRegistry';
import { getPrimaryPathForTool } from '../config/seoRegistry';
import { createSamplePdf, isPdfFileOrBlob } from '../utils/pdfHelper';
import { formatFileSize } from '../utils/byteHelper';
import { PdfLoadingSkeleton } from './PdfLoadingSkeleton';
import './workspace.css';

interface HomeScreenProps {
  onSelectTool: (tool: AppTool) => void;
  onLoadDocument: (info: DocumentInfo, arrayBuffer: ArrayBuffer) => Promise<void>;
  onOpenCommandPalette?: () => void;
  onOpenComplianceCenter?: (tab?: 'notice' | 'rights' | 'consent' | 'grievance' | 'nomination' | 'children') => void;
  isLoading?: boolean;
  documentInfo?: DocumentInfo | null;
  onReset?: () => void;
  onSwitchDocument?: () => void;
}

const categoryLabels: Record<ToolCategory, string> = {
  all: 'All tools', core: 'Everyday essentials', organize: 'Edit & organize',
  convert: 'Convert & scan', sign_forms: 'Sign & fill', security: 'Protect & secure',
  extract_ocr: 'Extract & OCR', ai_smart: 'AI assistant',
};

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onSelectTool, onLoadDocument, onOpenCommandPalette, onOpenComplianceCenter,
  isLoading = false, documentInfo, onReset,
}) => {
  const fileInput = useRef<HTMLInputElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const uploadBusy = useRef(false);
  const [query, setQuery] = useState(() => new URLSearchParams(window.location.search).get('q') || '');
  const [category, setCategory] = useState<ToolCategory>(() => {
    const value = new URLSearchParams(window.location.search).get('category');
    return TOOL_CATEGORIES.find(item => item.id === value)?.id || 'all';
  });
  const [busy, setBusy] = useState(false);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const filteredTools = useMemo(() => searchTools(query, category), [query, category]);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (query) url.searchParams.set('q', query); else url.searchParams.delete('q');
    if (category !== 'all') url.searchParams.set('category', category); else url.searchParams.delete('category');
    window.history.replaceState(window.history.state, '', url);
  }, [query, category]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (target.closest('input, textarea, select, [contenteditable="true"]') || event.defaultPrevented) return;
      if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        searchInput.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const loadFile = async (file: File) => {
    if (uploadBusy.current) return;
    uploadBusy.current = true;
    setError('');
    try {
      if (!(await isPdfFileOrBlob(file))) throw new Error('Choose a PDF file, or use Convert & scan for images.');
      setBusy(true);
      setFileName(file.name);
      await onLoadDocument({ name: file.name, type: 'pdf', fileSize: file.size, totalPages: 0 }, await file.arrayBuffer());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'We couldn’t open this file. Please try another PDF.');
    } finally {
      setBusy(false);
      uploadBusy.current = false;
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const loadSample = async () => {
    if (uploadBusy.current) return;
    uploadBusy.current = true;
    setBusy(true);
    setError('');
    setFileName('TridentPDF sample.pdf');
    try {
      const bytes = await createSamplePdf();
      await onLoadDocument({ name: 'TridentPDF sample.pdf', type: 'pdf', fileSize: bytes.byteLength, totalPages: 3, pdfBytes: bytes }, bytes.slice().buffer as ArrayBuffer);
    } catch {
      setError('The sample couldn’t be opened. Try again or choose your own PDF.');
    } finally {
      uploadBusy.current = false;
      setBusy(false);
    }
  };

  const navigate = (event: React.MouseEvent<HTMLAnchorElement>, tool: AppTool) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    onSelectTool(tool);
  };

  return (
    <div className="pdf-workspace">
      <input ref={fileInput} type="file" accept=".pdf,application/pdf" aria-label="Select PDF file" hidden
        onChange={event => { const file = event.target.files?.[0]; if (file) void loadFile(file); }} />
      <section className="workspace-hero" aria-labelledby="workspace-title">
        <div className="hero-copy">
          <p className="workspace-eyebrow"><span /> YOUR EVERYDAY PDF WORKSPACE</p>
          <h1 id="workspace-title">Big ideas.<br /><span>Less paperwork.</span></h1>
          <p className="hero-description">A little less busywork. A lot more possibility.<br className="desktop-break" /> Edit, organize, and share your PDFs in one simple place.</p>
          <div className="hero-actions">
            <button className="workspace-button primary" onClick={() => fileInput.current?.click()} disabled={busy || isLoading}><Upload size={18} /> {documentInfo ? 'Open another PDF' : 'Open PDF'}</button>
            <button className="workspace-button quiet" onClick={() => document.getElementById('studio-tools-section')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })}>Explore the tools <ArrowRight size={17} /></button>
          </div>
          <p className="hero-note"><ShieldCheck size={15} /> Core PDF tools process files on your device.</p>
        </div>
        <div className={`document-stage ${dragging ? 'is-dragging' : ''}`}
          onDragOver={event => { event.preventDefault(); event.stopPropagation(); setDragging(true); }}
          onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false); }}
          onDrop={event => { event.preventDefault(); event.stopPropagation(); setDragging(false); const file = event.dataTransfer.files[0]; if (file) void loadFile(file); }}>
          <div className="document-art" aria-hidden="true">
            <div className="paper-back" />
            <div className="paper-sheet">
              <div className="paper-heading"><span className="paper-symbol">t.</span><span>THE NEXT CHAPTER<br /><small>Made for what’s next.</small></span></div>
              <div className="paper-rule" />
              <div className="paper-title">Good things.<br />Coming together.</div>
              <div className="paper-chart"><i /><i /><i /><i /><i /><i /><i /></div>
              <div className="paper-lines"><i /><i /><i /></div>
              <div className="paper-bottom"><span>TRIDENT STUDIO</span><span>01 / 03</span></div>
            </div>
            <span className="floating-file"><FileText size={20} /><span>One place.<small>Every PDF possibility.</small></span><Check size={17} /></span>
          </div>
          <div className="drop-caption"><Upload size={15} /> {dragging ? 'Drop your PDF to open it' : 'Drop a PDF here to get started'}</div>
          <button className="sample-link" onClick={() => void loadSample()} disabled={busy || isLoading}>Or try a sample PDF <ChevronRight size={14} /></button>
        </div>
      </section>
      {(busy || isLoading) && <div role="status" className="workspace-loading"><PdfLoadingSkeleton fileName={fileName || 'Opening PDF…'} stepMessage="Preparing your document…" pageCountEstimate={3} /></div>}
      {error && <div className="workspace-error" role="alert"><span>{error}</span><button aria-label="Dismiss upload error" onClick={() => setError('')}><X size={18} /></button></div>}
      {documentInfo && !busy && !isLoading && <section className="current-document" aria-label="Active document">
        <span className="current-document-icon"><FileText size={24} /></span>
        <div><span className="document-ready"><Check size={13} /> Ready to work</span><h2 title={documentInfo.name}>{documentInfo.name}</h2><p>{formatFileSize(documentInfo.fileSize)} · {documentInfo.totalPages} pages · Choose a tool below</p></div>
        <button className="workspace-button secondary" onClick={() => fileInput.current?.click()}>Change file</button>
        {onReset && <button className="workspace-icon-button" aria-label="Remove active document" onClick={onReset}><X size={18} /></button>}
      </section>}
      <section className="tool-library" id="studio-tools-section" aria-labelledby="tools-title">
        <div className="library-heading"><div><p className="workspace-eyebrow">SMALL TASKS. SIMPLY DONE.</p><h2 id="tools-title">The right tool. Right here.</h2></div>
          <div className="library-search"><Search size={18} /><input ref={searchInput} aria-label="Search PDF tools" placeholder="Find a tool…" value={query} onChange={event => setQuery(event.target.value)} />
            {query ? <button aria-label="Clear search" onClick={() => { setQuery(''); searchInput.current?.focus(); }}><X size={16} /></button> : <kbd aria-hidden="true">/</kbd>}
          </div>
        </div>
        <div className="library-layout">
          <aside className="library-sidebar" aria-label="Tool categories">
            <div className="category-list">{TOOL_CATEGORIES.map(item => <button key={item.id} aria-pressed={category === item.id} onClick={() => setCategory(item.id)}>
              {item.id === 'all' ? <LayoutGrid size={17} /> : item.id === 'ai_smart' ? <Sparkles size={17} /> : <span className={`category-dot dot-${item.id}`} />}
              <span>{categoryLabels[item.id]}</span><small>{searchTools(query, item.id).length}</small>
            </button>)}</div>
            <div className="sidebar-note"><Lock size={19} /><h3>Your files. Your space.</h3><p>Core editing stays in your browser. AI and web tools may use online services.</p><button onClick={() => onOpenComplianceCenter?.('notice')}>Privacy details <ArrowRight size={14} /></button></div>
          </aside>
          <div className="library-results">
            <div className="results-heading"><h3>{categoryLabels[category]}</h3><span role="status" aria-live="polite">{filteredTools.length} tools{query ? ' found' : ''}</span></div>
            {filteredTools.length ? <div className="workspace-tool-grid">{filteredTools.map(tool => {
              const Icon = tool.icon;
              return <a key={tool.id} href={getPrimaryPathForTool(tool.id)} onClick={event => navigate(event, tool.id)} className="workspace-tool-card">
                <div className="tool-card-top"><span className={`workspace-tool-icon tone-${tool.category}`}><Icon className="tool-glyph" /></span>{tool.isAiTool && <span className="tool-online-label">Online AI</span>}<ArrowRight className="tool-arrow" size={17} /></div>
                <h4>{tool.shortName}</h4><p>{tool.description}</p>
              </a>;
            })}</div> : <div className="library-empty"><Search size={30} /><h3>No tools found</h3><p>Try “merge”, “sign”, or choose a different category.</p><button className="workspace-button secondary" onClick={() => { setQuery(''); setCategory('all'); searchInput.current?.focus(); }}>Reset search & filters</button></div>}
          </div>
        </div>
      </section>
      <div className="workspace-tip"><span><span className="tip-key">⌘ K</span> A faster way to find your next tool.</span><button onClick={onOpenCommandPalette}>Open quick search <ArrowRight size={15} /></button></div>
    </div>
  );
};
