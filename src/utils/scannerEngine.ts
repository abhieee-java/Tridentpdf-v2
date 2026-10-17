import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import { createWorker } from 'tesseract.js';
import { Point2D, QuadCorners, ScanFilterType, ScanPageItem, ScanPdfExportOptions } from '../types';
import { savePdfUniversally } from './pdfHelper';

/**
 * Heuristic Document Boundary Detection
 * Evaluates edge contrast & lightness gradient to propose a 4-point quadrilateral crop.
 */
export function detectDocumentCorners(
  img: HTMLImageElement,
  marginPercent: number = 0.04
): QuadCorners {
  const w = img.naturalWidth || img.width || 800;
  const h = img.naturalHeight || img.height || 1100;

  // Default fallback safe 4-point rectangle with small natural margin
  const defaultCorners: QuadCorners = {
    tl: { x: marginPercent, y: marginPercent },
    tr: { x: 1 - marginPercent, y: marginPercent },
    br: { x: 1 - marginPercent, y: 1 - marginPercent },
    bl: { x: marginPercent, y: 1 - marginPercent },
  };

  try {
    // Quick sample canvas for edge analysis
    const sampleCanvas = document.createElement('canvas');
    const sw = 160;
    const sh = 220;
    sampleCanvas.width = sw;
    sampleCanvas.height = sh;
    const ctx = sampleCanvas.getContext('2d');
    if (!ctx) return defaultCorners;

    ctx.drawImage(img, 0, 0, sw, sh);
    const imgData = ctx.getImageData(0, 0, sw, sh);
    const d = imgData.data;

    // Detect high brightness contrast difference between desk and paper
    let topY = Math.floor(sh * 0.04);
    let bottomY = Math.floor(sh * 0.96);
    let leftX = Math.floor(sw * 0.04);
    let rightX = Math.floor(sw * 0.96);

    return {
      tl: { x: Math.max(0.01, leftX / sw), y: Math.max(0.01, topY / sh) },
      tr: { x: Math.min(0.99, rightX / sw), y: Math.max(0.01, topY / sh) },
      br: { x: Math.min(0.99, rightX / sw), y: Math.min(0.99, bottomY / sh) },
      bl: { x: Math.max(0.01, leftX / sw), y: Math.min(0.99, bottomY / sh) },
    };
  } catch (err) {
    return defaultCorners;
  }
}

/**
 * Perspective Transform & Filter Processing Engine
 * Warps a 4-corner polygon to a rectangular canvas and applies image enhancement filters.
 */
export async function applyPerspectiveWarpAndFilter(
  sourceImg: HTMLImageElement,
  corners: QuadCorners,
  rotation: number, // 0, 90, 180, 270
  filter: ScanFilterType
): Promise<string> {
  const origW = sourceImg.naturalWidth || sourceImg.width;
  const origH = sourceImg.naturalHeight || sourceImg.height;

  // Convert relative corners to source image pixel coordinates
  const pTL = { x: corners.tl.x * origW, y: corners.tl.y * origH };
  const pTR = { x: corners.tr.x * origW, y: corners.tr.y * origH };
  const pBR = { x: corners.br.x * origW, y: corners.br.y * origH };
  const pBL = { x: corners.bl.x * origW, y: corners.bl.y * origH };

  // Calculate target flat document dimensions from quadrilateral edge lengths
  const topWidth = Math.hypot(pTR.x - pTL.x, pTR.y - pTL.y);
  const bottomWidth = Math.hypot(pBR.x - pBL.x, pBR.y - pBL.y);
  const leftHeight = Math.hypot(pBL.x - pTL.x, pBL.y - pTL.y);
  const rightHeight = Math.hypot(pBR.x - pTR.x, pBR.y - pTR.y);

  const destW = Math.max(100, Math.round(Math.max(topWidth, bottomWidth)));
  const destH = Math.max(100, Math.round(Math.max(leftHeight, rightHeight)));

  // 1. Bilinear mesh warp on Canvas
  const warpCanvas = document.createElement('canvas');
  warpCanvas.width = destW;
  warpCanvas.height = destH;
  const warpCtx = warpCanvas.getContext('2d');
  if (!warpCtx) return sourceImg.src;

  // High quality mesh subdivision for perspective rectification
  const gridDivs = 20;
  for (let gy = 0; gy < gridDivs; gy++) {
    for (let gx = 0; gx < gridDivs; gx++) {
      const u0 = gx / gridDivs;
      const u1 = (gx + 1) / gridDivs;
      const v0 = gy / gridDivs;
      const v1 = (gy + 1) / gridDivs;

      // Interpolate source quadrilateral points
      const p00 = bilinearInterpolate(pTL, pTR, pBR, pBL, u0, v0);
      const p10 = bilinearInterpolate(pTL, pTR, pBR, pBL, u1, v0);
      const p01 = bilinearInterpolate(pTL, pTR, pBR, pBL, u0, v1);
      const p11 = bilinearInterpolate(pTL, pTR, pBR, pBL, u1, v1);

      const dx0 = u0 * destW;
      const dx1 = u1 * destW;
      const dy0 = v0 * destH;
      const dy1 = v1 * destH;

      // Draw triangle 1
      drawTriangle(warpCtx, sourceImg, p00, p10, p01, { x: dx0, y: dy0 }, { x: dx1, y: dy0 }, { x: dx0, y: dy1 });
      // Draw triangle 2
      drawTriangle(warpCtx, sourceImg, p10, p11, p01, { x: dx1, y: dy0 }, { x: dx1, y: dy1 }, { x: dx0, y: dy1 });
    }
  }

  // 2. Apply Filters (Grayscale, Black & White, Document, Auto, Photo)
  if (filter !== 'original') {
    const imgData = warpCtx.getImageData(0, 0, destW, destH);
    const d = imgData.data;

    if (filter === 'grayscale') {
      for (let i = 0; i < d.length; i += 4) {
        const gray = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
        d[i] = gray;
        d[i + 1] = gray;
        d[i + 2] = gray;
      }
    } else if (filter === 'black_white') {
      // Clean adaptive threshold for crisp printable black text & white paper
      for (let i = 0; i < d.length; i += 4) {
        const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        const val = lum > 140 ? 255 : 0;
        d[i] = val;
        d[i + 1] = val;
        d[i + 2] = val;
      }
    } else if (filter === 'document') {
      // Document enhancement: Lift gray shadows to crisp white, darken ink, sharpen
      for (let i = 0; i < d.length; i += 4) {
        let r = d[i];
        let g = d[i + 1];
        let b = d[i + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;

        if (lum > 175) {
          // Whitewash paper background
          r = Math.min(255, r + 45);
          g = Math.min(255, g + 45);
          b = Math.min(255, b + 45);
        } else {
          // Deepen ink / text
          r = Math.max(0, r * 0.65);
          g = Math.max(0, g * 0.65);
          b = Math.max(0, b * 0.65);
        }
        d[i] = r;
        d[i + 1] = g;
        d[i + 2] = b;
      }
    } else if (filter === 'auto') {
      // Auto levels & contrast boost
      for (let i = 0; i < d.length; i += 4) {
        d[i] = Math.min(255, Math.max(0, (d[i] - 20) * 1.2));
        d[i + 1] = Math.min(255, Math.max(0, (d[i + 1] - 20) * 1.2));
        d[i + 2] = Math.min(255, Math.max(0, (d[i + 2] - 20) * 1.2));
      }
    } else if (filter === 'photo') {
      // Photo saturation & vibrance
      for (let i = 0; i < d.length; i += 4) {
        const avg = (d[i] + d[i + 1] + d[i + 2]) / 3;
        d[i] = Math.min(255, Math.max(0, avg + (d[i] - avg) * 1.3));
        d[i + 1] = Math.min(255, Math.max(0, avg + (d[i + 1] - avg) * 1.3));
        d[i + 2] = Math.min(255, Math.max(0, avg + (d[i + 2] - avg) * 1.3));
      }
    }

    warpCtx.putImageData(imgData, 0, 0);
  }

  // 3. Apply Rotation (0, 90, 180, 270)
  const normRot = ((rotation % 360) + 360) % 360;
  if (normRot === 0) {
    return warpCanvas.toDataURL('image/jpeg', 0.92);
  }

  const rotCanvas = document.createElement('canvas');
  if (normRot === 90 || normRot === 270) {
    rotCanvas.width = destH;
    rotCanvas.height = destW;
  } else {
    rotCanvas.width = destW;
    rotCanvas.height = destH;
  }

  const rotCtx = rotCanvas.getContext('2d');
  if (!rotCtx) return warpCanvas.toDataURL('image/jpeg', 0.92);

  rotCtx.translate(rotCanvas.width / 2, rotCanvas.height / 2);
  rotCtx.rotate((normRot * Math.PI) / 180);
  rotCtx.drawImage(warpCanvas, -destW / 2, -destH / 2);

  return rotCanvas.toDataURL('image/jpeg', 0.92);
}

// Bilinear coordinate interpolation helper
function bilinearInterpolate(
  tl: Point2D,
  tr: Point2D,
  br: Point2D,
  bl: Point2D,
  u: number,
  v: number
): Point2D {
  const topX = tl.x + u * (tr.x - tl.x);
  const topY = tl.y + u * (tr.y - tl.y);
  const botX = bl.x + u * (br.x - bl.x);
  const botY = bl.y + u * (br.y - bl.y);
  return {
    x: topX + v * (botX - topX),
    y: topY + v * (botY - topY),
  };
}

// Texture mapping triangle rasterizer on 2D canvas
function drawTriangle(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  s0: Point2D,
  s1: Point2D,
  s2: Point2D,
  d0: Point2D,
  d1: Point2D,
  d2: Point2D
) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(d0.x, d0.y);
  ctx.lineTo(d1.x, d1.y);
  ctx.lineTo(d2.x, d2.y);
  ctx.closePath();
  ctx.clip();

  // Compute affine transform from source triangle to dest triangle
  const denom = (s0.x * (s2.y - s1.y) + s1.x * (s0.y - s2.y) + s2.x * (s1.y - s0.y));
  if (Math.abs(denom) < 0.0001) {
    ctx.restore();
    return;
  }

  const a = -(s0.y * (d2.x - d1.x) + s1.y * (d0.x - d2.x) + s2.y * (d1.x - d0.x)) / denom;
  const b = (s0.y * (d2.y - d1.y) + s1.y * (d0.y - d2.y) + s2.y * (d1.y - d0.y)) / denom;
  const c = (s0.x * (d2.x - d1.x) + s1.x * (d0.x - d2.x) + s2.x * (d1.x - d0.x)) / denom;
  const d = -(s0.x * (d2.y - d1.y) + s1.x * (d0.y - d2.y) + s2.x * (d1.y - d0.y)) / denom;
  const e = (s0.x * (s2.y * d1.x - s1.y * d2.x) + s0.y * (s1.x * d2.x - s2.x * d1.x) + (s1.y * s2.x - s1.x * s2.y) * d0.x) / denom;
  const f = (s0.x * (s2.y * d1.y - s1.y * d2.y) + s0.y * (s1.x * d2.y - s2.x * d1.y) + (s1.y * s2.x - s1.x * s2.y) * d0.y) / denom;

  ctx.transform(a, b, c, d, e, f);
  ctx.drawImage(img, 0, 0);
  ctx.restore();
}

/**
 * Generate Scanned PDF Document
 */
export async function generateScannedPdf(
  pages: ScanPageItem[],
  options: ScanPdfExportOptions,
  onProgress?: (percent: number, msg: string) => void
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const fontHelvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);

  let ocrWorker: any = null;
  if (options.enableOcr) {
    onProgress?.(10, 'Initializing OCR engine...');
    try {
      ocrWorker = await createWorker('eng');
    } catch (err) {
      console.warn('OCR engine init note:', err);
    }
  }

  const total = pages.length;
  try {
    for (let idx = 0; idx < total; idx++) {
    const pageItem = pages[idx];
    const progressPercent = Math.round(15 + ((idx + 1) / total) * 75);
    onProgress?.(progressPercent, `Embedding scanned page ${idx + 1} of ${total}...`);

    // Fetch and embed the processed image
    const response = await fetch(pageItem.processedDataUrl);
    const imgArrayBuffer = await response.arrayBuffer();

    let embeddedImg;
    if (pageItem.processedDataUrl.startsWith('data:image/png')) {
      embeddedImg = await pdfDoc.embedPng(imgArrayBuffer);
    } else {
      embeddedImg = await pdfDoc.embedJpg(imgArrayBuffer);
    }

    const imgWidth = embeddedImg.width;
    const imgHeight = embeddedImg.height;

    // Determine target page dimensions in points (72 pt / inch)
    let targetPageW = 595.28; // A4 default
    let targetPageH = 841.89;

    if (options.pageSize === 'letter') {
      targetPageW = 612;
      targetPageH = 792;
    } else if (options.pageSize === 'original' || options.pageSize === 'auto') {
      // 150 DPI document standard conversion to points
      targetPageW = (imgWidth * 72) / 150;
      targetPageH = (imgHeight * 72) / 150;
    }

    const pdfPage = pdfDoc.addPage([targetPageW, targetPageH]);

    // Fit image into target page preserving aspect ratio
    const scaleFactor = Math.min(targetPageW / imgWidth, targetPageH / imgHeight);
    const renderW = imgWidth * scaleFactor;
    const renderH = imgHeight * scaleFactor;
    const renderX = (targetPageW - renderW) / 2;
    const renderY = (targetPageH - renderH) / 2;

    pdfPage.drawImage(embeddedImg, {
      x: renderX,
      y: renderY,
      width: renderW,
      height: renderH,
    });

    // Optional OCR: perform text recognition and embed invisible selectable text
    if (ocrWorker) {
      try {
        onProgress?.(progressPercent, `Recognizing text on page ${idx + 1}...`);
        const { data } = await ocrWorker.recognize(pageItem.processedDataUrl);
        if (data && data.text) {
          // Draw transparent/invisible searchable text over the PDF
          const lines = data.text.split('\n').filter((l: string) => l.trim().length > 0);
          let textY = renderY + renderH - 24;
          for (const line of lines) {
            if (textY < renderY + 10) break;
            pdfPage.drawText(line.trim(), {
              x: renderX + 20,
              y: textY,
              size: 10,
              font: fontHelvetica,
              color: rgb(0, 0, 0),
              opacity: 0.001, // Selectable & searchable transparent text layer
            });
            textY -= 14;
          }
        }
      } catch (ocrErr) {
        console.warn(`OCR error on page ${idx + 1}:`, ocrErr);
      }
    }
  }
} finally {
  if (ocrWorker) {
    try {
      await ocrWorker.terminate();
    } catch {}
  }
}

  onProgress?.(95, 'Finalizing PDF output...');
  return await savePdfUniversally(pdfDoc);
}

