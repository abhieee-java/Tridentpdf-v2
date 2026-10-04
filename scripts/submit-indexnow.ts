import { SEO_PAGES_REGISTRY, BRAND_ENTITY } from '../src/config/seoRegistry';

const INDEXNOW_KEY = '30b42f6b89c7438198f2178e2d4f828a';
const HOST = 'tridentpdf.vercel.app';
const KEY_LOCATION = `https://${HOST}/${INDEXNOW_KEY}.txt`;

async function submitToIndexNow() {
  console.log('🚀 [IndexNow] Preparing URL submission for search engine discovery...');

  const urlList = Object.keys(SEO_PAGES_REGISTRY).map(
    (p) => `https://${HOST}${p === '/' ? '' : p}`
  );

  console.log(`[IndexNow] Submitting ${urlList.length} canonical URLs to IndexNow API (Bing, Yandex, Seznam)...`);

  const payload = {
    host: HOST,
    key: INDEXNOW_KEY,
    keyLocation: KEY_LOCATION,
    urlList,
  };

  try {
    const res = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
      },
      body: JSON.stringify(payload),
    });

    console.log(`[IndexNow Response] Status: ${res.status} ${res.statusText}`);
    if (res.status === 200 || res.status === 202) {
      console.log('✅ [IndexNow] Successfully submitted all URLs to IndexNow network!');
    } else {
      const text = await res.text();
      console.log(`[IndexNow Note] Response body: ${text}`);
    }
  } catch (err: any) {
    console.warn(`[IndexNow Warning] Network request failed (may be offline during build):`, err.message);
  }
}

submitToIndexNow();
