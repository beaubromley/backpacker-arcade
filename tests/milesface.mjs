// Dev helper: node tests/milesface.mjs <out.png>. Draws Miles close up from the front, side and back.
import { createRequire } from 'node:module';
import { serve } from '../scripts/serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] ?? '/tmp/sh/miles-face.png', pose = process.argv[3] ? JSON.parse(process.argv[3]) : {};
const server = await serve(0), url = `http://localhost:${server.address().port}`;
const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: 1080, height: 520 }, deviceScaleFactor: 1 });
page.on('pageerror', e => console.log('ERR', e.message)); page.on('console', m => m.type() === 'error' && console.log(m.text()));
await page.route(/fonts\./, r => r.abort());
await page.goto(url + '/'); await page.waitForTimeout(300);
await page.evaluate(async ({ pose }) => {
  const M = await import('/js/miles-models.js'), D = await import('/js/mini3d.js');
  document.body.innerHTML = ''; document.body.style.background = '#9ec9e8';
  const views = [[0, 'front', 0], [Math.PI / 2, 'side', 0], [Math.PI, 'back', 0]];
  for (const [yaw] of views) {
    const cv = document.createElement('canvas'); cv.width = 360; cv.height = 520; cv.style.cssText = 'display:inline-block;background:#9ec9e8'; document.body.append(cv);
    const c = cv.getContext('2d'); c.fillStyle = '#b8dcf0'; c.fillRect(0, 0, 360, 520);
    const K = 10, d = Number(pose.d ?? 6.5) * K, tx = 0, ty = (pose.ty ?? 5.0) * K, tz = 0, ang = yaw; // camera orbit around the head, looking at it
    D.setCam(tx + Math.sin(ang) * d, ty + 0.2 * K, tz + Math.cos(ang) * d, ang + Math.PI, -0.07); D.cam.fog = [158, 201, 232]; D.cam.near = 900; D.cam.far = 3000;
    const parts = M.boyParts({ t: 0.3, ...pose }).map(p => ({ ...p, f: p.f.map(f => f.map(v => v.map(x => x * K))) }));
    M.drawParts(c, parts, { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 });
  }
}, { pose });
await page.screenshot({ path: out }); await browser.close(); server.close();
