// An autopilot for Sky Glider: steer at the next ring, climb or dive to its height, boost when lined up.
import './stub.mjs';
import def from '../js/games/glider.js';
import { simulate } from './headless.mjs';
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const only = process.argv[2] ? Number(process.argv[2]) : -1;
for (let i = 0; i < def.levels.length; i++) {
  if (only >= 0 && i !== only) continue;
  const lv = def.levels[i];
  const r = simulate(def, i, { seconds: 200, bot(g) {
    const ring = g.rings[g.next]; if (!ring) { g.ai = { ax: 0, ay: 0, boost: false }; return; }
    const dx = ring.x - g.x, dz = ring.z - g.z, dy = ring.y - g.y, h = Math.hypot(dx, dz), err = wrap(Math.atan2(dx, dz) - g.yaw);
    const ground = g.w.groundAt(g.x + Math.sin(g.yaw) * 250, g.z + Math.cos(g.yaw) * 250) + 40, wantY = Math.max(ring.y, ground);
    g.ai = { ax: Math.max(-1, Math.min(1, err * 2.5)), ay: Math.max(-1, Math.min(1, Math.atan2(wantY - g.y, Math.max(h, 80)) / 0.62 * 1.4)), boost: Math.abs(err) < 0.2 && g.fuel > 40 };
  } });
  const g = r.g;
  console.log(`${lv.name.padEnd(16)} ${g.win ? 'CLEAR ' : 'time  '} ${r.t.toFixed(0).padStart(3)}s/${lv.seconds} rings ${g.got}/${g.rings.length} bullseyes ${g.bull} coins ${g.coinN}/${g.coins.length} bumps ${g.bumps} score ${Math.round(g.score)} stars ${lv.stars}`);
}
