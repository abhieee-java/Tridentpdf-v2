# TridentPDF — Claude-SEO Strategic Action Plan

**Domain:** `https://tridentpdf.vercel.app`  
**Execution Horizon:** Immediate, Week 1, Month 1, Ongoing

---

## Phase 1: Immediate Production Landings (Completed in this Turn)

1. **Fix Title Length & Duplicate Brand Suffix**:
   - Resolved `/sign-pdf` title from `Sign PDF Online Free | TridentPDF (Digital Signature Studio)` to `Sign PDF Online Free - Digital Signature Studio | TridentPDF`.
   - Result: 0 title length warnings across all 75 routes.

2. **Standardize `llms.txt` for Lighthouse Agentic Compliance**:
   - Converted plain URL lists into proper markdown links (`[Name](URL): description`) inside H2 sections.
   - Fixed all format notes from `agentic_check.py`.

3. **Deploy Extended Documentation Manifest (`llms-full.txt`)**:
   - Created `/llms-full.txt` detailing the 25 in-browser PDF tools, WebAssembly architecture, and DPDP Act 2023 legal compliance.

4. **Deploy AI Resource Catalog (`/.well-known/ai-catalog.json`)**:
   - Created standardized catalog manifest for autonomous web agents and AI discovery crawlers.

5. **Inject Speculation Rules API**:
   - Added `<script type="speculationrules">` in `index.html` to enable instant, zero-latency pre-rendering in modern browsers.

---

## Phase 2: IndexNow Real-Time Discovery (Week 1)

1. **Trigger IndexNow Submission**:
   - Submit all 75 canonical URLs to Microsoft Bing, Yandex, and IndexNow participating search engines.
   - Allows instant indexation of newly pre-rendered routes without waiting for crawler discovery cycles.

2. **Search Console XML Sitemap Resubmission**:
   - Confirm Google Search Console receives `https://tridentpdf.vercel.app/sitemap.xml` with 75 discovered URLs.

---

## Phase 3: Continuous Drift Monitoring & CWV Field Tracking (Monthly)

1. **Run `drift_baseline.py`**:
   - Establish baseline snapshot using `claude-seo run drift_baseline.py https://tridentpdf.vercel.app` to track any unintended metadata or content regressions.

2. **Monitor CrUX Core Web Vitals**:
   - Track 75th percentile LCP (<2.5s) and INP (<200ms) across desktop and mobile devices.
