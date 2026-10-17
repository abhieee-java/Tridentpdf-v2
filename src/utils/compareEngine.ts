import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import {
  CompareMode,
  PageCompareResult,
  PageDifferenceStatus,
  PdfCompareSummary,
  TextDifferenceChunk,
} from '../types';
import { formatFileSize, safeCloneBytes, savePdfUniversally } from './pdfHelper';

if (typeof window !== 'undefined' && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
}

/**
 * Tokenizes text into words and punctuation tokens for granular diffing
 */
export function tokenizeText(text: string): string[] {
  if (!text) return [];
  // Tokenize by word boundaries, spaces, and line breaks
  const tokens = text.match(/[\w\d]+|[^\w\s]|\s+/g);
  return tokens || [text];
}

/**
 * Computes Longest Common Subsequence (LCS) based Diff on tokens
 */
export function diffTokens(tokensA: string[], tokensB: string[]): TextDifferenceChunk[] {
  const n = tokensA.length;
  const m = tokensB.length;

  // Build LCS matrix
  // For memory safety with very long documents, cap comparison or use matrix
  const maxLen = 3000;
  const tA = tokensA.slice(0, maxLen);
  const tB = tokensB.slice(0, maxLen);
  const lenA = tA.length;
  const lenB = tB.length;

  const dp: number[][] = Array.from({ length: lenA + 1 }, () => new Array(lenB + 1).fill(0));

  for (let i = 0; i < lenA; i++) {
    for (let j = 0; j < lenB; j++) {
      if (tA[i] === tB[j]) {
        dp[i + 1][j + 1] = dp[i][j] + 1;
      } else {
        dp[i + 1][j + 1] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  // Backtrack to build diff chunks
  const rawChunks: TextDifferenceChunk[] = [];
  let i = lenA;
  let j = lenB;

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && tA[i - 1] === tB[j - 1]) {
      rawChunks.unshift({ type: 'unchanged', value: tA[i - 1] });
      i--;
      j--;
    } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
      rawChunks.unshift({ type: 'added', value: tB[j - 1] });
      j--;
    } else if (i > 0 && (j === 0 || dp[i][j - 1] < dp[i - 1][j])) {
      rawChunks.unshift({ type: 'removed', value: tA[i - 1] });
      i--;
    }
  }

  // Merge contiguous chunks of same type
  const merged: TextDifferenceChunk[] = [];
  for (const chunk of rawChunks) {
    if (merged.length > 0 && merged[merged.length - 1].type === chunk.type) {
      merged[merged.length - 1].value += chunk.value;
    } else {
      merged.push({ ...chunk });
    }
  }

  return merged;
}

/**
 * Extracts pure text content from a PDF page
 */
export async function extractPageText(pdfDoc: any, pageNum: number): Promise<string> {
  try {
    const page = await pdfDoc.getPage(pageNum);
    const textContent = await page.getTextContent();
    const items = textContent.items || [];
    let lastY: number | null = null;
    let fullText = '';

    for (const item of items) {
      if ('str' in item) {
        // If vertical position changed significantly, add newline
        if (lastY !== null && Math.abs(item.transform[5] - lastY) > 6) {
          fullText += '\n';
        } else if (fullText.length > 0 && !fullText.endsWith(' ') && !fullText.endsWith('\n')) {
          fullText += ' ';
        }
        fullText += item.str;
        lastY = item.transform[5];
      }
    }
    return fullText.trim();
  } catch (err) {
    console.warn(`Failed to extract text for page ${pageNum}:`, err);
    return '';
  }
}

/**
 * Compares two canvas image datas and produces a diff overlay canvas data URL
 */
export function compareVisualCanvases(
  canvasA: HTMLCanvasElement | null,
  canvasB: HTMLCanvasElement | null
): { visualDiffScore: number; diffDataUrl?: string } {
  if (!canvasA || !canvasB) {
    return { visualDiffScore: 0 };
  }

  const width = Math.max(canvasA.width, canvasB.width);
  const height = Math.max(canvasA.height, canvasB.height);

  if (width === 0 || height === 0) {
    return { visualDiffScore: 0 };
  }

  const ctxA = canvasA.getContext('2d');
  const ctxB = canvasB.getContext('2d');
  if (!ctxA || !ctxB) return { visualDiffScore: 0 };

  const imgDataA = ctxA.getImageData(0, 0, canvasA.width, canvasA.height);
  const imgDataB = ctxB.getImageData(0, 0, canvasB.width, canvasB.height);

  // Create diff canvas
  const diffCanvas = document.createElement('canvas');
  diffCanvas.width = width;
  diffCanvas.height = height;
  const diffCtx = diffCanvas.getContext('2d');
  if (!diffCtx) return { visualDiffScore: 0 };

  const diffImgData = diffCtx.createImageData(width, height);
  const dataA = imgDataA.data;
  const dataB = imgDataB.data;
  const dataDiff = diffImgData.data;

  let differingPixels = 0;
  const totalPixels = width * height;

  const wA = canvasA.width;
  const hA = canvasA.height;
  const wB = canvasB.width;
  const hB = canvasB.height;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idxDiff = (y * width + x) * 4;

      const inA = x < wA && y < hA;
      const inB = x < wB && y < hB;

      let rA = 255, gA = 255, bA = 255, aA = 0;
      let rB = 255, gB = 255, bB = 255, aB = 0;

      if (inA) {
        const idxA = (y * wA + x) * 4;
        rA = dataA[idxA];
        gA = dataA[idxA + 1];
        bA = dataA[idxA + 2];
        aA = dataA[idxA + 3];
      }

      if (inB) {
        const idxB = (y * wB + x) * 4;
        rB = dataB[idxB];
        gB = dataB[idxB + 1];
        bB = dataB[idxB + 2];
        aB = dataB[idxB + 3];
      }

      // Calculate color distance
      const dr = Math.abs(rA - rB);
      const dg = Math.abs(gA - gB);
      const db = Math.abs(bA - bB);
      const da = Math.abs(aA - aB);

      // Threshold to ignore subpixel font anti-aliasing variations
      const isDiff = (dr + dg + db > 40) || da > 50 || inA !== inB;

      if (isDiff) {
        differingPixels++;
        // Highlight in vibrant red/pink for clear visibility
        dataDiff[idxDiff] = 239;     // R
        dataDiff[idxDiff + 1] = 68;  // G
        dataDiff[idxDiff + 2] = 68;  // B
        dataDiff[idxDiff + 3] = 220; // Alpha
      } else {
        // Faint monochrome background from Page B for spatial context
        const gray = Math.round((rB * 0.299 + gB * 0.587 + bB * 0.114));
        dataDiff[idxDiff] = gray;
        dataDiff[idxDiff + 1] = gray;
        dataDiff[idxDiff + 2] = gray;
        dataDiff[idxDiff + 3] = Math.max(40, aB > 0 ? 80 : 0);
      }
    }
  }

  diffCtx.putImageData(diffImgData, 0, 0);

  const visualDiffScore = Math.round((differingPixels / totalPixels) * 1000) / 10;
  const diffDataUrl = diffCanvas.toDataURL('image/png');

  return {
    visualDiffScore,
    diffDataUrl,
  };
}

/**
 * Primary comparison workflow between two PDF Uint8Array documents
 */
export async function comparePdfDocuments(
  pdfBytesA: Uint8Array,
  fileNameA: string,
  pdfBytesB: Uint8Array,
  fileNameB: string,
  mode: CompareMode = 'both',
  onProgress?: (progressPercent: number, currentAction: string) => void,
  passwordA?: string,
  passwordB?: string
): Promise<PdfCompareSummary> {
  const pristineA = safeCloneBytes(pdfBytesA);
  const pristineB = safeCloneBytes(pdfBytesB);

  onProgress?.(5, 'Loading and verifying PDF documents...');

  let docA: any;
  let docB: any;

  try {
    docA = await pdfjsLib.getDocument({
      data: safeCloneBytes(pristineA),
      password: passwordA || undefined,
    }).promise;
  } catch (err: any) {
    const isPasswordErr =
      err?.name === 'PasswordException' ||
      err?.code === 1 ||
      err?.message?.toLowerCase().includes('password') ||
      err?.message?.toLowerCase().includes('encrypt');
    if (isPasswordErr) {
      throw new Error('Original PDF Error: Password required. Please enter password for Document A.');
    }
    throw new Error(`Original PDF Error: ${err?.message || 'Failed to load first PDF.'}`);
  }

  try {
    docB = await pdfjsLib.getDocument({
      data: safeCloneBytes(pristineB),
      password: passwordB || undefined,
    }).promise;
  } catch (err: any) {
    const isPasswordErr =
      err?.name === 'PasswordException' ||
      err?.code === 1 ||
      err?.message?.toLowerCase().includes('password') ||
      err?.message?.toLowerCase().includes('encrypt');
    if (isPasswordErr) {
      throw new Error('New PDF Error: Password required. Please enter password for Document B.');
    }
    throw new Error(`New PDF Error: ${err?.message || 'Failed to load second PDF.'}`);
  }

  const numPagesA = docA.numPages;
  const numPagesB = docB.numPages;

  if (numPagesA === 0 || numPagesB === 0) {
    throw new Error('One or both PDF documents do not contain any readable pages.');
  }

  const maxPages = Math.max(numPagesA, numPagesB);
  const pageResults: PageCompareResult[] = [];

  let changedCount = 0;
  let unchangedCount = 0;
  let addedCount = 0;
  let removedCount = 0;

  for (let i = 0; i < maxPages; i++) {
    const pageNumA = i < numPagesA ? i + 1 : undefined;
    const pageNumB = i < numPagesB ? i + 1 : undefined;

    const progress = 10 + Math.round(((i + 1) / maxPages) * 80);
    onProgress?.(progress, `Comparing page ${i + 1} of ${maxPages}...`);

    if (pageNumA !== undefined && pageNumB === undefined) {
      // Page removed in Doc B
      removedCount++;
      const textA = await extractPageText(docA, pageNumA);
      pageResults.push({
        pageIndex: i,
        pageNumberA: pageNumA,
        status: 'removed',
        hasVisualDifference: true,
        hasTextDifference: textA.length > 0,
        visualDiffScore: 100,
        textDiffScore: 100,
        textA,
        diffCount: 1,
        textDiffChunks: [{ type: 'removed', value: textA }],
      });
      continue;
    }

    if (pageNumA === undefined && pageNumB !== undefined) {
      // Page added in Doc B
      addedCount++;
      const textB = await extractPageText(docB, pageNumB);
      pageResults.push({
        pageIndex: i,
        pageNumberB: pageNumB,
        status: 'added',
        hasVisualDifference: true,
        hasTextDifference: textB.length > 0,
        visualDiffScore: 100,
        textDiffScore: 100,
        textB,
        diffCount: 1,
        textDiffChunks: [{ type: 'added', value: textB }],
      });
      continue;
    }

    // Both pages exist: compare text and visual
    const textA = pageNumA ? await extractPageText(docA, pageNumA) : '';
    const textB = pageNumB ? await extractPageText(docB, pageNumB) : '';

    const tokensA = tokenizeText(textA);
    const tokensB = tokenizeText(textB);
    const textDiffChunks = diffTokens(tokensA, tokensB);

    let diffChunksCount = 0;
    let alteredTokenCount = 0;
    for (const chunk of textDiffChunks) {
      if (chunk.type !== 'unchanged') {
        diffChunksCount++;
        alteredTokenCount += tokenizeText(chunk.value).length;
      }
    }

    const totalTokens = Math.max(tokensA.length, tokensB.length, 1);
    const textDiffScore =
      diffChunksCount === 0
        ? 0
        : Math.min(100, Math.round((alteredTokenCount / totalTokens) * 1000) / 10);
    const hasTextDiff = textDiffScore > 0;

    // Render visual preview pages for visual comparison
    let canvasA: HTMLCanvasElement | null = null;
    let canvasB: HTMLCanvasElement | null = null;
    let previewUrlA: string | undefined;
    let previewUrlB: string | undefined;

    try {
      const pageA = await docA.getPage(pageNumA);
      const viewportA = pageA.getViewport({ scale: 1.0 });
      canvasA = document.createElement('canvas');
      canvasA.width = viewportA.width;
      canvasA.height = viewportA.height;
      const ctxA = canvasA.getContext('2d');
      if (ctxA) {
        ctxA.fillStyle = '#ffffff';
        ctxA.fillRect(0, 0, canvasA.width, canvasA.height);
        // @ts-ignore
        await pageA.render({ canvasContext: ctxA, viewport: viewportA }).promise;
        previewUrlA = canvasA.toDataURL('image/png');
      }
    } catch (e) {
      console.warn('Canvas render error for docA page', pageNumA, e);
    }

    try {
      const pageB = await docB.getPage(pageNumB);
      const viewportB = pageB.getViewport({ scale: 1.0 });
      canvasB = document.createElement('canvas');
      canvasB.width = viewportB.width;
      canvasB.height = viewportB.height;
      const ctxB = canvasB.getContext('2d');
      if (ctxB) {
        ctxB.fillStyle = '#ffffff';
        ctxB.fillRect(0, 0, canvasB.width, canvasB.height);
        // @ts-ignore
        await pageB.render({ canvasContext: ctxB, viewport: viewportB }).promise;
        previewUrlB = canvasB.toDataURL('image/png');
      }
    } catch (e) {
      console.warn('Canvas render error for docB page', pageNumB, e);
    }

    // Compare visual canvases
    const { visualDiffScore, diffDataUrl } = compareVisualCanvases(canvasA, canvasB);
    // Ignore subtle antialiasing noise below 0.15% if no text difference
    const hasVisualDiff = visualDiffScore > 0.15 || (visualDiffScore > 0.05 && hasTextDiff);

    let status: PageDifferenceStatus = 'unchanged';
    if (mode === 'text') {
      status = hasTextDiff ? 'modified' : 'unchanged';
    } else if (mode === 'visual') {
      status = hasVisualDiff ? 'modified' : 'unchanged';
    } else {
      // Both
      status = hasTextDiff || hasVisualDiff ? 'modified' : 'unchanged';
    }

    if (status === 'modified') {
      changedCount++;
    } else {
      unchangedCount++;
    }

    pageResults.push({
      pageIndex: i,
      pageNumberA: pageNumA,
      pageNumberB: pageNumB,
      status,
      hasVisualDifference: hasVisualDiff,
      hasTextDifference: hasTextDiff,
      visualDiffScore,
      textDiffScore,
      textA,
      textB,
      textDiffChunks,
      previewUrlA,
      previewUrlB,
      visualDiffDataUrl: diffDataUrl,
      diffCount: diffChunksCount + (hasVisualDiff && !hasTextDiff ? 1 : 0),
    });
  }

  onProgress?.(100, 'Comparison complete!');

  return {
    totalPagesCompared: maxPages,
    changedCount,
    unchangedCount,
    addedCount,
    removedCount,
    docAName: fileNameA,
    docBName: fileNameB,
    docASize: pdfBytesA.length,
    docBSize: pdfBytesB.length,
    docAPages: numPagesA,
    docBPages: numPagesB,
    comparedAt: new Date(),
    mode,
    pageResults,
  };
}

/**
 * Generates an audit-grade PDF Comparison Report with pdf-lib
 */
export async function generateComparisonPdfReport(
  summary: PdfCompareSummary
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontMono = await pdfDoc.embedFont(StandardFonts.Courier);

  // Add cover / summary page
  const page = pdfDoc.addPage([595.28, 841.89]); // A4
  const { width, height } = page.getSize();

  // Header Banner
  page.drawRectangle({
    x: 40,
    y: height - 100,
    width: width - 80,
    height: 60,
    color: rgb(0.08, 0.09, 0.13),
  });

  page.drawText('PDF Comparison Audit Report', {
    x: 55,
    y: height - 68,
    size: 16,
    font: fontBold,
    color: rgb(0.2, 0.75, 0.9),
  });

  page.drawText(`Generated on ${summary.comparedAt.toLocaleString()} • TridentPDF`, {
    x: 55,
    y: height - 86,
    size: 9,
    font: fontRegular,
    color: rgb(0.7, 0.75, 0.8),
  });

  // Document Overview Box
  let currentY = height - 120;

  page.drawRectangle({
    x: 40,
    y: currentY - 70,
    width: width - 80,
    height: 70,
    color: rgb(0.96, 0.97, 0.99),
    borderColor: rgb(0.85, 0.88, 0.92),
    borderWidth: 1,
  });

  page.drawText('Compared Documents:', {
    x: 55,
    y: currentY - 20,
    size: 10,
    font: fontBold,
    color: rgb(0.2, 0.25, 0.3),
  });

  page.drawText(`Original (A): ${summary.docAName} (${formatFileSize(summary.docASize)}, ${summary.docAPages} pages)`, {
    x: 55,
    y: currentY - 38,
    size: 9,
    font: fontRegular,
    color: rgb(0.3, 0.35, 0.4),
  });

  page.drawText(`New (B):      ${summary.docBName} (${formatFileSize(summary.docBSize)}, ${summary.docBPages} pages)`, {
    x: 55,
    y: currentY - 54,
    size: 9,
    font: fontRegular,
    color: rgb(0.3, 0.35, 0.4),
  });

  currentY -= 90;

  // Summary Metrics Grid (4 boxes)
  const boxW = (width - 80 - 30) / 4;
  const metrics = [
    { label: 'Unchanged', count: summary.unchangedCount, color: rgb(0.1, 0.65, 0.4) },
    { label: 'Modified', count: summary.changedCount, color: rgb(0.95, 0.55, 0.1) },
    { label: 'Added', count: summary.addedCount, color: rgb(0.2, 0.6, 0.95) },
    { label: 'Removed', count: summary.removedCount, color: rgb(0.9, 0.25, 0.25) },
  ];

  metrics.forEach((m, idx) => {
    const bx = 40 + idx * (boxW + 10);
    page.drawRectangle({
      x: bx,
      y: currentY - 50,
      width: boxW,
      height: 50,
      color: rgb(0.97, 0.98, 1.0),
      borderColor: rgb(0.85, 0.88, 0.92),
      borderWidth: 1,
    });

    page.drawText(m.label, {
      x: bx + 10,
      y: currentY - 20,
      size: 9,
      font: fontBold,
      color: rgb(0.4, 0.45, 0.5),
    });

    page.drawText(`${m.count} ${m.count === 1 ? 'Page' : 'Pages'}`, {
      x: bx + 10,
      y: currentY - 40,
      size: 13,
      font: fontBold,
      color: m.color,
    });
  });

  currentY -= 75;

  // Page-by-Page Table Header
  page.drawText('Page Comparison Breakdown:', {
    x: 40,
    y: currentY,
    size: 12,
    font: fontBold,
    color: rgb(0.1, 0.15, 0.2),
  });

  currentY -= 20;

  page.drawRectangle({
    x: 40,
    y: currentY - 18,
    width: width - 80,
    height: 20,
    color: rgb(0.92, 0.94, 0.97),
  });

  page.drawText('Page', { x: 50, y: currentY - 12, size: 8.5, font: fontBold, color: rgb(0.2, 0.25, 0.3) });
  page.drawText('Status', { x: 110, y: currentY - 12, size: 8.5, font: fontBold, color: rgb(0.2, 0.25, 0.3) });
  page.drawText('Text Diff', { x: 220, y: currentY - 12, size: 8.5, font: fontBold, color: rgb(0.2, 0.25, 0.3) });
  page.drawText('Visual Diff', { x: 320, y: currentY - 12, size: 8.5, font: fontBold, color: rgb(0.2, 0.25, 0.3) });
  page.drawText('Details', { x: 420, y: currentY - 12, size: 8.5, font: fontBold, color: rgb(0.2, 0.25, 0.3) });

  currentY -= 20;

  let activePage = page;

  for (const res of summary.pageResults) {
    if (currentY < 60) {
      activePage = pdfDoc.addPage([595.28, 841.89]);
      currentY = 841.89 - 60;
    }

    // Row alternating background
    if (res.pageIndex % 2 === 1) {
      activePage.drawRectangle({
        x: 40,
        y: currentY - 16,
        width: width - 80,
        height: 20,
        color: rgb(0.98, 0.98, 0.99),
      });
    }

    // Page numbers
    const pageStr = `A:${res.pageNumberA ?? '—'}  B:${res.pageNumberB ?? '—'}`;
    activePage.drawText(pageStr, {
      x: 50,
      y: currentY - 12,
      size: 8,
      font: fontMono,
      color: rgb(0.3, 0.35, 0.4),
    });

    // Status
    let statusLabel = 'Unchanged';
    let statusColor = rgb(0.1, 0.65, 0.4);
    if (res.status === 'modified') {
      statusLabel = '! Modified';
      statusColor = rgb(0.9, 0.5, 0.1);
    } else if (res.status === 'added') {
      statusLabel = '+ Added Page';
      statusColor = rgb(0.2, 0.6, 0.95);
    } else if (res.status === 'removed') {
      statusLabel = '- Removed Page';
      statusColor = rgb(0.9, 0.25, 0.25);
    }

    activePage.drawText(statusLabel, {
      x: 110,
      y: currentY - 12,
      size: 8.5,
      font: fontBold,
      color: statusColor,
    });

    // Text Diff %
    activePage.drawText(
      res.hasTextDifference ? `${res.textDiffScore}% text diff` : 'Identical text',
      {
        x: 220,
        y: currentY - 12,
        size: 8,
        font: fontRegular,
        color: res.hasTextDifference ? rgb(0.85, 0.3, 0.1) : rgb(0.5, 0.55, 0.6),
      }
    );

    // Visual Diff %
    activePage.drawText(
      res.hasVisualDifference ? `${res.visualDiffScore}% pixel diff` : 'Identical layout',
      {
        x: 320,
        y: currentY - 12,
        size: 8,
        font: fontRegular,
        color: res.hasVisualDifference ? rgb(0.85, 0.3, 0.1) : rgb(0.5, 0.55, 0.6),
      }
    );

    // Details summary
    const details =
      res.status === 'unchanged'
        ? 'No differences detected'
        : res.status === 'added'
        ? 'Page added in new document'
        : res.status === 'removed'
        ? 'Page omitted from new document'
        : `${res.diffCount} difference item(s)`;

    activePage.drawText(details, {
      x: 420,
      y: currentY - 12,
      size: 8,
      font: fontRegular,
      color: rgb(0.3, 0.35, 0.4),
    });

    currentY -= 20;
  }

  // Footer on all pages
  const totalPagesCount = pdfDoc.getPageCount();
  for (let pIdx = 0; pIdx < totalPagesCount; pIdx++) {
    const p = pdfDoc.getPage(pIdx);
    p.drawText(`Page ${pIdx + 1} of ${totalPagesCount} • TridentPDF Compare Engine`, {
      x: 40,
      y: 25,
      size: 8,
      font: fontRegular,
      color: rgb(0.6, 0.65, 0.7),
    });
  }

  return await savePdfUniversally(pdfDoc);
}
