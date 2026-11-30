// Polish Parlor: a nail salon. Read the order card, pick tools from the bar and give the customer a manicure:
// file the tips smooth, paint every nail without smudging, stick on gems, and finish with a shiny top coat.
import { shade, poly, gem, beam, gradient, words, shadow } from '../lowpoly.js';
import { W, H, base, clamp, BAD, GREAT } from '../kit.js';

const BAR_Y = 474;
const GX = 16, GY = 22, BRUSH = 14;
const COLORS = ['#e0508a', '#6d4fa3', '#2fa3b5', '#e8a02c', '#c8412b', '#3fae5a', '#f4efe3', '#2a2f3d'];
const COLOR_NAME = { '#e0508a': 'Pink', '#6d4fa3': 'Purple', '#2fa3b5': 'Teal', '#e8a02c': 'Gold', '#c8412b': 'Red', '#3fae5a': 'Green', '#f4efe3': 'White', '#2a2f3d': 'Black' };
const GEMS = ['#7fd0ff', '#ff9ac9', '#ffe06a'];
const STICKERS = ['heart', 'star', 'moon', 'flower'], STICKER_COL = { heart: '#ff5a8a', star: '#ffd23c', moon: '#8fb8ff', flower: '#ff9ad0' };
const PATTERNS = [['stripes', 'Stripes'], ['dots', 'Polka dots'], ['tip', 'French tip'], ['checks', 'Checks']];
// A sticker: a flat shape with a white edge, centered on (x, y), about r wide.
function drawSticker(c, kind, x, y, r) {
  const path = () => {
    c.beginPath();
    if (kind === 'heart') { c.moveTo(x, y + r * 0.9); c.bezierCurveTo(x - r * 1.6, y - r * 0.1, x - r * 0.8, y - r * 1.25, x, y - r * 0.45); c.bezierCurveTo(x + r * 0.8, y - r * 1.25, x + r * 1.6, y - r * 0.1, x, y + r * 0.9); }
    else if (kind === 'star') { for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, d = k % 2 ? r * 0.45 : r * 1.1; c[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * d, y + Math.sin(a) * d); } c.closePath(); }
    else if (kind === 'moon') { c.arc(x, y, r, 0, 7); }
    else { for (let k = 0; k < 5; k++) { const a = k * Math.PI * 2 / 5; c.moveTo(x + Math.cos(a) * r * 0.6 + r * 0.5, y + Math.sin(a) * r * 0.6); c.arc(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * 0.5, 0, 7); } }
  };
  c.save(); c.lineJoin = 'round'; path(); c.lineWidth = Math.max(2, r * 0.4); c.strokeStyle = '#ffffff'; c.stroke(); c.fillStyle = kind === 'moon' ? '#ffffff' : STICKER_COL[kind]; path(); c.fill();
  if (kind === 'moon') { c.save(); c.beginPath(); c.arc(x, y, r * 0.88, 0, 7); c.clip(); c.beginPath(); c.rect(x - 2 * r, y - 2 * r, 4 * r, 4 * r); c.arc(x + r * 0.45, y - r * 0.1, r * 0.8, 0, 7); c.fillStyle = STICKER_COL.moon; c.fill('evenodd'); c.restore(); }
  if (kind === 'flower') { c.beginPath(); c.arc(x, y, r * 0.3, 0, 7); c.fillStyle = '#ffd23c'; c.fill(); }
  c.restore();
}
// A pattern laid over a nail (local space, half width hw, half length hl), clipped by the caller.
function drawPattern(c, kind, hw, hl, col) {
  c.save(); c.fillStyle = col; c.strokeStyle = col;
  if (kind === 'stripes') { c.lineWidth = hw * 0.22; for (let k = -6; k <= 6; k++) { const x0 = k * hw * 0.5; c.beginPath(); c.moveTo(x0 - hl * 0.5, -hl * 1.1); c.lineTo(x0 + hl * 0.5, hl * 1.1); c.stroke(); } }
  else if (kind === 'dots') { for (let r = 0, y = -hl; y < hl + 4; y += hw * 0.55, r++) for (let x = -hw - (r % 2) * hw * 0.28; x < hw + 4; x += hw * 0.56) { c.beginPath(); c.arc(x, y, hw * 0.14, 0, 7); c.fill(); } }
  else if (kind === 'tip') { c.beginPath(); c.moveTo(-hw * 1.3, -hl * 1.2); c.lineTo(hw * 1.3, -hl * 1.2); c.lineTo(hw * 1.3, -hl * 0.6); c.quadraticCurveTo(0, -hl * 0.2, -hw * 1.3, -hl * 0.6); c.closePath(); c.fill(); }
  else { const q = hw * 0.5; for (let r = -6; r < 6; r++) for (let k = -3; k < 3; k++) if ((r + k) % 2 === 0) c.fillRect(k * q, r * q, q, q); }
  c.restore();
}
const FREE_TOOLS = [['shape', 'FILE'], ['color', 'POLISH'], ['pattern', 'PATTERN'], ['gems', 'GEMS'], ['stickers', 'STICKERS']];
const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

// The hand: back of a hand, fingers up. Each finger is given by its tip point, its lean (degrees) and its width.
const FING = [[40, 262, -9, 54], [113, 186, -2, 60], [184, 158, 2, 64], [254, 192, 8, 60], [314, 344, 0, 72, 0.52, 0.84, 0]].map(([tx, ty, a, w, hk = 0.6, hwk = 1, off = 0]) => {
  const r = a * Math.PI / 180;
  return { tx, ty, a: r, ca: Math.cos(r), sa: Math.sin(r), w, hw: w * 0.37 * hwk, hl: w * hk, off: w * off, cx: 0, cy: 0 };
});
// A thumb is turned a little onto its side, so its nail is narrower and sits toward the outer edge (off), with more pad showing on the inside.
FING.forEach(f => { const d = f.hl + f.w * 0.11; f.cx = f.tx - f.sa * d + f.ca * f.off; f.cy = f.ty + f.ca * d + f.sa * f.off; });
const toLocal = (f, x, y) => { const dx = x - f.cx, dy = y - f.cy; return [dx * f.ca + dy * f.sa, -dx * f.sa + dy * f.ca]; };
const toWorld = (f, lx, ly) => [f.cx + lx * f.ca - ly * f.sa, f.cy + lx * f.sa + ly * f.ca];
const inLocal = (f, lx, ly) => {
  const { hw, hl } = f; if (Math.abs(lx) > hw || Math.abs(ly) > hl) return false;
  if (ly < -hl + hw) { const dy = ly + hl - hw; return lx * lx + dy * dy <= hw * hw; }
  if (ly > hl - hw * 0.5) { const dx = lx / hw, dy = (ly - (hl - hw * 0.5)) / (hw * 0.5); return dx * dx + dy * dy <= 1; }
  return true;
};
const inNail = (i, x, y) => inLocal(FING[i], ...toLocal(FING[i], x, y));
const nearNail = (i, x, y, R) => { const f = FING[i], [lx, ly] = toLocal(f, x, y); return Math.abs(lx) < f.hw + R + 6 && Math.abs(ly) < f.hl + R + 6; };
// The nail outline in local space. A rough tip has chips along the free edge.
function nailLocal(f, rough) {
  // Straight sides, a rounded free edge, a soft arc at the cuticle. A rough nail has a few jagged bits of extra nail sticking out of the free edge, which filing wears away.
  const pts = [], ctr = -f.hl + f.hw * 1.05, chips = { 3: 1, 5: 0.7, 8: 1.1, 10: 0.8, 12: 0.6 };
  for (let k = 0; k <= 16; k++) { const th = Math.PI + k * Math.PI / 16, dent = (chips[k] ?? 0) * rough * f.hw * 0.42; pts.push([(f.hw + dent) * Math.cos(th), ctr + (f.hw * 1.05 + dent) * Math.sin(th)]); }
  const bc = f.hl - f.hw * 0.45; for (let k = 1; k <= 10; k++) { const th = k * Math.PI / 10; pts.push([f.hw * Math.cos(th), bc + f.hw * 0.45 * Math.sin(th)]); }
  return pts;
}

export default {
  id: 'nails', title: 'Polish Parlor', tag: 'Skill', color: '#e0508a', deep: true,
  blurb: 'Give a manicure one nail at a time: file the edge, brush on the polish, dry it under the lamp, and place gems, stickers and patterns.',
  how: 'The camera zooms in on one nail at a time and each step is its own move. FILE: swipe across the rough tip. POLISH: tap the bottle named on the card, then drag down the nail in strokes. LAMP: hold the lamp and let go in the green. GEMS: use the - and + buttons to pick a size, then drag a gem onto the nail and drop it where you like. PATTERN: tap the pattern named on the card. STICKERS: pick a size, then drag a sticker onto the nail.',
  keys: 'Mouse or touch. Everything is dragging, holding or tapping on the screen.',
  levels: [
    { name: 'First Manicure', who: 'Maya', skin: '#e8b58e', jobs: { shape: 1, color: '#e0508a' }, par: 100, stars: [400, 650, 830] },
    { name: 'Purple Passion', who: 'Zoe', skin: '#a8714a', jobs: { color: '#6d4fa3' }, par: 100, stars: [410, 660, 842] },
    { name: 'Sparkle Time', who: 'Lily', skin: '#f0c9a5', jobs: { shape: 1, color: '#2fa3b5', gems: 1 }, par: 130, stars: [420, 670, 854] },
    { name: 'Rainbow Fingers', who: 'Ava', skin: '#d99d73', jobs: { color: ['#e0508a', '#e8a02c', '#3fae5a', '#2fa3b5', '#6d4fa3'] }, par: 130, stars: [430, 680, 866] },
    { name: 'Grand Gala', who: 'Priya', skin: '#8f5f44', jobs: { shape: 1, color: '#f4efe3', gems: 2 }, par: 150, stars: [440, 690, 878] },
    { name: 'Sticker Shop', who: 'Nia', skin: '#b9825a', jobs: { color: '#e8a02c', stickers: 1 }, par: 120, stars: [420, 670, 854] },
    { name: 'Pattern Party', who: 'Hana', skin: '#f0c9a5', jobs: { shape: 1, color: '#6d4fa3', pattern: 1 }, par: 140, stars: [430, 680, 866] },
    { name: 'Nail Art Showcase', who: 'Camila', skin: '#d99d73', jobs: { shape: 1, color: ['#e0508a', '#2fa3b5', '#e8a02c', '#3fae5a', '#c8412b'], pattern: 1, stickers: 2 }, par: 190, stars: [450, 700, 890] },
    { name: 'Freestyle', who: 'Kai', free: true, skin: '#e8b58e', jobs: {}, par: 300, stars: [300, 500, 680] },
  ],
  make(level, rand) {
    const free = Boolean(level.free), jobs = Object.keys(level.jobs), target = i => Array.isArray(level.jobs.color) ? level.jobs.color[i] : level.jobs.color;
    // The steps every nail goes through, in order. Polish is always followed by the lamp.
    const steps = []; if (level.jobs.shape) steps.push('shape'); if (level.jobs.color) steps.push('color', 'dry'); if (level.jobs.pattern) steps.push('pattern'); if (level.jobs.gems) steps.push('gems'); if (level.jobs.stickers) steps.push('stickers');
    const scored = jobs.concat(level.jobs.color ? ['dry'] : []);
    // Four bottles to choose from for each nail: the right one and three others, shuffled.
    const opts = FING.map((_, i) => { if (!level.jobs.color) return []; const pool = COLORS.filter(c => c !== target(i)), list = [target(i)]; while (list.length < 4) list.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]); for (let k = list.length - 1; k > 0; k--) { const j = Math.floor(rand() * (k + 1)); [list[k], list[j]] = [list[j], list[k]]; } return list; });
    const rough = FING.map(() => level.jobs.shape || free ? 0.8 + rand() * 0.2 : 0), cells = FING.map(() => new Array(GX * GY).fill(null)), strokes = FING.map(() => []), shine = FING.map(() => 0), gems = FING.map(() => []), stk = FING.map(() => []), pat = FING.map(() => null), dryQ = FING.map(() => 0);
    const need = typeof level.jobs.gems === 'number' ? level.jobs.gems : 0, needS = typeof level.jobs.stickers === 'number' ? level.jobs.stickers : 0, ptarget = i => PATTERNS[(i + (level.seed ?? 0)) % PATTERNS.length], plist = i => PATTERNS.map((_, q) => PATTERNS[(q + i) % PATTERNS.length]), ZOOM = 2.3, LAMP_T = 2.2;
    const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
    // Which cells of a nail are really nail (the corners of the grid are skin). Cells live in the nail's own leaning space.
    const cellPos = (i, k) => { const f = FING[i], cx = k % GX, cy = Math.floor(k / GX); return toWorld(f, -f.hw + (cx + 0.5) * (2 * f.hw / GX), -f.hl + (cy + 0.5) * (2 * f.hl / GY)); };
    const live = FING.map((_, i) => Array.from({ length: GX * GY }, (_, k) => k).filter(k => inNail(i, ...cellPos(i, k))));
    const cover = i => live[i].filter(k => cells[i][k] === target(i)).length / live[i].length;
    const g = base({
      level, jobs, steps, free, scored, opts, rough, cells, strokes, shine, gems, stk, pat, ptarget, plist, needS, dryQ, live, cellPos, target, need, LAMP_T,
      cur: 0, stepI: 0, view: { x: 180, y: 250, z: 1 }, pos: { x: 180, y: 300 }, using: false, dragged: false, last: null, colorPick: free ? COLORS[0] : null, lamp: { on: false, t: 0 }, heldGem: null, heldId: null, pinch: null, tool: 'color', gemSize: 6, spots: [], doneAt: -9,
      smudges: [], smudgeN: 0, smudgeAt: -9, final: false, tick: 0, snipAt: -9, hint: '', hintAt: -9,
      measureNail(i) { return cover(i); },
      stepName() { return free ? this.tool : this.cur >= FING.length ? null : steps[this.stepI]; },
      lastCol(i) { const sl = strokes[i]; return sl.length ? sl[sl.length - 1].col : null; },
      accent(i) { const col = free ? this.lastCol(i) : level.jobs.color ? target(i) : null; return !col || col === '#f4efe3' ? '#e0508a' : '#fffaf0'; },
      // Freestyle has no order card: style points for polish, filing, patterns, gems and stickers on each nail.
      freeNail(i) { return clamp(live[i].filter(k => cells[i][k]).length / live[i].length * 0.45 + (1 - rough[i]) * 0.1 + (pat[i] ? 0.15 : 0) + Math.min(1, (gems[i].length + stk[i].length) / 3) * 0.3, 0, 1); },
      measure(job) {
        switch (job) {
          case 'shape': return clamp(1 - avg(rough) * 1.05, 0, 1);
          case 'color': return clamp(avg(FING.map((_, i) => cover(i))) * 1.04, 0, 1);
          case 'dry': return avg(dryQ);
          case 'gems': return avg(FING.map((_, i) => Math.min(1, gems[i].length / Math.max(1, need))));
          case 'pattern': return avg(pat.map(p => p ? 1 : 0));
          case 'stickers': return avg(FING.map((_, i) => Math.min(1, stk[i].length / Math.max(1, needS))));
          case 'shine': return clamp(avg(FING.map((_, i) => shine[i] * (level.jobs.color ? cover(i) : 1))) * 1.05, 0, 1);
        }
      },
      calc() { if (free) return Math.max(0, Math.round(900 * avg(FING.map((_, i) => this.freeNail(i))) - this.smudgeN * 15)); let s = 0; for (const j of scored) s += this.measure(j); return Math.max(0, Math.round(900 * s / scored.length - this.smudgeN * 30)); },
      hud() { if (free) return `Style ${Math.round(this.score)}`; return `Nail ${Math.min(FING.length, this.cur + 1)}/${FING.length}`; },
      lock() {
        const left = Math.max(0, (level.par - this.now) / level.par), m = this.calc() / 900;
        this.final = true; this.using = false; this.heldGem = null; this.lamp.on = false; this.score = Math.round(this.calc() + 100 * left * clamp(m, 0, 1));
        this.say(m >= 0.85 ? 'Gorgeous!' : m >= 0.5 ? 'Nice nails!' : 'Hmm...', m >= 0.5 ? '#1f7a4a' : BAD); this.sfx(m >= 0.5 ? 'win' : 'buzz'); this.outro = 1.4;
        if (m >= 0.85) this.fx.burst(this.now, 180, 200, ['#ff9ac9', '#ffe06a', '#7fd0ff', '#ffffff'], { n: 26, speed: 220 });
      },
      // Screen to world and back: the camera is zoomed in on the nail being worked on.
      toW(x, y) { const V = this.view; return [V.x + (x - 180) / V.z, V.y + (y - 250) / V.z]; },
      toS(x, y) { const V = this.view; return [180 + (x - V.x) * V.z, 250 + (y - V.y) * V.z]; },
      // The NEXT button shows once most of the job is done; you decide when to move on.
      ready() { if (free) return false; const s = steps[this.stepI]; return !this.busy() && ((s === 'shape' && rough[this.cur] < 0.15) || (s === 'color' && cover(this.cur) >= 0.85)); },
      busy() { return this.final || this.finished || this.cur >= FING.length || this.now - this.doneAt < 0.6; },
      place(x, y) { this.pos.x = clamp(x, 0, W); this.pos.y = clamp(y - (this.touch ? 44 : 0), 0, H - 12); },
      hover(x, y) { if (!this.finished) this.place(x, y); },
      say2(t) { if (this.now - this.hintAt > 1.6) { this.hintAt = this.now; this.hint = t; } },
      // A step is finished: on to the next one, and after the last one, on to the next nail.
      advance() {
        if (free) return;
        this.using = false; this.dragged = false; this.stepI++;
        if (this.stepI >= steps.length) {
          const f = FING[this.cur], [sx, sy] = this.toS(f.cx, f.cy);
          this.say(`Nail ${this.cur + 1} done!`); this.sfx('ding'); this.fx.burst(this.now, sx, sy, ['#ff9ac9', '#ffe06a', '#ffffff'], { n: 12, speed: 140 });
          this.cur++; this.stepI = 0; this.colorPick = null; this.doneAt = this.now; this.spots = [];
          if (this.cur >= FING.length) { this.end(true); return; }
        }
        this.enter();
      },
      enter() {
        if (!free && steps[this.stepI] === 'gems') {
          this.spots = [];
        }
      },
      down(x, y, id) {
        if (this.busy()) return;
        // A second finger while a gem or sticker is held: pinch to resize it.
        if (this.heldGem && this.pinch === null && id !== this.heldId) { const a = this.heldRaw, d0 = Math.max(30, Math.hypot(x - a.x, y - a.y)); this.pinch = { id, x, y, d0, s0: this.gemSize }; return; }
        const s = this.stepName();
        if (free) {
          if (x > 235 && x < 345 && y > 378 && y < 414) { this.sfx('ding'); this.end(true); return; }
          if (y > 132 && y < 164) { const k = Math.floor((x - 16) / 66); if (k >= 0 && k < FREE_TOOLS.length) { this.tool = FREE_TOOLS[k][0]; this.heldGem = null; this.sfx('click'); } return; }
          if (y > 36 && y < 76) { const k = Math.round((x - 180) / 46) + 2; if (k >= 0 && k < FING.length && Math.abs(x - (180 + (k - 2) * 46)) < 22) { this.cur = k; this.heldGem = null; this.sfx('click'); } return; }
        }
        if (this.ready() && x > 235 && x < 345 && y > 378 && y < 414) { if (s === 'shape') rough[this.cur] = 0; this.sfx('click'); this.advance(); return; }
        if (s === 'color') {
          if (y >= BAR_Y - 52) { if (free) { this.colorPick = COLORS[clamp(Math.floor((x - 6) / 43.5), 0, 7)]; } else { const k = Math.floor((x - 6) / 87); this.colorPick = opts[this.cur][clamp(k, 0, 3)]; } this.sfx('click'); return; }
          if (!this.colorPick) { this.say2('Tap a bottle first'); return; }
        } else if (s === 'dry') {
          if (Math.hypot(x - 180, y - 486) < 40) { this.lamp.on = true; this.lamp.t = 0; this.sfx('click'); } return;
        } else if (s === 'pattern') {
          if (y >= BAR_Y - 52) { const k = Math.floor((x - 6) / 87), kind = plist(this.cur)[clamp(k, 0, 3)];
            if (free) { pat[this.cur] = kind[0]; this.sfx('ding'); this.fx.burst(this.now, 180, 250, ['#ffffff', '#ffe06a', '#ff9ac9'], { n: 8, speed: 100 }); } else if (kind[0] === ptarget(this.cur)[0]) { pat[this.cur] = kind[0]; this.sfx('ding'); this.fx.burst(this.now, 180, 250, ['#ffffff', '#ffe06a', '#ff9ac9'], { n: 10, speed: 120 }); this.advance(); } else { this.say2('Not that one: read the card'); this.sfx('hit'); } }
          return;
        } else if (s === 'gems' || s === 'stickers') {
          if (Math.hypot(x - 30, y - 486) < 24) { this.gemSize = Math.max(3, this.gemSize - 1); this.sfx('click'); return; }
          if (Math.hypot(x - 330, y - 486) < 24) { this.gemSize = Math.min(14, this.gemSize + 1); this.sfx('click'); return; }
          const nK = free && s === 'stickers' ? 4 : 3, at = k => free && s === 'stickers' ? 180 + (k - 1.5) * 56 : 90 + 90 * k;
          for (let k = 0; k < nK; k++) if (Math.hypot(x - at(k), y - 486) < 28) { this.heldGem = s === 'stickers' ? { kind: STICKERS[(k + (free ? 0 : this.cur)) % 4] } : { col: GEMS[(k + this.cur) % 3] }; this.heldId = id; this.heldRaw = { x, y }; this.pinch = null; this.place(x, y); this.sfx('click'); return; }
          return;
        }
        this.using = true; this.dragged = false; this.place(x, y); this.last = { ...this.pos }; this.stroke(this.pos.x, this.pos.y, 0, true);
      },
      move(x, y, id) {
        if (this.pinch && id === this.pinch.id) { const a = this.heldRaw, d = Math.hypot(x - a.x, y - a.y); this.pinch.x = x; this.pinch.y = y; this.gemSize = clamp(Math.round(this.pinch.s0 * d / this.pinch.d0 * 2) / 2, 3, 14); return; }
        if (this.heldGem) { if (id === this.heldId) { this.heldRaw = { x, y }; if (this.pinch) { const d = Math.hypot(x - this.pinch.x, y - this.pinch.y); this.gemSize = clamp(Math.round(this.pinch.s0 * d / this.pinch.d0 * 2) / 2, 3, 14); } } return this.place(x, y); }
        if (!this.using) return this.place(x, y);
        this.place(x, y); const a = this.last, b = this.pos, d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(d / 3)); if (d > 1) this.dragged = true;
        for (let k = 1; k <= n; k++) this.stroke(a.x + (b.x - a.x) * k / n, a.y + (b.y - a.y) * k / n, d / n, false);
        this.last = { ...b };
      },
      up(x, y, from, id) {
        if (this.pinch && id === this.pinch.id) { this.pinch = null; return; }
        if (this.heldGem) {
          this.pinch = null;
          const [wx, wy] = this.toW(this.pos.x, this.pos.y);
          if (inNail(this.cur, wx, wy)) {
            (this.heldGem.kind ? stk : gems)[this.cur].push({ x: wx, y: wy, r: this.gemSize, col: this.heldGem.col, kind: this.heldGem.kind }); this.sfx('ding'); this.fx.burst(this.now, this.pos.x, this.pos.y, ['#ffffff', '#ffe06a'], { n: 6, speed: 90 });
            const was = this.heldGem; this.heldGem = null; if (free) return; if (was.kind ? stk[this.cur].length >= needS : gems[this.cur].length >= need) this.advance(); return;
          }
          this.heldGem = null; this.say2('Drop it on the nail'); return;
        }
        if (this.lamp.on) return this.releaseLamp();
        if (this.using && this.stepName() === 'color' && !this.dragged) this.say2('Drag to brush the polish on');
        this.using = false;
      },
      // Let go of the lamp: the green zone is a perfect dry, early leaves it wet, late overheats it.
      releaseLamp() {
        const u = this.lamp.t / LAMP_T; this.lamp.on = false;
        const q = u < 0.5 ? 0.25 + u : u <= 0.8 ? 1 : Math.max(0.3, 1 - (u - 0.8) * 3.5);
        dryQ[this.cur] = q;
        if (q >= 0.95) { this.say('Perfect dry!', GREAT); this.sfx('win'); } else if (u < 0.5) { this.say('Still wet!', BAD); this.sfx('hit'); } else { this.say('Too hot!', BAD); this.sfx('hit'); }
        if (q < 0.7) { const f = FING[this.cur]; this.smudgeN++; for (let k = 0; k < 2; k++) this.smudges.push({ x: f.cx + (k ? 6 : -7), y: f.cy + (k ? 6 : -10), col: target(this.cur), r: 5 + rand() * 3 }); }
        this.advance();
      },
      stroke(sx, sy, moved, fresh) {
        const s = this.stepName(), i = this.cur, f = FING[i], V = this.view, [wx, wy] = this.toW(sx, sy), [lx, ly] = toLocal(f, wx, wy);
        if (s === 'shape') {
          if (rough[i] > 0 && Math.abs(lx) < f.hw + 14 && ly > -f.hl - 14 && ly < -f.hl + f.hw * 1.8) { rough[i] = Math.max(0, rough[i] - moved * 0.012); if (moved > 1.5 && this.now - this.snipAt > 0.09) { this.snipAt = this.now; this.sfx('brush'); } }
        } else if (s === 'color') {
          const col = this.colorPick, Rw = BRUSH / V.z, RB = fresh ? 0 : Rw; let painted = 0;
          if (!fresh) { const sl = strokes[i], q = sl[sl.length - 1]; if (!q || q.col !== col || Math.hypot(q.x - lx, q.y - ly) > 0.7) sl.push({ x: lx, y: ly, col, r: Rw }); }
          for (const k of live[i]) { const [cx, cy] = cellPos(i, k); if (Math.hypot(cx - wx, cy - wy) < RB) { if (cells[i][k] !== col) painted++; cells[i][k] = col; } }
          if (!free && !inNail(i, wx, wy) && nearNail(i, wx, wy, Rw + 3) && this.now - this.smudgeAt > 0.35) { this.smudgeAt = this.now; this.smudgeN++; this.smudges.push({ x: wx, y: wy, col, r: 4 + rand() * 3 }); this.say('Smudge!', BAD); this.sfx('hit'); }
          if (painted && this.now - this.snipAt > 0.1) { this.snipAt = this.now; this.sfx('dye'); }
        } else if (s === 'shine') {
          if (Math.abs(lx) < f.hw + 4 && Math.abs(ly) < f.hl + 6) shine[i] = Math.min(1, shine[i] + moved * 0.006);
        }
      },
      update(dt) {
        this.tick++;
        const V = this.view, k = Math.min(1, dt * 5);
        if (this.final || this.cur >= FING.length) { V.x += (180 - V.x) * k; V.y += (250 - V.y) * k; V.z += (1 - V.z) * k; }
        else { const f = FING[this.cur]; V.x += (f.cx - V.x) * k; V.y += (f.cy - V.y) * k; V.z += (ZOOM - V.z) * k; }
        if (this.lamp.on) { this.lamp.t += dt; if (this.lamp.t >= LAMP_T) this.releaseLamp(); }
        if (!this.final && !this.busy()) {
          const s = this.stepName(), i = this.cur;
          if (false) { /* shape and polish end with the NEXT button */ }
          else if (s === 'shine' && shine[i] >= 0.9) this.advance();
        }
        if (!this.final && this.tick % 6 === 0) this.score = this.calc();
      },
      draw(c) { scene(c, this, level); },
    });
    g.enter();
    return g;
  },
};

function drawTool(c, tool, t, on, color) {
  const OUT = '#1d1b16', out = (col, pts) => { c.lineJoin = 'round'; c.fillStyle = col; c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke(); };
  switch (tool) {
    case 'file': {
      const sw = on ? Math.sin(t * 30) * 2 : 0; c.save(); c.translate(sw, 0);
      out('#e9d9b8', [[-9, 0], [9, 0], [8, -86], [-8, -86]]); poly(c, '#c9b88f', [[0, 0], [9, 0], [8, -86], [0, -86]]);
      for (let k = 0; k < 9; k++) beam(c, '#a8966b', -7, -8 - k * 9, 7, -8 - k * 9, 1.2, 1.2);
      out('#e0508a', [[-9, -60], [9, -60], [9, -88], [-9, -88]]); c.restore(); break;
    }
    case 'polish':
      out('#2a2f3d', [[-3, 0], [3, 0], [3, -34], [-3, -34]]); out('#cfd5df', [[-1.5, 0], [1.5, 0], [1, -20], [-1, -20]]); gem(c, color, 0, 3, 2.4, 3, { sides: 6, depth: 0 });
      out('#2a2f3d', [[-9, -34], [9, -34], [9, -52], [-9, -52]]);
      out(color, [[-15, -52], [15, -52], [16, -90], [-16, -90]]); poly(c, shade(color, 0.3), [[-15, -52], [-4, -52], [-4, -90], [-16, -90]]);
      out('#f6fbff', [[-9, -64], [9, -64], [9, -80], [-9, -80]]); break;
    case 'gem':
      gem(c, '#ffe06a', 0, -4, 11, 11, { sides: 6, depth: 0.4 }); gem(c, '#ffffff', -3, -7, 3, 3, { sides: 5, depth: 0 });
      out('#e8d9b0', [[-4, -14], [4, -14], [3, -56], [-3, -56]]); out('#d9577f', [[-10, -56], [10, -56], [8, -90], [-8, -90]]); break;
    case 'topcoat':
      out('#2a2f3d', [[-3, 0], [3, 0], [3, -30], [-3, -30]]); out('#cfd5df', [[-9, -30], [9, -30], [9, -42], [-9, -42]]);
      out('#bfe9ff', [[-14, -42], [14, -42], [15, -88], [-15, -88]]); poly(c, '#eefaff', [[-14, -42], [-4, -42], [-4, -88], [-15, -88]]);
      for (let k = 0; k < 3; k++) star4(c, -6 + k * 7, -58 - k * 10, 4); break;
  }
  if (on && tool === 'topcoat') for (let k = 0; k < 4; k++) { const u = (t * 3 + k * 0.25) % 1; c.globalAlpha = 1 - u; star4(c, (k - 1.5) * 8, 4 + u * 24, 3.4); } c.globalAlpha = 1;
}
function star4(c, x, y, r) { poly(c, '#ffffff', [[x, y - r], [x + r * 0.3, y - r * 0.3], [x + r, y], [x + r * 0.3, y + r * 0.3], [x, y + r], [x - r * 0.3, y + r * 0.3], [x - r, y], [x - r * 0.3, y - r * 0.3]]); }

function scene(c, g, level) {
  const t = g.now, skin = level.skin;
  // A pink parlor: wall, shelf of polish, table.
  c.fillStyle = gradient(c, 0, 420, '#f5c9d8', '#f0a9c2'); c.fillRect(0, 0, W, H);
  for (let i = 0; i < 7; i++) poly(c, i % 2 ? 'rgba(255,255,255,.12)' : 'rgba(255,255,255,.04)', [[i * 60 - 20, 0], [i * 60 + 24, 0], [i * 60 - 6, 420]]);
  poly(c, '#8a5a3a', [[14, 128], [130, 128], [134, 138], [10, 138]]);
  COLORS.slice(0, 5).forEach((col, i) => { poly(c, shade(col, -0.35), [[22 + i * 22, 125], [34 + i * 22, 125], [34 + i * 22, 112], [22 + i * 22, 112]]); poly(c, col, [[20 + i * 22, 112], [36 + i * 22, 112], [34 + i * 22, 96], [22 + i * 22, 96]]); poly(c, '#2a2f3d', [[25 + i * 22, 96], [31 + i * 22, 96], [31 + i * 22, 88], [25 + i * 22, 88]]); });
  poly(c, '#fff2f6', [[0, 400], [W, 400], [W, H], [0, H]]); poly(c, '#f7d7e2', [[0, 400], [W, 400], [W, 408], [0, 408]]);
  // The camera is zoomed in on the nail being worked on.
  c.save(); { const V = g.view; c.translate(180, 250); c.scale(V.z, V.z); c.translate(-V.x, -V.y); }
  // Five fingertips coming up from the bottom of the screen like a manicure close-up: no palm to get wrong. Each finger has
  // its own outline, a light side, joint creases and a rounded tip; the thumb comes in low from the right.
  const edge = shade(skin, -0.34), LEN = FING.map(f => (500 - f.ty) / f.ca + 20);
  const geo = FING.map((f, i) => { const u = [f.sa, -f.ca], r = [f.ca, f.sa], w0 = f.w * 1.04, w1 = f.w * 0.94, tc = [f.tx - u[0] * w1 / 2, f.ty - u[1] * w1 / 2], b = [f.tx - u[0] * LEN[i], f.ty - u[1] * LEN[i]]; return { f, u, r, w0, w1, tc, b }; });
  // The fingertips stay put but the bases fan out: each finger bends gently away from its tip, so the bases are not bunched together (most of all the thumb).
  const SPREAD = [-20, -11, -1, 11, 0], bend = (G, d) => SPREAD[geo.indexOf(G)] * (d / LEN[geo.indexOf(G)]) ** 2;
  const along = (G, d, o = 0) => [G.f.tx - G.u[0] * d + G.r[0] * o + bend(G, d), G.f.ty - G.u[1] * d + G.r[1] * o];
  const digit = i => {
    const G = geo[i], { f, r } = G;
    const Ln = LEN[i], D0 = G.w1 / 2, N = 14, S = SPREAD[i], rim = (d, side) => { const wd = G.w1 + (G.w0 - G.w1) * (d - D0) / (Ln - D0), tx = -G.u[0] + 2 * S * d / (Ln * Ln), ty = -G.u[1], tl = Math.hypot(tx, ty) || 1, nx = ty / tl, ny = -tx / tl, p = along(G, d); return [p[0] + side * nx * wd / 2, p[1] + side * ny * wd / 2]; };
    c.beginPath(); c.moveTo(...rim(Ln, -1)); for (let k = N - 1; k >= 0; k--) c.lineTo(...rim(D0 + (Ln - D0) * k / N, -1));
    { const ctr = along(G, D0); c.arc(ctr[0], ctr[1], G.w1 / 2, f.a + Math.PI, f.a + 2 * Math.PI, false); } for (let k = 1; k <= N; k++) c.lineTo(...rim(D0 + (Ln - D0) * k / N, 1)); c.closePath();
    c.fillStyle = skin; c.fill(); c.lineWidth = 2.6; c.strokeStyle = edge; c.stroke();
    c.lineWidth = f.w * 0.12; c.strokeStyle = shade(skin, 0.1); c.beginPath(); c.moveTo(...along(G, 2.1 * f.w, -f.w * 0.3)); c.lineTo(...along(G, LEN[i] - 20, -f.w * 0.32)); c.stroke();
    c.lineWidth = f.w * 0.1; c.strokeStyle = shade(skin, -0.09); c.beginPath(); c.moveTo(...along(G, 1.1 * f.w, f.w * 0.38)); c.lineTo(...along(G, LEN[i] - 20, f.w * 0.4)); c.stroke();
    c.lineWidth = 1.5; c.strokeStyle = shade(skin, -0.24);
    for (const [d, n] of i === 4 ? [[1.62 * f.w, 3]] : [[1.95 * f.w, 2], [3.4 * f.w, 3]]) for (let k = 0; k < n; k++) { const dd = d + (k - (n - 1) / 2) * 4, ph = i === 4 ? 8 * Math.PI / 180 : 0, e = [r[0] * Math.cos(ph) - r[1] * Math.sin(ph), r[0] * Math.sin(ph) + r[1] * Math.cos(ph)], cc = along(G, dd), a0 = [cc[0] - e[0] * f.w * 0.28, cc[1] - e[1] * f.w * 0.28], a1 = along(G, dd - 1.6, 0), a2 = [cc[0] + e[0] * f.w * 0.28, cc[1] + e[1] * f.w * 0.28]; c.beginPath(); c.moveTo(...a0); c.quadraticCurveTo(...a1, ...a2); c.stroke(); }
  };
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (const i of [0, 1, 3, 2, 4]) digit(i);
  for (let i = 0; i < FING.length; i++) {
    const f = FING[i], pts = nailLocal(f, g.rough[i]);
    c.save(); c.translate(f.cx, f.cy); c.rotate(f.a);
    c.beginPath(); pts.forEach(([x, y], k) => k ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath();
    c.fillStyle = '#fde6e0'; c.fill(); c.save(); c.clip();
    { let last = null, open = false;
      for (const q of g.strokes[i]) { if (q.col !== last) { if (open) c.fill(); c.fillStyle = q.col; last = q.col; c.beginPath(); open = true; } c.moveTo(q.x + q.r, q.y); c.arc(q.x, q.y, q.r, 0, 7); }
      if (open) c.fill(); }
    if (g.pat[i]) drawPattern(c, g.pat[i], f.hw, f.hl, g.accent(i));
    c.globalAlpha = 0.16; poly(c, '#ffffff', [[-f.hw, -f.hl], [-f.hw * 0.25, -f.hl], [-f.hw * 0.7, f.hl], [-f.hw, f.hl]]); c.globalAlpha = 1;
    if (g.shine[i] > 0.02) { c.globalAlpha = Math.min(0.85, g.shine[i] * 0.8); poly(c, '#ffffff', [[-f.hw * 0.7, -f.hl * 0.8], [-f.hw * 0.3, -f.hl * 0.85], [-f.hw * 0.5, f.hl * 0.6], [-f.hw * 0.72, f.hl * 0.6]]); gem(c, '#ffffff', f.hw * 0.4, -f.hl * 0.3, 3, 3, { sides: 6, depth: 0 }); c.globalAlpha = 1; }
    c.restore();
    c.beginPath(); pts.forEach(([x, y], k) => k ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.lineWidth = 1.8; c.strokeStyle = 'rgba(120,55,55,.8)'; c.stroke();
    c.restore();
    for (const gm of g.stk[i]) drawSticker(c, gm.kind, gm.x, gm.y, gm.r * 1.15);
    for (const gm of g.gems[i]) { gem(c, gm.col, gm.x, gm.y, gm.r, gm.r, { sides: 6, depth: 0.4 }); star4(c, gm.x - gm.r / 3, gm.y - gm.r / 3, gm.r / 3); }
  }
  for (const s of g.smudges) { c.globalAlpha = 0.8; gem(c, s.col, s.x, s.y, s.r, s.r * 0.8, { sides: 7, depth: 0 }); } c.globalAlpha = 1;
  // Guides for the current step, drawn on the nail itself.
  if (!g.final && g.cur < FING.length) {
    const f = FING[g.cur], s = g.stepName();
  }
  c.restore();
  // Header: the customer, the five nails and what to do now.
  words(c, `${level.who}: ${level.name}`, 180, 24, 17, '#fffaf0', '#8a2f5a');
  for (let k = 0; k < FING.length; k++) {
    const x = 180 + (k - 2) * 46, y = 56, done = !g.free && (k < g.cur || g.final);
    gem(c, g.free ? (g.lastCol(k) ?? '#fde6e0') : done ? (level.jobs.color ? g.target(k) : '#ffd1c8') : '#fde6e0', x, y, 11, 14, { sides: 10, depth: 0.25 });
    if (k === g.cur && !g.final) { c.strokeStyle = '#ffd45c'; c.lineWidth = 3; c.beginPath(); c.ellipse(x, y, 15, 19, 0, 0, 7); c.stroke(); }
    if (done) { c.strokeStyle = '#ffffff'; c.lineWidth = 2.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 4, y); c.lineTo(x - 1, y + 4); c.lineTo(x + 5, y - 4); c.stroke(); }
  }
  const s = g.stepName();
  if (!g.final && s) {
    const col = s === 'color' ? (g.free ? g.colorPick : g.target(g.cur)) : '#e0508a', TOOLOF = { shape: 'file', color: 'polish', gems: 'gem', stickers: 'gem', pattern: 'gem', shine: 'topcoat' };
    const TXT = { shape: ['FILE THE EDGE', 'Swipe back and forth across the rough tip'], color: [`BRUSH ON ${(COLOR_NAME[col] ?? '').toUpperCase()}`, g.colorPick ? 'Drag down the nail in strokes. Stay off the skin' : 'Tap the bottle named here, then brush it on'], dry: ['DRY UNDER THE LAMP', 'Hold the lamp, let go while the bar is green'], gems: ['PLACE THE GEMS', 'Pick a size, drag a gem onto the nail'], stickers: ['PLACE STICKERS', 'Pick a size, drag a sticker onto the nail'], pattern: [`ADD ${(g.ptarget(g.cur)[1]).toUpperCase()}`, 'Tap the pattern named here'], shine: ['BUFF TO A SHINE', 'Rub back and forth over the nail'] };
    if (g.free) { TXT.color = ['PICK A COLOR, THEN PAINT', 'Choose any polish below and brush it on']; TXT.pattern = ['PICK A PATTERN', 'Tap one below to lay it over the polish']; TXT.gems = ['PLACE GEMS', 'Drag one on, pinch with a second finger to resize']; TXT.stickers = ['PLACE STICKERS', 'Drag one on, pinch with a second finger to resize']; }
    poly(c, 'rgba(80,30,60,.85)', [[16, 80], [344, 80], [344, 122], [16, 122]]);
    if (s === 'dry') gem(c, '#8f6bff', 42, 101, 14, 11, { sides: 10, depth: 0.3 }); else { c.save(); c.translate(42, 118); c.scale(0.3, 0.3); drawTool(c, TOOLOF[s], 0, false, col); c.restore(); }
    words(c, TXT[s][0], 205, 98, 16, '#fffaf0'); words(c, TXT[s][1], 205, 114, 10, '#f6dce8');
    const prog = g.free ? null : s === 'shape' ? 1 - g.rough[g.cur] : s === 'color' ? g.measureNail(g.cur) / 0.98 : s === 'shine' ? g.shine[g.cur] / 0.9 : null;
    if (prog !== null) { c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(16, 126, 328, 5); c.fillStyle = '#ffd45c'; c.fillRect(16, 126, 328 * clamp(prog, 0, 1), 5); }
    if (g.free) {
      FREE_TOOLS.forEach(([id, label], k) => { const x0 = 16 + k * 66, on = id === s; poly(c, on ? '#ffd45c' : 'rgba(80,30,60,.78)', [[x0, 134], [x0 + 62, 134], [x0 + 62, 160], [x0, 160]]); words(c, label, x0 + 31, 152, 10, on ? '#3a1a2a' : '#fffaf0'); });
      poly(c, '#1f7a4a', [[235, 380], [345, 380], [345, 412], [235, 412]]); c.strokeStyle = '#fffaf0'; c.lineWidth = 2.5; c.strokeRect(235, 380, 110, 32); words(c, 'DONE', 290, 402, 16, '#ffffff');
    }
    // The controls for this step sit along the bottom.
    poly(c, 'rgba(60,20,45,.92)', [[0, BAR_Y - 52], [W, BAR_Y - 52], [W, H], [0, H]]);
    if (s === 'color') g.opts[g.cur].forEach((oc, k) => { const x = 6 + k * 87, sel = oc === g.colorPick; poly(c, sel ? '#ffffff' : '#1d1b16', [[x, BAR_Y - 46], [x + 81, BAR_Y - 46], [x + 81, H - 6], [x, H - 6]]); poly(c, oc, [[x + 3, BAR_Y - 43], [x + 78, BAR_Y - 43], [x + 78, H - 9], [x + 3, H - 9]]); words(c, COLOR_NAME[oc], x + 40, BAR_Y - 6, 15, oc === '#f4efe3' ? '#5a4a52' : '#fffaf0', oc === '#f4efe3' ? '#ffffff' : '#1d1b16'); });
    if (s === 'dry') {
      const u = g.lamp.on ? g.lamp.t / g.LAMP_T : 0;
      c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(50, 436, 260, 16); c.fillStyle = 'rgba(122,224,164,.9)'; c.fillRect(50 + 260 * 0.5, 436, 260 * 0.3, 16); c.fillStyle = u > 0.8 ? '#ff7a6a' : u >= 0.5 ? '#ffffff' : '#ffd45c'; c.fillRect(50, 436, 260 * u, 16);
      c.strokeStyle = '#fffaf0'; c.lineWidth = 2; c.strokeRect(50, 436, 260, 16);
      gem(c, g.lamp.on ? '#c9a8ff' : '#8f6bff', 180, 488, 28, 24, { sides: 14, depth: 0.3 }); words(c, 'LAMP', 180, 492, 12, '#fffaf0', '#2a1a4a');
      if (g.lamp.on) { c.globalAlpha = 0.2 + 0.1 * Math.sin(t * 20); poly(c, '#c9a8ff', [[120, 140], [240, 140], [290, 400], [70, 400]]); c.globalAlpha = 1; }
    }
    if (g.free && s === 'color') COLORS.forEach((oc, k) => { const x = 6 + k * 43.5, sel = oc === g.colorPick; poly(c, sel ? '#ffffff' : '#1d1b16', [[x, BAR_Y - 46], [x + 40, BAR_Y - 46], [x + 40, H - 6], [x, H - 6]]); poly(c, oc, [[x + 3, BAR_Y - 43], [x + 37, BAR_Y - 43], [x + 37, H - 9], [x + 3, H - 9]]); });
    if (s === 'pattern') g.plist(g.cur).forEach(([kind], k) => { const x = 6 + k * 87, y0 = BAR_Y - 46; poly(c, '#1d1b16', [[x, y0], [x + 81, y0], [x + 81, H - 6], [x, H - 6]]); c.save(); c.beginPath(); c.rect(x + 3, y0 + 3, 75, H - 9 - y0 - 3); c.clip(); c.translate(x + 40, (y0 + H - 6) / 2); c.fillStyle = g.free ? (g.lastCol(g.cur) ?? '#fde6e0') : g.target(g.cur) === '#f4efe3' || !level.jobs.color ? '#e0508a' : g.target(g.cur); c.fillRect(-40, -40, 80, 80); drawPattern(c, kind, 22, 26, g.free ? g.accent(g.cur) : level.jobs.color && g.target(g.cur) !== '#f4efe3' ? '#fffaf0' : '#ffffff'); c.restore(); });
    if (s === 'gems' || s === 'stickers') { words(c, (s === 'gems' ? 'Drag a gem on. ' : 'Drag a sticker on. ') + 'Pinch with a 2nd finger, or use - and +', 180, 442, 12, '#f6dce8'); const ts = Math.min(24, 8 + g.gemSize * 1.4), fs = g.free && s === 'stickers'; for (let k = 0; k < (fs ? 4 : 3); k++) { if (s === 'gems') gem(c, GEMS[(k + g.cur) % 3], 90 + 90 * k, 486, ts, ts, { sides: 6, depth: 0.4 }); else drawSticker(c, STICKERS[(k + (g.free ? 0 : g.cur)) % 4], fs ? 180 + (k - 1.5) * 56 : 90 + 90 * k, 486, ts * 0.9); }
      for (const [bx, lab] of [[30, '-'], [330, '+']]) { c.fillStyle = '#fffaf0'; c.beginPath(); c.arc(bx, 486, 20, 0, 7); c.fill(); words(c, lab, bx, 495, 28, '#8a2f5a'); } }
    if (s === 'shape') words(c, 'Swipe the file across the tip', 180, 480, 13, '#f6dce8');
    if (g.ready()) { const a = 0.85 + 0.15 * Math.sin(t * 6); c.globalAlpha = a; poly(c, '#1f7a4a', [[235, 380], [345, 380], [345, 412], [235, 412]]); c.strokeStyle = '#fffaf0'; c.lineWidth = 2.5; c.strokeRect(235, 380, 110, 32); c.globalAlpha = 1; words(c, 'NEXT >', 290, 402, 16, '#ffffff'); }
    // The tool in your hand.
    if (s === 'shape' || s === 'color' || s === 'shine') {
      const { x, y } = g.pos;
      c.save(); c.translate(x, y); drawTool(c, TOOLOF[s], t, g.using, g.colorPick ?? '#e0508a'); c.restore();
    }
    if (g.heldGem) { const hs = g.gemSize * g.view.z; if (g.heldGem.kind) drawSticker(c, g.heldGem.kind, g.pos.x, g.pos.y, hs * 1.15); else gem(c, g.heldGem.col, g.pos.x, g.pos.y, hs, hs, { sides: 6, depth: 0.4 }); }
    if (t - g.hintAt < 1.6) words(c, g.hint, 180, 150, 15, '#fffaf0', '#8a2f5a');
  }
}
