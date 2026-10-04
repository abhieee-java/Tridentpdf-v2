async function auditSitemap() {
  const res = await fetch('https://tridentpdf.vercel.app/sitemap.xml');
  console.log('Sitemap HTTP Status:', res.status);
  console.log('Sitemap Content-Type:', res.headers.get('content-type'));
  const text = await res.text();
  console.log('Sitemap Length:', text.length);

  const locs = [...text.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  console.log('Total URLs in Sitemap:', locs.length);

  const duplicates = locs.filter((item, index) => locs.indexOf(item) !== index);
  console.log('Duplicate URLs:', duplicates.length > 0 ? duplicates : 'None (0 duplicates)');

  const invalidDomains = locs.filter(u => !u.startsWith('https://tridentpdf.vercel.app'));
  console.log('Invalid Domain URLs:', invalidDomains.length > 0 ? invalidDomains : 'None (100% start with https://tridentpdf.vercel.app)');

  const queryParamUrls = locs.filter(u => u.includes('?'));
  console.log('URLs with Query Params:', queryParamUrls.length > 0 ? queryParamUrls : 'None');

  const trailingSlashUrls = locs.filter(u => u !== 'https://tridentpdf.vercel.app' && u.endsWith('/'));
  console.log('URLs with Trailing Slashes:', trailingSlashUrls.length > 0 ? trailingSlashUrls : 'None');

  console.log('Sample 5 URLs:');
  locs.slice(0, 5).forEach(u => console.log('  -', u));
}

auditSitemap();
