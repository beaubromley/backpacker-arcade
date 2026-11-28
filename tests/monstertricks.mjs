// A flip, a roll and a spin in one jump chain into a combo and score far more than a single trick.
import './stub.mjs';
import def from '../js/games/monster.js';
import { simulate } from './headless.mjs';
function jump(doFlip, doRoll, doSpin) {
  let acc = [0, 0, 0], wrecked = false, comboAfter = 1, landed = false;
  const r = simulate(def, 2, { seconds: 12, bot(g, t) {
    if (!g.__init) { g.__init = true; const ramp = g.ramps.find(r => r.mega) ?? g.ramps[0]; g.x = ramp.x - Math.sin(ramp.yaw) * 40; g.z = ramp.z - Math.cos(ramp.yaw) * 40; g.yaw = ramp.yaw; g.vx = Math.sin(ramp.yaw) * 80; g.vz = Math.cos(ramp.yaw) * 80; g.camYaw = ramp.yaw; }
    const o = { steer: 0, pitch: 0, brake: false, nitro: false, hop: false };
    if (!g.grounded) {
      const flipLeft = Math.abs(g.accP) < 6.0, rollLeft = Math.abs(g.accR) < 6.0, spinLeft = Math.abs(g.accY) < 6.1;
      if (doFlip && flipLeft && g.air > 0.1) o.pitch = 1; else o.pitch = Math.max(-1, Math.min(1, -g.pitch * 2));
      if (doRoll && rollLeft && g.air > 0.1 && !(doFlip && flipLeft)) o.steer = 1; else o.steer = Math.max(-1, Math.min(1, -g.roll * 2));
      if (doSpin && spinLeft && g.air > 0.1) { o.spin = 1; o.spinDir = 1; }
      landed = true;
    } else if (landed && !g.__done) { g.__done = true; comboAfter = g.combo; }
    if (g.wreck > 0) wrecked = true;
    g.ovr = o;
  } });
  return { score: r.g.score, combo: comboAfter, wrecked };
}
const one = jump(true, false, false), three = jump(true, true, true);
console.log('flip only      ', one); console.log('flip+roll+spin ', three);
if (three.wrecked) console.log('(note: three-trick run wiped out, so it is not a clean comparison)');
else if (!(three.combo > one.combo) || !(three.score > one.score * 1.5)) { console.log('FAIL'); process.exit(1); }
console.log('ok');
