// A session musician: plays every note on time, then a sloppier one who is late on some notes and flat on some bars.
import './stub.mjs';
import def from '../js/games/band.js';
import { simulate } from './headless.mjs';
for (let i = 0; i < def.levels.length; i++) {
  const lv = def.levels[i];
  const run = (late, skipEvery) => simulate(def, i, { seconds: lv.seconds + 2, bot(g) {
    const tt = g.tt();
    if (g.vocals) { const nt = g.notes.find(n => !n.hit && !n.miss && tt >= n.t - 0.1 && tt <= n.t + n.d); if (nt) g.pc = nt.p + (late ? ((Math.floor(nt.t * 7) % 3) - 1) * 0.07 : 0); else g.pc = 0.5; return; }
    for (const n of g.notes) { if (n.hit || n.miss) continue; const k = Math.floor(n.t * 100) % skipEvery === 0 && skipEvery > 0; if (!k && tt >= n.t + late) g.press(n.lane); }
    if (g.od >= 1) g.overdrive();
  } }).g;
  const a = run(0, 0), b = run(0.06, 4);
  console.log(`${lv.name.padEnd(20)} ${lv.mode.padEnd(7)} notes ${String(a.notes.length).padStart(3)}  perfect ${String(a.score).padStart(6)}  sloppy ${String(b.score).padStart(6)}  stars ${lv.stars}  seconds ${lv.seconds}`);
}
