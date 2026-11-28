// Field goals and extra points score, an interception and a knockdown are different things, and both teams keep score.
import './stub.mjs';
import def from '../js/games/football.js';
import { prep } from '../js/engine.js';
import { random } from '../js/kit.js';
const STEP = 1 / 120;
const fresh = () => { const g = prep(def.make(def.levels[0], random(3), {})); g.now = 1; g.setup(); return g; };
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
  run(g, 1.6); check(g.phase === 'kick' && g.kick.kind === 'xp', 'the extra point kick comes next');
  run(g, 3, g => { if (g.kick.result === null && Math.abs(g.kickPos(g.now) - g.kick.cz) < 3) g.kickTap(); });
  check(g.mine === 7 && g.xps === 1, `a good extra point makes it 7 (mine ${g.mine})`);
}
// Defense: standing at the ball is an interception, being a little off is a knockdown, and they have their own score.
const defend = offset => {
  const g = fresh(); let tries = 0; do { g.startDefense(); } while (g.dp.kind !== 'pass' && ++tries < 50);
  g.od = { pos: 40, first: 50, down: 1, over: false }; g.startDefense();
  while (g.dp.kind !== 'pass') g.startDefense();
  let got = null;
  run(g, 4.3, g => { const dp = g.dp; if (dp.thrown && dp.ball && !dp.result) { dp.me.x = dp.ball.tx + offset; dp.me.y = dp.ball.ty; } if (dp.result && !got) got = dp.result.kind; });
  return { got, g };
};
const near = defend(0), off = defend(11);
check(near.got === 'int' && near.g.myInts === 1 && near.g.myKnocks === 0, `on the ball: interception (${near.got})`);
check(off.got === 'knock' && off.g.myKnocks === 1 && off.g.myInts === 0, `close to the ball: knockdown, counted apart from interceptions (${off.got})`);
{
  const g = fresh(); g.startDefense(); g.od = { pos: 95, first: 105, down: 1, over: false }; g.dp.result = { kind: 'tackle', gain: 6 }; g.endDef(g.now);
  check(g.opp >= 6, `the other team scores too (them ${g.opp})`);
}
console.log(bad ? 'FAILED' : 'ok'); process.exit(bad ? 1 : 0);
