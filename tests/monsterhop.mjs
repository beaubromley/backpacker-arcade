// Ramp-top hop gives extra air, and a truck spun around in the air lands backwards and keeps driving in reverse.
import './stub.mjs';
import def from '../js/games/monster.js';
import { simulate } from './headless.mjs';
const STEP = 1 / 120;
function jump(hopAt, spin) {
  let peak = 0, hopped = false, hit = null, last = null, backs = 0;
  const r = simulate(def, 2, { seconds: 14, bot(g, t) {
    if (!g.__init) {
      g.__init = true; const ramp = g.ramps.find(r => r.mega) ?? g.ramps[0]; g.__ramp = ramp;
      g.x = ramp.x - Math.sin(ramp.yaw) * 40; g.z = ramp.z - Math.cos(ramp.yaw) * 40; g.yaw = ramp.yaw; g.vx = Math.sin(ramp.yaw) * 80; g.vz = Math.cos(ramp.yaw) * 80; g.camYaw = ramp.yaw;
    }
    const o = { steer: 0, pitch: 0, brake: false, nitro: false, hop: false }, ramp = g.__ramp;
    if (g.grounded) {
      const u = ((g.x - ramp.x) * Math.sin(ramp.yaw) + (g.z - ramp.z) * Math.cos(ramp.yaw)) / ramp.len;
      if (hopAt && !hopped && u > hopAt) { o.hop = true; hopped = true; }
    } else {
      peak = Math.max(peak, g.y);
      if (spin && g.__spun === undefined) g.__spun = 0;
      if (spin && g.__spun < Math.PI) { o.spin = 1; o.spinDir = 1; g.__spun += 4.2 * STEP; }
      else { o.pitch = Math.max(-1, Math.min(1, -g.pitch * 2)); o.steer = Math.max(-1, Math.min(1, -g.roll * 2)); }
    }
    if (g.rev) backs++;
    g.ovr = o;
  } });
  return { peak, backs, rev: r.g.rev, wrecks: r.g.wreck, text: r.g.score };
}
const plain = jump(0, false), pop = jump(0.9, false), back = jump(0, true);
console.log('plain  peak', plain.peak.toFixed(1)); console.log('hop top peak', pop.peak.toFixed(1)); console.log('spin   frames in reverse', back.backs, 'score', back.text);
if (!(pop.peak > plain.peak + 10)) { console.log('FAIL: hop at the top did not add air'); process.exit(1); }
if (!(back.backs > 60)) { console.log('FAIL: no reverse after a backwards landing'); process.exit(1); }
console.log('ok');
