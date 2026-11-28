// Checks Snip Shop can be finished well: a bot does every job on each order card, then another bot does nothing at all.
import './stub.mjs';
import def from '../js/games/snip.js';
import { simulate } from './headless.mjs';
import { STEP } from '../js/engine.js';

function work(g, tool, points, seconds) {
  g.pick(tool); g.using = true;
  for (const [x, y] of points) { g.pos.x = x; g.pos.y = y; for (let k = 0; k < seconds / STEP; k++) { g.now += STEP; g.update(STEP, g.now); } }
  g.using = false;
}
const everywhere = (g, step = 6) => { const out = []; for (let i = 0; i < g.len.length; i += 3) for (let j = 8; j * 4 < g.len[i]; j += step) out.push(g.pt(i, j)); return out; };

for (let i = 0; i < def.levels.length; i++) {
  const lv = def.levels[i], jobs = Object.keys(lv.jobs);
  const done = simulate(def, i, { seconds: 100, bot(g) {
    if (g.__done) return; g.__done = true;
    if (jobs.includes('wash')) { work(g, 'shampoo', everywhere(g, 8), 0.14); work(g, 'sprayer', everywhere(g, 8), 0.14); }
    if (jobs.includes('brush')) { g.pick('brush'); g.down(60, 200); for (let p = 0; p < 12; p++) { g.now += 0.05; g.move(p % 2 ? 80 : 280, 200 + (p % 5) * 60); } g.up(); }
    if (jobs.includes('cut') || jobs.includes('beard') || jobs.includes('brows')) { g.pick('scissors'); for (const run of g.guide()) { g.now += 0.5; g.down(run[0][0], run[0][1]); for (let k = 1; k < run.length; k++) { g.now += 0.01; g.move(run[k][0], run[k][1]); } g.up(); } }
    if (jobs.includes('dye')) { g.dye = lv.jobs.dye; work(g, 'dye', everywhere(g, 4), 0.12); }
    if (jobs.includes('undye')) { for (let k = 0; k < 14; k++) { g.now += STEP; g.update(STEP, g.now); } if (process.argv.includes('-d')) console.log('before redye: dye', g.measure('dye').toFixed(2), 'done', JSON.stringify(g.done)); g.dye = lv.hair; work(g, 'dye', everywhere(g, 4), 0.12); if (process.argv.includes('-d')) console.log('after redye: undye', g.measure('undye').toFixed(2), 'col0', g.col[0].map(Math.round), 'orig0', g.orig[0], 'dye', g.dye); }
    if (jobs.includes('curl')) { work(g, 'sprayer', everywhere(g, 10), 0.08); work(g, 'curlers', everywhere(g, 10), 0.14); }
    if (jobs.includes('dry')) work(g, 'dryer', everywhere(g, 12), 0.15);
    if (jobs.includes('nose')) { g.pick('scissors'); g.using = true; for (let k = 0; k < g.len.length; k++) if (g.S[k].kind === 'nose') { const p = g.pt(k, 4); g.now += 0.01; g.stroke(p[0], p[1], 0); } g.using = false; }
    if (jobs.includes('ears') || jobs.includes('shave')) { g.pick('razor'); g.using = true; for (let k = 0; k < g.len.length; k++) if (g.S[k].buzzy) { const p = g.pt(k, 6); g.now += 0.01; g.stroke(p[0], p[1], 0); } g.using = false; }
    if (jobs.includes('buzz')) { g.pick('clippers'); g.using = true; for (let k = 0; k < g.len.length; k++) { const p = g.pt(k, 10); g.now += 0.01; g.stroke(p[0], p[1], 0); } g.using = false; }
    if (lv.free) { g.pick('scissors'); for (const run of [[[100, 330], [160, 330], [220, 330]], [[120, 300], [240, 300]]]) { g.now += 0.5; g.down(run[0][0], run[0][1]); for (let k = 1; k < run.length; k++) { g.now += 0.01; g.move(run[k][0], run[k][1]); } g.up(); } g.dye = '#e0508a'; work(g, 'dye', everywhere(g, 4), 0.12); work(g, 'sprayer', everywhere(g, 10), 0.08); work(g, 'curlers', everywhere(g, 10), 0.14); work(g, 'dryer', everywhere(g, 12), 0.1); g.pick('brush'); g.down(60, 200); for (let p = 0; p < 12; p++) { g.now += 0.05; g.move(p % 2 ? 80 : 280, 200 + (p % 3) * 70); } g.up(); work(g, 'shampoo', everywhere(g, 12), 0.05); work(g, 'tonic', everywhere(g, 12), 0.05); g.pick('clippers'); g.using = true; for (let k = 0; k < g.len.length; k++) { const p = g.pt(k, 10); g.now += 0.01; g.stroke(p[0], p[1], 0); } g.using = false; }
    g.update(STEP, g.now); g.end(true);
  } });
  const g = done.g, m = Object.fromEntries(jobs.map(j => [j, g.measure(j).toFixed(2)]));
  const idle = simulate(def, i, { seconds: 5, bot() {} });
  console.log(`${lv.name.padEnd(22)} bot ${String(g.score).padStart(4)} nicks ${g.nicks} jobs ${JSON.stringify(m)} idle ${idle.g.score} stars ${lv.stars}`);
}
