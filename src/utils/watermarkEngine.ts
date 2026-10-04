import {
  PDFDocument,
  StandardFonts,
  rgb,
  degrees,
  PDFName,
  PDFArray,
  PDFDict,
} from 'pdf-lib';
import {
  WatermarkOptions,
  WatermarkPosition,
  WatermarkResult,
} from '../types';
import { safeCloneBytes } from './pdfHelper';

/**
 * Converts a hex color string like #e11d48 or #ffffff to pdf-lib rgb values
 */
export function hexToRgb(hex: string) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.substring(0, 2), 16) / 255 || 0;
  const g = parseInt(clean.substring(2, 4), 16) / 255 || 0;
  const b = parseInt(clean.substring(4, 6), 16) / 255 || 0;
  return rgb(r, g, b);
}

/**
 * Calculates (x, y) coordinates for placement based on position, rotation, and dimensions
 */
export function calculatePosition(
  position: WatermarkPosition,
  pageWidth: number,
  pageHeight: number,
  contentWidth: number,
  contentHeight: number,
  rotationAngleDeg: number
): { x: number; y: number } {
  const rad = (rotationAngleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  // Approximate bounding box center offset caused by rotation around (0,0)
  const cx = (contentWidth * cos - contentHeight * sin) / 2;
  const cy = (contentWidth * sin + contentHeight * cos) / 2;

  const marginX = Math.max(20, pageWidth * 0.05);
  const marginY = Math.max(20, pageHeight * 0.05);

  let targetCenterX = pageWidth / 2;
  let targetCenterY = pageHeight / 2;

  switch (position) {
    case 'top-left':
      targetCenterX = marginX + contentWidth / 2;
      targetCenterY = pageHeight - marginY - contentHeight / 2;
      break;
    case 'top-center':
      targetCenterX = pageWidth / 2;
      targetCenterY = pageHeight - marginY - contentHeight / 2;
      break;
    case 'top-right':
      targetCenterX = pageWidth - marginX - contentWidth / 2;
      targetCenterY = pageHeight - marginY - contentHeight / 2;
      break;
    case 'middle-left':
      targetCenterX = marginX + contentWidth / 2;
      targetCenterY = pageHeight / 2;
      break;
    case 'center':
      targetCenterX = pageWidth / 2;
      targetCenterY = pageHeight / 2;
      break;
    case 'middle-right':
      targetCenterX = pageWidth - marginX - contentWidth / 2;
      targetCenterY = pageHeight / 2;
      break;
    case 'bottom-left':
      targetCenterX = marginX + contentWidth / 2;
      targetCenterY = marginY + contentHeight / 2;
      break;
    case 'bottom-center':
      targetCenterX = pageWidth / 2;
      targetCenterY = marginY + contentHeight / 2;
      break;
    case 'bottom-right':
      targetCenterX = pageWidth - marginX - contentWidth / 2;
      targetCenterY = marginY + contentHeight / 2;
      break;
  }

  return {
    x: targetCenterX - cx,
    y: targetCenterY - cy,
  };
}

/**
 * Applies a Text or Image watermark to a PDF document
 */
export async function applyWatermark(
  originalBytes: Uint8Array,
  fileName: string,
  options: WatermarkOptions
): Promise<WatermarkResult> {
  const pristineBytes = safeCloneBytes(originalBytes);
  const pdfDoc = await PDFDocument.load(safeCloneBytes(pristineBytes), { ignoreEncryption: true });
  const pages = pdfDoc.getPages();
  const totalPages = pages.length;

  if (totalPages === 0) {
    throw new Error('The uploaded PDF does not contain any pages.');
  }

  // Determine pages to watermark
  let targetPageIndices: number[] = [];
  if (options.applyToAllPages || !options.selectedPages || options.selectedPages.length === 0) {
    targetPageIndices = pages.map((_, idx) => idx);
  } else {
    targetPageIndices = options.selectedPages
      .map((p) => p - 1)
      .filter((idx) => idx >= 0 && idx < totalPages);
  }

  if (options.type === 'text') {
    if (!options.text || !options.text.trim()) {
      throw new Error('Watermark text cannot be empty.');
    }

    const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const color = hexToRgb(options.color || '#e11d48');
    const fontSize = options.fontSize || 48;
    const textWidth = font.widthOfTextAtSize(options.text, fontSize);
    const textHeight = font.heightAtSize(fontSize);
    const rotation = options.rotation ?? -45;
    const opacity = Math.min(1, Math.max(0.05, options.opacity ?? 0.3));

    for (const pageIdx of targetPageIndices) {
      const page = pages[pageIdx];
      const { width, height } = page.getSize();
      const pos = calculatePosition(
        options.position || 'center',
        width,
        height,
        textWidth,
        textHeight,
        rotation
      );

      page.drawText(options.text, {
        x: pos.x,
        y: pos.y,
        size: fontSize,
        font,
        color,
        opacity,
        rotate: degrees(rotation),
      });
    }
  } else if (options.type === 'image') {
    if (!options.imageBytes || options.imageBytes.length === 0) {
      throw new Error('Please select an image file for the watermark.');
    }

    let embeddedImage;
    try {
      if (options.imageFormat === 'png') {
        embeddedImage = await pdfDoc.embedPng(options.imageBytes);
      } else {
        embeddedImage = await pdfDoc.embedJpg(options.imageBytes);
      }
    } catch {
      // Fallback: try PNG then JPG
      try {
        embeddedImage = await pdfDoc.embedPng(options.imageBytes);
      } catch {
        embeddedImage = await pdfDoc.embedJpg(options.imageBytes);
      }
    }

    const imgDims = embeddedImage.scale(1);
    const rotation = options.rotation ?? 0;
    const opacity = Math.min(1, Math.max(0.05, options.opacity ?? 0.3));
    const scaleFactor = options.imageScale ?? 0.4;

    for (const pageIdx of targetPageIndices) {
      const page = pages[pageIdx];
      const { width, height } = page.getSize();
      // Target image width relative to page width
      const targetWidth = Math.min(width * 0.8, width * scaleFactor);
      const scaleRatio = targetWidth / imgDims.width;
      const finalWidth = imgDims.width * scaleRatio;
      const finalHeight = imgDims.height * scaleRatio;

      const pos = calculatePosition(
        options.position || 'center',
        width,
        height,
        finalWidth,
        finalHeight,
        rotation
      );

      page.drawImage(embeddedImage, {
        x: pos.x,
        y: pos.y,
        width: finalWidth,
        height: finalHeight,
        opacity,
        rotate: degrees(rotation),
      });
    }
  }

  const outBytes = await pdfDoc.save({ useObjectStreams: true });
  const cleanName = fileName.replace(/\.pdf$/i, '');
  const outFileName = `${cleanName}-watermarked.pdf`;

  const blob = new Blob([new Uint8Array(outBytes.slice(0)) as any], {
    type: 'application/pdf',
  });
  const blobUrl = URL.createObjectURL(blob);

  return {
    mode: 'add',
    fileName: outFileName,
    fileBytes: outBytes,
    blobUrl,
    fileSize: outBytes.length,
    totalPages,
    pagesModified: targetPageIndices.length,
  };
}

/**
 * Detects and removes standalone watermark layers, annotations, and optional content groups.
 * If the watermark is baked directly into background raster scans, returns an informative notice.
 */
export async function removeWatermark(
  originalBytes: Uint8Array,
  fileName: string
): Promise<WatermarkResult> {
  const pristineBytes = safeCloneBytes(originalBytes);
  const pdfDoc = await PDFDocument.load(safeCloneBytes(pristineBytes), { ignoreEncryption: true });
  const pages = pdfDoc.getPages();
  const totalPages = pages.length;

  let removableCount = 0;

  // 1. Inspect and remove PDF Watermark Annotations
  for (const page of pages) {
    const pageDict = page.node;
    const annotsRef = pageDict.get(PDFName.of('Annots'));

    if (annotsRef instanceof PDFArray) {
      const initialLength = annotsRef.size();
      const indicesToRemove: number[] = [];

      for (let i = 0; i < annotsRef.size(); i++) {
        const annot = annotsRef.lookup(i);
        if (annot instanceof PDFDict) {
          const subtype = annot.get(PDFName.of('Subtype'));
          const nameStr = subtype ? subtype.toString() : '';

          // Match /Watermark annotations or /Stamp watermarks
          if (
            nameStr.includes('Watermark') ||
            nameStr.includes('Stamp') ||
            annot.has(PDFName.of('Watermark'))
          ) {
            indicesToRemove.push(i);
            removableCount++;
          }
        }
      }

      // Remove from end to start to keep indexing intact
      for (let j = indicesToRemove.length - 1; j >= 0; j--) {
        annotsRef.remove(indicesToRemove[j]);
      }
    }
  }

  // 2. Remove Optional Content Properties (OCProperties / Watermark Layers)
  const catalog = pdfDoc.catalog;
  if (catalog.has(PDFName.of('OCProperties'))) {
    catalog.delete(PDFName.of('OCProperties'));
    removableCount++;
  }

  // If no separate removable watermark objects were detected
  if (removableCount === 0) {
    return {
      mode: 'remove',
      fileName: `${fileName.replace(/\.pdf$/i, '')}-no-watermark.pdf`,
      fileBytes: pristineBytes,
      blobUrl: URL.createObjectURL(new Blob([pristineBytes as any], { type: 'application/pdf' })),
      fileSize: pristineBytes.length,
      totalPages,
      pagesModified: 0,
      removableFound: false,
      message:
        'This watermark is embedded into the page content and cannot be safely removed automatically.',
    };
  }

  const outBytes = await pdfDoc.save({ useObjectStreams: true });
  const cleanName = fileName.replace(/(-watermarked)?\.pdf$/i, '');
  const outFileName = `${cleanName}-no-watermark.pdf`;

  const blob = new Blob([new Uint8Array(outBytes.slice(0)) as any], {
    type: 'application/pdf',
  });
  const blobUrl = URL.createObjectURL(blob);

  return {
    mode: 'remove',
    fileName: outFileName,
    fileBytes: outBytes,
    blobUrl,
    fileSize: outBytes.length,
    totalPages,
    pagesModified: removableCount,
    removableFound: true,
    message: `Successfully removed ${removableCount} watermark overlay ${removableCount === 1 ? 'object' : 'objects'}.`,
  };
}
