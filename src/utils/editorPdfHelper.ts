import { PDFDocument, rgb, degrees, StandardFonts, PDFPage } from 'pdf-lib';
import { EditorObject, PageEditState } from '../types';
import { savePdfUniversally } from './pdfHelper';

/**
 * Converts a hex color (#rrggbb or #rgb) to pdf-lib rgb(0..1, 0..1, 0..1)
 */
export function hexToPdfRgb(hex: string, fallback = rgb(0, 0, 0)) {
  if (!hex || hex === 'transparent') return fallback;
  const clean = hex.replace('#', '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16) / 255;
    const g = parseInt(clean[1] + clean[1], 16) / 255;
    const b = parseInt(clean[2] + clean[2], 16) / 255;
    return rgb(r, g, b);
  }
  if (clean.length === 6) {
    const r = parseInt(clean.substring(0, 2), 16) / 255;
    const g = parseInt(clean.substring(2, 4), 16) / 255;
    const b = parseInt(clean.substring(4, 6), 16) / 255;
    return rgb(r, g, b);
  }
  return fallback;
}

/**
 * Converts DataURL (base64) to Uint8Array
 */
export function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] || dataUrl;
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

/**
 * Applies all user annotations, text, images, shapes, drawings, and page modifications
 * onto the original PDF document and returns the saved PDF byte array.
 */
export async function generateEditedPdf(
  originalBytes: Uint8Array,
  objects: EditorObject[],
  pageStates: PageEditState[],
  onProgress?: (percent: number, msg: string) => void
): Promise<Uint8Array> {
  onProgress?.(10, 'Loading original PDF structure...');
  const cleanBytes = new Uint8Array(originalBytes.slice(0));

  const pdfDoc = await PDFDocument.load(cleanBytes, { ignoreEncryption: true });

  // 1. Embed Standard Fonts for text
  onProgress?.(25, 'Embedding font styles...');
  const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const helveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const helveticaOblique = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);
  const helveticaBoldOblique = await pdfDoc.embedFont(StandardFonts.HelveticaBoldOblique);

  const timesRoman = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const timesRomanBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const timesRomanItalic = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);
  const timesRomanBoldItalic = await pdfDoc.embedFont(StandardFonts.TimesRomanBoldItalic);

  const courier = await pdfDoc.embedFont(StandardFonts.Courier);
  const courierBold = await pdfDoc.embedFont(StandardFonts.CourierBold);
  const courierOblique = await pdfDoc.embedFont(StandardFonts.CourierOblique);
  const courierBoldOblique = await pdfDoc.embedFont(StandardFonts.CourierBoldOblique);

  const getFont = (family?: string, bold?: boolean, italic?: boolean) => {
    if (family === 'TimesRoman') {
      if (bold && italic) return timesRomanBoldItalic;
      if (bold) return timesRomanBold;
      if (italic) return timesRomanItalic;
      return timesRoman;
    }
    if (family === 'Courier') {
      if (bold && italic) return courierBoldOblique;
      if (bold) return courierBold;
      if (italic) return courierOblique;
      return courier;
    }
    // Default: Helvetica
    if (bold && italic) return helveticaBoldOblique;
    if (bold) return helveticaBold;
    if (italic) return helveticaOblique;
    return helvetica;
  };

  const initialTotalPages = pdfDoc.getPageCount();

  // 2. Track page index mappings (accounting for deleted pages)
  const activePageMapping: Array<{ originalIndex: number; newIndex: number }> = [];
  let currentActive = 0;
  for (let i = 0; i < initialTotalPages; i++) {
    const pState = pageStates.find((p) => p.pageIndex === i);
    if (!pState?.isDeleted) {
      activePageMapping.push({ originalIndex: i, newIndex: currentActive });
      currentActive++;
    }
  }

  // 3. Delete removed pages in reverse order
  onProgress?.(40, 'Applying page modifications...');
  for (let i = initialTotalPages - 1; i >= 0; i--) {
    const pState = pageStates.find((p) => p.pageIndex === i);
    if (pState?.isDeleted) {
      pdfDoc.removePage(i);
    }
  }

  // 4. Apply rotations to remaining pages
  const remainingPages = pdfDoc.getPages();
  for (let i = 0; i < remainingPages.length; i++) {
    const originalEntry = activePageMapping.find((m) => m.newIndex === i);
    if (originalEntry) {
      const pState = pageStates.find((p) => p.pageIndex === originalEntry.originalIndex);
      if (pState && pState.rotation !== 0) {
        const page = remainingPages[i];
        const currentAngle = page.getRotation().angle;
        page.setRotation(degrees((currentAngle + pState.rotation) % 360));
      }
    }
  }

  // 5. Render user-created overlay objects onto corresponding pages
  onProgress?.(60, 'Rendering text, shapes, and annotations onto PDF...');
  for (let i = 0; i < objects.length; i++) {
    const obj = objects[i];
    const mapping = activePageMapping.find((m) => m.originalIndex === obj.pageIndex);
    if (!mapping) continue; // Page was deleted

    const page = remainingPages[mapping.newIndex];
    if (!page) continue;

    const { width: pageWidth, height: pageHeight } = page.getSize();

    // Coordinate conversion: UI coordinates are percentage-based from top-left (0..100)
    // PDF coordinates have origin (0,0) at bottom-left
    const xPt = (obj.x / 100) * pageWidth;
    const yFromTopPt = (obj.y / 100) * pageHeight;
    const wPt = (obj.width / 100) * pageWidth;
    const hPt = (obj.height / 100) * pageHeight;
    const yPt = pageHeight - yFromTopPt - hPt; // bottom-left of object bounding box

    if (obj.type === 'text' && obj.textData) {
      const { text, fontSize, fontFamily, bold, italic, color, align } = obj.textData;
      const font = getFont(fontFamily, bold, italic);
      const pdfColor = hexToPdfRgb(color, rgb(0.1, 0.1, 0.15));
      const lines = text.split('\n');
      const lineHeight = fontSize * 1.25;

      for (let lIdx = 0; lIdx < lines.length; lIdx++) {
        const line = lines[lIdx];
        const textWidth = font.widthOfTextAtSize(line, fontSize);
        let drawX = xPt;
        if (align === 'center') {
          drawX = xPt + Math.max(0, (wPt - textWidth) / 2);
        } else if (align === 'right') {
          drawX = xPt + Math.max(0, wPt - textWidth);
        }

        const lineY = pageHeight - yFromTopPt - fontSize - lIdx * lineHeight;

        page.drawText(line, {
          x: drawX,
          y: lineY,
          size: fontSize,
          font,
          color: pdfColor,
          opacity: obj.opacity ?? 1,
        });
      }
    } else if (obj.type === 'image' && obj.imageData) {
      try {
        const imgBytes = dataUrlToBytes(obj.imageData.dataUrl);
        let embeddedImg: any;
        if (obj.imageData.dataUrl.startsWith('data:image/png')) {
          embeddedImg = await pdfDoc.embedPng(imgBytes);
        } else {
          try {
            embeddedImg = await pdfDoc.embedJpg(imgBytes);
          } catch {
            embeddedImg = await pdfDoc.embedPng(imgBytes);
          }
        }

        page.drawImage(embeddedImg, {
          x: xPt,
          y: yPt,
          width: wPt,
          height: hPt,
          opacity: obj.opacity ?? 1,
          rotate: obj.rotation ? degrees(obj.rotation) : undefined,
        });
      } catch (imgErr) {
        console.warn('Could not embed image in PDF export:', imgErr);
      }
    } else if (obj.type === 'draw' && obj.drawData && obj.drawData.points.length > 1) {
      const { points, strokeColor, strokeWidth } = obj.drawData;
      const pdfColor = hexToPdfRgb(strokeColor, rgb(0.2, 0.2, 0.2));

      for (let p = 0; p < points.length - 1; p++) {
        const p1 = points[p];
        const p2 = points[p + 1];

        const startX = (p1.x / 100) * pageWidth;
        const startY = pageHeight - (p1.y / 100) * pageHeight;
        const endX = (p2.x / 100) * pageWidth;
        const endY = pageHeight - (p2.y / 100) * pageHeight;

        page.drawLine({
          start: { x: startX, y: startY },
          end: { x: endX, y: endY },
          thickness: strokeWidth || 2,
          color: pdfColor,
          opacity: obj.opacity ?? 1,
        });
      }
    } else if (obj.type === 'shape' && obj.shapeData) {
      const { shapeType, strokeColor, fillColor, strokeWidth } = obj.shapeData;
      const borderColor = hexToPdfRgb(strokeColor, rgb(0.2, 0.4, 0.8));
      const hasFill = fillColor && fillColor !== 'transparent';
      const fillRgb = hasFill ? hexToPdfRgb(fillColor, rgb(1, 1, 1)) : undefined;

      if (shapeType === 'rectangle') {
        page.drawRectangle({
          x: xPt,
          y: yPt,
          width: wPt,
          height: hPt,
          borderColor,
          borderWidth: strokeWidth || 2,
          color: fillRgb,
          opacity: obj.opacity ?? 1,
        });
      } else if (shapeType === 'circle') {
        page.drawEllipse({
          x: xPt + wPt / 2,
          y: yPt + hPt / 2,
          xScale: wPt / 2,
          yScale: hPt / 2,
          borderColor,
          borderWidth: strokeWidth || 2,
          color: fillRgb,
          opacity: obj.opacity ?? 1,
        });
      } else if (shapeType === 'line') {
        const startX = xPt;
        const startY = pageHeight - yFromTopPt;
        const endX = xPt + wPt;
        const endY = pageHeight - (yFromTopPt + hPt);

        page.drawLine({
          start: { x: startX, y: startY },
          end: { x: endX, y: endY },
          thickness: strokeWidth || 2,
          color: borderColor,
          opacity: obj.opacity ?? 1,
        });
      } else if (shapeType === 'arrow') {
        const startX = xPt;
        const startY = pageHeight - yFromTopPt;
        const endX = xPt + wPt;
        const endY = pageHeight - (yFromTopPt + hPt);

        // Main line
        page.drawLine({
          start: { x: startX, y: startY },
          end: { x: endX, y: endY },
          thickness: strokeWidth || 2,
          color: borderColor,
          opacity: obj.opacity ?? 1,
        });

        // Arrowhead geometry
        const angle = Math.atan2(endY - startY, endX - startX);
        const headLen = Math.max(10, (strokeWidth || 2) * 4);

        const a1X = endX - headLen * Math.cos(angle - Math.PI / 6);
        const a1Y = endY - headLen * Math.sin(angle - Math.PI / 6);
        const a2X = endX - headLen * Math.cos(angle + Math.PI / 6);
        const a2Y = endY - headLen * Math.sin(angle + Math.PI / 6);

        page.drawLine({
          start: { x: endX, y: endY },
          end: { x: a1X, y: a1Y },
          thickness: strokeWidth || 2,
          color: borderColor,
          opacity: obj.opacity ?? 1,
        });
        page.drawLine({
          start: { x: endX, y: endY },
          end: { x: a2X, y: a2Y },
          thickness: strokeWidth || 2,
          color: borderColor,
          opacity: obj.opacity ?? 1,
        });
      }
    } else if (obj.type === 'highlight' || (obj.annotationData && obj.annotationData.type === 'highlight')) {
      const hlColor = hexToPdfRgb(obj.annotationData?.color || '#fef08a', rgb(1, 0.95, 0.3));
      page.drawRectangle({
        x: xPt,
        y: yPt,
        width: wPt,
        height: hPt,
        color: hlColor,
        opacity: obj.annotationData?.opacity || 0.35,
      });
    } else if (obj.type === 'underline' || (obj.annotationData && obj.annotationData.type === 'underline')) {
      const uColor = hexToPdfRgb(obj.annotationData?.color || '#3b82f6', rgb(0.2, 0.4, 0.9));
      const lineY = yPt + 2;
      page.drawLine({
        start: { x: xPt, y: lineY },
        end: { x: xPt + wPt, y: lineY },
        thickness: obj.annotationData?.strokeWidth || 2,
        color: uColor,
        opacity: obj.opacity ?? 1,
      });
    } else if (obj.type === 'strikeout' || (obj.annotationData && obj.annotationData.type === 'strikeout')) {
      const sColor = hexToPdfRgb(obj.annotationData?.color || '#ef4444', rgb(0.9, 0.2, 0.2));
      const lineY = yPt + hPt / 2;
      page.drawLine({
        start: { x: xPt, y: lineY },
        end: { x: xPt + wPt, y: lineY },
        thickness: obj.annotationData?.strokeWidth || 2,
        color: sColor,
        opacity: obj.opacity ?? 1,
      });
    }
  }

  // 6. Serialize and return final modified PDF
  onProgress?.(90, 'Serializing updated document...');
  const outBytes = await savePdfUniversally(pdfDoc);
  onProgress?.(100, 'PDF export ready!');

  return outBytes;
}
