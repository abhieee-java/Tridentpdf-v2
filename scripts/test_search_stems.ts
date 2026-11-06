import { searchTools } from '../src/config/toolRegistry.ts';

console.log('--- Search "sign" ---');
const resSign = searchTools('sign');
console.log(`Found ${resSign.length} tools:`);
resSign.forEach(t => console.log(`  - ${t.name} (id: ${t.id})`));

console.log('\n--- Search "signs" ---');
const resSigns = searchTools('signs');
console.log(`Found ${resSigns.length} tools:`);
resSigns.forEach(t => console.log(`  - ${t.name} (id: ${t.id})`));

console.log('\n--- Search "merge" vs "merges" vs "merging" ---');
console.log('merge count:', searchTools('merge').length);
console.log('merges count:', searchTools('merges').length);
console.log('merging count:', searchTools('merging').length);

console.log('\n--- Search "compress" vs "compression" vs "compressor" ---');
console.log('compress count:', searchTools('compress').length);
console.log('compression count:', searchTools('compression').length);
console.log('compressor count:', searchTools('compressor').length);
