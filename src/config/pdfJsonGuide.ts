// Shared, illustrative documentation for the actual PDF-to-JSON export shape.
// Keep the same information in the interactive page and prerendered HTML.
export const PDF_JSON_EXAMPLE = {
  documentTitle: 'sample-invoice',
  totalPages: 1,
  extractedAt: '2026-01-01T00:00:00.000Z',
  pages: [{
    pageNumber: 1,
    lineCount: 3,
    lines: ['Sample invoice', 'Item Amount', 'Notebook 120'],
    tables: [[['Item', 'Amount'], ['Notebook', '120']]],
  }],
};

export const PDF_JSON_GUIDE = {
  heading: 'PDF to JSON output format and example',
  intro: 'This illustrative example shows the fields returned by the converter. The filename and extraction time change with each document. Table detection and reading order depend on how the PDF stores text.',
  sections: [
    { heading: 'Choose JSON or JSON Lines (JSONL)', text: 'JSON stores the entire document in one object, with a pages array. JSONL stores one page record per line, with the document title, page count and extraction timestamp repeated. JSONL is useful for line-based imports and document ingestion pipelines.' },
    { heading: 'Extract PDF tables for a data pipeline', text: 'Detected tables contain rows of text strings. Do not assume that a numeric-looking string is a validated number or that the first row is a header. Inspect the source PDF, check the extracted rows and normalize types before importing into a database.' },
    { heading: 'Handle scanned PDFs and complex layouts', text: 'The converter reads the PDF text layer. If pages contain only images, use local OCR to create a searchable PDF before converting. Multi-column pages and complex tables may need manual correction. Coordinates and complete PDF object metadata are not included.' },
    { heading: 'Use the JSON file in your own application', text: 'Download the JSON file and parse it using the standard JSON library in your language. The Python and C# examples below read the page numbers and extracted lines from a downloaded file. They do not call a TridentPDF API.' },
  ],
  python: "import json\n\nwith open('sample-invoice.json', encoding='utf-8') as f:\n    document = json.load(f)\n\nfor page in document['pages']:\n    print(page['pageNumber'], page['lines'])",
  csharp: 'using System;\nusing System.IO;\nusing System.Text.Json;\n\nusing var doc = JsonDocument.Parse(File.ReadAllText("sample-invoice.json"));\nforeach (var page in doc.RootElement.GetProperty("pages").EnumerateArray())\n{\n    Console.WriteLine(page.GetProperty("pageNumber"));\n    foreach (var line in page.GetProperty("lines").EnumerateArray())\n        Console.WriteLine(line.GetString());\n}',
  links: [
    { href: '/pdf-ocr', label: 'OCR scanned PDFs' },
    { href: '/pdf-to-csv', label: 'PDF to CSV for spreadsheets' },
    { href: '/pdf-to-xml', label: 'PDF to XML' },
    { href: '/pdf-to-markdown', label: 'PDF to Markdown' },
  ],
};
