import assert from 'node:assert/strict';
import { pdfJsonToJsonl } from '../src/utils/pdfJsonExport';
import { PDF_JSON_EXAMPLE } from '../src/config/pdfJsonGuide';
const sample = PDF_JSON_EXAMPLE;
const result = pdfJsonToJsonl(JSON.stringify(sample));
assert.ok(result.endsWith('\n'));
const records = result.trimEnd().split('\n').map(line => JSON.parse(line));
assert.deepEqual(records, [{
  documentTitle: sample.documentTitle,
  totalPages: sample.totalPages,
  extractedAt: sample.extractedAt,
  ...sample.pages[0],
}]);
const twoPages = {...sample, totalPages: 2, pages: [sample.pages[0], {...sample.pages[0], pageNumber: 2, lines: ['Line with "quotes" and newline\ninside'], lineCount: 1, tables: []}]};
const multi = pdfJsonToJsonl(JSON.stringify(twoPages)).trimEnd().split('\n').map(line => JSON.parse(line));
assert.equal(multi.length, 2);
assert.equal(multi[1].pageNumber, 2);
assert.deepEqual(multi[1].lines, twoPages.pages[1].lines);
assert.equal(pdfJsonToJsonl(JSON.stringify({...sample,totalPages:0,pages:[]})), '');
assert.throws(() => pdfJsonToJsonl('{}'));
assert.throws(() => pdfJsonToJsonl(JSON.stringify({...sample,totalPages:2})));
console.log('PDF JSONL export checks passed (schema, page count, escaped text, empty document, invalid input).');
