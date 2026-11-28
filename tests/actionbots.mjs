// Simple autopilots for Sky Hopper and Lily Leap, to check the levels can be won and to set the stars.
import './stub.mjs';
import hopper from '../js/games/hopper.js';
import lily from '../js/games/lily.js';
import { simulate } from './headless.mjs';
const only = process.argv[2];
if (!only || only === 'hopper') hopper.levels.forEach((lv, i) => {
  let prevVy = 0, bounceY = 460;
  const r = simulate(hopper, i, { seconds: lv.seconds, bot(g) {
    if (g.vy < 0 && prevVy >= 0) bounceY = g.y; prevVy = g.vy;
    // head for the nearest ledge above the feet that we can reach, avoiding crumbling ones when possible
    let best = null, bd = 1e9;
    const falling = g.vy > 0;
    for (const p of g.plats) {
      if (p.gone) continue;
      if (falling) {
        if (p.y < g.y + 5 || p.y > g.y + 260) continue;
        const tf = (g.vy + Math.sqrt(g.vy * g.vy + 2 * 1250 * (p.y - g.y))) / 1250, dx = Math.abs(p.x + p.w / 2 - g.x);
        if (dx > 300 * tf * 0.8) continue;
        const cost = dx * 0.25 + (p.y - g.y) * 0.9 + (p.k === 'crumble' ? 50 : 0) - (p.k === 'spring' ? 40 : 0);
        if (cost < bd) { bd = cost; best = p; }
      } else if (p.y < g.y - 10 && p.y > g.y - 150) { const d = Math.abs(p.x + p.w / 2 - g.x); if (d < bd) { bd = d; best = p; } }
    }
    if (best && falling) g.tx = best.x + best.w / 2; else if (best) g.tx = g.y > 400 ? g.x : best.x + best.w / 2;
    for (const b of g.bats) if (!b.dead && Math.abs(b.y - g.y) < 70 && Math.abs(b.x - g.x) < 50 && g.vy < 0) g.tx = g.x + (g.x < b.x ? -90 : 90);
  } });
  console.log(`hopper ${lv.name.padEnd(12)} ${r.g.win ? 'SUMMIT' : 'fell  '} at ${r.t.toFixed(1)}s  height ${r.g.meters()}m  score ${r.g.score}  stars ${lv.stars}`);
});
if (!only || only === 'lily') lily.levels.forEach((lv, i) => {
  const deaths = {};
  const r = simulate(lily, i, { seconds: lv.seconds, bot(g) {
    if (!g.__k) { g.__k = true; const k = g.kill.bind(g); g.kill = text => { deaths[text] = (deaths[text] ?? 0) + 1; k(text); }; }
    if (g.hop || g.dead) return;
    const t = g.now + 0.16;
    const ok = (row, x) => {
      if (row < 0) return false; if (row === 0) return g.home.every((h, k) => h || true) && [1, 3, 5, 7].some((p, k) => !g.home[k] && Math.abs(x - (p * 40 + 20)) < 14);
      const l = g.lanes[row]; if (!l) return true;
      if (l.turtles === undefined) return !l.items.some(it => { const cx = it.x + l.dir * l.speed * 0.2; return x > cx - 26 && x < cx + it.w + 26; });
      return l.items.some(it => { const cx = it.x + l.dir * l.speed * 0.16; return x > cx + 10 && x < cx + it.w - 10 && !(l.turtles && Math.sin(t * 0.9 + it.ph) > 0.7); });
    };
    if (g.row === 1) { // line up under a free pad
      const free = [1, 3, 5, 7].filter((p, k) => !g.home[k]).map(p => p * 40 + 20).sort((a, b) => Math.abs(a - g.x) - Math.abs(b - g.x))[0];
      if (Math.abs(free - g.x) < 14 && ok(0, g.x)) return g.hopDir([0, -1]);
      if (free !== undefined && Math.abs(free - g.x) >= 14) { const dir = Math.sign(free - g.x); if (ok(1, g.x + dir * 40)) return g.hopDir([dir, 0]); }
      return;
    }
    if (ok(g.row - 1, g.x)) return g.hopDir([0, -1]);
    for (const dx of [-1, 1]) if (ok(g.row, g.x + dx * 40) && ok(g.row - 1, g.x + dx * 40)) return g.hopDir([dx, 0]);
  } });
  console.log(JSON.stringify(deaths));
  console.log(`lily   ${lv.name.padEnd(12)} ${r.g.win ? 'ALL HOME' : 'ran out '} at ${r.t.toFixed(1)}s  pads ${r.g.home.filter(Boolean).length}/4  lives ${r.g.lives}  score ${r.g.score}  stars ${lv.stars}`);
});
