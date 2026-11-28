// Crooked landings bounce and rock instead of instantly wiping out: small misses are saved, big ones end upside down, and the
// truck rights itself afterwards.
import './stub.mjs';
import def from '../js/games/monster.js';
import { simulate } from './headless.mjs';
function land(axis, err, rate = 0, assist = false) {
  let bounces = 0, phase = '', time = 0, out = 'none', t0 = null, rightedAt = null, score0 = 0;
  const r = simulate(def, 0, { seconds: 14, bot(g, t) {
    if (!g.__i) { g.__i = 1; g.x = 0; g.z = 0; g.y = 14; g.vy = -4; g.vx = 0; g.vz = 50; g.yaw = 0; g.grounded = false; g.air = 1.5; g[axis] = err; g.lastWp = axis === 'pitch' ? rate : 0; g.lastWr = axis === 'roll' ? rate : 0; g.score0 = g.score; }
    if (g.tumble) { t0 ??= t; bounces = g.tumble.bounces; phase = g.tumble.phase; }
    if (t0 !== null && !g.tumble && g.grounded && out === 'none') { out = phase === 'right' ? 'righted' : 'landed'; time = t - t0; }
    const fix = assist && g.tumble && g.tumble.phase === 'bounce' ? Math.max(-1, Math.min(1, -Math.sin(g[axis]) * 3)) : 0;
    g.ovr = { steer: axis === 'roll' ? fix : 0, pitch: axis === 'pitch' ? fix : 0, brake: false, nitro: false, hop: false };
  } });
  return `${out} after ${time.toFixed(1)}s, ${bounces} bounces, ${t0 === null ? 'clean landing' : phase}`;
}
let bad = 0;
for (const axis of ['pitch', 'roll']) for (const err of [0.2, 0.5, 0.9, 1.3, 1.8, 2.4, 3.0]) {
  const res = land(axis, err); console.log(axis.padEnd(5), err.toFixed(1), res);
}
console.log('--- still spinning at 5 rad/s when it touched down');
for (const err of [0.5, 1.5, 3.0]) console.log('pitch', err.toFixed(1), land('pitch', err, 5));
const big = land('roll', 3.0), small = land('pitch', 0.5);
if (!small.startsWith('landed') && !small.includes('clean')) { console.log('FAIL: a small miss should be saved'); bad++; }
if (!big.startsWith('righted')) { console.log('FAIL: landing upside down should end with the truck righting itself'); bad++; }
const saved = land('roll', 3.0, 0, true), unsaved = land('roll', 3.0);
console.log('roll 3.0 unaided:', unsaved, '| steering it:', saved);
if (!saved.startsWith('landed')) { console.log('FAIL: steering during the bounce should be able to save a bad landing'); bad++; }
console.log(bad ? 'FAILED' : 'ok'); process.exit(bad ? 1 : 0);
