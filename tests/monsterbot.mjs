// A stadium driver: heads for ramps and car piles, flips once on each jump, and levels out to land.
import './stub.mjs';
import def from '../js/games/monster.js';
import { simulate } from './headless.mjs';
const TAU = Math.PI * 2, norm = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
const arg = process.argv[2] ?? 'plain';
const up = arg === 'maxed' ? { engine: 5, tires: 5, shocks: 5, nitro: 5 } : {};
for (let i = 0; i < def.levels.length; i++) {
  const lv = def.levels[i];
  let target = null, mode = 'ramp', stuckT = 0, lastX = 0, lastZ = 0, flipDone = false, wrecks = 0, prevWreck = 0;
  const r = simulate(def, i, { seconds: lv.seconds, up, bot(g, t) {
    if (g.wreck > 0 && !prevWreck) wrecks++; prevWreck = g.wreck;
    if (!g.airEvents) g.airEvents = []; if (!g.grounded && !g.__air) { g.__air = true; g.airEvents.push(`t${t.toFixed(0)}`); } if (g.grounded) g.__air = false;
    const o = { steer: 0, pitch: 0, brake: false, nitro: false, hop: false };
    if (!g.grounded) {
      if (!flipDone && g.air > 0.1 && g.y > 4 && Math.abs(g.accP) < TAU * 0.92) o.pitch = 1;
      else { flipDone = true; o.pitch = Math.max(-1, Math.min(1, -norm(g.pitch) * 2)); o.steer = Math.max(-1, Math.min(1, -norm(g.roll) * 2)); }
      g.ovr = o; return;
    }
    flipDone = false;
    // pick something to aim at
    if (!target || Math.hypot(target.x - g.x, target.z - g.z) < 14 || t - (target.t ?? 0) > 12) {
      const pool = mode === 'ramp' ? g.ramps : g.cars.filter(c => c.crushed < 0);
      const sorted = [...pool].sort((a, b) => Math.hypot(a.x - g.x, a.z - g.z) - Math.hypot(b.x - g.x, b.z - g.z));
      const pick = sorted.find(p => Math.hypot(p.x - g.x, p.z - g.z) > 30) ?? sorted[0];
      target = pick ? { x: pick.x, z: pick.z, t, ramp: mode === 'ramp' ? pick : null } : { x: 0, z: 0, t };
      mode = mode === 'ramp' ? 'cars' : 'ramp';
    }
    let tx = target.x, tz = target.z;
    if (target.ramp) { const r = target.ramp; const near = Math.hypot(r.x - g.x, r.z - g.z) < 70; if (!near) { tx = r.x - Math.sin(r.yaw) * 60; tz = r.z - Math.cos(r.yaw) * 60; } else { tx = r.x + Math.sin(r.yaw) * r.len; tz = r.z + Math.cos(r.yaw) * r.len; } }
    const want = Math.atan2(tx - g.x, tz - g.z), err = norm(want - g.yaw);
    if (process.argv.includes('-d') && Math.abs(t - Math.round(t)) < 0.005 && i === 99) console.log(t.toFixed(0), `pos ${g.x.toFixed(0)},${g.z.toFixed(0)} sp ${g.speedNow.toFixed(0)} yaw ${g.yaw.toFixed(2)} target ${tx.toFixed(0)},${tz.toFixed(0)} err ${err.toFixed(2)} mode ${mode}`);
    o.steer = Math.max(-1, Math.min(1, err * 2.2)); o.nitro = Math.abs(err) < 0.2 && g.nitro > 40;
    g.ovr = o;
  } });
  const g = r.g;
  if (process.argv.includes('-v')) console.log('  air events:', g.airEvents?.join(' '));
  console.log(`${lv.name.padEnd(18)} score ${String(g.score).padStart(6)}  cars ${String(g.crushed).padStart(2)}  flips ${g.flips}  wipeouts ${wrecks}  stars ${lv.stars}`);
}
