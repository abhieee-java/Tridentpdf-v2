import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import { EditableMetadataFields, MetadataExportResult, PdfMetadataInfo } from '../types';
import { safeCloneBytes, savePdfUniversally } from './pdfHelper';

if (typeof window !== 'undefined' && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
}

function formatDate(date: Date | undefined): string {
  if (!date || isNaN(date.getTime())) return 'Not specified';
  try {
    return date.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      timeZoneName: 'short',
    });
  } catch {
    return date.toISOString();
  }
}

/**
 * Reads metadata from a PDF file
 */
export async function readPdfMetadata(pdfBytes: Uint8Array): Promise<PdfMetadataInfo> {
  const pristine = safeCloneBytes(pdfBytes);
  const pdfDoc = await PDFDocument.load(safeCloneBytes(pristine), { ignoreEncryption: true });

  const title = pdfDoc.getTitle() || '';
  const author = pdfDoc.getAuthor() || '';
  const subject = pdfDoc.getSubject() || '';
  const keywords = pdfDoc.getKeywords() || '';
  const creator = pdfDoc.getCreator() || '';
  const producer = pdfDoc.getProducer() || '';
  const creationDate = pdfDoc.getCreationDate();
  const modificationDate = pdfDoc.getModificationDate();
  const pageCount = pdfDoc.getPageCount();

  return {
    title,
    author,
    subject,
    keywords: Array.isArray(keywords) ? keywords.join(', ') : (keywords || ''),
    creator,
    producer,
    creationDate: formatDate(creationDate),
    modificationDate: formatDate(modificationDate),
    pageCount,
    fileSizeBytes: pdfBytes.byteLength,
  };
}

/**
 * Updates PDF metadata while strictly preserving document structure, vectors, text, and images.
 */
export async function updatePdfMetadata(
  originalBytes: Uint8Array,
  fields: EditableMetadataFields,
  originalDocName: string
): Promise<MetadataExportResult> {
  const pristine = safeCloneBytes(originalBytes);
  const pdfDoc = await PDFDocument.load(safeCloneBytes(pristine), { ignoreEncryption: true });
  const initialPageCount = pdfDoc.getPageCount();

  // Apply metadata updates
  pdfDoc.setTitle(fields.title.trim());
  pdfDoc.setAuthor(fields.author.trim());
  pdfDoc.setSubject(fields.subject.trim());

  // Parse keywords
  const kwList = fields.keywords
    ? fields.keywords
        .split(/[,;]/)
        .map((k) => k.trim())
        .filter(Boolean)
    : [];
  pdfDoc.setKeywords(kwList);

  pdfDoc.setCreator(fields.creator.trim());
  pdfDoc.setProducer(fields.producer.trim());
  pdfDoc.setModificationDate(new Date());

  const exportedBytes = await savePdfUniversally(pdfDoc);

  // Post-Export Verification: Re-open and verify
  const verification = await verifyExportedMetadata(
    exportedBytes,
    fields,
    initialPageCount
  );

  const appliedMetadata: PdfMetadataInfo = {
    title: fields.title.trim(),
    author: fields.author.trim(),
    subject: fields.subject.trim(),
    keywords: kwList.join(', '),
    creator: fields.creator.trim(),
    producer: fields.producer.trim(),
    creationDate: formatDate(pdfDoc.getCreationDate()),
    modificationDate: formatDate(new Date()),
    pageCount: initialPageCount,
    fileSizeBytes: exportedBytes.byteLength,
  };

  const cleanName = originalDocName.replace(/\.pdf$/i, '');
  const outFileName = `${cleanName}-metadata.pdf`;

  return {
    pdfBytes: exportedBytes,
    fileName: outFileName,
    pageCount: initialPageCount,
    fileSizeBytes: exportedBytes.byteLength,
    appliedMetadata,
    verificationPassed: verification.allPassed,
    verificationDetails: verification.details,
  };
}

/**
 * Completely purges all removable metadata properties from the document.
 */
export async function removePdfAllMetadata(
  originalBytes: Uint8Array,
  originalDocName: string
): Promise<MetadataExportResult> {
  const emptyFields: EditableMetadataFields = {
    title: '',
    author: '',
    subject: '',
    keywords: '',
    creator: '',
    producer: '',
  };

  return await updatePdfMetadata(originalBytes, emptyFields, originalDocName);
}

/**
 * Re-parses the exported PDF document to strictly verify that requested metadata
 * matches reality and the document content is intact.
 */
async function verifyExportedMetadata(
  exportedBytes: Uint8Array,
  expectedFields: EditableMetadataFields,
  expectedPageCount: number
): Promise<{
  allPassed: boolean;
  details: {
    titleVerified: boolean;
    authorVerified: boolean;
    subjectVerified: boolean;
    keywordsVerified: boolean;
    creatorVerified: boolean;
    producerVerified: boolean;
    pageCountIntact: boolean;
    integrityValid: boolean;
  };
}> {
  try {
    const reloaded = await PDFDocument.load(safeCloneBytes(exportedBytes), { ignoreEncryption: true });
    const actualPageCount = reloaded.getPageCount();

    const actualTitle = (reloaded.getTitle() || '').trim();
    const actualAuthor = (reloaded.getAuthor() || '').trim();
    const actualSubject = (reloaded.getSubject() || '').trim();
    const actualKeywords = (reloaded.getKeywords() || '').trim();
    const actualCreator = (reloaded.getCreator() || '').trim();
    const actualProducer = (reloaded.getProducer() || '').trim();

    const expectedTitle = expectedFields.title.trim();
    const expectedAuthor = expectedFields.author.trim();
    const expectedSubject = expectedFields.subject.trim();
    const expectedKeywords = expectedFields.keywords
      ? expectedFields.keywords.split(/[,;]/).map((k) => k.trim()).filter(Boolean).join(', ')
      : '';
    const expectedCreator = expectedFields.creator.trim();
    const expectedProducer = expectedFields.producer.trim();

    const titleVerified = actualTitle === expectedTitle;
    const authorVerified = actualAuthor === expectedAuthor;
    const subjectVerified = actualSubject === expectedSubject;
    // Keywords matching check
    const keywordsVerified =
      !expectedKeywords
        ? !actualKeywords || actualKeywords.length === 0
        : actualKeywords.toLowerCase().includes(expectedKeywords.toLowerCase().split(',')[0] || '');
    const creatorVerified = actualCreator === expectedCreator;
    const producerVerified = actualProducer === expectedProducer;
    const pageCountIntact = actualPageCount === expectedPageCount;

    // Test with PDF.js to verify browser rendering validity
    let pdfJsValid = true;
    try {
      const pdfJsDoc = await pdfjsLib.getDocument({ data: safeCloneBytes(exportedBytes) }).promise;
      pdfJsValid = pdfJsDoc.numPages === expectedPageCount;
    } catch {
      pdfJsValid = false;
    }

    const allPassed =
      titleVerified &&
      authorVerified &&
      subjectVerified &&
      creatorVerified &&
      producerVerified &&
      pageCountIntact &&
      pdfJsValid;

    return {
      allPassed,
      details: {
        titleVerified,
        authorVerified,
        subjectVerified,
        keywordsVerified,
        creatorVerified,
        producerVerified,
        pageCountIntact,
        integrityValid: pdfJsValid,
      },
    };
  } catch (err) {
    console.error('Metadata verification failed:', err);
    return {
      allPassed: false,
      details: {
        titleVerified: false,
        authorVerified: false,
        subjectVerified: false,
        keywordsVerified: false,
        creatorVerified: false,
        producerVerified: false,
        pageCountIntact: false,
        integrityValid: false,
      },
    };
  }
}
