// An autopilot for Sky Glider: hold altitude near a target by pulsing the nose, boost when slow and fuelled.
import './stub.mjs';
import def from '../js/games/glider.js';
import { simulate } from './headless.mjs';
const arg = process.argv[2] ?? 'plain';
for (let i = 0; i < def.levels.length; i++) {
  const lv = def.levels[i];
  const up = arg === 'maxed' ? { engine: 5, wings: 5, tank: 5, launch: 5 } : {};
  const r = simulate(def, i, { seconds: 200, up, bot(g) {
    // aim for 90 above the highest ground ahead
    let ahead = 0; for (let d = 0; d < 500; d += 50) ahead = Math.max(ahead, g.groundAt(g.x + d));
    const target = ahead + 110 + (g.s > 300 ? 40 : 0);
    g.ptr = g.alt < target - 10 ? 1 : g.alt > target + 25 ? 0 : (g.s > 230 ? 1 : 0);
    if (g.s < 180 && g.fuel > 10) g.ptr = g.alt < target ? -1 : g.ptr; // boost when slow (left side)
    if (g.s < 130) g.ptr = 0;
  } });
  const g = r.g;
  console.log(`${lv.name.padEnd(14)} ${g.win ? 'MADE IT' : g.crashed ? 'crash  ' : 'landed '} at ${r.t.toFixed(1)}s  x ${Math.round(g.x)}/${lv.goal}  score ${g.score}  coins ${g.collected}  rings ${g.ringsHit}  stars ${lv.stars}`);
}
