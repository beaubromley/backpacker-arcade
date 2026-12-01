// The site: home page, a page per game with levels and upgrades, the 3-2-1, and the results screen.
import { el, star } from './dom.js';
import { GAMES, ORDER, TAGS } from './games/index.js';
import * as store from './store.js';
import { runGame, preview } from './engine.js';
import { count, stopCount } from './count.js';
import { play, setSound, soundOn, outputLatency } from './sound.js';
import { drawLogo } from './logo.js';

const NAME = 'Backpacker Arcade';
const app = document.getElementById('app');
let layer = null, running = null, filter = 'All';
const defs = ORDER.map(id => GAMES[id]);
const stars3 = (n, size = 16) => el('span', { className: 'stars' }, [0, 1, 2].map(i => star(i < n, size)));
// A level opens when the one before has a star, or the one it names in `after` does.
const isOpen = (def, i) => def.levels[i].after !== undefined ? store.unlockAll || store.stars(def.id, def.levels[i].after) >= 1 : store.unlocked(def.id, i);
const topBest = def => Math.max(0, ...def.levels.map((_, i) => store.best(def.id, i)));
// Games with one endless level (Miles) keep a running total of miles and a list of the vehicles found.
const miTotal = id => store.total(id) / 5280;
const fmtMi = m => m < 10 ? m.toFixed(2) : m.toFixed(1);
const foundSet = id => new Set(store.kv(id).discovered ?? []);
const secrets = def => def.upgrades.filter(u => u.hidden);
const earned = def => def.single ? 0 : store.gameStars(def.id, def.levels.length);
const totalOf = def => def.single ? 0 : def.levels.length * 3;
const later = (fn, i) => setTimeout(fn, 40 + i * 25); // spread out the card pictures so the page stays responsive

function stopAll() {
  running?.stop(); running = null; stopCount();
  layer?.remove(); layer = null;
  document.body.classList.remove('playing');
}

// ---- Header and footer shared by the pages
function header(subtitle) {
  const logo = el('canvas', { width: 180, height: 180, ariaHidden: 'true' });
  drawLogo(logo);
  const sound = el('button', { className: 'pill sound', onclick: () => { setSound(!soundOn()); sound.textContent = `Sound ${soundOn() ? 'on' : 'off'}`; play('click'); } }, `Sound ${soundOn() ? 'on' : 'off'}`);
  // The logo and the title are one link back to the main page.
  return el('header', { className: 'top' }, el('a', { className: 'brand', href: '#/', ariaLabel: `${NAME}: back to all games`, onclick: () => { if (!location.hash.startsWith('#/g/')) scrollTo(0, 0); } }, logo, el('div', {}, el('h1', {}, NAME), el('p', { className: 'sub' }, subtitle))),
    el('div', { className: 'push' }, el('button', { className: 'pill gems', title: 'Spend your gems', ariaLabel: 'Gems: open the upgrade shop', onclick: openShop }, el('i', { className: 'gemicon' }), el('span', { id: 'gemcount' }, store.gems())), sound));
}
// ---- The gem shop: every upgrade from every game in one list.
function openShop() {
  if (document.getElementById('shopmodal')) return;
  const body = el('div', { className: 'shopbody' }), count = el('b', {}, '');
  const close = () => { modal.remove(); removeEventListener('keydown', esc); if (location.hash.startsWith('#/g/')) route(); };
  const esc = e => { if (e.key === 'Escape') close(); };
  function fill() {
    count.textContent = store.gems(); const gc = document.getElementById('gemcount'); if (gc) gc.textContent = store.gems();
    body.replaceChildren(...defs.filter(d => d.upgrades).map(d => {
      const have = store.upgrades(d.id);
      return el('section', {}, el('h3', {}, d.title, el('a', { href: `#/g/${d.id}`, onclick: () => close() }, 'Play')),
        el('div', { className: 'shop' }, ...d.upgrades.map(u => upRow(d, u, have, fill))));
    }));
  }
  const modal = el('div', { id: 'shopmodal', className: 'modal', onclick: e => { if (e.target === modal) close(); } },
    el('div', { className: 'sheet', role: 'dialog', ariaLabel: 'Gem shop' },
      el('div', { className: 'sheethead' }, el('h2', {}, 'Gem shop'), el('span', { className: 'pill' }, el('i', { className: 'gemicon' }), count), el('button', { className: 'mini', onclick: close }, 'Close')),
      el('p', { className: 'note' }, 'Gems come from playing any game. Spend them on upgrades for the games below.'), body));
  fill(); document.body.append(modal); addEventListener('keydown', esc);
}
function footer() {
  return el('footer', {}, el('span', {}, 'Scores, stars and upgrades are saved on this device only. Pack light, play hard.'),
    el('button', { onclick: () => { if (confirm('Erase all saved scores, stars, gems and upgrades on this device?')) { store.reset(); route(); } } }, 'Reset progress'));
}

// An upgrade can ask for a distance milestone as well as gems: u.req = { miles: 3 }.
const needMiles = (u, id) => { const m = u.req?.miles ?? 0, got = store.total(id) / 5280; return m > got ? { m, got } : null; };
const milesNote = (defn) => defn.upgrades.some(u => u.req?.miles) ? el('p', { className: 'note' }, `Travelled so far: ${(store.total(defn.id) / 5280).toFixed(1)} mi. Some upgrades need a distance as well as gems.`) : null;

// One row of the shop. A vehicle nobody has driven yet shows as a mystery until it has been found out in the world.
function upRow(def, u, have, after) {
  const id = def.id, lvl = have[u.id] ?? 0, maxed = lvl >= u.max, cost = u.cost(lvl), pips = Array.from({ length: u.max }, (_, k) => el('i', { className: k < lvl ? 'on' : '' }));
  if (u.hidden && !maxed && !foundSet(id).has(u.id)) return el('div', { className: 'upgrade secret' }, el('b', {}, '? ? ?'), el('small', {}, 'A mystery vehicle. Drive it out in the world to find out what it is.'), el('span', { className: 'pips' }, pips), el('button', { disabled: true }, 'Not found'));
  const lock = !maxed && needMiles(u, id);
  return el('div', { className: 'upgrade' }, el('b', {}, u.name), el('small', {}, u.desc), lock && el('small', { className: 'lock' }, `Needs ${lock.m} mi travelled (you have ${lock.got.toFixed(1)})`),
    el('span', { className: 'pips' }, pips),
    el('button', { disabled: maxed || !!lock || store.gems() < cost, onclick: () => { if (store.buy(id, u.id, cost)) { play('coin'); after(); } } }, maxed ? (u.hidden ? 'Parked at home' : 'Maxed') : lock ? 'Locked' : [el('i', { className: 'gemicon' }), String(cost)]));
}

// ---- Home
function card(def, i, wide) {
  const thumb = el('canvas', { width: 360, height: 520, ariaHidden: 'true' });
  later(() => preview(def, thumb), i);
  const total = def.levels.length * 3, got = earned(def), bestScore = topBest(def);
  return el('a', { className: 'card', href: `#/g/${def.id}`, style: `--c:${def.color}` },
    thumb, el('span', { className: 'tag' }, def.tag), def.upgrades && el('span', { className: 'badge' }, 'Upgrades'),
    el('div', { className: 'info' }, el('h3', {}, def.title), el('p', { className: 'blurb' }, def.blurb),
      def.single ? el('div', { className: 'meta' }, el('span', {}, `${fmtMi(miTotal(def.id))} mi total`), el('span', {}, `${foundSet(def.id).size}/${secrets(def).length} vehicles`)) : el('div', { className: 'meta' }, el('span', {}, `${got}/${total} stars`), el('span', {}, bestScore ? `Best ${bestScore}` : `${def.levels.length} levels`))));
}
function home() {
  stopAll(); document.title = NAME;
  const totalStars = defs.reduce((n, d) => n + earned(d), 0), maxStars = defs.reduce((n, d) => n + totalOf(d), 0);
  const list = defs.filter(d => filter === 'All' || d.tag === filter);
  const grid = el('div', { className: 'grid' }, list.map((d, i) => card(d, i)));
  const chips = el('div', { className: 'chips' }, el('h2', {}, 'All Games'), ['All', ...TAGS].map(t => el('button', { className: t === filter ? 'on' : '', onclick: () => { filter = t; home(); } }, t)));
  app.replaceChildren(el('div', { className: 'wrap' },
    header(`${defs.length} games. ${totalStars} of ${maxStars} stars collected.`),
    chips, grid, footer()));
}

// ---- A game's page
function gamePage(id) {
  stopAll();
  const def = GAMES[id];
  if (!def) return home();
  document.title = `${def.title} | ${NAME}`;
  const next = Math.max(0, def.levels.findIndex((_, i) => store.stars(id, i) === 0 && isOpen(def, i)));
  const target = next === -1 ? 0 : next;
  const levelBox = el('div', { className: 'levels' });
  const shopBox = el('div', { className: 'shop' });
  const playBtn = def.single ? el('button', { className: 'big go', onclick: () => startLevel(id, 0) }, 'Go for a drive') : el('button', { className: 'big go', onclick: () => startLevel(id, target) }, store.stars(id, 0) || store.best(id, 0) ? `Play level ${target + 1}: ${def.levels[target].name}` : `Play level 1: ${def.levels[0].name}`);
  function levels() {
    levelBox.replaceChildren(...def.levels.map((lv, i) => {
      const open = isOpen(def, i);
      return el('button', { className: `tile${open ? '' : ' locked'}`, disabled: !open, onclick: () => startLevel(id, i), ariaLabel: `Level ${i + 1}: ${lv.name}${open ? '' : ', locked'}` },
        el('span', { className: 'num' }, i + 1), el('span', { className: 'nm' }, lv.name), lv.label && el('span', { className: 'inst' }, lv.label), stars3(store.stars(id, i), 18),
        el('span', { className: 'bs' }, open ? (store.best(id, i) ? `Best ${store.best(id, i)}` : 'Not played') : (lv.after !== undefined ? `Earn a star on level ${lv.after + 1}` : 'Earn a star on the last level')));
    }));
  }
  function shop() {
    const have = store.upgrades(id);
    shopBox.replaceChildren(...[milesNote(def)].filter(Boolean), ...def.upgrades.map(u => upRow(def, u, have, () => { shop(); document.getElementById('gemcount').textContent = store.gems(); })));
  }
  def.single || levels(); def.upgrades && shop();
  app.replaceChildren(el('div', { className: 'wrap' }, header('Pick a level and go.'),
    el('a', { className: 'home', href: '#/', style: 'margin-top:10px' }, '← All games'),
    el('div', { className: 'gamehead' }, el('div', { className: 'text' },
      el('h1', {}, def.title), el('p', { className: 'blurb' }, def.blurb), el('p', { className: 'how' }, def.how), el('p', { className: 'keys' }, def.keys ?? ''), playBtn)),
    def.single ? el('div', { className: 'tally' }, el('p', { className: 'bigmi' }, `${fmtMi(miTotal(id))} miles`), el('p', { className: 'note' }, `travelled in total, across every trip. ${foundSet(id).size} of ${secrets(def).length} vehicles found.${def.animalTotal ? ` ${(store.kv(id).animals ?? []).length} of ${def.animalTotal} animals spotted, ${(store.kv(id).cavesSeen ?? []).length} caves explored, ${(store.kv(id).places ?? []).length} of 3 places in space visited.` : ''}`)) : el('h2', { className: 'section' }, 'Levels', el('small', {}, `${earned(def)} of ${totalOf(def)} stars`)),
    def.single ? null : levelBox,
    def.upgrades && el('h2', { className: 'section' }, def.single ? 'The garage' : 'Upgrades', el('small', {}, def.single ? 'Every vehicle has a bay at home. Drive one to find out what it is, then buy it with gems and it waits there for you.' : 'Earn gems by playing. They carry over to every game.')),
    def.upgrades && shopBox,
    def.sync && syncBox(),
    footer()));
}

// Rhythm games: if the notes look early or late against the music (Bluetooth speakers do this), nudge the sound sync here.
function syncBox() {
  const shown = () => { const v = store.syncMs(); return v === null ? `Auto (${Math.round(Math.min(250, outputLatency() * 1000))} ms)` : `${v} ms`; };
  const label = el('b', { className: 'syncval' }, shown());
  const nudge = d => { const cur = store.syncMs() ?? Math.round(Math.min(250, outputLatency() * 1000)); store.setSyncMs(Math.max(-300, Math.min(400, cur + d))); label.textContent = shown(); play('click'); };
  return el('div', { className: 'syncbox' },
    el('h2', { className: 'section' }, 'Sound sync', el('small', {}, 'Notes look early? Press plus. Late? Press minus.')),
    el('div', { className: 'syncrow' }, el('button', { onclick: () => nudge(-20) }, '- 20 ms'), label, el('button', { onclick: () => nudge(20) }, '+ 20 ms'), el('button', { onclick: () => { store.setSyncMs(null); label.textContent = shown(); play('click'); } }, 'Auto')));
}

// ---- Playing a level
function startLevel(id, index) {
  stopAll();
  const def = GAMES[id], level = def.levels[index];
  document.body.classList.add('playing');
  running = runGame({ def, index, up: store.upgrades(id), onSave: r => bankTrip(id, def, level, r), extra: { kv: () => store.kv(id), setKv: o => store.setKv(id, o), addFeet: n => store.addTotal(id, n), addGems: n => { store.addGems(n); const gc = document.getElementById('gemcount'); if (gc) gc.textContent = store.gems(); }, total: () => store.total(id) }, onEnd: r => results(id, index, r), onQuit: () => gamePage(id) });
  layer = el('div', { className: 'arcade' }, running.node);
  document.body.append(layer);
  count(def.single ? def.title : `Level ${index + 1}: ${level.name}${level.label ? ` (${level.label})` : ''}`, def.how, () => running.start());
}
// A run that just reaches the third star pays about 40 gems on level 1 (more on later levels); a bare start pays only a few.
const gemsFor = (score, level, index, got) => score > 0 ? Math.round(Math.min(1.6, score / level.stars[2]) * 30 * (1 + 0.12 * index) + got * 3.3) : 0;
const MESSAGES = ['Not quite. Give it another go!', 'Nice run!', 'Great job!', 'Perfect!'];
function results(id, index, r) {
  const def = GAMES[id], level = def.levels[index];
  // A failed song earns nothing: no stars, no best score and no gems.
  const got = r.failed ? 0 : level.stars.filter(s => r.score >= s).length;
  const record = r.failed ? false : store.record(id, index, r.score, got, !!def.single);
  // Gems pay the same in every game: it is about how close you got to the top star, with a little more on later levels.
  r.gems = r.failed ? 0 : gemsFor(r.score, level, index, got);
  if (r.gems) store.addGems(r.gems);
  play(got ? 'win' : 'lose');
  stopAll();
  document.title = `${def.title} | ${NAME}`;
  if (def.single) return singleResults(id, def, level, r);
  const nextStar = level.stars.find(s => r.score < s);
  const hasNext = index + 1 < def.levels.length;
  const canNext = hasNext && isOpen(def, index + 1);
  const bits = got === 3 ? el('div', { className: 'confetti', ariaHidden: 'true' }, Array.from({ length: 60 }, (_, i) => {
    const b = el('i');
    b.style.cssText = `left:${(i * 37) % 100}%;background:${['#c8412b', '#1f4e79', '#2f6b43', '#e0a526', '#1d1b16'][i % 5]};--drift:${(i * 53) % 120 - 60}px;--spin:${360 + (i * 97) % 720}deg;animation-duration:${2.2 + (i % 7) * 0.25}s;animation-delay:${(i % 14) * 0.08}s`;
    return b;
  })) : null;
  layer = el('div', { className: 'result', role: 'dialog', ariaLabel: 'Results' },
    el('h1', {}, def.title), el('p', { className: 'lv' }, `Level ${index + 1}: ${level.name}`),
    el('div', { className: 'rate' }, [0, 1, 2].map(i => star(i < got, 56))),
    el('p', { className: 'final' }, r.failed ? 'FAILED' : String(r.score)),
    el('p', { className: 'msg' }, r.failed ? 'The crowd booed you off the stage. Play it again!' : MESSAGES[got]),
    el('p', { className: 'note' }, r.failed ? `Your score when the song ended: ${r.score}` : record && r.score > 0 ? 'A new best!' : `Your best: ${store.best(id, index)}`),
    r.summary && el('p', { className: 'note' }, r.summary),
    !r.failed && nextStar !== undefined && el('p', { className: 'note' }, `Next star at ${nextStar} points.`),
    r.gems > 0 && el('span', { className: 'pill earn' }, el('i', { className: 'gemicon' }), `+${r.gems} gems`),
    canNext && el('button', { className: 'big go', onclick: () => startLevel(id, index + 1) }, `Next: ${def.levels[index + 1].name}`),
    el('button', { className: canNext ? 'big alt' : 'big go', onclick: () => startLevel(id, index) }, 'Play again'),
    el('button', { className: 'big alt', onclick: () => { location.hash = `#/g/${id}`; gamePage(id); } }, def.upgrades ? 'Upgrades and levels' : 'All levels'),
    !canNext && hasNext && el('p', { className: 'note' }, 'Earn at least one star to unlock the next level.'));
  document.body.append(layer);
  if (bits) layer.append(bits);
}

// A trip in an endless game: no stars, just the distance, the running total and a little gem money.
// Pay out a finished trip: gems for how far you went, and the record. (The miles themselves are added to the total as you travel.)
function bankTrip(id, def, level, r) {
  r.gems = gemsFor(r.score, level, 0, 0); if (r.gems) store.addGems(r.gems);
  store.record(id, 0, r.score, 0, true);
}
function singleResults(id, def, level, r) {
  bankTrip(id, def, level, r);
  const ft = r.score, fmt = f => f < 5280 ? `${Math.round(f).toLocaleString('en-US')} ft` : `${(f / 5280).toFixed(2)} mi`;
  play('win'); stopAll(); document.title = `${def.title} | ${NAME}`;
  layer = el('div', { className: 'result', role: 'dialog', ariaLabel: 'Trip over' },
    el('h1', {}, def.title), el('p', { className: 'lv' }, 'Trip over'),
    el('p', { className: 'final' }, fmt(ft)), el('p', { className: 'msg' }, 'travelled this trip'),
    el('p', { className: 'note' }, `Total so far: ${fmtMi(miTotal(id))} miles. Vehicles found: ${foundSet(id).size} of ${secrets(def).length}.`),
    r.summary && el('p', { className: 'note' }, r.summary),
    r.gems > 0 && el('span', { className: 'pill earn' }, el('i', { className: 'gemicon' }), `+${r.gems} gems`),
    el('button', { className: 'big go', onclick: () => startLevel(id, 0) }, 'Go again'),
    el('button', { className: 'big alt', onclick: () => { location.hash = `#/g/${id}`; gamePage(id); } }, 'The garage'));
  document.body.append(layer);
}

// ---- Routing
function route() {
  const m = location.hash.match(/^#\/g\/([\w-]+)/);
  m ? gamePage(m[1]) : home();
  scrollTo(0, 0);
}
addEventListener('hashchange', route);
route();
// Works offline once it has been opened. (Skipped on file:// and local test servers that block it.)
if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !/[?&]nosw/.test(location.search)) navigator.serviceWorker.register('sw.js').catch(() => {});

// Pull to refresh: drag down from the top of a page and let go to reload (and pick up a new version of the site).
(() => {
  const ind = el('div', { className: 'ptr', ariaHidden: 'true' }, el('span', {}, '\u2193'), el('b', {}, 'Pull to refresh'));
  document.body.append(ind);
  let y0 = null, pull = 0, busy = false;
  const LIMIT = 80, can = () => !busy && !document.body.classList.contains('playing') && !document.getElementById('shopmodal') && scrollY <= 0;
  const draw = (d, label) => { ind.style.transform = `translate(-50%, ${Math.min(d, 110) - 56}px)`; ind.style.opacity = String(Math.min(1, d / 50)); ind.classList.toggle('ready', d >= LIMIT); ind.querySelector('b').textContent = label ?? (d >= LIMIT ? 'Release to refresh' : 'Pull to refresh'); };
  addEventListener('touchstart', e => { y0 = can() && e.touches.length === 1 ? e.touches[0].clientY : null; pull = 0; }, { passive: true });
  addEventListener('touchmove', e => {
    if (y0 === null) return;
    const dy = e.touches[0].clientY - y0;
    if (dy <= 0 || scrollY > 0) { if (pull) draw(0); pull = 0; return; }
    pull = dy * 0.55; ind.style.transition = 'none'; draw(pull);
  }, { passive: true });
  const end = () => {
    if (y0 === null) return; const go = pull >= LIMIT; y0 = null; ind.style.transition = '';
    if (!go) { draw(0); pull = 0; return; }
    busy = true; ind.classList.add('spin'); draw(LIMIT, 'Refreshing...');
    const reload = () => location.reload();
    try { navigator.serviceWorker?.getRegistration().then(r => r ? r.update().catch(() => {}).finally(reload) : reload(), reload); setTimeout(reload, 2500); } catch { reload(); }
  };
  addEventListener('touchend', end, { passive: true }); addEventListener('touchcancel', end, { passive: true });
})();
