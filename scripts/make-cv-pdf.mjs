#!/usr/bin/env node
/**
 * Prints the /cv/ page to public/assets/pdf/Reza_Abbasi_CV.pdf (A4) with the site's print stylesheet.
 *
 * Usage: npx serve out -l 4173 & npm run cv:pdf [-- --base http://localhost:4173 --out <path>]
 * Rebuild afterwards so the PDF is copied into out/.
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { chromium } from 'playwright';
import { parse } from 'smol-toml';

function argValue(name, fallback) {
  const index = process.argv.indexOf(name);
  return index > -1 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const base = argValue('--base', 'http://localhost:4173');
const out = argValue('--out', 'public/assets/pdf/Reza_Abbasi_CV.pdf');
// The contact address is never in the HTML (it is obfuscated there); it goes only into the PDF,
// which hosts forward to colleagues.
const email = parse(readFileSync('content/config.toml', 'utf8')).social?.email;

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const response = await page.goto(`${base}/cv/`, { waitUntil: 'networkidle' });
  if (!response || !response.ok()) {
    throw new Error(`could not load ${base}/cv/ (is the site being served?)`);
  }
  await page.emulateMedia({ media: 'print', colorScheme: 'light' });
  if (email) {
    await page.evaluate((address) => {
      const header = document.querySelector('.text-page p');
      if (!header) throw new Error('make-cv-pdf: the CV header paragraph was not found');
      const link = document.createElement('a');
      link.href = `mailto:${address}`;
      link.textContent = address;
      header.append(' · ', link);
    }, email);
  }
  await page.evaluate(() => document.fonts.ready);
  mkdirSync(dirname(out), { recursive: true });
  await page.pdf({
    path: out,
    format: 'A4',
    printBackground: false,
    margin: { top: '15mm', right: '15mm', bottom: '15mm', left: '15mm' },
  });
  console.log(`make-cv-pdf: wrote ${out}`);
} finally {
  await browser.close();
}
