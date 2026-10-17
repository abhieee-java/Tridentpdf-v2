/**
 * Controlled 4-Way Reproduction & Verification Suite
 * Tests Batch Signer, Merge PDF, and Compress PDF from the same input
 */
import fs from 'fs';
import path from 'path';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import {
  savePdfUniversally,
  validatePdfStructure,
  mergeMultiplePdfs,
  compressPdfDocument,
  stampSignatureOnPdf,
  createPdfFromStampedImages,
} from '../src/utils/pdfHelper';
import { DocumentPage, SignaturePlacement } from '../src/types';

const ARTIFACT_DIR = path.join(process.cwd(), 'temp-controlled-artifacts');
if (!fs.existsSync(ARTIFACT_DIR)) {
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
}

interface PipelineAuditRecord {
  step: string;
  tool: string;
  modeOrConfig: string;
  inputBytes: number;
  outputBytes: number;
  filename: string;
  mimeType: string;
  header: string;
  pageCount: number;
  hasObjectStreams: boolean;
  hasClassicalXref: boolean;
  hasTrailer: boolean;
  hasTrailerId: boolean;
  reopensInPdfLib: boolean;
  pageWidthPt?: number;
  pageHeightPt?: number;
  status: 'COMPLIANT' | 'NON_COMPLIANT';
  notes: string;
}

const auditRecords: PipelineAuditRecord[] = [];

// Simple 1x1 transparent PNG data url for signing test
const SAMPLE_SIGNATURE_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGQAAAAyCAYAAACqNX6+AAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAABXSURBVHhe7cExAQAAAMKg9U9tDQ8gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPwbkRAAB6P9fswAAAABJRU5ErkJggg==';

async function generateSampleInputDoc(withObjectStreams = false): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]); // Standard A4 points
  const font = await doc.embedFont(StandardFonts.Helvetica);
  page.drawText('GOVERNMENT OF INDIA - STATUTORY COMPLIANCE FILING', {
    x: 50,
    y: 800,
    size: 13,
    font,
    color: rgb(0.1, 0.2, 0.4),
  });
  page.drawText('Form Ref: MCA-EPFO-2026-X89', { x: 50, y: 770, size: 10, font });
  page.drawText('Applicant: Vikramaditya Verma', { x: 50, y: 750, size: 10, font });

  if (withObjectStreams) {
    // Save with modern object streams enabled to simulate an Adobe/Chrome modern PDF
    return await doc.save({ useObjectStreams: true });
  }
  return await savePdfUniversally(doc, { title: 'Statutory Compliance Filing' });
}

async function runControlledSuite() {
  console.log('========================================================================');
  console.log('  CONTROLLED 4-WAY BENCHMARK: BATCH SIGNER, MERGE & COMPRESS PIPELINE');
  console.log('========================================================================\n');

  // --------------------------------------------------------------------------
  // Step A: Baseline Input Document
  // --------------------------------------------------------------------------
  console.log('[Step A] Baseline Input PDF Generation & Passthrough...');
  // 1. Classical input
  const baselineClassicalBytes = await generateSampleInputDoc(false);
  const baselinePath = path.join(ARTIFACT_DIR, 'A_original_input_classical.pdf');
  fs.writeFileSync(baselinePath, baselineClassicalBytes);
  const valA1 = await validatePdfStructure(baselineClassicalBytes);

  auditRecords.push({
    step: 'A1',
    tool: 'Original Passthrough',
    modeOrConfig: 'Standard A4 Classical',
    inputBytes: baselineClassicalBytes.byteLength,
    outputBytes: baselineClassicalBytes.byteLength,
    filename: 'A_original_input_classical.pdf',
    mimeType: 'application/pdf',
    header: valA1.header,
    pageCount: valA1.pageCount,
    hasObjectStreams: valA1.hasObjectStreams,
    hasClassicalXref: valA1.hasClassicalXref,
    hasTrailer: valA1.hasTrailer,
    hasTrailerId: valA1.hasTrailerId,
    reopensInPdfLib: valA1.isValid,
    pageWidthPt: 595,
    pageHeightPt: 842,
    status: valA1.hasClassicalXref && !valA1.hasObjectStreams && valA1.hasTrailerId ? 'COMPLIANT' : 'NON_COMPLIANT',
    notes: 'Reference classical PDF with trailer /ID and no /ObjStm.',
  });

  // 2. Modern input with /ObjStm (to test compressor conversion!)
  const modernObjStmBytes = await generateSampleInputDoc(true);
  const modernPath = path.join(ARTIFACT_DIR, 'A_original_input_modern_objstm.pdf');
  fs.writeFileSync(modernPath, modernObjStmBytes);
  const valA2 = await validatePdfStructure(modernObjStmBytes);

  auditRecords.push({
    step: 'A2',
    tool: 'Original Passthrough',
    modeOrConfig: 'Modern PDF with /ObjStm',
    inputBytes: modernObjStmBytes.byteLength,
    outputBytes: modernObjStmBytes.byteLength,
    filename: 'A_original_input_modern_objstm.pdf',
    mimeType: 'application/pdf',
    header: valA2.header,
    pageCount: valA2.pageCount,
    hasObjectStreams: valA2.hasObjectStreams,
    hasClassicalXref: valA2.hasClassicalXref,
    hasTrailer: valA2.hasTrailer,
    hasTrailerId: valA2.hasTrailerId,
    reopensInPdfLib: valA2.isValid,
    pageWidthPt: 595,
    pageHeightPt: 842,
    status: valA2.hasObjectStreams ? 'NON_COMPLIANT' : 'COMPLIANT',
    notes: 'Simulates Chrome/Adobe input containing /ObjStm that legacy government portals reject.',
  });

  // --------------------------------------------------------------------------
  // Step B: Merge PDF
  // --------------------------------------------------------------------------
  console.log('[Step B] Merge PDF Pipeline...');
  const doc2 = await PDFDocument.create();
  doc2.addPage([595, 842]).drawText('Annexure 1 - Supporting Certificates', { x: 50, y: 800, size: 12 });
  const doc2Bytes = await savePdfUniversally(doc2);

  const mergedBytes = await mergeMultiplePdfs([
    { name: 'document1.pdf', pdfBytes: baselineClassicalBytes, totalPages: 1 },
    { name: 'annexure1.pdf', pdfBytes: doc2Bytes, totalPages: 1 },
  ]);
  const mergePath = path.join(ARTIFACT_DIR, 'B_merged_output.pdf');
  fs.writeFileSync(mergePath, mergedBytes);
  const valB = await validatePdfStructure(mergedBytes);

  auditRecords.push({
    step: 'B',
    tool: 'Merge PDF',
    modeOrConfig: '2-file assembly with savePdfUniversally',
    inputBytes: baselineClassicalBytes.byteLength + doc2Bytes.byteLength,
    outputBytes: mergedBytes.byteLength,
    filename: 'B_merged_output.pdf',
    mimeType: 'application/pdf',
    header: valB.header,
    pageCount: valB.pageCount,
    hasObjectStreams: valB.hasObjectStreams,
    hasClassicalXref: valB.hasClassicalXref,
    hasTrailer: valB.hasTrailer,
    hasTrailerId: valB.hasTrailerId,
    reopensInPdfLib: valB.isValid,
    pageWidthPt: 595,
    pageHeightPt: 842,
    status: valB.hasClassicalXref && !valB.hasObjectStreams && valB.hasTrailerId ? 'COMPLIANT' : 'NON_COMPLIANT',
    notes: 'Multi-document page concatenation with unified classical xref and trailer /ID.',
  });

  // --------------------------------------------------------------------------
  // Step C: Compress PDF (All Modes)
  // --------------------------------------------------------------------------
  console.log('[Step C] Compress PDF Pipeline across modes...');
  const modes: Array<'lossless' | 'recommended' | 'low' | 'high' | 'target_size'> = [
    'lossless',
    'recommended',
    'low',
    'high',
    'target_size',
  ];

  for (const m of modes) {
    // Test compression on modern /ObjStm input to verify conversion!
    const opts = m === 'target_size' ? { targetSizeKb: 100 } : undefined;
    const compResult = await compressPdfDocument(modernObjStmBytes, m, undefined, opts);
    const cBytes = compResult.compressedBytes;
    const cFilename = `C_compressed_${m}.pdf`;
    const cPath = path.join(ARTIFACT_DIR, cFilename);
    fs.writeFileSync(cPath, cBytes);
    const valC = await validatePdfStructure(cBytes);

    auditRecords.push({
      step: `C-${m}`,
      tool: 'Compress PDF',
      modeOrConfig: `Mode: ${m}`,
      inputBytes: modernObjStmBytes.byteLength,
      outputBytes: cBytes.byteLength,
      filename: cFilename,
      mimeType: 'application/pdf',
      header: valC.header,
      pageCount: valC.pageCount,
      hasObjectStreams: valC.hasObjectStreams,
      hasClassicalXref: valC.hasClassicalXref,
      hasTrailer: valC.hasTrailer,
      hasTrailerId: valC.hasTrailerId,
      reopensInPdfLib: valC.isValid,
      status: valC.hasClassicalXref && !valC.hasObjectStreams && valC.hasTrailerId ? 'COMPLIANT' : 'NON_COMPLIANT',
      notes: `Compressor converted /ObjStm modern input into classical xref without bloat bypass defect.`,
    });
  }

  // --------------------------------------------------------------------------
  // Step D: Batch Signer (Vector & Image Compositor Fallback)
  // --------------------------------------------------------------------------
  console.log('[Step D] Batch Signer Pipeline (Vector and Image Fallback)...');
  const placement: SignaturePlacement = {
    presetPosition: 'bottom-right',
    xPercent: 80,
    yPercent: 85,
    scalePercent: 25,
    marginPercent: 5,
    rotation: 0,
    opacity: 1.0,
    targetPages: 'all',
    exactSyncAllPages: true,
    includeDate: true,
    dateText: '17/10/2026',
  };

  // D1: Native Vector Stamping
  const vectorSignedBytes = await stampSignatureOnPdf(
    baselineClassicalBytes,
    SAMPLE_SIGNATURE_DATA_URL,
    placement,
    [1]
  );
  const d1Path = path.join(ARTIFACT_DIR, 'D1_batch_signed_vector.pdf');
  fs.writeFileSync(d1Path, vectorSignedBytes);
  const valD1 = await validatePdfStructure(vectorSignedBytes);

  auditRecords.push({
    step: 'D1',
    tool: 'Batch Signer',
    modeOrConfig: 'Vector Stamp (stampSignatureOnPdf)',
    inputBytes: baselineClassicalBytes.byteLength,
    outputBytes: vectorSignedBytes.byteLength,
    filename: 'D1_batch_signed_vector.pdf',
    mimeType: 'application/pdf',
    header: valD1.header,
    pageCount: valD1.pageCount,
    hasObjectStreams: valD1.hasObjectStreams,
    hasClassicalXref: valD1.hasClassicalXref,
    hasTrailer: valD1.hasTrailer,
    hasTrailerId: valD1.hasTrailerId,
    reopensInPdfLib: valD1.isValid,
    pageWidthPt: 595,
    pageHeightPt: 842,
    status: valD1.hasClassicalXref && !valD1.hasObjectStreams && valD1.hasTrailerId ? 'COMPLIANT' : 'NON_COMPLIANT',
    notes: 'Vector stamping preserves original vector sharpness and classical xref.',
  });

  // D2: Image Compositor Fallback (Testing the page dimension fix!)
  const dummyPages: DocumentPage[] = [
    {
      id: 'page-1',
      pageNumber: 1,
      originalWidth: 595.28,
      originalHeight: 841.89,
      imageUri: SAMPLE_SIGNATURE_DATA_URL, // Use sample image URI for simulation
      isStamped: true,
      rotationAngle: 0,
    },
  ];
  const imageSignedBytes = await createPdfFromStampedImages(
    dummyPages,
    SAMPLE_SIGNATURE_DATA_URL,
    placement,
    [1]
  );
  const d2Path = path.join(ARTIFACT_DIR, 'D2_batch_signed_image_fallback.pdf');
  fs.writeFileSync(d2Path, imageSignedBytes);
  const valD2 = await validatePdfStructure(imageSignedBytes);

  // Inspect page dimensions of imageSignedBytes
  const docD2 = await PDFDocument.load(imageSignedBytes);
  const p1D2 = docD2.getPage(0);
  const actualW = Math.round(p1D2.getWidth());
  const actualH = Math.round(p1D2.getHeight());

  auditRecords.push({
    step: 'D2',
    tool: 'Batch Signer',
    modeOrConfig: 'Image Fallback (createPdfFromStampedImages)',
    inputBytes: baselineClassicalBytes.byteLength,
    outputBytes: imageSignedBytes.byteLength,
    filename: 'D2_batch_signed_image_fallback.pdf',
    mimeType: 'application/pdf',
    header: valD2.header,
    pageCount: valD2.pageCount,
    hasObjectStreams: valD2.hasObjectStreams,
    hasClassicalXref: valD2.hasClassicalXref,
    hasTrailer: valD2.hasTrailer,
    hasTrailerId: valD2.hasTrailerId,
    reopensInPdfLib: valD2.isValid,
    pageWidthPt: actualW,
    pageHeightPt: actualH,
    status:
      valD2.hasClassicalXref &&
      !valD2.hasObjectStreams &&
      valD2.hasTrailerId &&
      actualW === 595 &&
      actualH === 842
        ? 'COMPLIANT'
        : 'NON_COMPLIANT',
    notes: `Page dimensions verified: ${actualW}x${actualH} pt (Exact A4 match, NOT pixel-blown 1071x1515).`,
  });

  // --------------------------------------------------------------------------
  // Summary Table
  // --------------------------------------------------------------------------
  console.log('\n========================================================================');
  console.log('            CONTROLLED 4-WAY BENCHMARK EXECUTION RESULTS');
  console.log('========================================================================\n');
  console.table(
    auditRecords.map((r) => ({
      Step: r.step,
      Tool: r.tool,
      Mode: r.modeOrConfig,
      'Size (B)': r.outputBytes,
      Pages: r.pageCount,
      'Dimensions (pt)': r.pageWidthPt ? `${r.pageWidthPt}x${r.pageHeightPt}` : 'N/A',
      'Classical Xref': r.hasClassicalXref,
      'Trailer /ID': r.hasTrailerId,
      '/ObjStm': r.hasObjectStreams,
      Status: r.status,
    }))
  );

  const nonCompliant = auditRecords.filter((r) => r.step !== 'A2' && r.status === 'NON_COMPLIANT');
  if (nonCompliant.length > 0) {
    console.error(`FAILED: ${nonCompliant.length} output(s) failed compliance verification!`);
    process.exit(1);
  } else {
    console.log('\nSUCCESS: All processed outputs across Batch Signer, Merge, and Compress are 100% compliant!');
  }
}

runControlledSuite().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
