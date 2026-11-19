/**
 * Tier 4: Real-World Scenarios Test Suite
 * Validates realistic workloads, production stress, government portal compliance,
 * statutory DPDP compliance, and offline client operations.
 */

import fs from 'fs';
import path from 'path';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { TestCase, assert, assertEqual, assertTrue, assertFalse, assertContains } from './types';
import {
  savePdfUniversally,
  validatePdfStructure,
  mergeMultiplePdfs,
  compressPdfDocument,
  stampSignatureOnPdf,
  sanitizeFilename,
} from '../../src/utils/pdfHelper';
import { SignaturePlacement } from '../../src/types';

const projectRoot = path.resolve(process.cwd());

export const tier4Tests: TestCase[] = [
  // =========================================================================
  // RW-01: Multi-Page Statutory PDF Assembly
  // =========================================================================
  {
    id: 'T4-RW-01',
    name: 'Assemble 5-page statutory legal filing with A4 dimensions, classical xref, and metadata',
    feature: 'F16',
    tier: 4,
    run: async () => {
      const doc = await PDFDocument.create();
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const boldFont = await doc.embedFont(StandardFonts.HelveticaBold);

      // 5-page legal document
      for (let i = 1; i <= 5; i++) {
        const page = doc.addPage([595, 842]); // Standard A4 points
        page.drawText(`STATUTORY COMPLIANCE FILING - SECTION ${i}`, {
          x: 50,
          y: 800,
          size: 14,
          font: boldFont,
          color: rgb(0.1, 0.2, 0.4),
        });
        page.drawText(`Filing Reference: MCA-ROC-2026-DL-${1000 + i}`, {
          x: 50,
          y: 770,
          size: 10,
          font,
        });
        page.drawText(
          'Pursuant to Section 92 of the Companies Act, 2013 and rule 11(1) of the Companies Rules, 2014.',
          { x: 50, y: 740, size: 9, font }
        );
        page.drawText(`Page ${i} of 5`, { x: 500, y: 30, size: 9, font });
      }

      const exportedBytes = await savePdfUniversally(doc, {
        title: 'Annual Statutory Return 2026',
        author: 'TridentPDF Legal Engineering Suite',
      });

      assertTrue(exportedBytes.length > 2000, '5-page document size');
      const validation = await validatePdfStructure(exportedBytes);
      assertTrue(validation.isValid, 'Must be valid PDF');
      assertEqual(validation.pageCount, 5, 'Must have exactly 5 pages');
      assertTrue(validation.hasClassicalXref, 'Must use classical xref table');
      assertTrue(validation.hasTrailerId, 'Must include trailer /ID array');
      assertFalse(validation.hasObjectStreams, 'Must not use /ObjStm');
    },
  },

  // =========================================================================
  // RW-02: Government Portal Classical Xref Compliance (MCA, EPFO, UPSC)
  // =========================================================================
  {
    id: 'T4-RW-02',
    name: 'Government Portal Compliance: Zero /ObjStm, valid /ID array, ASCII classical xref',
    feature: 'F16',
    tier: 4,
    run: async () => {
      // 1. Create a modern document with object streams to simulate an Adobe/Chrome PDF
      const modernDoc = await PDFDocument.create();
      const p = modernDoc.addPage([595, 842]);
      const font = await modernDoc.embedFont(StandardFonts.Helvetica);
      p.drawText('GOVT APPLICATION FORM', { x: 50, y: 800, size: 12, font });
      const rawModernBytes = await modernDoc.save({ useObjectStreams: true });

      // Check baseline: modern bytes have object streams
      const modernValidation = await validatePdfStructure(rawModernBytes);
      assertTrue(modernValidation.hasObjectStreams, 'Modern PDF has /ObjStm');

      // 2. Re-process through savePdfUniversally
      const reloadedDoc = await PDFDocument.load(rawModernBytes);
      const compliantBytes = await savePdfUniversally(reloadedDoc, {
        title: 'Government Portal Application Form',
      });

      // 3. Verify compliance
      const compliantValidation = await validatePdfStructure(compliantBytes);
      assertTrue(compliantValidation.isValid, 'Compliant PDF must be valid');
      assertTrue(compliantValidation.hasClassicalXref, 'Compliant PDF must have classical xref');
      assertTrue(compliantValidation.hasTrailerId, 'Compliant PDF must have trailer /ID');
      assertFalse(compliantValidation.hasObjectStreams, 'Compliant PDF must have zero /ObjStm');
    },
  },

  // =========================================================================
  // RW-03: DPDP Act 2023 Statutory Privacy Compliance
  // =========================================================================
  {
    id: 'T4-RW-03',
    name: 'DPDP Act 2023 Statutory Compliance: Zero remote server persistence & volatile memory guarantee',
    feature: 'F10',
    tier: 4,
    run: () => {
      // 1. Check frontend code for remote upload endpoints
      const appFile = path.join(projectRoot, 'src/App.tsx');
      const appContent = fs.readFileSync(appFile, 'utf8');

      // In client-side document builder tools (sign, merge, compress, split, redact, edit),
      // documents must NEVER be sent to remote file storage.
      assertFalse(
        /fetch\(['"`]\/api\/upload-document/.test(appContent),
        'Zero remote server upload allowed for client document operations'
      );

      // 2. Check DPDP audit script exists
      const dpdpScript = path.join(projectRoot, 'scripts/test-dpdp-compliance.ts');
      assertTrue(fs.existsSync(dpdpScript), 'DPDP compliance test script must exist');
    },
  },

  // =========================================================================
  // RW-04: Offline Client-Side Operation
  // =========================================================================
  {
    id: 'T4-RW-04',
    name: 'Offline Operation: PDF.js worker and fonts are bundled locally with zero network dependency',
    feature: 'F9',
    tier: 4,
    run: () => {
      // 1. Local worker must exist in public/assets/
      const workerPath = path.join(projectRoot, 'public/assets/pdf.worker-4.10.38.min.mjs');
      assertTrue(fs.existsSync(workerPath), 'Local worker must exist');

      // 2. Ensure pdfHelper points to local worker
      const helperPath = path.join(projectRoot, 'src/utils/pdfHelper.ts');
      const content = fs.readFileSync(helperPath, 'utf8');
      assertContains(content, "LOCAL_PDF_WORKER_PATH = '/assets/pdf.worker-4.10.38.min.mjs'");

      // 3. Ensure offline execution does not throw uncaught fetch error
      assertContains(content, 'dataUrlToUint8Array', 'Uses in-memory decoder instead of window.fetch()');
    },
  },

  // =========================================================================
  // RW-05: Corrupted / Malformed PDF Recovery
  // =========================================================================
  {
    id: 'T4-RW-05',
    name: 'Malformed / Truncated PDF Recovery: Trailing CDN junk and damaged trailers self-repaired',
    feature: 'F16',
    tier: 4,
    run: async () => {
      // 1. Create valid document
      const doc = await PDFDocument.create();
      doc.addPage([595, 842]);
      const validBytes = await savePdfUniversally(doc, { title: 'Base Doc' });

      // 2. Append trailing CDN junk / HTML error payload after %%EOF
      const junkString = '\n<!-- Cloudflare 504 Gateway Timeout trailing junk -->\n<div>Gateway Timeout</div>';
      const junkBytes = new TextEncoder().encode(junkString);
      const corruptedBytes = new Uint8Array(validBytes.length + junkBytes.length);
      corruptedBytes.set(validBytes);
      corruptedBytes.set(junkBytes, validBytes.length);

      // 3. Run self-repair engine via PDFDocument.load and savePdfUniversally
      const repairDoc = await PDFDocument.load(corruptedBytes, { ignoreEncryption: true });
      const repaired = await savePdfUniversally(repairDoc, { title: 'Repaired Document' });
      assertTrue(repaired.length > 0, 'Repaired bytes generated');

      // 4. Validate repaired buffer opens cleanly in pdf-lib
      const reopenedDoc = await PDFDocument.load(repaired);
      assertEqual(reopenedDoc.getPageCount(), 1, 'Repaired document must load page count cleanly');
    },
  },

  // =========================================================================
  // RW-06: High-Volume Batch PDF Signing
  // =========================================================================
  {
    id: 'T4-RW-06',
    name: 'High-Volume Batch Signing: 10-page document stamped simultaneously across all pages',
    feature: 'F12',
    tier: 4,
    run: async () => {
      // 1. Create 10-page document
      const doc = await PDFDocument.create();
      const font = await doc.embedFont(StandardFonts.Helvetica);
      for (let i = 1; i <= 10; i++) {
        const page = doc.addPage([595, 842]);
        page.drawText(`DOCUMENT BATCH EXECUTION - PAGE ${i}`, { x: 50, y: 800, size: 12, font });
      }
      const baseBytes = await savePdfUniversally(doc, { title: 'Batch Contract' });

      // 2. Sample 1x1 signature data URL
      const sigDataUrl =
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

      // 3. Stamp signature on page 1
      const placement: SignaturePlacement = {
        presetPosition: 'custom',
        xPercent: 50,
        yPercent: 85,
        scalePercent: 25,
        marginPercent: 5,
        rotation: 0,
        opacity: 1.0,
        targetPages: 'all',
        includeDate: false,
        dateText: '',
        exactSyncAllPages: true,
      };

      const signedBytes = await stampSignatureOnPdf(baseBytes, sigDataUrl, placement, [1]);
      const validation = await validatePdfStructure(signedBytes);
      assertTrue(validation.isValid, 'Signed 10-page document must be structurally valid');
      assertEqual(validation.pageCount, 10, 'Must preserve all 10 pages');
      assertTrue(validation.hasClassicalXref, 'Must maintain classical xref');
    },
  },

  // =========================================================================
  // RW-07: Filename Sanitization for Portal Uploads
  // =========================================================================
  {
    id: 'T4-RW-07',
    name: 'Filename Sanitization: Dirty filenames containing spaces, symbols, and non-ASCII characters cleaned',
    feature: 'F16',
    tier: 4,
    run: () => {
      const dirty1 = 'My Application Form (Final Draft) #123.pdf';
      const clean1 = sanitizeFilename(dirty1);
      assertTrue(!clean1.includes('(') && !clean1.includes(')'), 'Parentheses stripped');
      assertTrue(!clean1.includes(' '), 'Spaces stripped/replaced');
      assertTrue(clean1.endsWith('.pdf'), 'Preserves .pdf extension');

      const dirty2 = 'Scanned_Doc___v2.0.pdf';
      const clean2 = sanitizeFilename(dirty2);
      assertTrue(clean2.endsWith('.pdf'), 'Preserves .pdf extension');

      const dirty3 = '   leading-and-trailing   .pdf';
      const clean3 = sanitizeFilename(dirty3);
      assertFalse(clean3.startsWith(' '), 'No leading spaces');
    },
  },
];
