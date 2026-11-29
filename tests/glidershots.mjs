// Dev helper: node tests/glidershots.mjs <outDir>. Flies each place's route with the autopilot and saves a few pictures.
import { createRequire } from 'node:module';
import { serve } from '../scripts/serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] ?? '/tmp/sh', only = process.argv[3] ? Number(process.argv[3]) : -1, ringsToShot = (process.argv[4] ?? '0,3,6').split(',').map(Number);
const server = await serve(0), url = `http://localhost:${server.address().port}`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 420, height: 800 }, deviceScaleFactor: 1 });
page.on('pageerror', e => console.log('PAGE ERROR', e.message));
await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
await page.addInitScript(() => { window.arcadeDebug = g => { window.__g = g; }; });
for (let lvl = 0; lvl < 10; lvl++) {
  if (only >= 0 && lvl !== only) continue;
  await page.goto('about:blank'); await page.goto(url + '/?unlock#/g/glider', { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(500);
  await page.locator('.tile').nth(lvl).click(); await page.waitForTimeout(3600);
  for (const k of ringsToShot) {
    await page.evaluate(k => { const g = window.__g, r = g.rings[k], p = k ? g.rings[k - 1] : { x: g.x, z: g.z }; const dx = r.x - p.x, dz = r.z - p.z, l = Math.hypot(dx, dz) || 1; g.next = k; g.yaw = g.camYaw = Math.atan2(dx, dz); g.x = r.x - dx / l * 420; g.z = r.z - dz / l * 420; g.y = r.y + 25; g.pitch = 0; g.roll = 0; g.speed = 250; g.stick = null; }, k);
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${out}/gl-${lvl}-${k}.png` });
  }
}
await browser.close(); server.close();
