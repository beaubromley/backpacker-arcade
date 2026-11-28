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
    if (g.phase === 'run') g.ptrX = g.runner.x + (g.def.reduce((m, d) => d.y > g.runner.y - 5 && Math.abs(d.x - g.runner.x) < 40 ? d : m, null)?.x < g.runner.x ? 40 : -40) * 0.3;
  } });
  const g = r.g;
  console.log(`${lv.name.padEnd(22)} score ${String(g.score).padStart(4)}  TD ${g.tds}  yards ${g.yards}  comp ${g.comp}  picks ${g.picks}  sacks ${g.sacks}  firsts ${g.firsts}  stars ${lv.stars}`);
}
function level2(lv) { return lv.rushAt; }
