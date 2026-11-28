// Dev helper: node tests/shot.mjs <game> [level] [seconds] [outDir]. Plays the level with a scripted mouse and saves screenshots.
import { createRequire } from 'node:module';
import { serve } from '../scripts/serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [id = 'snip', level = '1', wait = '2', out = 'shots'] = process.argv.slice(2);
const server = await serve(0);
const url = `http://localhost:${server.address().port}`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 420, height: 800 }, deviceScaleFactor: 1 });
page.on('console', m => { if (['error', 'warning'].includes(m.type())) console.log('console', m.type(), m.text()); });
page.on('pageerror', e => console.log('PAGE ERROR', e.message));
await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
await page.addInitScript(() => { window.countStep = 60; });
await page.goto(url + '/?unlock#/g/' + id, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}/${id}-page.png`, fullPage: true });
await page.locator('.tile').nth(Number(level) - 1).click();
await page.waitForTimeout(400);
const box = await page.locator('canvas.board').boundingBox();
const at = (x, y) => [box.x + x / 360 * box.width, box.y + y / 520 * box.height];
await page.mouse.move(...at(180, 130));
await page.waitForTimeout(Number(wait) * 1000);
await page.screenshot({ path: `${out}/${id}-play1.png` });
// sweep the mouse across the top of the screen as a rough play
await page.mouse.down();
for (let a = 0; a <= 180; a += 6) { await page.mouse.move(...at(180 + Math.cos(a * Math.PI / 180) * -95, 300 - Math.sin(a * Math.PI / 180) * 105)); await page.waitForTimeout(16); }
await page.mouse.up();
await page.screenshot({ path: `${out}/${id}-play2.png` });
await page.home?.();
await browser.close(); server.close();
