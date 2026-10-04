import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { SEO_PAGES_REGISTRY, BRAND_ENTITY } from '../src/config/seoRegistry';
import { injectSeoIntoHtml, generate404Html } from '../src/config/seoHtmlGenerator';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const distDir = path.resolve(__dirname, '../dist');
const templatePath = path.join(distDir, 'index.html');

console.log('🚀 [SSG Pre-renderer] Starting static site generation for TridentPDF...');
console.log(`[SSG Pre-renderer] Target Directory: ${distDir}`);
console.log(`[SSG Pre-renderer] Production Domain: ${BRAND_ENTITY.websiteUrl}`);

if (!fs.existsSync(templatePath)) {
  console.error(`❌ [SSG Pre-renderer Error] Dist template not found at ${templatePath}. Run 'vite build' first.`);
  process.exit(1);
}

const templateHtml = fs.readFileSync(templatePath, 'utf-8');
const routes = Object.keys(SEO_PAGES_REGISTRY);

console.log(`[SSG Pre-renderer] Pre-rendering ${routes.length} static SEO route pages...`);

let generatedCount = 0;

for (const routePath of routes) {
  try {
    const seoHtml = injectSeoIntoHtml(templateHtml, routePath);

    if (routePath === '/') {
      // Overwrite dist/index.html with pre-rendered SEO content for root
      fs.writeFileSync(path.join(distDir, 'index.html'), seoHtml, 'utf-8');
      generatedCount++;
    } else {
      const cleanSlug = routePath.replace(/^\/+/, '').replace(/\/+$/, '');
      const routeDir = path.join(distDir, cleanSlug);

      if (!fs.existsSync(routeDir)) {
        fs.mkdirSync(routeDir, { recursive: true });
      }

      // Write both clean slug html and nested index.html to guarantee 100% resolution
      fs.writeFileSync(path.join(routeDir, 'index.html'), seoHtml, 'utf-8');
      fs.writeFileSync(path.join(distDir, `${cleanSlug}.html`), seoHtml, 'utf-8');
      generatedCount++;
    }
  } catch (err: any) {
    console.error(`❌ Failed to pre-render route "${routePath}":`, err.message);
  }
}

// Generate static 404.html
try {
  const notFoundHtml = generate404Html(BRAND_ENTITY.websiteUrl);
  fs.writeFileSync(path.join(distDir, '404.html'), notFoundHtml, 'utf-8');
  console.log(`✅ [SSG Pre-renderer] Generated 404.html`);
} catch (err: any) {
  console.error(`❌ Failed to generate 404.html:`, err.message);
}

console.log(`🎉 [SSG Pre-renderer] Successfully generated ${generatedCount}/${routes.length} pre-rendered routes!`);
