// A curved swipe bends the ball, and the keeper dives on where it starts out, so a curler can send a keeper the wrong way.
import './stub.mjs';
import def from '../js/games/penalty.js';
import { simulate } from './headless.mjs';
const level = 4, saved = def.levels[level].read; def.levels[level].read = 1; // a keeper who always reads the shot
function shoot(curve) {
  let out = null;
  simulate(def, level, { seconds: 8, seed: 3, bot(g) {
    if (g.state === 'aim' && !g.ball && g.now > 0.3 && !g.__shot) {
      g.__shot = true; g.down(180, 440);
      // Aim at the right side of the goal; the curved version starts out heading left and swings back.
      if (curve) { g.move(150, 400); g.move(140, 340); g.move(190, 290); g.move(280, 250); } else { g.move(200, 400); g.move(225, 340); g.move(255, 290); g.move(280, 250); }
      g.up(280, 250, { x: 180, y: 440 });
    }
    if (g.state === 'kick' && !out) out = { bend: Math.round(g.ball.bend), dir: g.keeper.dir };
  } });
  return out;
}
const straight = shoot(false), curled = shoot(true);
def.levels[level].read = saved;
console.log('straight:', straight, '| curled:', curled);
let bad = 0;
if (straight.bend !== 0) { console.log('FAIL: a straight swipe should not bend'); bad++; }
if (Math.abs(curled.bend) < 40) { console.log('FAIL: a curved swipe should bend'); bad++; }
if (straight.dir !== 1) { console.log('FAIL: the keeper should dive to the right for a straight shot to the right'); bad++; }
if (curled.dir === 1) { console.log('FAIL: a shot that starts out heading left should send the keeper left'); bad++; }
console.log(bad ? 'FAILED' : 'ok'); process.exit(bad ? 1 : 0);
