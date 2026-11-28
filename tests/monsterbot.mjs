// A simple driver: gas always, level the truck in the air, then print how far it got.
import './stub.mjs';
import def from '../js/games/monster.js';
import { simulate } from './headless.mjs';
const arg = process.argv[2] ?? 'plain';
for (let i = 0; i < def.levels.length; i++) {
  const lv = def.levels[i];
  const up = arg === 'maxed' ? { engine: 5, tires: 5, shocks: 5 } : {};
  const r = simulate(def, i, { seconds: lv.seconds, up, bot(g) {
    const air = !g.contact[0] && !g.contact[1];
    g.ptr = 1;
    if (air && g.air > 0.1) g.ptr = g.a > 0.25 ? 1 : g.a < -0.25 ? -1 : 1;
    if (air && g.air > 0.1 && Math.abs(g.a) <= 0.25) g.ptr = g.a > 0 ? 1 : -1;
  } });
  const g = r.g;
  console.log(`${lv.name.padEnd(18)} ${g.win ? 'FINISH' : g.crashed ? 'crash ' : 'time  '} at ${r.t.toFixed(1)}s  x ${Math.round(g.x)}/${lv.length}  score ${g.score}  cars ${g.crushed}  flips ${g.flips}  stars ${lv.stars}`);
}
