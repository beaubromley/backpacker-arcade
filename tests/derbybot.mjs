// A batter bot: swings with a bit of timing error. Tighter timing means more home runs; a flailing batter scores little.
import './stub.mjs';
import def from '../js/games/derby.js';
import { simulate } from './headless.mjs';
for (let i = 0; i < def.levels.length; i++) {
  const lv = def.levels[i];
  const run = sigma => { let n = 0; return simulate(def, i, { seconds: lv.seconds, seed: 3, bot(g) {
    const q = g.current(g.now); if (!q || q.swung || q.botAim === 'done') return;
    if (q.botErr === undefined) { n++; const r = ((n * 7919 + i * 31) % 1000) / 1000 - 0.5, r2 = ((n * 104729 + 17) % 1000) / 1000 - 0.5; q.botErr = (r + r2) * sigma * 2; }
    if (g.now >= q.at + q.flight + q.botErr) { g.swing(); q.botAim = 'done'; }
  } }).g; };
  const tight = run(0.02), medium = run(0.05), loose = run(0.12);
  console.log(`${lv.name.padEnd(18)} tight ${String(tight.score).padStart(4)} (${tight.homers} HR)  medium ${String(medium.score).padStart(4)} (${medium.homers} HR)  loose ${String(loose.score).padStart(4)} (${loose.homers} HR)  stars ${lv.stars}`);
}
