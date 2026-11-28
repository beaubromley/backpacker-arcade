// A reflex bot for Rex Run: jumps rocks and logs, ducks under low flyers, runs through pits by jumping, and leaves high flyers alone.
import './stub.mjs';
import def from '../js/games/rex.js';
import { simulate } from './headless.mjs';
const skill = Number(process.argv[2] ?? 1);
for (let i = 0; i < def.levels.length; i++) {
  const lv = def.levels[i];
  const r = simulate(def, i, { seconds: 140, seed: 3, bot(g) {
    let jump = false, duck = false;
    for (const o of g.obs) {
      const dist = o.x - g.d, v = g.speed;
      if (dist < -60) continue; if (dist > v * 0.6 && o.k !== 'meteor') break; if (dist > 400) break;
      if (o.k === 'rock' || o.k === 'log') { if (dist > 20 && dist < v * 0.2 + 40 * (o.w / 26) / 2 && g.y === 0 && Math.random() < skill) jump = true; }
      else if (o.k === 'pit') { if (dist > -2 && dist < v * 0.1 + 2 && g.y === 0) jump = true; }
      else if (o.k === 'meteor') { if (o.warned && !o.hit && g.now - o.at > 0.82 && Math.abs(o.x - g.d) < 70 && g.y === 0) jump = true; }
      else if (o.k === 'fly' && o.y < 60 && dist > -20 && dist < 150) duck = true;
    }
    g.ptr = duck ? -1 : 0;
    if (jump) { g.wantJump(); } else if (g.y > 0) g.jumpHeld = g.y < 70 && g.vy > 0;
  } });
  const g = r.g;
  console.log(`${lv.name.padEnd(14)} ${g.win ? 'SAFE  ' : 'caught'} at ${r.t.toFixed(1)}s  d ${Math.round(g.d)}/${lv.length}  score ${g.score}  eggs ${g.count}  lead ${Math.round(g.lead)}  stars ${lv.stars}`);
}
