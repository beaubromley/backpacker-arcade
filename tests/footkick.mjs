// Field goals and extra points score, an interception and a knockdown are different things, and both teams keep score.
import './stub.mjs';
import def from '../js/games/football.js';
import { prep } from '../js/engine.js';
import { random } from '../js/kit.js';
const STEP = 1 / 120;
const fresh = (seed = 3) => { const g = prep(def.make(def.levels[0], random(seed), {})); g.now = 1; g.setup(); return g; };
const run = (g, secs, fn) => { for (let k = 0; k < secs / STEP; k++) { g.now += STEP; fn?.(g); g.update(STEP, g.now); } };
let bad = 0; const check = (ok, msg) => { console.log(ok ? 'ok  ' : 'FAIL', msg); if (!ok) bad++; };

// Fourth down inside range offers the choice, and a well-timed kick is three points.
{
  const g = fresh(); g.los = 800; g.dn = 4; g.gain = 890; g.phase = 'huddle'; g.phaseAt = g.now;
  run(g, 1.2); check(g.phase === 'choice', 'fourth down in range offers go for it or field goal');
  g.choose('fg'); check(g.phase === 'kick', 'choosing the field goal starts the kick');
  run(g, 3, g => { if (g.kick.result === null && Math.abs(g.kickPos(g.now) - g.kick.cz) < 3) g.kickTap(); });
  check(g.mine === 3 && g.fgs === 1, `a good kick is a field goal worth 3 (mine ${g.mine})`);
}
// A touchdown is six, then the extra point is one more.
{
  const g = fresh(); g.phase = 'run'; g.runner = { x: 180, y: 880, vx: 0, spin: 0, arm: 0, react: 0, run: 0 }; g.dirOvr = 0; g.def = [];
  run(g, 0.4); check(g.mine === 6 && g.tds === 1, `a touchdown is 6 (mine ${g.mine})`);
  run(g, 1.6); check(g.phase === 'conv', 'after a touchdown you choose the extra point or two');
  g.convert('kick'); check(g.phase === 'kick' && g.kick.kind === 'xp', 'kicking starts the extra point');
  run(g, 3, g => { if (g.kick.result === null && Math.abs(g.kickPos(g.now) - g.kick.cz) < 3) g.kickTap(); });
  check(g.mine === 7 && g.xps === 1, `a good extra point makes it 7 (mine ${g.mine})`);
}
// Fourth down always offers a punt; the field goal is there only in range; a punt hands them the ball where it lands.
{
  const g = fresh(); g.los = 300; g.dn = 4; g.gain = 390; g.phase = 'huddle'; g.phaseAt = g.now;
  run(g, 1.2); check(g.phase === 'choice' && g.choiceOpts().join() === 'go,punt', `4th down far out: go for it or punt (${g.choiceOpts()})`);
  g.choose('punt'); check(g.phase === 'dead' && g.after === 'defense' && g.startPos > 0, `a punt turns it over (they start at ${g.startPos})`);
  run(g, 1.6); check(g.od && g.od.pos === g.startPos || g.od.pos > 0, 'the other team drives from the punt');
  const h = fresh(); h.los = 800; h.dn = 4; h.phase = 'huddle'; h.phaseAt = h.now; run(h, 1.2); check(h.choiceOpts().join() === 'go,punt,fg', 'in range: go, punt or field goal');
}
// Two point try: from the three, a touchdown is two points, anything else is nothing.
{
  const g = fresh(); g.phase = 'conv'; g.phaseAt = g.now; g.convert('two'); check(g.twoPt && g.phase === 'huddle' && g.los === 873, 'going for two sets up at the three');
  g.phase = 'run'; g.runner = { x: 180, y: 890, vx: 0, spin: 0, arm: 0, react: 0, run: 0 }; g.dirOvr = 0; g.def = []; run(g, 0.4);
  check(g.mine === 2 && !g.twoPt, `a successful two point try is 2 (mine ${g.mine})`);
  const h = fresh(); h.phase = 'conv'; h.phaseAt = h.now; h.convert('two'); h.endPlay('Incomplete', 0, undefined); check(h.mine === 0 && h.after === 'defense', 'a failed two point try is zero');
}
// Spin and stiff arm each beat one defender per use.
{
  const mk = () => { const g = fresh(); g.phase = 'play'; g.phaseAt = g.now; g.handoff(); g.dirOvr = 0; g.runner.react = 0; g.runner.safe = 0; g.def = [{ k: 'rush', x: g.runner.x - 6, y: g.runner.y + 4, speed: 0, stun: 0 }, { k: 'rush', x: g.runner.x + 6, y: g.runner.y + 4, speed: 0, stun: 0 }]; return g; };
  const a1 = mk(); a1.spin(); for (let k = 0; k < 0.5 / STEP; k++) { a1.now += STEP; a1.runner.react = 0; a1.runner.safe = 0; a1.update(STEP, a1.now); }
  check(a1.juked === 1, `a spin beats only one defender (juked ${a1.juked})`);
  const b1 = mk(); b1.stiffArm(); for (let k = 0; k < 0.35 / STEP; k++) { b1.now += STEP; b1.runner.react = 0; b1.runner.safe = 0; b1.update(STEP, b1.now); }
  check(b1.shoved + b1.juked === 1, `a stiff arm beats only one defender (${b1.shoved + b1.juked})`);
}
// Defense: standing at the ball is an interception, being a little off is a knockdown, and they have their own score.
const defend = (offset, mateOnBall = false, clear = false) => {
  const g = fresh(); g.od = { pos: 40, first: 50, down: 1, over: false }; g.startDefense();
  while (g.dp.kind !== 'pass') g.startDefense();
  g.chooseCall('pass');
  let got = null;
  run(g, 4.3, g => { const dp = g.dp; if (dp.thrown && dp.ball && !dp.result) { dp.me.x = dp.ball.tx + offset; dp.me.y = dp.ball.ty; if (mateOnBall) { dp.mates[0].x = dp.ball.tx; dp.mates[0].y = dp.ball.ty; } if (clear) for (const m of dp.mates) { m.x = 20; m.y = dp.ball.ty + 250; } } if (dp.result && !got) got = dp.result.kind; });
  return { got, g };
};
const near = defend(0), inCircle = defend(15, false, true), shared = defend(15, true), outside = defend(60);
check(near.got === 'int' || near.got === 'knock', `on the ball: it is a jump ball, a pick or a bounce (${near.got})`);
check(inCircle.got === 'int' || inCircle.got === 'knock' || inCircle.got === null, `in the circle: a pick, a bounce or their catch (${inCircle.got})`);
check(shared.got === 'knock' && shared.g.myKnocks === 1 && shared.g.myInts === 0, `in the circle but a teammate is closer: knockdown, counted apart from interceptions (${shared.got})`);
check(outside.got !== 'int' && outside.got !== 'knock' || outside.g.myInts === 0, `outside the circle: no interception (${outside.got})`);
{
  const g = fresh(); g.startDefense(); g.chooseCall('run'); g.od = { pos: 95, first: 105, down: 1, over: false }; g.dp.result = { kind: 'tackle', gain: 6 }; g.endDef(g.now);
  check(g.opp >= 6, `the other team scores too (them ${g.opp})`);
}
// A handoff starts a run play from the running back, and the defense lines up differently for a run or a pass.
{
  let g = fresh(); g.phase = 'play'; check(!!g.rb, 'there is a running back to hand off to'); const y0 = g.rb.y; g.handoff();
  check(g.phase === 'run' && Math.abs(g.runner.y - y0) < 1 && g.runner.react > 0, 'a handoff is a run play from the backfield');
  let runDepth = 0, passDepth = 0, nr = 0, np = 0;
  for (let k = 0; k < 60; k++) { g = fresh(100 + k); const depth = g.def.filter(d => d.k === 'cover').reduce((a, d) => a + (d.y - g.los), 0) / 3; if (g.call === 'run') { runDepth += depth; nr++; } else { passDepth += depth; np++; } }
  check(nr && np && runDepth / nr < passDepth / np - 8, `run defense lines up closer to the line than pass defense (${(runDepth / nr).toFixed(0)} vs ${(passDepth / np).toFixed(0)})`);
  g = fresh(); g.startDefense(); const near = g.dp.mates.length; g.chooseCall('run'); const runY = g.dp.mates.map(m => m.hy); g.startDefense(); g.chooseCall('pass'); const passY = g.dp.mates.map(m => m.hy);
  const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
  check(near === 4 && avg(runY) > avg(passY) + 10, `your run call keeps players near the line, your pass call drops them back (${runY.map(Math.round)} vs ${passY.map(Math.round)})`);
  g = fresh(); g.startDefense(); check(g.phase === 'dcall' && g.dp.blockers.length + g.dp.recs.length + 2 <= g.dp.mates.length + 3, 'before the snap you choose the defense, and they are not outnumbering you');
}
// Run plays are not instant tackles: a touch is a grab you have half a second to shake with spin, arm or burst.
{
  const g = fresh(); g.phase = 'play'; g.phaseAt = g.now; g.handoff(); g.dirOvr = 0; let t = 0;
  while (g.phase === 'run' && t < 10) { g.now += STEP; t += STEP; g.update(STEP, g.now); }
  check(t > 0.6, `a run straight into the defense lasts more than half a second (${t.toFixed(2)}s)`);
  const h = fresh(); h.phase = 'play'; h.phaseAt = h.now; h.handoff(); h.dirOvr = 0; h.def = [{ k: 'rush', x: h.runner.x, y: h.runner.y + 5, speed: 0, stun: 0 }]; let sawGrab = false, freed = false;
  for (let k = 0; k < 2 / STEP && h.phase === 'run'; k++) { h.now += STEP; h.runner.react = 0; h.runner.safe = 0; h.update(STEP, h.now); if (h.runner.grabAt != null) { sawGrab = true; if (!freed && h.now - h.runner.grabAt > 0.15) { h.spin(); freed = true; } } }
  check(sawGrab && freed && h.phase === 'run', 'a defender who touches the runner only grabs him, and a spin breaks free');
}
// The quarterback can scramble sideways in the pocket, take off and run, and a run can be called right away.
{
  const g = fresh(); g.phase = 'play'; g.phaseAt = g.now; const x0 = g.qb.x;
  g.stick = { id: 1, x0: 180, y0: 440, x: 215, y: 440 }; run(g, 0.5); check(g.qb.x > x0 + 20 && g.phase === 'play', `dragging right scrambles the quarterback (${Math.round(g.qb.x - x0)} px)`);
  g.stick = { id: 1, x0: 180, y0: 440, x: 180, y: 395 }; run(g, 0.05); check(g.phase === 'run' && g.runner && Math.abs(g.runner.x - g.qb.x) < 1, 'dragging up takes the quarterback off on a run');
  const h = fresh(); h.handoff(); check(h.phase === 'run', 'a handoff works before the snap, so there is no waiting to rush');
}
console.log(bad ? 'FAILED' : 'ok'); process.exit(bad ? 1 : 0);
