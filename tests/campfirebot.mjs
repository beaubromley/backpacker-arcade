// A drummer bot: echoes every pattern with some timing error. A tight player clears the levels, a sloppy one loses hearts.
import './stub.mjs';
import def from '../js/games/campfire.js';
import { simulate } from './headless.mjs';
for (let i = 0; i < def.levels.length; i++) {
  const lv = def.levels[i];
  const run = (sigma, lazyEvery) => { let n = 0; return simulate(def, i, { seconds: lv.seconds, seed: 4, bot(g) {
    if (g.phase !== 'echo') return;
    for (const e of g.exp) {
      if (e.done || e.planned === undefined && (() => { n++; const r = ((n * 7919 + i * 31) % 1000) / 1000 - 0.5, r2 = ((n * 104729 + 17) % 1000) / 1000 - 0.5; e.planned = e.t + (r + r2) * sigma * 2; e.skip = lazyEvery && n % lazyEvery === 0; return false; })()) continue;
      if (!e.skip && !e.tapped && g.now >= e.planned) { e.tapped = true; g.tap(e.side); }
    }
  } }).g; };
  const tight = run(0.02, 0), medium = run(0.07, 0), sloppy = run(0.14, 3);
  console.log(`${lv.name.padEnd(22)} tight ${String(tight.score).padStart(4)} (round ${tight.round}/${lv.rounds}, hearts ${tight.hearts})  medium ${String(medium.score).padStart(4)} (round ${medium.round}, hearts ${medium.hearts})  sloppy ${String(sloppy.score).padStart(4)} (round ${sloppy.round}, hearts ${sloppy.hearts})  stars ${lv.stars}`);
}
