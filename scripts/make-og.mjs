#!/usr/bin/env node
/**
 * Captures the top of the homepage (light theme, 1200×630) as public/og.jpg, the image link
 * previews show on LinkedIn, Slack, X and email clients.
 *
 * Usage: npx serve out -l 4173 & npm run og [-- --base http://localhost:4173]
 * Rebuild afterwards so the image is copied into out/.
 */
import { chromium } from 'playwright';

function argValue(name, fallback) {
  const index = process.argv.indexOf(name);
  return index > -1 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const base = argValue('--base', 'http://localhost:4173');
const out = argValue('--out', 'public/og.jpg');

const browser = await chromium.launch();
try {
  // Light scheme (the white sheet), and no motion: the pen underline and the highlighter are already drawn.
  const context = await browser.newContext({
    viewport: { width: 1200, height: 630 },
    colorScheme: 'light',
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  const response = await page.goto(`${base}/`, { waitUntil: 'networkidle' });
  if (!response || !response.ok()) {
    throw new Error(`could not load ${base}/ (is the site being served?)`);
  }
  await page.evaluate(() => document.fonts.ready);
  // Only the intro belongs in the preview: without this the crop cuts through the next heading
  // and leaves stray pen strokes along the bottom edge.
  await page.addStyleTag({ content: 'main > section { visibility: hidden !important; }' });
  await page.screenshot({ path: out, type: 'jpeg', quality: 85, clip: { x: 0, y: 0, width: 1200, height: 630 } });
  console.log(`make-og: wrote ${out}`);
} finally {
  await browser.close();
}
