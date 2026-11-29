// Cupcake Cafe: a cupcake line. Liners ride a conveyor past a row of spouts: pour the right batter, pipe the right frosting,
// shake on sprinkles and drop a topper, all while the cupcake is under that spout. Every cupcake carries its order, so you
// work several at once (two thumbs) and the belt never waits. Hold a spout to pour; let go before it spills.
import { shade, poly, gem, gradient, words } from '../lowpoly.js';
import { W, H, base, clamp } from '../kit.js';

const BELT_Y = 322, RAIL_Y = 196, WINDOW = 36, REACH = 24;
const BATTER = { '#f1d9a0': 'Vanilla', '#7a4a30': 'Choco', '#f2a0b8': 'Berry', '#a9dcc0': 'Mint' };
const FROST = { '#f7a8c4': 'Pink', '#fffaf0': 'Cream', '#7a4a30': 'Choco', '#8fd6b0': 'Mint', '#ffe27a': 'Lemon', '#b793e0': 'Grape' };
const SPR = ['#e0508a', '#3fa9d8', '#ffd45c', '#58bf6e', '#ffffff'];
const LINERS = ['#e0508a', '#3fa9d8', '#e8a02c', '#6d4fa3'];
const KIND_NAME = { batter: 'BATTER', frost: 'FROST', sprinkles: 'SPRINKLES', topper: 'TOPPER' };

export default {
  id: 'cupcakes', title: 'Cupcake Cafe', tag: 'Skill', color: '#f7a8c4', deep: true, wide: true,
  blurb: 'Work the cupcake line. Liners ride the conveyor past the spouts: pour the batter, pipe the frosting, shake on sprinkles and drop the topper.',
  how: 'Each cupcake shows its order above it. Hold the batter or frosting spout with the right flavor while the cupcake is under it, and let go when it is full. Sprinkles and the topper are one tap each as the cupcake passes. The strip at the top shows the orders coming next. Holding or tapping with nothing under it makes a mess. Use two fingers: the belt does not wait.',
  keys: 'Mouse or touch. On a keyboard, hold keys 1 to 8 for the spouts from left to right.',
  levels: [
    { name: 'Pink Swirls', who: 'Nora', cups: 6, speed: 34, gap: 3.6, opts: { frost: ['#f7a8c4', '#fffaf0'] }, stars: [320, 580, 820] },
    { name: 'Sprinkle Party', who: 'Ellie', cups: 8, speed: 34, gap: 3.6, opts: { frost: ['#fffaf0', '#8fd6b0', '#ffe27a'], sprinkles: true }, stars: [320, 580, 820] },
    { name: 'Fresh Batch', who: 'Ruby', cups: 8, speed: 34, gap: 3.6, opts: { batter: ['#7a4a30', '#f1d9a0'], frost: ['#fffaf0', '#f7a8c4', '#7a4a30'], topper: true }, stars: [320, 580, 820] },
    { name: 'Birthday Box', who: 'Jade', cups: 10, speed: 34, gap: 3.6, opts: { batter: ['#f1d9a0', '#7a4a30', '#f2a0b8'], frost: ['#b793e0', '#fffaf0', '#ffe27a'], sprinkles: true }, stars: [320, 580, 820] },
    { name: 'Grand Bakeoff', who: 'Sofia', cups: 12, speed: 34, gap: 3.6, opts: { batter: ['#7a4a30', '#a9dcc0', '#f1d9a0'], frost: ['#fffaf0', '#7a4a30', '#b793e0'], sprinkles: true, topper: true }, stars: [320, 580, 820] },
  ].map(l => ({ ...l, seconds: Math.ceil(l.cups * l.gap + 420 / l.speed + 8) })),
  make(level, rand) {
    const o = level.opts, spouts = [];
    for (const kind of ['batter', 'frost']) for (const col of o[kind] ?? []) spouts.push({ kind, col, name: (kind === 'batter' ? BATTER : FROST)[col] });
    if (o.sprinkles) spouts.push({ kind: 'sprinkles', col: '#e0508a', name: 'Sprinkles' });
    if (o.topper) spouts.push({ kind: 'topper', col: '#d32f4a', name: 'Cherry' });
    const S = spouts.length, span = (W - 44) / S; spouts.forEach((s, k) => { s.x = 22 + span * (k + 0.5); s.i = k; });
    const speed = level.speed, rate = speed / (0.5 * WINDOW), pick = list => list[Math.floor(rand() * list.length)];
    const orders = Array.from({ length: level.cups }, (_, i) => ({ batter: o.batter ? pick(o.batter) : null, frost: pick(o.frost), sprinkles: !!o.sprinkles && rand() < 0.6, topper: !!o.topper && rand() < 0.6, liner: LINERS[i % LINERS.length] }));
    const scoreCup = cp => {
      const parts = []; const w = cp.want;
      if (o.batter) parts.push(cp.batter === w.batter ? clamp(cp.fill, 0, 1) * (cp.fill > 1.2 ? 0.85 : 1) : 0.15 * clamp(cp.fill, 0, 1));
      parts.push(cp.frost === w.frost ? clamp(cp.swirl, 0, 1) * (cp.swirl > 1.2 ? 0.85 : 1) : 0.15 * clamp(cp.swirl, 0, 1));
      if (w.sprinkles) parts.push(cp.sprinkles ? 1 : 0);
      if (w.topper) parts.push(cp.topper ? 1 : 0);
      return parts.reduce((a, b) => a + b, 0) / parts.length;
    };
    return base({
      level, spouts, orders, scoreCup, speed, rate, cups: [], spawned: 0, served: 0, scores: [], perfect: 0, held: new Map(), splats: [], splatN: 0, spillAt: -9, spill: new Map(), hint: '', hintAt: -9, final: false, nextAt: 0.8, belt: 0, tick: 0,
      calc() { const sum = this.scores.reduce((a, b) => a + b, 0); return Math.max(0, Math.round(900 * sum / level.cups - this.splatN * 15)); },
      hud() { return `Cup ${Math.min(level.cups, this.served + 1)}/${level.cups}`; },
      lock() {
        const m = this.calc() / 900;
        this.final = true; this.held.clear(); this.score = Math.round(this.calc() + 100 * (this.perfect / level.cups));
        this.say(m >= 0.85 ? 'Delicious!' : m >= 0.5 ? 'Tasty!' : 'Hmm...', m >= 0.5 ? '#1f7a4a' : '#c43d2b'); this.sfx(m >= 0.5 ? 'win' : 'buzz'); this.outro = 1.2;
        if (m >= 0.85) this.fx.burst(this.now, W / 2, 200, ['#ff9ac9', '#ffe06a', '#7fd0ff', '#ffffff'], { n: 26, speed: 220 });
      },
      say2(t) { if (this.now - this.hintAt > 1.8) { this.hintAt = this.now; this.hint = t; } },
      cupUnder(x) { let best = null, bd = REACH; for (const cp of this.cups) { const d = Math.abs(cp.x - x); if (d < bd) { bd = d; best = cp; } } return best; },
      spoutAt(x, y) { if (y < RAIL_Y - 30) return null; let best = null, bd = span / 2 + 1; for (const s of spouts) { const d = Math.abs(s.x - x); if (d < bd) { bd = d; best = s; } } return best; },
      press(s, id) {
        if (this.final || this.finished) return;
        if (s.kind === 'topper' || s.kind === 'sprinkles') {
          const cp = this.cupUnder(s.x), top = s.kind === 'topper';
          if (cp && cp.x > 0) { if (top ? !cp.topper : !cp.sprinkles) { if (top) cp.topper = true; else cp.sprinkles = 1; this.sfx('ding'); this.fx.burst(this.now, cp.x, BELT_Y - 70, top ? ['#ffffff', '#ffe06a'] : SPR, { n: 6, speed: 90 }); } }
          else { this.splatN++; this.splats.push({ x: s.x + (rand() - 0.5) * 8, y: BELT_Y + 6, col: top ? '#d32f4a' : '#e0508a', r: 5 }); this.say2('Nothing under the ' + (top ? 'topper' : 'sprinkles')); this.sfx('hit'); }
          return;
        }
        this.held.set(id, s); this.sfx('click');
      },
      down(x, y, id = 0) { const s = this.spoutAt(x, y); if (s) this.press(s, id); },
      up(x, y, from, id = 0) { this.held.delete(id); },
      key(code, on) { const m = /^Digit(\d)$/.exec(code); if (!m) return; const s = spouts[m[1] - 1]; if (!s) return; if (on) this.press(s, 'k' + m[1]); else this.held.delete('k' + m[1]); },
      update(dt, t) {
        this.tick++; this.belt = (this.belt + speed * dt) % 24;
        if (this.final) return;
        // New cupcakes come out at the left end of the belt.
        if (this.spawned < level.cups && t >= this.nextAt) {
          const w = orders[this.spawned], base0 = o.batter ? null : '#f1d9a0';
          this.cups.push({ x: -30, want: w, batter: base0, fill: o.batter ? 0 : 1, frost: null, swirl: 0, sprinkles: 0, topper: false, id: this.spawned });
          this.spawned++; this.nextAt = t + level.gap;
        }
        for (const cp of this.cups) cp.x += speed * dt;
        // Hold a spout: whatever is under it fills. Nothing under it and you spill.
        const active = new Set();
        for (const s of this.held.values()) active.add(s);
        for (const s of spouts) {
          if (s.kind === 'topper' || s.kind === 'sprinkles') continue;
          if (!active.has(s)) { this.spill.delete(s); continue; }
          const cp = this.cupUnder(s.x);
          if (!cp) {
            const w = (this.spill.get(s) ?? 0) + dt; this.spill.set(s, w);
            if (w > 0.3) { this.spill.set(s, 0); this.splatN++; this.splats.push({ x: s.x + (rand() - 0.5) * 10, y: BELT_Y + 4 + rand() * 8, col: s.col, r: 5 + rand() * 3 }); this.say2('Spill! Hold only while a cupcake is under'); this.sfx('hit'); }
            continue;
          }
          this.spill.set(s, 0);
          if (s.kind === 'batter') { if (cp.batter !== s.col) { cp.batter = s.col; cp.fill = Math.min(cp.fill, 0.2); } cp.fill = Math.min(1.25, cp.fill + dt * rate); }
          else if (s.kind === 'frost') { if (cp.frost !== s.col) { cp.frost = s.col; cp.swirl = Math.min(cp.swirl, 0.2); } cp.swirl = Math.min(1.25, cp.swirl + dt * rate); }
          if (this.now - (this.pourAt ?? -9) > 0.14) { this.pourAt = this.now; this.sfx('dye'); }
        }
        // Cupcakes that reach the serving window are scored.
        for (const cp of this.cups) if (cp.x > W + 28 && !cp.done) {
          cp.done = true; const sc = scoreCup(cp); this.scores.push(sc); this.served++;
          if (sc >= 0.88) { this.perfect++; this.say('Perfect!', '#1f5f9e'); this.sfx('ding'); } else if (sc >= 0.6) { this.say('Nice!'); this.sfx('coin'); } else { this.say('Oops', '#c43d2b'); this.sfx('buzz'); }
        }
        this.cups = this.cups.filter(cp => !cp.done);
        if (this.tick % 6 === 0) this.score = this.calc();
        if (this.served >= level.cups) this.end(true);
      },
      draw(c) { scene(c, this, level); },
    });
  },
};

function drawCup(c, cp, x, top, t) {
  const hw = 24, liner = cp.want.liner, fill = clamp(cp.fill, 0, 1.15);
  poly(c, liner, [[x - hw, top], [x + hw, top], [x + hw * 0.72, top + 34], [x - hw * 0.72, top + 34]]);
  for (let k = 0; k < 4; k++) poly(c, shade(liner, k % 2 ? 0.18 : -0.18), [[x - hw + k * hw * 0.5, top], [x - hw + (k + 1) * hw * 0.5, top], [x - hw * 0.72 + (k + 1) * hw * 0.36, top + 34], [x - hw * 0.72 + k * hw * 0.36, top + 34]]);
  poly(c, '#d9d2c4', [[x - hw * 0.96, top], [x + hw * 0.96, top], [x + hw * 0.9, top - 3], [x - hw * 0.9, top - 3]]);
  const col = cp.batter ?? '#e9e3d6';
  if (fill > 0) { const h = 20 * Math.min(1, fill); poly(c, col, [[x - hw * 0.94, top - 2], [x - hw * 0.8, top - h * 0.8], [x - hw * 0.4, top - h], [x + hw * 0.4, top - h], [x + hw * 0.8, top - h * 0.8], [x + hw * 0.94, top - 2]]); poly(c, shade(col, 0.18), [[x - hw * 0.94, top - 2], [x - hw * 0.8, top - h * 0.8], [x - hw * 0.5, top - h * 0.95], [x - hw * 0.5, top - 2]]); }
  if (cp.swirl > 0 && cp.frost) {
    const n = Math.max(1, Math.ceil(clamp(cp.swirl, 0, 1.15) * 3));
    for (let k = 0; k < n; k++) { const wd = (hw * 1.05 - k * 7) * (k === n - 1 ? 0.7 + 0.3 * Math.min(1, cp.swirl * 3 - k) : 1); gem(c, k % 2 ? shade(cp.frost, 0.12) : cp.frost, x, top - 18 - k * 8, Math.max(6, wd), 7, { sides: 12, depth: 0.2 }); }
  }
  if (cp.sprinkles > 0) for (let k = 0; k < Math.min(10, Math.ceil(cp.sprinkles * 8)); k++) { c.save(); c.translate(x + ((k * 17) % 31) - 15, top - 22 - (k * 7) % 14); c.rotate(k * 1.3); c.fillStyle = SPR[k % SPR.length]; c.fillRect(-3, -1, 6, 2.4); c.restore(); }
  if (cp.topper) { const ty = top - 18 - Math.max(1, Math.ceil(clamp(cp.swirl, 0, 1.15) * 3)) * 8 - 2; gem(c, '#d32f4a', x, ty, 7, 7, { sides: 9, depth: 0.4 }); c.strokeStyle = '#3b6b3a'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, ty - 6); c.quadraticCurveTo(x + 4, ty - 14, x + 9, ty - 15); c.stroke(); }
}

function ticket(c, cp, x, level, y0 = BELT_Y + 37) {
  const w = cp.want, items = [];
  if (level.opts.batter) items.push(['batter', w.batter, cp.batter === w.batter && cp.fill >= 0.8]);
  items.push(['frost', w.frost, cp.frost === w.frost && cp.swirl >= 0.8]);
  if (w.sprinkles) items.push(['sprinkles', '#e0508a', cp.sprinkles >= 0.8]);
  if (w.topper) items.push(['topper', '#d32f4a', cp.topper]);
  const wd = items.length * 16 + 6, x0 = x - wd / 2;
  poly(c, 'rgba(255,250,240,.92)', [[x0, y0], [x0 + wd, y0], [x0 + wd, y0 + 22], [x0, y0 + 22]]);
  c.strokeStyle = 'rgba(138,47,90,.6)'; c.lineWidth = 1.2; c.strokeRect(x0, y0, wd, 22);
  items.forEach(([kind, col, ok], k) => {
    const ix = x0 + 11 + k * 16, iy = y0 + 11;
    if (kind === 'batter') { c.fillStyle = col; c.fillRect(ix - 5, iy - 5, 10, 10); c.strokeStyle = '#8a5a3a'; c.lineWidth = 1; c.strokeRect(ix - 5, iy - 5, 10, 10); }
    else if (kind === 'frost') { gem(c, col, ix, iy, 6, 5, { sides: 8, depth: 0.2 }); }
    else if (kind === 'sprinkles') { SPR.slice(0, 3).forEach((sc, q) => { c.fillStyle = sc; c.fillRect(ix - 5 + q * 3.4, iy - 3 + (q % 2) * 4, 3.4, 1.8); }); }
    else gem(c, col, ix, iy, 5, 5, { sides: 8, depth: 0.3 });
    if (ok) { c.strokeStyle = '#1f7a4a'; c.lineWidth = 2.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(ix - 4, iy + 1); c.lineTo(ix - 1, iy + 4); c.lineTo(ix + 5, iy - 4); c.stroke(); }
  });
}

function scene(c, g, level) {
  const t = g.now;
  c.fillStyle = gradient(c, 0, 420, '#fde3ec', '#f9c4d6'); c.fillRect(0, 0, W, H);
  for (let i = 0, n = Math.ceil(W / 60) + 1; i < n; i++) poly(c, i % 2 ? 'rgba(255,255,255,.14)' : 'rgba(255,255,255,.04)', [[i * 60 - 20, 0], [i * 60 + 24, 0], [i * 60 - 6, 330]]);
  poly(c, '#fff7ee', [[0, 400], [W, 400], [W, H], [0, H]]); poly(c, '#f3d5bf', [[0, 400], [W, 400], [W, 408], [0, 408]]);
  // The rail the spouts hang from, and the belt.
  poly(c, '#8a93a3', [[0, RAIL_Y], [W, RAIL_Y], [W, RAIL_Y + 8], [0, RAIL_Y + 8]]); poly(c, '#b6bdca', [[0, RAIL_Y], [W, RAIL_Y], [W, RAIL_Y + 3], [0, RAIL_Y + 3]]);
  poly(c, '#4a4f5c', [[0, BELT_Y + 2], [W, BELT_Y + 2], [W, BELT_Y + 34], [0, BELT_Y + 34]]); poly(c, '#5d6372', [[0, BELT_Y + 2], [W, BELT_Y + 2], [W, BELT_Y + 8], [0, BELT_Y + 8]]);
  for (let x = -24 + g.belt; x < W + 24; x += 24) poly(c, 'rgba(255,255,255,.14)', [[x, BELT_Y + 12], [x + 10, BELT_Y + 12], [x + 16, BELT_Y + 30], [x + 6, BELT_Y + 30]]);
  // The serving window at the right end.
  poly(c, 'rgba(31,122,74,.5)', [[W - 26, BELT_Y - 70], [W, BELT_Y - 70], [W, BELT_Y + 34], [W - 26, BELT_Y + 34]]); words(c, 'SERVE', W - 13, BELT_Y - 40, 9, '#ffffff', '#1f5a3a');
  // Group labels and the spouts.
  const groups = []; for (const s of g.spouts) { const last = groups[groups.length - 1]; if (last && last.kind === s.kind) last.xs.push(s.x); else groups.push({ kind: s.kind, xs: [s.x] }); }
  for (const gr of groups) words(c, KIND_NAME[gr.kind], (gr.xs[0] + gr.xs[gr.xs.length - 1]) / 2, RAIL_Y - 14, 9, '#8a2f5a');
  for (const s of g.spouts) {
    const on = [...g.held.values()].includes(s), cp = g.cupUnder(s.x), x = s.x;
    if (s.kind === 'batter') { poly(c, '#cfd5df', [[x - 13, RAIL_Y + 8], [x + 13, RAIL_Y + 8], [x + 4, RAIL_Y + 36], [x - 4, RAIL_Y + 36]]); poly(c, s.col, [[x - 11, RAIL_Y + 12], [x + 11, RAIL_Y + 12], [x + 8, RAIL_Y + 22], [x - 8, RAIL_Y + 22]]); poly(c, '#8a93a3', [[x - 3, RAIL_Y + 36], [x + 3, RAIL_Y + 36], [x + 3, RAIL_Y + 50], [x - 3, RAIL_Y + 50]]); }
    else if (s.kind === 'frost') { poly(c, '#fffaf0', [[x - 12, RAIL_Y + 8], [x + 12, RAIL_Y + 8], [x + 4, RAIL_Y + 44], [x - 4, RAIL_Y + 44]]); poly(c, '#e8dcc6', [[x, RAIL_Y + 8], [x + 12, RAIL_Y + 8], [x + 4, RAIL_Y + 44], [x, RAIL_Y + 44]]); gem(c, s.col, x, RAIL_Y + 46, 5, 4, { sides: 6, depth: 0.2 }); poly(c, s.col, [[x - 11, RAIL_Y + 12], [x + 11, RAIL_Y + 12], [x + 9, RAIL_Y + 20], [x - 9, RAIL_Y + 20]]); }
    else if (s.kind === 'sprinkles') { poly(c, '#e8f5ff', [[x - 12, RAIL_Y + 12], [x + 12, RAIL_Y + 12], [x + 14, RAIL_Y + 50], [x - 14, RAIL_Y + 50]]); poly(c, '#e0508a', [[x - 12, RAIL_Y + 8], [x + 12, RAIL_Y + 8], [x + 12, RAIL_Y + 14], [x - 12, RAIL_Y + 14]]); SPR.forEach((sc, k) => { c.fillStyle = sc; c.fillRect(x - 9 + (k * 7) % 16, RAIL_Y + 20 + (k * 9) % 24, 5, 2.2); }); }
    else { poly(c, '#cfd5df', [[x - 14, RAIL_Y + 8], [x + 14, RAIL_Y + 8], [x + 10, RAIL_Y + 30], [x - 10, RAIL_Y + 30]]); gem(c, '#d32f4a', x - 5, RAIL_Y + 14, 6, 6, { sides: 9, depth: 0.4 }); gem(c, '#d32f4a', x + 5, RAIL_Y + 15, 6, 6, { sides: 9, depth: 0.4 }); }
    if (on && s.kind !== 'topper') { const tip = s.kind === 'batter' ? RAIL_Y + 50 : s.kind === 'frost' ? RAIL_Y + 50 : RAIL_Y + 50, end = cp ? BELT_Y - 40 : BELT_Y + 8; c.globalAlpha = 0.9; poly(c, s.kind === 'sprinkles' ? '#ffd45c' : s.col, [[x - 3, tip], [x + 3, tip], [x + 2, end], [x - 2, end]]); c.globalAlpha = 1; }
  }
  // Cupcakes and their orders.
  for (const cp of g.cups) { drawCup(c, cp, cp.x, BELT_Y - 34, t); if (cp.x > -10 && cp.x < W - 20) ticket(c, cp, cp.x, level); }
  for (const s of g.splats) { c.globalAlpha = 0.85; gem(c, s.col, s.x, s.y, s.r, s.r * 0.7, { sides: 7, depth: 0 }); } c.globalAlpha = 1;
  // The buttons under the belt: hold one to pour from the spout above it.
  poly(c, 'rgba(60,20,45,.9)', [[0, BELT_Y + 64], [W, BELT_Y + 64], [W, H], [0, H]]);
  const span = (W - 44) / g.spouts.length;
  for (const s of g.spouts) {
    const on = [...g.held.values()].includes(s), x0 = s.x - span / 2 + 2, x1 = s.x + span / 2 - 2, y0 = BELT_Y + 72, y1 = H - 10;
    poly(c, on ? '#ffffff' : '#1d1b16', [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]); poly(c, s.kind === 'topper' ? '#d32f4a' : s.col, [[x0 + 3, y0 + 3], [x1 - 3, y0 + 3], [x1 - 3, y1 - 3], [x0 + 3, y1 - 3]]);
    const light = ['#fffaf0', '#ffe27a', '#f1d9a0', '#a9dcc0', '#8fd6b0', '#f7a8c4', '#f2a0b8'].includes(s.col) && s.kind !== 'topper';
    words(c, s.name.length > 6 && span < 46 ? s.name.slice(0, 5) : s.name, s.x, y1 - 14, span < 46 ? 8 : 10, light ? '#1d1b16' : '#ffffff');
  }
  if (!g.final && g.spawned < level.cups) {
    words(c, 'NEXT', 24, 82, 10, '#fffaf0', '#8a2f5a');
    for (let k = 0, n = Math.min(Math.floor((W - 70) / 76), level.cups - g.spawned); k < n; k++) ticket(c, { want: g.orders[g.spawned + k], batter: null, fill: 0, frost: null, swirl: 0, sprinkles: 0, topper: false }, 76 + k * 76, level, 66);
  }
  words(c, `${level.who}: ${level.name}`, W / 2, 24, 17, '#fffaf0', '#8a2f5a');
  words(c, `Served ${g.served} of ${level.cups}`, W / 2, 52, 13, '#fffaf0', '#8a2f5a');
  if (!g.final) { if (t - g.hintAt < 1.8) words(c, g.hint, W / 2, 120, 14, '#fffaf0', '#8a2f5a'); else if (t < 7) { c.globalAlpha = clamp(7 - t, 0, 1); words(c, 'Hold batter and frosting, tap sprinkles and topper', W / 2, 120, 13, '#fffaf0', '#8a2f5a'); c.globalAlpha = 1; } }
}
