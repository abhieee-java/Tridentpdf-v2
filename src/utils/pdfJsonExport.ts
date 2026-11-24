/** Convert the existing page-based JSON export to newline-delimited JSON.
 * Keep original page fields and repeat document-level context on every line.
 */
export function pdfJsonToJsonl(input: string): string {
  const doc = JSON.parse(input);
  if (typeof doc?.documentTitle !== 'string' || !Number.isInteger(doc.totalPages) ||
      typeof doc.extractedAt !== 'string' || !Array.isArray(doc.pages) ||
      doc.totalPages !== doc.pages.length) {
    throw new Error('Invalid PDF JSON document');
  }
  const lines = doc.pages.map((page: any) => {
    if (!Number.isInteger(page?.pageNumber) || !Array.isArray(page.lines) ||
        page.lineCount !== page.lines.length || !Array.isArray(page.tables)) {
      throw new Error('Invalid PDF JSON page');
    }
    return JSON.stringify({
      documentTitle: doc.documentTitle,
      totalPages: doc.totalPages,
      extractedAt: doc.extractedAt,
      pageNumber: page.pageNumber,
      lineCount: page.lineCount,
      lines: page.lines,
      tables: page.tables,
    });
  });
  return lines.length ? lines.join('\n') + '\n' : '';
}
