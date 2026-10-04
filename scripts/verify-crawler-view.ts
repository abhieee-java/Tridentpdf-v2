import fs from 'fs';
import path from 'path';

const testPages = ['split-pdf', 'pdf-to-word', 'compress-pdf', 'merge-pdf', 'password-protect-pdf', 'pdf-ocr'];

console.log('====================================================');
console.log('🤖 [CRAWLER SIMULATION] Inspecting non-JS Static HTML View');
console.log('====================================================\n');

for (const slug of testPages) {
  const filePath = path.resolve('dist', `${slug}.html`);
  if (!fs.existsSync(filePath)) {
    console.error(`❌ File not found: ${filePath}`);
    continue;
  }
  const html = fs.readFileSync(filePath, 'utf-8');

  const title = (html.match(/<title>([^<]+)<\/title>/i) || [])[1] || 'MISSING';
  const desc = (html.match(/<meta\s+name="description"\s+content="([^"]*)"/i) || [])[1] || 'MISSING';
  const h1 = (html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1]?.replace(/<[^>]+>/g, '').trim() || 'MISSING';
  const h2Matches = [...html.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/gi)].map(m => m[1].replace(/<[^>]+>/g, '').trim());
  const stepsMatches = [...html.matchAll(/<strong>(Step \d+:)<\/strong>\s*([^<]+)/gi)].map(m => `${m[1]} ${m[2]}`);
  const faqsMatches = [...html.matchAll(/<summary[^>]*>([\s\S]*?)<\/summary>/gi)].map(m => m[1].replace(/<[^>]+>/g, '').trim());
  const relatedLinks = [...html.matchAll(/<a href="([^"]*)"[^>]*>([^<]+PDF)<\/a>/gi)].map(m => `${m[2]} (${m[1]})`);

  console.log(`PAGE: /${slug}`);
  console.log(`- Title: ${title}`);
  console.log(`- Meta Description: ${desc.slice(0, 80)}...`);
  console.log(`- H1: ${h1}`);
  console.log(`- H2s: ${h2Matches.join(' | ')}`);
  console.log(`- Steps count: ${stepsMatches.length}`);
  console.log(`- FAQs count: ${faqsMatches.length}`);
  console.log(`- Related Tools count: ${relatedLinks.length}`);
  console.log(`- Content sample: ${stepsMatches[0] || 'none'}\n`);
}
