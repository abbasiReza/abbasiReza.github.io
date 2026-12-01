#!/usr/bin/env node
/**
 * Screenshots every page at phone, tablet and desktop widths in light and dark themes, into
 * screenshots/<page>-<width>-<theme>.png. Exits 1 if any page logs a console error or scrolls
 * horizontally.
 *
 * Usage: npx serve out -l 4173 & npm run shots [-- --base http://localhost:4173]
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

function argValue(name, fallback) {
  const index = process.argv.indexOf(name);
  return index > -1 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const base = argValue('--base', 'http://localhost:4173');
const outDir = argValue('--out', 'screenshots');

const PAGES = [
  ['/', 'home'],
  ['/publications/', 'publications'],
  ['/projects/', 'projects'],
  ['/cv/', 'cv'],
  ['/404.html', '404'],
];
const WIDTHS = [390, 768, 1280];
const THEMES = ['light', 'dark'];

mkdirSync(outDir, { recursive: true });
const failures = [];
let count = 0;

const browser = await chromium.launch();
try {
  for (const theme of THEMES) {
    for (const width of WIDTHS) {
      const context = await browser.newContext({
        viewport: { width, height: 900 },
        colorScheme: theme,
        reducedMotion: 'reduce',
      });
      await context.addInitScript((value) => {
        localStorage.setItem('theme-storage', JSON.stringify({ state: { theme: value }, version: 0 }));
      }, theme);

      for (const [path, name] of PAGES) {
        const page = await context.newPage();
        const errors = [];
        page.on('console', (message) => {
          if (message.type() === 'error') errors.push(message.text());
        });
        page.on('pageerror', (error) => errors.push(error.message));

        await page.goto(`${base}${path}`, { waitUntil: 'networkidle' });
        await page.evaluate(() => document.fonts.ready);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        await page.screenshot({ path: `${outDir}/${name}-${width}-${theme}.png`, fullPage: true });
        count += 1;

        const label = `${path} @ ${width}px ${theme}`;
        if (overflow > 0) failures.push(`${label}: scrolls horizontally by ${overflow}px`);
        for (const error of errors) failures.push(`${label}: console error: ${error}`);
        await page.close();
      }
      await context.close();
    }
  }
} finally {
  await browser.close();
}

console.log(`screenshots: wrote ${count} images to ${outDir}/`);
if (failures.length > 0) {
  console.error(`screenshots: ${failures.length} problem(s)`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
