// Run with a known-good PDF/A-2b fixture and veraPDF on PATH (or VERAPDF).
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFRawStream, decodePDFRawStream } from 'pdf-lib';
import { executeSplitPdf, manipulatePdfPages, mergeMultiplePdfs } from '../src/utils/pdfHelper';

const fixture = process.argv[2];
if (!fixture) throw new Error('Pass a PDF/A-2b input with a single embedded color profile.');
const dir = await mkdtemp(path.join(tmpdir(), 'trident-archive-'));
async function validate(label: string, bytes: Uint8Array) {
  const file = path.join(dir, label + '.pdf');
  await writeFile(file, bytes);
  const report = execFileSync(process.env.VERAPDF || 'verapdf', ['-f', '2b', '--format', 'text', file], { encoding: 'utf8' });
  assert.match(report, /^PASS\s/m, label + ': ' + report);
  return file;
}
try {
  const source = new Uint8Array(await readFile(fixture));
  const originalPath = await validate('original', source);
  const merge = await mergeMultiplePdfs([source, source]);
  const mergedPath = await validate('merged', merge);
  const text = (file: string) => execFileSync('pdftotext', ['-layout', file, '-'], { encoding: 'utf8' });
  assert.equal(text(mergedPath), text(originalPath).repeat(2));
  const total = (await PDFDocument.load(merge)).getPageCount();
  const [part] = await executeSplitPdf(merge, [{partIndex: 1, name: 'Part', startPage: 1, endPage: 1, pageCount: 1, pageNumbers: [1]}]);
  await validate('split', part.pdfBytes);
  const arranged = await manipulatePdfPages(merge, [total, 1], {1: 90});
  await validate('organized', arranged);
  await validate('remerged', await mergeMultiplePdfs([part.pdfBytes, arranged]));

  // Exercise compatibility by changing the embedded profile bytes, while
  // keeping the same PDF/A declaration and output condition identifier.
  const other = await PDFDocument.load(source);
  const intents = other.catalog.lookup(PDFName.of('OutputIntents'), PDFArray);
  const intent = intents.lookup(0, PDFDict);
  const profile = intent.lookup(PDFName.of('DestOutputProfile')) as PDFRawStream;
  const changed = decodePDFRawStream(profile).decode().slice();
  changed[changed.length - 1] ^= 1;
  intent.set(PDFName.of('DestOutputProfile'), other.context.register(other.context.stream(changed, {N: 3})));
  await assert.rejects(mergeMultiplePdfs([source, await other.save()]), /different color profiles/);

  const ordinary = await PDFDocument.create();
  ordinary.addPage();
  const plain = await ordinary.save();
  await assert.rejects(mergeMultiplePdfs([plain, source]), /every input/);
  await assert.rejects(mergeMultiplePdfs([source, plain]), /every input/);
  ordinary.catalog.set(PDFName.of('StructTreeRoot'), ordinary.context.obj({Type:'StructTreeRoot'}));
  const tagged = await ordinary.save();
  await assert.rejects(mergeMultiplePdfs([tagged, plain]), /accessibility tags/);
  assert.deepEqual(await manipulatePdfPages(tagged, [1]), tagged);
  console.log('Validated archival merge, split, organize and re-merge. Mixed inputs and tag loss protected.');
} finally {
  await rm(dir, {recursive: true, force: true});
}
