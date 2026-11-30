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
  const scr = pts => pts.map(([x, y]) => g.toS(x, y));
  if (lv.free) {
    // Freestyle: pick each nail, file it, paint it, add a pattern, a gem and a sticker, then tap DONE.
    const tab = k => { g.down(16 + k * 66 + 30, 148); g.up(); tick(g, 0.05); };
    for (let n = 0; n < 5; n++) {
      g.down(180 + (n - 2) * 46, 56); g.up(); tick(g, 1.2);
      tab(0); drag(g, scr([[0, 0]].map(() => { const top = g.live[n].map(k => g.cellPos(n, k)).reduce((a, b) => (b[1] < a[1] ? b : a)); return [top[0] - 20, top[1] + 2]; }).concat([[0, 0]].map(() => { const top = g.live[n].map(k => g.cellPos(n, k)).reduce((a, b) => (b[1] < a[1] ? b : a)); return [top[0] + 20, top[1] + 2]; }))));
      tab(1); g.down(6 + (n % 8) * 43.5 + 20, 480); g.up(); drag(g, scr(rows(g, n)), 0.004);
      tab(2); g.down(50 + (n % 4) * 87, 480); g.up();
      tab(3); g.down(90, 486); g.pos.x = 180; g.pos.y = 250; g.move(180, 250); g.pos.x = 180; g.pos.y = 250; g.up();
      tab(4); g.down(180 - 84, 486); g.pos.x = 180; g.pos.y = 280; g.move(180, 280); g.pos.x = 180; g.pos.y = 280; g.up();
    }
    g.down(290, 396); g.up();
    return;
  }
  for (let n = 0; n < 5 && !g.finished; n++) {
    tick(g, 1.2); // the camera settles on the nail
    let guard = 0;
    while (g.cur === n && !g.finished && guard++ < 60) {
      const s = g.stepName(), cp = k => g.cellPos(n, k), cells = g.live[n].map(cp);
      if (s === 'shape') { const top = cells.reduce((a, b) => (b[1] < a[1] ? b : a)), [x, y] = g.toS(top[0], top[1] + 2); drag(g, [[x - 30, y], [x + 30, y], [x - 30, y], [x + 30, y]]); }
      else if (s === 'color') { if (!g.colorPick) { const k = g.opts[n].indexOf(g.target(n)); g.down(6 + k * 87 + 40, 480); g.up(); } else drag(g, scr(rows(g, n)), 0.004); }
      else if (s === 'dry') { g.down(180, 486); tick(g, 0.64 * g.LAMP_T); g.up(); }
      else if (s === 'pattern') { const k = g.plist(n).findIndex(p => p[0] === g.ptarget(n)[0]); g.down(6 + k * 87 + 40, 480); g.up(); }
      else if (s === 'stickers') { for (let q = 0; q < g.needS; q++) { const x = 180, y = 215 + q * 70; g.down(90, 486); g.pos.x = x; g.pos.y = y; g.move(x, y); g.pos.x = x; g.pos.y = y; g.up(); } }
      else if (s === 'gems') { for (let q = 0; q < g.need; q++) { const x = 180, y = 215 + q * 70; g.down(90, 486); g.pos.x = x; g.pos.y = y; g.move(x, y); g.pos.x = x; g.pos.y = y; g.up(); } }
      else if (s === 'shine') { const cx = cells.reduce((a, p) => a + p[0], 0) / cells.length, cy = cells.reduce((a, p) => a + p[1], 0) / cells.length, [x, y] = g.toS(cx, cy); drag(g, [[x - 30, y], [x + 30, y], [x - 30, y], [x + 30, y], [x - 30, y]]); }
      tick(g, 0.05);
      if (g.ready() && (s === 'shape' || g.measureNail(n) > 0.97)) { g.down(290, 396); g.up(); }
    }
  }
}
// The cupcake bot holds the right spout while its cupcake is under it, a frame at a time.
function cakeFrame(g) {
  g._h ??= new Map(); const want = new Set(), taps = [];
  for (const cp of g.cups) for (const s of g.spouts) {
    if (Math.abs(cp.x - s.x) > 17) continue;
    if (s.kind === 'batter' && s.col === cp.want.batter && cp.fill < 0.96) want.add(s.i);
    if (s.kind === 'frost' && s.col === cp.want.frost && cp.swirl < 0.96) want.add(s.i);
    if (s.kind === 'sprinkles' && cp.want.sprinkles && cp.sprinkles < 0.96) want.add(s.i);
    if (s.kind === 'topper' && cp.want.topper && !cp.topper) taps.push(s.i);
  }
  for (const [k, id] of [...g._h]) if (!want.has(k)) { g.up(0, 0, null, id); g._h.delete(k); }
  for (const k of want) if (!g._h.has(k)) { const id = 100 + k; g._h.set(k, id); g.down(g.spouts[k].x, 300, id); }
  for (const k of taps) { g.down(g.spouts[k].x, 300, 200 + k); g.up(0, 0, null, 200 + k); }
}

for (const [def, bot] of [[nails, nailBot], [cakes, null]]) for (let i = 0; i < def.levels.length; i++) {
  const lv = def.levels[i], jobs = def === nails ? Object.keys(lv.jobs) : [];
  const r = simulate(def, i, { seconds: lv.seconds, bot(g) { if (bot) { if (g.__d) return; g.__d = true; bot(g, lv); tick(g, 0.3); g.end(true); } else cakeFrame(g); } }), g = r.g;
  const m = def === nails ? Object.fromEntries(jobs.map(j => [j, g.measure(j).toFixed(2)])) : { served: `${g.served}/${lv.cups}`, perfect: g.perfect }, idle = simulate(def, i, { seconds: 5, bot() {} });
  console.log(`${def.id} ${lv.name.padEnd(16)} bot ${String(g.score).padStart(4)} smudges ${g.smudgeN ?? g.splatN} jobs ${JSON.stringify(m)} idle ${idle.g.score} stars ${lv.stars}`);
}
