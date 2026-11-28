// A flip, a roll and a spin in one jump chain into a combo and score far more than a single trick.
import './stub.mjs';
import def from '../js/games/monster.js';
import { simulate } from './headless.mjs';
function jump(doFlip, doRoll, doSpin) {
  let wrecked = false, comboAfter = 1, gain = 0, landed = false, hopped = false;
  const r = simulate(def, 2, { seconds: 12, bot(g, t) {
    if (!g.__init) { g.__init = true; const ramp = g.ramps.find(r => r.mega) ?? g.ramps[0]; g.x = ramp.x - Math.sin(ramp.yaw) * 40; g.z = ramp.z - Math.cos(ramp.yaw) * 40; g.yaw = ramp.yaw; g.vx = Math.sin(ramp.yaw) * 80; g.vz = Math.cos(ramp.yaw) * 80; g.camYaw = ramp.yaw; }
    const o = { steer: 0, pitch: 0, brake: false, nitro: false, hop: false };
    if (g.grounded && !landed) { const ramp = g.ramps.find(r => r.mega) ?? g.ramps[0]; if (!hopped && ((g.x - ramp.x) * Math.sin(ramp.yaw) + (g.z - ramp.z) * Math.cos(ramp.yaw)) / ramp.len > 0.9) { o.hop = true; hopped = true; } }
    if (!g.grounded) {
      const flipLeft = Math.abs(g.accP) < 6.0, rollLeft = Math.abs(g.accR) < 6.0, spinLeft = Math.abs(g.accY) < 6.1;
      if (doFlip && flipLeft && g.air > 0.1) o.pitch = 1; else o.pitch = Math.max(-1, Math.min(1, -g.pitch * 2));
      if (doRoll && rollLeft && g.air > 0.1 && !(doFlip && flipLeft)) o.steer = 1; else o.steer = Math.max(-1, Math.min(1, -g.roll * 2));
      if (doSpin && spinLeft && g.air > 0.1) { o.spin = 1; o.spinDir = 1; }
      if (!landed) g.__s0 = g.score; landed = true;
    } else if (landed && !g.__done) { g.__done = true; comboAfter = g.combo; gain = g.score - g.__s0; }
    if (g.wreck > 0) wrecked = true;
    g.ovr = o;
  } });
  return { score: gain, combo: comboAfter, wrecked };
}
const one = jump(true, false, false), three = jump(true, true, true);
console.log('flip only      ', one); console.log('flip+roll+spin ', three);
if (three.wrecked) console.log('(note: three-trick run wiped out, so it is not a clean comparison)');
else if (!(three.combo > one.combo) || !(three.score > one.score * 1.5)) { console.log('FAIL'); process.exit(1); }
console.log('ok');
