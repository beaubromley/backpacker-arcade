// A hungry bot: runs from anything much bigger, hunts the nearest thing it can eat, and eats berries on the way.
import './stub.mjs';
import def from '../js/games/dinner.js';
import { simulate } from './headless.mjs';
for (let i = 0; i < def.levels.length; i++) {
  const lv = def.levels[i];
  const rs = [1, 2, 3, 4, 5].map(seed => simulate(def, i, { seconds: lv.seconds, seed, bot(g) {
    const p = g.p; let flee = null, fd = 1e9, prey = null, pd = 1e9;
    for (const d of g.ais) { if (d.eatenBy) continue; const dd = Math.hypot(d.x - p.x, d.y - p.y); if (d.r >= p.r * 1.12 && dd < 190 + d.r * 2 && dd < fd) { fd = dd; flee = d; } if (p.r >= d.r * 1.2 && dd < 420) { const v = d.r / (1 + dd / 160); if (v > (prey ? prey.__v : 0)) { d.__v = v; prey = d; pd = dd; } } }
    let tx, ty; if (flee) { tx = p.x - (flee.x - p.x); ty = p.y - (flee.y - p.y); g.pad.clear(); g.pad.add(1); } else { g.pad.clear(); const plant = g.plants.filter(q => !q.got).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; const tgt = prey && pd < 330 ? prey : plant ?? { x: g.W / 2, y: g.W / 2 }; tx = tgt.x; ty = tgt.y; }
    // aim in screen terms: the finger position that points the dino that way
    const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy) || 1; g.aim = { x: 180 + dx / d * 120 * g.cam.z, y: 260 + dy / d * 120 * g.cam.z, id: 0 };
  } }).g);
  console.log(`${lv.name.padEnd(18)} ${rs.map(g => `${g.score}${g.win ? 'W' : ''}(size ${Math.round(g.p.r)}, lives ${g.lives})`).join('  ')}  stars ${lv.stars}`);
}
