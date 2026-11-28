// Opens every game in a real browser: home page, level select, the 3-2-1, some play with touches and keys, and the pause menu.
// Fails on any page error. Run with --shots to save a screenshot of each game in play (in ./shots).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import './stub.mjs';
import { serve } from '../scripts/serve.mjs';
import { GAMES, ORDER } from '../js/games/index.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const shots = process.argv.includes('--shots');
if (shots) mkdirSync('shots', { recursive: true });
const server = await serve(0), url = `http://localhost:${server.address().port}`;
const browser = await chromium.launch();
const errors = [];
let failures = 0;
const check = (ok, msg) => { if (!ok) { failures++; console.log('FAIL', msg); } };

const ctx = await browser.newContext({ viewport: { width: 412, height: 860 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
await ctx.addInitScript(() => { window.countStep = 70; });
const page = await ctx.newPage();
page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load resource/.test(m.text())) errors.push(`console: ${m.text()}`); });

// Home page: every game has a card.
await page.goto(`${url}/?unlock`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.card');
await page.waitForTimeout(1500);
check((await page.locator('.card').count()) >= ORDER.length, `home shows ${ORDER.length} cards`);
if (shots) await page.screenshot({ path: 'shots/home.png', fullPage: true });

for (const id of ORDER) {
  const def = GAMES[id];
  await page.goto(`${url}/?unlock#/g/${id}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.tile');
  check((await page.locator('.tile').count()) === def.levels.length, `${id}: level tiles`);
  if (def.upgrades) check((await page.locator('.upgrade').count()) === def.upgrades.length, `${id}: upgrade rows`);
  await page.locator('.tile').first().click();
  await page.waitForSelector('.count3', { timeout: 3000 });
  await page.waitForSelector('canvas.board');
  await page.waitForTimeout(70 * 4 + 200);
  const box = await page.locator('canvas.board').boundingBox();
  const at = (x, y) => [box.x + x / 360 * box.width, box.y + y / 520 * box.height];
  // Poke at it a bit: taps, drags and a few keys.
  for (let i = 0; i < 6; i++) {
    const [x, y] = at(40 + (i * 61) % 280, 120 + (i * 77) % 340);
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(...at(100 + (i * 41) % 200, 300 - (i * 30) % 200), { steps: 4 }); await page.mouse.up();
    await page.keyboard.press(['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp'][i % 4]);
    await page.waitForTimeout(120);
  }
  if (shots) await page.screenshot({ path: `shots/${id}.png` });
  // Pause and resume.
  await page.keyboard.press('Escape');
  check(await page.locator('.pausebox').isVisible(), `${id}: pause menu opens`);
  await page.locator('.pausebox button', { hasText: 'Resume' }).click();
  await page.waitForTimeout(150);
  await page.locator('button', { hasText: 'Pause' }).click();
  await page.locator('.pausebox button', { hasText: 'Quit level' }).click();
  await page.waitForSelector('.tile');
  console.log(`ok   ${id}`);
}

// A short level played to its end: results screen, stars, and a saved best.
await page.addInitScript(() => { window.arcadeSeconds = 2; });
await page.goto(`${url}/#/g/blocks`, { waitUntil: 'domcontentloaded' });
await page.evaluate(() => { window.arcadeSeconds = 2; });
await page.locator('.tile').first().click();
await page.waitForSelector('.result', { timeout: 12000 });
check(await page.locator('.result .final').isVisible(), 'results screen shows a score');
const saved = await page.evaluate(() => localStorage.getItem('backpacker-arcade:v1'));
check(saved && JSON.parse(saved).scores.blocks, 'best score is saved to localStorage');

await browser.close(); server.close();
for (const e of errors) { failures++; console.log('ERROR', e); }
console.log(failures ? `${failures} problems` : `All ${ORDER.length} games opened, played, paused and quit cleanly.`);
process.exit(failures ? 1 : 0);
