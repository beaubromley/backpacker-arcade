// Bots for Bubble Burst, Lamp Lights and Beat Rail.
import './stub.mjs';
import bubbles from '../js/games/bubbles.js';
import lamps from '../js/games/lamps.js';
import beat from '../js/games/beat.js';
import { simulate } from './headless.mjs';
const only = process.argv[2];
if (!only || only === 'bubbles') bubbles.levels.forEach((lv, i) => {
  const rs = [1, 2].map(seed => simulate(bubbles, i, { seconds: lv.seconds, seed, bot(g) {
    if (g.shot || g.fall.length > 6) return;
    let best = null, bs = -Infinity;
    for (let a = -Math.PI + 0.2; a < -0.2; a += 0.035) {
      const tr = g.trace(a); if (!tr.cell) continue;
      g.grid.set(g.key(tr.cell.r, tr.cell.c), { r: tr.cell.r, c: tr.cell.c, k: g.cur });
      let size = g.cluster(tr.cell.r, tr.cell.c, g.cur).length;
      g.grid.delete(g.key(tr.cell.r, tr.cell.c));
      const score = size >= 3 ? size * 10 - tr.cell.r : -tr.cell.r * 0.2 - Math.abs(a + Math.PI / 2);
      if (score > bs) { bs = score; best = a; }
    }
    if (best !== null) { g.angle = best; g.fire(); }
  } }).g);
  console.log(`bubbles  ${lv.name.padEnd(14)} ${rs.map(g => g.score + (g.win ? 'W' : ' left ' + g.grid.size)).join(' | ').padEnd(40)} stars ${lv.stars}`);
});
if (!only || only === 'lamps') lamps.levels.forEach((lv, i) => {
  const r = simulate(lamps, i, { seconds: lv.seconds, bot(g) { if (g.done) return; const idx = g.sol.findIndex(v => v === 1); if (idx >= 0 && g.now - g.roundStart > 3) g.tap(idx); } }).g;
  console.log(`lamps    ${lv.name.padEnd(14)} perfect-ish ${r.score}  rounds ${r.round}/${lv.rounds}  stars ${lv.stars}`);
});
if (!only || only === 'beat') beat.levels.forEach((lv, i) => {
  const r = simulate(beat, i, { seconds: lv.seconds + 3, bot(g) { for (const n of g.notes) if (!n.hit && !n.miss && g.now - n.t >= 0.0) g.press(n.lane); } }).g;
  const sloppy = simulate(beat, i, { seconds: lv.seconds + 3, bot(g) { for (const n of g.notes) if (!n.hit && !n.miss && g.now - n.t >= 0.08 && (n.t * 1000 | 0) % 5) g.press(n.lane); } }).g;
  console.log(`beat     ${lv.name.padEnd(14)} perfect ${r.score}  notes ${r.notes.length}  sloppy ${sloppy.score}  stars ${lv.stars}`);
});
