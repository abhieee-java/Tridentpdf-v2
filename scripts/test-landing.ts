import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import puppeteer from 'puppeteer';

const origin = process.env.TEST_ORIGIN || 'http://localhost:4173';
const dir = await mkdtemp(path.join(tmpdir(), 'trident-landing-'));
const browser = await puppeteer.launch({executablePath: process.env.CHROME_BIN, args: ['--no-sandbox']});
try {
  const invalid = path.join(dir, 'invalid.pdf');
  await writeFile(invalid, 'This is not a PDF');
  const damaged = path.join(dir, 'damaged.pdf');
  await writeFile(damaged, '%PDF-1.7\nIncomplete document');
  for (const width of [360, 768, 1440]) {
    const context = await browser.createBrowserContext();
    try {
      const page = await context.newPage();
      await page.setViewport({width, height: 850});
      await page.goto(origin);
      await page.locator('::-p-text(Allow Essential Only)').click();
      for (const mode of ['light', 'dark']) {
        await page.waitForFunction(dark => document.documentElement.classList.contains('dark') === dark, {}, mode === 'dark');
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        if (width < 1024) {
          assert(await page.$eval('#mobile-tools-title', el => {
            const bounds = el.getBoundingClientRect();
            return Math.abs((bounds.left + bounds.right) / 2 - innerWidth / 2) < 2;
          }));
        }
        if (mode === 'light') await page.locator('#theme-toggle-btn').click();
      }
      if (width < 1024) {
        const categories = await page.$$('.home-screen-container .lg\\:hidden button[aria-pressed]');
        assert(categories.length > 1);
        for (const button of categories) {
          await button.scrollIntoView();
          await button.click();
          assert.equal(await button.evaluate(el => el.getAttribute('aria-pressed')), 'true');
          assert((await page.$$('.tool-list a')).length > 0);
        }
        await categories[0].click();
        const search = '#mobile-tool-search-input';
        await page.type(search, 'xyzdoesnotexist');
        await page.waitForFunction(() => !document.querySelector('.tool-list a'));
        await page.locator('[aria-label="Clear tool search"]').click();
        await page.waitForFunction(() => document.querySelectorAll('.tool-list a').length === 25);
        const split = page.locator('.tool-list a[href="/split-pdf"]');
        const [choose] = await Promise.all([page.waitForFileChooser(), split.click()]);
        await choose.accept([invalid]);
        await page.waitForSelector('[role=alert]', {visible:true});
        assert.equal(new URL(page.url()).pathname, '/');
        const [retry] = await Promise.all([page.waitForFileChooser(), split.click()]);
        await retry.accept([damaged]);
        await page.waitForSelector('#global-upload-error-banner', {visible: true});
        assert.equal(new URL(page.url()).pathname, '/');
        await page.locator('.sample-link').click();
        await page.waitForFunction(() => document.querySelector('main')?.innerText.includes('TridentPDF-Interactive-Sample.pdf'));
        await split.click();
        await page.waitForSelector('select[aria-label="Split method"]');
      } else {
        await page.locator('.home-screen-hero-banner .app-secondary').click();
        await page.waitForSelector('.active-document-hub');
        const links = await page.$$eval('#studio-tools-section a.tool-list-row', els => [...new Set(els.map(el => el.getAttribute('href')!))]);
        assert.equal(links.length, 25);
        for (const href of links) {
          await page.locator('#studio-tools-section a[href="' + href + '"]').click();
          await page.waitForFunction(expected => location.pathname === expected, {}, href);
          console.log('Opened', href);
          await page.waitForSelector('main');
          await page.locator('[aria-label="Back to Home"]').click();
          await page.waitForSelector('.active-document-hub');
        }
      }
      console.log(width, 'landing page checks passed');
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
  await rm(dir, {recursive:true, force:true});
}
