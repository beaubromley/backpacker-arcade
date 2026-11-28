// Bots for Dodge Arena, Bullseye and Claw Grab, to confirm the games can be scored in and to place the stars.
import './stub.mjs';
import dodge from '../js/games/dodge.js';
import bullseye from '../js/games/bullseye.js';
import claw from '../js/games/claw.js';
import { simulate } from './headless.mjs';
const only = process.argv[2];
if (!only || only === 'dodge') dodge.levels.forEach((lv, i) => {
  const rs = [1, 2, 3].map(seed => simulate(dodge, i, { seconds: lv.seconds, seed, bot(g) {
    let fx = 0, fy = 0; const p = g.p;
    for (const b of g.balls) { const dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy), ahead = (b.vx * dx + b.vy * dy) > 0; if (d < 120 && ahead) { const px = -b.vy, py = b.vx, side = Math.sign(px * dx + py * dy) || 1; fx += (dx / d * 0.6 + px / Math.hypot(px, py) * side) * (120 - d); fy += (dy / d * 0.6 + py / Math.hypot(px, py) * side) * (120 - d); } }
    const wall = Math.hypot(p.x - 180, p.y - 270); fx += (180 - p.x) * 0.2 * (wall / 100); fy += (270 - p.y) * 0.2 * (wall / 100);
    const s = g.pickups[0]; if (s && !(fx || fy) ) { fx += s.x - p.x; fy += s.y - p.y; }
    const m = Math.hypot(fx, fy) || 1; g.tx = p.x + fx / m * 60; g.ty = p.y + fy / m * 60;
  } }).g.score);
  console.log(`dodge    ${lv.name.padEnd(16)} ${rs.join(', ').padEnd(14)} stars ${lv.stars}`);
});
if (!only || only === 'bullseye') bullseye.levels.forEach((lv, i) => {
  const rs = [1, 2, 3].map(seed => simulate(bullseye, i, { seconds: lv.seconds, seed, bot(g) {
    if (g.inFlight || g.fired >= lv.arrows) return;
    g.ptr = { x: 180 + g.tgt - g.windNow * 9, y: 200 };
    if (!g.holding) g.holding = true, g.held = 0; else if (g.held > 1.1) g.release();
  } }).g.score);
  console.log(`bullseye ${lv.name.padEnd(16)} ${rs.join(', ').padEnd(14)} stars ${lv.stars}`);
});
if (!only || only === 'claw') claw.levels.forEach((lv, i) => {
  const rs = [1, 2, 3].map(seed => simulate(claw, i, { seconds: lv.seconds, seed, bot(g) {
    if (g.state !== 'idle') return;
    const top = [...g.prizes].filter(p => !p.got).sort((a, b) => (b.k.v / b.k.r) - (a.k.v / a.k.r) || a.y - b.y)[0];
    if (!top) return; g.tx = top.x; if (Math.abs(g.cx - top.x) < 4) g.dropClaw();
  } }).g.score);
  console.log(`claw     ${lv.name.padEnd(16)} ${rs.join(', ').padEnd(14)} stars ${lv.stars}`);
});
