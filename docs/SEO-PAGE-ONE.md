# SEO page-one objective

Baseline: site-wide average Google Search Console position 24, as reported by the owner on 24 November 2026. The reporting period and filters are not verified. Do not treat this as an individual keyword's ranking.

## Acceptance targets
- First milestone: selected nonbranded queries reach average position 20 or better.
- Primary target: at least three relevant nonbranded queries maintain average positions 1–10 over a 28-day reporting window, each with at least 30 impressions. This is a project target, not a prediction or guarantee.
- Compare identical search type, country, device and date-window filters. Track clicks, impressions, CTR and position per query and canonical page. Do not optimize for aggregate position alone.
- Prioritize /pdf-to-json and /ask-ai-pdf based on the earlier Search Console export. Keep existing canonical URLs and the Vercel hostname.
- Preserve 54 canonical tool routes and existing redirects. Avoid keyword-only duplicate pages.

## Implemented in this iteration
- PDF to JSON title, descriptive heading, use cases, actual output fields and honest extraction limitations.
- JSONL export and bounded preview in the converter.
- Shared illustrative output documentation, Python and C# consumption examples.
- Contextual links from OCR and extraction tools; footer link to the JSON converter.
- Build-time JSONL unit checks and generated HTML content checks.

## Verification and next iterations
- Run npm run test:pdf-json and npm run build; inspect deployment and test a real PDF in the browser. Do not label illustrative output as a measured conversion result.
- Measure mobile Core Web Vitals using real-user data when available. Targets: LCP <= 2.5 s, INP <= 200 ms, CLS <= 0.1 at the 75th percentile. Record lab results separately.
- Collect representative sample documents (text, multi-column, tables, scans) with expected outputs; publish measured results only after running tests.
- Review the next comparable Search Console export, improve content and features where impressions demonstrate demand, and earn relevant editorial links through genuinely useful resources. No purchased link schemes, invented credentials or indexing guarantees.
- After a custom-domain migration, use permanent redirects and update canonical URLs and sitemap together.

References:
- https://developers.google.com/search/docs/fundamentals/creating-helpful-content
- https://developers.google.com/search/docs/fundamentals/seo-starter-guide
- https://developers.google.com/search/docs/crawling-indexing/links-crawlable
- https://developers.google.com/search/docs/appearance/core-web-vitals
