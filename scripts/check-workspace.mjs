// Run against the local dev server: node scripts/check-workspace.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import puppeteer from 'puppeteer';

const output = process.env.SCREENSHOT_DIR || path.join(os.tmpdir(), 'tridentpdf-ux');
await fs.mkdir(output, { recursive: true });
const browser = await puppeteer.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox'] });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', error => errors.push(error.message));
await page.setRequestInterception(true);
// Never send analytics, error emails, or other mutations during this local UI check.
page.on('request', request => request.url().includes('/api/')
  ? request.respond({ status: 200, contentType: 'application/json', body: '{}' })
  : request.continue());
await page.evaluateOnNewDocument(() => localStorage.setItem('trident_cookie_consent_v1', 'true'));
const base = process.env.TEST_URL || 'http://localhost:3000';
const clickText = async (selector, text) => {
  for (const element of await page.$$(selector)) {
    if ((await element.evaluate(el => el.textContent)).includes(text)) { await element.click(); return; }
  }
  throw new Error(`Missing ${selector}: ${text}`);
};
const noOverflow = async () => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Horizontal overflow');
try {
  await page.setViewport({ width: 1440, height: 1080 });
  await page.goto(base, { waitUntil: 'networkidle2' });
  assert.equal((await page.$$('.workspace-tool-card')).length, 25);
  await page.screenshot({ path: path.join(output, 'desktop.png') });
  await noOverflow();
  await page.keyboard.press('/');
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'Search PDF tools');
  await page.type('.library-search input', 'merge');
  assert((await page.$$('.workspace-tool-card')).length > 0);
  await clickText('.category-list button', 'Protect & secure');
  await page.waitForSelector('.library-empty');
  await clickText('.library-empty button', 'Reset');
  assert.equal((await page.$$('.workspace-tool-card')).length, 25);
  await clickText('.category-list button', 'Everyday essentials');
  assert.equal((await page.$$('.workspace-tool-card')).length, 3);
  await page.click('.workspace-tool-card[href="/merge-pdf"]');
  await page.waitForFunction(() => location.pathname === '/merge-pdf');
  await page.goBack();
  await page.waitForSelector('.category-list button[aria-pressed="true"]');
  assert.equal((await page.$$('.workspace-tool-card')).length, 3, 'Back restores category');
  await clickText('.category-list button', 'All tools');
  await page.click('.sample-link');
  await page.waitForSelector('.current-document', { timeout: 30000 });
  assert((await page.$eval('.current-document', el => el.textContent)).includes('3 pages'));
  await page.screenshot({ path: path.join(output, 'document-ready.png') });
  const badFile = path.join(output, 'invalid.txt');
  await fs.writeFile(badFile, 'Not a PDF document');
  await (await page.$('.pdf-workspace input[type="file"]')).uploadFile(badFile);
  await page.waitForSelector('.workspace-error[role="alert"]');
  assert(await page.$('.current-document'), 'Invalid replacement preserves document');
  await page.click('[aria-label="Dismiss upload error"]');
  await page.click('[aria-label="Remove active document"]');
  await page.waitForFunction(() => !document.querySelector('.current-document'));
  await page.goto(base, { waitUntil: 'networkidle2' });
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'Skip to content');
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'main-content');
  await page.keyboard.down('Control'); await page.keyboard.press('k'); await page.keyboard.up('Control');
  await page.waitForSelector('[role="dialog"]');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'));
  for (const width of [320, 390, 768]) {
    await page.setViewport({ width, height: 900 });
    await page.evaluate(() => scrollTo(0, 0));
    await noOverflow();
    await page.screenshot({ path: path.join(output, `viewport-${width}.png`) });
  }
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }, { name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.setViewport({ width: 1440, height: 1080 });
  await page.waitForFunction(() => document.documentElement.classList.contains('dark'));
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await page.screenshot({ path: path.join(output, 'dark.png') });
  assert.equal(await page.$eval('.workspace-tool-card', el => getComputedStyle(el).transitionDuration), '0s');
  assert.deepEqual(errors, [], 'No browser runtime errors');
  console.log('PASS: 25 tools, combined search/category, reset, route & Back, real 3-page sample, invalid-file recovery, remove, skip link, command palette, 320/390/768 layouts, dark theme, reduced motion.');
  console.log(`Screenshots: ${output}`);
} finally { await browser.close(); }
