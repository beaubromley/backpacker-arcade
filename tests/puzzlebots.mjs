// Bots for Deep Sea Haul, Catapult Crush and Block Bash.
import './stub.mjs';
import fishing from '../js/games/fishing.js';
import catapult from '../js/games/catapult.js';
import blocks from '../js/games/blocks.js';
import { random } from '../js/kit.js';
import { prep, STEP } from '../js/engine.js';
import { simulate } from './headless.mjs';
const only = process.argv[2];
if (!only || only === 'fishing') fishing.levels.forEach((lv, i) => {
  const rs = [1, 2, 3].map(seed => simulate(fishing, i, { seconds: lv.seconds, seed, bot(g) {
    const h = g.hook; let best = null, bs = -1;
    for (const f of g.fish) { if (f.caught || f.k.d[0] > lv.depthMax) continue; const d = Math.abs(f.x - h.x) + Math.abs(f.y - h.y) * 0.5; const s = f.k.v / (30 + d); if (s > bs) { bs = s; best = f; } }
    const danger = g.jellies.some(j => Math.hypot(j.x - h.x, j.y - h.y) < 60);
    if (g.hooked.length >= lv.cap || danger || !best) { g.hold = false; if (danger) g.tx = h.x + (h.x > 180 ? 60 : -60); return; }
    g.tx = best.x + best.dir * 20; g.hold = best.y > h.y - 10 && Math.abs(best.x - h.x) < 70;
    if (best.y < h.y - 20) g.hold = false;
  } }).g.score);
  console.log(`fishing  ${lv.name.padEnd(14)} ${rs.join(', ').padEnd(16)} stars ${lv.stars}`);
});
if (!only || only === 'catapult') catapult.levels.forEach((lv, i) => {
  const replay = shots => { const g = prep(catapult.make(lv, random(1), {})); let t = 0; for (const [ang, pow] of shots) { g.down(62, 372); g.move(SX() + Math.cos(ang) * pow, 372 + Math.sin(ang) * pow); g.up(0, 0, { x: 62, y: 372 }); for (let k = 0; k < 120 * 10 && g.ball && !g.finished; k++) { t += STEP; g.now = t; g.update(STEP, t); } for (let k = 0; k < 120 * 2; k++) { t += STEP; g.now = t; g.update(STEP, t); } if (g.finished) break; } return g; };
  function SX() { return 62; }
  let seed = 99; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  let shots = [], g;
  for (let s = 0; s < lv.shots; s++) {
    let best = null, bs = -1;
    for (let n = 0; n < 90; n++) { const cand = [Math.PI + (rnd() - 0.65) * 1.2, 30 + rnd() * 50], gg = replay([...shots, cand]); if (gg.score > bs) { bs = gg.score; best = cand; } }
    shots.push(best); g = replay(shots); if (g.finished) break;
  }
  console.log(`catapult ${lv.name.padEnd(14)} ${g.score} ${g.win ? 'cleared' : 'left ' + g.cells.filter(c => !c.dead && c.ch === 'T').length}  stars ${lv.stars}`);
});
if (!only || only === 'blocks') blocks.levels.forEach((lv, i) => {
  const rs = [1, 2, 3].map(seed => simulate(blocks, i, { seconds: lv.seconds, seed, bot(g) { const b = g.balls.find(b => !b.stuck) ?? g.balls[0]; if (b) g.tx = b.x + (((g.now * 7) % 1) - 0.5) * 30; g.launch(); } }).g);
  console.log(`blocks   ${lv.name.padEnd(14)} ${rs.map(g => g.score + (g.win ? 'W' : '')).join(', ').padEnd(16)} stars ${lv.stars}`);
});
