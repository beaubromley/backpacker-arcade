// A session musician: plays every note on time, then a sloppier one who is late on some notes and flat on some bars.
import './stub.mjs';
import def from '../js/games/band.js';
import { simulate } from './headless.mjs';
for (let i = 0; i < def.levels.length; i++) {
  const lv = def.levels[i];
  const run = (late, skipEvery) => simulate(def, i, { seconds: lv.seconds + 2, bot(g) {
    const tt = g.tt();
    if (g.vocals) { const nt = g.notes.find(n => !n.hit && !n.miss && tt >= n.t - 0.1 && tt <= n.t + n.d), st = g.stars.find(s => !s.got && Math.abs(tt - s.t) < 0.25); if (nt) g.pc = g.pitchAt(nt, tt) + (late ? ((Math.floor(nt.t * 7) % 3) - 1) * 0.07 : 0); else g.pc = st && !late ? st.p : 0.5; return; }
    for (const n of g.notes) { if (n.hit || n.miss) continue; const k = skipEvery > 0 && g.notes.indexOf(n) % skipEvery === skipEvery - 1; if (!k && tt >= n.t + late) g.press(n.lane); }
    
  } }).g;
  const a = run(0, 0), b = run(0.06, 4);
  // Two thumbs: never more than two notes at the same moment.
  let most = 0; for (const x of a.notes) most = Math.max(most, a.notes.filter(y => Math.abs(y.t - x.t) < 0.05).length);
  if (most > 2) { console.log(`FAIL: ${lv.name} has ${most} notes at once`); process.exitCode = 1; }
  console.log(`${lv.name.padEnd(20)} ${lv.mode.padEnd(7)} notes ${String(a.notes.length).padStart(3)}  perfect ${String(a.score).padStart(6)}  sloppy ${String(b.score).padStart(6)}${b.failed ? " (FAILED)" : ""} ${a.failed ? "PERFECT-RUN-FAILED " : ""}  stars ${lv.stars}  seconds ${lv.seconds}`);
}
