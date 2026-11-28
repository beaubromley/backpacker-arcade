// Searches for a way to sink every hole: random shots, keeping whichever leaves the ball nearest the cup, up to eight strokes.
import './stub.mjs';
import def from '../js/games/putt.js';
import { random } from '../js/kit.js';
import { prep, STEP } from '../js/engine.js';
const only = process.argv[2];
function replay(i, shots) {
  const g = prep(def.make(def.levels[i], random(1), {})); let t = 0;
  for (const [ang, pow] of shots) {
    g.down(180, 260); g.up(180 - Math.cos(ang) * pow * 130, 260 - Math.sin(ang) * pow * 130, { x: 180, y: 260 });
    for (let k = 0; k < 120 * 12 && (g.moving || g.sunk) && !g.finished; k++) { t += STEP; g.now = t; g.update(STEP, t); }
    if (g.finished) break;
  }
  return g;
}
let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
for (let i = 0; i < def.levels.length; i++) {
  if (only && Number(only) !== i + 1) continue;
  const hole = def.levels[i].hole; let shots = [], g;
  for (let stroke = 0; stroke < 8; stroke++) {
    let best = null, bd = 1e9;
    for (let n = 0; n < 500; n++) {
      const cand = [rnd() * Math.PI * 2, 0.15 + rnd() * 0.85], gg = replay(i, [...shots, cand]);
      const d = gg.sunk || gg.finished && gg.win ? -1 : Math.hypot(gg.ball.x - hole.cup[0], gg.ball.y - hole.cup[1]) + (gg.strokes > shots.length + 1 ? 400 : 0);
      if (d < bd) { bd = d; best = cand; if (d < 0) break; }
    }
    shots.push(best); g = replay(i, shots);
    if (g.finished || g.sunk) break;
  }
  console.log(`${def.levels[i].name.padEnd(28)} par ${hole.par}  strokes ${g.strokes}  ${g.sunk || g.win ? 'sunk' : 'NOT SUNK'}  score ${g.calc()}  stars ${def.levels[i].stars}`);
}
