import fs from 'fs';
import path from 'path';
import { PDFDocument } from 'pdf-lib';
import {
  savePdfUniversally,
  mergeMultiplePdfs,
  compressPdfDocument,
  stampSignatureOnPdf,
} from '../src/utils/pdfHelper';

async function testLifecycle() {
  const inputPath = path.join(process.cwd(), 'temp-gov-test-artifacts', 'test_pdfa_with_xmp.pdf');
  const inputBytes = fs.readFileSync(inputPath);

  console.log('Original input size:', inputBytes.length);

  // 1. Direct load & savePdfUniversally
  const doc1 = await PDFDocument.load(inputBytes);
  const out1 = await savePdfUniversally(doc1);
  const out1Path = path.join(process.cwd(), 'temp-gov-test-artifacts', 'out1_direct_save.pdf');
  fs.writeFileSync(out1Path, out1);
  console.log('1. Direct save size:', out1.length);

  // 2. Merge PDF
  const mergedBytes = await mergeMultiplePdfs([
    { name: 'doc1.pdf', pdfBytes: inputBytes },
    { name: 'doc2.pdf', pdfBytes: inputBytes }
  ]);
  const out2Path = path.join(process.cwd(), 'temp-gov-test-artifacts', 'out2_merged.pdf');
  fs.writeFileSync(out2Path, mergedBytes);
  console.log('2. Merged size:', mergedBytes.length);

  // 3. Compress PDF (lossless)
  const compResult = await compressPdfDocument(inputBytes, 'lossless');
  const out3Path = path.join(process.cwd(), 'temp-gov-test-artifacts', 'out3_compressed.pdf');
  fs.writeFileSync(out3Path, compResult.compressedBytes);
  console.log('3. Compressed size:', compResult.compressedBytes.length);

  // 4. Batch Signer (vector)
  const dummySig = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const signedBytes = await stampSignatureOnPdf(inputBytes, dummySig, {
    presetPosition: 'bottom-right',
    xPercent: 80,
    yPercent: 80,
    scalePercent: 20,
    opacity: 1,
    rotation: 0,
    marginPercent: 5,
    targetPages: 'all',
    includeDate: false,
    dateText: '',
    exactSyncAllPages: true,
  }, [1]);
  const out4Path = path.join(process.cwd(), 'temp-gov-test-artifacts', 'out4_signed.pdf');
  fs.writeFileSync(out4Path, signedBytes);
  console.log('4. Signed size:', signedBytes.length);

  console.log('All 4 test outputs written to temp-gov-test-artifacts');
}

testLifecycle().catch(error => { console.error(error); process.exitCode = 1; });
