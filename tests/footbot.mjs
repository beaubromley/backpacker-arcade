// A quarterback bot: throws to the most open receiver once somebody has separation, then runs straight upfield.
import './stub.mjs';
import def from '../js/games/football.js';
import { simulate } from './headless.mjs';
for (let i = 0; i < def.levels.length; i++) {
  const lv = def.levels[i];
  const r = simulate(def, i, { seconds: lv.seconds, seed: 5, bot(g, t) {
    if (g.phase === 'play' && g.playTime > 0.9) {
      const best = [...g.rec].sort((a, b) => b.open - a.open)[0];
      if (best.open > 34 || g.playTime > level2(lv) - 0.3) g.throwTo(best);
    }
    if (g.phase === 'run') {
      // Weave away from the nearest tackler ahead, and spin or stiff arm when one gets close.
      const rn = g.runner; let near = null, nd = 1e9;
      for (const d of g.def) { if (d.stun > 0) continue; const dd = Math.hypot(d.x - rn.x, d.y - rn.y); if (dd < nd && (d.y > rn.y - 25)) { nd = dd; near = d; } }
      g.dirOvr = near && nd < 90 ? (near.x >= rn.x ? -1 : 1) : (rn.x < 70 ? 1 : rn.x > 290 ? -1 : 0);
      if (near && nd < 24 && process.argv.includes('--moves')) { if (near.y >= rn.y - 6 && g.now - g.armAt > 1.2) g.stiffArm(); else g.spin(); }
      if (near && nd < 40 && process.argv.includes('--moves')) g.spin();
    }
  } });
  const g = r.g;
  console.log(`${lv.name.padEnd(22)} score ${String(g.score).padStart(4)}  TD ${g.tds}  yards ${g.yards}  comp ${g.comp}  picks ${g.picks}  sacks ${g.sacks}  tackled ${g.tackles}  juked ${g.juked}  shoved ${g.shoved}  firsts ${g.firsts}  stars ${lv.stars}`);
}
function level2(lv) { return lv.rushAt; }
