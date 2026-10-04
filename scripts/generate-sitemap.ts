import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { SEO_PAGES_REGISTRY, BRAND_ENTITY } from '../src/config/seoRegistry';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Get domain from environment variables or fallback to BRAND_ENTITY.websiteUrl
const rawDomain =
  process.env.SITE_URL ||
  process.env.PUBLIC_URL ||
  process.env.VITE_APP_URL ||
  process.env.DOMAIN ||
  BRAND_ENTITY.websiteUrl;

let domain = (rawDomain || '').replace(/\/$/, '');
if (!domain || domain.includes('ravi') || domain.includes('tridentpdf.com')) {
  domain = 'https://tridentpdf.vercel.app';
}
const currentDate = new Date().toISOString().split('T')[0];

console.log(`[Sitemap Generator] Target Domain: ${domain}`);

const routes = Object.values(SEO_PAGES_REGISTRY);

const xmlEntries = routes
  .map((page) => {
    const loc = `${domain}${page.path === '/' ? '' : page.path}`;
    const priority =
      page.path === '/'
        ? '1.0'
        : page.path.includes('split') ||
          page.path.includes('merge') ||
          page.path.includes('compress') ||
          page.path.includes('word') ||
          page.path.includes('ocr')
        ? '0.9'
        : '0.8';
    const changefreq = page.path === '/' ? 'daily' : 'weekly';

    return `  <url>
    <loc>${loc}</loc>
    <lastmod>${currentDate}</lastmod>
    <changefreq>${changefreq}</changefreq>
    <priority>${priority}</priority>
  </url>`;
  })
  .join('\n');

const sitemapContent = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${xmlEntries}
</urlset>
`;

const publicDir = path.resolve(__dirname, '../public');
if (!fs.existsSync(publicDir)) {
  fs.mkdirSync(publicDir, { recursive: true });
}

const sitemapPath = path.join(publicDir, 'sitemap.xml');
fs.writeFileSync(sitemapPath, sitemapContent, 'utf-8');

console.log(`✅ sitemap.xml generated with ${routes.length} routes at ${sitemapPath}`);
