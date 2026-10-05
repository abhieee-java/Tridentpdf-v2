import http from 'http';
import { SEO_PAGES_REGISTRY } from '../src/config/seoRegistry';

function fetchUrl(targetPath: string): Promise<{ status: number; contentType?: string; body: string }> {
  return new Promise((resolve, reject) => {
    http.get(`http://localhost:4173${targetPath}`, (res) => {
      let body = '';
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => {
        resolve({
          status: res.statusCode || 0,
          contentType: res.headers['content-type'],
          body,
        });
      });
    }).on('error', reject);
  });
}

async function run() {
  console.log('Testing special endpoints...');
  const sitemap = await fetchUrl('/sitemap.xml');
  console.log(`- /sitemap.xml: status=${sitemap.status}, contentType=${sitemap.contentType}, length=${sitemap.body.length}`);
  if (sitemap.status !== 200 || !sitemap.body.includes('<urlset')) {
    throw new Error('Invalid /sitemap.xml response!');
  }

  const robots = await fetchUrl('/robots.txt');
  console.log(`- /robots.txt: status=${robots.status}, contentType=${robots.contentType}, length=${robots.body.length}`);
  if (robots.status !== 200 || !robots.body.includes('Sitemap:')) {
    throw new Error('Invalid /robots.txt response!');
  }

  const pages = Object.values(SEO_PAGES_REGISTRY);
  console.log(`\nTesting all ${pages.length} sitemap route paths on preview server...`);

  let successCount = 0;
  const failures: { path: string; status: number; reason: string }[] = [];

  for (const p of pages) {
    try {
      const res = await fetchUrl(p.path);
      if (res.status !== 200) {
        failures.push({ path: p.path, status: res.status, reason: `HTTP status ${res.status}` });
        continue;
      }
      if (!res.body.includes('id="seo-pre-rendered-view"')) {
        failures.push({ path: p.path, status: res.status, reason: 'Missing pre-rendered view in response' });
        continue;
      }
      if (!res.body.includes('<title>')) {
        failures.push({ path: p.path, status: res.status, reason: 'Missing <title> tag in response' });
        continue;
      }
      successCount++;
    } catch (err: any) {
      failures.push({ path: p.path, status: 0, reason: err.message });
    }
  }

  console.log(`\nVerification Summary:`);
  console.log(`- Total Tested: ${pages.length}`);
  console.log(`- Succeeded: ${successCount}`);
  console.log(`- Failed: ${failures.length}`);

  if (failures.length > 0) {
    console.error('❌ Failures:', failures);
    process.exit(1);
  } else {
    console.log('🎉 100% of sitemap routes returned HTTP 200 OK with fully rendered SEO HTML on the preview server!');
    process.exit(0);
  }
}

run().catch((err) => {
  console.error('❌ Test failed with unhandled error:', err);
  process.exit(1);
});
