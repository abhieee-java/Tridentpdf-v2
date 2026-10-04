import { PDFDocument } from 'pdf-lib';

export interface WebpageToPdfRequest {
  url: string;
  mode?: 'visual' | 'document';
  format?: 'a4' | 'letter';
  orientation?: 'portrait' | 'landscape';
  viewport?: 'desktop' | 'mobile';
  renderDelay?: number;
  fullPage?: boolean;
  signal?: AbortSignal;
}

export interface WebpageToPdfResponse {
  pdfBytes: Uint8Array;
  filename: string;
  pageCount: number;
  fileSize: number;
  title: string;
  engine: string;
  blobUrl: string;
}

/**
 * SSRF & Security URL Validator (Client-side fast feedback)
 */
export function validateWebpageUrl(inputUrl: string): {
  isValid: boolean;
  sanitizedUrl?: string;
  error?: string;
} {
  const trimmed = (inputUrl || '').trim();
  if (!trimmed) {
    return { isValid: false, error: 'Please enter a webpage URL.' };
  }

  // Explicit check for forbidden protocols before prepending https://
  if (/^(file|javascript|data|blob|vbscript|ftp):/i.test(trimmed)) {
    return {
      isValid: false,
      error: 'Protocol is not supported. Only http:// and https:// URLs are permitted.',
    };
  }

  let fullUrl = trimmed;
  if (!/^https?:\/\//i.test(fullUrl)) {
    fullUrl = `https://${fullUrl}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(fullUrl);
  } catch {
    return { isValid: false, error: 'Invalid URL format. Please enter a valid web address.' };
  }

  const protocol = parsed.protocol.toLowerCase();
  if (protocol !== 'http:' && protocol !== 'https:') {
    return {
      isValid: false,
      error: `Protocol "${protocol}" is not supported. Only http:// and https:// URLs are permitted.`,
    };
  }

  const hostname = parsed.hostname.toLowerCase();

  // Block localhost & loopbacks
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname === '127.0.0.1' ||
    hostname === '0.0.0.0' ||
    hostname === '::1'
  ) {
    return {
      isValid: false,
      error: 'Access to localhost and internal loopback addresses is prohibited.',
    };
  }

  // Block private IPv4 ranges
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname)) {
    return { isValid: false, error: 'Access to private internal network addresses is blocked.' };
  }
  if (/^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(hostname)) {
    return { isValid: false, error: 'Access to private corporate network addresses is blocked.' };
  }
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(hostname)) {
    return { isValid: false, error: 'Access to local router and subnet addresses is blocked.' };
  }
  if (/^169\.254\.\d{1,3}\.\d{1,3}$/.test(hostname) || hostname === 'metadata.google.internal') {
    return { isValid: false, error: 'Access to cloud instance metadata services is blocked.' };
  }

  return { isValid: true, sanitizedUrl: parsed.toString() };
}

/**
 * Execute Webpage → PDF Conversion via Server-Side Headless Chromium
 */
export async function convertWebpageToServerPdf(
  options: WebpageToPdfRequest,
  onStepChange?: (step: string) => void
): Promise<WebpageToPdfResponse> {
  onStepChange?.('Validating webpage URL & security rules...');
  const validation = validateWebpageUrl(options.url);
  if (!validation.isValid || !validation.sanitizedUrl) {
    throw new Error(validation.error || 'Invalid webpage URL provided.');
  }

  onStepChange?.('Connecting to server rendering engine...');
  await new Promise((r) => setTimeout(r, 300));

  onStepChange?.('Executing client scripts, dynamic DOM & CSS styles...');

  let response: globalThis.Response;
  try {
    response = await fetch('/api/webpage-to-pdf', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/pdf, application/json',
      },
      signal: options.signal,
      body: JSON.stringify({
        url: validation.sanitizedUrl,
        mode: options.mode || 'visual',
        format: options.format || 'a4',
        orientation: options.orientation || 'portrait',
        viewport: options.viewport || 'desktop',
        renderDelay: options.renderDelay ?? 1500,
        fullPage: options.fullPage ?? true,
      }),
    });
  } catch (fetchErr: any) {
    if (fetchErr?.name === 'AbortError') {
      throw new Error('Webpage conversion was cancelled.');
    }
    throw new Error(
      `Network error connecting to conversion server: ${fetchErr?.message || 'Check your internet connection.'}`
    );
  }

  if (!response.ok) {
    let errorMsg = '';
    try {
      const errJson = await response.json();
      if (errJson.error) {
        errorMsg = errJson.error;
      }
    } catch {
      try {
        const text = await response.text();
        if (text && text.trim().length > 0) {
          errorMsg = text.slice(0, 300);
        }
      } catch {}
    }

    if (!errorMsg) {
      if (response.status === 400) {
        errorMsg = 'Invalid URL or requested format. Please check the address.';
      } else if (response.status === 401 || response.status === 403) {
        errorMsg = 'The target website requires authentication or has blocked automated requests.';
      } else if (response.status === 429) {
        errorMsg = 'Rate limit exceeded. The destination website is temporarily throttling requests.';
      } else if (response.status >= 500) {
        errorMsg = 'Server conversion error. The page could not be fully rendered.';
      } else {
        errorMsg = `Conversion request failed with status code ${response.status}.`;
      }
    }

    throw new Error(errorMsg);
  }

  onStepChange?.('Capturing rendered webpage & paginating PDF...');

  const arrayBuffer = await response.arrayBuffer();
  const pdfBytes = new Uint8Array(arrayBuffer);

  if (pdfBytes.length === 0) {
    throw new Error('Server returned an empty PDF document.');
  }

  // Extract response headers
  const pageCountHeader = response.headers.get('X-Page-Count');
  const titleHeader = response.headers.get('X-Doc-Title');
  const engineHeader = response.headers.get('X-Engine') || 'Chromium Native';
  const disposition = response.headers.get('Content-Disposition') || '';

  let pageCount = pageCountHeader ? parseInt(pageCountHeader, 10) : 1;
  if (isNaN(pageCount) || pageCount < 1) {
    try {
      const doc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
      pageCount = doc.getPageCount();
    } catch {
      pageCount = 1;
    }
  }

  let title = 'webpage';
  if (titleHeader) {
    try {
      title = decodeURIComponent(titleHeader);
    } catch {
      title = titleHeader;
    }
  }

  let filename = `${title.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40) || 'webpage'}.pdf`;
  const filenameMatch = disposition.match(/filename="?([^";]+)"?/i);
  if (filenameMatch && filenameMatch[1]) {
    filename = filenameMatch[1];
  }

  const blob = new Blob([pdfBytes], { type: 'application/pdf' });
  const blobUrl = URL.createObjectURL(blob);

  onStepChange?.('PDF generated successfully!');

  return {
    pdfBytes,
    filename,
    pageCount,
    fileSize: pdfBytes.length,
    title,
    engine: engineHeader,
    blobUrl,
  };
}
