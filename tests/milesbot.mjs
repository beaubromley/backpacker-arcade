// Drives Miles through every vehicle (they are unlocked at home so they are easy to find) and checks the numbers are sane.
import './stub.mjs';
import def from '../js/games/miles.js';
import { simulate } from './headless.mjs';

const TYPES = def.upgrades.filter(u => u.id !== 'shoes').map(u => u.id);
const kindOf = {}; // read from a made game
{ const g0 = def.make(def.levels[0], () => 0.5, Object.fromEntries(TYPES.map(t => [t, 1]))); for (const v of g0.veh) kindOf[v.type] = v; }
const stick = (g, side, fwd) => { g.stick = { id: 1, x0: 100, y0: 300, x: 100 + side * 46, y: 300 - fwd * 46 }; };
const spot = (g, type) => { const v = g.veh.findLast(q => q.type === type); g.x = v.x + 2; g.z = v.z + 2; g.y = Math.max(g.w.height(g.x, g.z), -2.4); g.lx = g.x; g.lz = g.z; return v; };
let bad = 0;
function run(name, up, setup, drive, seconds, check) {
  const { g } = simulate(def, 0, { seconds, up, bot(g, t) { if (!g._init) { g._init = true; g.top = 0; setup(g); } drive(g, t); g.top = Math.max(g.top, g.speed); } });
  const msg = check(g);
  console.log(`${msg ? 'FAIL' : 'ok  '} ${name.padEnd(20)} dist ${Math.round(g.dist).toString().padStart(6)} ft  top ${Math.round(g.top).toString().padStart(3)}  mode ${g.mode.padEnd(8)} y ${g.y.toFixed(1)}${msg ? '   ' + msg : ''}`);
  if (msg) bad++;
  return g;
}
run('on foot', {}, g => {}, g => stick(g, 0, 1), 10, g => g.dist > 150 && g.dist < 330 ? '' : `expected ~240 ft, got ${g.dist}`);
const all = Object.fromEntries(TYPES.map(t => [t, 1]));
for (const type of TYPES) {
  const { default: _ } = { default: 0 };
  const g0 = def.make(def.levels[0], () => 0.5, { [type]: 1 }), v0 = g0.veh.findLast(q => q.type === type), P = def.upgrades.find(u => u.id === type);
  const water = v0 && g0.w.height(v0.x, v0.z) < -1;
  const isAir = ['plane', 'biplane', 'airliner'].includes(type);
  if (isAir) {
    let up = false;
    run(`${type} take-off`, { [type]: 1 }, g => { spot(g, type); g.x = g.veh.findLast(q => q.type === type).x; g.z = g.veh.findLast(q => q.type === type).z - 2; g.act(); }, (g, t) => { stick(g, 0, t < 30 ? 1 : 0.1); if (!g.onGround) up = true; }, 40, g => g.mode !== type ? 'did not get on' : !up ? 'never took off' : g.y > 15 ? '' : `low: ${g.y}`);
  } else {
    run(type, { [type]: 1 }, g => { spot(g, type); g.act(); }, (g, t) => stick(g, water ? (t % 4 < 2 ? 0.4 : -0.4) : 0, 1), 9, g => g.mode !== type ? 'did not get on' : !Number.isFinite(g.x) ? 'NaN' : g.top > Math.min(30, (def.upgrades ? 1 : 1) * 30) ? '' : `top speed only ${Math.round(g.top)}`);
  }
}
// A walk to the starter bike, then ride it.
run('walk to a bike', {}, g => { g.x = 100; g.z = 280; g.lx = 100; g.lz = 280; g.camYaw = 0; }, (g, t) => { const b = g.veh.find(q => q.type === 'bike'); if (g.mode === 'foot') { const dx = b.x - g.x, dz = b.z - g.z, c = g.camYaw, d = Math.hypot(dx, dz) || 1; stick(g, (dx * Math.cos(c) - dz * Math.sin(c)) / d, (dx * Math.sin(c) + dz * Math.cos(c)) / d); if (d < 14) g.act(); } else stick(g, 0, 1); }, 12, g => g.mode === 'bike' ? '' : 'never got on');
// Everything unlocked at once should still load and draw at every width.
for (const width of [0, 760]) { const { g } = simulate(def, 1, { seconds: 6, up: all, width }); if (!Number.isFinite(g.score)) bad++; }
console.log(bad ? `${bad} problem(s)` : 'all vehicles ok');
process.exitCode = bad ? 1 : 0;
