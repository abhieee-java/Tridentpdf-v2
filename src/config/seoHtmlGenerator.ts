import {
  getSeoConfigByPath,
  BRAND_ENTITY,
  TOOL_PRIMARY_PATH_MAP,
  SeoPageConfig,
  getAdditionalSeoLinks,
} from './seoRegistry';
import { PDF_JSON_EXAMPLE, PDF_JSON_GUIDE } from './pdfJsonGuide';
import { TOOL_REGISTRY, TOOL_CATEGORIES } from './toolRegistry';

/**
 * Generates semantic, crawlable HTML body for search engines, LLM answer engines (Perplexity, SearchGPT),
 * and web crawlers with JavaScript disabled.
 */
export function generateSemanticCrawlerBody(config: SeoPageConfig, baseDomain: string): string {
  const stepsList = config.geoAnswer.howToUseSteps
    .map((step, idx) => `<li style="margin-bottom: 8px;"><strong>Step ${idx + 1}:</strong> ${step}</li>`)
    .join('\n          ');

  const faqsList = (config.faqs || [])
    .map(
      (faq) => `
        <details style="margin-bottom: 12px; padding: 12px; border: 1px solid #e2e8f0; border-radius: 8px;" open>
          <summary style="font-weight: 700; cursor: pointer; color: #1e293b;">${faq.question}</summary>
          <p style="margin-top: 8px; color: #475569; line-height: 1.6;">${faq.answer}</p>
        </details>`
    )
    .join('');

  const relatedToolsList = (config.relatedToolIds || [])
    .map((tId) => {
      const targetPath = TOOL_PRIMARY_PATH_MAP[tId] || `/${tId}`;
      const name = tId
        .split('-')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
      return `<li style="display: inline-block; margin: 4px 8px 4px 0;"><a href="${targetPath}" style="display: inline-block; padding: 6px 12px; background: #f1f5f9; border-radius: 6px; color: #2563eb; text-decoration: none; font-weight: 600;">${name} PDF</a></li>`;
    })
    .join('');

  const additionalPages = getAdditionalSeoLinks(config);
  const escapeText = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const jsonGuide = config.path === '/pdf-to-json' ? `
    <section aria-labelledby="pdf-json-guide" style="margin-bottom:36px">
      <h2 id="pdf-json-guide">${escapeText(PDF_JSON_GUIDE.heading)}</h2>
      <p>${escapeText(PDF_JSON_GUIDE.intro)}</p>
      <pre style="overflow:auto;background:#f1f5f9;padding:16px;border-radius:8px"><code>${escapeText(JSON.stringify(PDF_JSON_EXAMPLE, null, 2))}</code></pre>
      ${PDF_JSON_GUIDE.sections.map(item => `<h3>${escapeText(item.heading)}</h3><p>${escapeText(item.text)}</p>`).join('')}
      <h3>Read JSON using Python</h3><pre style="overflow:auto"><code>${escapeText(PDF_JSON_GUIDE.python)}</code></pre>
      <h3>Read JSON using C# and .NET</h3><pre style="overflow:auto"><code>${escapeText(PDF_JSON_GUIDE.csharp)}</code></pre>
      <ul>${PDF_JSON_GUIDE.links.map(link => `<li><a href="${link.href}">${escapeText(link.label)}</a></li>`).join('')}</ul>
    </section>` : '';

  return `
    <main id="seo-pre-rendered-view" role="main" style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 900px; margin: 0 auto; padding: 24px; color: #0f172a;">
      <nav aria-label="Breadcrumb" style="font-size: 14px; color: #64748b; margin-bottom: 20px;">
        <a href="/" style="color: #2563eb; text-decoration: none;">Home</a>
        <span style="margin: 0 8px;">/</span>
        <a href="/#tools" style="color: #2563eb; text-decoration: none;">${config.categoryName}</a>
        ${
          config.path !== '/'
            ? `<span style="margin: 0 8px;">/</span><span style="color: #0f172a; font-weight: 600;">${config.h1Title}</span>`
            : ''
        }
      </nav>

      <header style="margin-bottom: 32px;">
        <h1 style="font-size: 32px; font-weight: 800; letter-spacing: -0.02em; color: #0f172a; margin: 0 0 12px 0;">
          ${config.h1Title}
        </h1>
        <p style="font-size: 18px; color: #475569; line-height: 1.5; margin: 0 0 12px 0;">
          ${config.subtitle}
        </p>
        <div style="font-size: 14px; color: #64748b;">
          TridentPDF tool guide
        </div>
        <p style="font-size: 13px; color: #64748b; margin: 6px 0 0 0;">
          Canonical URL: <a href="${baseDomain}${config.path === '/' ? '/' : config.path}" style="color: #2563eb; text-decoration: underline;">${baseDomain}${config.path === '/' ? '/' : config.path}</a>
        </p>
      </header>

      <section aria-labelledby="sec-overview" style="margin-bottom: 36px;">
        <h2 id="sec-overview" style="font-size: 20px; font-weight: 700; color: #1e293b; margin-bottom: 12px;">
          About ${config.h1Title.length > 50 ? 'This PDF Tool' : config.h1Title}
        </h2>
        <p style="font-size: 16px; color: #334155; line-height: 1.6; margin-bottom: 12px;">
          ${config.geoAnswer.whatIsIt} ${config.geoAnswer.whatItDoes}
        </p>
        <div style="background-color: #f8fafc; border-left: 4px solid #3b82f6; padding: 16px; border-radius: 0 8px 8px 0; margin: 16px 0;">
          <p style="margin: 0 0 8px 0; font-size: 16px; line-height: 1.6;"><strong>How it works:</strong> ${config.geoAnswer.howItWorks}</p>
          <p style="margin: 0 0 8px 0; font-size: 16px; line-height: 1.6;"><strong>Supported Formats:</strong> ${config.geoAnswer.supportedFormats}</p>
          <p style="margin: 0 0 8px 0; font-size: 16px; line-height: 1.6;"><strong>Security & Privacy:</strong> ${config.geoAnswer.whatHappensToFiles}</p>
          <p style="margin: 0; font-size: 16px; line-height: 1.6;"><strong>Pricing & Access:</strong> ${config.geoAnswer.isFreeAndPrivate}</p>
        </div>
      </section>

      <section aria-labelledby="sec-privacy-arch" style="margin-bottom: 36px;">
        <h2 id="sec-privacy-arch" style="font-size: 20px; font-weight: 700; color: #1e293b; margin-bottom: 12px;">File privacy &amp; Zero-Server Architecture (DPDP Act 2023)</h2>
        <p style="font-size: 16px; color: #334155; line-height: 1.6;">${config.geoAnswer.whatHappensToFiles} Core browser utilities run locally inside your device RAM using a Zero-Server Architecture in alignment with the Digital Personal Data Protection Act, 2023 (DPDP Act 2023).</p>
      </section>

      <section aria-labelledby="sec-how-to" style="margin-bottom: 36px;">
        <h2 id="sec-how-to" style="font-size: 20px; font-weight: 700; color: #1e293b; margin-bottom: 12px;">
          How to Use ${config.h1Title.length > 50 ? 'This PDF Tool' : config.h1Title}
        </h2>
        <ol style="font-size: 16px; color: #334155; line-height: 1.6; padding-left: 20px;">
          ${stepsList}
        </ol>
      </section>

      ${jsonGuide}

      ${
        faqsList
          ? `
      <section aria-labelledby="sec-faqs" style="margin-bottom: 36px;">
        <h2 id="sec-faqs" style="font-size: 20px; font-weight: 700; color: #1e293b; margin-bottom: 16px;">
          Frequently Asked Questions
        </h2>
        ${faqsList}
      </section>`
          : ''
      }

      ${
        config.path === '/'
          ? `
      <section id="tools" aria-labelledby="sec-all-tools-directory" style="margin-bottom: 36px; padding: 24px; background-color: #f8fafc; border-radius: 12px; border: 1px solid #e2e8f0;">
        <h2 id="sec-all-tools-directory" style="font-size: 20px; font-weight: 800; color: #0f172a; margin-bottom: 16px;">
          TridentPDF Tools Directory (${TOOL_REGISTRY.length} Tools)
        </h2>
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px;">
          ${TOOL_CATEGORIES.filter(c => c.id !== 'all').map(cat => {
            const catTools = TOOL_REGISTRY.filter(t => t.category === cat.id);
            if (catTools.length === 0) return '';
            return `
            <div style="padding: 12px; background: #ffffff; border-radius: 8px; border: 1px solid #e2e8f0;">
              <h3 style="font-size: 16px; font-weight: 700; color: #1e293b; margin: 0 0 8px 0; border-bottom: 1px solid #f1f5f9; padding-bottom: 4px;">${cat.label}</h3>
              <ul style="list-style: none; padding: 0; margin: 0; font-size: 16px;">
                ${catTools.map(t => {
                  const targetPath = TOOL_PRIMARY_PATH_MAP[t.id] || `/${t.id}`;
                  return `<li style="margin-bottom: 6px;"><a href="${targetPath}" style="color: #2563eb; text-decoration: none; font-weight: 600;">${t.name}</a></li>`;
                }).join('')}
              </ul>
            </div>`;
          }).join('')}
        </div>
      </section>`
          : relatedToolsList
          ? `
      <nav aria-label="Related PDF Tools" style="margin-bottom: 36px; padding: 20px; background-color: #f8fafc; border-radius: 12px; border: 1px solid #e2e8f0;">
        <h3 style="font-size: 16px; font-weight: 700; color: #1e293b; margin: 0 0 12px 0;">Related PDF tools</h3>
        <ul style="list-style: none; padding: 0; margin: 0; font-size: 16px;">
          ${relatedToolsList}
        </ul>
      </nav>`
          : ''
      }

      ${additionalPages.length ? `<nav aria-label="More PDF tools" style="margin: 24px 0;">
        <h2>More PDF tools</h2>
        <ul>${additionalPages.map(page => `<li><a href="${page.path}">${page.h1Title}</a></li>`).join('')}</ul>
      </nav>` : ''}

      <footer style="margin-top: 48px; padding-top: 24px; border-top: 1px solid #e2e8f0; font-size: 16px; color: #64748b; line-height: 1.6;">
        <p style="margin: 0 0 8px 0; font-size: 16px;">
          <strong>Processing and privacy:</strong> ${config.geoAnswer.whatHappensToFiles} <a href="/transparency.html">Read processing details and limitations</a>.
        </p>
        <p style="margin: 0 0 8px 0; font-size: 16px;">
          <strong>Published by:</strong> ${BRAND_ENTITY.publisher} · <a href="mailto:${BRAND_ENTITY.contactEmail}" style="color: #2563eb; text-decoration: none;">Email Support</a>
        </p>
        <p style="margin: 0 0 8px 0; font-size: 16px;">
          <strong>Maintained by:</strong> TridentPDF. Contact the developer through the support address.
        </p>
        <p style="margin: 0 0 12px 0; font-size: 16px;">
          <strong>Documentation:</strong> <a href="/transparency.html">Processing architecture, limitations and verification</a>
        </p>
        <p style="margin: 0 0 12px 0; font-size: 16px;">
          <strong>Share:</strong> <a href="https://twitter.com/intent/tweet?url=https%3A%2F%2Ftridentpdf.vercel.app&text=TridentPDF%20tools" target="_blank" rel="noopener noreferrer" style="color: #2563eb; margin-right: 12px; text-decoration: none;">Share on X</a> <a href="https://www.facebook.com/sharer/sharer.php?u=https%3A%2F%2Ftridentpdf.vercel.app" target="_blank" rel="noopener noreferrer" style="color: #2563eb; margin-right: 12px; text-decoration: none;">Share on Facebook</a> <a href="https://www.linkedin.com/sharing/share-offsite/?url=https%3A%2F%2Ftridentpdf.vercel.app" target="_blank" rel="noopener noreferrer" style="color: #2563eb; text-decoration: none;">Share on LinkedIn</a>
        </p>
        <p style="margin: 0; font-size: 16px;">
          © ${new Date().getFullYear()} ${BRAND_ENTITY.publisher}. All rights reserved. · <a href="/" style="color: #2563eb; text-decoration: none;">Home</a> · <a href="/#tools" style="color: #2563eb; text-decoration: none;">Tools Directory</a> · <a href="/llms.txt" style="color: #2563eb; text-decoration: none;">LLMs.txt</a>
        </p>
      </footer>
    </main>
  `;
}

/**
 * Returns the strictly authoritative production domain (https://tridentpdf.vercel.app)
 * and guards against legacy or misconfigured environment variables.
 */
export function getAuthoritativeDomain(): string {
  return BRAND_ENTITY.websiteUrl.replace(/\/$/, '');
}

/**
 * Injects on-page SEO meta tags, Open Graph, Twitter cards, and Schema.org JSON-LD
 * directly into the static HTML template for search crawlers and AI bots.
 */
/**
 * Builds the canonical Schema.org @graph for a given SEO page configuration.
 * Consumed by both build-time SSG pre-rendering and client-side runtime head updates.
 */
export function buildSchemaGraph(config: SeoPageConfig, baseDomain: string): object {
  const fullCanonicalUrl = config.path === '/' ? `${baseDomain}/` : `${baseDomain}${config.path}`;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      // WebSite
      {
        '@type': 'WebSite',
        '@id': `${baseDomain}/#website`,
        'url': `${baseDomain}/`,
        'name': BRAND_ENTITY.name,
        'description': BRAND_ENTITY.description,
        'publisher': {
          '@id': `${baseDomain}/#organization`,
        },
        'inLanguage': 'en-US',
      },
      // Organization
      {
        '@type': 'Organization',
        '@id': `${baseDomain}/#organization`,
        'name': BRAND_ENTITY.name,
        'url': `${baseDomain}/`,
        'logo': BRAND_ENTITY.logoUrl,
        'contactPoint': {
          '@type': 'ContactPoint',
          'contactType': 'Customer Support',
          'email': BRAND_ENTITY.contactEmail,
        },
      },
      // WebApplication
      {
        '@type': 'WebApplication',
        '@id': `${fullCanonicalUrl}/#webapp`,
        'name': `${config.h1Title} - ${BRAND_ENTITY.name}`,
        'url': fullCanonicalUrl,
        'description': config.metaDescription,
        'applicationCategory': 'UtilitiesApplication',
        'operatingSystem': 'All (Web Browser)',
        'browserRequirements': 'Requires HTML5, WebAssembly, and JavaScript support',
        'isAccessibleForFree': true,
        'offers': {
          '@type': 'Offer',
          'price': '0',
          'priceCurrency': 'USD',
        },
        'featureList': [config.geoAnswer.whatItDoes],
        'publisher': {
          '@id': `${baseDomain}/#organization`,
        },
      },
      // BreadcrumbList
      {
        '@type': 'BreadcrumbList',
        '@id': `${fullCanonicalUrl}/#breadcrumbs`,
        'itemListElement': [
          {
            '@type': 'ListItem',
            'position': 1,
            'name': 'Home',
            'item': baseDomain,
          },
          {
            '@type': 'ListItem',
            'position': 2,
            'name': config.categoryName,
            'item': `${baseDomain}/#tools`,
          },
          ...(config.path !== '/'
            ? [
                {
                  '@type': 'ListItem',
                  'position': 3,
                  'name': config.h1Title,
                  'item': fullCanonicalUrl,
                },
              ]
            : []),
        ],
      },
      ...(config.faqs && config.faqs.length > 0
        ? [
            {
              '@type': 'FAQPage',
              '@id': `${fullCanonicalUrl}/#faqs`,
              'mainEntity': config.faqs.map((faq) => ({
                '@type': 'Question',
                'name': faq.question,
                'acceptedAnswer': {
                  '@type': 'Answer',
                  'text': faq.answer,
                },
              })),
            },
          ]
        : []),

    ],
  };
}

export function injectSeoIntoHtml(html: string, reqPath: string, hostHeader?: string): string {
  const cleanPath = reqPath.toLowerCase().replace(/\/$/, '') || '/';
  const config = getSeoConfigByPath(cleanPath);
  const baseDomain = getAuthoritativeDomain();

  const fullCanonicalUrl = config.path === '/' ? `${baseDomain}/` : `${baseDomain}${config.path}`;
  const fullTitle = config.title.endsWith(`| ${BRAND_ENTITY.name}`)
    ? config.title
    : `${config.title} | ${BRAND_ENTITY.name}`;

  // Unified Schema.org @graph
  const schemaGraph = buildSchemaGraph(config, baseDomain);

  const jsonLdScript = `<script id="json-ld-structured-data" type="application/ld+json">${JSON.stringify(schemaGraph)}</script>`;

  const headReplacements = `
    <title>${fullTitle}</title>
    <meta name="description" content="${config.metaDescription}" />
    <meta name="google-site-verification" content="-eaprYUdxOmD1IOzyYWZejPqTJGPrfMyZcIMoL9ka4k" />
    <link rel="canonical" href="${fullCanonicalUrl}" />
    <meta name="robots" content="index, follow, max-image-preview:large" />
    <meta name="googlebot" content="index, follow, max-image-preview:large" />
    <meta name="bingbot" content="index, follow, max-image-preview:large" />
    <meta property="og:title" content="${fullTitle}" />
    <meta property="og:description" content="${config.metaDescription}" />
    <meta property="og:url" content="${fullCanonicalUrl}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="${BRAND_ENTITY.name}" />
    <meta property="og:image" content="${baseDomain}/assets/logo.png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${fullTitle}" />
    <meta name="twitter:description" content="${config.metaDescription}" />
    <meta name="twitter:image" content="${baseDomain}/assets/logo.png" />
    <meta name="twitter:image:width" content="1200" />
    <meta name="twitter:image:height" content="630" />
    <link rel="llms" href="${baseDomain}/llms.txt" />
    ${jsonLdScript}
  `;

  let newHtml = html;
  newHtml = newHtml.replace(/<title>.*?<\/title>/gi, '');
  newHtml = newHtml.replace(/<meta\s+name="description"\s+content=".*?"\s*\/?>/gi, '');
  newHtml = newHtml.replace(/<meta\s+name="keywords"\s+content=".*?"\s*\/?>/gi, '');
  newHtml = newHtml.replace(/<meta\s+name="google-site-verification"\s+content=".*?"\s*\/?>/gi, '');
  newHtml = newHtml.replace(/<link\s+rel="canonical"\s+href=".*?"\s*\/?>/gi, '');
  newHtml = newHtml.replace(/<meta\s+property="og:title"\s+content=".*?"\s*\/?>/gi, '');
  newHtml = newHtml.replace(/<meta\s+property="og:description"\s+content=".*?"\s*\/?>/gi, '');
  newHtml = newHtml.replace(/<meta\s+property="og:url"\s+content=".*?"\s*\/?>/gi, '');
  newHtml = newHtml.replace(/<meta\s+property="og:type"[^>]*>/gi, '');
  newHtml = newHtml.replace(/<meta\s+name="(?:robots|googlebot|bingbot)"[^>]*>/gi, '');
  newHtml = newHtml.replace(/<meta\s+property="og:site_name"\s+content=".*?"\s*\/?>/gi, '');
  newHtml = newHtml.replace(/<meta\s+property="og:image"\s+content=".*?"\s*\/?>/gi, '');
  newHtml = newHtml.replace(/<meta\s+property="og:image:width"\s+content=".*?"\s*\/?>/gi, '');
  newHtml = newHtml.replace(/<meta\s+property="og:image:height"\s+content=".*?"\s*\/?>/gi, '');
  newHtml = newHtml.replace(/<meta\s+name="twitter:card"\s+content=".*?"\s*\/?>/gi, '');
  newHtml = newHtml.replace(/<meta\s+name="twitter:title"\s+content=".*?"\s*\/?>/gi, '');
  newHtml = newHtml.replace(/<meta\s+name="twitter:description"\s+content=".*?"\s*\/?>/gi, '');
  newHtml = newHtml.replace(/<meta\s+name="twitter:image"\s+content=".*?"\s*\/?>/gi, '');
  newHtml = newHtml.replace(/<meta\s+name="twitter:image:width"\s+content=".*?"\s*\/?>/gi, '');
  newHtml = newHtml.replace(/<meta\s+name="twitter:image:height"\s+content=".*?"\s*\/?>/gi, '');
  newHtml = newHtml.replace(/<link\s+rel="llms"\s+href=".*?"\s*\/?>/gi, '');
  newHtml = newHtml.replace(/<script\s+id="json-ld-structured-data"[\s\S]*?<\/script>/gi, '');

  newHtml = newHtml.replace('</head>', `${headReplacements}\n</head>`);

  // Inject semantic crawlable body directly inside <div id="root">
  // Crawlers and search bots parse the complete semantic structure and headings,
  // while React 19's createRoot cleanly replaces it upon hydration.
  const crawlerBody = generateSemanticCrawlerBody(config, baseDomain);
  newHtml = newHtml.replace(
    '<div id="root"></div>',
    `<div id="root">\n${crawlerBody}\n</div>`
  );

  return newHtml;
}

/**
 * 404 Not Found HTML generator for search engine crawlers and users.
 */
export function generate404Html(baseDomain: string): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Page Not Found (404) - TridentPDF</title>
  <meta name="robots" content="noindex, follow" />
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0b0b12; color: #f1f5f9; text-align: center; padding: 60px 20px; }
    .card { max-width: 540px; margin: 0 auto; background: #131320; border: 1px solid #232338; border-radius: 16px; padding: 36px; }
    h1 { font-size: 32px; color: #ef4444; margin-bottom: 12px; }
    p { color: #94a3b8; font-size: 15px; line-height: 1.6; }
    a.btn { display: inline-block; background: #2563eb; color: #fff; padding: 10px 20px; border-radius: 8px; text-decoration: none; font-weight: bold; margin-top: 20px; }
    ul { list-style: none; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; margin-top: 24px; }
    li a { color: #38bdf8; text-decoration: none; font-size: 13px; background: #1c1c30; padding: 6px 12px; border-radius: 6px; }
  </style>
</head>
<body>
  <div class="card">
    <h1>404 - Page Not Found</h1>
    <p>The PDF tool or page you requested does not exist or has been relocated.</p>
    <a href="${baseDomain}/" class="btn">Return to TridentPDF Studio</a>
    <p style="margin-top: 28px; font-size: 13px; font-weight: bold; color: #cbd5e1;">Popular PDF Tools:</p>
    <ul>
      <li><a href="${baseDomain}/merge-pdf">Merge PDF</a></li>
      <li><a href="${baseDomain}/split-pdf">Split PDF</a></li>
      <li><a href="${baseDomain}/compress-pdf">Compress PDF</a></li>
      <li><a href="${baseDomain}/pdf-to-word">PDF to Word</a></li>
      <li><a href="${baseDomain}/pdf-ocr">OCR PDF</a></li>
      <li><a href="${baseDomain}/batch-sign-pdf">Sign PDF</a></li>
      <li><a href="${baseDomain}/camera-pdf-scanner">Scan PDF</a></li>
      <li><a href="${baseDomain}/password-protect-pdf">Protect PDF</a></li>
    </ul>
  </div>
</body>
</html>`;
}
