// Rough bots for the sports games, to check each can be scored in and to calibrate the stars.
import './stub.mjs';
import bowling from '../js/games/bowling.js';
import penalty from '../js/games/penalty.js';
import puck from '../js/games/puck.js';
import { simulate } from './headless.mjs';
const only = process.argv[2];
function run(def, make) { def.levels.forEach((lv, i) => { const rs = [1, 2, 3].map(seed => simulate(def, i, { seconds: lv.seconds, seed, bot: make(lv, seed) }).g.score); console.log(`${def.id.padEnd(8)} ${lv.name.padEnd(20)} scores ${rs.join(', ').padEnd(16)} stars ${lv.stars}`); }); }
if (!only || only === 'bowling') run(bowling, (lv, seed) => { let n = 0; return g => { if (g.state === 'aim' && !g.ball && g.now > 0.2) { const jit = ((n++ * 7919 + seed * 31) % 21 - 10); g.down(180 + jit * 0.8, 440); g.up(180 + jit * 1.2 + (seed === 2 ? 4 : 0), 340, { x: 180 + jit * 0.8, y: 440 }); } }; });
if (!only || only === 'penalty') run(penalty, (lv, seed) => { let n = 0; return g => { if (g.state === 'aim' && !g.ball) { const corner = (n++ % 2 ? 1 : -1); g.down(180, 440); g.up(180 + corner * 40, 440 - 130, { x: 180, y: 440 }); } }; });
if (!only || only === 'puck') run(puck, (lv, seed) => g => { const p = g.puck; g.target = { x: p.x, y: Math.max(300, Math.min(480, p.y + 30)) }; if (p.y < 270) g.target = { x: 180 + (p.x - 180) * 0.4, y: 440 }; });
