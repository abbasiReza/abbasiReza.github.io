#!/usr/bin/env node
/**
 * Browser check of the homepage CLIP sky (Fig. 1, the animated globe that opens Selected research).
 * Serve the build first:   npx serve out -l 4173
 * Then:                    npm run check:sky [-- http://localhost:4173/]
 */
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const BASE = process.argv[2] ?? 'http://localhost:4173/';
const STAGE = '[data-clip-sky-stage]';
const sky = JSON.parse(readFileSync('content/demo/clip-sky.json', 'utf8'));
const captionById = new Map(sky.pairs.map((pair) => [pair.id, pair.caption]));

const failures = [];
let passed = 0;
function check(ok, message) {
  if (ok) passed += 1;
  else failures.push(message);
}

const browser = await chromium.launch();

/** Runs one scenario; a crash (e.g. a missing element) is reported as a failure, not an abort. */
async function scenario(name, body) {
  try {
    await body();
  } catch (error) {
    failures.push(`${name}: ${error.message.split('\n')[0]}`);
  }
}

async function open({ width = 1280, height = 900, colorScheme = 'light', reducedMotion = 'no-preference', javaScriptEnabled = true, blockPhotos = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, colorScheme, reducedMotion, javaScriptEnabled });
  context.setDefaultTimeout(5000);
  const page = await context.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (message) => message.type() === 'error' && consoleErrors.push(message.text()));
  page.on('pageerror', (error) => pageErrors.push(error.message));
  if (blockPhotos) await page.route('**/sky/*.webp', (route) => route.abort());
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  return { page, context, consoleErrors, pageErrors };
}

const attr = (page, name) => page.locator(STAGE).getAttribute(name, { timeout: 2000 }).catch(() => null);

async function waitFor(page, name, predicate, timeoutMs) {
  const end = Date.now() + timeoutMs;
  let value = await attr(page, name);
  while (!predicate(value) && Date.now() < end) {
    await page.waitForTimeout(100);
    value = await attr(page, name);
  }
  return value;
}

async function yawSteady(page, ms) {
  const before = await attr(page, 'data-yaw');
  await page.waitForTimeout(ms);
  return before !== null && before === (await attr(page, 'data-yaw'));
}

/** The sky sits below the hero: bring it into view (the opening plays when it is first seen). */
const showSky = (page) => page.locator(STAGE).scrollIntoViewIfNeeded();

await scenario('desktop', async () => {
  const { page, context, consoleErrors } = await open();
  check(
    (await page.locator('section[aria-labelledby="selected-research"] [data-clip-sky-stage]').count()) === 1,
    'layout: the CLIP figure is not inside Selected research',
  );
  await showSky(page);
  check((await waitFor(page, 'data-state', (s) => s === 'opening', 3000)) === 'opening', 'desktop: the sky does not start with its opening');
  check((await waitFor(page, 'data-state', (s) => s === 'turning', 6000)) === 'turning', 'desktop: the opening does not hand over to turning within 6 s');
  check(!(await yawSteady(page, 1000)), 'desktop: the globe does not turn');

  const revealed = await waitFor(page, 'data-revealed', (id) => Boolean(id), 10000);
  check(Boolean(revealed), 'desktop: no pair is revealed within 10 s');
  if (revealed) {
    const img = page.locator('[data-sky-card] img');
    check(await img.isVisible(), 'desktop: the revealed photo card is not visible');
    check(((await img.getAttribute('src')) ?? '').includes('/sky/'), 'desktop: the photo card does not load from /sky/');
    const loaded = await img.evaluate(
      (el) => new Promise((resolve) => (el.complete ? resolve(el.naturalWidth > 0) : el.addEventListener('load', () => resolve(true), { once: true }))),
    );
    check(loaded, 'desktop: the revealed photo did not load');
    const current = await attr(page, 'data-revealed');
    check((await page.locator('[data-sky-pill]').innerText()).trim() === captionById.get(current), 'desktop: the caption pill does not match the revealed pair');
  }

  const pause = page.locator('[data-sky-pause]');
  await pause.click();
  check((await pause.innerText()).trim().toLowerCase() === 'play', 'pause: the button does not offer "Play" once paused');
  check((await pause.getAttribute('aria-pressed')) === null, 'pause: a button whose label changes should not also be a toggle (aria-pressed)');
  check((await attr(page, 'data-state')) === 'paused', 'pause: the state is not "paused"');
  check(await yawSteady(page, 1000), 'pause: the globe keeps turning');

  await page.locator(STAGE).focus();
  const beforeEnter = await attr(page, 'data-revealed');
  await page.keyboard.press('Enter');
  check((await waitFor(page, 'data-revealed', (id) => id !== beforeEnter, 1000)) !== beforeEnter, 'keyboard: Enter does not reveal another pair');
  const beforeArrow = await attr(page, 'data-yaw');
  await page.keyboard.press('ArrowRight');
  check((await waitFor(page, 'data-yaw', (yaw) => yaw !== beforeArrow, 1000)) !== beforeArrow, 'keyboard: ArrowRight does not turn the globe');

  await pause.click();
  check((await waitFor(page, 'data-state', (s) => s === 'turning', 1000)) === 'turning', 'pause: pressing again does not resume turning');

  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  check((await waitFor(page, 'data-state', (s) => s === 'offscreen', 1500)) === 'offscreen', 'off-screen: the sky keeps running when scrolled away');
  await showSky(page);
  check((await waitFor(page, 'data-state', (s) => s === 'turning', 1500)) === 'turning', 'off-screen: the sky does not resume when scrolled back');

  check(consoleErrors.length === 0, `desktop: console errors: ${consoleErrors.join(' | ')}`);
  await context.close();
});

await scenario('email', async () => {
  // The address is not in the HTML; one click shows it as the link text (copyable) and sets a mailto: link.
  const { page, context, pageErrors } = await open();
  await page.getByRole('link', { name: 'Email', exact: true }).first().click();
  // After the click the link is renamed to the address, so look it up by its new href.
  const revealed = page.locator('a[href^="mailto:"]').first();
  check((await revealed.count()) > 0, 'email: after a click there is no mailto: link to copy or open');
  const text = (await revealed.innerText().catch(() => '')).trim();
  check(/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(text), `email: clicking "Email" does not show the address in lower case (link text: "${text}")`);
  check(pageErrors.length === 0, `email: page errors: ${pageErrors.join(' | ')}`);
  await context.close();
});

await scenario('read the hero first', async () => {
  // The opening waits until the figure is mostly in view, so a visitor who reads the intro first still sees it.
  const { page, context } = await open({ width: 1280, height: 800 });
  await page.waitForTimeout(5000);
  const before = await attr(page, 'data-state');
  check(before === 'opening' || before === 'offscreen', `read the hero first: after 5 s at the top the opening is already over (state ${before})`);
  // A quarter of the figure peeking in: the globe waits at its starting angle, so the opening's two
  // clusters (photos left, captions right) face the viewer when it plays.
  const startYaw = await attr(page, 'data-yaw');
  await page.evaluate((selector) => {
    const box = document.querySelector(selector).getBoundingClientRect();
    window.scrollTo({ top: window.scrollY + box.top + box.height * 0.25 - window.innerHeight, behavior: 'instant' });
  }, STAGE);
  await page.waitForTimeout(1500);
  check((await attr(page, 'data-yaw')) === startYaw, 'read the hero first: the globe turns before its opening has played (a quarter of it in view)');
  await showSky(page);
  check((await waitFor(page, 'data-state', (s) => s === 'opening', 2000)) === 'opening', 'read the hero first: the opening does not play once the figure is in view');
  check((await waitFor(page, 'data-state', (s) => s === 'turning', 7000)) === 'turning', 'read the hero first: the opening never hands over to turning');
  await context.close();
});

await scenario('reduced motion', async () => {
  const { page, context, consoleErrors } = await open({ reducedMotion: 'reduce' });
  await showSky(page);
  check((await waitFor(page, 'data-state', (s) => s === 'still', 2000)) === 'still', 'reduced motion: the state is not "still"');
  check(await yawSteady(page, 1500), 'reduced motion: the globe turns');
  check(Boolean(await waitFor(page, 'data-revealed', (id) => Boolean(id), 2000)), 'reduced motion: no pair is shown');
  check(consoleErrors.length === 0, `reduced motion: console errors: ${consoleErrors.join(' | ')}`);
  await context.close();
});

await scenario('no JavaScript', async () => {
  const { page, context } = await open({ javaScriptEnabled: false });
  check((await page.locator('[data-star]').count()) === 96, 'no JS: the still globe does not have 96 stars');
  check(await page.locator('[data-star]').first().isVisible(), 'no JS: the still globe is not visible');
  await context.close();
});

await scenario('390 px', async () => {
  const { page, context, consoleErrors } = await open({ width: 390, height: 844 });
  check((await waitFor(page, 'data-state', (s) => s === 'offscreen', 2000)) === 'offscreen', '390 px: the sky runs while still below the fold');
  await showSky(page);
  check((await waitFor(page, 'data-state', (s) => s === 'opening', 2000)) === 'opening', '390 px: the opening does not play when the sky comes into view');
  await waitFor(page, 'data-state', (s) => s === 'turning', 7000);
  check((await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) === 0, '390 px: horizontal overflow');
  const canvas = page.locator(`${STAGE} canvas`);
  check(
    (await canvas.evaluate((el) => getComputedStyle(el).touchAction)) === 'pan-y pinch-zoom',
    '390 px: the canvas should let vertical swipes scroll and pinches zoom the page (touch-action: pan-y pinch-zoom)',
  );
  const box = await canvas.boundingBox();
  check(box !== null && box.width >= 280, `390 px: the globe is only ${box?.width ?? 0} px wide`);
  await page.locator('[data-sky-pause]').click();
  const before = await attr(page, 'data-yaw');
  if (box) {
    await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.5, { steps: 8 });
    await page.mouse.up();
  }
  check((await attr(page, 'data-yaw')) !== before, '390 px: dragging sideways does not turn the globe');
  check(consoleErrors.length === 0, `390 px: console errors: ${consoleErrors.join(' | ')}`);
  await context.close();
});

await scenario('resize', async () => {
  const { page, context } = await open();
  await page.waitForTimeout(500);
  await page.setViewportSize({ width: 800, height: 900 });
  await page.waitForTimeout(500);
  const sizes = await page
    .locator(`${STAGE} canvas`)
    .evaluate((el) => ({ width: el.width, css: el.clientWidth, dpr: window.devicePixelRatio }));
  check(sizes.width === Math.round(sizes.css * Math.min(sizes.dpr, 2)), `resize: canvas backing width ${sizes.width} does not match ${sizes.css} CSS px`);
  await context.close();
});

await scenario('failed photo', async () => {
  const { page, context, pageErrors } = await open({ blockPhotos: true });
  await showSky(page);
  await waitFor(page, 'data-revealed', (id) => Boolean(id), 10000);
  await page.waitForTimeout(500);
  const card = page.locator('[data-sky-card]');
  check((await card.count()) > 0 && !(await card.isVisible()), 'failed photo: the card is not hidden');
  check(pageErrors.length === 0, `failed photo: page errors: ${pageErrors.join(' | ')}`);
  await context.close();
});

await scenario('theme', async () => {
  // Fig. 1 is drawn in the page's own ink, so its stars change with the light and dark themes.
  const starFill = async (colorScheme) => {
    const { page, context } = await open({ colorScheme });
    const value = await page.locator('[data-star="photo"]').first().evaluate((el) => getComputedStyle(el).fill);
    await context.close();
    return value;
  };
  const light = await starFill('light');
  const dark = await starFill('dark');
  check(light !== dark, `theme: the figure's photo stars do not follow the theme (${light} in both)`);
});

await browser.close();

if (failures.length) {
  console.error(`check-sky: ${failures.length} of ${passed + failures.length} checks failed`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
console.log(`check-sky: all ${passed} checks passed`);
