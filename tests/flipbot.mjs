// A trampoline bot: pumps right as it lands, then holds the flip long enough for N turns and lets go for the landing.
import './stub.mjs';
import def from '../js/games/flip.js';
import { simulate } from './headless.mjs';
const TAU = Math.PI * 2;
const mode = process.argv[2] ?? 'one', up = process.argv.includes('maxed') ? { legs: 5, spin: 5 } : {};
for (let i = 0; i < def.levels.length; i++) {
  const lv = def.levels[i];
  const r = simulate(def, i, { seconds: 70, up, bot(g) {
    if (g.onMat && g.matT < 0.015 && mode !== 'nopump') g.bendDown('bot'); if (g.onMat && g.matT >= 0.28 * 0.56 && g.bend) g.bendUp('bot');
    // flip once the bounce is big enough: hold until the turn will finish on its own (letting go still spins about w/7 more), then land
    const potential = g.h + Math.max(0, g.vy) ** 2 / 3000, target = mode === 'double' && potential > 300 ? 2 : 1;
    if (!g.onMat && g.h > 8 && mode !== 'noflip') g.holding = potential > 150 && TAU * target - g.rot - g.w / 7 > 0.05; else g.holding = false;
  } });
  const g = r.g;
  console.log(`${lv.name.padEnd(16)} score ${String(g.score).padStart(5)}  flips ${g.flips}  jumps ${g.jump}  stars ${lv.stars}`);
}
