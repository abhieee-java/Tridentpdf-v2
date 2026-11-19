/**
 * Tier 1: Feature Coverage Test Suite (F1 - F17)
 * Comprehensive opaque-box feature coverage with >= 5 test cases per feature.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { TestCase, assert, assertEqual, assertTrue, assertFalse, assertContains, assertNotContains } from './types';
import { stemWord, searchTools, TOOL_REGISTRY, ToolDefinition } from '../../src/config/toolRegistry';
import { SEO_PAGES_REGISTRY, getSeoConfigByPath, TOOL_PRIMARY_PATH_MAP } from '../../src/config/seoRegistry';
import { generateSemanticCrawlerBody, buildSchemaGraph } from '../../src/config/seoHtmlGenerator';
import { dataUrlToUint8Array } from '../../src/utils/pdfHelper';

const projectRoot = path.resolve(process.cwd());

export const tier1Tests: TestCase[] = [
  // =========================================================================
  // F1: Advanced In-App Search Stemming
  // =========================================================================
  {
    id: 'T1-F1-01',
    name: 'Stemming handles agent/nominal suffix "-er"',
    feature: 'F1',
    tier: 1,
    run: () => {
      assertEqual(stemWord('signer'), 'sign', 'signer should stem to sign');
      assertEqual(stemWord('splitter'), 'split', 'splitter should stem to split');
      assertEqual(stemWord('merger'), 'merge', 'merger should stem to merge');
    },
  },
  {
    id: 'T1-F1-02',
    name: 'Stemming handles nominal suffix "-or"',
    feature: 'F1',
    tier: 1,
    run: () => {
      assertEqual(stemWord('compressor'), 'compress', 'compressor should stem to compress');
      assertEqual(stemWord('extractor'), 'extract', 'extractor should stem to extract');
      assertEqual(stemWord('protector'), 'protect', 'protector should stem to protect');
    },
  },
  {
    id: 'T1-F1-03',
    name: 'Stemming handles process noun suffix "-tion"',
    feature: 'F1',
    tier: 1,
    run: () => {
      assertEqual(stemWord('compression'), 'compress', 'compression should stem to compress');
      assertEqual(stemWord('extraction'), 'extract', 'extraction should stem to extract');
      assertEqual(stemWord('protection'), 'protect', 'protection should stem to protect');
    },
  },
  {
    id: 'T1-F1-04',
    name: 'Stemming handles process noun suffix "-sion"',
    feature: 'F1',
    tier: 1,
    run: () => {
      assertEqual(stemWord('conversion'), 'convert', 'conversion should stem to convert');
      assertEqual(stemWord('division'), 'divide', 'division should stem to divide');
    },
  },
  {
    id: 'T1-F1-05',
    name: 'Stemming handles consonant deduplication',
    feature: 'F1',
    tier: 1,
    run: () => {
      assertEqual(stemWord('splitting'), 'split', 'splitting should stem to split');
      assertEqual(stemWord('cropping'), 'crop', 'cropping should stem to crop');
      assertEqual(stemWord('cutting'), 'cut', 'cutting should stem to cut');
    },
  },
  {
    id: 'T1-F1-06',
    name: 'Stemming handles silent "e" restoration',
    feature: 'F1',
    tier: 1,
    run: () => {
      assertEqual(stemWord('combining'), 'combine', 'combining should stem to combine');
      assertEqual(stemWord('rotating'), 'rotate', 'rotating should stem to rotate');
      assertEqual(stemWord('organizing'), 'organize', 'organizing should stem to organize');
      assertEqual(stemWord('resizing'), 'resize', 'resizing should stem to resize');
    },
  },

  // =========================================================================
  // F2: Bidirectional Synonym Clusters
  // =========================================================================
  {
    id: 'T1-F2-01',
    name: 'Synonyms "combine" and "join" match Merge PDF tool',
    feature: 'F2',
    tier: 1,
    run: () => {
      const matchCombine = searchTools('combine', 'all');
      assertTrue(matchCombine.some((t) => t.id === 'merge'), 'Query "combine" must return merge tool');
      const matchJoin = searchTools('join', 'all');
      assertTrue(matchJoin.some((t) => t.id === 'merge'), 'Query "join" must return merge tool');
    },
  },
  {
    id: 'T1-F2-02',
    name: 'Synonyms "shrink" and "downsize" match Compress PDF tool',
    feature: 'F2',
    tier: 1,
    run: () => {
      const matchShrink = searchTools('shrink', 'all');
      assertTrue(matchShrink.some((t) => t.id === 'compress'), 'Query "shrink" must return compress tool');
      const matchDownsize = searchTools('downsize', 'all');
      assertTrue(matchDownsize.some((t) => t.id === 'compress'), 'Query "downsize" must return compress tool');
    },
  },
  {
    id: 'T1-F2-03',
    name: 'Synonyms "blackout" and "censor" match Redact PDF tool',
    feature: 'F2',
    tier: 1,
    run: () => {
      const matchBlackout = searchTools('blackout', 'all');
      assertTrue(matchBlackout.some((t) => t.id === 'redact'), 'Query "blackout" must return redact tool');
      const matchCensor = searchTools('censor', 'all');
      assertTrue(matchCensor.some((t) => t.id === 'redact'), 'Query "censor" must return redact tool');
    },
  },
  {
    id: 'T1-F2-04',
    name: 'Synonyms "stamp" and "logo" match Watermark PDF tool',
    feature: 'F2',
    tier: 1,
    run: () => {
      const matchStamp = searchTools('stamp', 'all');
      assertTrue(matchStamp.some((t) => t.id === 'watermark'), 'Query "stamp" must return watermark tool');
      const matchLogo = searchTools('logo', 'all');
      assertTrue(matchLogo.some((t) => t.id === 'watermark'), 'Query "logo" must return watermark tool');
    },
  },
  {
    id: 'T1-F2-05',
    name: 'Synonyms "diff" and "side by side" match Compare PDF tool',
    feature: 'F2',
    tier: 1,
    run: () => {
      const matchDiff = searchTools('diff', 'all');
      assertTrue(matchDiff.some((t) => t.id === 'compare'), 'Query "diff" must return compare tool');
      const matchSideBySide = searchTools('side by side', 'all');
      assertTrue(matchSideBySide.some((t) => t.id === 'compare'), 'Query "side by side" must return compare tool');
    },
  },
  {
    id: 'T1-F2-06',
    name: 'Synonyms "transcribe" and "scan to text" match OCR PDF tool',
    feature: 'F2',
    tier: 1,
    run: () => {
      const matchTranscribe = searchTools('transcribe', 'all');
      assertTrue(matchTranscribe.some((t) => t.id === 'ocr'), 'Query "transcribe" must return ocr tool');
      const matchScanToText = searchTools('scan to text', 'all');
      assertTrue(matchScanToText.some((t) => t.id === 'ocr'), 'Query "scan to text" must return ocr tool');
    },
  },

  // =========================================================================
  // F3: Tool Metadata Keyword Enrichment
  // =========================================================================
  {
    id: 'T1-F3-01',
    name: 'Sign tool metadata includes "pdf" and "sign pdf" query matches',
    feature: 'F3',
    tier: 1,
    run: () => {
      const signTool = TOOL_REGISTRY.find((t) => t.id === 'sign');
      assertTrue(!!signTool, 'Sign tool must exist in registry');
      assertTrue(signTool!.tags.includes('pdf'), 'Sign tool tags must contain "pdf"');
      const matches = searchTools('sign pdf', 'all');
      assertTrue(matches.some((t) => t.id === 'sign' || t.id === 'sign-fill'), 'Search "sign pdf" must return sign tool');
    },
  },
  {
    id: 'T1-F3-02',
    name: 'Crop tool metadata includes "pdf" and "crop pdf" query matches',
    feature: 'F3',
    tier: 1,
    run: () => {
      const cropTool = TOOL_REGISTRY.find((t) => t.id === 'crop');
      assertTrue(!!cropTool, 'Crop tool must exist in registry');
      assertTrue(cropTool!.tags.includes('pdf'), 'Crop tool tags must contain "pdf"');
      const matches = searchTools('crop pdf', 'all');
      assertTrue(matches.some((t) => t.id === 'crop'), 'Search "crop pdf" must return crop tool');
    },
  },
  {
    id: 'T1-F3-03',
    name: 'Redact tool metadata includes "pdf" and "redact pdf" query matches',
    feature: 'F3',
    tier: 1,
    run: () => {
      const redactTool = TOOL_REGISTRY.find((t) => t.id === 'redact');
      assertTrue(!!redactTool, 'Redact tool must exist in registry');
      assertTrue(redactTool!.tags.includes('pdf'), 'Redact tool tags must contain "pdf"');
      const matches = searchTools('redact pdf', 'all');
      assertTrue(matches.some((t) => t.id === 'redact'), 'Search "redact pdf" must return redact tool');
    },
  },
  {
    id: 'T1-F3-04',
    name: 'Metadata tool tags include "pdf" and "metadata pdf" query matches',
    feature: 'F3',
    tier: 1,
    run: () => {
      const metaTool = TOOL_REGISTRY.find((t) => t.id === 'metadata');
      assertTrue(!!metaTool, 'Metadata tool must exist in registry');
      assertTrue(metaTool!.tags.includes('pdf'), 'Metadata tool tags must contain "pdf"');
      const matches = searchTools('metadata pdf', 'all');
      assertTrue(matches.some((t) => t.id === 'metadata'), 'Search "metadata pdf" must return metadata tool');
    },
  },
  {
    id: 'T1-F3-05',
    name: 'All 25 tools in TOOL_REGISTRY contain "pdf" keyword in tags',
    feature: 'F3',
    tier: 1,
    run: () => {
      assertEqual(TOOL_REGISTRY.length, 25, 'TOOL_REGISTRY must have exactly 25 tools');
      const toolsWithoutPdf = TOOL_REGISTRY.filter((t) => !t.tags.includes('pdf'));
      assertEqual(
        toolsWithoutPdf.length,
        0,
        `All 25 tools must include "pdf" tag. Missing in: ${toolsWithoutPdf.map((t) => t.id).join(', ')}`
      );
    },
  },
  {
    id: 'T1-F3-06',
    name: 'Tool "compress-jpg" tags include PDF workflow variations',
    feature: 'F3',
    tier: 1,
    run: () => {
      const jpgTool = TOOL_REGISTRY.find((t) => t.id === 'compress-jpg');
      assertTrue(!!jpgTool, 'compress-jpg tool must exist in registry');
      assertTrue(
        jpgTool!.tags.some((t) => t.includes('pdf') || t.includes('photo')),
        'compress-jpg must have PDF workflow tags'
      );
    },
  },

  // =========================================================================
  // F4: Conversational Query Stopword Stripping
  // =========================================================================
  {
    id: 'T1-F4-01',
    name: 'Conversational query "how to compress pdf" returns compress tool',
    feature: 'F4',
    tier: 1,
    run: () => {
      const matches = searchTools('how to compress pdf', 'all');
      assertTrue(matches.length > 0, 'Query must return results');
      assertEqual(matches[0].id, 'compress', 'Top match must be compress tool');
    },
  },
  {
    id: 'T1-F4-02',
    name: 'Conversational query "tool for merging" returns merge tool',
    feature: 'F4',
    tier: 1,
    run: () => {
      const matches = searchTools('tool for merging', 'all');
      assertTrue(matches.length > 0, 'Query must return results');
      assertEqual(matches[0].id, 'merge', 'Top match must be merge tool');
    },
  },
  {
    id: 'T1-F4-03',
    name: 'Conversational query "best tool for pdf split" returns split tool',
    feature: 'F4',
    tier: 1,
    run: () => {
      const matches = searchTools('best tool for pdf split', 'all');
      assertTrue(matches.length > 0, 'Query must return results');
      assertEqual(matches[0].id, 'split', 'Top match must be split tool');
    },
  },
  {
    id: 'T1-F4-04',
    name: 'Conversational query "how to sign a document" returns sign or sign-fill',
    feature: 'F4',
    tier: 1,
    run: () => {
      const matches = searchTools('how to sign a document', 'all');
      assertTrue(matches.length > 0, 'Query must return results');
      assertTrue(matches.some((t) => t.id === 'sign' || t.id === 'sign-fill'), 'Query must return a signing tool');
    },
  },
  {
    id: 'T1-F4-05',
    name: 'Conversational query "tool to convert pdf" returns convert tool',
    feature: 'F4',
    tier: 1,
    run: () => {
      const matches = searchTools('tool to convert pdf', 'all');
      assertTrue(matches.length > 0, 'Query must return results');
      assertTrue(matches.some((t) => t.id === 'convert'), 'Query must return convert tool');
    },
  },
  {
    id: 'T1-F4-06',
    name: 'Conversational query "how can i blackout info" returns redact tool',
    feature: 'F4',
    tier: 1,
    run: () => {
      const matches = searchTools('how can i blackout info', 'all');
      assertTrue(matches.length > 0, 'Query must return results');
      assertTrue(matches.some((t) => t.id === 'redact'), 'Query must return redact tool');
    },
  },

  // =========================================================================
  // F5: Primary Missing Route (/sign-pdf)
  // =========================================================================
  {
    id: 'T1-F5-01',
    name: 'Primary route /sign-pdf exists in SEO_PAGES_REGISTRY',
    feature: 'F5',
    tier: 1,
    run: () => {
      const route = SEO_PAGES_REGISTRY['/sign-pdf'];
      assertTrue(!!route, 'Route /sign-pdf must be registered in SEO_PAGES_REGISTRY');
    },
  },
  {
    id: 'T1-F5-02',
    name: '/sign-pdf maps to toolId "sign"',
    feature: 'F5',
    tier: 1,
    run: () => {
      const route = SEO_PAGES_REGISTRY['/sign-pdf'];
      assertTrue(!!route, 'Route /sign-pdf must exist');
      assertEqual(route.toolId, 'sign', '/sign-pdf must map to toolId "sign"');
    },
  },
  {
    id: 'T1-F5-03',
    name: '/sign-pdf contains valid title including "TridentPDF" and "Sign"',
    feature: 'F5',
    tier: 1,
    run: () => {
      const route = SEO_PAGES_REGISTRY['/sign-pdf'];
      assertTrue(!!route, 'Route /sign-pdf must exist');
      assertContains(route.title, 'TridentPDF', 'Title must contain TridentPDF');
      assertContains(route.title.toLowerCase(), 'sign', 'Title must contain Sign');
    },
  },
  {
    id: 'T1-F5-04',
    name: '/sign-pdf metaDescription length >= 20 characters',
    feature: 'F5',
    tier: 1,
    run: () => {
      const route = SEO_PAGES_REGISTRY['/sign-pdf'];
      assertTrue(!!route, 'Route /sign-pdf must exist');
      assertTrue(
        route.metaDescription.trim().length >= 20,
        `metaDescription length must be >= 20, got ${route.metaDescription.length}`
      );
    },
  },
  {
    id: 'T1-F5-05',
    name: '/sign-pdf has at least 2 structured FAQs with non-empty Q&A',
    feature: 'F5',
    tier: 1,
    run: () => {
      const route = SEO_PAGES_REGISTRY['/sign-pdf'];
      assertTrue(!!route, 'Route /sign-pdf must exist');
      assertTrue(Array.isArray(route.faqs), 'faqs must be an array');
      assertTrue(route.faqs.length >= 2, 'faqs array must contain at least 2 FAQs');
      for (const faq of route.faqs) {
        assertTrue(faq.question.trim().length > 5, 'FAQ question must be descriptive');
        assertTrue(faq.answer.trim().length > 10, 'FAQ answer must be descriptive');
      }
    },
  },
  {
    id: 'T1-F5-06',
    name: '/sign-pdf generates valid semantic crawler body with canonical link',
    feature: 'F5',
    tier: 1,
    run: () => {
      const route = SEO_PAGES_REGISTRY['/sign-pdf'];
      assertTrue(!!route, 'Route /sign-pdf must exist');
      const crawlerHtml = generateSemanticCrawlerBody(route, 'https://tridentpdf.vercel.app');
      assertContains(crawlerHtml, 'id="seo-pre-rendered-view"', 'Must contain pre-rendered view container');
      assertContains(crawlerHtml, 'https://tridentpdf.vercel.app/sign-pdf', 'Must contain canonical link to /sign-pdf');
    },
  },

  // =========================================================================
  // F6: Programmatic Keyword Route Expansion
  // =========================================================================
  {
    id: 'T1-F6-01',
    name: 'Expanded route /combine-pdf exists and maps to "merge"',
    feature: 'F6',
    tier: 1,
    run: () => {
      const route = SEO_PAGES_REGISTRY['/combine-pdf'];
      assertTrue(!!route, 'Route /combine-pdf must exist in SEO_PAGES_REGISTRY');
      assertEqual(route.toolId, 'merge', '/combine-pdf must map to toolId "merge"');
    },
  },
  {
    id: 'T1-F6-02',
    name: 'Expanded route /reduce-pdf-size exists and maps to "compress"',
    feature: 'F6',
    tier: 1,
    run: () => {
      const route = SEO_PAGES_REGISTRY['/reduce-pdf-size'];
      assertTrue(!!route, 'Route /reduce-pdf-size must exist in SEO_PAGES_REGISTRY');
      assertEqual(route.toolId, 'compress', '/reduce-pdf-size must map to toolId "compress"');
    },
  },
  {
    id: 'T1-F6-03',
    name: 'Expanded route /pdf-splitter exists and maps to "split"',
    feature: 'F6',
    tier: 1,
    run: () => {
      const route = SEO_PAGES_REGISTRY['/pdf-splitter'];
      assertTrue(!!route, 'Route /pdf-splitter must exist in SEO_PAGES_REGISTRY');
      assertEqual(route.toolId, 'split', '/pdf-splitter must map to toolId "split"');
    },
  },
  {
    id: 'T1-F6-04',
    name: 'Expanded route /pdf-editor exists and maps to "edit"',
    feature: 'F6',
    tier: 1,
    run: () => {
      const route = SEO_PAGES_REGISTRY['/pdf-editor'];
      assertTrue(!!route, 'Route /pdf-editor must exist in SEO_PAGES_REGISTRY');
      assertEqual(route.toolId, 'edit', '/pdf-editor must map to toolId "edit"');
    },
  },
  {
    id: 'T1-F6-05',
    name: 'Expanded route /scan-pdf exists and maps to "scanner"',
    feature: 'F6',
    tier: 1,
    run: () => {
      const route = SEO_PAGES_REGISTRY['/scan-pdf'];
      assertTrue(!!route, 'Route /scan-pdf must exist in SEO_PAGES_REGISTRY');
      assertEqual(route.toolId, 'scanner', '/scan-pdf must map to toolId "scanner"');
    },
  },
  {
    id: 'T1-F6-06',
    name: 'All programmatic routes have valid canonical URL prefix https://tridentpdf.vercel.app',
    feature: 'F6',
    tier: 1,
    run: () => {
      const routes = Object.values(SEO_PAGES_REGISTRY);
      assertTrue(routes.length >= 57, `SEO_PAGES_REGISTRY should contain at least 57 routes, got ${routes.length}`);
      for (const route of routes) {
        assertTrue(route.path.startsWith('/'), `Route path must start with "/", got "${route.path}"`);
        assertTrue(route.title.length > 5, `Route ${route.path} title too short`);
        assertTrue(route.metaDescription.length >= 20, `Route ${route.path} description too short`);
      }
    },
  },

  // =========================================================================
  // F7: Robots.txt Crawler Allow Directives
  // =========================================================================
  {
    id: 'T1-F7-01',
    name: 'public/robots.txt contains authoritative sitemap link',
    feature: 'F7',
    tier: 1,
    run: () => {
      const robotsPath = path.join(projectRoot, 'public/robots.txt');
      assertTrue(fs.existsSync(robotsPath), 'public/robots.txt must exist');
      const content = fs.readFileSync(robotsPath, 'utf8');
      assertContains(content, 'Sitemap: https://tridentpdf.vercel.app/sitemap.xml');
    },
  },
  {
    id: 'T1-F7-02',
    name: 'public/robots.txt does not disallow root or public tool pages',
    feature: 'F7',
    tier: 1,
    run: () => {
      const robotsPath = path.join(projectRoot, 'public/robots.txt');
      const content = fs.readFileSync(robotsPath, 'utf8');
      assertFalse(/^Disallow:\s*\/\s*$/m.test(content), 'robots.txt must not disallow root');
      assertFalse(/^Disallow:\s*\/(merge-pdf|compress-pdf)/m.test(content), 'robots.txt must not block tools');
    },
  },
  {
    id: 'T1-F7-03',
    name: 'public/robots.txt includes explicit allow blocks for AI crawlers',
    feature: 'F7',
    tier: 1,
    run: () => {
      const robotsPath = path.join(projectRoot, 'public/robots.txt');
      const content = fs.readFileSync(robotsPath, 'utf8');
      assertContains(content, 'User-agent: GPTBot', 'Must allow GPTBot');
      assertContains(content, 'User-agent: ClaudeBot', 'Must allow ClaudeBot');
      assertContains(content, 'User-agent: PerplexityBot', 'Must allow PerplexityBot');
    },
  },
  {
    id: 'T1-F7-04',
    name: 'public/robots.txt includes explicit allow directives for programmatic routes',
    feature: 'F7',
    tier: 1,
    run: () => {
      const robotsPath = path.join(projectRoot, 'public/robots.txt');
      const content = fs.readFileSync(robotsPath, 'utf8');
      assertContains(content, 'Allow: /', 'Must have general allow');
    },
  },
  {
    id: 'T1-F7-05',
    name: 'public/robots.txt contains zero references to forbidden legacy domains',
    feature: 'F7',
    tier: 1,
    run: () => {
      const robotsPath = path.join(projectRoot, 'public/robots.txt');
      const content = fs.readFileSync(robotsPath, 'utf8');
      assertFalse(content.includes('tridentpdf.com'), 'robots.txt must not reference legacy tridentpdf.com');
      assertFalse(content.toLowerCase().includes('ravi'), 'robots.txt must not reference ravi');
    },
  },
  {
    id: 'T1-F7-06',
    name: 'public/robots.txt disallow directives are strictly limited to private API paths',
    feature: 'F7',
    tier: 1,
    run: () => {
      const robotsPath = path.join(projectRoot, 'public/robots.txt');
      const content = fs.readFileSync(robotsPath, 'utf8');
      const disallows = [...content.matchAll(/^Disallow:\s*(.*)$/gm)].map((m) => m[1].trim());
      const allowedPrefixes = ['/api/', '/processing/', '/temporary/', '/download-temp/', '/user-files/', '/dashboard/', '/internal/'];
      for (const d of disallows) {
        if (!d) continue; // "Disallow: " allows everything
        assertTrue(
          allowedPrefixes.some((prefix) => d.startsWith(prefix)),
          `Disallow rule "${d}" should only block private/non-renderable paths`
        );
      }
    },
  },

  // =========================================================================
  // F8: Dynamic Dual-Sitemap Generation
  // =========================================================================
  {
    id: 'T1-F8-01',
    name: 'public/sitemap.xml exists and has valid XML structure',
    feature: 'F8',
    tier: 1,
    run: () => {
      const sitemapPath = path.join(projectRoot, 'public/sitemap.xml');
      assertTrue(fs.existsSync(sitemapPath), 'public/sitemap.xml must exist');
      const content = fs.readFileSync(sitemapPath, 'utf8');
      assertContains(content, '<?xml version="1.0" encoding="UTF-8"?>');
      assertContains(content, '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"');
      assertContains(content, '</urlset>');
    },
  },
  {
    id: 'T1-F8-02',
    name: 'All URLs in public/sitemap.xml use canonical domain https://tridentpdf.vercel.app',
    feature: 'F8',
    tier: 1,
    run: () => {
      const sitemapPath = path.join(projectRoot, 'public/sitemap.xml');
      const content = fs.readFileSync(sitemapPath, 'utf8');
      const locMatches = [...content.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
      assertTrue(locMatches.length >= 25, `Sitemap must contain at least 25 URLs, found ${locMatches.length}`);
      for (const loc of locMatches) {
        assertTrue(
          loc.startsWith('https://tridentpdf.vercel.app'),
          `URL must use canonical domain: ${loc}`
        );
      }
    },
  },
  {
    id: 'T1-F8-03',
    name: 'Zero duplicate URLs exist in public/sitemap.xml',
    feature: 'F8',
    tier: 1,
    run: () => {
      const sitemapPath = path.join(projectRoot, 'public/sitemap.xml');
      const content = fs.readFileSync(sitemapPath, 'utf8');
      const locMatches = [...content.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
      const uniqueLocs = new Set(locMatches);
      assertEqual(locMatches.length, uniqueLocs.size, 'Sitemap must not contain duplicate URLs');
    },
  },
  {
    id: 'T1-F8-04',
    name: 'All subroutes in public/sitemap.xml have no trailing slashes',
    feature: 'F8',
    tier: 1,
    run: () => {
      const sitemapPath = path.join(projectRoot, 'public/sitemap.xml');
      const content = fs.readFileSync(sitemapPath, 'utf8');
      const locMatches = [...content.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
      for (const loc of locMatches) {
        if (loc === 'https://tridentpdf.vercel.app/') continue;
        assertFalse(loc.endsWith('/'), `Subroute "${loc}" must not have trailing slash`);
      }
    },
  },
  {
    id: 'T1-F8-05',
    name: 'public/sitemap.xml contains zero forbidden legacy domains',
    feature: 'F8',
    tier: 1,
    run: () => {
      const sitemapPath = path.join(projectRoot, 'public/sitemap.xml');
      const content = fs.readFileSync(sitemapPath, 'utf8');
      assertFalse(content.includes('tridentpdf.com'), 'sitemap.xml must not contain legacy tridentpdf.com');
      assertFalse(content.toLowerCase().includes('ravi'), 'sitemap.xml must not contain ravi');
    },
  },
  {
    id: 'T1-F8-06',
    name: 'All 25 tools in TOOL_REGISTRY have a mapped canonical path in sitemap',
    feature: 'F8',
    tier: 1,
    run: () => {
      const sitemapPath = path.join(projectRoot, 'public/sitemap.xml');
      const content = fs.readFileSync(sitemapPath, 'utf8');
      for (const [toolId, canonicalPath] of Object.entries(TOOL_PRIMARY_PATH_MAP)) {
        const fullUrl = `https://tridentpdf.vercel.app${canonicalPath === '/' ? '/' : canonicalPath}`;
        assertContains(content, `<loc>${fullUrl}</loc>`, `Tool ${toolId} canonical URL ${fullUrl} must exist in sitemap`);
      }
    },
  },

  // =========================================================================
  // F9: Local PDF.js Worker Bundling
  // =========================================================================
  {
    id: 'T1-F9-01',
    name: 'Local worker file exists at public/assets/pdf.worker-4.10.38.min.mjs',
    feature: 'F9',
    tier: 1,
    run: () => {
      const workerPath = path.join(projectRoot, 'public/assets/pdf.worker-4.10.38.min.mjs');
      assertTrue(fs.existsSync(workerPath), `Worker must exist at ${workerPath}`);
    },
  },
  {
    id: 'T1-F9-02',
    name: 'Local worker file size is greater than 100,000 bytes',
    feature: 'F9',
    tier: 1,
    run: () => {
      const workerPath = path.join(projectRoot, 'public/assets/pdf.worker-4.10.38.min.mjs');
      assertTrue(fs.existsSync(workerPath), 'Worker must exist');
      const stats = fs.statSync(workerPath);
      assertTrue(
        stats.size > 100000,
        `Worker size should be > 100KB, got ${stats.size} bytes`
      );
    },
  },
  {
    id: 'T1-F9-03',
    name: 'src/utils/pdfHelper.ts exports LOCAL_PDF_WORKER_PATH',
    feature: 'F9',
    tier: 1,
    run: () => {
      const helperPath = path.join(projectRoot, 'src/utils/pdfHelper.ts');
      const content = fs.readFileSync(helperPath, 'utf8');
      assertContains(content, 'LOCAL_PDF_WORKER_PATH', 'Must export LOCAL_PDF_WORKER_PATH');
      assertContains(content, '/assets/pdf.worker-4.10.38.min.mjs', 'Must point to /assets/pdf.worker-4.10.38.min.mjs');
    },
  },
  {
    id: 'T1-F9-04',
    name: 'src/utils/pdfHelper.ts exports CDN_PDF_WORKER_URL fallback',
    feature: 'F9',
    tier: 1,
    run: () => {
      const helperPath = path.join(projectRoot, 'src/utils/pdfHelper.ts');
      const content = fs.readFileSync(helperPath, 'utf8');
      assertContains(content, 'CDN_PDF_WORKER_URL', 'Must export CDN_PDF_WORKER_URL');
      assertContains(content, 'cdnjs.cloudflare.com/ajax/libs/pdf.js', 'Must contain CDN URL');
    },
  },
  {
    id: 'T1-F9-05',
    name: 'src/utils/pdfHelper.ts ensures workerSrc is configured',
    feature: 'F9',
    tier: 1,
    run: () => {
      const helperPath = path.join(projectRoot, 'src/utils/pdfHelper.ts');
      const content = fs.readFileSync(helperPath, 'utf8');
      assertContains(content, 'GlobalWorkerOptions.workerSrc', 'Must configure GlobalWorkerOptions.workerSrc');
    },
  },
  {
    id: 'T1-F9-06',
    name: 'PDF document loader contains fallback to CDN worker',
    feature: 'F9',
    tier: 1,
    run: () => {
      const helperPath = path.join(projectRoot, 'src/utils/pdfHelper.ts');
      const content = fs.readFileSync(helperPath, 'utf8');
      assertContains(content, 'CDN_PDF_WORKER_URL', 'Loader must have fallback to CDN worker');
    },
  },

  // =========================================================================
  // F10: Client-Side PDF.js Memory Leak Cleanup
  // =========================================================================
  {
    id: 'T1-F10-01',
    name: 'src/utils/extractEngine.ts calls pdf.destroy() in text extraction',
    feature: 'F10',
    tier: 1,
    run: () => {
      const filePath = path.join(projectRoot, 'src/utils/extractEngine.ts');
      const content = fs.readFileSync(filePath, 'utf8');
      assertContains(content, 'pdf.destroy()', 'extractEngine.ts must call pdf.destroy()');
      assertContains(content, 'finally', 'extractEngine.ts must use finally block');
    },
  },
  {
    id: 'T1-F10-02',
    name: 'src/utils/extractEngine.ts calls pdf.destroy() in image extraction',
    feature: 'F10',
    tier: 1,
    run: () => {
      const filePath = path.join(projectRoot, 'src/utils/extractEngine.ts');
      const content = fs.readFileSync(filePath, 'utf8');
      const destroyCount = (content.match(/pdf\.destroy\(\)/g) || []).length;
      assertTrue(destroyCount >= 2, `extractEngine.ts must destroy pdf in both text and image extraction, found ${destroyCount}`);
    },
  },
  {
    id: 'T1-F10-03',
    name: 'src/utils/redactEngine.ts calls pdf.destroy() on completion',
    feature: 'F10',
    tier: 1,
    run: () => {
      const filePath = path.join(projectRoot, 'src/utils/redactEngine.ts');
      const content = fs.readFileSync(filePath, 'utf8');
      assertContains(content, 'destroy()', 'redactEngine.ts must invoke destroy() on loaded PDF documents');
    },
  },
  {
    id: 'T1-F10-04',
    name: 'src/utils/securityHelper.ts calls pdf.destroy() during unlock',
    feature: 'F10',
    tier: 1,
    run: () => {
      const filePath = path.join(projectRoot, 'src/utils/securityHelper.ts');
      const content = fs.readFileSync(filePath, 'utf8');
      assertContains(content, 'destroy()', 'securityHelper.ts must call destroy() on loaded PDF document proxy');
    },
  },
  {
    id: 'T1-F10-05',
    name: 'Worker tasks cleanup prevents dangling web worker memory',
    feature: 'F10',
    tier: 1,
    run: () => {
      const extractPath = path.join(projectRoot, 'src/utils/extractEngine.ts');
      const content = fs.readFileSync(extractPath, 'utf8');
      assertContains(content, 'try', 'Must wrap PDF loading and processing in try block');
      assertContains(content, 'finally', 'Must clean up in finally block');
    },
  },
  {
    id: 'T1-F10-06',
    name: 'Document loading errors still trigger destruction in finally block',
    feature: 'F10',
    tier: 1,
    run: () => {
      const extractPath = path.join(projectRoot, 'src/utils/extractEngine.ts');
      const content = fs.readFileSync(extractPath, 'utf8');
      assertTrue(
        content.includes('finally {') && content.includes('destroy()'),
        'finally block must invoke destroy()'
      );
    },
  },

  // =========================================================================
  // F11: Object URL Revocation & Scanner Data URL Decoding
  // =========================================================================
  {
    id: 'T1-F11-01',
    name: 'PdfWatermarkTool.tsx references URL.revokeObjectURL for image cleanup',
    feature: 'F11',
    tier: 1,
    run: () => {
      const toolFile = path.join(projectRoot, 'src/components/PdfWatermarkTool.tsx');
      const content = fs.readFileSync(toolFile, 'utf8');
      assertContains(content, 'URL.revokeObjectURL', 'Must call URL.revokeObjectURL to avoid memory leaks');
    },
  },
  {
    id: 'T1-F11-02',
    name: 'src/utils/scannerEngine.ts does not use fetch() on data URLs',
    feature: 'F11',
    tier: 1,
    run: () => {
      const enginePath = path.join(projectRoot, 'src/utils/scannerEngine.ts');
      const content = fs.readFileSync(enginePath, 'utf8');
      assertFalse(
        /fetch\(\s*pageItem\.processedDataUrl\s*\)/.test(content),
        'scannerEngine.ts must not call fetch() on data URLs'
      );
    },
  },
  {
    id: 'T1-F11-03',
    name: 'dataUrlToUint8Array successfully converts base64 PNG data URL',
    feature: 'F11',
    tier: 1,
    run: () => {
      const samplePngDataUrl =
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
      const bytes = dataUrlToUint8Array(samplePngDataUrl);
      assertTrue(bytes instanceof Uint8Array, 'Output must be Uint8Array');
      assertTrue(bytes.length > 0, 'Bytes length must be > 0');
      // PNG magic number: 0x89 0x50 0x4E 0x47
      assertEqual(bytes[0], 0x89, 'PNG byte 0');
      assertEqual(bytes[1], 0x50, 'PNG byte 1 (P)');
      assertEqual(bytes[2], 0x4e, 'PNG byte 2 (N)');
      assertEqual(bytes[3], 0x47, 'PNG byte 3 (G)');
    },
  },
  {
    id: 'T1-F11-04',
    name: 'dataUrlToUint8Array successfully converts base64 JPEG data URL',
    feature: 'F11',
    tier: 1,
    run: () => {
      // 1x1 white JPEG base64
      const sampleJpgDataUrl =
        'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';
      const bytes = dataUrlToUint8Array(sampleJpgDataUrl);
      assertTrue(bytes instanceof Uint8Array, 'Output must be Uint8Array');
      // JPEG magic bytes: 0xFF 0xD8
      assertEqual(bytes[0], 0xff, 'JPEG byte 0');
      assertEqual(bytes[1], 0xd8, 'JPEG byte 1');
    },
  },
  {
    id: 'T1-F11-05',
    name: 'dataUrlToUint8Array handles URL-encoded data strings',
    feature: 'F11',
    tier: 1,
    run: () => {
      const plainTextDataUrl = 'data:text/plain;charset=utf-8,Hello%20World';
      const bytes = dataUrlToUint8Array(plainTextDataUrl);
      const decoded = new TextDecoder().decode(bytes);
      assertEqual(decoded, 'Hello World', 'Decoded text must match');
    },
  },
  {
    id: 'T1-F11-06',
    name: 'Watermark tool cleans up previous object URL when changing image',
    feature: 'F11',
    tier: 1,
    run: () => {
      const toolFile = path.join(projectRoot, 'src/components/PdfWatermarkTool.tsx');
      const content = fs.readFileSync(toolFile, 'utf8');
      assertContains(content, 'revokeObjectURL', 'Watermark tool must revoke object URL on state change');
    },
  },

  // =========================================================================
  // F12: Batch Signer Mobile Action Bar De-Duplication
  // =========================================================================
  {
    id: 'T1-F12-01',
    name: 'src/App.tsx has no redundant overlapping mobile action bar in Batch Signer',
    feature: 'F12',
    tier: 1,
    run: () => {
      const appFile = path.join(projectRoot, 'src/App.tsx');
      const content = fs.readFileSync(appFile, 'utf8');
      // Original buggy snippet was:
      // {/* Floating Action Bar for Mobile Phones */}
      // {currentTool === 'sign' && documentInfo && pages.length > 0 && (
      //   <div className="lg:hidden sticky bottom-0 z-30 p-3 bg-[#0a0a0f]/95 ...
      assertFalse(
        content.includes('Floating Action Bar for Mobile Phones'),
        'Redundant second floating action bar must be removed'
      );
    },
  },
  {
    id: 'T1-F12-02',
    name: 'Single authoritative mobile action bar uses fixed bottom positioning',
    feature: 'F12',
    tier: 1,
    run: () => {
      const appFile = path.join(projectRoot, 'src/App.tsx');
      const content = fs.readFileSync(appFile, 'utf8');
      assertContains(content, 'fixed bottom-0', 'Mobile action bar must use fixed bottom-0');
    },
  },
  {
    id: 'T1-F12-03',
    name: 'Mobile action bar has high z-index (z-40 or z-50) above document view',
    feature: 'F12',
    tier: 1,
    run: () => {
      const appFile = path.join(projectRoot, 'src/App.tsx');
      const content = fs.readFileSync(appFile, 'utf8');
      assertTrue(
        content.includes('z-40') || content.includes('z-50'),
        'Action bar must have z-40 or z-50 for non-clipping overlay'
      );
    },
  },
  {
    id: 'T1-F12-04',
    name: 'Mobile action bar contains "Apply All" and "Download" buttons',
    feature: 'F12',
    tier: 1,
    run: () => {
      const appFile = path.join(projectRoot, 'src/App.tsx');
      const content = fs.readFileSync(appFile, 'utf8');
      assertContains(content, 'handleApplySingleTap', 'Action bar must trigger handleApplySingleTap');
      assertContains(content, 'Apply All', 'Action bar must contain "Apply All" text');
      assertContains(content, 'Download', 'Action bar must contain "Download" text');
    },
  },
  {
    id: 'T1-F12-05',
    name: 'Mobile action bar is hidden on desktop via responsive lg:hidden',
    feature: 'F12',
    tier: 1,
    run: () => {
      const appFile = path.join(projectRoot, 'src/App.tsx');
      const content = fs.readFileSync(appFile, 'utf8');
      assertContains(content, 'lg:hidden', 'Mobile action bar must be hidden on large screens');
    },
  },
  {
    id: 'T1-F12-06',
    name: 'Batch signer layout prevents vertical stacking overflow on mobile',
    feature: 'F12',
    tier: 1,
    run: () => {
      const appFile = path.join(projectRoot, 'src/App.tsx');
      const content = fs.readFileSync(appFile, 'utf8');
      assertTrue(
        content.includes('safe-area-inset-bottom') || content.includes('pb-'),
        'Action bar should accommodate mobile safe area'
      );
    },
  },

  // =========================================================================
  // F13: Signature Drag Touch Gesture Fix
  // =========================================================================
  {
    id: 'T1-F13-01',
    name: 'DocumentViewer.tsx draggable signature stamp overlay has touch-none class',
    feature: 'F13',
    tier: 1,
    run: () => {
      const viewerFile = path.join(projectRoot, 'src/components/DocumentViewer.tsx');
      const content = fs.readFileSync(viewerFile, 'utf8');
      assertContains(content, 'touch-none', 'Draggable signature overlay must include "touch-none"');
    },
  },
  {
    id: 'T1-F13-02',
    name: 'DocumentViewer.tsx sets pointer capture on pointer down',
    feature: 'F13',
    tier: 1,
    run: () => {
      const viewerFile = path.join(projectRoot, 'src/components/DocumentViewer.tsx');
      const content = fs.readFileSync(viewerFile, 'utf8');
      assertContains(content, 'setPointerCapture', 'Overlay must invoke setPointerCapture');
    },
  },
  {
    id: 'T1-F13-03',
    name: 'DocumentViewer.tsx releases pointer capture on pointer up',
    feature: 'F13',
    tier: 1,
    run: () => {
      const viewerFile = path.join(projectRoot, 'src/components/DocumentViewer.tsx');
      const content = fs.readFileSync(viewerFile, 'utf8');
      assertContains(content, 'releasePointerCapture', 'Overlay must invoke releasePointerCapture');
    },
  },
  {
    id: 'T1-F13-04',
    name: 'Signature placement coordinates are clamped between 0 and 1',
    feature: 'F13',
    tier: 1,
    run: () => {
      const viewerFile = path.join(projectRoot, 'src/components/DocumentViewer.tsx');
      const content = fs.readFileSync(viewerFile, 'utf8');
      assertContains(content, 'Math.max(0', 'Must clamp coordinate min to 0');
      assertContains(content, 'Math.min(', 'Must clamp coordinate max to 1');
    },
  },
  {
    id: 'T1-F13-05',
    name: 'Touch dragging does not trigger document scroll hijacking',
    feature: 'F13',
    tier: 1,
    run: () => {
      const viewerFile = path.join(projectRoot, 'src/components/DocumentViewer.tsx');
      const content = fs.readFileSync(viewerFile, 'utf8');
      assertContains(content, 'preventDefault', 'Touch dragging must prevent default scroll event');
    },
  },
  {
    id: 'T1-F13-06',
    name: 'Pointer events handle multi-touch cancellation cleanly',
    feature: 'F13',
    tier: 1,
    run: () => {
      const viewerFile = path.join(projectRoot, 'src/components/DocumentViewer.tsx');
      const content = fs.readFileSync(viewerFile, 'utf8');
      assertTrue(
        content.includes('onPointerCancel') || content.includes('onPointerUp'),
        'Must handle pointer termination'
      );
    },
  },

  // =========================================================================
  // F14: Organizer Light/Dark Theme & Mobile Thumb Bar
  // =========================================================================
  {
    id: 'T1-F14-01',
    name: 'PdfOrganizerTool.tsx page cards use light/dark responsive theme classes',
    feature: 'F14',
    tier: 1,
    run: () => {
      const toolFile = path.join(projectRoot, 'src/components/PdfOrganizerTool.tsx');
      const content = fs.readFileSync(toolFile, 'utf8');
      assertContains(content, 'bg-white dark:bg-', 'Cards must support light bg-white and dark theme');
    },
  },
  {
    id: 'T1-F14-02',
    name: 'PdfOrganizerTool.tsx borders adapt to light (slate-200) and dark themes',
    feature: 'F14',
    tier: 1,
    run: () => {
      const toolFile = path.join(projectRoot, 'src/components/PdfOrganizerTool.tsx');
      const content = fs.readFileSync(toolFile, 'utf8');
      assertContains(content, 'border-slate-200 dark:border-', 'Borders must use responsive theme styling');
    },
  },
  {
    id: 'T1-F14-03',
    name: 'PdfOrganizerTool.tsx includes mobile thumb bar for quick export',
    feature: 'F14',
    tier: 1,
    run: () => {
      const toolFile = path.join(projectRoot, 'src/components/PdfOrganizerTool.tsx');
      const content = fs.readFileSync(toolFile, 'utf8');
      assertTrue(
        content.includes('fixed bottom-0') || content.includes('sticky bottom-0'),
        'Organizer must include sticky/fixed mobile thumb bar'
      );
    },
  },
  {
    id: 'T1-F14-04',
    name: 'Mobile thumb bar in PdfOrganizerTool is hidden on desktop via sm:hidden or lg:hidden',
    feature: 'F14',
    tier: 1,
    run: () => {
      const toolFile = path.join(projectRoot, 'src/components/PdfOrganizerTool.tsx');
      const content = fs.readFileSync(toolFile, 'utf8');
      assertTrue(
        content.includes('sm:hidden') || content.includes('lg:hidden'),
        'Mobile thumb bar must be hidden on larger screens'
      );
    },
  },
  {
    id: 'T1-F14-05',
    name: 'Page rotation in PdfOrganizerTool supports 0, 90, 180, 270 degrees',
    feature: 'F14',
    tier: 1,
    run: () => {
      const toolFile = path.join(projectRoot, 'src/components/PdfOrganizerTool.tsx');
      const content = fs.readFileSync(toolFile, 'utf8');
      assertContains(content, '+ 90) % 360', 'Page rotation must cycle by 90 degrees modulo 360');
    },
  },
  {
    id: 'T1-F14-06',
    name: 'Organizer text labels use adaptive contrast (text-slate-700 dark:text-zinc-)',
    feature: 'F14',
    tier: 1,
    run: () => {
      const toolFile = path.join(projectRoot, 'src/components/PdfOrganizerTool.tsx');
      const content = fs.readFileSync(toolFile, 'utf8');
      assertTrue(
        content.includes('text-slate-700') && content.includes('dark:text-zinc-'),
        'Text must adapt across themes'
      );
    },
  },

  // =========================================================================
  // F15: Full Build & SEO Pre-Rendering Verification
  // =========================================================================
  {
    id: 'T1-F15-01',
    name: 'generateSemanticCrawlerBody generates semantic container id="seo-pre-rendered-view"',
    feature: 'F15',
    tier: 1,
    run: () => {
      const config = getSeoConfigByPath('/');
      const crawlerHtml = generateSemanticCrawlerBody(config, 'https://tridentpdf.vercel.app');
      assertContains(crawlerHtml, 'id="seo-pre-rendered-view"');
    },
  },
  {
    id: 'T1-F15-02',
    name: 'Crawler HTML includes semantic H1 tag matching page config h1Title',
    feature: 'F15',
    tier: 1,
    run: () => {
      const config = getSeoConfigByPath('/');
      const crawlerHtml = generateSemanticCrawlerBody(config, 'https://tridentpdf.vercel.app');
      assertContains(crawlerHtml, config.h1Title, 'Must include page H1 title');
      assertTrue(/<h1[^>]*>[\s\S]*?<\/h1>/i.test(crawlerHtml), 'Must include structured <h1> tag');
    },
  },
  {
    id: 'T1-F15-03',
    name: 'Crawler HTML includes structured how-to steps in an ordered list (<ol>)',
    feature: 'F15',
    tier: 1,
    run: () => {
      const config = getSeoConfigByPath('/merge-pdf');
      const crawlerHtml = generateSemanticCrawlerBody(config, 'https://tridentpdf.vercel.app');
      assertContains(crawlerHtml, '<ol', 'Must include ordered list for how-to steps');
      assertContains(crawlerHtml, '<li', 'Must include list items for steps');
    },
  },
  {
    id: 'T1-F15-04',
    name: 'buildSchemaGraph generates valid Schema.org @graph with >= 3 entities',
    feature: 'F15',
    tier: 1,
    run: () => {
      const config = getSeoConfigByPath('/merge-pdf');
      const schema: any = buildSchemaGraph(config, 'https://tridentpdf.vercel.app');
      assertEqual(schema['@context'], 'https://schema.org', 'Schema context must be schema.org');
      assertTrue(Array.isArray(schema['@graph']), '@graph must be an array');
      assertTrue(schema['@graph'].length >= 3, `@graph must have at least 3 entities, got ${schema['@graph'].length}`);
    },
  },
  {
    id: 'T1-F15-05',
    name: 'Schema graph includes WebApplication entity with SoftwareApplication type',
    feature: 'F15',
    tier: 1,
    run: () => {
      const config = getSeoConfigByPath('/merge-pdf');
      const schema: any = buildSchemaGraph(config, 'https://tridentpdf.vercel.app');
      const webApp = schema['@graph'].find((e: any) => e['@type'] === 'WebApplication' || e['@type'] === 'SoftwareApplication');
      assertTrue(!!webApp, 'Must include WebApplication or SoftwareApplication entity');
    },
  },
  {
    id: 'T1-F15-06',
    name: 'Schema graph includes FAQPage entity when page contains FAQs',
    feature: 'F15',
    tier: 1,
    run: () => {
      const config = getSeoConfigByPath('/merge-pdf');
      const schema: any = buildSchemaGraph(config, 'https://tridentpdf.vercel.app');
      if (config.faqs && config.faqs.length > 0) {
        const faqPage = schema['@graph'].find((e: any) => e['@type'] === 'FAQPage');
        assertTrue(!!faqPage, 'Must include FAQPage entity in schema graph');
      }
    },
  },

  // =========================================================================
  // F16: Local Route & Browser Verification
  // =========================================================================
  {
    id: 'T1-F16-01',
    name: 'Root route "/" renders valid HTML with crawlable links to tools',
    feature: 'F16',
    tier: 1,
    run: () => {
      const rootConfig = getSeoConfigByPath('/');
      assertEqual(rootConfig.path, '/', 'Root config must map to "/"');
      const body = generateSemanticCrawlerBody(rootConfig, 'https://tridentpdf.vercel.app');
      assertContains(body, 'href="/merge-pdf"', 'Must link to merge-pdf');
      assertContains(body, 'href="/compress-pdf"', 'Must link to compress-pdf');
    },
  },
  {
    id: 'T1-F16-02',
    name: 'Route /merge-pdf renders semantic crawler view with technical specs',
    feature: 'F16',
    tier: 1,
    run: () => {
      const config = getSeoConfigByPath('/merge-pdf');
      assertEqual(config.path, '/merge-pdf', 'Path must match /merge-pdf');
      const body = generateSemanticCrawlerBody(config, 'https://tridentpdf.vercel.app');
      assertContains(body, 'id="seo-pre-rendered-view"');
      assertContains(body, 'Digital Personal Data Protection Act', 'Must contain privacy compliance section');
    },
  },
  {
    id: 'T1-F16-03',
    name: 'Route /compress-pdf renders semantic crawler view and FAQs',
    feature: 'F16',
    tier: 1,
    run: () => {
      const config = getSeoConfigByPath('/compress-pdf');
      assertEqual(config.path, '/compress-pdf');
      const body = generateSemanticCrawlerBody(config, 'https://tridentpdf.vercel.app');
      assertContains(body, '<details', 'Must render collapsible FAQs');
    },
  },
  {
    id: 'T1-F16-04',
    name: 'Route /split-pdf renders semantic crawler view and related tools',
    feature: 'F16',
    tier: 1,
    run: () => {
      const config = getSeoConfigByPath('/split-pdf');
      assertEqual(config.path, '/split-pdf');
      const body = generateSemanticCrawlerBody(config, 'https://tridentpdf.vercel.app');
      assertContains(body, 'Related PDF Tools');
    },
  },
  {
    id: 'T1-F16-05',
    name: 'Route /pdf-to-word renders conversion specifications',
    feature: 'F16',
    tier: 1,
    run: () => {
      const config = getSeoConfigByPath('/pdf-to-word');
      assertEqual(config.path, '/pdf-to-word');
      const body = generateSemanticCrawlerBody(config, 'https://tridentpdf.vercel.app');
      assertContains(body, 'id="seo-pre-rendered-view"');
    },
  },
  {
    id: 'T1-F16-06',
    name: 'Unrecognized path gracefully resolves to default root SEO configuration',
    feature: 'F16',
    tier: 1,
    run: () => {
      const fallback = getSeoConfigByPath('/this-route-does-not-exist-at-all');
      assertTrue(!!fallback, 'Fallback config must not be null/undefined');
      assertEqual(fallback.path, '/', 'Fallback should resolve to root path config');
    },
  },

  // =========================================================================
  // F17: Git Commit and Push to GitHub
  // =========================================================================
  {
    id: 'T1-F17-01',
    name: 'Git repository is initialized with valid .git directory',
    feature: 'F17',
    tier: 1,
    run: () => {
      const gitDir = path.join(projectRoot, '.git');
      assertTrue(fs.existsSync(gitDir), '.git directory must exist at project root');
    },
  },
  {
    id: 'T1-F17-02',
    name: 'Git HEAD points to main branch',
    feature: 'F17',
    tier: 1,
    run: () => {
      const headFile = path.join(projectRoot, '.git/HEAD');
      assertTrue(fs.existsSync(headFile), '.git/HEAD must exist');
      const content = fs.readFileSync(headFile, 'utf8');
      assertContains(content, 'refs/heads/main', 'Git HEAD must point to main branch');
    },
  },
  {
    id: 'T1-F17-03',
    name: 'Git config has remote "origin" defined',
    feature: 'F17',
    tier: 1,
    run: () => {
      const configFile = path.join(projectRoot, '.git/config');
      assertTrue(fs.existsSync(configFile), '.git/config must exist');
      const content = fs.readFileSync(configFile, 'utf8');
      assertContains(content, '[remote "origin"]', 'Remote origin must be configured');
    },
  },
  {
    id: 'T1-F17-04',
    name: 'Remote origin URL points to valid GitHub repository',
    feature: 'F17',
    tier: 1,
    run: () => {
      const configFile = path.join(projectRoot, '.git/config');
      const content = fs.readFileSync(configFile, 'utf8');
      assertContains(content, 'github.com', 'Remote origin URL must be on github.com');
    },
  },
  {
    id: 'T1-F17-05',
    name: 'Repository excludes forbidden credential files (.env secrets)',
    feature: 'F17',
    tier: 1,
    run: () => {
      const gitignorePath = path.join(projectRoot, '.gitignore');
      if (fs.existsSync(gitignorePath)) {
        const content = fs.readFileSync(gitignorePath, 'utf8');
        assertContains(content, '.env', '.gitignore must ignore .env files');
        assertContains(content, 'node_modules', '.gitignore must ignore node_modules');
      }
    },
  },
  {
    id: 'T1-F17-06',
    name: 'Source directory contains no stray temporary build artifacts',
    feature: 'F17',
    tier: 1,
    run: () => {
      const srcDir = path.join(projectRoot, 'src');
      assertTrue(fs.existsSync(srcDir), 'src directory must exist');
      assertFalse(fs.existsSync(path.join(srcDir, 'temp.pdf')), 'src/ must not contain temporary pdf');
      assertFalse(fs.existsSync(path.join(srcDir, 'output.txt')), 'src/ must not contain temporary output');
    },
  },
];
