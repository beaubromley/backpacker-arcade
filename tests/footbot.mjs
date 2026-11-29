// A quarterback bot: throws to the most open receiver once somebody has separation, then runs upfield around tacklers.
// On fourth down in range it kicks the field goal, it kicks extra points, and it plays defense by chasing the ball.
import './stub.mjs';
import def from '../js/games/football.js';
import { simulate } from './headless.mjs';
const moves = process.argv.includes('--moves');
for (let i = 0; i < def.levels.length; i++) {
  const lv = def.levels[i];
  const r = simulate(def, i, { seconds: lv.seconds, seed: 5, width: Number(process.env.WIDTH) || 0, bot(g, t) {
    if (g.phase === 'huddle') g.snap();
    if (g.phase === 'choice') g.choose(g.choiceOpts().includes('fg') ? 'fg' : 'punt');
    if (g.phase === 'conv') g.convert('kick');
    if (g.phase === 'kick' && g.kick.result === null) { const pos = g.kickPos(t); if (Math.abs(pos - g.kick.cz) < 8) g.kickTap(); }
    if (g.phase === 'play' && g.playTime > 0.9) {
      const best = [...g.rec].sort((a, b) => b.open - a.open)[0];
      if (best.open > 34 || g.playTime > lv.rushAt - 0.3) g.throwTo(best);
    }
    if (g.phase === 'run') {
      const rn = g.runner; let near = null, nd = 1e9;
      for (const d of g.def) { if (d.stun > 0) continue; const dd = Math.hypot(d.x - rn.x, d.y - rn.y); if (dd < nd && (d.y > rn.y - 25)) { nd = dd; near = d; } }
      g.dirOvr = near && nd < 90 ? (near.x >= rn.x ? -1 : 1) : (rn.x < 70 ? 1 : rn.x > 290 ? -1 : 0);
      if (near && nd < 24 && moves) { if (near.y >= rn.y - 6 && g.now - g.armAt > 1.2) g.stiffArm(); else g.spin(); }
      if (near && nd < 40 && moves) g.spin();
    }
    if (g.phase === 'dcall') g.chooseCall(g.dp.pRun >= 0.5 ? 'run' : 'pass');
    if (g.phase === 'defend' && g.dp) {
      const dp = g.dp, me = dp.me, tgt = dp.carrier.has ? dp.carrier : dp.thrown && dp.ball ? { x: dp.ball.tx, y: dp.ball.ty } : dp.qb;
      const dx = tgt.x - me.x, dy = tgt.y - me.y, d = Math.hypot(dx, dy) || 1; g.defOvr = { x: dx / d, y: -dy / d };
      if (d > 70) g.sprintD(); if (d < 30) g.dive();
    }
  } });
  const g = r.g;
  console.log(`${lv.name.padEnd(22)} you ${String(g.mine).padStart(2)} them ${String(g.opp).padStart(2)}  TD ${g.tds}/${g.oppTds} FG ${g.fgs} XP ${g.xps}  O: intercepted ${g.picks} knocked ${g.knocked} tackled ${g.tackles}  D: int ${g.myInts} knock ${g.myKnocks} sacks ${g.sacksMade}  stars ${lv.stars}`);
}
