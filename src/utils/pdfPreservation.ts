import { DOMParser } from '@xmldom/xmldom';
import {
  PDFArray, PDFDict, PDFDocument, PDFName, PDFObjectCopier, PDFRawStream, decodePDFRawStream,
} from 'pdf-lib';

const name = PDFName.of;
const pdfaNamespace = 'http://www.aiim.org/pdfa/ns/id/';

export function archivalIdentification(doc: PDFDocument) {
  const metadata = doc.catalog.lookup(name('Metadata'));
  if (!metadata) return null;
  if (!(metadata instanceof PDFRawStream)) throw new Error('Cannot read this PDF’s document metadata.');
  const bytes = decodePDFRawStream(metadata).decode();
  const encoding = bytes[0] === 0xfe ? 'utf-16be' : bytes[0] === 0xff ? 'utf-16le' : 'utf-8';
  const xml = new TextDecoder(encoding).decode(bytes);
  if (!xml.includes(pdfaNamespace)) return null;
  const packet = new DOMParser().parseFromString(xml, 'application/xml');
  const descriptions = Array.from(packet.getElementsByTagNameNS('http://www.w3.org/1999/02/22-rdf-syntax-ns#', 'Description'));
  const field = (key: string) => (
    packet.getElementsByTagNameNS(pdfaNamespace, key)[0]?.textContent ||
    descriptions.map(d => d.getAttributeNS(pdfaNamespace, key)).find(Boolean) || ''
  ).trim();
  return field('part') + field('conformance').toUpperCase();
}

export function needsNativeExport(doc: PDFDocument) {
  return archivalIdentification(doc) !== null || protectedFeatures(doc).length > 0;
}

function protectedFeatures(doc: PDFDocument) {
  const features: Record<string, string> = {
    StructTreeRoot: 'accessibility tags', Outlines: 'bookmarks', AcroForm: 'form fields',
    Names: 'named resources or attachments', Dests: 'named destinations', OCProperties: 'layers',
    AF: 'attachments', Perms: 'signature permissions', PageLabels: 'page labels',
  };
  return Object.entries(features).filter(([key]) => doc.catalog.has(name(key))).map(([, label]) => label);
}

// copyPages transfers page objects, but omits the source catalog. Stop when a
// catalog feature would require remapping page references across documents.
export function inspectPageCopy(doc: PDFDocument) {
  const features = protectedFeatures(doc);
  if (features.length) throw new Error('This operation would remove ' + features.join(', ') + '. Keep the original or use an editor that preserves these features.');
  const profile = archivalIdentification(doc);
  if (profile === null) return null;
  if (profile !== '2B') throw new Error('This operation cannot preserve the original PDF/A profile. Keep the original archival PDF.');
  const intents = doc.catalog.lookup(name('OutputIntents'));
  if (!(intents instanceof PDFArray) || intents.size() !== 1) throw new Error('This archival PDF needs a single embedded output color profile for this operation.');
  const intent = intents.lookup(0, PDFDict);
  const stream = intent.lookup(name('DestOutputProfile'));
  if (intent.lookup(name('S')) !== name('GTS_PDFA1') || !(stream instanceof PDFRawStream)) throw new Error('The archive’s output color profile could not be read.');
  return { doc, color: decodePDFRawStream(stream).decode() };
}

type Archive = NonNullable<ReturnType<typeof inspectPageCopy>>;

export function requireCompatibleArchives(first: Archive | null, next: Archive | null) {
  if (!first && !next) return;
  if (!first || !next) throw new Error('To keep the archival format, use PDF/A-2b files for every input.');
  if (first.color.length !== next.color.length || !first.color.every((byte, i) => byte === next.color[i])) {
    throw new Error('These archival PDFs use different color profiles. Convert them to the same profile before merging.');
  }
}

export function copyArchiveCatalog(source: Archive | null, target: PDFDocument) {
  if (!source) return;
  const copier = PDFObjectCopier.for(source.doc.context, target.context);
  for (const key of ['Metadata', 'OutputIntents', 'Lang']) {
    const value = source.doc.catalog.get(name(key));
    if (value) target.catalog.set(name(key), copier.copy(value));
  }
}
