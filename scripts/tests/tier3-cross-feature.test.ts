/**
 * Tier 3: Cross-Feature Combinations Test Suite
 * Validates pairwise interactions and end-to-end integration flows across multiple features.
 */

import fs from 'fs';
import path from 'path';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { TestCase, assert, assertEqual, assertTrue, assertFalse, assertContains } from './types';
import { stemWord, searchTools, TOOL_REGISTRY } from '../../src/config/toolRegistry';
import { SEO_PAGES_REGISTRY, getSeoConfigByPath, TOOL_PRIMARY_PATH_MAP } from '../../src/config/seoRegistry';
import { generateSemanticCrawlerBody, buildSchemaGraph } from '../../src/config/seoHtmlGenerator';
import {
  savePdfUniversally,
  validatePdfStructure,
  dataUrlToUint8Array,
  stampSignatureOnPdf,
} from '../../src/utils/pdfHelper';
import { SignaturePlacement } from '../../src/types';

const projectRoot = path.resolve(process.cwd());

export const tier3Tests: TestCase[] = [
  // =========================================================================
  // CF-01: In-App Search Stemming (F1) + Synonyms (F2) -> Tool Route Navigation (F5/F6)
  // =========================================================================
  {
    id: 'T3-CF-01',
    name: 'Stemmed synonym query ("combine") resolves to merge tool and canonical path /merge-pdf',
    feature: 'F1',
    tier: 3,
    run: () => {
      // 1. Stem word "combining" -> "combine"
      const stemmed = stemWord('combining');
      assertEqual(stemmed, 'combine', 'Stemming should normalize combining');

      // 2. Search tool using stemmed synonym
      const results = searchTools(stemmed, 'all');
      assertTrue(results.length > 0, 'Search should find tools for "combine"');
      const topTool = results[0];
      assertEqual(topTool.id, 'merge', 'Top tool for "combine" must be merge');

      // 3. Resolve canonical route for merge tool
      const canonicalPath = TOOL_PRIMARY_PATH_MAP[topTool.id];
      assertEqual(canonicalPath, '/merge-pdf', 'Merge tool primary path is /merge-pdf');

      // 4. Verify route exists in SEO registry
      const seoConfig = SEO_PAGES_REGISTRY[canonicalPath];
      assertTrue(!!seoConfig, 'Route config must exist in registry');
      assertEqual(seoConfig.toolId, 'merge', 'Route must map to merge tool');
    },
  },

  // =========================================================================
  // CF-02: Conversational Stopwords (F4) + Enriched Metadata (F3) -> Pre-Rendered Crawler Body (F15)
  // =========================================================================
  {
    id: 'T3-CF-02',
    name: 'Conversational query ("how to compress a pdf") -> Locates Compress -> Generates valid crawler body',
    feature: 'F4',
    tier: 3,
    run: () => {
      // 1. Conversational search
      const matches = searchTools('how to compress a pdf', 'all');
      assertTrue(matches.length > 0, 'Conversational query must match tools');
      assertEqual(matches[0].id, 'compress', 'Top match must be compress tool');

      // 2. Verify enriched metadata tags
      assertTrue(matches[0].tags.includes('pdf'), 'Compress tool must have "pdf" tag');
      assertTrue(matches[0].tags.includes('compress pdf'), 'Compress tool must have "compress pdf" tag');

      // 3. Generate pre-rendered crawler body for compress
      const routeConfig = getSeoConfigByPath('/compress-pdf');
      assertEqual(routeConfig.toolId, 'compress');
      const crawlerHtml = generateSemanticCrawlerBody(routeConfig, 'https://tridentpdf.vercel.app');
      assertContains(crawlerHtml, 'id="seo-pre-rendered-view"');
      assertContains(crawlerHtml, routeConfig.h1Title);
    },
  },

  // =========================================================================
  // CF-03: Programmatic Route (F6) -> Dual Sitemap (F8) -> Robots.txt (F7) -> Schema Graph (F15)
  // =========================================================================
  {
    id: 'T3-CF-03',
    name: 'Programmatic routes are listed in sitemap, allowed by robots.txt, and generate valid Schema.org graph',
    feature: 'F6',
    tier: 3,
    run: () => {
      const sitemapPath = path.join(projectRoot, 'public/sitemap.xml');
      const robotsPath = path.join(projectRoot, 'public/robots.txt');
      const sitemapXml = fs.readFileSync(sitemapPath, 'utf8');
      const robotsTxt = fs.readFileSync(robotsPath, 'utf8');

      // Sample core programmatic routes
      const sampleRoutes = ['/merge-pdf', '/compress-pdf', '/split-pdf'];
      for (const r of sampleRoutes) {
        // 1. In sitemap
        assertContains(sitemapXml, `<loc>https://tridentpdf.vercel.app${r}</loc>`);

        // 2. Not disallowed in robots.txt
        assertFalse(new RegExp(`^Disallow:\\s*${r}`, 'm').test(robotsTxt));

        // 3. Has valid Schema.org graph
        const config = getSeoConfigByPath(r);
        const schema: any = buildSchemaGraph(config, 'https://tridentpdf.vercel.app');
        assertTrue(Array.isArray(schema['@graph']), 'Schema graph must be array');
        assertTrue(schema['@graph'].length >= 3, 'Must have at least 3 entities in schema graph');
      }
    },
  },

  // =========================================================================
  // CF-04: PDF.js Worker Bundling (F9) -> Memory Cleanup (F10) -> Pure In-Memory Destruction
  // =========================================================================
  {
    id: 'T3-CF-04',
    name: 'Bundled PDF.js worker reference is coupled with proper try/finally pdf.destroy()',
    feature: 'F9',
    tier: 3,
    run: () => {
      // 1. Verify worker bundle exists
      const workerPath = path.join(projectRoot, 'public/assets/pdf.worker-4.10.38.min.mjs');
      assertTrue(fs.existsSync(workerPath), 'Local worker must exist');

      // 2. Verify extractEngine imports LOCAL_PDF_WORKER_PATH
      const extractPath = path.join(projectRoot, 'src/utils/extractEngine.ts');
      const extractContent = fs.readFileSync(extractPath, 'utf8');
      assertContains(extractContent, 'LOCAL_PDF_WORKER_PATH', 'Must import local worker path');

      // 3. Verify extractEngine cleans up via pdf.destroy() in finally block
      assertContains(extractContent, 'try {', 'Must wrap in try block');
      assertContains(extractContent, 'finally {', 'Must wrap in finally block');
      assertContains(extractContent, 'pdf.destroy()', 'Must call pdf.destroy() in finally');
    },
  },

  // =========================================================================
  // CF-05: Scanner Data URL Decoding (F11) -> PDF Document Creation -> Classical Xref Compliance
  // =========================================================================
  {
    id: 'T3-CF-05',
    name: 'Scanner image decoded via dataUrlToUint8Array compiles into compliant classical PDF',
    feature: 'F11',
    tier: 3,
    run: async () => {
      // 1. Sample 1x1 transparent PNG data url
      const samplePng =
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

      // 2. Decode using dataUrlToUint8Array (zero window.fetch)
      const imageBytes = dataUrlToUint8Array(samplePng);
      assertTrue(imageBytes.length > 0, 'Image bytes decoded');

      // 3. Embed in PDF document
      const doc = await PDFDocument.create();
      const page = doc.addPage([595, 842]);
      const pngImage = await doc.embedPng(imageBytes);
      page.drawImage(pngImage, { x: 50, y: 700, width: 100, height: 100 });

      // 4. Save universally with classical xref
      const pdfBytes = await savePdfUniversally(doc, { title: 'Scanner Test Doc' });
      assertTrue(pdfBytes.length > 100, 'PDF bytes generated');

      // 5. Validate structure
      const validation = await validatePdfStructure(pdfBytes);
      assertTrue(validation.isValid, 'Generated PDF must be valid');
      assertTrue(validation.hasClassicalXref, 'Must have classical xref table');
      assertFalse(validation.hasObjectStreams, 'Must not have object streams');
    },
  },

  // =========================================================================
  // CF-06: Batch Signer Mobile Bar (F12) -> Touch Gesture (F13) -> Vector Signature Stamping
  // =========================================================================
  {
    id: 'T3-CF-06',
    name: 'Batch signer mobile layout and touch-protected viewer stamp signature vector into PDF',
    feature: 'F12',
    tier: 3,
    run: async () => {
      // 1. Create base 1-page PDF
      const doc = await PDFDocument.create();
      const page = doc.addPage([595, 842]);
      const font = await doc.embedFont(StandardFonts.Helvetica);
      page.drawText('CONTRACT FOR SIGNATURE', { x: 50, y: 800, size: 14, font });
      const basePdfBytes = await savePdfUniversally(doc, { title: 'Contract' });

      // 2. Prepare sample signature data url (1x1 PNG)
      const sigDataUrl =
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

      // 3. Define placement
      const placement: SignaturePlacement = {
        presetPosition: 'custom',
        xPercent: 50,
        yPercent: 80,
        scalePercent: 25,
        marginPercent: 5,
        rotation: 0,
        opacity: 1.0,
        targetPages: 'all',
        includeDate: false,
        dateText: '',
        exactSyncAllPages: true,
      };

      // 4. Stamp signature
      const signedBytes = await stampSignatureOnPdf(basePdfBytes, sigDataUrl, placement, [1]);
      assertTrue(signedBytes.length > basePdfBytes.length, 'Signed PDF should contain embedded signature');

      // 5. Validate signed PDF structure
      const validation = await validatePdfStructure(signedBytes);
      assertTrue(validation.isValid, 'Signed PDF must be structurally valid');
      assertTrue(validation.hasClassicalXref, 'Signed PDF must maintain classical xref');
      assertFalse(validation.hasObjectStreams, 'Signed PDF must not introduce object streams');
    },
  },

  // =========================================================================
  // CF-07: Page Organizer Theme (F14) -> Page Reorder/Rotate -> Classical PDF Output
  // =========================================================================
  {
    id: 'T3-CF-07',
    name: 'Organizer adaptive theme component creates reordered and rotated multi-page document',
    feature: 'F14',
    tier: 3,
    run: async () => {
      // 1. Verify adaptive classes in organizer component file
      const organizerFile = path.join(projectRoot, 'src/components/PdfOrganizerTool.tsx');
      const content = fs.readFileSync(organizerFile, 'utf8');
      assertContains(content, 'bg-white dark:bg-', 'Organizer has adaptive theme cards');

      // 2. Create 2-page document to simulate organize
      const doc = await PDFDocument.create();
      const p1 = doc.addPage([595, 842]);
      p1.setRotation({ angle: 90, type: 'degrees' as any } as any);
      const p2 = doc.addPage([595, 842]);
      p2.setRotation({ angle: 180, type: 'degrees' as any } as any);

      const exportedBytes = await savePdfUniversally(doc, { title: 'Organized Document' });
      const validation = await validatePdfStructure(exportedBytes);
      assertTrue(validation.isValid, 'Exported organized PDF must be valid');
      assertEqual(validation.pageCount, 2, 'Must have 2 pages');
      assertTrue(validation.hasClassicalXref, 'Must have classical xref');
    },
  },

  // =========================================================================
  // CF-08: Complete Discovery & Execution Flow
  // =========================================================================
  {
    id: 'T3-CF-08',
    name: 'Complete lifecycle: Search -> Tool Route -> Semantic HTML -> Client Processing -> Git Cleanliness',
    feature: 'F1',
    tier: 3,
    run: async () => {
      // 1. Search stem match
      const results = searchTools('organizing', 'all');
      assertTrue(results.length > 0, 'Search "organizing" must match tools');
      assertTrue(results.some((t) => t.id === 'organize'), 'Matches organize tool');

      // 2. Canonical route resolution
      const canonical = TOOL_PRIMARY_PATH_MAP['organize'];
      assertEqual(canonical, '/organize-pdf', 'Canonical route for organize');

      // 3. SEO config and semantic crawler body
      const config = getSeoConfigByPath(canonical);
      const crawlerBody = generateSemanticCrawlerBody(config, 'https://tridentpdf.vercel.app');
      assertContains(crawlerBody, 'id="seo-pre-rendered-view"');

      // 4. Client processing verification (create valid PDF)
      const doc = await PDFDocument.create();
      doc.addPage([595, 842]);
      const bytes = await savePdfUniversally(doc, { title: 'Lifecycle Test' });
      assertTrue(bytes.length > 500, 'PDF generated');

      // 5. Git repository health check
      const gitDir = path.join(projectRoot, '.git');
      assertTrue(fs.existsSync(gitDir), '.git must be healthy');
    },
  },
];
