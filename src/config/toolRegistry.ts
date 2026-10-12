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
    tags: ['merge', 'combine', 'join', 'append', 'stitch', 'concatenate', 'group files', 'bundle', 'multiple pdf'],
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
    tags: ['compress', 'reduce size', 'shrink', 'optimize', 'file size', 'small pdf', 'compressor', 'downscale', '100kb', '200kb', '500kb', 'upsc', 'portal', 'government', 'flate'],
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
    tags: ['split', 'cut', 'divide', 'separate', 'pages', 'parts', 'ranges', 'break', 'extract pages', 'n parts'],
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
    tags: ['convert', 'pdf to word', 'pdf to docx', 'pdf to excel', 'pdf to image', 'jpg to pdf', 'png to pdf', 'export'],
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
    tags: ['edit', 'editor', 'annotate', 'markup', 'draw', 'pencil', 'highlighter', 'shapes', 'add text', 'notes'],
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
    tags: ['sign and fill', 'fill and sign', 'draw signature', 'type text', 'checkbox', 'date stamp', 'fill out', 'freeform'],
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
    tags: ['organize', 'reorder', 'rotate', 'delete page', 'rearrange', 'duplicate page', 'sort pages', 'orient'],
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
    tags: ['scan', 'scanner', 'camera', 'photo to pdf', 'camscanner', 'perspective', 'auto crop', 'document scan', 'receipt scan', 'photocopy', 'xerox', 'upsc'],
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
    tags: ['compress jpg', 'compress jpeg', 'image compressor', 'reduce jpg size', 'shrink jpeg', 'optimize jpg', 'image size reducer', 'jpg quality', 'photo compressor', 'jpeg optimizer'],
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
    tags: ['security', 'password', 'encrypt', 'protect', 'lock', 'unlock', 'decrypt', 'permissions', 'aes'],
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
    tags: ['ocr', 'optical character recognition', 'text recognition', 'scanned pdf', 'searchable pdf', 'extract text from image', 'tesseract'],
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
    tags: ['forms', 'form builder', 'fill form', 'interactive form', 'acroforms', 'input fields', 'checkboxes', 'dropdown'],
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
    tags: ['sign', 'signature', 'batch sign', 'stamp', 'sign all pages', 'e-sign', 'contract', 'agreement', 'initials'],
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
    tags: ['crop', 'resize', 'page size', 'trim margins', 'a4', 'letter', 'bounding box', 'aspect ratio', 'dimensions'],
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
    tags: ['watermark', 'stamp', 'logo overlay', 'confidential', 'draft', 'remove watermark', 'branding', 'transparency'],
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
    tags: ['redact', 'redaction', 'blackout', 'hide text', 'privacy', 'pii', 'sensitive data', 'sanitize', 'erase text'],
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
    tags: ['extract', 'extract images', 'extract text', 'extract tables', 'rip images', 'export assets', 'export images'],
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
    tags: ['webpage to pdf', 'url to pdf', 'html to pdf', 'website to pdf', 'convert url', 'save page as pdf', 'article to pdf', 'full-page screenshot', 'webpage screenshot', 'browser screenshot', 'screen capture'],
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
    tags: ['compare', 'diff', 'compare versions', 'side by side', 'changes', 'revisions', 'document diff', 'text changes'],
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
    tags: ['metadata', 'author', 'title', 'properties', 'info', 'clean metadata', 'exif', 'producer', 'creation date'],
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
    tags: ['ai', 'summarize', 'summary', 'tldr', 'executive summary', 'brief', 'key points', 'contract review', 'trident ai', 'tridentpdf'],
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
    tags: ['ai', 'chat', 'ask pdf', 'q&a', 'questions', 'citations', 'search pdf', 'explain', 'copilot'],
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
    tags: ['ai', 'translate', 'translator', 'multilingual', 'spanish', 'french', 'german', 'hindi', 'languages'],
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
    tags: ['ai', 'invoice', 'receipt', 'financial data', 'table to csv', 'line items', 'expense', 'accounting'],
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
    tags: ['ai', 'pii', 'smart redact', 'auto redact', 'privacy', 'ssn detector', 'anonymize', 'gdpr', 'compliance'],
    isAvailable: true,
    isAiTool: true,
  },
];

const SEARCH_SYNONYMS: Record<string, string[]> = {
  compress: ['shrink', 'reduce', 'small', 'downsize', 'optimize', 'size', 'kb', 'mb', 'compres', 'downscale', 'compact', '100kb', '200kb', '500kb', 'upsc', 'portal'],
  shrink: ['compress', 'reduce', 'small', 'optimize', 'downsize', '100kb', '200kb'],
  reduce: ['compress', 'shrink', 'optimize', 'downsize', '100kb', '200kb'],
  jpg: ['jpeg', 'image', 'photo', 'picture', 'pic'],
  jpeg: ['jpg', 'image', 'photo', 'picture'],
  merge: ['combine', 'join', 'append', 'stitch', 'concatenate', 'group', 'bundle', 'unite'],
  combine: ['merge', 'join', 'append', 'stitch'],
  split: ['cut', 'separate', 'divide', 'break', 'slice', 'extract pages', 'parts', 'ranges'],
  cut: ['split', 'separate', 'divide'],
  sign: ['signature', 'stamp', 'e-sign', 'contract', 'agreement', 'initials', 'autograph'],
  edit: ['annotate', 'markup', 'draw', 'pencil', 'highlighter', 'notes', 'text', 'comment'],
  scan: ['scanner', 'camera', 'photo to pdf', 'camscanner', 'photocopy', 'xerox'],
  scanner: ['scan', 'camera', 'photo to pdf', 'camscanner', 'photocopy', 'xerox'],
  ocr: ['text recognition', 'scanned', 'read text', 'searchable', 'extract text', 'tesseract'],
  password: ['protect', 'lock', 'encrypt', 'decrypt', 'security', 'unlock', 'aes'],
  protect: ['password', 'lock', 'encrypt', 'decrypt', 'security'],
  lock: ['password', 'protect', 'encrypt', 'security'],
  unlock: ['decrypt', 'remove password', 'security', 'unprotect', 'decryption'],
  redact: ['blackout', 'privacy', 'pii', 'hide', 'sanitize', 'erase', 'censor'],
  privacy: ['redact', 'pii', 'blackout', 'security', 'sanitize', 'dpdp', 'private'],
  convert: ['word', 'docx', 'excel', 'xlsx', 'powerpoint', 'pptx', 'image', 'pdf to', 'export'],
  watermark: ['stamp', 'logo', 'confidential', 'draft', 'brand'],
  organize: ['reorder', 'rotate', 'delete page', 'rearrange', 'sort'],
  rotate: ['turn', 'flip', 'orient', 'organize', 'degree'],
  crop: ['resize', 'dimensions', 'trim', 'margins', 'a4', 'letter', 'bounding box'],
  resize: ['crop', 'dimensions', 'page size', 'a4', 'letter'],
  compare: ['diff', 'difference', 'revisions', 'changes', 'side by side'],
  forms: ['form', 'fill', 'acroforms', 'checkbox', 'fields', 'interactive'],
  ai: ['summarize', 'summary', 'chat', 'ask', 'translate', 'extract', 'invoice', 'smart', 'copilot'],
  summary: ['summarize', 'ai', 'tldr', 'executive summary', 'brief'],
  translate: ['multilingual', 'languages', 'spanish', 'french', 'german', 'hindi'],
  blackout: ['redact', 'censor', 'privacy', 'erase', 'hide'],
  downsize: ['compress', 'shrink', 'reduce', 'small'],
  photocopy: ['scan', 'scanner', 'camera', 'photo'],
  xerox: ['scan', 'scanner', 'camera', 'photo'],
  portal: ['compress', 'sign', 'forms', 'scan', 'resize', '100kb', '200kb'],
  upsc: ['compress', 'scan', 'photo', 'sign', 'resize', '100kb', '200kb'],
};

/**
 * Normalizes and stems simple English query words (e.g., "compressing" -> "compress")
 */
function stemWord(word: string): string {
  if (word.endsWith('ing') && word.length > 5) return word.slice(0, -3);
  if (word.endsWith('ed') && word.length > 4) return word.slice(0, -2);
  if (word.endsWith('es') && word.length > 4) return word.slice(0, -2);
  if (word.endsWith('s') && word.length > 3 && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

/**
 * Filter & search tools matching a query string across titles, descriptions, categories, and tags.
 * Includes stem-matching, synonym expansion, multi-word tokenization, and high-accuracy relevance scoring.
 */
export function searchTools(
  query: string,
  category: ToolCategory = 'all'
): ToolDefinition[] {
  const cleanQuery = query.trim().toLowerCase().replace(/['".,]/g, '');

  const filtered = TOOL_REGISTRY.filter((tool) => {
    // Category filter
    if (category !== 'all' && tool.category !== category) {
      return false;
    }

    if (!cleanQuery) return true;

    const rawWords = cleanQuery.split(/\s+/).filter(Boolean);
    const toolName = tool.name.toLowerCase();
    const shortName = tool.shortName.toLowerCase();
    const desc = tool.description.toLowerCase();
    const catName = tool.categoryName.toLowerCase();
    const tags = tool.tags.map((t) => t.toLowerCase());

    // Check if every word or its stem/synonyms match the tool
    const allWordsMatch = rawWords.every((word) => {
      const stem = stemWord(word);
      const synonyms = SEARCH_SYNONYMS[word] || SEARCH_SYNONYMS[stem] || [];
      const matchCandidates = [word, stem, ...synonyms];

      return matchCandidates.some(
        (term) =>
          toolName.includes(term) ||
          shortName.includes(term) ||
          desc.includes(term) ||
          catName.includes(term) ||
          tags.some((t) => t.includes(term))
      );
    });

    return allWordsMatch;
  });

  if (!cleanQuery) return filtered;

  // Compute relevance scores
  const rawWords = cleanQuery.split(/\s+/).filter(Boolean);

  const scored = filtered.map((tool) => {
    let score = 0;
    const toolName = tool.name.toLowerCase();
    const shortName = tool.shortName.toLowerCase();
    const desc = tool.description.toLowerCase();
    const catName = tool.categoryName.toLowerCase();
    const tags = tool.tags.map((t) => t.toLowerCase());

    // 1. Exact full query matches
    if (toolName === cleanQuery || shortName === cleanQuery) score += 500;
    else if (toolName.startsWith(cleanQuery) || shortName.startsWith(cleanQuery)) score += 250;
    else if (toolName.includes(cleanQuery)) score += 180;
    else if (shortName.includes(cleanQuery)) score += 150;

    // 2. Tokenized word matches
    for (const word of rawWords) {
      const stem = stemWord(word);
      const synonyms = SEARCH_SYNONYMS[word] || SEARCH_SYNONYMS[stem] || [];

      // Name matches
      if (toolName === word || toolName.split(/\s+/).includes(word)) score += 90;
      else if (toolName.includes(word) || toolName.includes(stem)) score += 50;

      // Short name matches
      if (shortName === word || shortName.split(/\s+/).includes(word)) score += 70;
      else if (shortName.includes(word) || shortName.includes(stem)) score += 35;

      // Tag exact matches
      if (tags.includes(word) || tags.includes(stem)) score += 60;
      else if (tags.some((t) => t.includes(word) || t.includes(stem))) score += 40;

      // Synonym matches
      for (const syn of synonyms) {
        if (toolName.includes(syn) || shortName.includes(syn)) score += 45;
        else if (tags.some((t) => t.includes(syn))) score += 35;
      }

      // Category and description matches
      if (catName.includes(word)) score += 20;
      if (desc.includes(word) || desc.includes(stem)) score += 15;
    }

    // Boost featured and popular items slightly as tie-breaker
    if (tool.badge === 'Popular') score += 5;
    if (tool.isNew) score += 4;
    if (tool.isAiTool) score += 2;

    return { tool, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.map((s) => s.tool);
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
