import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getIndexableSeoPages, SEO_ROUTE_REDIRECTS, getAdditionalSeoLinks } from '../src/config/seoRegistry';
import { TOOL_REGISTRY } from '../src/config/toolRegistry';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, '../dist');
const authoritativeDomain = 'https://tridentpdf.vercel.app';
const routes = getIndexableSeoPages();
const expectedUrls = new Set(routes.map(page => `${authoritativeDomain}${page.path}`));

console.log('🔍 [SEO & Sitemap Post-Build Verifier] Starting comprehensive forensic verification...');

if (!fs.existsSync(distDir)) {
  console.error(`❌ [Fatal] dist directory not found at ${distDir}. Run build first.`);
  process.exit(1);
}

// 1. Verify sitemap.xml in dist/ and public/
const distSitemap = path.join(distDir, 'sitemap.xml');
const publicSitemap = path.resolve(__dirname, '../public/sitemap.xml');

for (const sitemapPath of [distSitemap, publicSitemap]) {
  if (!fs.existsSync(sitemapPath)) {
    console.error(`❌ [Fatal] Sitemap not found at: ${sitemapPath}`);
    process.exit(1);
  }
  const sitemapXml = fs.readFileSync(sitemapPath, 'utf8');
  if (sitemapXml.includes('tridentpdf.com') || sitemapXml.toLowerCase().includes('ravi')) {
    console.error(`❌ [Fatal] Forbidden domain found in ${sitemapPath}`);
    process.exit(1);
  }
  const locMatches = [...sitemapXml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]);
  if (locMatches.length !== expectedUrls.size || new Set(locMatches).size !== expectedUrls.size || locMatches.some(url => !expectedUrls.has(url))) {
    console.error(`❌ [Fatal] Sitemap count mismatch in ${sitemapPath}: expected ${expectedUrls.size}, got ${locMatches.length}`);
    process.exit(1);
  }
  console.log(`✅ [Sitemap Verified] ${path.basename(sitemapPath)} contains ${locMatches.length} valid URLs.`);
}

// 2. Verify robots.txt
const robotsPath = fs.existsSync(path.join(distDir, 'robots.txt'))
  ? path.join(distDir, 'robots.txt')
  : path.resolve(__dirname, '../public/robots.txt');

if (fs.existsSync(robotsPath)) {
  const robotsTxt = fs.readFileSync(robotsPath, 'utf8');
  if (!robotsTxt.includes(`Sitemap: ${authoritativeDomain}/sitemap.xml`)) {
    console.error(`❌ [Fatal] robots.txt does not link to authoritative sitemap: ${authoritativeDomain}/sitemap.xml`);
    process.exit(1);
  }
  if (/^Disallow:\s*\/\s*$/m.test(robotsTxt) || /^Disallow:\s*\/(split-pdf|merge-pdf)/m.test(robotsTxt)) {
    console.error(`❌ [Fatal] robots.txt incorrectly blocks public tools or root!`);
    process.exit(1);
  }
  console.log(`✅ [Robots.txt Verified] Authoritative sitemap link present and no tools blocked.`);
}

// 3. Verify all 57 pre-rendered HTML routes
let passedRoutes = 0;
const errors: string[] = [];

for (const page of routes) {
  const cleanPath = page.path;
  const isRoot = cleanPath === '/';
  const filePath = isRoot
    ? path.join(distDir, 'index.html')
    : path.join(distDir, `${cleanPath.slice(1)}.html`);

  if (!fs.existsSync(filePath)) {
    errors.push(`Missing pre-rendered file for route "${cleanPath}" at ${filePath}`);
    continue;
  }

  const content = fs.readFileSync(filePath, 'utf8');

  // Expected canonical URL
  const expectedCanonical = isRoot ? `${authoritativeDomain}/` : `${authoritativeDomain}${cleanPath.replace(/\/+$/, '')}`;
  const canonicalMatch = content.match(/<link\s+rel="canonical"\s+href="([^"]+)"/i);
  if (!canonicalMatch || canonicalMatch[1] !== expectedCanonical) {
    errors.push(`Route "${cleanPath}": Canonical mismatch. Expected "${expectedCanonical}", found "${canonicalMatch ? canonicalMatch[1] : 'NONE'}"`);
  }

  // Check Title
  const titleMatch = content.match(/<title>([^<]+)<\/title>/i);
  if (!titleMatch || !titleMatch[1].includes('TridentPDF')) {
    errors.push(`Route "${cleanPath}": Title invalid or missing TridentPDF: "${titleMatch ? titleMatch[1] : 'NONE'}"`);
  }

  // Check Meta Description
  const descMatch = content.match(/<meta\s+name="description"\s+content="([^"]+)"/i);
  if (!descMatch || descMatch[1].trim().length < 20) {
    errors.push(`Route "${cleanPath}": Meta description missing or too short.`);
  }

  // Check Schema Graph
  const schemaMatch = content.match(/<script\s+id="json-ld-structured-data"\s+type="application\/ld\+json">([\s\S]*?)<\/script>/i);
  if (!schemaMatch) {
    errors.push(`Route "${cleanPath}": Missing json-ld-structured-data script.`);
  } else {
    try {
      const parsed = JSON.parse(schemaMatch[1]);
      if (!parsed['@graph'] || !Array.isArray(parsed['@graph']) || parsed['@graph'].length < 3) {
        errors.push(`Route "${cleanPath}": Schema graph incomplete (entities count: ${parsed['@graph'] ? parsed['@graph'].length : 0})`);
      }
    } catch (e: any) {
      errors.push(`Route "${cleanPath}": Invalid Schema JSON: ${e.message}`);
    }
  }

  // Check Semantic Crawler View & H1
  if (!content.includes('id="seo-pre-rendered-view"')) {
    errors.push(`Route "${cleanPath}": Missing id="seo-pre-rendered-view" semantic crawler body.`);
  }
  if (!content.includes('<h1')) {
    errors.push(`Route "${cleanPath}": Missing <h1> tag in pre-rendered content.`);
  }

  // Check Homepage Specifics (All Tools Directory semantic links)
  if (isRoot) {
    for (const tool of TOOL_REGISTRY) {
      if (!content.includes(`>${tool.name}</a>`) && !content.includes(tool.name)) {
        errors.push(`Homepage missing crawlable link/reference for tool: ${tool.name} (${tool.id})`);
      }
    }
  }

  for (const linkedPage of getAdditionalSeoLinks(page)) {
    if (!content.includes(`href="${linkedPage.path}"`)) errors.push(`Route "${cleanPath}": missing internal link to ${linkedPage.path}`);
  }

  if (cleanPath === '/pdf-to-json') {
    for (const marker of ['id="pdf-json-guide"', 'JSONL', 'documentTitle', 'Read JSON using Python', 'Read JSON using C# and .NET', 'href="/pdf-ocr"']) {
      if (!content.includes(marker)) errors.push(`PDF to JSON landing page missing: ${marker}`);
    }
  }

  // Reject known false or unsupported claims from published SEO output.
  const bannedClaims = /lead software architect|systems security specialist|verified_compliant|IN-DL-DPDP-2024-8849|DPDP Act 2023 Compliant|zero server retention|zero server uploads|100% private|zero hourly or daily task quotas/i;
  if (bannedClaims.test(content)) errors.push(`Route "${cleanPath}": unsupported trust or processing claim`);
  if (!content.includes(page.geoAnswer.whatHappensToFiles)) errors.push(`Route "${cleanPath}": processing disclosure missing`);
  if (page.toolId.startsWith('ai-') && (!content.includes('Groq or Google Gemini') || !content.includes('10 requests per 24 hours'))) errors.push(`Route "${cleanPath}": AI provider or quota disclosure missing`);
  if (page.toolId === 'ocr' && !content.includes('rendered page images')) errors.push(`Route "${cleanPath}": remote OCR disclosure missing`);
  if (page.toolId === 'webpage-pdf' && !content.includes('Browserless')) errors.push(`Route "${cleanPath}": remote rendering disclosure missing`);
  if (!content.includes('href="/transparency.html"')) errors.push(`Route "${cleanPath}": documentation link missing`);

  // Check forbidden domains and noindex
  if (content.includes('tridentpdf.com')) {
    errors.push(`Route "${cleanPath}": Contains forbidden domain "tridentpdf.com".`);
  }
  if (content.toLowerCase().includes('ravi')) {
    errors.push(`Route "${cleanPath}": Contains legacy name "ravi".`);
  }
  if (content.includes('content="noindex') || content.includes('content=\'noindex')) {
    errors.push(`Route "${cleanPath}": Contains accidental "noindex" tag!`);
  }

  passedRoutes++;
}

for (const alias of Object.keys(SEO_ROUTE_REDIRECTS)) {
  if (fs.existsSync(path.join(distDir, `${alias.slice(1)}.html`))) errors.push(`Redirect alias emitted as static page: ${alias}`);
}
const vercelConfig = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../vercel.json'), 'utf8'));
for (const [source, destination] of Object.entries(SEO_ROUTE_REDIRECTS)) {
  if (!vercelConfig.redirects?.some((rule: { source: string; destination: string; permanent: boolean }) => rule.source === source && rule.destination === destination && rule.permanent)) errors.push(`Missing permanent redirect: ${source}`);
}
if (vercelConfig.rewrites?.some((rule: { source: string; destination: string }) => rule.source === '/(.*)' && rule.destination === '/index.html')) errors.push('Catchall homepage rewrite creates soft 404s');

if (!fs.existsSync(path.join(distDir, 'transparency.html'))) errors.push('Processing documentation missing from build');

if (errors.length > 0) {
  console.error(`\n❌ [Fatal] Dist SEO verification failed with ${errors.length} error(s):`);
  errors.forEach(err => console.error(`  - ${err}`));
  process.exit(1);
}

console.log(`\n🎉 [Verification 100% Passed] All ${passedRoutes} pre-rendered routes verified:`);
console.log(`   - 100% Valid Canonicals (${authoritativeDomain})`);
console.log(`   - 100% Valid JSON-LD Schema Graphs`);
console.log(`   - 100% Semantic Crawler Bodies with H1, Title & Descriptions`);
console.log(`   - 100% Clean (Zero forbidden domains, Zero legacy references, Zero noindex)`);
console.log(`   - Homepage contains crawlable directory for all ${TOOL_REGISTRY.length} tools.`);

fs.writeFileSync(path.join(distDir, 'verification.json'), JSON.stringify({
  scope: 'Generated HTML and SEO configuration only; not a security, legal or PDF accuracy audit.',
  generatedAt: new Date().toISOString(),
  commit: process.env.VERCEL_GIT_COMMIT_SHA || null,
  canonicalRoutesChecked: passedRoutes,
  permanentRedirectsChecked: Object.keys(SEO_ROUTE_REDIRECTS).length,
  checks: ['sitemap equality', 'robots configuration', 'canonical links', 'metadata', 'JSON-LD parsing', 'internal links', 'redirect configuration', 'processing disclosures', 'known unsupported claims', 'documentation present', 'PDF JSON landing content'],
  result: 'passed'
}, null, 2) + '\n', 'utf8');
