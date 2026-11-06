import React from 'react';
import {
  Scissors,
  Stamp,
  Layers,
  RotateCw,
  Minimize2,
  ArrowLeftRight,
  Edit3,
  ScanText,
  Lock,
  Crop,
  GitCompare,
  CheckSquare,
  Info,
  Archive,
  PenTool,
  Scan,
  Globe,
  Sparkles,
  Bot,
  BrainCircuit,
  MessageSquare,
  FileQuestion,
  Wand2,
  FileSpreadsheet,
  Languages,
  EyeOff,
  Search
} from 'lucide-react';
import { AppTool } from '../types';

export type ToolCategory =
  | 'all'
  | 'core'
  | 'organize'
  | 'convert'
  | 'sign_forms'
  | 'security'
  | 'extract_ocr'
  | 'ai_smart';

export interface ToolCategoryInfo {
  id: ToolCategory;
  label: string;
  iconName: string;
}

export const TOOL_CATEGORIES: ToolCategoryInfo[] = [
  { id: 'all', label: 'All Tools', iconName: 'Grid' },
  { id: 'core', label: 'Most Popular', iconName: 'Scissors' },
  { id: 'organize', label: 'Edit & Fix Pages', iconName: 'RotateCw' },
  { id: 'convert', label: 'Convert & Scan', iconName: 'ArrowLeftRight' },
  { id: 'sign_forms', label: 'Sign & Fill Forms', iconName: 'PenTool' },
  { id: 'security', label: 'Password & Privacy', iconName: 'Lock' },
  { id: 'extract_ocr', label: 'Copy Text & Photos', iconName: 'ScanText' },
  { id: 'ai_smart', label: 'AI Helper Tools', iconName: 'Sparkles' },
];

export interface ToolDefinition {
  id: AppTool;
  name: string;
  shortName: string;
  description: string;
  category: ToolCategory;
  categoryName: string;
  icon: React.ComponentType<{ className?: string }>;
  accentColor: string;
  badge?: string;
  badgeType?: 'cyan' | 'blue' | 'purple' | 'amber' | 'emerald' | 'rose' | 'ai';
  tags: string[];
  isAvailable: boolean;
  isAiTool?: boolean;
  isNew?: boolean;
  featuredTag?: 'New' | 'AI-Powered';
}

export const TOOL_REGISTRY: ToolDefinition[] = [
  // 1. Merge PDF (Most Popular #1)
  {
    id: 'merge',
    name: 'Merge PDF (Combine Files)',
    shortName: 'Merge PDF',
    description: 'Combine 2 or more PDF files into one single PDF document in the exact order you want.',
    category: 'core',
    categoryName: 'Most Popular',
    icon: Layers,
    accentColor: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/70 border-emerald-200 dark:border-emerald-800/60',
    badge: 'Most Popular',
    badgeType: 'emerald',
    tags: ['pdf', 'merge', 'merge pdf', 'combine', 'combine pdf', 'join', 'append', 'stitch', 'concatenate', 'group files', 'bundle', 'multiple pdf'],
    isAvailable: true,
  },
  // 2. Compress PDF (Most Popular #2)
  {
    id: 'compress',
    name: 'Compress PDF (Reduce Size)',
    shortName: 'Compress PDF',
    description: 'Make your PDF file smaller (down to 100KB or 200KB) for easy email or portal upload without losing quality.',
    category: 'core',
    categoryName: 'Most Popular',
    icon: Minimize2,
    accentColor: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/70 border-amber-200 dark:border-amber-800/60',
    badge: 'Reduce KB Size',
    badgeType: 'amber',
    tags: ['pdf', 'compress', 'compress pdf', 'pdf compressor', 'compression', 'reduce size', 'reduce pdf size', 'shrink', 'optimize', 'file size', 'small pdf', 'compressor', 'downscale', '100kb', '200kb', '500kb', 'upsc', 'portal', 'government', 'flate'],
    isAvailable: true,
  },
  // 3. Split PDF (Most Popular #3)
  {
    id: 'split',
    name: 'Split PDF (Separate Pages)',
    shortName: 'Split PDF',
    description: 'Separate one PDF into multiple files, extract specific pages, or divide into equal parts.',
    category: 'core',
    categoryName: 'Most Popular',
    icon: Scissors,
    accentColor: 'text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/70 border-cyan-200 dark:border-cyan-800/60',
    badge: 'Extract Pages',
    badgeType: 'cyan',
    tags: ['pdf', 'split', 'split pdf', 'pdf splitter', 'splitting', 'cut', 'cut pdf', 'cutting', 'divide', 'separate', 'pages', 'parts', 'ranges', 'break', 'extract pages', 'n parts'],
    isAvailable: true,
  },
  // 4. PDF Converter (Most Popular #4)
  {
    id: 'convert',
    name: 'Convert PDF (Word, JPG, Excel)',
    shortName: 'Convert PDF',
    description: 'Convert PDF to editable Word, Excel, PowerPoint, or JPG images — or turn photos and files into PDF.',
    category: 'convert',
    categoryName: 'Convert & Scan',
    icon: ArrowLeftRight,
    accentColor: 'text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-950/70 border-violet-200 dark:border-violet-800/60',
    badge: 'PDF ↔ Word/JPG',
    badgeType: 'purple',
    tags: ['pdf', 'convert', 'convert pdf', 'pdf converter', 'conversion', 'pdf to word', 'pdf to docx', 'pdf to excel', 'pdf to image', 'jpg to pdf', 'png to pdf', 'export'],
    isAvailable: true,
  },
  // 5. Edit PDF
  {
    id: 'edit',
    name: 'Edit PDF (Add Text & Highlight)',
    shortName: 'Edit PDF',
    description: 'Type new text onto any page, highlight important lines, draw, add shapes, or whiteout old text.',
    category: 'organize',
    categoryName: 'Edit & Fix Pages',
    icon: Edit3,
    accentColor: 'text-pink-600 dark:text-pink-400 bg-pink-50 dark:bg-pink-950/70 border-pink-200 dark:border-pink-800/60',
    badge: 'Write & Highlight',
    badgeType: 'rose',
    tags: ['pdf', 'edit', 'edit pdf', 'pdf editor', 'annotate', 'markup', 'draw', 'pencil', 'highlighter', 'shapes', 'add text', 'notes'],
    isAvailable: true,
  },
  // 6. Interactive Sign & Fill
  {
    id: 'sign-fill',
    name: 'Sign & Fill PDF',
    shortName: 'Sign & Fill',
    description: 'Draw or upload your signature, type your name or text anywhere, add dates, and check boxes easily.',
    category: 'sign_forms',
    categoryName: 'Sign & Fill Forms',
    icon: PenTool,
    accentColor: 'text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/70 border-cyan-200 dark:border-cyan-800/60',
    badge: 'Easy E-Sign',
    badgeType: 'cyan',
    tags: ['pdf', 'sign', 'sign pdf', 'sign and fill', 'fill and sign', 'draw signature', 'type text', 'checkbox', 'date stamp', 'fill out', 'freeform', 'e-sign pdf'],
    isAvailable: true,
  },
  // 7. Page Organizer
  {
    id: 'organize',
    name: 'Rotate, Delete & Reorder Pages',
    shortName: 'Rotate & Reorder',
    description: 'Fix upside-down pages, drag pages to rearrange their order, or delete unwanted pages from your PDF.',
    category: 'organize',
    categoryName: 'Edit & Fix Pages',
    icon: RotateCw,
    accentColor: 'text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/70 border-purple-200 dark:border-purple-800/60',
    badge: 'Fix Page Order',
    badgeType: 'purple',
    tags: ['pdf', 'organize', 'organize pdf', 'reorder', 'rotate', 'rotate pdf', 'delete page', 'rearrange', 'duplicate page', 'sort pages', 'orient'],
    isAvailable: true,
  },
  // 8. PDF Scanner
  {
    id: 'scanner',
    name: 'Scan to PDF (Camera & Photos)',
    shortName: 'Camera Scanner',
    description: 'Take a photo of paper documents, IDs, or receipts using your camera and turn them into a clear PDF.',
    category: 'convert',
    categoryName: 'Convert & Scan',
    icon: Scan,
    accentColor: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/70 border-emerald-200 dark:border-emerald-800/60',
    badge: 'Camera & Photo',
    badgeType: 'emerald',
    tags: ['pdf', 'scan', 'scan pdf', 'scan to pdf', 'scanner', 'camera', 'photo to pdf', 'camscanner', 'perspective', 'auto crop', 'document scan', 'receipt scan', 'photocopy', 'xerox', 'upsc'],
    isAvailable: true,
  },
  // 9. Compress JPG
  {
    id: 'compress-jpg',
    name: 'Compress Photo / JPG (Reduce KB)',
    shortName: 'Compress JPG',
    description: 'Shrink JPG photo and signature size in KB for government forms, job applications, and online portals.',
    category: 'convert',
    categoryName: 'Convert & Scan',
    icon: Minimize2,
    accentColor: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/70 border-amber-200 dark:border-amber-800/60',
    badge: 'Shrink Photo KB',
    badgeType: 'amber',
    isNew: true,
    featuredTag: 'New',
    tags: ['pdf', 'compress jpg', 'compress jpeg', 'image compressor', 'reduce jpg size', 'shrink jpeg', 'optimize jpg', 'image size reducer', 'jpg quality', 'photo compressor', 'jpeg optimizer', 'signature image', 'form photo', 'compress photo for pdf'],
    isAvailable: true,
  },
  // 10. PDF Security
  {
    id: 'security',
    name: 'Lock or Unlock PDF (Password)',
    shortName: 'Password Lock',
    description: 'Protect your PDF with a password, or remove the password from a locked PDF so it opens freely.',
    category: 'security',
    categoryName: 'Password & Privacy',
    icon: Lock,
    accentColor: 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/70 border-blue-200 dark:border-blue-800/60',
    badge: 'Add/Remove Password',
    badgeType: 'blue',
    tags: ['pdf', 'security', 'protect pdf', 'lock pdf', 'pdf password', 'password', 'encrypt', 'protect', 'lock', 'unlock', 'decrypt', 'permissions', 'aes'],
    isAvailable: true,
  },
  // 11. OCR PDF
  {
    id: 'ocr',
    name: 'Image / Scan to Text (OCR)',
    shortName: 'Scan to Text',
    description: 'Turn scanned PDFs and photos into real, selectable text that you can copy, paste, and search.',
    category: 'extract_ocr',
    categoryName: 'Copy Text & Photos',
    icon: ScanText,
    accentColor: 'text-purple-600 dark:text-cyan-400 bg-purple-50 dark:bg-cyan-950/70 border-purple-200 dark:border-cyan-800/60',
    badge: 'Copy Text from Scan',
    badgeType: 'cyan',
    isAiTool: true,
    featuredTag: 'AI-Powered',
    tags: ['pdf', 'ocr', 'ocr pdf', 'pdf ocr', 'optical character recognition', 'text recognition', 'scanned pdf', 'searchable pdf', 'extract text from image', 'tesseract', 'transcribe', 'scan to text'],
    isAvailable: true,
  },
  // 12. PDF Forms
  {
    id: 'forms',
    name: 'Fill & Create PDF Forms',
    shortName: 'Fill Forms',
    description: 'Fill out clickable form boxes, checkboxes, and dropdowns, or create your own fillable PDF form.',
    category: 'sign_forms',
    categoryName: 'Sign & Fill Forms',
    icon: CheckSquare,
    accentColor: 'text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/70 border-cyan-200 dark:border-cyan-800/60',
    badge: 'Fillable Boxes',
    badgeType: 'cyan',
    tags: ['pdf', 'forms', 'pdf forms', 'fill pdf forms', 'form builder', 'fill form', 'interactive form', 'acroforms', 'input fields', 'checkboxes', 'dropdown'],
    isAvailable: true,
  },
  // 13. Batch Signer
  {
    id: 'sign',
    name: 'Sign All Pages at Once',
    shortName: 'Sign All Pages',
    description: 'Stamp your signature and date onto every page of a multi-page agreement in one single click.',
    category: 'sign_forms',
    categoryName: 'Sign & Fill Forms',
    icon: Stamp,
    accentColor: 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/70 border-blue-200 dark:border-blue-800/60',
    badge: '1-Click All Pages',
    badgeType: 'blue',
    tags: ['pdf', 'sign', 'sign pdf', 'signature', 'pdf signer', 'signer', 'signing', 'batch sign', 'batch sign pdf', 'stamp', 'sign all pages', 'e-sign', 'contract', 'agreement', 'initials', 'document'],
    isAvailable: true,
  },
  // 14. PDF Crop & Resize
  {
    id: 'crop',
    name: 'Crop & Change Page Size (A4)',
    shortName: 'Crop & Resize',
    description: 'Trim extra white margins around pages or change page dimensions to standard A4, Letter, or Legal size.',
    category: 'organize',
    categoryName: 'Edit & Fix Pages',
    icon: Crop,
    accentColor: 'text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/70 border-cyan-200 dark:border-cyan-800/60',
    badge: 'Trim & Resize A4',
    badgeType: 'cyan',
    tags: ['pdf', 'crop', 'crop pdf', 'cropper', 'cropping', 'resize', 'resize pdf', 'pdf crop', 'pdf dimensions', 'page size', 'trim margins', 'trim pdf', 'a4', 'letter', 'bounding box', 'aspect ratio', 'dimensions'],
    isAvailable: true,
  },
  // 15. PDF Watermark
  {
    id: 'watermark',
    name: 'Add Watermark or Logo',
    shortName: 'Watermark',
    description: 'Stamp your company logo or custom text (like Confidential or Draft) across your PDF pages.',
    category: 'security',
    categoryName: 'Password & Privacy',
    icon: Stamp,
    accentColor: 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/70 border-rose-200 dark:border-rose-800/60',
    badge: 'Logo & Text Stamp',
    badgeType: 'rose',
    tags: ['pdf', 'watermark', 'watermark pdf', 'pdf watermark', 'stamp', 'logo overlay', 'confidential', 'draft', 'remove watermark', 'branding', 'transparency'],
    isAvailable: true,
  },
  // 16. PDF Redact
  {
    id: 'redact',
    name: 'Hide Private Info (Blackout)',
    shortName: 'Blackout Info',
    description: 'Permanently black out and erase private details like phone numbers, ID numbers, bank info, or names.',
    category: 'security',
    categoryName: 'Password & Privacy',
    icon: EyeOff,
    accentColor: 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/70 border-rose-200 dark:border-rose-800/60',
    badge: 'Erase Secret Text',
    badgeType: 'rose',
    tags: ['pdf', 'redact', 'redact pdf', 'redaction', 'blackout', 'blackout pdf', 'pdf redaction', 'hide text', 'privacy', 'pii', 'sensitive data', 'sanitize', 'erase text', 'censor pdf', 'erase pdf text'],
    isAvailable: true,
  },
  // 17. PDF Extractor
  {
    id: 'extract',
    name: 'Save Images & Tables from PDF',
    shortName: 'Save Images/Text',
    description: 'Pull out and download all photos, tables, or plain text from inside your PDF file in high quality.',
    category: 'extract_ocr',
    categoryName: 'Copy Text & Photos',
    icon: Archive,
    accentColor: 'text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/70 border-cyan-200 dark:border-cyan-800/60',
    badge: 'Download Pictures',
    badgeType: 'cyan',
    tags: ['pdf', 'extract', 'extract pdf', 'pdf extractor', 'extraction', 'extract images', 'extract text', 'extract tables', 'rip images', 'export assets', 'export images'],
    isAvailable: true,
  },
  // 18. Webpage to PDF
  {
    id: 'webpage-pdf',
    name: 'Website Link to PDF',
    shortName: 'Web to PDF',
    description: 'Paste any website link (URL) to save the entire web page as a clean PDF or full-page screenshot.',
    category: 'convert',
    categoryName: 'Convert & Scan',
    icon: Globe,
    accentColor: 'text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/70 border-cyan-200 dark:border-cyan-800/60',
    badge: 'Save Web Page',
    badgeType: 'cyan',
    isNew: true,
    featuredTag: 'New',
    tags: ['pdf', 'webpage to pdf', 'url to pdf', 'html to pdf', 'website to pdf', 'convert url', 'save page as pdf', 'article to pdf', 'full-page screenshot', 'webpage screenshot', 'browser screenshot', 'screen capture'],
    isAvailable: true,
  },
  // 19. PDF Compare
  {
    id: 'compare',
    name: 'Compare Two PDFs',
    shortName: 'Compare PDFs',
    description: 'Open two versions of a PDF side-by-side to quickly spot what words or pages changed between them.',
    category: 'organize',
    categoryName: 'Edit & Fix Pages',
    icon: GitCompare,
    accentColor: 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/70 border-indigo-200 dark:border-indigo-800/60',
    badge: 'Spot Differences',
    badgeType: 'blue',
    tags: ['pdf', 'compare', 'compare pdf', 'pdf diff', 'diff', 'compare versions', 'side by side', 'changes', 'revisions', 'document diff', 'text changes'],
    isAvailable: true,
  },
  // 20. PDF Metadata
  {
    id: 'metadata',
    name: 'Edit File Details (Author & Title)',
    shortName: 'File Details',
    description: 'View, change, or remove hidden file details like Author Name, Document Title, and Creation Date.',
    category: 'security',
    categoryName: 'Password & Privacy',
    icon: Info,
    accentColor: 'text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/70 border-cyan-200 dark:border-cyan-800/60',
    badge: 'Change Author/Title',
    badgeType: 'cyan',
    tags: ['pdf', 'metadata', 'metadata pdf', 'pdf metadata', 'edit pdf properties', 'pdf author', 'pdf title', 'author', 'title', 'properties', 'info', 'clean metadata', 'exif', 'producer', 'creation date'],
    isAvailable: true,
  },
  // 21. AI Summarizer
  {
    id: 'ai-summarize',
    name: 'AI Summarize PDF (Key Points)',
    shortName: 'AI Summary',
    description: 'Get a quick, easy-to-read summary and bullet points of any long PDF, contract, or chapter in seconds.',
    category: 'ai_smart',
    categoryName: 'AI Helper Tools',
    icon: Sparkles,
    accentColor: 'text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/70 border-purple-200 dark:border-purple-800/60',
    badge: 'Quick Summary',
    badgeType: 'ai',
    tags: ['pdf', 'ai', 'summarize', 'summarize pdf', 'pdf summarizer', 'summary', 'tldr', 'executive summary', 'brief', 'key points', 'contract review', 'trident ai', 'tridentpdf'],
    isAvailable: true,
    isAiTool: true,
  },
  // 22. AI Document Chat
  {
    id: 'ai-chat',
    name: 'Ask Questions to PDF (AI Chat)',
    shortName: 'Ask PDF',
    description: 'Ask any question about your PDF in plain English and get instant answers with exact page numbers.',
    category: 'ai_smart',
    categoryName: 'AI Helper Tools',
    icon: MessageSquare,
    accentColor: 'text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/70 border-cyan-200 dark:border-cyan-800/60',
    badge: 'Chat with PDF',
    badgeType: 'ai',
    tags: ['pdf', 'ai', 'chat', 'chat pdf', 'pdf chat', 'ask pdf', 'q&a', 'questions', 'citations', 'search pdf', 'explain', 'copilot'],
    isAvailable: true,
    isAiTool: true,
  },
  // 23. AI PDF Translator
  {
    id: 'ai-translate',
    name: 'Translate PDF Language (AI)',
    shortName: 'Translate PDF',
    description: 'Translate your PDF into Hindi, English, Spanish, French, or 50+ languages in one click.',
    category: 'ai_smart',
    categoryName: 'AI Helper Tools',
    icon: Languages,
    accentColor: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/70 border-emerald-200 dark:border-emerald-800/60',
    badge: 'Hindi, English + 50',
    badgeType: 'ai',
    tags: ['pdf', 'ai', 'translate', 'translate pdf', 'pdf translator', 'translator', 'multilingual', 'spanish', 'french', 'german', 'hindi', 'languages'],
    isAvailable: true,
    isAiTool: true,
  },
  // 24. AI Table & Invoice Extractor
  {
    id: 'ai-extract',
    name: 'AI Extract Bills & Tables',
    shortName: 'Extract Bills',
    description: 'Automatically pull out totals, items, and tables from invoices, bills, and receipts into Excel/CSV.',
    category: 'ai_smart',
    categoryName: 'AI Helper Tools',
    icon: FileSpreadsheet,
    accentColor: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/70 border-amber-200 dark:border-amber-800/60',
    badge: 'Invoice to Excel',
    badgeType: 'ai',
    tags: ['pdf', 'ai', 'ai extract pdf', 'extract bills from pdf', 'pdf invoice extractor', 'invoice', 'receipt', 'financial data', 'table to csv', 'line items', 'expense', 'accounting'],
    isAvailable: true,
    isAiTool: true,
  },
  // 25. AI Smart PII Redactor
  {
    id: 'ai-redact',
    name: 'AI Auto-Hide Personal Info',
    shortName: 'AI Hide Info',
    description: 'Let AI automatically find and black out phone numbers, emails, and ID numbers in 1 click.',
    category: 'ai_smart',
    categoryName: 'AI Helper Tools',
    icon: BrainCircuit,
    accentColor: 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/70 border-rose-200 dark:border-rose-800/60',
    badge: 'Auto Privacy',
    badgeType: 'ai',
    tags: ['pdf', 'ai', 'ai pdf redact', 'auto redact pdf', 'smart redact pdf', 'pii', 'smart redact', 'auto redact', 'privacy', 'ssn detector', 'anonymize', 'gdpr', 'compliance'],
    isAvailable: true,
    isAiTool: true,
  },
];

export const SEARCH_SYNONYMS: Record<string, string[]> = {
  // Compress cluster
  compress: ['shrink', 'reduce', 'small', 'downsize', 'optimize', 'size', 'kb', 'mb', 'compres', 'downscale', 'compact', '100kb', '200kb', '500kb', 'upsc', 'portal', 'compression', 'compressor', 'reducer', 'reduction'],
  compression: ['compress', 'shrink', 'reduce', 'small', 'downsize', 'optimize', 'compressor', 'downscale', '100kb', '200kb'],
  compressor: ['compress', 'shrink', 'reduce', 'compression', 'downsize', 'optimize'],
  compresses: ['compress', 'shrink', 'reduce'],
  shrink: ['compress', 'reduce', 'small', 'optimize', 'downsize', '100kb', '200kb', 'compression'],
  reduce: ['compress', 'shrink', 'optimize', 'downsize', '100kb', '200kb', 'compression', 'reduction'],
  reducer: ['compress', 'reduce', 'shrink', 'downsize'],
  reduction: ['compress', 'reduce', 'shrink', 'downsize', 'compression'],
  downsize: ['compress', 'shrink', 'reduce', 'small', 'compression'],
  compact: ['compress', 'shrink', 'small', 'optimize'],

  // Convert cluster
  convert: ['converter', 'conversion', 'converts', 'transform', 'turn', 'export', 'word', 'docx', 'excel', 'xlsx', 'powerpoint', 'pptx', 'image', 'pdf to'],
  converter: ['convert', 'conversion', 'converts', 'transform', 'export', 'pdf to word', 'word to pdf'],
  conversion: ['convert', 'converter', 'transform', 'export', 'converts'],
  converts: ['convert', 'converter', 'conversion'],
  transform: ['convert', 'converter', 'conversion', 'turn', 'export'],
  export: ['convert', 'extract', 'save as'],

  // Merge cluster
  merge: ['combine', 'join', 'append', 'stitch', 'concatenate', 'group', 'bundle', 'unite', 'merger', 'merging', 'combination'],
  merger: ['merge', 'combine', 'join', 'append', 'stitch'],
  merging: ['merge', 'combine', 'join'],
  combine: ['merge', 'join', 'append', 'stitch', 'merger', 'concatenate', 'bundle'],
  combiner: ['merge', 'combine', 'join'],
  combination: ['merge', 'combine', 'join'],
  join: ['merge', 'combine', 'append', 'stitch', 'unite'],
  joiner: ['merge', 'combine', 'join'],
  append: ['merge', 'combine', 'join', 'add to end'],
  stitch: ['merge', 'combine', 'join'],
  concatenate: ['merge', 'combine', 'join'],

  // Split cluster
  split: ['cut', 'separate', 'divide', 'break', 'slice', 'extract pages', 'parts', 'ranges', 'splitter', 'splitting', 'separator', 'separation', 'cutter', 'cutting', 'divider', 'division'],
  splitter: ['split', 'cut', 'separate', 'divide', 'extract pages', 'splitting'],
  splitting: ['split', 'cut', 'separate', 'divide'],
  separate: ['split', 'divide', 'cut', 'extract pages', 'separator', 'separation'],
  separator: ['split', 'separate', 'divide'],
  separation: ['split', 'separate', 'divide'],
  cut: ['split', 'separate', 'divide', 'break', 'slice', 'cutter', 'cutting'],
  cutter: ['split', 'cut', 'separate', 'divide'],
  cutting: ['split', 'cut', 'separate', 'divide'],
  divide: ['split', 'separate', 'cut', 'divider', 'division'],
  divider: ['split', 'divide', 'separate'],
  division: ['split', 'divide', 'separate'],

  // Sign cluster
  sign: ['signature', 'stamp', 'e-sign', 'contract', 'agreement', 'initials', 'autograph', 'signer', 'signing', 'signs', 'signatures', 'fill', 'endorse', 'batch sign'],
  signer: ['sign', 'signature', 'signing', 'e-sign', 'stamp', 'batch sign'],
  signing: ['sign', 'signature', 'signer', 'e-sign', 'stamp'],
  signs: ['sign', 'signature', 'signing', 'signer'],
  signature: ['sign', 'signer', 'signing', 'e-sign', 'autograph', 'stamp', 'initials'],
  signatures: ['sign', 'signature', 'signer', 'signing'],
  esign: ['sign', 'signature', 'e-sign'],
  'e-sign': ['sign', 'signature', 'esign'],
  autograph: ['sign', 'signature'],

  // Redact cluster
  redact: ['blackout', 'privacy', 'pii', 'hide', 'sanitize', 'erase', 'censor', 'redactor', 'redaction', 'censorship', 'sanitization', 'mask'],
  redactor: ['redact', 'blackout', 'censor', 'privacy', 'erase'],
  redaction: ['redact', 'blackout', 'censor', 'privacy', 'erase', 'sanitize'],
  blackout: ['redact', 'censor', 'privacy', 'erase', 'hide', 'redaction'],
  censor: ['redact', 'blackout', 'hide', 'erase', 'redaction'],
  sanitize: ['redact', 'clean', 'privacy', 'erase', 'blackout'],
  erase: ['redact', 'remove', 'whiteout', 'blackout'],
  hide: ['redact', 'blackout', 'mask', 'censor'],
  mask: ['redact', 'blackout', 'hide'],

  // Protect / Security cluster
  protect: ['password', 'lock', 'encrypt', 'decrypt', 'security', 'protector', 'protection', 'locker', 'encryption', 'secure'],
  protector: ['protect', 'security', 'lock', 'password'],
  protection: ['protect', 'security', 'lock', 'password', 'encryption'],
  password: ['protect', 'lock', 'encrypt', 'decrypt', 'security', 'unlock', 'aes', 'passcode'],
  lock: ['password', 'protect', 'encrypt', 'security', 'locker'],
  locker: ['lock', 'protect', 'security'],
  encrypt: ['protect', 'password', 'lock', 'security', 'encryption'],
  encryption: ['encrypt', 'protect', 'password', 'security'],
  unlock: ['decrypt', 'remove password', 'security', 'unprotect', 'decryption'],
  decrypt: ['unlock', 'remove password', 'security', 'decryption'],
  security: ['protect', 'password', 'lock', 'encrypt', 'unlock', 'privacy'],

  // Crop / Resize cluster
  crop: ['resize', 'dimensions', 'trim', 'margins', 'a4', 'letter', 'bounding box', 'cropper', 'cropping', 'resizer', 'resizing', 'trimmer', 'trimming'],
  cropper: ['crop', 'resize', 'trim'],
  cropping: ['crop', 'resize', 'trim'],
  resize: ['crop', 'dimensions', 'page size', 'a4', 'letter', 'resizer', 'resizing', 'scale'],
  resizer: ['crop', 'resize', 'page size'],
  resizing: ['crop', 'resize', 'dimensions'],
  trim: ['crop', 'resize', 'margins', 'trimmer', 'trimming'],
  trimmer: ['crop', 'trim', 'resize'],
  trimming: ['crop', 'trim', 'resize'],

  // Extract cluster
  extract: ['extractor', 'extraction', 'rip', 'download assets', 'save images', 'save text', 'pull', 'export'],
  extractor: ['extract', 'rip', 'save images', 'extract text'],
  extraction: ['extract', 'extractor', 'save images', 'rip'],
  rip: ['extract', 'download assets', 'save images'],

  // Organize cluster
  organize: ['organizer', 'organizing', 'organization', 'reorder', 'rotate', 'delete page', 'rearrange', 'sort', 'rotator', 'rotation', 'orient'],
  organizer: ['organize', 'reorder', 'rearrange', 'sort', 'rotate'],
  organizing: ['organize', 'reorder', 'rearrange', 'sort'],
  organization: ['organize', 'reorder', 'sort'],
  reorder: ['organize', 'rearrange', 'sort', 'move pages'],
  rearrange: ['organize', 'reorder', 'sort'],
  sort: ['organize', 'reorder', 'arrange'],
  rotate: ['turn', 'flip', 'orient', 'organize', 'degree', 'rotator', 'rotation'],
  rotator: ['rotate', 'organize', 'turn'],
  rotation: ['rotate', 'organize', 'turn'],

  // Images & Media
  jpg: ['jpeg', 'image', 'photo', 'picture', 'pic'],
  jpeg: ['jpg', 'image', 'photo', 'picture'],
  photo: ['image', 'jpg', 'camera', 'scan', 'picture'],
  image: ['photo', 'picture', 'jpg', 'jpeg', 'png'],

  // Edit & Annotate
  edit: ['annotate', 'markup', 'draw', 'pencil', 'highlighter', 'notes', 'text', 'comment', 'editor'],
  editor: ['edit', 'annotate', 'markup'],

  // Scan & OCR
  scan: ['scanner', 'camera', 'photo to pdf', 'camscanner', 'photocopy', 'xerox', 'scanning'],
  scanner: ['scan', 'camera', 'photo to pdf', 'camscanner', 'photocopy', 'xerox'],
  ocr: ['text recognition', 'scanned', 'read text', 'searchable', 'extract text', 'tesseract', 'transcribe', 'scan to text'],
  transcribe: ['ocr', 'text recognition', 'scanned', 'read text', 'searchable', 'extract text', 'scan to text'],

  // Watermark
  watermark: ['stamp', 'logo', 'confidential', 'draft', 'brand', 'overlay'],

  // Compare
  compare: ['diff', 'difference', 'revisions', 'changes', 'side by side', 'comparison'],
  comparison: ['compare', 'diff', 'difference', 'side by side'],
  diff: ['compare', 'difference', 'changes'],

  // Forms
  forms: ['form', 'fill', 'acroforms', 'checkbox', 'fields', 'interactive', 'form builder'],
  form: ['forms', 'fill', 'acroforms', 'interactive'],

  // AI & Smart Tools
  ai: ['summarize', 'summary', 'chat', 'ask', 'translate', 'extract', 'invoice', 'smart', 'copilot'],
  summary: ['summarize', 'ai', 'tldr', 'executive summary', 'brief'],
  summarize: ['summary', 'ai', 'tldr', 'brief', 'summarizer'],
  summarizer: ['summarize', 'summary', 'ai'],
  translate: ['multilingual', 'languages', 'spanish', 'french', 'german', 'hindi', 'translator'],
  translator: ['translate', 'multilingual', 'languages'],
  invoice: ['bills', 'receipts', 'accounting', 'tables', 'extract bills'],
  bills: ['invoice', 'receipts', 'financial', 'extract bills'],
  receipt: ['invoice', 'bills', 'expense'],

  // Special intents & portals
  privacy: ['redact', 'pii', 'blackout', 'security', 'sanitize', 'dpdp', 'private'],
  photocopy: ['scan', 'scanner', 'camera', 'photo'],
  xerox: ['scan', 'scanner', 'camera', 'photo'],
  portal: ['compress', 'sign', 'forms', 'scan', 'resize', '100kb', '200kb'],
  upsc: ['compress', 'scan', 'photo', 'sign', 'resize', '100kb', '200kb'],
};

/**
 * Normalizes and stems simple and complex English query words (e.g., "compression" -> "compress", "splitting" -> "split")
 */
export function stemWord(rawWord: string): string {
  let word = rawWord.toLowerCase().replace(/['".,\/#!$%\^&\*;:{}=\-_`~()]/g, '');
  if (word.length <= 3) return word;

  // 1. Common verb & noun suffixes
  if (word.endsWith('ization') && word.length > 7) {
    word = word.slice(0, -7) + 'ize';
  } else if (word.endsWith('action') && word.length > 6) {
    word = word.slice(0, -6) + 'act'; // redaction -> redact, extraction -> extract
  } else if (word.endsWith('ection') && word.length > 6) {
    word = word.slice(0, -6) + 'ect'; // protection -> protect
  } else if (word.endsWith('ption') && word.length > 5) {
    word = word.slice(0, -5) + 'pt'; // encryption -> encrypt, decryption -> decrypt
  } else if (word.endsWith('ession') && word.length > 6) {
    word = word.slice(0, -6) + 'ess'; // compression -> compress
  } else if (word.endsWith('ersion') && word.length > 6) {
    word = word.slice(0, -6) + 'ert'; // conversion -> convert
  } else if (word.endsWith('uction') && word.length > 6) {
    word = word.slice(0, -6) + 'uce'; // reduction -> reduce
  } else if (word.endsWith('ison') && word.length > 6) {
    word = word.slice(0, -4); // comparison -> compar
  } else if (word.endsWith('tion') && word.length > 6) {
    word = word.slice(0, -4); // rotation -> rotat, combination -> combin
  } else if (word.endsWith('ision') && word.length > 5) {
    word = word.slice(0, -5) + 'ide'; // division -> divide
  } else if (word.endsWith('sion') && word.length > 6) {
    word = word.slice(0, -4); // explosion -> explos
  } else if (word.endsWith('ing') && word.length > 5) {
    word = word.slice(0, -3); // splitting -> splitt, signing -> sign
  } else if (word.endsWith('ed') && word.length > 4) {
    word = word.slice(0, -2);
  } else if (word.endsWith('es') && word.length > 4) {
    word = word.slice(0, -2);
  } else if (word.endsWith('er') && word.length > 4) {
    word = word.slice(0, -2); // splitter -> splitt, converter -> convert, merger -> merg
  } else if (word.endsWith('or') && word.length > 4) {
    word = word.slice(0, -2); // compressor -> compress, rotator -> rotat, extractor -> extract
  } else if (word.endsWith('s') && word.length > 3 && !word.endsWith('ss')) {
    word = word.slice(0, -1);
  }

  // 2. Reduce doubled consonants (splitting -> splitt -> split, cropping -> cropp -> crop, cutting -> cutt -> cut)
  if (/(.)\1$/.test(word) && !word.endsWith('ss') && !word.endsWith('ll') && !word.endsWith('ee')) {
    word = word.slice(0, -1);
  }

  // 3. Silent 'e' restoration for common verbs
  if (['combin', 'rotat', 'organiz', 'compar', 'resiz', 'eras', 'merg', 'reduc', 'delet', 'divid'].includes(word)) {
    word += 'e';
  }

  return word;
}

const STOP_WORDS = new Set([
  'how',
  'to',
  'for',
  'a',
  'an',
  'the',
  'in',
  'of',
  'with',
  'i',
  'want',
  'can',
  'you',
  'me',
  'my',
  'we',
  'us',
  'your',
  'do',
  'make',
  'tool',
  'tools',
  'best',
  'please',
]);

/**
 * Filter & search tools matching a query string across titles, descriptions, categories, and tags.
 * Includes stem-matching, synonym expansion, multi-word tokenization, stopword filtering, and high-accuracy relevance scoring.
 */
export function searchTools(
  query: string,
  category: ToolCategory = 'all'
): ToolDefinition[] {
  // Replace punctuation/delimiters with whitespace so hyphenated ("metadata-pdf") or ampersand ("split & merge") split into tokens
  const normalizedQuery = query.toLowerCase().replace(/['".,\/#!$%\^&\*;:{}=\-_`~()?]/g, ' ').trim();
  const cleanQuery = normalizedQuery.replace(/\s+/g, ' ');

  const rawWords = cleanQuery.split(/\s+/).filter(Boolean);
  const nonStopWords = rawWords.filter((w) => !STOP_WORDS.has(w));
  const searchWords = nonStopWords.length > 0 ? nonStopWords : rawWords;

  const categoryPool = category === 'all'
    ? TOOL_REGISTRY
    : TOOL_REGISTRY.filter((tool) => tool.category === category);

  if (!cleanQuery || searchWords.length === 0) return categoryPool;

  const matchesTool = (tool: ToolDefinition, word: string) => {
    const stem = stemWord(word);
    const synonyms = SEARCH_SYNONYMS[word] || SEARCH_SYNONYMS[stem] || [];
    const matchCandidates = [word, stem, ...synonyms];

    const toolName = tool.name.toLowerCase();
    const shortName = tool.shortName.toLowerCase();
    const desc = tool.description.toLowerCase();
    const catName = tool.categoryName.toLowerCase();
    const tags = tool.tags.map((t) => t.toLowerCase());

    return matchCandidates.some(
      (term) =>
        tool.id === term ||
        toolName.includes(term) ||
        shortName.includes(term) ||
        desc.includes(term) ||
        catName.includes(term) ||
        tags.some((t) => t.includes(term))
    );
  };

  // First try AND matching (every word matches)
  let matched = categoryPool.filter((tool) => searchWords.every((w) => matchesTool(tool, w)));

  // If no tools match ALL words (e.g. "split & merge"), fall back to OR matching (some words match)
  if (matched.length === 0) {
    matched = categoryPool.filter((tool) => searchWords.some((w) => matchesTool(tool, w)));
  }

  const hyphenQuery = cleanQuery.replace(/\s+/g, '-');
  const compactQuery = cleanQuery.replace(/\s+/g, '');

  const scored = matched.map((tool) => {
    let score = 0;
    const toolName = tool.name.toLowerCase();
    const shortName = tool.shortName.toLowerCase();
    const desc = tool.description.toLowerCase();
    const catName = tool.categoryName.toLowerCase();
    const tags = tool.tags.map((t) => t.toLowerCase());

    // 1. Direct Tool ID match with query, hyphenated query, or compact query
    if (tool.id === cleanQuery || tool.id === hyphenQuery || tool.id === compactQuery) score += 800;
    else if (tool.id === stemWord(cleanQuery)) score += 750;

    // 2. Exact full query matches
    if (toolName === cleanQuery || shortName === cleanQuery) score += 600;
    else if (toolName.startsWith(cleanQuery) || shortName.startsWith(cleanQuery)) score += 300;
    else if (toolName.includes(cleanQuery)) score += 200;
    else if (shortName.includes(cleanQuery)) score += 180;

    // 3. Tokenized word matches
    for (const word of searchWords) {
      const stem = stemWord(word);
      const synonyms = SEARCH_SYNONYMS[word] || SEARCH_SYNONYMS[stem] || [];

      // Direct ID match with token word or stem
      if (tool.id === word) score += 220;
      else if (tool.id === stem) score += 200;

      // Name matches
      if (toolName === word || toolName.split(/\s+/).includes(word)) score += 100;
      else if (toolName === stem || toolName.split(/\s+/).includes(stem)) score += 95;
      else if (toolName.includes(word) || toolName.includes(stem)) score += 60;

      // Short name matches
      if (shortName === word || shortName.split(/\s+/).includes(word)) score += 80;
      else if (shortName === stem || shortName.split(/\s+/).includes(stem)) score += 75;
      else if (shortName.includes(word) || shortName.includes(stem)) score += 40;

      // Tag exact matches
      if (tags.includes(word)) score += 60;
      else if (tags.includes(stem)) score += 55;
      else if (tags.some((t) => t.includes(word) || t.includes(stem))) score += 30;

      // Synonym matches
      for (const syn of synonyms) {
        if (tool.id === syn) score += 140;
        if (toolName.includes(syn) || shortName.includes(syn)) score += 50;
        if (tags.some((t) => t.includes(syn))) score += 40;
      }

      // Description matches
      if (desc.includes(word) || desc.includes(stem)) score += 25;

      // Category matches
      if (catName.includes(word) || catName.includes(stem)) score += 15;
    }

    // 4. Prefer tools whose title starts with the primary query word
    if (searchWords[0] && toolName.startsWith(searchWords[0])) {
      score += 40;
    }

    // 5. Tie breaker: prefer shorter tool names
    score -= tool.name.length * 0.05;

    return { tool, score };
  });

  const sorted = scored.sort((a, b) => b.score - a.score).map((s) => s.tool);
  return sorted;
}

/**
 * Returns the count of matching tools for every category given a search query.
 */
export function getCategoryMatchCounts(query: string): Record<ToolCategory, number> {
  const counts: Record<ToolCategory, number> = {
    all: 0,
    core: 0,
    organize: 0,
    convert: 0,
    sign_forms: 0,
    security: 0,
    extract_ocr: 0,
    ai_smart: 0,
  };

  const allMatches = searchTools(query, 'all');
  counts.all = allMatches.length;

  for (const tool of allMatches) {
    if (counts[tool.category] !== undefined) {
      counts[tool.category]++;
    }
  }

  return counts;
}

export function getToolById(toolId: AppTool): ToolDefinition | undefined {
  return TOOL_REGISTRY.find((t) => t.id === toolId);
}
