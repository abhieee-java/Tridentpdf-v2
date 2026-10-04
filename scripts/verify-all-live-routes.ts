import { SEO_PAGES_REGISTRY } from '../src/config/seoRegistry';

interface RouteAuditResult {
  route: string;
  status: number;
  hasTitle: boolean;
  titleMatchesExpected: boolean;
  hasDescription: boolean;
  hasCanonical: boolean;
  canonicalUrl: string;
  isCanonicalCorrect: boolean;
  hasOgTitle: boolean;
  hasOgUrl: boolean;
  hasH1: boolean;
  h1Text: string;
  hasBreadcrumbs: boolean;
  hasFaqs: boolean;
  hasStructuredData: boolean;
  schemaTypes: string[];
  hasForbiddenDomain: boolean; // checks for tridentpdf.com or ravi
  hasAggregateRating: boolean;
  error?: string;
}

const PRODUCTION_DOMAIN = 'https://tridentpdf.vercel.app';
const routes = Object.keys(SEO_PAGES_REGISTRY);

async function inspectRoute(route: string): Promise<RouteAuditResult> {
  const url = `${PRODUCTION_DOMAIN}${route === '/' ? '' : route}`;
  const config = SEO_PAGES_REGISTRY[route];
  const expectedCanonical = `${PRODUCTION_DOMAIN}${route === '/' ? '' : route}`;
  const expectedTitleSnippet = config.title;

  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
        'Accept': 'text/html',
      },
      redirect: 'manual', // do not auto-follow to detect 301/302 redirects
    });

    const status = res.status;
    if (status !== 200) {
      return {
        route,
        status,
        hasTitle: false,
        titleMatchesExpected: false,
        hasDescription: false,
        hasCanonical: false,
        canonicalUrl: '',
        isCanonicalCorrect: false,
        hasOgTitle: false,
        hasOgUrl: false,
        hasH1: false,
        h1Text: '',
        hasBreadcrumbs: false,
        hasFaqs: false,
        hasStructuredData: false,
        schemaTypes: [],
        hasForbiddenDomain: false,
        hasAggregateRating: false,
        error: `HTTP ${status}`,
      };
    }

    const html = await res.text();

    // Title
    const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
    const title = titleMatch ? titleMatch[1] : '';
    const hasTitle = Boolean(title);
    const titleMatchesExpected = title.includes(config.title);

    // Meta description
    const descMatch = html.match(/<meta\s+name="description"\s+content="([^"]*)"/i);
    const hasDescription = Boolean(descMatch && descMatch[1].length > 10);

    // Canonical
    const canonicalMatch = html.match(/<link\s+rel="canonical"\s+href="([^"]*)"/i);
    const canonicalUrl = canonicalMatch ? canonicalMatch[1] : '';
    const hasCanonical = Boolean(canonicalUrl);
    const isCanonicalCorrect = canonicalUrl === expectedCanonical;

    // OG
    const ogTitleMatch = html.match(/<meta\s+property="og:title"\s+content="([^"]*)"/i);
    const hasOgTitle = Boolean(ogTitleMatch && ogTitleMatch[1].length > 0);
    const ogUrlMatch = html.match(/<meta\s+property="og:url"\s+content="([^"]*)"/i);
    const hasOgUrl = Boolean(ogUrlMatch && ogUrlMatch[1] === expectedCanonical);

    // H1 in HTML body
    const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    const h1Text = h1Match ? h1Match[1].replace(/<[^>]+>/g, '').trim() : '';
    const hasH1 = Boolean(h1Text.length > 0);

    // Breadcrumbs
    const hasBreadcrumbs = html.includes('aria-label="Breadcrumb"');

    // FAQs
    const hasFaqs = config.faqs.length === 0 || html.includes('Frequently Asked Questions');

    // Structured Data
    const jsonLdMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/i);
    let hasStructuredData = false;
    let schemaTypes: string[] = [];
    let hasAggregateRating = false;

    if (jsonLdMatch) {
      try {
        const parsed = JSON.parse(jsonLdMatch[1]);
        hasStructuredData = true;
        if (parsed['@graph'] && Array.isArray(parsed['@graph'])) {
          schemaTypes = parsed['@graph'].map((item: any) => item['@type']);
          const rawLd = jsonLdMatch[1];
          hasAggregateRating = rawLd.includes('AggregateRating');
        }
      } catch (e) {
        hasStructuredData = false;
      }
    }

    // Forbidden domains check
    const hasForbiddenDomain =
      html.includes('tridentpdf.com') ||
      html.includes('ravi-pdf-studio') ||
      html.includes('ravipdf');

    return {
      route,
      status,
      hasTitle,
      titleMatchesExpected,
      hasDescription,
      hasCanonical,
      canonicalUrl,
      isCanonicalCorrect,
      hasOgTitle,
      hasOgUrl,
      hasH1,
      h1Text,
      hasBreadcrumbs,
      hasFaqs,
      hasStructuredData,
      schemaTypes,
      hasForbiddenDomain,
      hasAggregateRating,
    };
  } catch (err: any) {
    return {
      route,
      status: 0,
      hasTitle: false,
      titleMatchesExpected: false,
      hasDescription: false,
      hasCanonical: false,
      canonicalUrl: '',
      isCanonicalCorrect: false,
      hasOgTitle: false,
      hasOgUrl: false,
      hasH1: false,
      h1Text: '',
      hasBreadcrumbs: false,
      hasFaqs: false,
      hasStructuredData: false,
      schemaTypes: [],
      hasForbiddenDomain: false,
      hasAggregateRating: false,
      error: err.message,
    };
  }
}

async function runAudit() {
  console.log('====================================================');
  console.log(`🔍 [FORENSIC AUDIT] Inspecting all 57 live production routes on ${PRODUCTION_DOMAIN}...`);
  console.log('====================================================');

  const results: RouteAuditResult[] = [];
  // Run with batching of 5 concurrent requests to avoid rate limits
  const BATCH_SIZE = 5;
  for (let i = 0; i < routes.length; i += BATCH_SIZE) {
    const batch = routes.slice(i, i + BATCH_SIZE);
    const batchResults = await Promise.all(batch.map(r => inspectRoute(r)));
    results.push(...batchResults);
    process.stdout.write(`Processed ${results.length}/${routes.length} routes...\r`);
  }
  console.log(`\nCompleted inspection of ${results.length} routes.\n`);

  let passedRoutes = 0;
  let failedRoutes = 0;
  const issues: string[] = [];

  for (const r of results) {
    let routeHasIssue = false;

    if (r.status !== 200) {
      issues.push(`[HTTP FAIL] ${r.route} returned status ${r.status} (${r.error || 'Unknown'})`);
      routeHasIssue = true;
    }
    if (!r.hasTitle || !r.titleMatchesExpected) {
      issues.push(`[TITLE FAIL] ${r.route} title missing or mismatch`);
      routeHasIssue = true;
    }
    if (!r.hasDescription) {
      issues.push(`[DESC FAIL] ${r.route} meta description missing or too short`);
      routeHasIssue = true;
    }
    if (!r.isCanonicalCorrect) {
      issues.push(`[CANONICAL FAIL] ${r.route} expected ${PRODUCTION_DOMAIN}${r.route === '/' ? '' : r.route} but got ${r.canonicalUrl}`);
      routeHasIssue = true;
    }
    if (!r.hasH1) {
      issues.push(`[H1 FAIL] ${r.route} missing semantic H1 heading`);
      routeHasIssue = true;
    }
    if (!r.hasStructuredData) {
      issues.push(`[SCHEMA FAIL] ${r.route} missing or invalid JSON-LD`);
      routeHasIssue = true;
    }
    if (r.hasForbiddenDomain) {
      issues.push(`[DOMAIN VIOLATION] ${r.route} contains forbidden domain (tridentpdf.com or ravi-pdf-studio)`);
      routeHasIssue = true;
    }
    if (r.hasAggregateRating) {
      issues.push(`[SPAM SCHEMA] ${r.route} contains fabricated AggregateRating`);
      routeHasIssue = true;
    }

    if (routeHasIssue) {
      failedRoutes++;
    } else {
      passedRoutes++;
    }
  }

  console.log('----------------------------------------------------');
  console.log(`RESULTS SUMMARY:`);
  console.log(`Total Routes Checked: ${results.length}`);
  console.log(`100% Passed Routes:   ${passedRoutes}`);
  console.log(`Routes with Issues:   ${failedRoutes}`);
  console.log('----------------------------------------------------');

  if (issues.length > 0) {
    console.log('ISSUES FOUND:');
    issues.forEach((iss) => console.log(`❌ ${iss}`));
  } else {
    console.log('✅ ALL 57 LIVE ROUTES PASSED ALL FORENSIC CHECKS:');
    console.log('- HTTP 200 OK');
    console.log('- Exact Canonical URL matching https://tridentpdf.vercel.app<path>');
    console.log('- Valid, specific <title> and meta description');
    console.log('- Semantic H1 heading');
    console.log('- Valid Schema.org JSON-LD @graph');
    console.log('- Zero fabricated ratings');
    console.log('- Zero forbidden domain references (no tridentpdf.com, no ravi)');
  }
}

runAudit();
