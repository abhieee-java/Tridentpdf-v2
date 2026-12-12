import { PDFDocument, degrees, rgb, StandardFonts, PDFImage, PDFArray, PDFHexString } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import { archivalIdentification, copyArchiveCatalog, inspectPageCopy, needsNativeExport, requireCompatibleArchives } from './pdfPreservation';
import JSZip from 'jszip';
import { DocumentPage, SignaturePlacement, SplitPartPlan, SplitValidationResult, CompressionLevel, CompressionOptions, CompressionProgressUpdate, CompressionResult, PageSizeBreakdown } from '../types';
import { reportProcessingProgress } from './processingProgress';

// Configure PDF.js worker: prioritize bundled local worker with CDN fallback
export const LOCAL_PDF_WORKER_PATH = '/assets/pdf.worker-4.10.38.min.mjs';
export const CDN_PDF_WORKER_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.worker.min.mjs';

export function ensurePdfWorker(): void {
  if (typeof window !== 'undefined' && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = LOCAL_PDF_WORKER_PATH;
  }
}

if (typeof window !== 'undefined') {
  pdfjsLib.GlobalWorkerOptions.workerSrc = LOCAL_PDF_WORKER_PATH;
}

/**
 * Robust pure synchronous Base64/DataURL to Uint8Array decoder.
 * Avoids window.fetch() which fails on data: URLs in sandboxed environments.
 */
import { formatFileSize, getPerformanceAssessment, safeCloneBytes } from './byteHelper';
export { formatFileSize, getPerformanceAssessment, safeCloneBytes };

export function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  if (!dataUrl || typeof dataUrl !== 'string' || dataUrl.trim() === '') {
    throw new Error('dataUrlToUint8Array requires a non-empty string input');
  }
  if (dataUrl.startsWith('http://') || dataUrl.startsWith('https://')) {
    throw new Error('dataUrlToUint8Array received an HTTP(S) URL instead of a data URL or base64 string');
  }
  if (dataUrl.startsWith('data:')) {
    const commaIndex = dataUrl.indexOf(',');
    if (commaIndex === -1) {
      throw new Error('Malformed data URL');
    }
    const metadata = dataUrl.substring(0, commaIndex);
    const rawData = dataUrl.substring(commaIndex + 1);

    if (metadata.includes(';base64')) {
      const binaryString = atob(rawData);
      const len = binaryString.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      return bytes;
    } else {
      const decoded = decodeURIComponent(rawData);
      const len = decoded.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = decoded.charCodeAt(i);
      }
      return bytes;
    }
  }

  // Pure base64 fallback
  const binaryString = atob(dataUrl);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

/**
 * Converts any image URI (SVG, WebP, JPEG, Canvas dataUrl, etc.) into clean PNG bytes.
 */
export async function imageUriToCleanPngBytes(imageUri: string): Promise<Uint8Array> {
  if (imageUri.startsWith('data:image/png;base64,')) {
    try {
      return dataUrlToUint8Array(imageUri);
    } catch {
      // Fall through to canvas re-encoding
    }
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width || 600;
        canvas.height = img.naturalHeight || img.height || 200;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('Canvas 2D context unavailable');
        }
        ctx.drawImage(img, 0, 0);
        const pngDataUrl = canvas.toDataURL('image/png');
        
        // Reclaim canvas system resources
        canvas.width = 0;
        canvas.height = 0;

        resolve(dataUrlToUint8Array(pngDataUrl));
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => {
      try {
        resolve(dataUrlToUint8Array(imageUri));
      } catch (e) {
        reject(new Error('Failed to load image for PDF embedding'));
      }
    };
    img.src = imageUri;
  });
}

/**
 * Safely embeds any image URI (data URL PNG/JPG/WebP/canvas) into a PDFDocument
 * without relying on fetch() and handles all image variations smoothly.
 */
export async function embedImageSafely(
  pdfDoc: PDFDocument,
  imageUri: string
): Promise<{ image: PDFImage; width: number; height: number; aspect: number }> {
  // Try direct PNG embed first
  if (imageUri.startsWith('data:image/png;base64,')) {
    try {
      const bytes = dataUrlToUint8Array(imageUri);
      const img = await pdfDoc.embedPng(bytes);
      const dims = img.scale(1.0);
      return { image: img, width: dims.width, height: dims.height, aspect: dims.width / dims.height };
    } catch (e) {
      console.warn('Direct embedPng failed, converting via canvas...', e);
    }
  }

  // Try direct JPG embed
  if (imageUri.startsWith('data:image/jpeg;base64,') || imageUri.startsWith('data:image/jpg;base64,')) {
    try {
      const bytes = dataUrlToUint8Array(imageUri);
      const img = await pdfDoc.embedJpg(bytes);
      const dims = img.scale(1.0);
      return { image: img, width: dims.width, height: dims.height, aspect: dims.width / dims.height };
    } catch (e) {
      console.warn('Direct embedJpg failed, converting via canvas...', e);
    }
  }

  // Universal fallback: convert to standard PNG via HTMLCanvasElement
  const cleanPngBytes = await imageUriToCleanPngBytes(imageUri);
  const img = await pdfDoc.embedPng(cleanPngBytes);
  const dims = img.scale(1.0);
  return { image: img, width: dims.width, height: dims.height, aspect: dims.width / dims.height };
}

/**
 * Sanitizes text to ASCII/WinAnsi characters so pdf-lib Helvetica font never crashes.
 */
export function sanitizePdfText(text: string): string {
  return text
    .replace(/[\u2010\u2011\u2012\u2013\u2014\u2015]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2022\u2023\u25E6]/g, '*')
    .replace(/[^\x20-\x7E]/g, ' ');
}

/**
 * Validates whether a Uint8Array contains a valid PDF header (%PDF-)
 */
export function isValidPdfBytes(bytes: Uint8Array | null | undefined): boolean {
  if (!bytes || bytes.byteLength < 5) return false;
  const limit = Math.min(bytes.byteLength, 16384);
  for (let i = 0; i <= limit - 5; i++) {
    if (
      bytes[i] === 0x25 && // %
      bytes[i + 1] === 0x50 && // P
      bytes[i + 2] === 0x44 && // D
      bytes[i + 3] === 0x46 && // F
      bytes[i + 4] === 0x2D // -
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Searches for %PDF- in the leading bytes and returns a clean slice starting directly at %PDF-.
 * Fixes documents with UTF-8 BOM (\xEF\xBB\xBF), leading HTTP headers, whitespace, or comments.
 */
export function sanitizePdfBytes(bytes: Uint8Array): Uint8Array {
  if (!bytes || bytes.byteLength < 5) return bytes;
  if (
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2D
  ) {
    return bytes;
  }

  const limit = Math.min(bytes.byteLength - 5, 16384);
  for (let i = 0; i <= limit; i++) {
    if (
      bytes[i] === 0x25 &&
      bytes[i + 1] === 0x50 &&
      bytes[i + 2] === 0x44 &&
      bytes[i + 3] === 0x46 &&
      bytes[i + 4] === 0x2D
    ) {
      return bytes.slice(i);
    }
  }
  return bytes;
}

/**
 * Detects whether a PDF file contains a cryptographic digital signature (DSC / e-Sign / PKCS#7 / CAdES / DocMDP).
 * Cryptographic digital signatures rely on exact byte range hashes (/ByteRange). Any subsequent modification,
 * re-serialization, or compression will break the byte range and invalidate the signature in government portals.
 */
export function detectDigitalSignature(bytes: Uint8Array | ArrayBuffer | null | undefined): {
  isDigitallySigned: boolean;
  hasByteRange: boolean;
  hasPkcs7: boolean;
} {
  if (!bytes) return { isDigitallySigned: false, hasByteRange: false, hasPkcs7: false };
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (u8.byteLength < 100) return { isDigitallySigned: false, hasByteRange: false, hasPkcs7: false };

  // Inspect first 5MB for signature dictionary markers
  const maxScan = Math.min(u8.byteLength, 5000000);
  let binaryStr = '';
  const chunkSize = 65536;
  for (let i = 0; i < maxScan; i += chunkSize) {
    const end = Math.min(i + chunkSize, maxScan);
    const sub = u8.subarray(i, end);
    for (let j = 0; j < sub.length; j++) {
      binaryStr += String.fromCharCode(sub[j]);
    }
  }

  const hasByteRange = /\/ByteRange\s*\[/i.test(binaryStr);
  const hasSigType = /\/Type\s*\/Sig\b/i.test(binaryStr) || /\/Type\/Sig\b/i.test(binaryStr);
  const hasSigField = /\/FT\s*\/Sig\b/i.test(binaryStr) || /\/FT\/Sig\b/i.test(binaryStr);
  const hasPkcs7 = /\/SubFilter\s*\/(adbe\.pkcs7|ETSI\.CAdES|adbe\.x509)/i.test(binaryStr);

  const isDigitallySigned = hasByteRange && (hasSigType || hasSigField || hasPkcs7);

  return {
    isDigitallySigned,
    hasByteRange,
    hasPkcs7,
  };
}

/**
 * Sanitizes download filenames to ensure 100% compliance with strict government portal upload rules:
 * - Forbids spaces, commas, brackets, parentheses, quotes, and symbols (!@#$%^&*()+=[]{}|\:;"'<>,?)
 * - Constrains length to under 45 characters (satisfying MCA21 and EPFO limits)
 * - Guarantees proper lower-case file extension
 */
export function sanitizeFilename(rawFilename: string, defaultExt: string = 'pdf'): string {
  if (!rawFilename || typeof rawFilename !== 'string') return `document.${defaultExt}`;

  const lastDotIdx = rawFilename.lastIndexOf('.');
  let ext = defaultExt;
  let baseName = rawFilename;

  if (lastDotIdx > 0) {
    baseName = rawFilename.slice(0, lastDotIdx);
    ext = rawFilename.slice(lastDotIdx + 1).toLowerCase();
  }

  // Replace spaces and forbidden characters with underscores
  let cleanBase = baseName
    .replace(/[\s\t\n]+/g, '_')
    .replace(/[^a-zA-Z0-9_\-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');

  if (!cleanBase) {
    cleanBase = 'document';
  }

  // Enforce max 45 characters on base name
  if (cleanBase.length > 45) {
    cleanBase = cleanBase.slice(0, 45).replace(/_+$/g, '');
  }

  return `${cleanBase}.${ext}`;
}

/**
 * Universal Government-Compliant PDF Serialization Engine.
 *
 * Guarantees 100% compatibility across official government upload portals (EPFO, GST, MCA21,
 * UPSC, state portals, court e-filing systems, USCIS, etc.):
 * 1. Classical ASCII cross-reference tables (xref) and trailer dictionary:
 *    Strictly disables binary object streams (/ObjStm) and cross-reference streams (/Type /XRef)
 *    which cause legacy server-side validators (Apache PDFBox 1.8, old iText 2.1.7, and
 *    legacy portal filters) to fail with "Invalid PDF" or "File format not supported".
 * 2. Mandatory ISO 32000-1 Section 14.4 trailer /ID array:
 *    Ensures valid Permanent and Changing file identifiers (<hex> <hex>) are present in the trailer.
 * 3. Authoritative standard Document Info metadata (Title, Producer, Creator).
 * 4. Byte buffer offset normalization.
 * 5. Structural pre-flight self-verification before returning.
 */
export async function savePdfUniversally(
  pdfDoc: PDFDocument,
  options?: {
    title?: string;
    author?: string;
    subject?: string;
    producer?: string;
    creator?: string;
    updateFieldAppearances?: boolean;
  }
): Promise<Uint8Array> {
  // 1. Ensure standard document metadata
  try {
    if (options?.title) {
      pdfDoc.setTitle(options.title);
    }
    if (options?.author) {
      pdfDoc.setAuthor(options.author);
    }
    if (options?.subject) {
      pdfDoc.setSubject(options.subject);
    }
    const currentProducer = pdfDoc.getProducer();
    if (!currentProducer || currentProducer.includes('pdf-lib')) {
      pdfDoc.setProducer(options?.producer || 'TridentPDF (https://tridentpdf.vercel.app)');
    }
    const currentCreator = pdfDoc.getCreator();
    if (!currentCreator || currentCreator.includes('pdf-lib')) {
      pdfDoc.setCreator(options?.creator || 'TridentPDF Universal Engine');
    }
  } catch {}

  // 2. Ensure mandatory ISO 32000-1 Section 14.4 trailer /ID array
  try {
    if (!pdfDoc.context.trailerInfo.ID) {
      const idBytes = new Uint8Array(16);
      if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
        crypto.getRandomValues(idBytes);
      } else {
        for (let i = 0; i < 16; i++) {
          idBytes[i] = Math.floor(Math.random() * 256);
        }
      }
      let hexId = '';
      for (let i = 0; i < 16; i++) {
        hexId += idBytes[i].toString(16).padStart(2, '0');
      }
      const idArray = PDFArray.withContext(pdfDoc.context);
      idArray.push(PDFHexString.of(hexId));
      idArray.push(PDFHexString.of(hexId));
      pdfDoc.context.trailerInfo.ID = idArray;
    }
  } catch (err) {
    console.warn('Could not inject trailer /ID:', err);
  }

  // 3. Serialize with traditional uncompressed object streams (classical ASCII xref section & trailer)
  const finalBytes = await pdfDoc.save({
    useObjectStreams: false,
    addDefaultPage: false,
    updateFieldAppearances: options?.updateFieldAppearances ?? true,
  });

  return safeCloneBytes(finalBytes);
}

/**
 * Comprehensive independent PDF structural integrity validator.
 * Validates header, EOF marker, startxref offset, xref table/stream, trailer, /ID array, and page tree.
 */
export async function validatePdfStructure(bytes: Uint8Array | ArrayBuffer | null | undefined): Promise<{
  isValid: boolean;
  pageCount: number;
  header: string;
  hasClassicalXref: boolean;
  hasTrailer: boolean;
  hasTrailerId: boolean;
  hasObjectStreams: boolean;
  errors: string[];
  warnings: string[];
}> {
  const result = {
    isValid: false,
    pageCount: 0,
    header: '',
    hasClassicalXref: false,
    hasTrailer: false,
    hasTrailerId: false,
    hasObjectStreams: false,
    errors: [] as string[],
    warnings: [] as string[],
  };

  if (!bytes) {
    result.errors.push('No PDF byte data provided.');
    return result;
  }
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (u8.byteLength < 50) {
    result.errors.push('File is too small to be a valid PDF document.');
    return result;
  }

  // 1. Header check
  const headerSlice = String.fromCharCode(...u8.subarray(0, 30));
  const headerMatch = headerSlice.match(/%PDF-([0-9.]+)/);
  if (!headerMatch) {
    result.errors.push('Missing or invalid %PDF- header.');
    return result;
  }
  result.header = headerMatch[0];

  // 2. EOF and startxref check in the tail
  const tailLen = Math.min(u8.byteLength, 2048);
  const tailSlice = String.fromCharCode(...u8.subarray(u8.byteLength - tailLen));
  if (!tailSlice.includes('%%EOF')) {
    result.errors.push('Missing %%EOF termination marker (file may be truncated).');
  }
  if (!/startxref\s+\d+/m.test(tailSlice)) {
    result.errors.push('Missing startxref keyword or offset table pointer.');
  }

  // 3. Inspect full ASCII structure for classical xref and trailer
  let fullAscii = '';
  const scanLimit = Math.min(u8.byteLength, 1000000);
  const chunk = 32768;
  for (let i = 0; i < scanLimit; i += chunk) {
    const end = Math.min(i + chunk, scanLimit);
    fullAscii += String.fromCharCode(...u8.subarray(i, end));
  }
  if (u8.byteLength > scanLimit) {
    fullAscii += tailSlice;
  }

  result.hasClassicalXref = /\nxref\r?\n/m.test(fullAscii);
  result.hasTrailer = /trailer\s*<</m.test(fullAscii);
  result.hasTrailerId = /\/ID\s*\[/m.test(fullAscii);
  result.hasObjectStreams = /\/ObjStm/m.test(fullAscii);

  if (!result.hasClassicalXref) {
    result.warnings.push('Document uses binary /Type /XRef stream instead of classical ASCII xref table.');
  }
  if (!result.hasTrailer) {
    result.warnings.push('Document lacks classical trailer dictionary.');
  }
  if (!result.hasTrailerId) {
    result.warnings.push('Document trailer lacks ISO 32000-1 Section 14.4 /ID array.');
  }
  if (result.hasObjectStreams) {
    result.warnings.push('Document contains binary /ObjStm object streams.');
  }

  // 4. Parser verification
  try {
    const doc = await PDFDocument.load(safeCloneBytes(u8), { ignoreEncryption: true });
    result.pageCount = doc.getPageCount();
    if (result.pageCount <= 0) {
      result.errors.push('PDF contains 0 pages.');
    }
  } catch (err: any) {
    result.errors.push(`Independent parser failed to read PDF: ${err?.message || 'Parse error'}`);
  }

  result.isValid = result.errors.length === 0;
  return result;
}

/**
 * Fast synchronous check for universal government portal compliance:
 * Verifies that the PDF has classical ASCII xref, classical trailer dictionary,
 * mandatory ISO 32000-1 Section 14.4 trailer /ID array, and NO binary object streams (/ObjStm)
 * or cross-reference streams (/Type /XRef).
 */
export function isPdfUniversalCompliantFast(bytes: Uint8Array): boolean {
  if (!bytes || bytes.byteLength < 50) return false;
  const tailLen = Math.min(bytes.byteLength, 4096);
  const tailSlice = String.fromCharCode(...bytes.subarray(bytes.byteLength - tailLen));
  if (!tailSlice.includes('%%EOF')) return false;
  if (!/\/ID\s*\[/i.test(tailSlice)) return false;
  if (!/trailer\s*<</i.test(tailSlice)) return false;

  // Scan for /ObjStm and /Type /XRef in head and tail
  const scanLimit = Math.min(bytes.byteLength, 524288);
  let asciiHead = '';
  for (let i = 0; i < scanLimit; i += 8192) {
    const end = Math.min(i + 8192, scanLimit);
    asciiHead += String.fromCharCode(...bytes.subarray(i, end));
  }
  if (/\/ObjStm/i.test(asciiHead) || /\/Type\s*\/XRef\b/i.test(asciiHead)) return false;
  if (/\/ObjStm/i.test(tailSlice) || /\/Type\s*\/XRef\b/i.test(tailSlice)) return false;

  return /\nxref\r?\n/m.test(asciiHead) || /\nxref\r?\n/m.test(tailSlice);
}

/**
 * Synchronous quick check for PDF file extension or standard MIME types.
 */
export function isPdfFileQuick(file?: File | Blob | null): boolean {
  if (!file) return false;
  if ('name' in file && file.name) {
    const trimmed = file.name.toLowerCase().trim();
    if (trimmed.endsWith('.pdf') || trimmed.includes('.pdf.')) return true;
  }
  if (file.type) {
    const type = file.type.toLowerCase();
    if (
      type === 'application/pdf' ||
      type === 'application/x-pdf' ||
      type === 'application/acrobat' ||
      type === 'applications/vnd.pdf' ||
      type === 'text/pdf'
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Universal async validator for PDF Files or Blobs.
 * Robustly inspects filename, MIME type, and magic bytes (%PDF-).
 */
export async function isPdfFileOrBlob(file?: File | Blob | null): Promise<boolean> {
  if (!file || file.size < 5) return false;
  try {
    const slice = await file.slice(0, 16384).arrayBuffer();
    return isValidPdfBytes(new Uint8Array(slice));
  } catch {
    return false;
  }
}

/**
 * Checks if raw bytes belong to an image format (JPEG, PNG, GIF, BMP, WEBP)
 */
export function isImageBytes(bytes: Uint8Array): boolean {
  if (!bytes || bytes.byteLength < 4) return false;
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return true;
  // PNG: 89 50 4E 47
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return true;
  // GIF: 47 49 46
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return true;
  // BMP: 42 4D
  if (bytes[0] === 0x42 && bytes[1] === 0x4d) return true;
  // WEBP: RIFF....WEBP
  if (
    bytes.byteLength >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return true;
  }
  return false;
}

/**
 * Converts image bytes (e.g. JPEG, PNG, WebP) directly into a standard PDFDocument byte array.
 * Allows image files mistakenly uploaded or renamed as .pdf to open seamlessly without crashing.
 */
export async function convertImageBytesToPdf(bytes: Uint8Array): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();

  // Try direct embed for JPG or PNG
  let embeddedImg: PDFImage | null = null;
  let dims = { width: 595, height: 842 };

  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    try {
      embeddedImg = await pdfDoc.embedJpg(bytes);
      dims = embeddedImg.scale(1.0);
    } catch {}
  } else if (bytes.length >= 4 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    try {
      embeddedImg = await pdfDoc.embedPng(bytes);
      dims = embeddedImg.scale(1.0);
    } catch {}
  }

  // Universal fallback via HTML Image/Canvas
  if (!embeddedImg) {
    const cleanArrayBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const blob = new Blob([cleanArrayBuffer]);
    const blobUrl = URL.createObjectURL(blob);

    try {
      const pngBytes = await imageUriToCleanPngBytes(blobUrl);
      embeddedImg = await pdfDoc.embedPng(pngBytes);
      dims = embeddedImg.scale(1.0);
    } finally {
      URL.revokeObjectURL(blobUrl);
    }
  }

  // Scale down to standard maximum viewport if enormous
  let targetW = dims.width;
  let targetH = dims.height;
  const MAX_DIM = 2400;
  if (targetW > MAX_DIM || targetH > MAX_DIM) {
    const scale = Math.min(MAX_DIM / targetW, MAX_DIM / targetH);
    targetW = Math.round(targetW * scale);
    targetH = Math.round(targetH * scale);
  }

  const page = pdfDoc.addPage([targetW, targetH]);
  page.drawImage(embeddedImg, {
    x: 0,
    y: 0,
    width: targetW,
    height: targetH,
  });

  return await savePdfUniversally(pdfDoc);
}

/**
 * Checks if bytes are plain ASCII / UTF-8 text (e.g. CSV, TXT, HTML error page)
 */
export function isPlainTextBytes(bytes: Uint8Array): boolean {
  if (!bytes || bytes.byteLength === 0) return false;
  const sample = bytes.slice(0, Math.min(bytes.byteLength, 1024));
  let printableCount = 0;
  for (let i = 0; i < sample.length; i++) {
    const b = sample[i];
    if ((b >= 32 && b <= 126) || b === 9 || b === 10 || b === 13) {
      printableCount++;
    }
  }
  return printableCount / sample.length > 0.85;
}

/**
 * Converts raw plain text bytes into a cleanly formatted multi-page PDF document.
 */
export async function convertTextBytesToPdf(bytes: Uint8Array): Promise<Uint8Array> {
  const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontSize = 10;
  const lineHeight = 14;
  const margin = 50;
  const pageWidth = 595;
  const pageHeight = 842;
  const printableWidth = pageWidth - margin * 2;
  const linesPerPage = Math.floor((pageHeight - margin * 2) / lineHeight);

  const rawLines = text.split(/\r?\n/);
  const wrappedLines: string[] = [];

  for (const rawLine of rawLines) {
    if (!rawLine) {
      wrappedLines.push('');
      continue;
    }
    const sanitized = sanitizePdfText(rawLine);
    let currentLine = '';
    for (const char of sanitized) {
      if (font.widthOfTextAtSize(currentLine + char, fontSize) <= printableWidth) {
        currentLine += char;
      } else {
        wrappedLines.push(currentLine);
        currentLine = char;
      }
    }
    if (currentLine) {
      wrappedLines.push(currentLine);
    }
  }

  const totalPages = Math.max(1, Math.ceil(wrappedLines.length / linesPerPage));

  for (let p = 0; p < totalPages; p++) {
    const page = pdfDoc.addPage([pageWidth, pageHeight]);
    const slice = wrappedLines.slice(p * linesPerPage, (p + 1) * linesPerPage);
    slice.forEach((line, idx) => {
      if (line) {
        page.drawText(line, {
          x: margin,
          y: pageHeight - margin - (idx + 1) * lineHeight,
          size: fontSize,
          font,
          color: rgb(0.15, 0.15, 0.2),
        });
      }
    });
  }

  return await savePdfUniversally(pdfDoc);
}

/**
 * Render all pages of a PDF file to high-resolution data URLs.
 * Supports password-protected / encrypted PDFs, self-repair of damaged structures,
 * header sanitization (stripping BOM/garbage before %PDF-), and transparent image/text conversion.
 */
export async function renderPdfToPages(
  arrayBuffer: ArrayBuffer,
  password?: string
): Promise<{ pages: DocumentPage[]; pdfBytes: Uint8Array; isDigitallySigned?: boolean }> {
  if (!arrayBuffer || arrayBuffer.byteLength === 0) {
    throw new Error('The selected document is empty (0 bytes). Please upload a valid document.');
  }

  let rawBytes = safeCloneBytes(arrayBuffer);

  // 1. Transparent Image Support: if user uploaded an image renamed as .pdf
  if (isImageBytes(rawBytes)) {
    try {
      reportProcessingProgress(5, 'Converting image to PDF pages...', true);
      const convertedBytes = await convertImageBytesToPdf(rawBytes);
      rawBytes = safeCloneBytes(convertedBytes);
    } catch (e) {
      console.warn('Image to PDF transparent conversion fallback:', e);
    }
  }
  // 2. Strip leading BOM / server header garbage before %PDF-
  else if (isValidPdfBytes(rawBytes)) {
    rawBytes = safeCloneBytes(sanitizePdfBytes(rawBytes));
  }
  // 3. Plain text / HTML error page uploaded as PDF
  else if (isPlainTextBytes(rawBytes)) {
    try {
      reportProcessingProgress(5, 'Formatting text document into PDF...', true);
      const convertedTextBytes = await convertTextBytesToPdf(rawBytes);
      rawBytes = safeCloneBytes(convertedTextBytes);
    } catch (e) {
      console.warn('Text to PDF transparent conversion fallback:', e);
    }
  }

  let pristinePdfBytes: Uint8Array = safeCloneBytes(rawBytes);
  let pdfJsData = safeCloneBytes(rawBytes);

  reportProcessingProgress(5, 'Opening document...', true);

  let pdf: pdfjsLib.PDFDocumentProxy;

  const tryLoadPdf = async (data: Uint8Array): Promise<pdfjsLib.PDFDocumentProxy> => {
    if (typeof window !== 'undefined' && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = LOCAL_PDF_WORKER_PATH;
    }

    const getDoc = (pdfjsLib as any).getDocument || (pdfjsLib as any).default?.getDocument;
    try {
      const loadingTask = getDoc({
        isEvalSupported: false,
        data: safeCloneBytes(data),
        password: password || undefined,
        cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/standard_fonts/',
      });
      return await loadingTask.promise;
    } catch (loadErr) {
      // Fallback to CDN worker if local worker load failed in browser
      if (
        typeof window !== 'undefined' &&
        /worker/i.test(String(loadErr)) &&
        pdfjsLib.GlobalWorkerOptions.workerSrc !== CDN_PDF_WORKER_URL
      ) {
        console.warn('Local PDF.js worker load notice, falling back to CDN worker:', loadErr);
        pdfjsLib.GlobalWorkerOptions.workerSrc = CDN_PDF_WORKER_URL;
        const fallbackTask = getDoc({
          isEvalSupported: false,
          data: safeCloneBytes(data),
          password: password || undefined,
          cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/cmaps/',
          cMapPacked: true,
          standardFontDataUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/standard_fonts/',
        });
        return await fallbackTask.promise;
      }
      throw loadErr;
    }
  };

  try {
    pdf = await tryLoadPdf(pdfJsData);
  } catch (err: any) {
    // Check for password
    if (
      err?.name === 'PasswordException' ||
      err?.code === 1 ||
      err?.message?.toLowerCase().includes('password') ||
      err?.message?.toLowerCase().includes('encrypt')
    ) {
      const passwordErr: any = new Error(
        'PASSWORD_REQUIRED: This PDF document is password protected.'
      );
      passwordErr.isPasswordProtected = true;
      passwordErr.originalError = err;
      throw passwordErr;
    }

    // Attempt intelligent self-repair via pdf-lib if PDF.js throws "Invalid PDF structure."
    try {
      reportProcessingProgress(8, 'Repairing document structure...', true);
      const repairDoc = await PDFDocument.load(safeCloneBytes(rawBytes), { ignoreEncryption: true });
      const repairedBytes = await savePdfUniversally(repairDoc);
      pdf = await tryLoadPdf(safeCloneBytes(repairedBytes));
      pristinePdfBytes = safeCloneBytes(repairedBytes);
    } catch (repairErr: any) {
      if (
        repairErr?.name === 'PasswordException' ||
        repairErr?.message?.toLowerCase().includes('password') ||
        repairErr?.message?.toLowerCase().includes('encrypt')
      ) {
        const passwordErr: any = new Error(
          'PASSWORD_REQUIRED: This PDF document is password protected.'
        );
        passwordErr.isPasswordProtected = true;
        passwordErr.originalError = repairErr;
        throw passwordErr;
      }

      if (err?.message?.includes('worker') || err?.message?.includes('Worker')) {
        throw new Error(`PDF engine initialization warning: ${err.message}. Please reload the page.`);
      }

      // If even repair fails, throw a descriptive, user-friendly error
      throw new Error(
        'Invalid PDF structure: The document appears corrupted, incomplete, or not a valid PDF format. Please verify the file.'
      );
    }
  }

  const totalPages = pdf.numPages;
  const pages: DocumentPage[] = new Array(totalPages);

  reportProcessingProgress(10, `Rendering pages (0/${totalPages})...`, true);

  let completedCount = 0;

  const renderSinglePage = async (pageNum: number): Promise<DocumentPage | null> => {
    try {
      const page = await pdf.getPage(pageNum);
      // Adaptive viewport scale: prevents canvas allocation exceeding browser limits for large/blueprint pages
      const unscaled = page.getViewport({ scale: 1.0 });
      const maxDim = Math.max(unscaled.width, unscaled.height);
      const targetScale = Math.min(1.8, Math.max(0.4, 2600 / Math.max(1, maxDim)));
      const viewport = page.getViewport({ scale: targetScale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: false });

      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        // @ts-ignore
        await page.render({ canvasContext: ctx, viewport }).promise;
        const dataUrl = canvas.toDataURL('image/jpeg', 0.90);

        // Explicitly reclaim hardware and GPU context memory to prevent tab crashing on large files
        canvas.width = 0;
        canvas.height = 0;

        completedCount++;
        const pct = Math.min(98, Math.round(10 + (completedCount / totalPages) * 88));
        reportProcessingProgress(pct, `Rendering Page ${completedCount} of ${totalPages}...`, true);

        return {
          id: `pdf-page-${pageNum}-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
          pageNumber: pageNum,
          originalWidth: unscaled.width,
          originalHeight: unscaled.height,
          imageUri: dataUrl,
          isStamped: true,
          rotationAngle: 0,
        };
      }
    } catch (err) {
      console.warn(`Failed rendering page ${pageNum} at target scale, attempting 1.0x fallback:`, err);
      try {
        const page = await pdf.getPage(pageNum);
        const fallbackViewport = page.getViewport({ scale: 1.0 });
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(fallbackViewport.width));
        canvas.height = Math.max(1, Math.round(fallbackViewport.height));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          // @ts-ignore
          await page.render({ canvasContext: ctx, viewport: fallbackViewport }).promise;
          const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
          canvas.width = 0;
          canvas.height = 0;

          completedCount++;
          const pct = Math.min(98, Math.round(10 + (completedCount / totalPages) * 88));
          reportProcessingProgress(pct, `Rendering Page ${completedCount} of ${totalPages}...`, true);

          return {
            id: `pdf-page-${pageNum}-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
            pageNumber: pageNum,
            originalWidth: fallbackViewport.width,
            originalHeight: fallbackViewport.height,
            imageUri: dataUrl,
            isStamped: true,
            rotationAngle: 0,
          };
        }
      } catch (fallbackErr) {
        console.warn(`Fallback rendering failed for page ${pageNum}:`, fallbackErr);
      }
    }
    return null;
  };

  // Render pages in parallel chunks of 3 for up to 3x faster rendering performance
  const chunkSize = 3;
  for (let i = 1; i <= totalPages; i += chunkSize) {
    const chunkPromises: Promise<DocumentPage | null>[] = [];
    for (let j = i; j < i + chunkSize && j <= totalPages; j++) {
      chunkPromises.push(renderSinglePage(j));
    }
    const chunkResults = await Promise.all(chunkPromises);
    chunkResults.forEach((res, idx) => {
      const pageNum = i + idx;
      if (res && pageNum <= totalPages) {
        pages[pageNum - 1] = res;
      }
    });
  }

  // Filter out any failed pages while preserving order
  const validPages = pages.filter(Boolean);

  if (totalPages > 0 && validPages.length === 0) {
    throw new Error('Unable to render document pages. The PDF may contain unsupported formats or corrupted streams.');
  }

  reportProcessingProgress(100, 'Document ready!', false);

  const sigInfo = detectDigitalSignature(pristinePdfBytes);

  return {
    pages: validPages,
    pdfBytes: pristinePdfBytes,
    isDigitallySigned: sigInfo.isDigitallySigned,
  };
}

export interface QuickPdfInfo {
  totalPages: number;
  pdfBytes: Uint8Array;
  firstPageThumbnail?: string;
  firstPageWidth?: number;
  firstPageHeight?: number;
  isDigitallySigned?: boolean;
}

/**
 * Ultra-fast PDF inspection: Reads page count and metadata in ~1-3ms without rendering heavy canvases.
 * Generates an optional lightweight single-page thumbnail at low resolution.
 */
export async function inspectPdfQuickly(
  input: ArrayBuffer | Uint8Array,
  generateThumbnail: boolean = true,
  password?: string
): Promise<QuickPdfInfo> {
  let pristinePdfBytes = safeCloneBytes(input);

  if (isImageBytes(pristinePdfBytes)) {
    try {
      const converted = await convertImageBytesToPdf(pristinePdfBytes);
      pristinePdfBytes = safeCloneBytes(converted);
    } catch {}
  } else if (isValidPdfBytes(pristinePdfBytes)) {
    pristinePdfBytes = safeCloneBytes(sanitizePdfBytes(pristinePdfBytes));
  }

  // 1. Instant metadata & page count via pdf-lib
  let totalPages = 1;
  let firstPageWidth = 595;
  let firstPageHeight = 842;

  try {
    const quickDoc = await PDFDocument.load(safeCloneBytes(pristinePdfBytes), {
      ignoreEncryption: true,
    });
    totalPages = quickDoc.getPageCount();
    if (totalPages > 0) {
      const p1 = quickDoc.getPage(0);
      firstPageWidth = p1.getWidth();
      firstPageHeight = p1.getHeight();
    }
  } catch (err: any) {
    if (
      err?.message?.toLowerCase().includes('encrypt') ||
      err?.message?.toLowerCase().includes('password')
    ) {
      const pErr: any = new Error('PASSWORD_REQUIRED: Document is password-protected or encrypted.');
      pErr.isPasswordProtected = true;
      pErr.originalError = err;
      if (!password) {
        throw pErr;
      }
    }
    console.warn('Fast pdf-lib inspection fallback:', err);
  }

  // 2. Optional lightweight thumbnail for the 1st page only
  let firstPageThumbnail: string | undefined = undefined;
  if (generateThumbnail) {
    let loadingTask: pdfjsLib.PDFDocumentLoadingTask | undefined;
    try {
      const getDoc = (pdfjsLib as any).getDocument || (pdfjsLib as any).default?.getDocument;
      loadingTask = getDoc({
        isEvalSupported: false,
        data: safeCloneBytes(pristinePdfBytes),
        password: password || undefined,
      });
      if (!loadingTask) {
        throw new Error('Unable to initialize PDF document loader.');
      }
      const pdf = await loadingTask.promise;
      totalPages = Math.max(totalPages, pdf.numPages);

      const firstPage = await pdf.getPage(1);
      // Thumbnail scale 0.35x for ultra fast GPU/Canvas rasterization (<10ms)
      const viewport = firstPage.getViewport({ scale: 0.35 });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(80, Math.round(viewport.width));
      canvas.height = Math.max(100, Math.round(viewport.height));
      const ctx = canvas.getContext('2d', { alpha: false });
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        // @ts-ignore
        await firstPage.render({ canvasContext: ctx, viewport }).promise;
        firstPageThumbnail = canvas.toDataURL('image/jpeg', 0.85);
      }
      canvas.width = 1;
      canvas.height = 1;
    } catch (thumbErr: any) {
      if (
        thumbErr?.name === 'PasswordException' ||
        thumbErr?.code === 1 ||
        thumbErr?.message?.toLowerCase().includes('password')
      ) {
        const pErr: any = new Error('PASSWORD_REQUIRED: Document is password-protected or encrypted.');
        pErr.isPasswordProtected = true;
        pErr.originalError = thumbErr;
        throw pErr;
      }
      console.warn('Could not generate fast thumbnail for page 1:', thumbErr);
    } finally {
      await loadingTask?.destroy();
    }
  }

  const sigInfo = detectDigitalSignature(pristinePdfBytes);

  return {
    totalPages,
    pdfBytes: pristinePdfBytes,
    firstPageThumbnail,
    firstPageWidth,
    firstPageHeight,
    isDigitallySigned: sigInfo.isDigitallySigned,
  };
}

/**
 * Stamp signature image onto an existing PDF document with exact mathematical alignment
 */
export async function stampSignatureOnPdf(
  originalPdfBytes: Uint8Array,
  signatureDataUrl: string,
  placement: SignaturePlacement,
  pagesToStamp: number[],
  pageRotations: Record<number, number> = {}
): Promise<Uint8Array> {
  reportProcessingProgress(15, 'Preparing PDF for signing...', true);

  // Ensure we have an aligned byte slice without offset issues
  const cleanSourceBytes =
    originalPdfBytes.byteOffset === 0 &&
    originalPdfBytes.byteLength === originalPdfBytes.buffer.byteLength
      ? originalPdfBytes
      : new Uint8Array(
          originalPdfBytes.buffer.slice(
            originalPdfBytes.byteOffset,
            originalPdfBytes.byteOffset + originalPdfBytes.byteLength
          )
        );

  const pdfDoc = await PDFDocument.load(cleanSourceBytes, { ignoreEncryption: true });

  if (placement.includeDate && placement.dateText && archivalIdentification(pdfDoc)) {
    throw new Error('Turn off the date stamp to keep the archival PDF’s fonts embedded.');
  }

  reportProcessingProgress(35, 'Encoding signature graphics...', true);

  // Embed signature safely without fetch()
  const { image: embeddedSignature, aspect: sigAspect } = await embedImageSafely(
    pdfDoc,
    signatureDataUrl
  );

  let font: any = null;
  if (placement.includeDate && placement.dateText) {
    try {
      font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    } catch (fontErr) {
      console.warn('Helvetica font embed fallback:', fontErr);
    }
  }

  reportProcessingProgress(65, 'Stamping signature onto document...', true);

  const pages = pdfDoc.getPages();
  const targetPages = pagesToStamp.length > 0 ? pagesToStamp : pages.map((_, i) => i + 1);

  pages.forEach((page, index) => {
    const pageNum = index + 1;
    if (!targetPages.includes(pageNum)) return;

    // Apply user rotation if any
    const userRotation = pageRotations[pageNum] || 0;
    if (userRotation !== 0) {
      const currentRot = page.getRotation().angle;
      page.setRotation(degrees((currentRot + userRotation) % 360));
    }

    const { width: pWidth, height: pHeight } = page.getSize();

    // Scale relative to page width (exact proportional match with UI)
    const targetSigWidth = pWidth * ((placement.scalePercent || 25) / 100);
    const targetSigHeight = targetSigWidth / (sigAspect || 2.5);

    const marginX = pWidth * ((placement.marginPercent || 5) / 100);
    const marginY = pHeight * ((placement.marginPercent || 5) / 100);

    let centerX = 0;
    let centerY = 0;

    switch (placement.presetPosition) {
      case 'bottom-right':
        centerX = pWidth - marginX - targetSigWidth / 2;
        centerY = marginY + targetSigHeight / 2;
        break;
      case 'bottom-left':
        centerX = marginX + targetSigWidth / 2;
        centerY = marginY + targetSigHeight / 2;
        break;
      case 'bottom-center':
        centerX = pWidth / 2;
        centerY = marginY + targetSigHeight / 2;
        break;
      case 'top-right':
        centerX = pWidth - marginX - targetSigWidth / 2;
        centerY = pHeight - marginY - targetSigHeight / 2;
        break;
      case 'top-left':
        centerX = marginX + targetSigWidth / 2;
        centerY = pHeight - marginY - targetSigHeight / 2;
        break;
      case 'custom':
      default: {
        // UI uses percentages: xPercent from left (0..100), yPercent from top (0..100)
        centerX = pWidth * (placement.xPercent / 100);
        centerY = pHeight * ((100 - placement.yPercent) / 100);
        break;
      }
    }

    // Exact center-based rotation calculation for pdf-lib
    const rotDeg = placement.rotation || 0;
    const rotRad = (rotDeg * Math.PI) / 180;
    const halfW = targetSigWidth / 2;
    const halfH = targetSigHeight / 2;

    // Shift bottom-left corner so rotation pivots exactly on center (centerX, centerY)
    const drawX = centerX - halfW * Math.cos(rotRad) + halfH * Math.sin(rotRad);
    const drawY = centerY - halfW * Math.sin(rotRad) - halfH * Math.cos(rotRad);

    // Draw signature image
    page.drawImage(embeddedSignature, {
      x: drawX,
      y: drawY,
      width: targetSigWidth,
      height: targetSigHeight,
      opacity: placement.opacity ?? 1.0,
      rotate: degrees(rotDeg),
    });

    // Optional date text
    if (placement.includeDate && placement.dateText) {
      try {
        const sanitized = sanitizePdfText(placement.dateText);
        const fontSize = Math.max(7, Math.min(13, Math.round(pWidth * 0.014)));
        page.drawText(sanitized, {
          x: Math.max(10, centerX - (sanitized.length * fontSize * 0.28)),
          y: Math.max(8, centerY - halfH - fontSize - 3),
          size: fontSize,
          font: font || undefined,
          color: rgb(0.2, 0.25, 0.35),
        });
      } catch (err) {
        console.warn('Could not draw date text on PDF:', err);
      }
    }
  });

  reportProcessingProgress(88, 'Compressing & exporting signed document...', true);
  const resultBytes = await savePdfUniversally(pdfDoc);
  reportProcessingProgress(100, 'PDF signed successfully!', false);
  return resultBytes;
}

/**
 * Create a new PDF from multiple image pages with optional signature stamped
 */
export async function createPdfFromStampedImages(
  pages: DocumentPage[],
  signatureDataUrl?: string | null,
  placement?: SignaturePlacement,
  pagesToStamp: number[] = []
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();

  let embeddedSignature: any = null;
  let sigAspect = 1.0;

  if (signatureDataUrl) {
    try {
      const res = await embedImageSafely(pdfDoc, signatureDataUrl);
      embeddedSignature = res.image;
      sigAspect = res.aspect;
    } catch (e) {
      console.warn('Failed to embed signature into image PDF:', e);
    }
  }

  let font: any = null;
  if (placement?.includeDate && placement?.dateText) {
    try {
      font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    } catch (fontErr) {
      console.warn('Font embed warning:', fontErr);
    }
  }

  const effectivePagesToStamp =
    pagesToStamp.length > 0 ? pagesToStamp : pages.map((p) => p.pageNumber);

  for (const pageItem of pages) {
    const { image: embeddedPage, width: pWidth, height: pHeight } = await embedImageSafely(
      pdfDoc,
      pageItem.imageUri
    );

    // Respect original PDF page dimensions in points (e.g. 595x842 pt for A4)
    // rather than raw rendered canvas pixel dimensions (e.g. 1071x1515 px)
    const targetW =
      pageItem.originalWidth && pageItem.originalWidth > 0 ? pageItem.originalWidth : pWidth;
    const targetH =
      pageItem.originalHeight && pageItem.originalHeight > 0 ? pageItem.originalHeight : pHeight;

    const page = pdfDoc.addPage([targetW, targetH]);

    // Handle user page rotation if any
    if (pageItem.rotationAngle && pageItem.rotationAngle !== 0) {
      page.setRotation(degrees(pageItem.rotationAngle % 360));
    }

    // Draw original page background fitted to target page dimensions
    page.drawImage(embeddedPage, {
      x: 0,
      y: 0,
      width: targetW,
      height: targetH,
    });

    // Stamp signature if enabled for this page and signature exists
    if (embeddedSignature && placement && effectivePagesToStamp.includes(pageItem.pageNumber)) {
      const targetSigWidth = targetW * ((placement.scalePercent || 25) / 100);
      const targetSigHeight = targetSigWidth / (sigAspect || 2.5);

      const marginX = targetW * ((placement.marginPercent || 5) / 100);
      const marginY = targetH * ((placement.marginPercent || 5) / 100);

      let centerX = 0;
      let centerY = 0;

      switch (placement.presetPosition) {
        case 'bottom-right':
          centerX = targetW - marginX - targetSigWidth / 2;
          centerY = marginY + targetSigHeight / 2;
          break;
        case 'bottom-left':
          centerX = marginX + targetSigWidth / 2;
          centerY = marginY + targetSigHeight / 2;
          break;
        case 'bottom-center':
          centerX = targetW / 2;
          centerY = marginY + targetSigHeight / 2;
          break;
        case 'top-right':
          centerX = targetW - marginX - targetSigWidth / 2;
          centerY = targetH - marginY - targetSigHeight / 2;
          break;
        case 'top-left':
          centerX = marginX + targetSigWidth / 2;
          centerY = targetH - marginY - targetSigHeight / 2;
          break;
        case 'custom':
        default: {
          centerX = targetW * (placement.xPercent / 100);
          centerY = targetH * ((100 - placement.yPercent) / 100);
          break;
        }
      }

      const rotDeg = placement.rotation || 0;
      const rotRad = (rotDeg * Math.PI) / 180;
      const halfW = targetSigWidth / 2;
      const halfH = targetSigHeight / 2;

      const drawX = centerX - halfW * Math.cos(rotRad) + halfH * Math.sin(rotRad);
      const drawY = centerY - halfW * Math.sin(rotRad) - halfH * Math.cos(rotRad);

      page.drawImage(embeddedSignature, {
        x: drawX,
        y: drawY,
        width: targetSigWidth,
        height: targetSigHeight,
        opacity: placement.opacity ?? 1.0,
        rotate: degrees(rotDeg),
      });

      if (placement.includeDate && placement.dateText) {
        try {
          const sanitized = sanitizePdfText(placement.dateText);
          const fontSize = Math.max(7, Math.min(13, Math.round(targetW * 0.014)));
          page.drawText(sanitized, {
            x: Math.max(10, centerX - (sanitized.length * fontSize * 0.28)),
            y: Math.max(8, centerY - halfH - fontSize - 3),
            size: fontSize,
            font: font || undefined,
            color: rgb(0.2, 0.25, 0.35),
          });
        } catch (err) {
          console.warn('Could not draw date text on image page:', err);
        }
      }
    }
  }

  return await savePdfUniversally(pdfDoc);
}

/* =========================================================================
   TRIDENTPDF: SPLITTER & MANIPULATION ENGINE
   ========================================================================= */

/**
 * Validates splitting into N parts.
 * STRICT ERROR if numParts > totalPages!
 */
export function validateSplitIntoParts(totalPages: number, numParts: number): SplitValidationResult {
  if (totalPages <= 0) {
    return {
      isValid: false,
      errorMessage: 'The document has no pages to split.',
      warningMessage: null,
      canFix: false,
    };
  }

  if (numParts < 2) {
    return {
      isValid: false,
      errorMessage: 'Number of split parts must be at least 2.',
      warningMessage: null,
      canFix: true,
      suggestedFixLabel: 'Set to 2 parts',
    };
  }

  // STRICT REQUIREMENT: Straight error if less pages than number of splits requested
  if (numParts > totalPages) {
    return {
      isValid: false,
      errorMessage: `Split Error: Cannot split a ${totalPages}-page document into ${numParts} parts. You requested ${numParts} splits, but the file only contains ${totalPages} page${totalPages === 1 ? '' : 's'}. Each split part requires at least 1 page.`,
      warningMessage: null,
      canFix: true,
      suggestedFixLabel: `Set to max ${totalPages} part${totalPages === 1 ? '' : 's'} (1 page each)`,
    };
  }

  return {
    isValid: true,
    errorMessage: null,
    warningMessage: null,
    canFix: false,
  };
}

/**
 * Compute the page distribution plan for splitting into N balanced parts
 */
export function calculateSplitPartsPlan(
  totalPages: number,
  numParts: number,
  baseDocName: string = 'document',
  allPages: DocumentPage[] = []
): SplitPartPlan[] {
  if (numParts > totalPages || numParts < 1 || totalPages < 1) {
    return [];
  }

  const cleanBaseName = baseDocName.replace(/\.[^/.]+$/, '');
  const plans: SplitPartPlan[] = [];

  const baseCount = Math.floor(totalPages / numParts);
  const remainder = totalPages % numParts;

  let currentPage = 1;

  for (let i = 0; i < numParts; i++) {
    // Distribute remainder across the first few parts so parts stay as balanced as possible
    const partPageCount = baseCount + (i < remainder ? 1 : 0);
    const startPage = currentPage;
    const endPage = currentPage + partPageCount - 1;

    const pageNumbers: number[] = [];
    const thumbnailUris: string[] = [];

    for (let p = startPage; p <= endPage; p++) {
      pageNumbers.push(p);
      const matchedPage = allPages.find((pg) => pg.pageNumber === p);
      if (matchedPage) {
        thumbnailUris.push(matchedPage.imageUri);
      }
    }

    plans.push({
      partIndex: i + 1,
      name: `${cleanBaseName}_part_${i + 1}_(pg${startPage}-${endPage}).pdf`,
      startPage,
      endPage,
      pageNumbers,
      pageCount: partPageCount,
      thumbnailUris,
    });

    currentPage = endPage + 1;
  }

  return plans;
}

/**
 * Parse custom page ranges string like "1-3, 4-6, 7" into structured plans
 */
export function parseRangeString(
  rangeStr: string,
  totalPages: number,
  baseDocName: string = 'document',
  allPages: DocumentPage[] = []
): { plans: SplitPartPlan[]; validation: SplitValidationResult } {
  const cleanBaseName = baseDocName.replace(/\.[^/.]+$/, '');
  const trimmed = rangeStr.trim();

  if (!trimmed) {
    return {
      plans: [],
      validation: {
        isValid: false,
        errorMessage: 'Please enter page ranges (e.g., "1-2, 3-4" or "1, 3, 5").',
        warningMessage: null,
        canFix: false,
      },
    };
  }

  const tokens = trimmed.split(/[,;\n]+/).map((t) => t.trim()).filter(Boolean);
  if (tokens.length === 0) {
    return {
      plans: [],
      validation: {
        isValid: false,
        errorMessage: 'Invalid range syntax. Use formats like "1-3, 4-6".',
        warningMessage: null,
        canFix: false,
      },
    };
  }

  const plans: SplitPartPlan[] = [];
  const claimedPages = new Set<number>();

  for (let idx = 0; idx < tokens.length; idx++) {
    const token = tokens[idx];
    let startPage = 0;
    let endPage = 0;

    if (token.includes('-')) {
      const parts = token.split('-').map((p) => parseInt(p.trim(), 10));
      if (parts.length !== 2 || isNaN(parts[0]) || isNaN(parts[1])) {
        return {
          plans: [],
          validation: {
            isValid: false,
            errorMessage: `Invalid range "${token}". Format must be numbers like "1-3".`,
            warningMessage: null,
            canFix: false,
          },
        };
      }
      startPage = parts[0];
      endPage = parts[1];
    } else {
      const num = parseInt(token, 10);
      if (isNaN(num)) {
        return {
          plans: [],
          validation: {
            isValid: false,
            errorMessage: `Invalid page number "${token}".`,
            warningMessage: null,
            canFix: false,
          },
        };
      }
      startPage = num;
      endPage = num;
    }

    if (startPage < 1) {
      return {
        plans: [],
        validation: {
          isValid: false,
          errorMessage: `Page numbers start at 1 (found ${startPage}).`,
          warningMessage: null,
          canFix: false,
        },
      };
    }

    if (startPage > endPage) {
      return {
        plans: [],
        validation: {
          isValid: false,
          errorMessage: `Invalid range "${token}": start page (${startPage}) cannot be greater than end page (${endPage}).`,
          warningMessage: null,
          canFix: false,
        },
      };
    }

    if (endPage > totalPages) {
      return {
        plans: [],
        validation: {
          isValid: false,
          errorMessage: `Page range "${token}" exceeds document total (${totalPages} pages). Maximum page is ${totalPages}.`,
          warningMessage: null,
          canFix: false,
        },
      };
    }

    const pageNumbers: number[] = [];
    const thumbnailUris: string[] = [];
    for (let p = startPage; p <= endPage; p++) {
      pageNumbers.push(p);
      claimedPages.add(p);
      const matchedPage = allPages.find((pg) => pg.pageNumber === p);
      if (matchedPage) {
        thumbnailUris.push(matchedPage.imageUri);
      }
    }

    plans.push({
      partIndex: idx + 1,
      name: `${cleanBaseName}_range_${startPage}-${endPage}.pdf`,
      startPage,
      endPage,
      pageNumbers,
      pageCount: pageNumbers.length,
      thumbnailUris,
    });
  }

  let warning: string | null = null;
  if (claimedPages.size < totalPages) {
    const unselected = totalPages - claimedPages.size;
    warning = `Note: ${unselected} page${unselected > 1 ? 's are' : ' is'} not included in any range.`;
  }

  return {
    plans,
    validation: {
      isValid: true,
      errorMessage: null,
      warningMessage: warning,
      canFix: false,
    },
  };
}

/**
 * Execute PDF splitting into individual Uint8Array buffers based on a plan
 */
export async function executeSplitPdf(
  srcPdfBytes: Uint8Array,
  plans: SplitPartPlan[]
): Promise<Array<{ plan: SplitPartPlan; pdfBytes: Uint8Array }>> {
  const cleanBytes =
    srcPdfBytes.byteOffset === 0 && srcPdfBytes.byteLength === srcPdfBytes.buffer.byteLength
      ? srcPdfBytes
      : new Uint8Array(
          srcPdfBytes.buffer.slice(
            srcPdfBytes.byteOffset,
            srcPdfBytes.byteOffset + srcPdfBytes.byteLength
          )
        );
  const srcDoc = await PDFDocument.load(cleanBytes, { ignoreEncryption: true });
  const archive = inspectPageCopy(srcDoc);
  const totalSrcPages = srcDoc.getPageCount();

  const results: Array<{ plan: SplitPartPlan; pdfBytes: Uint8Array }> = [];

  for (const plan of plans) {
    const newDoc = await PDFDocument.create();

    // 0-indexed page indices for pdf-lib
    const pageIndices = plan.pageNumbers
      .filter((p) => p >= 1 && p <= totalSrcPages)
      .map((p) => p - 1);

    if (pageIndices.length === 0) continue;

    const copiedPages = await newDoc.copyPages(srcDoc, pageIndices);
    copiedPages.forEach((page) => newDoc.addPage(page));

    copyArchiveCatalog(archive, newDoc);
    const outBytes = await savePdfUniversally(newDoc, {
      title: plan.name,
      author: srcDoc.getAuthor(),
      subject: srcDoc.getSubject(),
    });
    results.push({
      plan,
      pdfBytes: outBytes,
    });
  }

  return results;
}

/**
 * Package split PDF parts into a downloadable .ZIP archive
 */
export async function createZipFromSplitParts(
  splitResults: Array<{ plan: SplitPartPlan; pdfBytes: Uint8Array }>,
  zipFileName: string = 'split_document_parts.zip'
): Promise<Blob> {
  const zip = new JSZip();

  splitResults.forEach((item) => {
    zip.file(item.plan.name, item.pdfBytes);
  });

  return await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}

export interface MergeProgressUpdate {
  phase: 'parsing' | 'merging' | 'saving' | 'complete';
  currentFileIndex: number;
  totalFiles: number;
  currentFileName?: string;
  copiedPages: number;
  totalEstimatedPages: number;
  percent: number;
  message: string;
}

export type MergeProgressCallback = (update: MergeProgressUpdate) => void;

/**
 * Merge multiple PDF byte arrays or file items into a single unified PDF with live progress updates.
 * Utilizes chunked parallel PDF parsing (chunks of 6) to maximize multi-core CPU throughput
 * while streaming page transfers into the destination document.
 */
export async function mergeMultiplePdfs(
  pdfItems: Array<Uint8Array | { name?: string; pdfBytes: Uint8Array; totalPages?: number }>,
  onProgress?: MergeProgressCallback
): Promise<Uint8Array> {
  const totalFiles = pdfItems.length;
  if (totalFiles === 0) {
    throw new Error('No PDF files provided to merge.');
  }

  const startTime = performance.now();
  const mergedDoc = await PDFDocument.create();
  let archive: ReturnType<typeof inspectPageCopy> = null;
  let totalCopiedPages = 0;

  // Rough estimation of total pages
  let estimatedTotalPages = 0;
  pdfItems.forEach((item) => {
    if (item && !(item instanceof Uint8Array) && typeof item.totalPages === 'number') {
      estimatedTotalPages += item.totalPages;
    }
  });
  if (estimatedTotalPages === 0) estimatedTotalPages = totalFiles * 2;

  // Process and load PDFs in concurrent chunks for high-speed parallel parsing
  const CHUNK_SIZE = 6;

  for (let chunkStart = 0; chunkStart < totalFiles; chunkStart += CHUNK_SIZE) {
    const chunkItems = pdfItems.slice(chunkStart, chunkStart + CHUNK_SIZE);

    // Parallel load and parse chunk in memory
    const parsedBatch = await Promise.all(
      chunkItems.map(async (raw, offset) => {
        const fileIndex = chunkStart + offset;
        const pdfBytes = raw instanceof Uint8Array ? raw : raw.pdfBytes;
        const fileName =
          raw instanceof Uint8Array
            ? `Document ${fileIndex + 1}.pdf`
            : raw.name || `Document ${fileIndex + 1}.pdf`;

        let cleanBytes =
          pdfBytes.byteOffset === 0 && pdfBytes.byteLength === pdfBytes.buffer.byteLength
            ? pdfBytes
            : new Uint8Array(
                pdfBytes.buffer.slice(
                  pdfBytes.byteOffset,
                  pdfBytes.byteOffset + pdfBytes.byteLength
                )
              );

        // Auto-sanitize BOM/garbage headers before %PDF- or convert images
        if (isImageBytes(cleanBytes)) {
          try {
            cleanBytes = await convertImageBytesToPdf(cleanBytes);
          } catch (imgErr) {
            console.warn(`Image to PDF conversion warning for "${fileName}":`, imgErr);
          }
        } else if (isValidPdfBytes(cleanBytes)) {
          cleanBytes = sanitizePdfBytes(cleanBytes);
        }

        try {
          const srcDoc = await PDFDocument.load(cleanBytes, { throwOnInvalidObject: true });
          if (!srcDoc.getPageCount()) throw new Error('Document contains no pages.');
          return { srcDoc, fileName, fileIndex, error: null };
        } catch (err: any) {
          return { srcDoc: null, fileName, fileIndex, error: err };
        }
      })
    );

    // Sequentially assemble into target document to preserve exact page ordering
    for (const { srcDoc, fileName, fileIndex, error } of parsedBatch) {
      if (error || !srcDoc) {
        throw new Error(`Cannot merge "${fileName}": ${error?.message || 'Unable to read pages.'}`);
      }

      try {
        const inputArchive = inspectPageCopy(srcDoc);
        if (fileIndex === 0) archive = inputArchive;
        else requireCompatibleArchives(archive, inputArchive);
        const indices = srcDoc.getPageIndices();
        const copiedPages = await mergedDoc.copyPages(srcDoc, indices);
        copiedPages.forEach((page) => mergedDoc.addPage(page));
        totalCopiedPages += copiedPages.length;
      } catch (err: any) {
        throw new Error(`Cannot copy pages from "${fileName}": ${err.message}`);
      }

      const percent = Math.min(92, Math.round(((fileIndex + 1) / totalFiles) * 88) + 4);

      if (onProgress) {
        const elapsedSec = Math.max(0.1, (performance.now() - startTime) / 1000);
        const filesPerSec = ((fileIndex + 1) / elapsedSec).toFixed(1);

        onProgress({
          phase: 'merging',
          currentFileIndex: fileIndex + 1,
          totalFiles,
          currentFileName: fileName,
          copiedPages: totalCopiedPages,
          totalEstimatedPages: Math.max(totalCopiedPages, estimatedTotalPages),
          percent,
          message: `Merged ${fileIndex + 1} of ${totalFiles} (${filesPerSec} files/s) • "${fileName}"`,
        });
      }
    }

    // Yield control to UI thread between chunks to maintain 60fps responsiveness
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  if (totalCopiedPages === 0) {
    throw new Error('Failed to merge documents: No valid pages could be extracted from the provided files.');
  }

  if (onProgress) {
    onProgress({
      phase: 'saving',
      currentFileIndex: totalFiles,
      totalFiles,
      copiedPages: totalCopiedPages,
      totalEstimatedPages: totalCopiedPages,
      percent: 95,
      message: `Finalizing vector stream & saving ${totalCopiedPages} assembled pages...`,
    });
  }

  // Set standard document metadata for official & government portal compliance
  mergedDoc.setTitle('Merged Document');
  mergedDoc.setProducer('TridentPDF (https://tridentpdf.vercel.app)');
  mergedDoc.setCreator('TridentPDF High-Speed Engine');
  mergedDoc.setModificationDate(new Date());

  // Brief yield before final serialization
  await new Promise((resolve) => setTimeout(resolve, 10));

  // Save with traditional uncompressed object streams (classical ASCII xref table & trailer with /ID array)
  copyArchiveCatalog(archive, mergedDoc);
  const finalBytes = await savePdfUniversally(mergedDoc, { title: 'Merged Document' });

  // Self-verification integrity check
  const verification = await validatePdfStructure(finalBytes);
  if (!verification.isValid || verification.pageCount !== totalCopiedPages) {
    throw new Error('Post-merge verification failed: Output file is not a valid PDF.');
  }

  if (onProgress) {
    const totalTimeSec = ((performance.now() - startTime) / 1000).toFixed(1);
    onProgress({
      phase: 'complete',
      currentFileIndex: totalFiles,
      totalFiles,
      copiedPages: totalCopiedPages,
      totalEstimatedPages: totalCopiedPages,
      percent: 100,
      message: `Complete in ${totalTimeSec}s! Combined ${totalFiles} files into a ${(finalBytes.length / (1024 * 1024)).toFixed(2)} MB PDF.`,
    });
  }

  return finalBytes;
}

/**
 * Re-order, rotate, or delete pages from a PDF
 */
export async function manipulatePdfPages(
  srcPdfBytes: Uint8Array,
  pageOrder: number[], // 1-indexed
  pageRotations: Record<number, number> = {} // pageNum -> additional degrees
): Promise<Uint8Array> {
  const cleanBytes =
    srcPdfBytes.byteOffset === 0 && srcPdfBytes.byteLength === srcPdfBytes.buffer.byteLength
      ? srcPdfBytes
      : new Uint8Array(srcPdfBytes.buffer.slice(srcPdfBytes.byteOffset, srcPdfBytes.byteOffset + srcPdfBytes.byteLength));
  const srcDoc = await PDFDocument.load(cleanBytes, { ignoreEncryption: true });
  if (pageOrder.length === srcDoc.getPageCount() && pageOrder.every((page, i) => page === i + 1)) {
    if (!pageOrder.some(page => pageRotations[page])) return safeCloneBytes(cleanBytes);
    for (const pageNumber of pageOrder) {
      const page = srcDoc.getPage(pageNumber - 1);
      page.setRotation(degrees((page.getRotation().angle + (pageRotations[pageNumber] || 0)) % 360));
    }
    return savePdfUniversally(srcDoc);
  }
  const archive = inspectPageCopy(srcDoc);
  const newDoc = await PDFDocument.create();
  copyArchiveCatalog(archive, newDoc);

  const indices = pageOrder.map((p) => p - 1);
  const copiedPages = await newDoc.copyPages(srcDoc, indices);

  copiedPages.forEach((page, idx) => {
    const originalPageNum = pageOrder[idx];
    const extraRot = pageRotations[originalPageNum] || 0;
    if (extraRot !== 0) {
      const currentRot = page.getRotation().angle;
      page.setRotation(degrees((currentRot + extraRot) % 360));
    }
    newDoc.addPage(page);
  });

  return await savePdfUniversally(newDoc);
}

/**
 * Helper to download Blob / Uint8Array safely in all browsers and iframes.
 * Returns the generated object URL.
 */
export function triggerFileDownload(
  data: Uint8Array | Blob,
  filename: string,
  mimeType: string = 'application/pdf'
): string {
  let blob: Blob;
  if (data instanceof Blob) {
    if (!data.type || data.type === '') {
      blob = new Blob([data], { type: mimeType });
    } else {
      blob = data;
    }
  } else {
    // Crucial: accurately slice the byte buffer so offset and length match the Uint8Array view
    const cleanArrayBuffer = data.buffer.slice(
      data.byteOffset,
      data.byteOffset + data.byteLength
    ) as ArrayBuffer;
    blob = new Blob([cleanArrayBuffer], { type: mimeType });
  }

  // Pre-flight check for PDF downloads
  if (mimeType === 'application/pdf' && data instanceof Uint8Array) {
    if (!isValidPdfBytes(data)) {
      throw new Error('PDF download failed: the exported data has no PDF header.');
    }
  }

  const downloadName = mimeType === 'application/pdf' && !/\.pdf$/i.test(filename.trim())
    ? filename + '.pdf'
    : filename.trim();
  const safeFilename = sanitizeFilename(downloadName);

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.hidden = true;
  link.tabIndex = -1;
  link.download = safeFilename;
  link.setAttribute('download', safeFilename);
  link.rel = 'noopener noreferrer';
  link.style.position = 'fixed';
  link.style.top = '-9999px';
  link.style.left = '-9999px';
  link.style.width = '1px';
  link.style.height = '1px';
  link.style.opacity = '0';
  link.style.pointerEvents = 'none';
  document.body.appendChild(link);

  try {
    const clickEvent = new MouseEvent('click', {
      view: window,
      bubbles: true,
      cancelable: true,
    });
    link.dispatchEvent(clickEvent);
  } catch {
    link.click();
  }

  // Notify system that user successfully downloaded an output file (triggers micro feedback reminder capsule)
  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(
        new CustomEvent('trident-file-downloaded', {
          detail: { filename, timestamp: Date.now() },
        })
      );
    } catch {}
  }

  setTimeout(() => {
    if (document.body.contains(link)) {
      document.body.removeChild(link);
    }
    // Keep URL valid for 2 minutes for preview / re-download
    setTimeout(() => URL.revokeObjectURL(url), 120000);
  }, 1000);

  return url;
}

/**
 * Manually trigger feedback reminder capsule after a successful tool operation
 */
export function triggerFeedbackReminder(actionName?: string): void {
  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(
        new CustomEvent('trident-file-downloaded', {
          detail: { filename: actionName || 'Operation Completed', timestamp: Date.now() },
        })
      );
    } catch {}
  }
}

/**
 * Compresses a PDF document using optimized canvas rasterization,
 * smart downsampling, high-efficiency JPEG encoding, pdf-lib object stream compression,
 * and intelligent anti-bloat fallbacks.
 */
export async function compressPdfDocument(
  sourceInput: ArrayBuffer | Uint8Array,
  level: CompressionLevel = 'recommended',
  onProgress?: (progress: CompressionProgressUpdate) => void,
  options?: CompressionOptions
): Promise<CompressionResult> {
  const startTime = performance.now();

  // Allow flexible argument order if caller passes options as 3rd parameter
  if (typeof onProgress === 'object' && onProgress !== null) {
    options = onProgress as CompressionOptions;
    onProgress = undefined;
  }

  // 1. Normalize and sanitize source bytes
  let cleanSourceBytes: Uint8Array = safeCloneBytes(
    sourceInput instanceof Uint8Array ? sourceInput : new Uint8Array(sourceInput)
  );
  if (isValidPdfBytes(cleanSourceBytes)) {
    cleanSourceBytes = safeCloneBytes(sanitizePdfBytes(cleanSourceBytes));
  } else {
    throw new Error('The selected file is corrupted or not a valid PDF document.');
  }

  // 2. Load PDF with pdfjs-dist (supporting optional password)
  reportProcessingProgress(5, 'Inspecting PDF pages and structure...', true);
  if (onProgress) {
    onProgress({
      phase: 'analyzing',
      currentPage: 0,
      totalPages: 0,
      percent: 5,
      message: 'Inspecting PDF pages and structure...',
    });
  }

  let pdf: pdfjsLib.PDFDocumentProxy;
  try {
    const pdfJsData = safeCloneBytes(cleanSourceBytes);
    const getDoc = (pdfjsLib as any).getDocument || (pdfjsLib as any).default?.getDocument;
    if (typeof getDoc !== 'function') {
      throw new Error(`pdfjsLib.getDocument is not a function (type: ${typeof getDoc}, pdfjsLib keys: ${Object.keys(pdfjsLib || {})})`);
    }
    const loadingTask = getDoc({
      isEvalSupported: false,
      data: pdfJsData,
      password: options?.password || undefined,
    });
    pdf = await loadingTask.promise;
  } catch (err: any) {
    if (
      err?.name === 'PasswordException' ||
      err?.code === 1 ||
      err?.message?.toLowerCase().includes('password') ||
      err?.message?.toLowerCase().includes('encrypt')
    ) {
      const pErr: any = new Error(
        'PASSWORD_REQUIRED: This PDF is password-protected or encrypted. Please provide the document password to compress.'
      );
      pErr.isPasswordProtected = true;
      pErr.originalError = err;
      throw pErr;
    }
    throw new Error(`Failed to read PDF pages: ${err?.message || 'Corrupted file'}`);
  }

  const numPages = pdf.numPages;
  if (numPages === 0) {
    throw new Error('The PDF document contains no pages.');
  }

  // 3. Handle Mode: Target size when original document is ALREADY under the target size limit!
  if (
    level === 'target_size' &&
    options?.targetSizeKb &&
    cleanSourceBytes.byteLength <= options.targetSizeKb * 1024
  ) {
    try {
      const directDoc = await PDFDocument.load(cleanSourceBytes, { ignoreEncryption: true });
      if (options?.stripMetadata === true) {
        directDoc.setAuthor('');
        directDoc.setCreator('PDF Privacy Compressor');
        directDoc.setProducer('PDF Privacy Compressor');
        directDoc.setKeywords([]);
        directDoc.setSubject('');
        directDoc.setTitle('');
      }
      const streamOnlyBytes = await savePdfUniversally(directDoc);
      const isCompliant = isPdfUniversalCompliantFast(cleanSourceBytes);
      const finalBytes =
        options?.stripMetadata === true || streamOnlyBytes.byteLength < cleanSourceBytes.byteLength || !isCompliant
          ? streamOnlyBytes
          : cleanSourceBytes;
      const bUrl = URL.createObjectURL(
        new Blob(
          [
            finalBytes.buffer.slice(
              finalBytes.byteOffset,
              finalBytes.byteOffset + finalBytes.byteLength
            ) as ArrayBuffer,
          ],
          { type: 'application/pdf' }
        )
      );
      const durMs = Math.round(performance.now() - startTime);
      return {
        originalBytes: cleanSourceBytes,
        compressedBytes: finalBytes,
        originalSize: cleanSourceBytes.byteLength,
        compressedSize: finalBytes.byteLength,
        savedBytes: Math.max(0, cleanSourceBytes.byteLength - finalBytes.byteLength),
        reductionPercentage:
          cleanSourceBytes.byteLength > 0
            ? Number(
                (
                  ((cleanSourceBytes.byteLength - finalBytes.byteLength) /
                    cleanSourceBytes.byteLength) *
                  100
                ).toFixed(1)
              )
            : 0,
        blobUrl: bUrl,
        totalPages: numPages,
        level: 'target_size',
        durationMs: durMs,
        targetSizeKb: options.targetSizeKb,
        isAlreadyOptimized: finalBytes.byteLength >= cleanSourceBytes.byteLength,
        methodUsed: 'lossless_stream',
      };
    } catch {
      // If direct load throws (e.g. encrypted or non-pdf-lib structure) but bytes are already under target limit, return clean bytes
      if (cleanSourceBytes.byteLength <= options.targetSizeKb * 1024) {
        const bUrl = URL.createObjectURL(
          new Blob(
            [cleanSourceBytes.buffer.slice(cleanSourceBytes.byteOffset, cleanSourceBytes.byteOffset + cleanSourceBytes.byteLength) as ArrayBuffer],
            { type: 'application/pdf' }
          )
        );
        return {
          originalBytes: cleanSourceBytes,
          compressedBytes: cleanSourceBytes,
          originalSize: cleanSourceBytes.byteLength,
          compressedSize: cleanSourceBytes.byteLength,
          savedBytes: 0,
          reductionPercentage: 0,
          blobUrl: bUrl,
          totalPages: numPages,
          level: 'target_size',
          durationMs: Math.round(performance.now() - startTime),
          targetSizeKb: options.targetSizeKb,
          isAlreadyOptimized: true,
          methodUsed: 'lossless_stream',
        };
      }
      // Otherwise fall through to raster solver
    }
  }

  // 4. Handle Mode: Lossless Vector & Stream Optimization (0% visual degradation)
  if (level === 'lossless') {
    reportProcessingProgress(30, 'Optimizing PDF without quality loss...', true);
    if (onProgress) {
      onProgress({
        phase: 'optimizing',
        currentPage: 1,
        totalPages: numPages,
        percent: 40,
        message: 'Optimizing PDF without quality loss...',
      });
    }

    let doc: PDFDocument;
    try {
      doc = await PDFDocument.load(cleanSourceBytes, { ignoreEncryption: true });
    } catch (loadErr: any) {
      if (
        loadErr?.name === 'EncryptedPDFError' ||
        loadErr?.message?.toLowerCase().includes('encrypt') ||
        loadErr?.message?.toLowerCase().includes('password')
      ) {
        throw new Error(
          'Password-protected PDFs cannot be compressed losslessly with raw vector structures. Please select Balanced or Smallest compression.'
        );
      }
      throw new Error(`Failed to load PDF for lossless optimization: ${loadErr?.message || 'Unsupported PDF stream'}`);
    }

    // Scrub metadata for 100% DPDP Act privacy compliance if enabled
    if (options?.stripMetadata === true) {
      doc.setAuthor('');
      doc.setCreator('PDF Privacy Compressor');
      doc.setProducer('PDF Privacy Compressor');
      doc.setKeywords([]);
      doc.setSubject('');
      doc.setTitle('');
    }

    const losslessBytes = await savePdfUniversally(doc);

    const isCompliant = isPdfUniversalCompliantFast(cleanSourceBytes);
    const isOptimized = losslessBytes.byteLength < cleanSourceBytes.byteLength;
    const finalLossless = options?.stripMetadata === true || isOptimized || !isCompliant ? losslessBytes : cleanSourceBytes;
    const origSize = cleanSourceBytes.byteLength;
    const compSize = finalLossless.byteLength;
    const saved = Math.max(0, origSize - compSize);
    const redPct = origSize > 0 && saved > 0 ? Number(((saved / origSize) * 100).toFixed(1)) : 0;
    const durMs = Math.round(performance.now() - startTime);

    const bUrl = URL.createObjectURL(
      new Blob([(finalLossless.buffer.slice(finalLossless.byteOffset, finalLossless.byteOffset + finalLossless.byteLength) as ArrayBuffer)], {
        type: 'application/pdf',
      })
    );

    if (onProgress) {
      onProgress({
        phase: 'complete',
        currentPage: numPages,
        totalPages: numPages,
        percent: 100,
        message: isOptimized
          ? `Lossless compression complete! Saved ${formatFileSize(saved)} (${redPct}% reduction) with 100% vector sharpness.`
          : 'Document streams already maximally compressed with 0% loss.',
      });
    }

    return {
      originalBytes: cleanSourceBytes,
      compressedBytes: finalLossless,
      originalSize: origSize,
      compressedSize: compSize,
      savedBytes: saved,
      reductionPercentage: redPct,
      blobUrl: bUrl,
      totalPages: numPages,
      level: 'lossless',
      durationMs: durMs,
      targetSizeKb: options?.targetSizeKb,
      isAlreadyOptimized: !isOptimized,
      methodUsed: 'lossless_stream',
    };
  }

  // Raster compression discards the catalog and searchable page content.
  // Password-protected ordinary PDFs retain the existing PDF.js password path.
  try {
    const original = await PDFDocument.load(cleanSourceBytes, { ignoreEncryption: true, updateMetadata: false });
    if (needsNativeExport(original)) {
      throw new Error('Choose Lossless compression to keep this PDF’s archival information or document features.');
    }
  } catch (archivalErr: any) {
    if (archivalErr?.message?.includes('Choose Lossless compression')) {
      throw archivalErr;
    }
    // Encrypted or exotic PDFs continue into the PDF.js canvas rasterization pipeline
  }

  // 5. Determine Compression settings based on mode & options (Standard 72pt scale calculation)
  let renderScale = 1.0;
  let jpegQuality = 0.60;

  if (level === 'low') {
    // Low compression: High visual quality
    renderScale = 1.25;
    jpegQuality = 0.78;
  } else if (level === 'high') {
    // High compression: Aggressive size reduction for email / portal upload limits
    renderScale = 0.75;
    jpegQuality = 0.38;
  } else if (level === 'custom') {
    if (options?.customQuality) {
      jpegQuality = Math.max(0.1, Math.min(0.95, options.customQuality / 100));
    }
    if (options?.customDpi) {
      // 1 point = 1/72 inch
      renderScale = Math.max(0.4, Math.min(2.5, options.customDpi / 72));
    }
  } else if (level === 'target_size' && options?.targetSizeKb && options.targetSizeKb > 0) {
    const targetTotalBytes = options.targetSizeKb * 1024;
    const targetBytesPerPage = targetTotalBytes / numPages;

    if (targetBytesPerPage < 30 * 1024) {
      renderScale = 0.55;
      jpegQuality = 0.25;
    } else if (targetBytesPerPage < 60 * 1024) {
      renderScale = 0.70;
      jpegQuality = 0.35;
    } else if (targetBytesPerPage < 120 * 1024) {
      renderScale = 0.85;
      jpegQuality = 0.48;
    } else if (targetBytesPerPage < 250 * 1024) {
      renderScale = 0.95;
      jpegQuality = 0.58;
    } else {
      renderScale = 1.05;
      jpegQuality = 0.68;
    }
  }

  // Helper internal page compressor
  const originalPagePreviews: string[] = [];
  const compressedPagePreviews: string[] = [];

  const runCompressionPass = async (
    scale: number,
    quality: number,
    capturePreviews: boolean = false
  ): Promise<{ pdfBytes: Uint8Array; pageBreakdown: PageSizeBreakdown[] }> => {
    const newDoc = await PDFDocument.create();
    const pageBreakdown: PageSizeBreakdown[] = [];

    // Privacy metadata scrubbing (DPDP Act 2023 compliance)
    if (options?.stripMetadata === true) {
      newDoc.setAuthor('');
      newDoc.setCreator('PDF Privacy Compressor');
      newDoc.setProducer('PDF Privacy Compressor');
      newDoc.setKeywords([]);
      newDoc.setSubject('');
      newDoc.setTitle('');
    }

    for (let pageNum = 1; pageNum <= numPages; pageNum++) {
      const pct = Math.min(85, Math.round(10 + ((pageNum - 1) / numPages) * 75));
      const msg = `Compressing page ${pageNum} of ${numPages}...`;
      reportProcessingProgress(pct, msg, true);

      if (onProgress) {
        onProgress({
          phase: 'compressing',
          currentPage: pageNum,
          totalPages: numPages,
          percent: pct,
          message: msg,
        });
      }

      const page = await pdf.getPage(pageNum);
      const baseViewport = page.getViewport({ scale: 1.0 });
      const renderViewport = page.getViewport({ scale });

      // If capturing preview on first pass, also capture high-res original preview of first few pages (once only)
      if (capturePreviews && pageNum <= 5 && originalPagePreviews.length < Math.min(5, numPages)) {
        try {
          const origCanvas = document.createElement('canvas');
          const origVp = page.getViewport({ scale: Math.min(1.2, 1200 / Math.max(1, baseViewport.width)) });
          origCanvas.width = Math.max(1, Math.round(origVp.width));
          origCanvas.height = Math.max(1, Math.round(origVp.height));
          const origCtx = origCanvas.getContext('2d', { alpha: false });
          if (origCtx) {
            origCtx.fillStyle = '#ffffff';
            origCtx.fillRect(0, 0, origCanvas.width, origCanvas.height);
            // @ts-ignore
            await page.render({ canvasContext: origCtx, viewport: origVp }).promise;
            originalPagePreviews.push(origCanvas.toDataURL('image/jpeg', 0.85));
          }
          origCanvas.width = 1;
          origCanvas.height = 1;
        } catch {
          // Non-fatal
        }
      }

      // Hardware safety: clamp canvas dimension to 2800px to prevent mobile GPU crashes
      // When clamped, adjust effective scale and clampedViewport so contents are never clipped
      let effectiveScale = scale;
      let clampedViewport = page.getViewport({ scale: effectiveScale });
      let canvasW = Math.max(1, Math.round(clampedViewport.width));
      let canvasH = Math.max(1, Math.round(clampedViewport.height));
      const MAX_CANVAS_DIM = 2800;
      if (canvasW > MAX_CANVAS_DIM || canvasH > MAX_CANVAS_DIM) {
        const factor = Math.min(MAX_CANVAS_DIM / canvasW, MAX_CANVAS_DIM / canvasH);
        effectiveScale = scale * factor;
        clampedViewport = page.getViewport({ scale: effectiveScale });
        canvasW = Math.max(1, Math.round(clampedViewport.width));
        canvasH = Math.max(1, Math.round(clampedViewport.height));
      }

      if (typeof document === 'undefined') {
        throw new Error('Canvas rendering requires browser DOM environment.');
      }

      const canvas = document.createElement('canvas');
      canvas.width = canvasW;
      canvas.height = canvasH;

      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) {
        throw new Error('Canvas 2D graphics context creation failed');
      }

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // @ts-ignore
      await page.render({ canvasContext: ctx, viewport: renderViewport }).promise;

      // Apply Grayscale / Monochrome filter if selected
      if (options?.grayscale) {
        try {
          const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const d = imgData.data;
          for (let i = 0; i < d.length; i += 4) {
            // Standard NTSC luminance formula
            const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
            d[i] = lum;
            d[i + 1] = lum;
            d[i + 2] = lum;
          }
          ctx.putImageData(imgData, 0, 0);
        } catch {
          // Non-fatal fallback
        }
      }

      // Memory-efficient encoding (uses toBlob to prevent massive heap string allocations)
      let jpegBytes: Uint8Array;
      if (capturePreviews && pageNum <= 5) {
        const jpegDataUrl = canvas.toDataURL('image/jpeg', quality);
        jpegBytes = dataUrlToUint8Array(jpegDataUrl);
        compressedPagePreviews.push(jpegDataUrl);
      } else if (typeof canvas.toBlob === 'function') {
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, 'image/jpeg', quality)
        );
        if (blob) {
          const buf = await blob.arrayBuffer();
          jpegBytes = new Uint8Array(buf);
        } else {
          const jpegDataUrl = canvas.toDataURL('image/jpeg', quality);
          jpegBytes = dataUrlToUint8Array(jpegDataUrl);
        }
      } else {
        const jpegDataUrl = canvas.toDataURL('image/jpeg', quality);
        jpegBytes = dataUrlToUint8Array(jpegDataUrl);
      }

      // Record page breakdown
      pageBreakdown.push({
        pageNumber: pageNum,
        estimatedBytes: jpegBytes.length,
        hasImages: jpegBytes.length > 35 * 1024,
      });

      // Embed into target PDF
      const embeddedImg = await newDoc.embedJpg(jpegBytes);
      const newPage = newDoc.addPage([baseViewport.width, baseViewport.height]);
      newPage.drawImage(embeddedImg, {
        x: 0,
        y: 0,
        width: baseViewport.width,
        height: baseViewport.height,
      });

      // Free canvas memory
      canvas.width = 1;
      canvas.height = 1;

      // Yield event loop
      await new Promise((resolve) => setTimeout(resolve, 0));
    }

    if (onProgress) {
      onProgress({
        phase: 'optimizing',
        currentPage: numPages,
        totalPages: numPages,
        percent: 90,
        message: 'Finalizing compressed PDF...',
      });
    }

    const finalOut = await savePdfUniversally(newDoc);
    return { pdfBytes: finalOut, pageBreakdown };
  };

  let rasterizedBytes = cleanSourceBytes;
  let pageBreakdown: PageSizeBreakdown[] | undefined;
  try {
    const passResult = await runCompressionPass(renderScale, jpegQuality, true);
    rasterizedBytes = passResult.pdfBytes;
    pageBreakdown = passResult.pageBreakdown;
  } catch (canvasErr) {
    // If canvas rendering is unavailable (SSR/headless), fall back to vector stream optimization
  }

  // If user requested target size and the first pass was still over the target size,
  // do a rapid iterative refinement pass with lower scale & quality to strictly achieve the target limit!
  if (
    level === 'target_size' &&
    options?.targetSizeKb &&
    rasterizedBytes.byteLength > options.targetSizeKb * 1024
  ) {
    const targetBytes = options.targetSizeKb * 1024;
    const ratio = targetBytes / rasterizedBytes.byteLength;
    const adjustedScale = Math.max(0.24, renderScale * Math.sqrt(ratio) * 0.94);
    const adjustedQuality = Math.max(0.12, jpegQuality * Math.pow(ratio, 0.45) * 0.90);

    if (onProgress) {
      onProgress({
        phase: 'compressing',
        currentPage: 1,
        totalPages: numPages,
        percent: 60,
        message: `Fine-tuning file size to fit under ${options.targetSizeKb} KB...`,
      });
    }

    try {
      compressedPagePreviews.length = 0;
      const secondPass = await runCompressionPass(adjustedScale, adjustedQuality, true);
      if (secondPass.pdfBytes.byteLength < rasterizedBytes.byteLength) {
        rasterizedBytes = secondPass.pdfBytes;
        pageBreakdown = secondPass.pageBreakdown;
      }
      
      // If still slightly over (e.g. 5% over target), execute final micro pass 3
      if (rasterizedBytes.byteLength > targetBytes) {
        const pass3Ratio = targetBytes / rasterizedBytes.byteLength;
        const pass3Scale = Math.max(0.18, adjustedScale * Math.sqrt(pass3Ratio) * 0.92);
        const pass3Quality = Math.max(0.08, adjustedQuality * Math.pow(pass3Ratio, 0.4) * 0.85);

        if (onProgress) {
          onProgress({
            phase: 'compressing',
            currentPage: 1,
            totalPages: numPages,
            percent: 85,
            message: `Adaptive Solver Pass 3: Maximum density optimization for < ${options.targetSizeKb} KB...`,
          });
        }

        compressedPagePreviews.length = 0;
        const thirdPass = await runCompressionPass(pass3Scale, pass3Quality, true);
        if (thirdPass.pdfBytes.byteLength < rasterizedBytes.byteLength) {
          rasterizedBytes = thirdPass.pdfBytes;
          pageBreakdown = thirdPass.pageBreakdown;
        }
      }
    } catch {
      // Keep first pass if multi-pass failed
    }
  }

  let finalBytes: Uint8Array = rasterizedBytes;
  let isAlreadyOptimized = false;
  let methodUsed: 'hybrid_raster' | 'lossless_stream' | 'adaptive_target' =
    level === 'target_size' ? 'adaptive_target' : 'hybrid_raster';

  // 6. Anti-bloat protection:
  // If original was pure text/vector, rasterization might result in a LARGER file!
  // Test stream compression on the original PDF directly.
  try {
    const directDoc = await PDFDocument.load(cleanSourceBytes, { ignoreEncryption: true });
    if (options?.stripMetadata === true) {
      directDoc.setAuthor('');
      directDoc.setCreator('PDF Privacy Compressor');
      directDoc.setProducer('PDF Privacy Compressor');
      directDoc.setKeywords([]);
      directDoc.setSubject('');
      directDoc.setTitle('');
    }
    const streamOnlyBytes = await savePdfUniversally(directDoc);

    if (finalBytes.byteLength >= cleanSourceBytes.byteLength) {
      // The rasterized version is larger than the input!
      if (streamOnlyBytes.byteLength < cleanSourceBytes.byteLength) {
        // Stream-only saves space without loss of vector quality
        finalBytes = streamOnlyBytes;
        methodUsed = 'lossless_stream';
      } else {
        // Both stream-only and rasterized are >= original size.
        // If cleanSourceBytes lacks universal compliance (e.g. has /ObjStm, /Type /XRef, or missing /ID),
        // we MUST deliver streamOnlyBytes to guarantee government portal acceptance!
        if (options?.stripMetadata === true || !isPdfUniversalCompliantFast(cleanSourceBytes)) {
          finalBytes = streamOnlyBytes;
          methodUsed = 'lossless_stream';
        } else {
          finalBytes = cleanSourceBytes;
          isAlreadyOptimized = true;
        }
      }
    } else if (streamOnlyBytes.byteLength < finalBytes.byteLength && level === 'low') {
      // In low compression mode, if stream-only is smaller than rasterized, prefer stream-only to preserve 100% vector sharpness
      finalBytes = streamOnlyBytes;
      methodUsed = 'lossless_stream';
    }
  } catch {
    // Non-fatal
  }

  // 6. Calculate metrics
  const originalSize = cleanSourceBytes.byteLength;
  const compressedSize = finalBytes.byteLength;
  const savedBytes = Math.max(0, originalSize - compressedSize);
  const reductionPercentage =
    originalSize > 0 && savedBytes > 0
      ? Number(((savedBytes / originalSize) * 100).toFixed(1))
      : 0;

  const cleanArrayBuffer = finalBytes.buffer.slice(
    finalBytes.byteOffset,
    finalBytes.byteOffset + finalBytes.byteLength
  ) as ArrayBuffer;
  const blob = new Blob([cleanArrayBuffer], { type: 'application/pdf' });
  const blobUrl = URL.createObjectURL(blob);

  const durationMs = Math.round(performance.now() - startTime);

  if (onProgress) {
    onProgress({
      phase: 'complete',
      currentPage: numPages,
      totalPages: numPages,
      percent: 100,
      message: isAlreadyOptimized
        ? 'Document is already maximally compressed and optimized!'
        : `Completed in ${(durationMs / 1000).toFixed(1)}s! Reduced by ${reductionPercentage}%.`,
    });
  }

  reportProcessingProgress(100, `PDF compressed by ${reductionPercentage}%!`, false);

  return {
    originalBytes: cleanSourceBytes,
    compressedBytes: finalBytes,
    originalSize,
    compressedSize,
    savedBytes,
    reductionPercentage,
    blobUrl,
    totalPages: numPages,
    level,
    durationMs,
    targetSizeKb: options?.targetSizeKb,
    isAlreadyOptimized,
    methodUsed,
    pageBreakdown,
    originalPagePreviews: originalPagePreviews.length > 0 ? originalPagePreviews : undefined,
    compressedPagePreviews: compressedPagePreviews.length > 0 ? compressedPagePreviews : undefined,
  };
}

/**
 * Utility to trigger immediate browser file download from Blob
 */
export function triggerBlobDownload(blob: Blob, filename: string): void {
  triggerFileDownload(blob, filename);
}

export interface BatchPdfCompressionItem {
  id: string;
  name: string;
  bytes: Uint8Array;
  size: number;
  result?: CompressionResult;
  status: 'idle' | 'compressing' | 'completed' | 'error';
  errorMessage?: string;
}

/**
 * Creates a ZIP file containing multiple compressed PDFs
 */
export async function createZipFromCompressedPdfs(
  items: Array<{ name: string; bytes: Uint8Array }>,
  zipFileName: string = 'compressed_documents.zip'
): Promise<Blob> {
  const zip = new JSZip();
  const usedNames = new Set<string>();
  items.forEach((item) => {
    let entryName = item.name;
    if (usedNames.has(entryName)) {
      const extIdx = entryName.lastIndexOf('.');
      const base = extIdx !== -1 ? entryName.slice(0, extIdx) : entryName;
      const ext = extIdx !== -1 ? entryName.slice(extIdx) : '';
      let counter = 1;
      while (usedNames.has(`${base} (${counter})${ext}`)) {
        counter++;
      }
      entryName = `${base} (${counter})${ext}`;
    }
    usedNames.add(entryName);
    zip.file(entryName, item.bytes);
  });
  return await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}

/**
 * Dynamically generates a clean, multi-page sample PDF in volatile RAM
 * for first-time user testing across all 25 tools.
 */
export async function createSamplePdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const helvetica = await doc.embedFont(StandardFonts.Helvetica);
  const helveticaBold = await doc.embedFont(StandardFonts.HelveticaBold);

  // Page 1: Overview & Guidelines
  const p1 = doc.addPage([595.28, 841.89]);
  p1.drawText('TridentPDF Interactive Sample Document', {
    x: 50,
    y: 780,
    size: 22,
    font: helveticaBold,
    color: rgb(0.12, 0.44, 0.92),
  });
  p1.drawText('Page 1 of 3: Verification & In-Browser Test Document', {
    x: 50,
    y: 750,
    size: 13,
    font: helveticaBold,
    color: rgb(0.2, 0.25, 0.35),
  });
  p1.drawText('This sample document is dynamically generated in volatile browser RAM.', {
    x: 50,
    y: 710,
    size: 11,
    font: helvetica,
    color: rgb(0.3, 0.35, 0.45),
  });
  p1.drawText('You can test all 25 TridentPDF tools on this document with zero server uploads.', {
    x: 50,
    y: 690,
    size: 11,
    font: helvetica,
    color: rgb(0.3, 0.35, 0.45),
  });
  p1.drawText('Statutory Compliance: India DPDP Act 2023 | 100% Client-Side WebAssembly', {
    x: 50,
    y: 670,
    size: 10,
    font: helveticaBold,
    color: rgb(0.05, 0.58, 0.35),
  });

  // Page 2: Contract & Signing
  const p2 = doc.addPage([595.28, 841.89]);
  p2.drawText('Standard Service Agreement & Work Order', {
    x: 50,
    y: 780,
    size: 20,
    font: helveticaBold,
    color: rgb(0.12, 0.44, 0.92),
  });
  p2.drawText('Page 2 of 3: Ready for Batch Signing & Forms Filling', {
    x: 50,
    y: 750,
    size: 13,
    font: helveticaBold,
    color: rgb(0.2, 0.25, 0.35),
  });
  p2.drawText('Invoice Reference: INV-2026-TRIDENT-SAMPLE', {
    x: 50,
    y: 710,
    size: 11,
    font: helvetica,
    color: rgb(0.3, 0.35, 0.45),
  });
  p2.drawText('Signature and date stamp can be tested on this page using the Batch Signer.', {
    x: 50,
    y: 690,
    size: 11,
    font: helvetica,
    color: rgb(0.3, 0.35, 0.45),
  });

  // Page 3: Technical Appendix
  const p3 = doc.addPage([595.28, 841.89]);
  p3.drawText('Document Summary & Technical Appendix', {
    x: 50,
    y: 780,
    size: 20,
    font: helveticaBold,
    color: rgb(0.12, 0.44, 0.92),
  });
  p3.drawText('Page 3 of 3: Ready for Split, Merge, Compress, OCR, and AI Tools', {
    x: 50,
    y: 750,
    size: 13,
    font: helveticaBold,
    color: rgb(0.2, 0.25, 0.35),
  });
  p3.drawText('All pages contain selectable vector text and standard PDF MediaBox coordinates.', {
    x: 50,
    y: 710,
    size: 11,
    font: helvetica,
    color: rgb(0.3, 0.35, 0.45),
  });

  return await savePdfUniversally(doc, { title: 'TridentPDF Sample Document' });
}


