// A curved swipe bends the ball: a straight shot at the middle hits the wall, but the same target curled around it does not.
import './stub.mjs';
import def from '../js/games/penalty.js';
import { simulate } from './headless.mjs';
const level = 2; // Cup Quarter Final has a three-man wall
function shoot(curve) {
  const texts = [];
  const r = simulate(def, level, { seconds: 8, seed: 3, bot(g) {
    if (g.state === 'aim' && !g.ball && g.now > 0.3 && !g.__shot) {
      g.__shot = true; g.down(180, 440);
      if (curve) { g.move(160, 420); g.move(150, 405); g.move(160, 390); g.move(180, 380); } else { g.move(180, 420); g.move(180, 400); g.move(180, 380); }
      g.up(180, 380, { x: 180, y: 440 });
    }
    if (g.state === 'after' && !texts.length) texts.push(g.banner + ` | bend ${Math.round(g.ball.bend)}`);
  } });
  return texts[0];
}
const straight = shoot(false), curled = shoot(true);
console.log('straight:', straight); console.log('curled:  ', curled);
if (!straight.includes('bend 0')) { console.log('FAIL: a straight swipe should not bend'); process.exit(1); }
if (!/bend -?[1-9]\d+/.test(curled)) { console.log('FAIL: a curved swipe should bend'); process.exit(1); }
if (!straight.startsWith('Blocked')) { console.log('FAIL: the straight low shot should hit the wall'); process.exit(1); }
if (curled.startsWith('Blocked')) { console.log('FAIL: the curled shot should clear the wall'); process.exit(1); }
console.log('ok');
