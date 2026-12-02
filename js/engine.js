// Runs one level of one game on a canvas: fixed time steps, touch/mouse/keyboard input, pause, and the end of the round.
import { el } from './dom.js';
import { W, H, MIN_W, MAX_W, SAFE, random, setWidth, setSize } from './kit.js';
import { play, voice, ambience } from './sound.js';

export const STEP = 1 / 120;
const GAME_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyZ', 'KeyX', 'KeyF', 'KeyJ', 'KeyK', 'KeyL', 'KeyM', 'Enter', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7']);
const TAP_KEYS = new Set(['Space', 'Enter', 'ArrowUp', 'KeyW']);

// Adds the standard painting (screen shake, then flying bits and messages) to a made game.
export function prep(game) {
  game.keys = new Set();
  game.paint = c => { c.save(); c.translate(...game.fx.offset(game.now)); game.draw(c); game.fx.draw(c, game.now); c.restore(); };
  return game;
}
export const seconds = level => window.arcadeSeconds ?? level.seconds ?? 0;

// A still picture of a game a moment after it starts, for the cards on the home page.
export function preview(def, canvas, index = 0) {
  try {
    setWidth(0);
    const g = prep(def.make(def.levels[index], random(def.previewSeed ?? 7), {}));
    const c = canvas.getContext('2d');
    c.scale(canvas.width / W, canvas.width / W);
    for (let t = STEP, n = 0; n < (def.previewTime ?? 0.7) / STEP; n++, t += STEP) { g.now = t; g.update(STEP, t); }
    g.paint(c);
  } catch (e) { console.error('preview', def.id, e); }
}

// The portrait board sits in the middle of a wide screen: stretch its outermost columns out to both edges and dim them a little.
function fillSides(c, canvas, scale, off, bw) {
  const px = Math.round(off * scale), w = canvas.width, h = canvas.height, inner = Math.round(bw * scale);
  if (px < 1) return;
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(canvas, px, 0, 2, h, 0, 0, px, h);
  c.drawImage(canvas, px + inner - 2, 0, 2, h, px + inner, 0, w - px - inner, h);
  c.fillStyle = 'rgba(8,12,24,.28)'; c.fillRect(0, 0, px, h); c.fillRect(px + inner, 0, w - px - inner, h);
  c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(px - 1, 0, 1, h); c.fillRect(px + inner, 0, 1, h);
  c.restore();
}

// Side cards for a centered game on a wide screen: who and where on the left, the score and how to play on the right.
const FONT = '"Avenir Next", Avenir, "Helvetica Neue", system-ui, sans-serif';
function wrapText(c, text, width) {
  const lines = []; let line = '';
  for (const word of text.split(' ')) { const next = line ? line + ' ' + word : word; if (line && c.measureText(next).width > width) { lines.push(line); line = word; } else line = next; }
  if (line) lines.push(line); return lines;
}
function sideCards(c, def, level, game, t, limit, off, bw, cw) {
  if (off < 90) return;
  const w = off - 28, card = (x, y, h) => { c.fillStyle = 'rgba(12,16,28,.55)'; c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 1.5; c.beginPath(); c.roundRect(x, y, w, h, 12); c.fill(); c.stroke(); };
  const text = (s, x, y, size, color = '#fffaf0', weight = 800) => { c.font = weight + ' ' + size + 'px ' + FONT; c.fillStyle = color; c.fillText(s, x, y); };
  c.save(); c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  const lx = 14, rx = off + bw + 14, mid = x => x + w / 2;
  card(lx, 70, 190); card(rx, 70, 190);
  text(def.title.toUpperCase(), mid(lx), 100, 13, '#ffd45c'); c.font = '800 20px ' + FONT;
  let y = 128; for (const line of wrapText(c, level.name ?? '', w - 20).slice(0, 3)) { text(line, mid(lx), y, 20); y += 24; }
  text('SCORE', mid(lx), 214, 12, '#bcd0e8'); text(String(Math.round(game.score)), mid(lx), 246, 38);
  const mid2 = game.hud?.() ?? ''; c.font = '800 20px ' + FONT; y = 108; for (const line of wrapText(c, mid2, w - 20).slice(0, 3)) { text(line, mid(rx), y, 20); y += 24; }
  if (limit) { text('TIME', mid(rx), 214, 12, '#bcd0e8'); text(String(Math.max(0, Math.ceil(limit - t))), mid(rx), 246, 38); }
  const tip = (def.how ?? '').split('. ').slice(0, 2).join('. '); c.font = '600 13px ' + FONT;
  const lines = wrapText(c, tip, w - 8).slice(0, 9); card(rx, 280, 40 + lines.length * 17); text('HOW TO PLAY', mid(rx), 302, 11, '#ffd45c'); y = 322; for (const line of lines) { text(line, mid(rx), y, 13, '#fffaf0', 600); y += 17; }
  c.restore();
}

// The room the game has: the screen less the notch and home-bar areas and the score bar. The board is drawn to exactly this shape.
const HUD_H = 44;
function room() {
  const p = document.createElement('div'); p.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;box-sizing:border-box;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  document.body.append(p); const cs = getComputedStyle(p), n = k => parseFloat(cs[k]) || 0, t = n('paddingTop'), r = n('paddingRight'), b = n('paddingBottom'), l = n('paddingLeft'); p.remove();
  return { w: innerWidth, h: Math.max(200, innerHeight - t - b - HUD_H), l, r, wi: Math.max(200, innerWidth - l - r) };
}
export function runGame({ def, index, up = {}, extra, onSave, seed = Math.floor(Math.random() * 2 ** 31), onEnd, onQuit }) {
  const level = def.levels[index];
  // The screen's shape: a landscape iPad is wide. Wide games stretch their board to it; every other game stays a portrait board
  // drawn in the middle, with its edges stretched out to the sides so there are no blank bars.
const fluid = !!def.fluid;
  // Fluid games (Miles) are drawn at exactly the shape of the screen, edge to edge, in any orientation. The others keep their board
  // shape (never stretched) and sit in the middle of the screen, with the board widened to the screen shape where they support it.
  let cw = 0, ch = 520, bw = 0, off = 0, scale = 2, fit = 1;
  const canvas = el('canvas', { className: 'board', ariaLabel: def.title, tabIndex: 0 });
  const c = canvas.getContext('2d');
  function layout() {
    const RM = room();
    if (fluid) {
      const asp = RM.w / RM.h; if (asp >= 0.69) { ch = asp > 1.2 ? 500 : 520; cw = Math.round(ch * asp); } else { cw = MIN_W; ch = Math.round(MIN_W / asp); }
      setSize(cw, ch); bw = W; cw = bw; ch = H; off = 0; SAFE.l = RM.l * cw / RM.w; SAFE.r = RM.r * cw / RM.w; fit = RM.w / cw;
      canvas.style.width = '100%'; canvas.style.height = '100%';
    } else {
      const screenW = Math.min(MAX_W, Math.max(MIN_W, Math.round(520 * RM.wi / RM.h)));
      ch = 520; setSize(def.wide ? screenW : MIN_W, 520); SAFE.l = SAFE.r = 0; bw = def.wide ? W : MIN_W; cw = def.wide ? bw : screenW; off = (cw - bw) / 2; fit = Math.min(RM.wi / cw, RM.h / ch);
      canvas.style.width = Math.floor(cw * fit) + 'px'; canvas.style.height = Math.floor(ch * fit) + 'px';
    }
    const shown = cw * fit, dpr = window.devicePixelRatio || 1;
    scale = def.res ? Math.min(4, Math.max(1.5, Math.round(shown * dpr * def.res / cw * 2) / 2)) : Math.min(4, Math.max(2, Math.round(shown * dpr / cw))); // heavy games can ask for a lighter canvas (def.res) and a frame cap (def.fps)
    canvas.width = Math.round(cw * scale); canvas.height = Math.round(ch * scale); c.setTransform(1, 0, 0, 1, 0, 0); c.scale(scale, scale);
    redraw = true;
  }
  let redraw = true;
  layout();
  const game = prep(def.make(level, random(seed), up, extra));
  window.arcadeDebug?.(game);
  const score = el('b', {}, '0'), mid = el('b', {}, ''), clock = el('b', {}, '');
  const resume = el('button', { className: 'big', onclick: () => setPaused(false) }, 'Resume');
  const pauseBox = el('div', { className: 'pausebox', hidden: true }, el('h2', {}, 'Paused'), resume, el('button', { className: 'big alt', onclick: () => quit() }, 'Quit level'));
  const pause = el('button', { className: 'mini', onclick: () => setPaused(true) }, 'Pause');
  const node = el('div', { className: 'stage', style: `--ar: ${cw / ch}` },
    el('p', { className: 'hud' }, el('span', {}, 'Score ', score), mid, clock, pause),
    el('div', { className: 'boardwrap' }, canvas, pauseBox));

  let running = false, paused = false, closed = false, t = 0, acc = 0, last = 0, raf = 0, endAt = -1, lastDraw = 0;
  const limit = seconds(level);
  const at = e => { const r = canvas.getBoundingClientRect(); return { x: Math.min(bw, Math.max(0, (e.clientX - r.left) / r.width * cw - off)), y: Math.min(ch, Math.max(0, (e.clientY - r.top) / r.height * ch)) }; };
  const live = () => running && !paused && endAt < 0;
  // Each finger is tracked on its own, so games can use two thumbs.
  const pointers = new Map();
  canvas.onpointerdown = e => { e.preventDefault(); game.touch = e.pointerType === 'touch'; canvas.setPointerCapture?.(e.pointerId); const p = at(e); pointers.set(e.pointerId, p); if (live()) game.down?.(p.x, p.y, e.pointerId); };
  canvas.onpointermove = e => { if (pointers.has(e.pointerId) && live()) { const p = at(e); game.move?.(p.x, p.y, e.pointerId); } };
  const release = e => { const from = pointers.get(e.pointerId); if (from && live()) { const p = at(e); game.up?.(p.x, p.y, from, e.pointerId); } pointers.delete(e.pointerId); };
  canvas.onpointerup = release; canvas.onpointercancel = release;
  // A hovering mouse can steer games that follow the pointer.
  canvas.onmousemove = e => { if (!pointers.size && live() && e.buttons === 0) { const p = at(e); game.hover?.(p.x, p.y); } };

  let tapping = false;
  const keydown = e => {
    if (e.code === 'Escape') { if (running && endAt < 0) setPaused(!paused); return; }
    if (!GAME_KEYS.has(e.code)) return;
    e.preventDefault();
    if (e.repeat || !live()) return;
    game.keys.add(e.code);
    game.key?.(e.code, true);
    if (def.tapKey && TAP_KEYS.has(e.code) && !tapping) { tapping = true; game.down?.(bw / 2, H / 2); }
  };
  const keyup = e => {
    game.keys.delete(e.code);
    if (live()) game.key?.(e.code, false);
    if (tapping && TAP_KEYS.has(e.code) && ![...game.keys].some(k => TAP_KEYS.has(k))) { tapping = false; if (live()) game.up?.(bw / 2, H / 2, { x: bw / 2, y: H / 2 }); }
  };
  const hide = () => { if (document.hidden && running && endAt < 0) setPaused(true); };
  addEventListener('keydown', keydown); addEventListener('keyup', keyup);
  document.addEventListener('visibilitychange', hide);
  addEventListener('blur', hide);
  let resizeT = 0; const onResize = () => { clearTimeout(resizeT); resizeT = setTimeout(() => { if (!closed) layout(); }, 120); };
  addEventListener('resize', onResize); addEventListener('orientationchange', onResize);

  function setPaused(on) {
    if (!running || endAt >= 0) return;
    paused = on; pauseBox.hidden = !on; last = performance.now(); redraw = true;
    if (!on) { game.keys.clear(); tapping = false; canvas.focus({ preventScroll: true }); } else resume.focus?.({ preventScroll: true });
  }
  function readout() {
    score.textContent = Math.round(game.score);
    clock.textContent = limit ? `Time ${Math.max(0, Math.ceil(limit - t))}` : '';
    mid.textContent = (game.hud?.() ?? level.name ?? '');
  }
  function step() {
    t += STEP; game.now = t;
    game.update(STEP, t);
    if (endAt < 0 && (game.finished || (limit && t >= limit))) { game.finished = true; endAt = t + (game.outro ?? 0.7); game.lock?.(); }
  }
  function frame(ts) {
    raf = requestAnimationFrame(frame);
    if (def.fps && ts - lastDraw < 1000 / def.fps - 3) return; lastDraw = ts; // frame cap: skip this screen refresh
    const dt = Math.min(0.1, (ts - last) / 1000); last = ts;
    if (running && !paused) {
      acc += dt;
      while (acc >= STEP && !closed) { acc -= STEP; step(); if (endAt >= 0 && t >= endAt) return finish(); }
    }
    // While paused (after one last frame) or with the page hidden, nothing needs drawing.
    const skipDraw = document.hidden || (paused && !redraw); redraw = false;
    if (!skipDraw) { c.fillStyle = '#1d2433'; c.fillRect(0, 0, cw, ch); c.save(); c.beginPath(); c.rect(0, 0, cw, ch); c.clip();
    if (off) { c.save(); c.translate(off, 0); c.beginPath(); c.rect(0, 0, bw, H); c.clip(); game.paint(c); c.restore(); fillSides(c, canvas, scale, off, bw); sideCards(c, def, level, game, t, limit, off, bw, cw); } else game.paint(c); c.restore(); }
    while (game.sounds.length) { const s = game.sounds.shift(); if (typeof s === 'string') play(s); else if (s.voice) voice(s.voice, s.freq, s.delay, s.len, s.vol); else play(s.name, s.delay); }
    if (game.ambient) ambience(running && !paused && !closed ? game.ambient() : null);
    readout();
  }
  function finish() {
    stop();
    onEnd({ score: Math.round(game.score), win: game.win, failed: !!game.failed, summary: game.summary?.(), gems: Math.floor(game.gems || 0), seed });
  }
  // Quitting an endless game (Miles) keeps the trip, just like holding END TRIP: the distance, the gems and the record are banked first.
  function quit() { if (def.single && !closed && running) { game.lock?.(); onSave?.({ score: Math.round(game.score), summary: game.summary?.() }); } stop(); onQuit?.(); }
  function stop() {
    closed = true; running = false; cancelAnimationFrame(raf); if (game.ambient) ambience(null);
    removeEventListener('keydown', keydown); removeEventListener('keyup', keyup);
    document.removeEventListener('visibilitychange', hide); removeEventListener('blur', hide); removeEventListener('resize', onResize); removeEventListener('orientationchange', onResize);
    setSize(MIN_W, 520); SAFE.l = SAFE.r = 0;
  }
  // Show the first frame right away, but only run once the 3, 2, 1 is done.
  last = performance.now();
  raf = requestAnimationFrame(frame);
  readout();
  return { node, game, stop, canvas, start() { running = true; last = performance.now(); canvas.focus({ preventScroll: true }); } };
}
