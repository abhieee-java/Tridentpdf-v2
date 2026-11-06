import { searchTools } from '../../src/config/toolRegistry';

const res = searchTools('where to compress pdf');
console.log('Matches for "where to compress pdf":', res.map(t => `${t.id}: ${t.name}`));
