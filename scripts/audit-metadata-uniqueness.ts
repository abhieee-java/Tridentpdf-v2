import { SEO_PAGES_REGISTRY } from '../src/config/seoRegistry';

const routes = Object.keys(SEO_PAGES_REGISTRY);

const titles = new Map<string, string[]>();
const descriptions = new Map<string, string[]>();

for (const path of routes) {
  const cfg = SEO_PAGES_REGISTRY[path];
  
  // Title map
  if (!titles.has(cfg.title)) {
    titles.set(cfg.title, []);
  }
  titles.get(cfg.title)!.push(path);

  // Description map
  if (!descriptions.has(cfg.metaDescription)) {
    descriptions.set(cfg.metaDescription, []);
  }
  descriptions.get(cfg.metaDescription)!.push(path);
}

console.log('====================================================');
console.log('📑 [METADATA AUDIT] Checking Uniqueness of Titles and Descriptions');
console.log('====================================================\n');

let duplicateTitlesCount = 0;
titles.forEach((paths, title) => {
  if (paths.length > 1) {
    duplicateTitlesCount++;
    console.log(`⚠️ Duplicate Title: "${title}" used in paths:`, paths);
  }
});

let duplicateDescCount = 0;
descriptions.forEach((paths, desc) => {
  if (paths.length > 1) {
    duplicateDescCount++;
    console.log(`⚠️ Duplicate Description: "${desc.slice(0, 60)}..." used in paths:`, paths);
  }
});

console.log(`Total Routes: ${routes.length}`);
console.log(`Unique Titles: ${titles.size} (Duplicate clusters: ${duplicateTitlesCount})`);
console.log(`Unique Descriptions: ${descriptions.size} (Duplicate clusters: ${duplicateDescCount})`);
