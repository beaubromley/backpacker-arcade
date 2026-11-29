// Plays every level of every game with scripted and random input on a fake canvas, and checks nothing throws or goes NaN.
import './stub.mjs';
import { pathToFileURL } from 'node:url';
import { GAMES, ORDER } from '../js/games/index.js';
import { random, W, H, setWidth } from '../js/kit.js';
import { STEP, prep } from '../js/engine.js';

// The engine imports sound.js, which touches a few browser globals. Stub them.
const mock = () => new Proxy(function () {}, { get: (_, k) => k === 'addColorStop' ? () => {} : k === 'measureText' ? () => ({ width: 10 }) : mock(), apply: () => mock(), set: () => true });
export const fakeCanvas = mock();

export function simulate(def, index, { seconds = 30, seed = 1, bot, up = {}, width = 0 } = {}) {
  setWidth(width);
  const level = def.levels[index], rand = random(seed), g = prep(def.make(level, random(seed), up));
  const limit = level.seconds ? Math.min(level.seconds, seconds) : seconds;
  let t = 0, held = false, frames = 0, tapped = def.tapKey;
  const pos = { x: W / 2, y: H / 2 };
  while (t < limit && !g.finished) {
    t += STEP; g.now = t;
    if (bot) bot(g, t, level);
    else if (frames % 20 === 0) { // random taps, drags and flicks
      const roll = rand();
      if (held && roll < 0.5) { g.up?.(pos.x, pos.y, { x: pos.x, y: pos.y }); held = false; }
      else if (!held) { pos.x = rand() * W; pos.y = rand() * H; g.down?.(pos.x, pos.y); held = true; }
      else { pos.x = Math.min(W, Math.max(0, pos.x + (rand() - 0.5) * 80)); pos.y = Math.min(H, Math.max(0, pos.y + (rand() - 0.5) * 80)); g.move?.(pos.x, pos.y); }
    }
    g.update(STEP, t);
    if (frames % 10 === 0) g.paint(fakeCanvas);
    if (!Number.isFinite(g.score)) throw new Error(`${def.id} level ${index + 1}: score became ${g.score} at ${t.toFixed(2)}s`);
    frames++;
  }
  g.lock?.(); g.paint(fakeCanvas);
  return { g, t };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let fails = 0;
  for (const id of ORDER) {
    const def = GAMES[id];
    for (const key of ['id', 'title', 'tag', 'blurb', 'how', 'levels', 'make', 'color']) if (!def[key]) { console.log(`FAIL ${id}: missing ${key}`); fails++; }
    def.levels.forEach((lv, i) => {
      try {
        if (!lv.name || lv.stars?.length !== 3 || !(lv.stars[0] < lv.stars[1] && lv.stars[1] < lv.stars[2])) throw new Error('bad level data');
        for (const width of def.wide ? [0, 520, 760] : [0]) {
          const { g } = simulate(def, i, { seconds: 25, width });
          if (!(Number.isFinite(g.score) && g.score >= 0)) throw new Error(`bad score ${g.score} at width ${width}`);
        }
      } catch (e) { console.log(`FAIL ${id} level ${i + 1}: ${e.message}`); fails++; }
    });
    console.log(`ok   ${id} (${def.levels.length} levels)`);
  }
  console.log(fails ? `${fails} failures` : `All ${ORDER.length} games ran clean.`);
  process.exit(fails ? 1 : 0);
}
