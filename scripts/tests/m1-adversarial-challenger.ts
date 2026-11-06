import { searchTools } from '../../src/config/toolRegistry';

const queries = [
  'compress my pdf',
  'sign my pdf',
  'merge my pdf',
  'help me sign pdf',
  'how do i compress this pdf',
  'merge all pdf',
  'i need to compress pdf',
  'what tool can sign pdf',
  'please compress pdf',
  'compress pdf file'
];

for (const q of queries) {
  const r = searchTools(q, 'all');
  console.log(`"${q}" -> ${r.length} results. Top: ${r[0]?.id || 'NONE'}`);
}
