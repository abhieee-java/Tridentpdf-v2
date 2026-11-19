import * as pdfjsLib from 'pdfjs-dist';
import JSZip from 'jszip';
import {
  ExtractedImageItem,
  ExtractedTableItem,
  ExtractSummaryResult,
} from '../types';
import { safeCloneBytes, LOCAL_PDF_WORKER_PATH } from './pdfHelper';

if (typeof window !== 'undefined' && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = LOCAL_PDF_WORKER_PATH;
}

/**
 * Parses page ranges like "1-5", "2,4,7", "3-10", "all"
 */
export function parsePageRange(rangeStr: string, totalPages: number): number[] {
  if (!rangeStr || rangeStr.trim().toLowerCase() === 'all' || !rangeStr.trim()) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  const pagesSet = new Set<number>();
  const parts = rangeStr.split(/[,;\s]+/);

  for (const part of parts) {
    if (!part) continue;
    if (part.includes('-')) {
      const [startStr, endStr] = part.split('-');
      const start = parseInt(startStr, 10);
      const end = parseInt(endStr, 10);
      if (!isNaN(start) && !isNaN(end)) {
        const min = Math.max(1, Math.min(start, end));
        const max = Math.min(totalPages, Math.max(start, end));
        for (let p = min; p <= max; p++) {
          pagesSet.add(p);
        }
      }
    } else {
      const p = parseInt(part, 10);
      if (!isNaN(p) && p >= 1 && p <= totalPages) {
        pagesSet.add(p);
      }
    }
  }

  const result = Array.from(pagesSet).sort((a, b) => a - b);
  return result.length > 0 ? result : Array.from({ length: totalPages }, (_, i) => i + 1);
}

/**
 * Extracts formatted selectable text and Markdown from PDF pages
 */
export async function extractTextFromPdf(
  pdfBytes: Uint8Array,
  pageNumbers: number[]
): Promise<{
  rawText: string;
  markdown: string;
  charCount: number;
  wordCount: number;
  hasSelectableText: boolean;
  scannedPagesCount: number;
}> {
  const pristine = safeCloneBytes(pdfBytes);
  const loadingTask = pdfjsLib.getDocument({ isEvalSupported: false, data: safeCloneBytes(pristine) });
  let pdf: pdfjsLib.PDFDocumentProxy | null = null;
  try {
    pdf = await loadingTask.promise;

  let fullRawText = '';
  let fullMarkdown = '';
  let totalChars = 0;
  let totalWords = 0;
  let scannedPagesCount = 0;

  for (const pageNum of pageNumbers) {
    if (pageNum < 1 || pageNum > pdf.numPages) continue;

    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();
    const items = textContent.items as any[];

    if (!items || items.length === 0 || items.every((i) => !i.str || !i.str.trim())) {
      scannedPagesCount++;
      fullRawText += `\n--- [ Page ${pageNum} : No selectable text detected (Scanned/Image) ] ---\n\n`;
      fullMarkdown += `\n## Page ${pageNum}\n\n*No selectable text detected on this page.*\n\n`;
      continue;
    }

    // Group text items by vertical position (Y coordinate in transform[5])
    const lineMap = new Map<number, any[]>();
    const yTolerance = 4; // pixels tolerance for same line

    for (const item of items) {
      if (!item.str) continue;
      const y = Math.round(item.transform[5]);
      let matchedY: number | null = null;

      for (const existingY of Array.from(lineMap.keys())) {
        if (Math.abs(existingY - y) <= yTolerance) {
          matchedY = existingY;
          break;
        }
      }

      if (matchedY !== null) {
        lineMap.get(matchedY)!.push(item);
      } else {
        lineMap.set(y, [item]);
      }
    }

    // Sort lines top to bottom (higher Y in PDF coordinates means higher on page)
    const sortedYKeys = Array.from(lineMap.keys()).sort((a, b) => b - a);

    const pageLines: string[] = [];
    const markdownLines: string[] = [];

    for (const y of sortedYKeys) {
      const lineItems = lineMap.get(y)!;
      // Sort left to right
      lineItems.sort((a, b) => a.transform[4] - b.transform[4]);

      const lineStr = lineItems.map((i) => i.str).join(' ').trim();
      if (!lineStr) continue;

      pageLines.push(lineStr);

      // Check if heading-like (large font or all uppercase short line)
      const avgHeight = lineItems.reduce((acc, i) => acc + (i.height || 12), 0) / lineItems.length;
      if (avgHeight >= 16 && lineStr.length < 80) {
        markdownLines.push(`\n### ${lineStr}\n`);
      } else if (lineStr.startsWith('•') || lineStr.startsWith('-') || /^\d+\./.test(lineStr)) {
        markdownLines.push(`* ${lineStr.replace(/^[•\-]\s*/, '')}`);
      } else {
        markdownLines.push(lineStr);
      }
    }

    const pageRaw = pageLines.join('\n');
    const pageMd = markdownLines.join('\n\n');

    fullRawText += `\n--- Page ${pageNum} ---\n\n${pageRaw}\n`;
    fullMarkdown += `\n## Page ${pageNum}\n\n${pageMd}\n`;

    totalChars += pageRaw.length;
    totalWords += pageRaw.split(/\s+/).filter(Boolean).length;
  }

  const hasSelectableText = totalChars > 20;

    return {
      rawText: fullRawText.trim(),
      markdown: fullMarkdown.trim(),
      charCount: totalChars,
      wordCount: totalWords,
      hasSelectableText,
      scannedPagesCount,
    };
  } finally {
    if (pdf) {
      await pdf.destroy();
    }
  }
}

/**
 * Extracts embedded image objects directly from PDF pages without page rasterization
 */
export async function extractImagesFromPdf(
  pdfBytes: Uint8Array,
  pageNumbers: number[]
): Promise<ExtractedImageItem[]> {
  const pristine = safeCloneBytes(pdfBytes);
  const loadingTask = pdfjsLib.getDocument({ isEvalSupported: false, data: safeCloneBytes(pristine) });
  let pdf: pdfjsLib.PDFDocumentProxy | null = null;
  try {
    pdf = await loadingTask.promise;
    const extractedImages: ExtractedImageItem[] = [];

  for (const pageNum of pageNumbers) {
    if (pageNum < 1 || pageNum > pdf.numPages) continue;

    const page = await pdf.getPage(pageNum);
    const opList = await page.getOperatorList();
    const imageObjectIds: string[] = [];

    // Search for PaintImage operations
    for (let i = 0; i < opList.fnArray.length; i++) {
      const fn = opList.fnArray[i];
      const args = opList.argsArray[i];

      const ops = pdfjsLib.OPS as any;
      if (
        fn === ops.paintImageXObject ||
        fn === ops.paintInlineImageXObject ||
        fn === ops.paintXObject ||
        fn === ops.paintImageMaskXObject
      ) {
        if (args && args[0]) {
          imageObjectIds.push(args[0]);
        }
      }
    }

    // Retrieve unique image objects
    const uniqueIds = Array.from(new Set(imageObjectIds));

    for (let imgIdx = 0; imgIdx < uniqueIds.length; imgIdx++) {
      const objId = uniqueIds[imgIdx];
      try {
        const imgObj = await new Promise<any>((resolve) => {
          page.objs.get(objId, (obj: any) => {
            resolve(obj);
          });
        });

        if (!imgObj || !imgObj.width || !imgObj.height || !imgObj.data) {
          continue;
        }

        const { width, height, data } = imgObj;
        // Ignore tiny icon artifacts under 16x16
        if (width < 16 && height < 16) continue;

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;

        const imgData = ctx.createImageData(width, height);
        const totalPixels = width * height;

        if (data.length === totalPixels * 4) {
          // Standard RGBA
          imgData.data.set(data);
        } else if (data.length === totalPixels * 3) {
          // RGB (expand to RGBA)
          let srcIdx = 0;
          let dstIdx = 0;
          for (let p = 0; p < totalPixels; p++) {
            imgData.data[dstIdx] = data[srcIdx];
            imgData.data[dstIdx + 1] = data[srcIdx + 1];
            imgData.data[dstIdx + 2] = data[srcIdx + 2];
            imgData.data[dstIdx + 3] = 255;
            srcIdx += 3;
            dstIdx += 4;
          }
        } else if (data.length === totalPixels) {
          // Grayscale (expand to RGBA)
          let srcIdx = 0;
          let dstIdx = 0;
          for (let p = 0; p < totalPixels; p++) {
            const gray = data[srcIdx];
            imgData.data[dstIdx] = gray;
            imgData.data[dstIdx + 1] = gray;
            imgData.data[dstIdx + 2] = gray;
            imgData.data[dstIdx + 3] = 255;
            srcIdx += 1;
            dstIdx += 4;
          }
        } else {
          // Fallback copy
          const minLen = Math.min(imgData.data.length, data.length);
          for (let k = 0; k < minLen; k++) {
            imgData.data[k] = data[k];
          }
        }

        ctx.putImageData(imgData, 0, 0);

        const dataUrl = canvas.toDataURL('image/png');
        const binaryBytes = await new Promise<Uint8Array>((res) => {
          canvas.toBlob(async (b) => {
            if (b) {
              res(new Uint8Array(await b.arrayBuffer()));
            } else {
              res(new Uint8Array());
            }
          }, 'image/png');
        });

        extractedImages.push({
          id: `img_p${pageNum}_${imgIdx + 1}_${Date.now()}`,
          name: `Page${pageNum}_Image${imgIdx + 1}.png`,
          pageNumber: pageNum,
          width,
          height,
          mimeType: 'image/png',
          format: 'png',
          dataUrl,
          bytes: binaryBytes,
          sizeBytes: binaryBytes.byteLength,
        });
      } catch (err) {
        console.warn(`Could not extract image object ${objId} from page ${pageNum}:`, err);
      }
    }
  }

    return extractedImages;
  } finally {
    if (pdf) {
      await pdf.destroy();
    }
  }
}

/**
 * Detects tabular structures from PDF text coordinates and extracts them as structured tables & CSV
 */
export async function extractTablesFromPdf(
  pdfBytes: Uint8Array,
  pageNumbers: number[]
): Promise<ExtractedTableItem[]> {
  const pristine = safeCloneBytes(pdfBytes);
  const loadingTask = pdfjsLib.getDocument({ isEvalSupported: false, data: safeCloneBytes(pristine) });
  let pdf: pdfjsLib.PDFDocumentProxy | null = null;
  try {
    pdf = await loadingTask.promise;
    const detectedTables: ExtractedTableItem[] = [];

  for (const pageNum of pageNumbers) {
    if (pageNum < 1 || pageNum > pdf.numPages) continue;

    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();
    const items = textContent.items as any[];

    if (!items || items.length < 6) continue;

    // Cluster items into lines based on Y coordinate
    const lineMap = new Map<number, any[]>();
    const yTolerance = 4;

    for (const item of items) {
      if (!item.str || !item.str.trim()) continue;
      const y = Math.round(item.transform[5]);
      let matchedY: number | null = null;

      for (const existingY of Array.from(lineMap.keys())) {
        if (Math.abs(existingY - y) <= yTolerance) {
          matchedY = existingY;
          break;
        }
      }

      if (matchedY !== null) {
        lineMap.get(matchedY)!.push(item);
      } else {
        lineMap.set(y, [item]);
      }
    }

    // Sort lines top to bottom
    const sortedYKeys = Array.from(lineMap.keys()).sort((a, b) => b - a);

    // Group adjacent lines that have 2 or more distinct columns
    const candidateLines: { y: number; cells: { x: number; text: string }[] }[] = [];

    for (const y of sortedYKeys) {
      const lineItems = lineMap.get(y)!;
      lineItems.sort((a, b) => a.transform[4] - b.transform[4]);

      // Merge items that are close horizontally (< 15px apart) into single column cells
      const cells: { x: number; text: string }[] = [];
      let currentCell = { x: lineItems[0].transform[4], text: lineItems[0].str };

      for (let i = 1; i < lineItems.length; i++) {
        const it = lineItems[i];
        const prevIt = lineItems[i - 1];
        const distance = it.transform[4] - (prevIt.transform[4] + (prevIt.width || 30));

        if (distance < 20) {
          currentCell.text += ' ' + it.str;
        } else {
          cells.push(currentCell);
          currentCell = { x: it.transform[4], text: it.str };
        }
      }
      cells.push(currentCell);

      if (cells.length >= 2) {
        candidateLines.push({ y, cells });
      }
    }

    // Group contiguous multi-column lines into tables
    if (candidateLines.length >= 2) {
      // Find standard column count
      const colCounts = candidateLines.map((l) => l.cells.length);
      const maxCols = Math.max(...colCounts);

      // Extract headers from first multi-column line
      const headerLine = candidateLines[0];
      const headers = headerLine.cells.map((c) => c.text.trim());

      // Extract body rows
      const rows: string[][] = [];
      for (let i = 1; i < candidateLines.length; i++) {
        const line = candidateLines[i];
        const rowData: string[] = [];
        for (let colIdx = 0; colIdx < headers.length; colIdx++) {
          rowData.push(line.cells[colIdx] ? line.cells[colIdx].text.trim() : '');
        }
        rows.push(rowData);
      }

      // Generate RFC-4180 CSV
      const csvLines = [
        headers.map((h) => `"${h.replace(/"/g, '""')}"`).join(','),
        ...rows.map((r) => r.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(',')),
      ];
      const csvContent = csvLines.join('\n');

      detectedTables.push({
        id: `table_p${pageNum}_${Date.now()}`,
        pageNumber: pageNum,
        headers,
        rows,
        csvContent,
        confidence: candidateLines.length >= 3 && maxCols >= 3 ? 'high' : 'medium',
        rowCount: rows.length + 1,
        colCount: headers.length,
      });
    }
  }

    return detectedTables;
  } finally {
    if (pdf) {
      await pdf.destroy();
    }
  }
}

/**
 * Bundles images into a ZIP archive
 */
export async function createImagesZip(
  images: ExtractedImageItem[],
  baseName: string
): Promise<Uint8Array> {
  const zip = new JSZip();
  const cleanBase = baseName.replace(/\.pdf$/i, '');
  const folder = zip.folder(`${cleanBase}_images`) || zip;

  images.forEach((img, idx) => {
    folder.file(`${cleanBase}_p${img.pageNumber}_img${idx + 1}.png`, img.bytes);
  });

  const zipBlob = await zip.generateAsync({ type: 'uint8array' });
  return zipBlob;
}

/**
 * Bundles multiple CSV tables into a ZIP archive
 */
export async function createTablesZip(
  tables: ExtractedTableItem[],
  baseName: string
): Promise<Uint8Array> {
  const zip = new JSZip();
  const cleanBase = baseName.replace(/\.pdf$/i, '');
  const folder = zip.folder(`${cleanBase}_tables`) || zip;

  tables.forEach((tbl, idx) => {
    folder.file(`${cleanBase}_table_p${tbl.pageNumber}_${idx + 1}.csv`, tbl.csvContent);
  });

  const zipBlob = await zip.generateAsync({ type: 'uint8array' });
  return zipBlob;
}

/**
 * Extracts hyperlinks and URL annotations from PDF pages
 */
export async function extractLinksFromPdf(
  pdfBytes: Uint8Array,
  pageNumbers: number[]
): Promise<Array<{ pageNumber: number; url: string; title?: string }>> {
  const pristine = safeCloneBytes(pdfBytes);
  const loadingTask = pdfjsLib.getDocument({ isEvalSupported: false, data: safeCloneBytes(pristine) });
  let pdf: pdfjsLib.PDFDocumentProxy | null = null;
  try {
    pdf = await loadingTask.promise;
    const links: Array<{ pageNumber: number; url: string; title?: string }> = [];

    for (const pageNum of pageNumbers) {
      if (pageNum < 1 || pageNum > pdf.numPages) continue;
      const page = await pdf.getPage(pageNum);
      const annotations = await page.getAnnotations();

      for (const ann of annotations) {
        if ((ann.subtype === 'Link' || ann.url) && ann.url) {
          links.push({
            pageNumber: pageNum,
            url: ann.url,
            title: ann.title || ann.url,
          });
        }
      }
    }

    return links;
  } finally {
    if (pdf) {
      await pdf.destroy();
    }
  }
}

/**
 * Extracts embedded font metadata from PDF document
 */
export async function extractFontsFromPdf(
  pdfBytes: Uint8Array
): Promise<Array<{ fontName: string; isEmbedded: boolean; type?: string }>> {
  const pristine = safeCloneBytes(pdfBytes);
  const loadingTask = pdfjsLib.getDocument({ isEvalSupported: false, data: safeCloneBytes(pristine) });
  let pdf: pdfjsLib.PDFDocumentProxy | null = null;
  try {
    pdf = await loadingTask.promise;
    const fontSet = new Map<string, { fontName: string; isEmbedded: boolean; type?: string }>();

    for (let i = 1; i <= Math.min(pdf.numPages, 10); i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      if (textContent.styles) {
        for (const fontId in textContent.styles) {
          const style = textContent.styles[fontId] as any;
          if (style && style.fontFamily) {
            fontSet.set(style.fontFamily, {
              fontName: style.fontFamily,
              isEmbedded: true,
              type: style.ascent ? 'TrueType/Type1' : 'Standard',
            });
          }
        }
      }
    }

    return Array.from(fontSet.values());
  } finally {
    if (pdf) {
      await pdf.destroy();
    }
  }
}

