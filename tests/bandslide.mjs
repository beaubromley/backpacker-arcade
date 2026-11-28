// Linked streaks can be played by sliding a finger across the lanes (hammer-ons and pull-offs), only where the chart marks them.
import './stub.mjs';
import def from '../js/games/band.js';
import { prep } from '../js/engine.js';
import { random } from '../js/kit.js';
const STEP = 1 / 120; let bad = 0; const check = (ok, msg) => { console.log(ok ? 'ok  ' : 'FAIL', msg); if (!ok) bad++; };
const idx = def.levels.findIndex(l => l.name === 'Solo Spotlight'), g = prep(def.make(def.levels[idx], random(1), {}));
g.sync = 0;
const start = g.notes.find(n => n.slide === 'start');
check(!!start, 'the solo has marked slide streaks');
const chain = [start]; for (let n = g.notes.find(x => x.prev === chain.at(-1)); n; n = g.notes.find(x => x.prev === chain.at(-1))) chain.push(n);
check(chain.length >= 4 && chain.slice(1).every((n, i) => Math.abs(n.lane - chain[i].lane) === 1), `a streak is ${chain.length} notes in neighbouring lanes`);
const x = lane => 180 + (lane - 2) * g.laneW();
g.now = start.t - 0.02 + 2.6; g.update(STEP, g.now); g.down(x(start.lane), 440, 1);
check(start.hit, 'tapping the first note plays it');
for (const nt of chain.slice(1)) { while (g.tt() < nt.t - 0.01) { g.now += STEP; g.update(STEP, g.now); } g.move(x(nt.lane), 440, 1); }
check(chain.every(n => n.hit), 'sliding along the lanes plays every linked note');
// Sliding where there is no streak does nothing, and a plain note cannot be slid into.
const g2 = prep(def.make(def.levels[idx], random(1), {})); g2.sync = 0; const plain = g2.notes.find(n => !n.slide);
g2.now = plain.t - 0.3 + 2.6; g2.update(STEP, g2.now); g2.down(x(plain.lane === 0 ? 1 : 0), 440, 1); g2.move(x(plain.lane), 440, 1);
check(!plain.hit, 'a note that is not part of a marked streak must be tapped');
console.log(bad ? 'FAILED' : 'ok'); process.exit(bad ? 1 : 0);
