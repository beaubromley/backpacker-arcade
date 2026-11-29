// Polish Parlor and Cupcake Cafe: a bot does every job on the order card, then an idle bot does nothing.
import './stub.mjs';
import nails from '../js/games/nails.js';
import cakes from '../js/games/cupcakes.js';
import { simulate } from './headless.mjs';
import { STEP } from '../js/engine.js';

const tick = (g, s) => { for (let k = 0; k < s / STEP; k++) { g.now += STEP; g.update(STEP, g.now); } };
const drag = (g, pts, s = 0.01) => { g.down(pts[0][0], pts[0][1]); for (const [x, y] of pts) { g.pos.x = x; g.pos.y = y; g.move(x, y); g.pos.x = x; g.pos.y = y; tick(g, s); } g.up(); };
const sweep = (x0, x1, y0, y1, dy = 6) => { const o = []; let f = 0; for (let y = y0; y <= y1; y += dy, f ^= 1) for (let k = 0; k <= 10; k++) o.push([x0 + (x1 - x0) * (f ? 1 - k / 10 : k / 10), y]); return o; };
// Snake through the live cells row by row so the bot stays inside the nail or frosting.
const rows = (g, i) => { const by = {}; for (const k of g.live[i]) { const [x, y] = g.cellPos(i, k); (by[y.toFixed(1)] ??= []).push(x); } return Object.keys(by).map(Number).sort((a, b) => a - b).flatMap((y, r) => { const xs = by[y.toFixed(1)].sort((a, b) => a - b); const a = [[xs[0], y], [xs[xs.length - 1], y]]; return r % 2 ? a.reverse() : a; }); };
const pickSw = (g, col) => { const k = (g.swatches ?? g.sw[g.tool]).indexOf(col); g.down(8 + k * 40 + 10, 474 - 30); g.up(); };

function nailBot(g, lv) {
  g.touch = false;
  if (lv.jobs.shape) { g.pick('file'); for (let i = 0; i < 5; i++) { const ys = g.live[i].map(k => g.cellPos(i, k)); const top = ys.reduce((a, b) => (b[1] < a[1] ? b : a)); const xs = ys.map(p => p[0]); for (let r = 0; r < 5; r++) drag(g, [[top[0] - 14, top[1] + 4], [top[0] + 14, top[1] + 4], [top[0] - 14, top[1] + 4]]); void xs; } }
  if (lv.jobs.color) { g.pick('polish'); for (let i = 0; i < 5; i++) { const col = Array.isArray(lv.jobs.color) ? lv.jobs.color[i] : lv.jobs.color; pickSw(g, col); const n = g.cellPos(i, g.live[i][0]); const x0 = n[0] - 1; const top = Math.min(...g.live[i].map(k => g.cellPos(i, k)[1])), bot = Math.max(...g.live[i].map(k => g.cellPos(i, k)[1])), xs = g.live[i].map(k => g.cellPos(i, k)[0]); drag(g, rows(g, i), 0.06); void x0; } }
  if (lv.jobs.gems) { g.pick('gem'); for (let i = 0; i < 5; i++) { for (let q = 0; q < lv.jobs.gems; q++) { const c = g.cellPos(i, g.live[i][Math.floor(g.live[i].length * (0.3 + 0.4 * q))]); g.down(c[0], c[1]); g.up(); } } }
  if (lv.jobs.shine) { g.pick('topcoat'); for (let i = 0; i < 5; i++) { const xs = g.live[i].map(k => g.cellPos(i, k)[0]), ys = g.live[i].map(k => g.cellPos(i, k)[1]); drag(g, rows(g, i), 0.06); } }
}
function cakeBot(g, lv) {
  const n = lv.n;
  if (lv.jobs.batter) { g.pick('batter'); for (let i = 0; i < n; i++) { pickSw(g, lv.jobs.batter[i]); g.down(g.geo[i].x, g.geo[i].top - 10); tick(g, 1.2); g.up(); } }
  if (lv.jobs.frost) { g.pick('frost'); for (let i = 0; i < n; i++) { pickSw(g, lv.jobs.frost[i]); const xs = g.live[i].map(k => g.cellPos(i, k)[0]), ys = g.live[i].map(k => g.cellPos(i, k)[1]); drag(g, rows(g, i), 0.06); } }
  if (lv.jobs.sprinkles) { g.pick('sprinkle'); for (let i = 0; i < n; i++) { const c = g.geo[i]; drag(g, sweep(c.x - 24, c.x + 24, c.top - 28, c.top - 6, 5).concat(sweep(c.x + 24, c.x - 24, c.top - 28, c.top - 6, 4))); } }
  if (lv.jobs.topper) { g.pick('topper'); for (let i = 0; i < n; i++) { g.down(g.geo[i].x, g.geo[i].top - 26); g.up(); } }
}
for (const [def, bot] of [[nails, nailBot], [cakes, cakeBot]]) for (let i = 0; i < def.levels.length; i++) {
  const lv = def.levels[i], jobs = Object.keys(lv.jobs);
  const r = simulate(def, i, { seconds: 100, bot(g) { if (g.__d) return; g.__d = true; bot(g, lv); tick(g, 0.3); g.end(true); } }), g = r.g;
  const m = Object.fromEntries(jobs.map(j => [j, g.measure(j).toFixed(2)])), idle = simulate(def, i, { seconds: 5, bot() {} });
  if (process.env.SMUDGE && g.smudges?.length) console.log('  smudges at', g.smudges.map(s => s.x.toFixed(0) + ',' + s.y.toFixed(0)).join(' '));
  console.log(`${def.id} ${lv.name.padEnd(16)} bot ${String(g.score).padStart(4)} smudges ${g.smudgeN ?? g.splatN} jobs ${JSON.stringify(m)} idle ${idle.g.score} stars ${lv.stars}`);
}
