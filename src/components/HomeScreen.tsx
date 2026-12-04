import React, { useRef, useState, useMemo, useEffect } from 'react';
import {
  ArrowDown, ArrowRight, ChevronRight, FileText, FolderOpen, Search, ShieldCheck, Upload, X,
} from 'lucide-react';
import { AppTool, DocumentInfo } from '../types';
import {
  TOOL_REGISTRY,
  ToolDefinition,
  TOOL_CATEGORIES,
  ToolCategory,
  searchTools
} from '../config/toolRegistry';
import { getPrimaryPathForTool } from '../config/seoRegistry';
import { PdfLoadingSkeleton } from './PdfLoadingSkeleton';
import { formatFileSize } from '../utils/byteHelper';
import { revealElement } from '../utils/scrollHelper';
import { createSamplePdf, isValidPdfBytes } from '../utils/pdfHelper';
import './home-workspace.css';

const DIRECT_TOOLS: AppTool[] = ['merge', 'scanner', 'webpage-pdf', 'sign-fill', 'compress-jpg'];

/**
 * Highlights matching search query tokens safely without regex crashes
 */
function highlightMatch(text: string, query?: string): React.ReactNode {
  if (!text || !query || !query.trim()) return text;
  const words = query
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (words.length === 0) return text;

  const regex = new RegExp(`(${words.join('|')})`, 'gi');
  const parts = text.split(regex);
  if (parts.length <= 1) return text;

  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <mark
            key={i}
            className="workspace-match"
          >
            {part}
          </mark>
        ) : (
          part
        )
      )}
    </>
  );
}

interface ToolCardProps {
  tool: ToolDefinition;
  isDirectTool: boolean;
  hasDocument: boolean;
  searchQuery?: string;
  onSelectTool: (tool: AppTool) => void;
  openUploaderWithTool: (toolId: AppTool) => void;
}

/**
 * Desktop Large Tool Card Component (3-column layout on laptop/desktop)
 */
const ToolCard: React.FC<ToolCardProps> = React.memo(({
  tool,
  isDirectTool,
  hasDocument,
  searchQuery,
  onSelectTool,
  openUploaderWithTool,
}) => {
  const ToolIcon = tool.icon;
  const targetPath = getPrimaryPathForTool(tool.id);

  const handleClick = (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
      return;
    }
    e.preventDefault();
    if (hasDocument || isDirectTool) {
      onSelectTool(tool.id);
    } else {
      openUploaderWithTool(tool.id);
    }
  };

  return (
    <a
      href={targetPath}
      onClick={handleClick}
      className="tool-list-row"
    >
      <span className="directory-icon">
        <ToolIcon aria-hidden="true" className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <strong className="block text-base font-semibold">{highlightMatch(tool.name, searchQuery)}</strong>
        <span className="tool-list-caption">{highlightMatch(tool.description, searchQuery)}</span>
      </span>
      <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 opacity-60" />
    </a>
  );
});

interface HomeScreenProps {
  onSelectTool: (tool: AppTool) => void;
  onLoadDocument: (info: DocumentInfo, arrayBuffer: ArrayBuffer) => Promise<boolean>;
  onOpenComplianceCenter?: (tab?: 'notice' | 'rights' | 'consent' | 'grievance' | 'nomination' | 'children') => void;
  isLoading?: boolean;
  documentInfo?: DocumentInfo | null;
  onReset?: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onSelectTool,
  onLoadDocument,
  onOpenComplianceCenter,
  isLoading = false,
  documentInfo,
  onReset,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  
  const selectedToolForUpload = useRef<AppTool | null>(null);
  const [uploadingFileName, setUploadingFileName] = useState<string>('');
  const [uploadingFileSize, setUploadingFileSize] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<ToolCategory>('all');
  const [isDragging, setIsDragging] = useState<boolean>(false);

  useEffect(() => {
    const focusSearch = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        event.defaultPrevented || event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey ||
        !(target instanceof HTMLElement) ||
        target.closest('input, textarea, select, [contenteditable], [role="dialog"]')
      ) return;
      event.preventDefault();
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    };
    window.addEventListener('keydown', focusSearch);
    return () => window.removeEventListener('keydown', focusSearch);
  }, []);

  const revealWorkspaceSection = (selector: string) => {
    revealElement(selector, {
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      onlyIfNotVisible: false,
      focus: true,
    });
  };

  const [fileError, setFileError] = useState('');
  const [loadingSample, setLoadingSample] = useState<boolean>(false);

  const handleGenericSelectPdf = () => {
    selectedToolForUpload.current = null;
    fileInputRef.current?.click();
  };

  const handleLoadSamplePdf = async () => {
    if (loadingSample) return;
    try {
      setFileError('');
      setLoadingSample(true);
      setUploadingFileName('TridentPDF-Interactive-Sample.pdf');
      const sampleBytes = await createSamplePdf();
      setUploadingFileSize(formatFileSize(sampleBytes.byteLength));
      const loaded = await onLoadDocument(
        {
          name: 'TridentPDF-Interactive-Sample.pdf',
          type: 'pdf',
          fileSize: sampleBytes.byteLength,
          totalPages: 3,
          pdfBytes: sampleBytes,
        },
        sampleBytes.buffer.slice(0) as ArrayBuffer
      );
      if (loaded) revealWorkspaceSection('#active-pdf-workspace');
    } catch {
      setFileError('The sample could not be opened. Try again or choose your own PDF.');
    } finally {
      setLoadingSample(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    e.target.value = '';
    await processSelectedFile(file, selectedToolForUpload.current);
  };

  const processSelectedFile = async (file: File, tool: AppTool | null = null) => {
    setFileError('');
    let arrayBuffer: ArrayBuffer;
    try {
      arrayBuffer = await file.arrayBuffer();
    } catch {
      setFileError('This file could not be read. Choose it again to retry.');
      return;
    }
    if (!isValidPdfBytes(new Uint8Array(arrayBuffer))) {
      setFileError('This file could not be opened as a PDF. Choose a PDF file and try again.');
      return;
    }
    setUploadingFileName(file.name);
    setUploadingFileSize(
      file.size > 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.round(file.size / 1024)} KB`
    );

    const loaded = await onLoadDocument(
      {
        name: file.name,
        type: 'pdf',
        fileSize: file.size,
        totalPages: 0,
      },
      arrayBuffer
    );

    if (!loaded) return;
    if (tool) {
      onSelectTool(tool);
    } else {
      revealWorkspaceSection('#active-pdf-workspace');
    }
  };

  const openUploaderWithTool = (tool: AppTool) => {
    selectedToolForUpload.current = tool;
    fileInputRef.current?.click();
  };

  // Drag over handlers for local dropzone visual feedback
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      const file = files[0];
      await processSelectedFile(file);
    }
  };

  const query = searchQuery.trim();
  const matches = useMemo(() => searchTools(query), [query]);
  const groups = TOOL_CATEGORIES.slice(1).map(category => ({
    ...category,
    tools: matches.filter(tool => tool.category === category.id),
  }));
  const visibleGroups = groups.filter(group => selectedCategory === 'all' || group.id === selectedCategory);
  const filteredTools = selectedCategory === 'all' ? matches : visibleGroups.flatMap(group => group.tools);

  const renderTool = (tool: ToolDefinition) => (
    <ToolCard
      key={tool.id}
      tool={tool}
      isDirectTool={DIRECT_TOOLS.includes(tool.id)}
      hasDocument={Boolean(documentInfo)}
      searchQuery={query}
      onSelectTool={onSelectTool}
      openUploaderWithTool={openUploaderWithTool}
    />
  );

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('all');
    searchInputRef.current?.focus();
  };

  if (isLoading) {
    return (
      <PdfLoadingSkeleton
        fileName={uploadingFileName || 'Opening your PDF…'}
        fileSize={uploadingFileSize || undefined}
        stepMessage="Preparing your page previews…"
        pageCountEstimate={3}
      />
    );
  }

  return (
    <div className="pdf-workspace">
      <input
        id="home-pdf-file-input"
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        onChange={handleFileUpload}
        hidden
      />
      {fileError && <p role="alert" className="workspace-error">{fileError}</p>}

      {documentInfo ? (
        <section id="active-pdf-workspace" className="workspace-document" aria-labelledby="workspace-title">
          <span className="directory-icon"><FileText aria-hidden="true" size={20} /></span>
          <div className="workspace-document-name">
            <p>Active PDF</p>
            <h1 id="workspace-title" tabIndex={-1}>{documentInfo.name}</h1>
            <p>{formatFileSize(documentInfo.fileSize)} · {documentInfo.totalPages > 0
              ? `${documentInfo.totalPages} ${documentInfo.totalPages === 1 ? 'page' : 'pages'}`
              : 'Reading pages…'}</p>
          </div>
          <div className="workspace-actions">
            <button type="button" className="workspace-secondary" onClick={handleGenericSelectPdf}>Replace PDF</button>
            {onReset && <button type="button" className="workspace-secondary" onClick={onReset}>Close PDF</button>}
          </div>
        </section>
      ) : (
        <section className="workspace-hero" aria-labelledby="workspace-title">
          <div className="workspace-intro">
            <h1 id="workspace-title">PDF tools for<br className="workspace-title-break" /> everyday work.</h1>
            <p>Merge, split, compress, convert, or sign your PDFs right from your browser.</p>
            <div className="workspace-actions">
              <button type="button" className="workspace-primary" onClick={handleGenericSelectPdf}>
                <FolderOpen aria-hidden="true" size={18} /> Choose a PDF
              </button>
              <button type="button" className="workspace-secondary" disabled={loadingSample} onClick={handleLoadSamplePdf}>
                {loadingSample ? 'Opening sample…' : 'Try a sample PDF'}
                <ArrowRight aria-hidden="true" size={16} />
              </button>
            </div>
            <button className="workspace-browse" type="button" onClick={() => revealWorkspaceSection('#studio-tools-section')}>
              Browse tools first <ArrowDown aria-hidden="true" size={15} />
            </button>
          </div>
          <div
            className="workspace-stage"
            data-dragging={isDragging}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <div className="workspace-paper-stack" aria-hidden="true">
              <span className="workspace-paper workspace-paper-back" />
              <span className="workspace-paper workspace-paper-middle" />
              <span className="workspace-paper workspace-paper-front">
                <FileText size={24} />
                <span className="workspace-paper-lines" />
                <span className="workspace-file-type">PDF</span>
              </span>
            </div>
            <div className="workspace-drop-label">
              <Upload aria-hidden="true" size={17} />
              <span>{isDragging ? 'Release to open your PDF' : 'Drag and drop a PDF here'}</span>
            </div>
          </div>
        </section>
      )}

      <section id="studio-tools-section" className="workspace-directory" aria-labelledby="directory-title">
        <div className="workspace-directory-heading">
          <div>
            <h2 id="directory-title">{documentInfo ? 'Choose a tool for this PDF' : 'Explore PDF tools'}</h2>
            <p role="status">{filteredTools.length} {filteredTools.length === 1 ? 'tool' : 'tools'}</p>
          </div>
          <div className="workspace-search">
            <Search aria-hidden="true" size={19} />
            <input
              ref={searchInputRef}
              aria-label="Search PDF tools"
              type="text"
              value={searchQuery}
              placeholder="Search by tool or task"
              onChange={event => setSearchQuery(event.target.value)}
              onKeyDown={event => {
                if (event.key === 'Escape' && searchQuery) {
                  event.stopPropagation();
                  setSearchQuery('');
                }
              }}
            />
            {searchQuery ? (
              <button
                type="button"
                aria-label="Clear tool search"
                onClick={() => {
                  setSearchQuery('');
                  searchInputRef.current?.focus();
                }}
              ><X aria-hidden="true" size={17} /></button>
            ) : <kbd aria-hidden="true">/</kbd>}
          </div>
        </div>

        <div className="workspace-filters" role="group" aria-label="Filter by tool category">
          {TOOL_CATEGORIES.map(category => {
            const count = category.id === 'all' ? matches.length : groups.find(group => group.id === category.id)?.tools.length ?? 0;
            return (
              <button
                type="button"
                key={category.id}
                aria-pressed={selectedCategory === category.id}
                onClick={() => setSelectedCategory(category.id)}
              >
                {category.label}{query && <span>{count}</span>}
              </button>
            );
          })}
        </div>

        {filteredTools.length === 0 ? (
          <div className="workspace-empty">
            <Search aria-hidden="true" size={24} />
            <h3>No matching tools</h3>
            <p>Try another search or choose a different category.</p>
            <button className="workspace-secondary" type="button" onClick={resetFilters}>Reset filters</button>
          </div>
        ) : selectedCategory === 'all' && !query ? (
          <div className="workspace-groups">
            {visibleGroups.map(group => (
              <section key={group.id} aria-labelledby={`tool-group-${group.id}`}>
                <h3 id={`tool-group-${group.id}`}>{group.label}</h3>
                <div className="directory-grid">{group.tools.map(renderTool)}</div>
              </section>
            ))}
          </div>
        ) : <div className="directory-grid">{filteredTools.map(renderTool)}</div>}
      </section>

      {onOpenComplianceCenter && (
        <button type="button" className="privacy-link" onClick={() => onOpenComplianceCenter('notice')}>
          <ShieldCheck aria-hidden="true" size={16} /> Privacy and data settings
        </button>
      )}
    </div>
  );
};
