export type AppTool =
  | 'home'
  | 'split'
  | 'sign'
  | 'sign-fill'
  | 'scanner'
  | 'webpage-pdf'
  | 'compress-jpg'
  | 'merge'
  | 'organize'
  | 'compress'
  | 'convert'
  | 'edit'
  | 'ocr'
  | 'security'
  | 'watermark'
  | 'crop'
  | 'compare'
  | 'forms'
  | 'redact'
  | 'metadata'
  | 'extract'
  | 'ai-summarize'
  | 'ai-chat'
  | 'ai-translate'
  | 'ai-redact'
  | 'ai-extract';

export type PageSizePreset = 'original' | 'a4' | 'a3' | 'a5' | 'letter' | 'legal' | 'custom';
export type SizeUnit = 'pt' | 'mm' | 'cm' | 'inch';
export type PageOrientation = 'portrait' | 'landscape';
export type ResizeBehavior = 'fit' | 'keep' | 'center';

export interface CropBoxRelative {
  x: number; // 0 to 1
  y: number; // 0 to 1
  width: number; // 0 to 1
  height: number; // 0 to 1
}

export interface CropMargins {
  top: number;
  bottom: number;
  left: number;
  right: number;
  unit: 'percent' | 'pt';
}

export interface CropResizeOptions {
  enableCrop: boolean;
  cropBox: CropBoxRelative;
  cropMargins?: CropMargins;

  enableResize: boolean;
  pageSize: PageSizePreset;
  customWidth?: number;
  customHeight?: number;
  customUnit?: SizeUnit;
  orientation: PageOrientation;
  resizeBehavior: ResizeBehavior;

  applyToAllPages: boolean;
  selectedPages?: number[];
}

export interface CropResizeResult {
  fileName: string;
  fileBytes: Uint8Array;
  blobUrl: string;
  fileSize: number;
  totalPages: number;
  pagesModified: number;
  wasCropped: boolean;
  wasResized: boolean;
}

export type WatermarkMode = 'add' | 'remove';
export type WatermarkType = 'text' | 'image';
export type WatermarkPosition =
  | 'center'
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'middle-left'
  | 'middle-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right';

export interface WatermarkOptions {
  type: WatermarkType;
  // Text Options
  text: string;
  fontSize: number;
  color: string; // hex color code
  opacity: number; // 0.05 - 1.0
  rotation: number; // degrees e.g. -45, 0, 45
  position: WatermarkPosition;
  // Image Options
  imageBytes?: Uint8Array;
  imageFormat?: 'png' | 'jpg' | 'webp';
  imageScale?: number; // 0.1 - 1.0 (relative to page width)
  // Target pages
  applyToAllPages: boolean;
  selectedPages?: number[]; // 1-based page numbers
}

export interface WatermarkResult {
  mode: WatermarkMode;
  fileName: string;
  fileBytes: Uint8Array;
  blobUrl: string;
  fileSize: number;
  totalPages: number;
  pagesModified: number;
  removableFound?: boolean;
  message?: string;
}

export type SecurityMode = 'protect' | 'unlock';

export interface SecurityProtectOptions {
  password: string;
  confirmPassword: string;
  algorithm?: 'AES-256' | 'RC4';
  allowPrinting?: boolean;
  allowCopying?: boolean;
  allowModifying?: boolean;
  allowAnnotating?: boolean;
  allowFillingForms?: boolean;
}

export interface SecurityUnlockOptions {
  password: string;
}

export interface SecurityResult {
  mode: SecurityMode;
  fileName: string;
  fileBytes: Uint8Array;
  blobUrl: string;
  fileSize: number;
  totalPages?: number;
  algorithm?: string;
}

export interface OcrOptions {
  language: string; // Primary language or 'auto'
  languages?: string[]; // Multilingual support e.g. ['eng', 'hin']
  autoLanguage?: boolean;
  pageRange: 'all' | 'scanned_only' | 'custom';
  customPages?: string;
  improveContrast?: boolean;
  removeNoise?: boolean;
  sharpen?: boolean;
  deskew?: boolean;
  autoRotate?: boolean;
  adaptiveThreshold?: boolean;
  dpiScale?: number; // 1.5 | 2.0 | 3.0
  detectTables?: boolean;
  detectLayout?: boolean;
  engine?: 'tesseract' | 'unlimited-ocr';
  unlimitedOcrEndpoint?: string;
}

export interface OcrProgressUpdate {
  currentPage: number;
  totalPages: number;
  percent: number;
  status: string;
  wordsDetected?: number;
  currentStep?: string;
}

export interface OcrLayoutBlock {
  id: string;
  type: 'paragraph' | 'heading' | 'column' | 'table' | 'list' | 'header' | 'footer';
  text: string;
  confidence: number;
  bbox: { x0: number; y0: number; x1: number; y1: number };
}

export interface OcrDetectedTable {
  id: string;
  pageNumber: number;
  headers: string[];
  rows: string[][];
  csvContent: string;
}

export interface OcrPageTextResult {
  pageNumber: number;
  text: string;
  wordCount: number;
  confidenceAverage: number;
  detectedOrientation: number; // 0, 90, 180, 270
  detectedSkewAngle: number;
  pageType: 'TEXT_PAGE' | 'IMAGE_PAGE' | 'MIXED_PAGE';
  hasExistingText: boolean;
  skippedDueToExistingText?: boolean;
  blocks?: OcrLayoutBlock[];
  tables?: OcrDetectedTable[];
}

export interface OcrResult {
  fileName: string;
  fileBytes: Uint8Array;
  blobUrl: string;
  fileSize: number;
  pagesProcessed: number;
  totalPages: number;
  totalWordsDetected: number;
  averageConfidence: number;
  durationMs: number;
  verificationPassed: boolean;
  verificationDetails: string[];
  detectedLanguages: string[];
  layoutSummary: {
    textPages: number;
    imagePages: number;
    mixedPages: number;
    tablesCount: number;
  };
  extractedPages: OcrPageTextResult[];
  engineUsed?: 'tesseract' | 'unlimited-ocr';
  markdownContent?: string;
}

export type EditorToolType =
  | 'select'
  | 'text'
  | 'image'
  | 'draw'
  | 'highlight'
  | 'underline'
  | 'strikeout'
  | 'rectangle'
  | 'circle'
  | 'line'
  | 'arrow'
  | 'eraser';

export interface EditorObject {
  id: string;
  type: 'text' | 'image' | 'draw' | 'highlight' | 'underline' | 'strikeout' | 'shape';
  pageIndex: number; // 0-indexed page
  x: number; // in percentage of page width (0..100) or pt
  y: number; // in percentage of page height (0..100) or pt
  width: number; // in percentage of page width or pt
  height: number; // in percentage of page height or pt
  rotation?: number; // degrees
  opacity?: number; // 0..1
  textData?: {
    text: string;
    fontSize: number; // pt (e.g. 14, 18, 24)
    fontFamily: 'Helvetica' | 'TimesRoman' | 'Courier';
    bold: boolean;
    italic: boolean;
    color: string; // hex #rrggbb
    align: 'left' | 'center' | 'right';
  };
  imageData?: {
    dataUrl: string;
    naturalWidth: number;
    naturalHeight: number;
  };
  drawData?: {
    points: Array<{ x: number; y: number }>; // in percentage relative to page (0..100)
    strokeColor: string;
    strokeWidth: number;
  };
  shapeData?: {
    shapeType: 'rectangle' | 'circle' | 'line' | 'arrow';
    strokeColor: string;
    fillColor?: string; // empty or 'transparent' for none
    strokeWidth: number;
  };
  annotationData?: {
    type: 'highlight' | 'underline' | 'strikeout';
    color: string;
    opacity: number;
    strokeWidth?: number;
    startX: number;
    startY: number;
    endX: number;
    endY: number;
  };
}

export interface PageEditState {
  pageIndex: number;
  rotation: number; // 0, 90, 180, 270
  isDeleted?: boolean;
}

export type ConvertFromFormat = 'pdf' | 'word' | 'excel' | 'powerpoint' | 'image' | 'html';

export type ConvertToFormat =
  | 'word'
  | 'excel'
  | 'powerpoint'
  | 'txt'
  | 'csv'
  | 'html'
  | 'markdown'
  | 'rtf'
  | 'odt'
  | 'jpg'
  | 'jpeg'
  | 'png'
  | 'webp'
  | 'tiff'
  | 'bmp'
  | 'json'
  | 'xml'
  | 'pdfa'
  | 'pdf'
  | 'zip';

export type PdfTypeCategory = 'text-based' | 'scanned' | 'image-heavy' | 'table-heavy' | 'mixed';

export interface PdfClassification {
  category: PdfTypeCategory;
  label: string;
  description: string;
  hasText: boolean;
  isScanned: boolean;
  imageDensity: number;
  tableDensity: number;
  totalPages: number;
  recommendedPipeline: string;
}

export interface ConverterOptions {
  // Image options (PDF -> Images)
  imageQuality?: number; // 0.6 - 1.0
  imageDpi?: number; // 72, 150, 300
  pageRange?: string; // 'all' | 'first' | custom
  selectedPages?: number[];
  // Word options (PDF -> Word)
  preserveLayout?: boolean;
  // Excel options (PDF -> Excel)
  excelTableMode?: 'auto' | 'strict';
  // PowerPoint options (PDF -> PPT)
  pptBackground?: boolean;
  // Image -> PDF options
  pageSize?: 'a4' | 'letter' | 'fit';
  orientation?: 'auto' | 'portrait' | 'landscape';
  margin?: 'none' | 'small' | 'normal';
}

export interface ConverterResult {
  fileName: string;
  fileBytes: Uint8Array;
  blobUrl: string;
  fileSize: number;
  mimeType: string;
  isZip?: boolean;
  fileCount?: number;
  durationMs: number;
}

export type CompressionLevel = 'low' | 'recommended' | 'high' | 'lossless' | 'target_size' | 'custom';

export interface CompressionOptions {
  level?: CompressionLevel;
  targetSizeKb?: number;
  customQuality?: number; // 10 to 100
  customDpi?: number; // 72, 96, 150, 200, 300
  password?: string;
  stripMetadata?: boolean;
  grayscale?: boolean;
}

export interface CompressionSettings {
  level: CompressionLevel;
  renderScale: number;
  jpegQuality: number;
  useObjectStreams: boolean;
  targetSizeKb?: number;
  grayscale?: boolean;
}

export interface PageSizeBreakdown {
  pageNumber: number;
  estimatedBytes: number;
  thumbnailUrl?: string;
  hasImages: boolean;
}

export interface CompressionProgressUpdate {
  phase: 'init' | 'analyzing' | 'compressing' | 'optimizing' | 'saving' | 'complete';
  currentPage: number;
  totalPages: number;
  percent: number;
  message: string;
}

export interface CompressionResult {
  originalBytes: Uint8Array;
  compressedBytes: Uint8Array;
  originalSize: number;
  compressedSize: number;
  savedBytes: number;
  reductionPercentage: number;
  blobUrl: string;
  totalPages: number;
  level: CompressionLevel;
  durationMs: number;
  targetSizeKb?: number;
  isAlreadyOptimized?: boolean;
  methodUsed?: 'hybrid_raster' | 'lossless_stream' | 'adaptive_target';
  pageBreakdown?: PageSizeBreakdown[];
  originalPagePreviews?: string[];
  compressedPagePreviews?: string[];
}

export interface DocumentPage {
  id: string;
  pageNumber: number;
  originalWidth: number;
  originalHeight: number;
  imageUri: string;
  isStamped: boolean;
  rotationAngle?: number; // 0, 90, 180, 270
}

export type SignatureSource = 'upload' | 'draw' | 'type' | 'preset';

export interface SignatureData {
  source: SignatureSource;
  dataUrl: string;
  width: number;
  height: number;
  penColor?: string;
  cleanBackground?: boolean;
  threshold?: number;
}

export type PresetPosition = 'bottom-right' | 'bottom-left' | 'bottom-center' | 'top-right' | 'top-left' | 'custom';

export type TargetPagesOption = 'all' | 'all-except-first' | 'last-only' | 'custom-range';

export interface SignaturePlacement {
  presetPosition: PresetPosition;
  xPercent: number; // 0-100% (horizontal center or left anchor)
  yPercent: number; // 0-100% (vertical center or top anchor)
  scalePercent: number; // 10% to 50% of page width
  marginPercent: number; // 1% to 20%
  rotation: number; // -45 to 45 deg
  opacity: number; // 0.1 to 1.0
  targetPages: TargetPagesOption;
  includeDate: boolean;
  dateText: string;
  exactSyncAllPages: boolean; // replicate exact spot from first page to all pages
}

export interface DocumentInfo {
  name: string;
  type: 'pdf' | 'images';
  pdfBytes?: Uint8Array;
  totalPages: number;
  fileSize?: number;
  isDigitallySigned?: boolean;
  loadedAt?: number;
  expiresAt?: number;
}

export type SplitMode = 'parts' | 'ranges' | 'every-n' | 'extract';

export interface SplitPartPlan {
  partIndex: number;
  name: string;
  startPage: number;
  endPage: number;
  pageNumbers: number[]; // 1-indexed
  pageCount: number;
  thumbnailUris?: string[];
}

export interface SplitValidationResult {
  isValid: boolean;
  errorMessage: string | null;
  warningMessage: string | null;
  canFix: boolean;
  suggestedFix?: () => void;
  suggestedFixLabel?: string;
}

export interface MergeFileItem {
  id: string;
  name: string;
  fileSize: number;
  totalPages: number;
  pdfBytes: Uint8Array;
  previewUris: string[];
  isDigitallySigned?: boolean;
}

export type CompareMode = 'both' | 'visual' | 'text';

export type PageDifferenceStatus = 'unchanged' | 'modified' | 'added' | 'removed';

export interface TextDifferenceChunk {
  type: 'unchanged' | 'added' | 'removed';
  value: string;
}

export interface PageCompareResult {
  pageIndex: number; // 0-indexed in master page sequence
  pageNumberA?: number; // 1-indexed in Doc A (if present)
  pageNumberB?: number; // 1-indexed in Doc B (if present)
  status: PageDifferenceStatus;
  hasVisualDifference: boolean;
  hasTextDifference: boolean;
  visualDiffScore: number; // 0 to 100% difference
  textDiffScore: number; // 0 to 100% difference
  textA?: string;
  textB?: string;
  textDiffChunks?: TextDifferenceChunk[];
  previewUrlA?: string;
  previewUrlB?: string;
  visualDiffDataUrl?: string;
  diffCount: number;
}

export interface PdfCompareSummary {
  totalPagesCompared: number;
  changedCount: number;
  unchangedCount: number;
  addedCount: number;
  removedCount: number;
  docAName: string;
  docBName: string;
  docASize: number;
  docBSize: number;
  docAPages: number;
  docBPages: number;
  comparedAt: Date;
  mode: CompareMode;
  pageResults: PageCompareResult[];
}

export type FormFieldType = 'text' | 'checkbox' | 'radio' | 'dropdown' | 'date';

export type FormToolMode = 'fill' | 'create';

export interface FormFieldItem {
  id: string;
  name: string; // Unique AcroForm field name
  type: FormFieldType;
  pageIndex: number; // 0-indexed page
  xPct: number; // 0 to 1 relative to page width
  yPct: number; // 0 to 1 relative to page height (top-down in UI)
  wPct: number; // 0 to 1
  hPct: number; // 0 to 1
  value: string; // Current string value or selected option
  checked?: boolean; // For checkbox / radio
  required?: boolean;
  fontSize?: number; // Default 11
  alignment?: 'left' | 'center' | 'right';
  options?: string[]; // For dropdown
  radioGroup?: string; // Group name for radio buttons
  radioValue?: string; // Value of this option in the group
  placeholder?: string;
  isExistingAcroField?: boolean; // Detected from existing AcroForm
  readOnly?: boolean;
}

export interface FormExportOptions {
  flatten: boolean;
}

export type RedactMode = 'text' | 'area' | 'search';

export type RedactLabel = 'None' | 'REDACTED' | 'CONFIDENTIAL' | 'CUSTOM';

export interface RedactionItem {
  id: string;
  pageIndex: number; // 0-indexed page
  xPct: number; // 0 to 1 relative to page width
  yPct: number; // 0 to 1 relative to page height (top-down in UI)
  wPct: number; // 0 to 1
  hPct: number; // 0 to 1
  color: string; // e.g. '#000000', '#ffffff', '#1e293b'
  label: RedactLabel;
  customLabelText?: string;
  associatedText?: string; // Original text marked if from text selection/search
  source: 'selection' | 'area' | 'search';
}

export interface RedactExportResult {
  redactedPdfBytes: Uint8Array;
  fileName: string;
  redactionsCount: number;
  pagesCount: number;
  verificationPassed: boolean;
  sanitizedMetadata: boolean;
  extractedSearchCheckPassed: boolean;
  log?: string[];
}

export interface PdfMetadataInfo {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
  creationDate: string; // ISO or formatted date string
  modificationDate: string; // ISO or formatted date string
  pdfVersion?: string;
  pageCount: number;
  fileSizeBytes: number;
}

export interface EditableMetadataFields {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
}

export interface MetadataExportResult {
  pdfBytes: Uint8Array;
  fileName: string;
  pageCount: number;
  fileSizeBytes: number;
  appliedMetadata: PdfMetadataInfo;
  verificationPassed: boolean;
  verificationDetails: {
    titleVerified: boolean;
    authorVerified: boolean;
    subjectVerified: boolean;
    keywordsVerified: boolean;
    creatorVerified: boolean;
    producerVerified: boolean;
    pageCountIntact: boolean;
    integrityValid: boolean;
  };
}

export type ExtractMode = 'text' | 'images' | 'tables';
export type TextExportFormat = 'txt' | 'md';

export interface ExtractedImageItem {
  id: string;
  name: string;
  pageNumber: number;
  width: number;
  height: number;
  mimeType: string;
  format: 'png' | 'jpeg' | 'webp';
  dataUrl: string;
  bytes: Uint8Array;
  sizeBytes: number;
}

export interface ExtractedTableItem {
  id: string;
  pageNumber: number;
  headers: string[];
  rows: string[][];
  csvContent: string;
  confidence: 'high' | 'medium' | 'low';
  rowCount: number;
  colCount: number;
}

export interface ExtractSummaryResult {
  mode: ExtractMode;
  totalPages: number;
  scannedPagesCount: number;
  hasSelectableText: boolean;
  text?: {
    rawText: string;
    markdown: string;
    charCount: number;
    wordCount: number;
  };
  images?: ExtractedImageItem[];
  tables?: ExtractedTableItem[];
}

/* =========================================================================
   PDF SIGN & FILL TYPES
   ========================================================================= */

export type SignFillToolMode = 'select' | 'text' | 'check' | 'date' | 'initials' | 'signature';

export type SignFillFontFamily = 'Helvetica' | 'Times' | 'Courier' | 'Signature';

export interface SignFillElement {
  id: string;
  type: 'text' | 'check' | 'date' | 'initials' | 'signature';
  pageNumber: number; // 1-indexed
  x: number; // in PDF points from left
  y: number; // in PDF points from top (normalized down)
  width: number;
  height: number;
  rotation: number; // degrees
  
  // Text / Date / Initials properties
  text?: string;
  fontSize?: number;
  fontFamily?: SignFillFontFamily;
  fontWeight?: 'normal' | 'bold';
  fontStyle?: 'normal' | 'italic';
  textAlign?: 'left' | 'center' | 'right';
  color?: string; // hex
  
  // Signature / Stamp image properties
  imageDataUrl?: string;
  signatureType?: 'draw' | 'type' | 'upload';
  opacity?: number;
}

export interface InteractiveFormFieldValue {
  id: string;
  name: string;
  type: 'text' | 'checkbox' | 'radio' | 'dropdown' | 'option';
  value: string | boolean;
  pageNumber: number;
  rect?: { x: number; y: number; width: number; height: number };
  options?: string[];
}

export interface SignFillExportOptions {
  flatten: boolean;
  downloadFileName: string;
}

/* =========================================================================
   PDF SCANNER TYPES
   ========================================================================= */

export type ScanFilterType = 'original' | 'auto' | 'grayscale' | 'black_white' | 'document' | 'photo';

export type ScanPageSizePreset = 'auto' | 'a4' | 'letter' | 'original';

export type ScanQualityLevel = 'smaller' | 'balanced' | 'higher';

export interface Point2D {
  x: number; // 0..1 relative to image width
  y: number; // 0..1 relative to image height
}

export interface QuadCorners {
  tl: Point2D;
  tr: Point2D;
  br: Point2D;
  bl: Point2D;
}

export interface ScanPageItem {
  id: string;
  sourceDataUrl: string;
  processedDataUrl: string;
  thumbnailUrl: string;
  width: number;
  height: number;
  rotation: number; // 0, 90, 180, 270
  corners: QuadCorners;
  hasAppliedCrop: boolean;
  filter: ScanFilterType;
  fileName: string;
  fileSizeBytes: number;
}

export interface ScanPdfExportOptions {
  pageSize: ScanPageSizePreset;
  quality: ScanQualityLevel;
  enableOcr: boolean;
  downloadFileName: string;
}

/* =========================================================================
   WEBPAGE TO PDF & FULL-PAGE SCREENSHOT TYPES
   ========================================================================= */

export type WebpageConversionMode = 'webpage_pdf' | 'full_page_screenshot';

export type WebpagePdfPageSize = 'a4' | 'a3' | 'letter' | 'legal' | 'custom';

export type WebpagePdfOrientation = 'auto' | 'portrait' | 'landscape';

export type WebpagePdfMargin = 'none' | 'small' | 'default' | 'large';

export type WebpageFitMode = 'fit_to_page' | 'preserve_width' | 'original_scale';

export type ScreenshotQualityLevel = 'smaller' | 'balanced' | 'high_quality';

export interface WebpagePdfHeaderFooter {
  enable: boolean;
  headerTitle: boolean;
  headerUrl: boolean;
  headerCustom: string;
  footerPageNumber: boolean;
  footerDate: boolean;
  footerCustom: string;
}

export interface WebpagePdfOptions {
  mode?: WebpageConversionMode;
  pageSize: WebpagePdfPageSize;
  orientation: WebpagePdfOrientation;
  margin: WebpagePdfMargin;
  printBackground: boolean;
  loadImages: boolean;
  delaySeconds: number;
  scale: number;
  headerFooter: WebpagePdfHeaderFooter;
  customWidth?: number; // pt
  customHeight?: number; // pt
  // Screenshot-specific settings
  screenshotQuality?: ScreenshotQualityLevel;
  fitMode?: WebpageFitMode;
  splitMultiPage?: boolean;
}

export interface WebpageRenderLink {
  text: string;
  href: string;
  x: number;
  y: number;
  width: number;
  height: number;
  pageNumber: number;
}

export interface ScreenshotMetadata {
  originalWidth: number;
  originalHeight: number;
  renderedWidth: number;
  renderedHeight: number;
  estimatedPages: number;
  quality: ScreenshotQualityLevel;
  captureTimeMs: number;
  isFullHeightCaptured: boolean;
}

export interface WebpageRenderResult {
  title: string;
  url: string;
  htmlContent: string;
  textContent: string;
  favicon?: string;
  imagesCount: number;
  linksCount: number;
  previewDataUrl?: string;
  renderedPagesImages?: string[];
  links?: WebpageRenderLink[];
  mode?: WebpageConversionMode;
  screenshotDataUrl?: string;
  screenshotMetadata?: ScreenshotMetadata;
}







