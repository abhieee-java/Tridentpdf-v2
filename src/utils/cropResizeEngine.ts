import {
  PDFDocument,
} from 'pdf-lib';
import {
  CropResizeOptions,
  CropResizeResult,
  PageSizePreset,
  SizeUnit,
  PageOrientation,
} from '../types';
import { safeCloneBytes } from './pdfHelper';

export const STANDARD_PAGE_SIZES: Record<
  Exclude<PageSizePreset, 'original' | 'custom'>,
  { name: string; widthPt: number; heightPt: number; desc: string }
> = {
  a4: { name: 'A4', widthPt: 595.28, heightPt: 841.89, desc: '210 × 297 mm' },
  a3: { name: 'A3', widthPt: 841.89, heightPt: 1190.55, desc: '297 × 420 mm' },
  a5: { name: 'A5', widthPt: 419.53, heightPt: 595.28, desc: '148 × 210 mm' },
  letter: { name: 'US Letter', widthPt: 612.0, heightPt: 792.0, desc: '8.5 × 11 in' },
  legal: { name: 'US Legal', widthPt: 612.0, heightPt: 1008.0, desc: '8.5 × 14 in' },
};

/**
 * Converts value from specified unit to points (pt)
 */
export function convertUnitToPt(value: number, unit: SizeUnit): number {
  switch (unit) {
    case 'mm':
      return (value * 72) / 25.4;
    case 'cm':
      return (value * 72) / 2.54;
    case 'inch':
      return value * 72;
    case 'pt':
    default:
      return value;
  }
}

/**
 * Converts points (pt) to a specified unit
 */
export function convertPtToUnit(points: number, unit: SizeUnit): number {
  switch (unit) {
    case 'mm':
      return (points * 25.4) / 72;
    case 'cm':
      return (points * 2.54) / 72;
    case 'inch':
      return points / 72;
    case 'pt':
    default:
      return points;
  }
}

/**
 * Calculates target width and height in points based on options and orientation
 */
export function getTargetDimensions(
  pageSize: PageSizePreset,
  orientation: PageOrientation,
  customWidth?: number,
  customHeight?: number,
  customUnit?: SizeUnit,
  originalWidth = 595.28,
  originalHeight = 841.89
): { targetWidth: number; targetHeight: number } {
  let baseW = originalWidth;
  let baseH = originalHeight;

  if (pageSize === 'custom') {
    const unit = customUnit || 'mm';
    baseW = convertUnitToPt(customWidth || 210, unit);
    baseH = convertUnitToPt(customHeight || 297, unit);
  } else if (pageSize !== 'original') {
    const std = STANDARD_PAGE_SIZES[pageSize];
    if (std) {
      baseW = std.widthPt;
      baseH = std.heightPt;
    }
  }

  // Enforce orientation
  let targetWidth = baseW;
  let targetHeight = baseH;

  if (orientation === 'landscape') {
    targetWidth = Math.max(baseW, baseH);
    targetHeight = Math.min(baseW, baseH);
  } else {
    targetWidth = Math.min(baseW, baseH);
    targetHeight = Math.max(baseW, baseH);
  }

  return { targetWidth, targetHeight };
}

/**
 * Executes Crop & Resize operations on a PDF with full vector integrity preservation
 */
export async function processCropResizePdf(
  originalBytes: Uint8Array,
  fileName: string,
  options: CropResizeOptions
): Promise<CropResizeResult> {
  const pristineBytes = safeCloneBytes(originalBytes);
  const srcDoc = await PDFDocument.load(safeCloneBytes(pristineBytes), { ignoreEncryption: true });
  const totalPages = srcDoc.getPageCount();

  if (totalPages === 0) {
    throw new Error('The uploaded PDF does not contain any pages.');
  }

  // Validate Crop Box
  if (options.enableCrop) {
    const { x, y, width, height } = options.cropBox;
    if (width <= 0.01 || height <= 0.01) {
      throw new Error('Invalid crop area: Selected box is too small.');
    }
    if (x < -0.001 || y < -0.001 || x + width > 1.001 || y + height > 1.001) {
      throw new Error('Invalid crop area: Crop box is outside page boundaries.');
    }
  }

  // Determine target pages (0-indexed)
  let targetIndices: number[] = [];
  if (options.applyToAllPages || !options.selectedPages || options.selectedPages.length === 0) {
    targetIndices = Array.from({ length: totalPages }, (_, i) => i);
  } else {
    targetIndices = options.selectedPages
      .map((p) => p - 1)
      .filter((i) => i >= 0 && i < totalPages);
  }

  if (targetIndices.length === 0) {
    throw new Error('No valid pages selected for processing.');
  }

  const wasCropped = options.enableCrop;
  const wasResized = options.enableResize && options.pageSize !== 'original';

  let outBytes: Uint8Array;

  if (!wasCropped && !wasResized) {
    // No changes requested
    outBytes = pristineBytes;
  } else if (wasCropped && !wasResized) {
    // Pure Crop: Update MediaBox / CropBox directly on source pages
    const { x, y, width, height } = options.cropBox;

    for (const pageIdx of targetIndices) {
      const page = srcDoc.getPage(pageIdx);
      const originalMediaBox = page.getMediaBox();
      const origX = originalMediaBox.x || 0;
      const origY = originalMediaBox.y || 0;
      const origW = originalMediaBox.width;
      const origH = originalMediaBox.height;

      // Translate 0..1 relative coordinates to PDF point coordinates (PDF origin is bottom-left)
      const cropPdfX = origX + x * origW;
      const cropPdfY = origY + (1 - (y + height)) * origH;
      const cropPdfW = width * origW;
      const cropPdfH = height * origH;

      page.setMediaBox(cropPdfX, cropPdfY, cropPdfW, cropPdfH);
      page.setCropBox(cropPdfX, cropPdfY, cropPdfW, cropPdfH);
    }

    outBytes = await srcDoc.save({ useObjectStreams: true });
  } else {
    // Resize or (Crop + Resize): Build destination document embedding pages
    const destDoc = await PDFDocument.create();

    // First apply crop to temporary doc if crop is enabled
    let workingDoc = srcDoc;
    if (wasCropped) {
      const { x, y, width, height } = options.cropBox;
      for (const pageIdx of targetIndices) {
        const page = srcDoc.getPage(pageIdx);
        const originalMediaBox = page.getMediaBox();
        const origX = originalMediaBox.x || 0;
        const origY = originalMediaBox.y || 0;
        const origW = originalMediaBox.width;
        const origH = originalMediaBox.height;

        const cropPdfX = origX + x * origW;
        const cropPdfY = origY + (1 - (y + height)) * origH;
        const cropPdfW = width * origW;
        const cropPdfH = height * origH;

        page.setMediaBox(cropPdfX, cropPdfY, cropPdfW, cropPdfH);
        page.setCropBox(cropPdfX, cropPdfY, cropPdfW, cropPdfH);
      }
      // Re-save and reload to solidify bounding boxes
      const tempCroppedBytes = await srcDoc.save({ useObjectStreams: true });
      workingDoc = await PDFDocument.load(tempCroppedBytes);
    }

    const allSourcePages = workingDoc.getPages();
    const embeddedPages = await destDoc.embedPages(allSourcePages);

    for (let i = 0; i < totalPages; i++) {
      const srcPage = allSourcePages[i];
      const isTarget = targetIndices.includes(i);
      const originalWidth = srcPage.getWidth();
      const originalHeight = srcPage.getHeight();

      if (!isTarget || !wasResized) {
        // Untouched page or page outside target range: keep as is
        const newPage = destDoc.addPage([originalWidth, originalHeight]);
        newPage.drawPage(embeddedPages[i], {
          x: 0,
          y: 0,
          width: originalWidth,
          height: originalHeight,
        });
      } else {
        // Resized target page
        const { targetWidth, targetHeight } = getTargetDimensions(
          options.pageSize,
          options.orientation,
          options.customWidth,
          options.customHeight,
          options.customUnit,
          originalWidth,
          originalHeight
        );

        const newPage = destDoc.addPage([targetWidth, targetHeight]);
        const behavior = options.resizeBehavior || 'fit';

        if (behavior === 'fit') {
          // Scale content to fit while preserving aspect ratio
          const scale = Math.min(targetWidth / originalWidth, targetHeight / originalHeight);
          const scaledW = originalWidth * scale;
          const scaledH = originalHeight * scale;
          const offsetX = (targetWidth - scaledW) / 2;
          const offsetY = (targetHeight - scaledH) / 2;

          newPage.drawPage(embeddedPages[i], {
            x: offsetX,
            y: offsetY,
            xScale: scale,
            yScale: scale,
          });
        } else if (behavior === 'center') {
          // Center content without scaling
          const offsetX = (targetWidth - originalWidth) / 2;
          const offsetY = (targetHeight - originalHeight) / 2;

          newPage.drawPage(embeddedPages[i], {
            x: offsetX,
            y: offsetY,
            width: originalWidth,
            height: originalHeight,
          });
        } else {
          // 'keep' - Align at bottom-left / top-left
          const offsetY = targetHeight >= originalHeight ? targetHeight - originalHeight : 0;
          newPage.drawPage(embeddedPages[i], {
            x: 0,
            y: offsetY,
            width: originalWidth,
            height: originalHeight,
          });
        }
      }
    }

    outBytes = await destDoc.save({ useObjectStreams: true });
  }

  // Generate output filename
  const cleanName = fileName.replace(/\.pdf$/i, '');
  let suffix = 'modified';
  if (wasCropped && wasResized) {
    suffix = 'cropped-resized';
  } else if (wasCropped) {
    suffix = 'cropped';
  } else if (wasResized) {
    suffix = 'resized';
  }

  const outFileName = `${cleanName}-${suffix}.pdf`;
  const blob = new Blob([safeCloneBytes(outBytes) as any], {
    type: 'application/pdf',
  });
  const blobUrl = URL.createObjectURL(blob);

  return {
    fileName: outFileName,
    fileBytes: outBytes,
    blobUrl,
    fileSize: outBytes.length,
    totalPages,
    pagesModified: targetIndices.length,
    wasCropped,
    wasResized,
  };
}
