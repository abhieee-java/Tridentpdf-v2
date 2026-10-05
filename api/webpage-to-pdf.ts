import { PDFDocument } from 'pdf-lib';

/**
 * SSRF Security Validator for URL inputs
 */
function validateUrl(inputUrl: string): { valid: boolean; normalizedUrl?: string; error?: string } {
  try {
    let urlToParse = inputUrl.trim();
    if (!/^https?:\/\//i.test(urlToParse)) {
      urlToParse = 'https://' + urlToParse;
    }

    const parsed = new URL(urlToParse);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { valid: false, error: 'Only HTTP and HTTPS protocols are supported.' };
    }

    const hostname = parsed.hostname.toLowerCase();

    // Block localhost & loopbacks
    if (
      hostname === 'localhost' ||
      hostname.endsWith('.localhost') ||
      hostname.endsWith('.local') ||
      hostname.endsWith('.internal') ||
      hostname.endsWith('.lan') ||
      hostname === '127.0.0.1' ||
      hostname === '0.0.0.0' ||
      hostname === '::1' ||
      hostname === 'metadata.google.internal' ||
      hostname === 'metadata'
    ) {
      return { valid: false, error: 'Access to localhost and internal networks is prohibited.' };
    }

    // Block private IP address spaces (RFC 1918 & RFC 3927)
    if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname)) {
      return { valid: false, error: 'Access to private internal network addresses is blocked.' };
    }
    if (/^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(hostname)) {
      return { valid: false, error: 'Access to corporate internal subnet addresses is blocked.' };
    }
    if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(hostname)) {
      return { valid: false, error: 'Access to local subnet addresses is blocked.' };
    }
    if (/^169\.254\.\d{1,3}\.\d{1,3}$/.test(hostname)) {
      return { valid: false, error: 'Access to link-local addresses is blocked.' };
    }

    return { valid: true, normalizedUrl: parsed.toString() };
  } catch {
    return { valid: false, error: 'Invalid URL format.' };
  }
}

export default async function handler(req: any, res: any) {
  // CORS & Security headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const BROWSERLESS_TOKEN = (process.env.BROWSERLESS_TOKEN || process.env.BROWSERLESS_API_KEY || '').trim();
  const isConfigured = Boolean(
    BROWSERLESS_TOKEN &&
    BROWSERLESS_TOKEN !== 'MY_BROWSERLESS_TOKEN' &&
    BROWSERLESS_TOKEN !== 'your_browserless_token' &&
    BROWSERLESS_TOKEN.length > 5
  );

  // GET: Health & Configuration Diagnostic
  if (req.method === 'GET') {
    return res.status(200).json({
      status: 'active',
      service: 'TridentPDF Webpage to PDF Engine',
      browserlessConfigured: isConfigured,
      message: isConfigured
        ? 'Browserless Cloud API is active and ready for webpage rendering.'
        : 'BROWSERLESS_TOKEN is not yet set in Vercel Environment Variables. Add BROWSERLESS_TOKEN from https://browserless.io to enable live webpage-to-PDF conversions on Vercel.',
      endpoints: {
        convert: 'POST /api/webpage-to-pdf'
      },
      timestamp: new Date().toISOString()
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  // POST: Webpage -> PDF Conversion
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const {
      url,
      mode = 'visual',
      format = 'a4',
      orientation = 'portrait',
      viewport = 'desktop',
      fullPage = true,
    } = body;

    if (!url || typeof url !== 'string') {
      return res.status(400).json({ error: 'Missing required "url" parameter.' });
    }

    const validation = validateUrl(url);
    if (!validation.valid || !validation.normalizedUrl) {
      return res.status(400).json({ error: validation.error || 'Invalid or prohibited URL.' });
    }

    const targetUrl = validation.normalizedUrl;
    const isMobile = viewport === 'mobile';

    // Verify Browserless Token presence
    if (!isConfigured) {
      return res.status(503).json({
        error: 'The Webpage to PDF feature requires a Browserless Cloud API token on Vercel. Please add BROWSERLESS_TOKEN to your Vercel Project Settings > Environment Variables (free tokens available at https://browserless.io).',
        code: 'BROWSERLESS_TOKEN_REQUIRED',
        configured: false
      });
    }

    // Standard Browserless endpoints (tries modern chrome.browserless.io first, then production-sfo fallback)
    const browserlessHost = process.env.BROWSERLESS_HOST || 'https://chrome.browserless.io';
    const fallbackHost = 'https://production-sfo.browserless.io';

    let pdfBytes: Uint8Array | null = null;
    let usedEngine = 'Browserless Cloud Engine';
    let docTitle = 'webpage';

    try {
      const parsedUrl = new URL(targetUrl);
      docTitle = parsedUrl.hostname.replace(/^www\./, '');
    } catch {}

    // 1. Document Mode (Pure Vector PDF with CSS Print styles)
    if (mode === 'document') {
      let blRes = await fetch(`${browserlessHost}/pdf?token=${BROWSERLESS_TOKEN}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: targetUrl,
          options: {
            format: format === 'letter' ? 'Letter' : 'A4',
            landscape: orientation === 'landscape',
            printBackground: true,
            margin: { top: '8mm', right: '8mm', bottom: '8mm', left: '8mm' },
          },
          gotoOptions: { waitUntil: 'domcontentloaded', timeout: 35000 },
        }),
      });

      // Failover to secondary regional host if primary fails
      if (!blRes.ok && browserlessHost !== fallbackHost) {
        blRes = await fetch(`${fallbackHost}/pdf?token=${BROWSERLESS_TOKEN}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: targetUrl,
            options: {
              format: format === 'letter' ? 'Letter' : 'A4',
              landscape: orientation === 'landscape',
              printBackground: true,
              margin: { top: '8mm', right: '8mm', bottom: '8mm', left: '8mm' },
            },
            gotoOptions: { waitUntil: 'domcontentloaded', timeout: 35000 },
          }),
        });
      }

      if (!blRes.ok) {
        const errorText = await blRes.text().catch(() => '');
        throw new Error(`Browserless API error (${blRes.status}): ${errorText.slice(0, 200) || blRes.statusText}`);
      }

      const ab = await blRes.arrayBuffer();
      pdfBytes = new Uint8Array(ab);
      usedEngine = 'Browserless Cloud PDF';
    } else {
      // 2. Visual Screenshot Mode (Rasterized High-DPI Visual Snapshot to PDF)
      let blRes = await fetch(`${browserlessHost}/screenshot?token=${BROWSERLESS_TOKEN}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: targetUrl,
          options: { fullPage: Boolean(fullPage), type: 'png' },
          viewport: {
            width: isMobile ? 390 : 1440,
            height: isMobile ? 844 : 900,
            deviceScaleFactor: 2,
            isMobile: isMobile,
          },
          gotoOptions: { waitUntil: 'domcontentloaded', timeout: 35000 },
        }),
      });

      if (!blRes.ok && browserlessHost !== fallbackHost) {
        blRes = await fetch(`${fallbackHost}/screenshot?token=${BROWSERLESS_TOKEN}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: targetUrl,
            options: { fullPage: Boolean(fullPage), type: 'png' },
            viewport: {
              width: isMobile ? 390 : 1440,
              height: isMobile ? 844 : 900,
              deviceScaleFactor: 2,
              isMobile: isMobile,
            },
            gotoOptions: { waitUntil: 'domcontentloaded', timeout: 35000 },
          }),
        });
      }

      if (!blRes.ok) {
        const errorText = await blRes.text().catch(() => '');
        throw new Error(`Browserless API error (${blRes.status}): ${errorText.slice(0, 200) || blRes.statusText}`);
      }

      const pngBuffer = Buffer.from(await blRes.arrayBuffer());
      const pdfDoc = await PDFDocument.create();
      const embeddedPng = await pdfDoc.embedPng(pngBuffer);

      let pageWidthPt = format === 'letter' ? 612 : 595.28;
      let pageHeightPt = format === 'letter' ? 792 : 841.89;
      if (orientation === 'landscape') {
        [pageWidthPt, pageHeightPt] = [pageHeightPt, pageWidthPt];
      }

      const imgWidth = embeddedPng.width;
      const imgHeight = embeddedPng.height;
      const targetAspect = pageHeightPt / pageWidthPt;
      const sliceHeightPx = Math.floor(imgWidth * targetAspect);
      const totalPages = Math.max(1, Math.ceil(imgHeight / sliceHeightPx));

      // If page is short or single screen, render single page
      if (totalPages <= 1) {
        const drawHeightPt = (imgHeight / imgWidth) * pageWidthPt;
        const page = pdfDoc.addPage([pageWidthPt, Math.max(pageHeightPt, drawHeightPt)]);
        page.drawImage(embeddedPng, {
          x: 0,
          y: Math.max(pageHeightPt, drawHeightPt) - drawHeightPt,
          width: pageWidthPt,
          height: drawHeightPt,
        });
      } else {
        // Multi-page document
        const drawHeightPt = (imgHeight / imgWidth) * pageWidthPt;
        const page = pdfDoc.addPage([pageWidthPt, drawHeightPt]);
        page.drawImage(embeddedPng, {
          x: 0,
          y: 0,
          width: pageWidthPt,
          height: drawHeightPt,
        });
      }

      pdfBytes = await pdfDoc.save();
      usedEngine = 'Browserless Cloud Visual Screenshot';
    }

    if (!pdfBytes || pdfBytes.length === 0) {
      throw new Error('Browserless returned 0 bytes for the rendered PDF.');
    }

    const filename = `${docTitle.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40) || 'webpage'}.pdf`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('X-Engine', usedEngine);
    res.setHeader('X-Doc-Title', encodeURIComponent(docTitle));
    res.setHeader('X-Page-Count', '1');

    return res.status(200).send(Buffer.from(pdfBytes));
  } catch (error: any) {
    console.error('[Webpage to PDF Handler Error]:', error);
    return res.status(500).json({
      error: error?.message || 'Failed to convert webpage to PDF.',
      code: 'CONVERSION_FAILED',
    });
  }
}
