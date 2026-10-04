import fs from 'fs';
import path from 'path';

const testPaths = ['dist/index.html', 'dist/split-pdf/index.html', 'dist/ocr-pdf/index.html'];

for (const p of testPaths) {
  const content = fs.readFileSync(p, 'utf8');
  console.log(`\n--- Verification for ${p} ---`);
  console.log('Has id="json-ld-structured-data":', content.includes('id="json-ld-structured-data"'));
  console.log('Has InStock:', content.includes('InStock'));
  console.log('Has SpeakableSpecification:', content.includes('SpeakableSpecification'));
  console.log('Has isAccessibleForFree: true:', content.includes('"isAccessibleForFree":true'));
  console.log('Has pre-rendered crawler body:', content.includes('id="seo-pre-rendered-view"'));
  console.log('Has zero references to tridentpdf.com:', !content.includes('tridentpdf.com'));
  console.log('Has zero references to ravi:', !content.toLowerCase().includes('ravi'));

  // Extract canonical
  const canonicalMatch = content.match(/<link\s+rel="canonical"\s+href="([^"]+)"/);
  console.log('Canonical URL:', canonicalMatch ? canonicalMatch[1] : 'NOT FOUND');

  // Extract JSON-LD
  const jsonLdMatch = content.match(/<script\s+id="json-ld-structured-data"\s+type="application\/ld\+json">([\s\S]*?)<\/script>/);
  if (jsonLdMatch) {
    try {
      const parsed = JSON.parse(jsonLdMatch[1]);
      console.log('JSON-LD valid JSON:', true, '| Graph entities:', parsed['@graph'].length);
    } catch (e: any) {
      console.log('JSON-LD parse error:', e.message);
    }
  } else {
    console.log('JSON-LD script tag not found!');
  }
}
