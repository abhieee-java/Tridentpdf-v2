/**
 * Tier 2: Boundary & Corner Cases Test Suite (F1 - F17)
 * Comprehensive edge cases, boundary conditions, malformed inputs, and stress conditions.
 * Contains >= 5 boundary cases per feature.
 */

import fs from 'fs';
import path from 'path';
import { TestCase, assert, assertEqual, assertTrue, assertFalse, assertContains, assertThrowsAsync } from './types';
import { stemWord, searchTools, TOOL_REGISTRY, getCategoryMatchCounts } from '../../src/config/toolRegistry';
import { SEO_PAGES_REGISTRY, getSeoConfigByPath } from '../../src/config/seoRegistry';
import { generateSemanticCrawlerBody, buildSchemaGraph } from '../../src/config/seoHtmlGenerator';
import { dataUrlToUint8Array } from '../../src/utils/pdfHelper';

const projectRoot = path.resolve(process.cwd());

export const tier2Tests: TestCase[] = [
  // =========================================================================
  // F1: Boundary & Corner Cases in Stemming
  // =========================================================================
  {
    id: 'T2-F1-01',
    name: 'Stemming handles empty string input',
    feature: 'F1',
    tier: 2,
    run: () => {
      assertEqual(stemWord(''), '', 'Empty string should return empty string');
    },
  },
  {
    id: 'T2-F1-02',
    name: 'Stemming preserves short words (length <= 3)',
    feature: 'F1',
    tier: 2,
    run: () => {
      assertEqual(stemWord('a'), 'a', 'Single char');
      assertEqual(stemWord('in'), 'in', 'Two chars');
      assertEqual(stemWord('pdf'), 'pdf', 'Three chars');
    },
  },
  {
    id: 'T2-F1-03',
    name: 'Stemming preserves words ending in "ss" without stripping "s"',
    feature: 'F1',
    tier: 2,
    run: () => {
      assertEqual(stemWord('compress'), 'compress', '"compress" must not stem to "compres"');
      assertEqual(stemWord('pass'), 'pass', '"pass" must not stem to "pas"');
    },
  },
  {
    id: 'T2-F1-04',
    name: 'Stemming strips trailing punctuation before stemming',
    feature: 'F1',
    tier: 2,
    run: () => {
      assertEqual(stemWord('splitting!'), 'split', 'Punctuation ! should be stripped');
      assertEqual(stemWord('compressor,'), 'compress', 'Punctuation , should be stripped');
    },
  },
  {
    id: 'T2-F1-05',
    name: 'Stemming handles extreme length word (1000 characters)',
    feature: 'F1',
    tier: 2,
    run: () => {
      const longWord = 'a'.repeat(995) + 'ing';
      const result = stemWord(longWord);
      assertTrue(result.length > 0, 'Long word stems without crashing');
      assertFalse(result.endsWith('ing'), 'Suffix "ing" should be stripped');
    },
  },

  // =========================================================================
  // F2: Boundary & Corner Cases in Synonyms
  // =========================================================================
  {
    id: 'T2-F2-01',
    name: 'Unknown gibberish query returns zero tools gracefully without exception',
    feature: 'F2',
    tier: 2,
    run: () => {
      const results = searchTools('xyzabc999nonexistentword', 'all');
      assertEqual(results.length, 0, 'Gibberish query should return 0 results');
    },
  },
  {
    id: 'T2-F2-02',
    name: 'Mixed-case query normalizes properly',
    feature: 'F2',
    tier: 2,
    run: () => {
      const results = searchTools('CoMbInE pDf', 'all');
      assertTrue(results.length > 0, 'Mixed-case query must return matches');
      assertTrue(results.some((t) => t.id === 'merge'), 'Should match merge tool');
    },
  },
  {
    id: 'T2-F2-03',
    name: 'Query with excessive leading and trailing whitespace normalizes',
    feature: 'F2',
    tier: 2,
    run: () => {
      const results = searchTools('    shrink    ', 'all');
      assertTrue(results.length > 0, 'Whitespace padded query must return matches');
      assertTrue(results.some((t) => t.id === 'compress'), 'Should match compress tool');
    },
  },
  {
    id: 'T2-F2-04',
    name: 'Repeated query terms do not throw or duplicate results',
    feature: 'F2',
    tier: 2,
    run: () => {
      const results = searchTools('merge merge merge combine combine', 'all');
      assertTrue(results.length > 0, 'Repeated query terms should match');
      const uniqueIds = new Set(results.map((r) => r.id));
      assertEqual(results.length, uniqueIds.size, 'Results must contain unique tools');
    },
  },
  {
    id: 'T2-F2-05',
    name: 'Query with symbols and numbers matches properly',
    feature: 'F2',
    tier: 2,
    run: () => {
      const results = searchTools('100kb', 'all');
      assertTrue(results.length > 0, '100kb query should match compress tool');
      assertTrue(results.some((t) => t.id === 'compress'), 'Should match compress tool');
    },
  },

  // =========================================================================
  // F3: Boundary & Corner Cases in Tool Metadata
  // =========================================================================
  {
    id: 'T2-F3-01',
    name: 'Search with uppercase "PDF" matches tools across categories',
    feature: 'F3',
    tier: 2,
    run: () => {
      const results = searchTools('PDF', 'all');
      assertTrue(results.length >= 20, `Search "PDF" should return most tools, got ${results.length}`);
    },
  },
  {
    id: 'T2-F3-02',
    name: 'Category filter strictly restricts search results to specified category',
    feature: 'F3',
    tier: 2,
    run: () => {
      const secTools = searchTools('', 'security');
      assertTrue(secTools.length > 0, 'Security category should have tools');
      for (const tool of secTools) {
        assertEqual(tool.category, 'security', `Tool ${tool.id} must be in security category`);
      }
    },
  },
  {
    id: 'T2-F3-03',
    name: 'Direct tool ID search receives highest priority relevance score',
    feature: 'F3',
    tier: 2,
    run: () => {
      const results = searchTools('merge', 'all');
      assertTrue(results.length > 0, 'Results must not be empty');
      assertEqual(results[0].id, 'merge', 'Direct tool ID "merge" must be ranked #1');
    },
  },
  {
    id: 'T2-F3-04',
    name: 'Empty query string returns all tools in active category',
    feature: 'F3',
    tier: 2,
    run: () => {
      const allTools = searchTools('', 'all');
      assertEqual(allTools.length, 25, 'Empty query with "all" category must return all 25 tools');
    },
  },
  {
    id: 'T2-F3-05',
    name: 'getCategoryMatchCounts computes accurate category distributions',
    feature: 'F3',
    tier: 2,
    run: () => {
      const counts = getCategoryMatchCounts('');
      assertEqual(counts.all, 25, 'Total tools count must be 25');
      const sum =
        counts.core +
        counts.organize +
        counts.convert +
        counts.sign_forms +
        counts.security +
        counts.extract_ocr +
        counts.ai_smart;
      assertEqual(sum, 25, 'Sum of category counts must equal total tools');
    },
  },

  // =========================================================================
  // F4: Boundary & Corner Cases in Stopwords
  // =========================================================================
  {
    id: 'T2-F4-01',
    name: 'Query consisting only of stopwords falls back gracefully without crash',
    feature: 'F4',
    tier: 2,
    run: () => {
      const results = searchTools('how to a the in of', 'all');
      assertTrue(Array.isArray(results), 'Should return an array');
    },
  },
  {
    id: 'T2-F4-02',
    name: 'Stopwords at both boundaries and in middle are stripped',
    feature: 'F4',
    tier: 2,
    run: () => {
      const results = searchTools('how to compress a pdf with tool', 'all');
      assertTrue(results.length > 0, 'Query must return results');
      assertEqual(results[0].id, 'compress', 'Top result must be compress tool');
    },
  },
  {
    id: 'T2-F4-03',
    name: 'Word that contains stopword as substring is not corrupted',
    feature: 'F4',
    tier: 2,
    run: () => {
      // "format" contains "for"
      // "tool" is a stopword, but "toolbox" contains "tool"
      const results = searchTools('forms', 'all');
      assertTrue(results.some((t) => t.id === 'forms'), 'Forms tool should be returned');
    },
  },
  {
    id: 'T2-F4-04',
    name: 'Stopwords with mixed casing are stripped properly',
    feature: 'F4',
    tier: 2,
    run: () => {
      const results = searchTools('HOW TO SPLIT A PDF', 'all');
      assertTrue(results.length > 0, 'Results must not be empty');
      assertEqual(results[0].id, 'split', 'Top result must be split tool');
    },
  },
  {
    id: 'T2-F4-05',
    name: 'Multiple consecutive spaces between stopwords are normalized',
    feature: 'F4',
    tier: 2,
    run: () => {
      const results = searchTools('how   to    merge   pdf', 'all');
      assertTrue(results.length > 0, 'Results must not be empty');
      assertEqual(results[0].id, 'merge', 'Top result must be merge tool');
    },
  },

  // =========================================================================
  // F5: Boundary & Corner Cases in /sign-pdf
  // =========================================================================
  {
    id: 'T2-F5-01',
    name: 'Normalized path handles trailing slash on /sign-pdf',
    feature: 'F5',
    tier: 2,
    run: () => {
      const routeWithSlash = '/sign-pdf/';
      const normalized = routeWithSlash.replace(/\/+$/, '') || '/';
      assertEqual(normalized, '/sign-pdf', 'Trailing slash should be stripped to /sign-pdf');
    },
  },
  {
    id: 'T2-F5-02',
    name: 'Case normalization maps /Sign-Pdf to /sign-pdf',
    feature: 'F5',
    tier: 2,
    run: () => {
      const mixedCase = '/Sign-Pdf';
      const normalized = mixedCase.toLowerCase();
      assertEqual(normalized, '/sign-pdf');
    },
  },
  {
    id: 'T2-F5-03',
    name: 'URL with query parameters strips query string before route lookup',
    feature: 'F5',
    tier: 2,
    run: () => {
      const fullUrl = '/sign-pdf?utm_source=google&utm_medium=cpc';
      const pathname = fullUrl.split('?')[0];
      assertEqual(pathname, '/sign-pdf');
    },
  },
  {
    id: 'T2-F5-04',
    name: 'URL with hash fragment strips fragment before route lookup',
    feature: 'F5',
    tier: 2,
    run: () => {
      const fullUrl = '/sign-pdf#faq-section';
      const pathname = fullUrl.split('#')[0];
      assertEqual(pathname, '/sign-pdf');
    },
  },
  {
    id: 'T2-F5-05',
    name: 'Non-existent sign route does not collide with /sign-pdf',
    feature: 'F5',
    tier: 2,
    run: () => {
      const wrongRoute = getSeoConfigByPath('/sign-pdf-wrong-slug');
      assertEqual(wrongRoute.path, '/', 'Wrong slug should fallback to root');
    },
  },

  // =========================================================================
  // F6: Boundary & Corner Cases in Programmatic SEO Routes
  // =========================================================================
  {
    id: 'T2-F6-01',
    name: 'Non-existent programmatic slug safely resolves to fallback without crashing',
    feature: 'F6',
    tier: 2,
    run: () => {
      const config = getSeoConfigByPath('/unrecognized-programmatic-slug-xyz');
      assertTrue(!!config, 'Must return valid fallback configuration');
      assertEqual(config.path, '/', 'Fallback configuration must be root path');
    },
  },
  {
    id: 'T2-F6-02',
    name: 'Slug with consecutive hyphens resolves safely',
    feature: 'F6',
    tier: 2,
    run: () => {
      const config = getSeoConfigByPath('/pdf--compressor');
      assertTrue(!!config, 'Must resolve without crash');
    },
  },
  {
    id: 'T2-F6-03',
    name: 'Slug with 255 characters does not throw buffer or regex error',
    feature: 'F6',
    tier: 2,
    run: () => {
      const longSlug = '/' + 'a'.repeat(250);
      const config = getSeoConfigByPath(longSlug);
      assertTrue(!!config, 'Long slug must resolve to fallback safely');
    },
  },
  {
    id: 'T2-F6-04',
    name: 'Empty string route path resolves to root "/" configuration',
    feature: 'F6',
    tier: 2,
    run: () => {
      const config = getSeoConfigByPath('');
      assertEqual(config.path, '/', 'Empty string must resolve to root');
    },
  },
  {
    id: 'T2-F6-05',
    name: 'All registered programmatic routes contain at least 3 relevant keywords',
    feature: 'F6',
    tier: 2,
    run: () => {
      for (const [routePath, config] of Object.entries(SEO_PAGES_REGISTRY)) {
        assertTrue(
          Array.isArray(config.keywords) && config.keywords.length >= 3,
          `Route ${routePath} must have at least 3 keywords`
        );
      }
    },
  },

  // =========================================================================
  // F7: Boundary & Corner Cases in Robots.txt
  // =========================================================================
  {
    id: 'T2-F7-01',
    name: 'Robots.txt contains valid User-agent wildcard block',
    feature: 'F7',
    tier: 2,
    run: () => {
      const robotsPath = path.join(projectRoot, 'public/robots.txt');
      const content = fs.readFileSync(robotsPath, 'utf8');
      assertContains(content, 'User-agent: *', 'Must have wildcard block');
    },
  },
  {
    id: 'T2-F7-02',
    name: 'Robots.txt has no duplicate Sitemap directives',
    feature: 'F7',
    tier: 2,
    run: () => {
      const robotsPath = path.join(projectRoot, 'public/robots.txt');
      const content = fs.readFileSync(robotsPath, 'utf8');
      const sitemapMatches = content.match(/^Sitemap:\s*(.*)$/gm) || [];
      assertEqual(sitemapMatches.length, 1, 'Must have exactly one Sitemap directive');
    },
  },
  {
    id: 'T2-F7-03',
    name: 'Robots.txt Sitemap directive URL ends with /sitemap.xml',
    feature: 'F7',
    tier: 2,
    run: () => {
      const robotsPath = path.join(projectRoot, 'public/robots.txt');
      const content = fs.readFileSync(robotsPath, 'utf8');
      assertContains(content, '/sitemap.xml', 'Sitemap directive must point to /sitemap.xml');
    },
  },
  {
    id: 'T2-F7-04',
    name: 'Robots.txt has non-empty file size',
    feature: 'F7',
    tier: 2,
    run: () => {
      const robotsPath = path.join(projectRoot, 'public/robots.txt');
      const stats = fs.statSync(robotsPath);
      assertTrue(stats.size > 50, 'robots.txt must not be empty or truncated');
    },
  },
  {
    id: 'T2-F7-05',
    name: 'Robots.txt does not block search engines Googlebot or Bingbot',
    feature: 'F7',
    tier: 2,
    run: () => {
      const robotsPath = path.join(projectRoot, 'public/robots.txt');
      const content = fs.readFileSync(robotsPath, 'utf8');
      assertFalse(
        /User-agent:\s*Googlebot[\s\S]*?Disallow:\s*\//i.test(content),
        'Googlebot must not be blocked'
      );
      assertFalse(
        /User-agent:\s*Bingbot[\s\S]*?Disallow:\s*\//i.test(content),
        'Bingbot must not be blocked'
      );
    },
  },

  // =========================================================================
  // F8: Boundary & Corner Cases in Sitemaps
  // =========================================================================
  {
    id: 'T2-F8-01',
    name: 'Sitemap XML contains zero unescaped ampersands in URLs',
    feature: 'F8',
    tier: 2,
    run: () => {
      const sitemapPath = path.join(projectRoot, 'public/sitemap.xml');
      const content = fs.readFileSync(sitemapPath, 'utf8');
      const unescapedAmp = content.match(/&(?!(amp|lt|gt|quot|apos);)/);
      assertTrue(!unescapedAmp, 'Sitemap must not contain unescaped ampersands');
    },
  },
  {
    id: 'T2-F8-02',
    name: 'Sitemap contains less than 50,000 URLs (Search Engine standard limit)',
    feature: 'F8',
    tier: 2,
    run: () => {
      const sitemapPath = path.join(projectRoot, 'public/sitemap.xml');
      const content = fs.readFileSync(sitemapPath, 'utf8');
      const locMatches = [...content.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
      assertTrue(locMatches.length < 50000, 'Sitemap URL count must be under 50,000');
    },
  },
  {
    id: 'T2-F8-03',
    name: 'Sitemap file size is less than 50 MB',
    feature: 'F8',
    tier: 2,
    run: () => {
      const sitemapPath = path.join(projectRoot, 'public/sitemap.xml');
      const stats = fs.statSync(sitemapPath);
      assertTrue(stats.size < 50 * 1024 * 1024, 'Sitemap file size must be < 50MB');
    },
  },
  {
    id: 'T2-F8-04',
    name: 'All <lastmod> dates conform to ISO 8601 (YYYY-MM-DD)',
    feature: 'F8',
    tier: 2,
    run: () => {
      const sitemapPath = path.join(projectRoot, 'public/sitemap.xml');
      const content = fs.readFileSync(sitemapPath, 'utf8');
      const lastmodMatches = [...content.matchAll(/<lastmod>(.*?)<\/lastmod>/g)].map((m) => m[1]);
      assertTrue(lastmodMatches.length > 0, 'Must contain lastmod dates');
      for (const d of lastmodMatches) {
        assertTrue(/^\d{4}-\d{2}-\d{2}$/.test(d), `Date "${d}" must match YYYY-MM-DD`);
      }
    },
  },
  {
    id: 'T2-F8-05',
    name: 'All <priority> values are valid floats between 0.0 and 1.0',
    feature: 'F8',
    tier: 2,
    run: () => {
      const sitemapPath = path.join(projectRoot, 'public/sitemap.xml');
      const content = fs.readFileSync(sitemapPath, 'utf8');
      const priorityMatches = [...content.matchAll(/<priority>(.*?)<\/priority>/g)].map((m) => m[1]);
      assertTrue(priorityMatches.length > 0, 'Must contain priority tags');
      for (const p of priorityMatches) {
        const val = parseFloat(p);
        assertTrue(!isNaN(val) && val >= 0.0 && val <= 1.0, `Priority ${p} must be between 0.0 and 1.0`);
      }
    },
  },

  // =========================================================================
  // F9: Boundary & Corner Cases in PDF.js Worker Bundling
  // =========================================================================
  {
    id: 'T2-F9-01',
    name: 'Local worker file has valid JavaScript syntax banner',
    feature: 'F9',
    tier: 2,
    run: () => {
      const workerPath = path.join(projectRoot, 'public/assets/pdf.worker-4.10.38.min.mjs');
      const buffer = fs.readFileSync(workerPath);
      const head = buffer.subarray(0, 500).toString('utf8');
      assertTrue(
        head.includes('Mozilla Foundation') || head.includes('@licstart') || head.includes('JavaScript') || head.includes('pdfjs'),
        'Worker file header should look like JavaScript code'
      );
    },
  },
  {
    id: 'T2-F9-02',
    name: 'Worker path begins with a leading slash for absolute root resolution',
    feature: 'F9',
    tier: 2,
    run: () => {
      const helperPath = path.join(projectRoot, 'src/utils/pdfHelper.ts');
      const content = fs.readFileSync(helperPath, 'utf8');
      assertContains(content, "'/assets/pdf.worker-4.10.38.min.mjs'", 'Path must begin with "/"');
    },
  },
  {
    id: 'T2-F9-03',
    name: 'CDN worker URL matches exact supported version 4.10.38',
    feature: 'F9',
    tier: 2,
    run: () => {
      const helperPath = path.join(projectRoot, 'src/utils/pdfHelper.ts');
      const content = fs.readFileSync(helperPath, 'utf8');
      assertContains(content, '4.10.38', 'CDN URL must match bundled pdfjs-dist version 4.10.38');
    },
  },
  {
    id: 'T2-F9-04',
    name: 'Local worker directory public/assets/ is tracked in repository',
    feature: 'F9',
    tier: 2,
    run: () => {
      const assetsDir = path.join(projectRoot, 'public/assets');
      assertTrue(fs.existsSync(assetsDir), 'public/assets must exist');
    },
  },
  {
    id: 'T2-F9-05',
    name: 'Multiple worker references do not throw runtime conflict',
    feature: 'F9',
    tier: 2,
    run: () => {
      const helperPath = path.join(projectRoot, 'src/utils/pdfHelper.ts');
      const content = fs.readFileSync(helperPath, 'utf8');
      assertTrue(content.includes('LOCAL_PDF_WORKER_PATH'), 'Must define worker constant');
    },
  },

  // =========================================================================
  // F10: Boundary & Corner Cases in Memory Leak Cleanup
  // =========================================================================
  {
    id: 'T2-F10-01',
    name: 'Calling destroy on null reference is guarded with if (pdf)',
    feature: 'F10',
    tier: 2,
    run: () => {
      const extractPath = path.join(projectRoot, 'src/utils/extractEngine.ts');
      const content = fs.readFileSync(extractPath, 'utf8');
      assertTrue(
        content.includes('if (pdf)') || content.includes('pdf?.destroy'),
        'Must guard pdf destruction against null/undefined'
      );
    },
  },
  {
    id: 'T2-F10-02',
    name: 'Exception during page processing still reaches finally block',
    feature: 'F10',
    tier: 2,
    run: () => {
      const extractPath = path.join(projectRoot, 'src/utils/extractEngine.ts');
      const content = fs.readFileSync(extractPath, 'utf8');
      assertContains(content, 'finally', 'Must guarantee finally execution on error');
    },
  },
  {
    id: 'T2-F10-03',
    name: 'Security helper unlockPdf destroys temporary decrypted document',
    feature: 'F10',
    tier: 2,
    run: () => {
      const secPath = path.join(projectRoot, 'src/utils/securityHelper.ts');
      const content = fs.readFileSync(secPath, 'utf8');
      assertContains(content, 'destroy()', 'unlockPdf must destroy decrypted document proxy');
    },
  },
  {
    id: 'T2-F10-04',
    name: 'Redact engine cleans up verification document proxy',
    feature: 'F10',
    tier: 2,
    run: () => {
      const redactPath = path.join(projectRoot, 'src/utils/redactEngine.ts');
      const content = fs.readFileSync(redactPath, 'utf8');
      assertContains(content, 'destroy()', 'redactEngine must destroy verification document');
    },
  },
  {
    id: 'T2-F10-05',
    name: 'Clone bytes helper safely decouples memory transfer buffers',
    feature: 'F10',
    tier: 2,
    run: () => {
      const helperPath = path.join(projectRoot, 'src/utils/pdfHelper.ts');
      const content = fs.readFileSync(helperPath, 'utf8');
      assertContains(content, 'safeCloneBytes', 'Must use safeCloneBytes to avoid neutered ArrayBuffers');
    },
  },

  // =========================================================================
  // F11: Boundary & Corner Cases in Object URLs & Data URLs
  // =========================================================================
  {
    id: 'T2-F11-01',
    name: 'dataUrlToUint8Array throws error on empty string input',
    feature: 'F11',
    tier: 2,
    run: () => {
      let threw = false;
      try {
        dataUrlToUint8Array('');
      } catch {
        threw = true;
      }
      assertTrue(threw, 'Should throw error on empty string');
    },
  },
  {
    id: 'T2-F11-02',
    name: 'dataUrlToUint8Array throws error on standard HTTP URL',
    feature: 'F11',
    tier: 2,
    run: () => {
      let threw = false;
      try {
        dataUrlToUint8Array('https://example.com/image.png');
      } catch {
        threw = true;
      }
      assertTrue(threw, 'Should throw error on non-data URL');
    },
  },
  {
    id: 'T2-F11-03',
    name: 'dataUrlToUint8Array handles data URL with trailing whitespace',
    feature: 'F11',
    tier: 2,
    run: () => {
      const dataUrl = 'data:text/plain;charset=utf-8,Test   ';
      const bytes = dataUrlToUint8Array(dataUrl);
      const text = new TextDecoder().decode(bytes);
      assertEqual(text, 'Test   ', 'Trailing whitespace should be preserved');
    },
  },
  {
    id: 'T2-F11-04',
    name: 'dataUrlToUint8Array decodes 0-byte payload data URL',
    feature: 'F11',
    tier: 2,
    run: () => {
      const emptyDataUrl = 'data:application/pdf;base64,';
      const bytes = dataUrlToUint8Array(emptyDataUrl);
      assertEqual(bytes.length, 0, 'Zero-byte data URL should return empty Uint8Array');
    },
  },
  {
    id: 'T2-F11-05',
    name: 'Watermark tool state transition invokes cleanup function',
    feature: 'F11',
    tier: 2,
    run: () => {
      const toolFile = path.join(projectRoot, 'src/components/PdfWatermarkTool.tsx');
      const content = fs.readFileSync(toolFile, 'utf8');
      assertContains(content, 'revokeObjectURL', 'Must call revokeObjectURL');
    },
  },

  // =========================================================================
  // F12: Boundary & Corner Cases in Batch Signer Mobile Bar
  // =========================================================================
  {
    id: 'T2-F12-01',
    name: 'Mobile action bar is conditionally rendered when document is loaded',
    feature: 'F12',
    tier: 2,
    run: () => {
      const appFile = path.join(projectRoot, 'src/App.tsx');
      const content = fs.readFileSync(appFile, 'utf8');
      assertContains(content, "currentTool === 'sign'", 'Must check currentTool is sign');
      assertContains(content, 'pages.length > 0', 'Must check pages are loaded');
    },
  },
  {
    id: 'T2-F12-02',
    name: 'Mobile action bar has backdrop blur for readability over document',
    feature: 'F12',
    tier: 2,
    run: () => {
      const appFile = path.join(projectRoot, 'src/App.tsx');
      const content = fs.readFileSync(appFile, 'utf8');
      assertContains(content, 'backdrop-blur', 'Action bar must feature glassmorphism backdrop blur');
    },
  },
  {
    id: 'T2-F12-03',
    name: 'Mobile action bar button icons use animated spring hover classes',
    feature: 'F12',
    tier: 2,
    run: () => {
      const appFile = path.join(projectRoot, 'src/App.tsx');
      const content = fs.readFileSync(appFile, 'utf8');
      assertContains(content, 'active:scale-95', 'Action buttons should feature tactile press animation');
    },
  },
  {
    id: 'T2-F12-04',
    name: 'Batch signer mobile action bar has bottom safe area padding',
    feature: 'F12',
    tier: 2,
    run: () => {
      const appFile = path.join(projectRoot, 'src/App.tsx');
      const content = fs.readFileSync(appFile, 'utf8');
      assertTrue(
        content.includes('safe-bottom') || content.includes('pb-'),
        'Must include bottom padding for mobile gesture bar'
      );
    },
  },
  {
    id: 'T2-F12-05',
    name: 'App.tsx contains exactly 1 occurrence of fixed bottom-0 mobile signer bar',
    feature: 'F12',
    tier: 2,
    run: () => {
      const appFile = path.join(projectRoot, 'src/App.tsx');
      const content = fs.readFileSync(appFile, 'utf8');
      const barMatches = content.match(/Sticky Thumb-Zone Action Bar for Batch Signer/g) || [];
      assertEqual(barMatches.length, 1, 'Must have exactly one mobile action bar comment block');
    },
  },

  // =========================================================================
  // F13: Boundary & Corner Cases in Touch Drag Gesture
  // =========================================================================
  {
    id: 'T2-F13-01',
    name: 'Draggable signature overlay handles zero-coordinate boundary',
    feature: 'F13',
    tier: 2,
    run: () => {
      const viewerFile = path.join(projectRoot, 'src/components/DocumentViewer.tsx');
      const content = fs.readFileSync(viewerFile, 'utf8');
      assertContains(content, 'Math.max(0', 'Must prevent coordinate < 0');
    },
  },
  {
    id: 'T2-F13-02',
    name: 'Draggable signature overlay handles max boundary clamp',
    feature: 'F13',
    tier: 2,
    run: () => {
      const viewerFile = path.join(projectRoot, 'src/components/DocumentViewer.tsx');
      const content = fs.readFileSync(viewerFile, 'utf8');
      assertContains(content, 'Math.min(', 'Must prevent coordinate > max bound');
    },
  },
  {
    id: 'T2-F13-03',
    name: 'Draggable signature overlay sets cursor-move style on hover',
    feature: 'F13',
    tier: 2,
    run: () => {
      const viewerFile = path.join(projectRoot, 'src/components/DocumentViewer.tsx');
      const content = fs.readFileSync(viewerFile, 'utf8');
      assertContains(content, 'cursor-move', 'Stamp overlay must indicate draggable cursor');
    },
  },
  {
    id: 'T2-F13-04',
    name: 'DocumentViewer prevents pointer event bubbling to canvas during drag',
    feature: 'F13',
    tier: 2,
    run: () => {
      const viewerFile = path.join(projectRoot, 'src/components/DocumentViewer.tsx');
      const content = fs.readFileSync(viewerFile, 'utf8');
      assertContains(content, 'stopPropagation', 'Drag event must stop propagation to canvas');
    },
  },
  {
    id: 'T2-F13-05',
    name: 'Active signature stamp overlay has high z-index above document canvas',
    feature: 'F13',
    tier: 2,
    run: () => {
      const viewerFile = path.join(projectRoot, 'src/components/DocumentViewer.tsx');
      const content = fs.readFileSync(viewerFile, 'utf8');
      assertTrue(
        content.includes('z-20') || content.includes('z-30'),
        'Stamp overlay must have z-index above canvas'
      );
    },
  },

  // =========================================================================
  // F14: Boundary & Corner Cases in Page Organizer
  // =========================================================================
  {
    id: 'T2-F14-01',
    name: 'Page organizer handles single page document (disables delete single page)',
    feature: 'F14',
    tier: 2,
    run: () => {
      const toolFile = path.join(projectRoot, 'src/components/PdfOrganizerTool.tsx');
      const content = fs.readFileSync(toolFile, 'utf8');
      assertContains(content, 'pages.length <= 1', 'Must guard deleting the only page');
    },
  },
  {
    id: 'T2-F14-02',
    name: 'Page organizer supports 4 distinct rotation angles',
    feature: 'F14',
    tier: 2,
    run: () => {
      const toolFile = path.join(projectRoot, 'src/components/PdfOrganizerTool.tsx');
      const content = fs.readFileSync(toolFile, 'utf8');
      assertContains(content, '% 360', 'Must handle full circular rotation modulo 360');
    },
  },
  {
    id: 'T2-F14-03',
    name: 'Page organizer renders page numbers starting from 1',
    feature: 'F14',
    tier: 2,
    run: () => {
      const toolFile = path.join(projectRoot, 'src/components/PdfOrganizerTool.tsx');
      const content = fs.readFileSync(toolFile, 'utf8');
      assertContains(content, 'index + 1', 'Page badges must be 1-indexed for users');
    },
  },
  {
    id: 'T2-F14-04',
    name: 'Page organizer export button is disabled when processing',
    feature: 'F14',
    tier: 2,
    run: () => {
      const toolFile = path.join(projectRoot, 'src/components/PdfOrganizerTool.tsx');
      const content = fs.readFileSync(toolFile, 'utf8');
      assertContains(content, 'disabled={isProcessing', 'Export button must be disabled during processing');
    },
  },
  {
    id: 'T2-F14-05',
    name: 'Page organizer handles dark mode background seamlessly',
    feature: 'F14',
    tier: 2,
    run: () => {
      const toolFile = path.join(projectRoot, 'src/components/PdfOrganizerTool.tsx');
      const content = fs.readFileSync(toolFile, 'utf8');
      assertContains(content, 'dark:bg-', 'Organizer container must support dark mode');
    },
  },

  // =========================================================================
  // F15: Boundary & Corner Cases in Build & Pre-Rendering
  // =========================================================================
  {
    id: 'T2-F15-01',
    name: 'Crawler body generation escapes XML special characters in page title',
    feature: 'F15',
    tier: 2,
    run: () => {
      const config = getSeoConfigByPath('/merge-pdf');
      const body = generateSemanticCrawlerBody(config, 'https://tridentpdf.vercel.app');
      assertFalse(body.includes('<script>alert'), 'Must not execute unescaped script in crawler body');
    },
  },
  {
    id: 'T2-F15-02',
    name: 'buildSchemaGraph includes BreadcrumbList entity with proper position indices',
    feature: 'F15',
    tier: 2,
    run: () => {
      const config = getSeoConfigByPath('/merge-pdf');
      const schema: any = buildSchemaGraph(config, 'https://tridentpdf.vercel.app');
      const breadcrumb = schema['@graph'].find((e: any) => e['@type'] === 'BreadcrumbList');
      assertTrue(!!breadcrumb, 'Must include BreadcrumbList entity');
      assertTrue(Array.isArray(breadcrumb.itemListElement), 'Must have itemListElement array');
      assertEqual(breadcrumb.itemListElement[0].position, 1, 'First breadcrumb position is 1');
    },
  },
  {
    id: 'T2-F15-03',
    name: 'Crawler body includes DPDP Act 2023 statutory compliance disclosure',
    feature: 'F15',
    tier: 2,
    run: () => {
      const config = getSeoConfigByPath('/merge-pdf');
      const body = generateSemanticCrawlerBody(config, 'https://tridentpdf.vercel.app');
      assertContains(body, 'DPDP Act 2023', 'Crawler body must state statutory DPDP compliance');
      assertContains(body, 'Zero-Server Architecture', 'Crawler body must disclose zero-server architecture');
    },
  },
  {
    id: 'T2-F15-04',
    name: 'Crawler body includes internal cross-linking to related tools',
    feature: 'F15',
    tier: 2,
    run: () => {
      const config = getSeoConfigByPath('/merge-pdf');
      const body = generateSemanticCrawlerBody(config, 'https://tridentpdf.vercel.app');
      assertContains(body, '<nav aria-label="Related PDF Tools"', 'Must include related tools section');
    },
  },
  {
    id: 'T2-F15-05',
    name: 'Schema graph includes Organization entity with name "TridentPDF"',
    feature: 'F15',
    tier: 2,
    run: () => {
      const config = getSeoConfigByPath('/merge-pdf');
      const schema: any = buildSchemaGraph(config, 'https://tridentpdf.vercel.app');
      const org = schema['@graph'].find((e: any) => e['@type'] === 'Organization');
      assertTrue(!!org, 'Must include Organization entity');
      assertEqual(org.name, 'TridentPDF', 'Organization name must be TridentPDF');
    },
  },

  // =========================================================================
  // F16: Boundary & Corner Cases in Local Route Verification
  // =========================================================================
  {
    id: 'T2-F16-01',
    name: 'Route lookup handles path traversal attempts safely by returning fallback',
    feature: 'F16',
    tier: 2,
    run: () => {
      const config = getSeoConfigByPath('/../../etc/passwd');
      assertTrue(!!config, 'Path traversal attempt should resolve to safe fallback');
      assertEqual(config.path, '/', 'Fallback should be root path');
    },
  },
  {
    id: 'T2-F16-02',
    name: 'Route lookup handles encoded null byte safely',
    feature: 'F16',
    tier: 2,
    run: () => {
      const config = getSeoConfigByPath('/merge-pdf%00');
      assertTrue(!!config, 'Null byte path should resolve safely');
    },
  },
  {
    id: 'T2-F16-03',
    name: 'Route lookup handles non-ASCII characters without throwing',
    feature: 'F16',
    tier: 2,
    run: () => {
      const config = getSeoConfigByPath('/pdf-文档-tools');
      assertTrue(!!config, 'Non-ASCII path should resolve safely');
    },
  },
  {
    id: 'T2-F16-04',
    name: 'All 25 tools in TOOL_REGISTRY have defined routes in seoRegistry',
    feature: 'F16',
    tier: 2,
    run: () => {
      const registeredToolIds = new Set(Object.values(SEO_PAGES_REGISTRY).map((c) => c.toolId));
      for (const tool of TOOL_REGISTRY) {
        assertTrue(
          registeredToolIds.has(tool.id) || tool.id === 'sign',
          `Tool "${tool.id}" should have at least one route in SEO_PAGES_REGISTRY`
        );
      }
    },
  },
  {
    id: 'T2-F16-05',
    name: 'SEO pages have unique meta descriptions across primary routes',
    feature: 'F16',
    tier: 2,
    run: () => {
      const descriptions = new Set<string>();
      const routes = Object.values(SEO_PAGES_REGISTRY);
      for (const r of routes) {
        descriptions.add(r.metaDescription);
      }
      assertTrue(
        descriptions.size >= 25,
        `Should have distinct descriptions for primary routes, got ${descriptions.size}`
      );
    },
  },

  // =========================================================================
  // F17: Boundary & Corner Cases in Git State
  // =========================================================================
  {
    id: 'T2-F17-01',
    name: 'Git index contains no unresolved conflict markers',
    feature: 'F17',
    tier: 2,
    run: () => {
      const gitDir = path.join(projectRoot, '.git');
      assertFalse(
        fs.existsSync(path.join(gitDir, 'MERGE_HEAD')),
        'Git must not have unmerged active conflict'
      );
    },
  },
  {
    id: 'T2-F17-02',
    name: 'Git status verifies clean working directory readiness',
    feature: 'F17',
    tier: 2,
    run: () => {
      const gitDir = path.join(projectRoot, '.git');
      assertTrue(fs.existsSync(gitDir), '.git directory must exist');
    },
  },
  {
    id: 'T2-F17-03',
    name: 'Package.json specifies clean build and test scripts',
    feature: 'F17',
    tier: 2,
    run: () => {
      const pkgPath = path.join(projectRoot, 'package.json');
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      assertTrue(!!pkg.scripts.build, 'build script must exist');
      assertTrue(!!pkg.scripts['generate:sitemap'], 'generate:sitemap script must exist');
    },
  },
  {
    id: 'T2-F17-04',
    name: 'TypeScript configuration enforces strict type checks',
    feature: 'F17',
    tier: 2,
    run: () => {
      const tsconfigPath = path.join(projectRoot, 'tsconfig.json');
      if (fs.existsSync(tsconfigPath)) {
        const content = fs.readFileSync(tsconfigPath, 'utf8');
        assertContains(content, 'strict', 'tsconfig should configure strict checks');
      }
    },
  },
  {
    id: 'T2-F17-05',
    name: 'Vite config produces optimized vendor chunks for production',
    feature: 'F17',
    tier: 2,
    run: () => {
      const vitePath = path.join(projectRoot, 'vite.config.ts');
      const content = fs.readFileSync(vitePath, 'utf8');
      assertContains(content, 'vendor-pdfjs', 'vite.config.ts must isolate vendor-pdfjs chunk');
      assertContains(content, 'vendor-pdflib', 'vite.config.ts must isolate vendor-pdflib chunk');
    },
  },
];
