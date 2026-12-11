import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { PDFDocument } from 'pdf-lib';
import puppeteer from 'puppeteer';

const dir = await mkdtemp(path.join(tmpdir(), 'trident-merge-'));
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_BIN,
  args: ['--no-sandbox'],
});
try {
  const page = await browser.newPage();
  await page.setViewport({width: 1440, height: 1000});
  const session = await page.createCDPSession();
  await session.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dir });
  const inputs: string[] = [];
  for (const width of [300, 400]) {
    const doc = await PDFDocument.create();
    doc.addPage([width, 600]);
    const filename = path.join(dir, width + '.pdf');
    await writeFile(filename, await doc.save());
    inputs.push(filename);
  }
  for (const [index, expectedWidths] of [[300, 400], [300, 400, 400]].entries()) {
    await page.goto(new URL('/merge-pdf', process.env.TEST_ORIGIN || 'http://localhost:3000').href);
    if (index === 0) await page.locator('::-p-text(Allow Essential Only)').click();
    const input = await page.waitForSelector('input[multiple][accept=".pdf,application/pdf"]');
    assert(input);
    await input.uploadFile(...inputs);
    const button = page.locator('::-p-text(Merge & Download)');
    await button.wait();
    const previewButton = await page.waitForSelector('button[title="Click to preview"]');
    assert(previewButton);
    await previewButton.focus();
    await page.keyboard.press('Enter');
    await page.waitForSelector('dialog[open][aria-label="PDF Page Preview"]');
    await page.keyboard.press('Escape');
    await page.waitForSelector('dialog[open]', { hidden: true });
    assert(await previewButton.evaluate(button => button === document.activeElement), 'Preview must restore keyboard focus');
    const name = 'application.rev' + index;
    const field = await page.waitForSelector('input[value="merged_document.pdf"]');
    assert(field);
    await page.locator('input[value="merged_document.pdf"]').fill(name);
    await button.click();
    const file = path.join(dir, name.replace('.', '_') + '.pdf');
    let data: Buffer | undefined;
    for (let attempt = 0; attempt < 100 && !data; attempt++) {
      data = await readFile(file).catch(() => undefined);
      if (!data) await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert(data, 'Expected a downloaded PDF');
    const result = await PDFDocument.load(data);
    assert.deepEqual(result.getPages().map(p => p.getWidth()), expectedWidths);
    inputs[0] = file;
  }
  console.log('Passed browser merge, download, re-upload and second merge with page order intact.');
} finally {
  await browser.close();
  await rm(dir, { recursive: true, force: true });
}
