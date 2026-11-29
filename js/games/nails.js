// Polish Parlor: a nail salon. Read the order card, pick tools from the bar and give the customer a manicure:
// file the tips smooth, paint every nail without smudging, stick on gems, and finish with a shiny top coat.
import { shade, poly, gem, beam, gradient, words, shadow } from '../lowpoly.js';
import { W, H, base, clamp, BAD, GREAT } from '../kit.js';

const BAR_Y = 474, SLOT = 52, DONE = { x: 304, w: 52 };
const GX = 6, GY = 8;
const COLORS = ['#e0508a', '#6d4fa3', '#2fa3b5', '#e8a02c', '#c8412b', '#3fae5a', '#f4efe3', '#2a2f3d'];
const COLOR_NAME = { '#e0508a': 'Pink', '#6d4fa3': 'Purple', '#2fa3b5': 'Teal', '#e8a02c': 'Gold', '#c8412b': 'Red', '#3fae5a': 'Green', '#f4efe3': 'White', '#2a2f3d': 'Black' };
const GEMS = ['#7fd0ff', '#ff9ac9', '#ffe06a'];
const TOOLS = ['file', 'polish', 'gem', 'topcoat'];
const WORD = { file: 'File', polish: 'Polish', gem: 'Gems', topcoat: 'Shine' };
const JOBS = { shape: ['File', 'file'], color: ['Polish', 'polish'], gems: ['Gems', 'gem'], shine: ['Shine', 'topcoat'] };
const RADIUS = { file: 12, polish: 9, gem: 10, topcoat: 15 };
const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

// The hand: back of a hand, fingers up. Each finger is given by its tip point, its lean (degrees) and its width.
const FING = [[56, 203, -8, 40], [124, 153, 1, 45], [178, 134, 3, 49], [232, 158, 7, 50], [293, 330, 30, 56]].map(([tx, ty, a, w]) => {
  const r = a * Math.PI / 180;
  return { tx, ty, a: r, ca: Math.cos(r), sa: Math.sin(r), w, hw: w * 0.36, hl: w * 0.56, cx: 0, cy: 0 };
});
FING.forEach(f => { const d = f.hl + f.w * 0.13; f.cx = f.tx - f.sa * d; f.cy = f.ty + f.ca * d; });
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
  const pts = [], ctr = -f.hl + f.hw;
  for (let k = 0; k <= 14; k++) { const th = Math.PI + k * Math.PI / 14, chip = k % 2 ? 1 : -0.3, r = f.hw - rough * 4.2 * chip * (0.5 + (k * 37 % 5) / 5) * (k === 0 || k === 14 ? 0.2 : 1); pts.push([r * Math.cos(th), ctr + r * Math.sin(th)]); }
  const bc = f.hl - f.hw * 0.5; for (let k = 1; k <= 8; k++) { const th = k * Math.PI / 8; pts.push([f.hw * Math.cos(th), bc + f.hw * 0.5 * Math.sin(th)]); }
  return pts;
}

export default {
  id: 'nails', title: 'Polish Parlor', tag: 'Skill', color: '#e0508a', deep: true,
  blurb: 'Run a nail salon. File the tips, paint every nail without smudging, add sparkly gems and a shiny top coat.',
  how: 'Read the order card at the top: each picture is a tool and what it is for. Pick the tool from the bar, drag to file and paint, tap to place gems, then tap the tick when you are done.',
  keys: 'Mouse or touch. Keys 1 to 4 pick tools, Enter finishes.',
  levels: [
    { name: 'First Manicure', who: 'Maya', skin: '#e8b58e', jobs: { shape: 1, color: '#e0508a' }, seconds: 75, stars: [400, 650, 830] },
    { name: 'Shiny Coat', who: 'Zoe', skin: '#a8714a', jobs: { color: '#6d4fa3', shine: 1 }, seconds: 75, stars: [410, 660, 842] },
    { name: 'Sparkle Time', who: 'Lily', skin: '#f0c9a5', jobs: { shape: 1, color: '#2fa3b5', gems: 1, shine: 1 }, seconds: 100, stars: [420, 670, 854] },
    { name: 'Rainbow Fingers', who: 'Ava', skin: '#d99d73', jobs: { color: ['#e0508a', '#e8a02c', '#3fae5a', '#2fa3b5', '#6d4fa3'], shine: 1 }, seconds: 110, stars: [430, 680, 866] },
    { name: 'Grand Gala', who: 'Priya', skin: '#8f5f44', jobs: { shape: 1, color: '#f4efe3', gems: 2, shine: 1 }, seconds: 120, stars: [440, 690, 878] },
  ],
  make(level, rand) {
    const jobs = Object.keys(level.jobs), tools = TOOLS.filter(t => jobs.some(j => JOBS[j][1] === t)), target = i => Array.isArray(level.jobs.color) ? level.jobs.color[i] : level.jobs.color;
    const swatches = level.jobs.color ? [...new Set([...(Array.isArray(level.jobs.color) ? level.jobs.color : [level.jobs.color]), ...COLORS])].slice(0, Array.isArray(level.jobs.color) ? 6 : 5).sort((a, b) => COLORS.indexOf(a) - COLORS.indexOf(b)) : [];
    const rough = FING.map(() => level.jobs.shape ? 0.8 + rand() * 0.2 : 0), cells = FING.map(() => new Array(GX * GY).fill(null)), shine = FING.map(() => 0), gems = FING.map(() => []);
    const need = typeof level.jobs.gems === 'number' ? level.jobs.gems : 0, slot = Math.min(SLOT, Math.floor((DONE.x - 8) / tools.length));
    const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
    // Which cells of a nail are really nail (the corners of the grid are skin). Cells live in the nail's own leaning space.
    const cellPos = (i, k) => { const f = FING[i], cx = k % GX, cy = Math.floor(k / GX); return toWorld(f, -f.hw + (cx + 0.5) * (2 * f.hw / GX), -f.hl + (cy + 0.5) * (2 * f.hl / GY)); };
    const live = FING.map((_, i) => Array.from({ length: GX * GY }, (_, k) => k).filter(k => inNail(i, ...cellPos(i, k))));
    const g = base({
      level, jobs, tools, swatches, slot, rough, cells, shine, gems, live, cellPos, tool: tools[0], pos: { x: 180, y: 140 }, using: false, last: null, colorPick: swatches[0] ?? COLORS[0],
      smudges: [], smudgeN: 0, smudgeAt: -9, done: {}, final: false, tick: 0, snipAt: -9, mood: 'calm', hint: '', hintAt: -9,
      measure(job) {
        switch (job) {
          case 'shape': return clamp(1 - avg(rough) * 1.05, 0, 1);
          case 'color': return clamp(avg(FING.map((_, i) => live[i].filter(k => cells[i][k] === target(i)).length / live[i].length)) * 1.04, 0, 1);
          case 'gems': return avg(FING.map((_, i) => Math.min(1, gems[i].length / Math.max(1, need))));
          case 'shine': return clamp(avg(FING.map((_, i) => shine[i] * (level.jobs.color ? live[i].filter(k => cells[i][k]).length / live[i].length : 1))) * 1.05, 0, 1);
        }
      },
      calc() { let s = 0, w = 0; for (const j of jobs) { s += this.measure(j); w++; } return Math.max(0, Math.round(900 * s / w - this.smudgeN * 30)); },
      hud() { return `Jobs ${Object.values(this.done).filter(Boolean).length}/${jobs.length}`; },
      lock() {
        const left = Math.max(0, (level.seconds - this.now) / level.seconds), m = this.calc() / 900;
        this.final = true; this.using = false; this.score = Math.round(this.calc() + 100 * left * clamp(m, 0, 1));
        this.say(m >= 0.85 ? 'Gorgeous!' : m >= 0.5 ? 'Nice nails!' : 'Hmm...', m >= 0.5 ? '#1f7a4a' : BAD); this.sfx(m >= 0.5 ? 'win' : 'buzz'); this.outro = 1.4;
        if (m >= 0.85) this.fx.burst(this.now, 180, 200, ['#ff9ac9', '#ffe06a', '#7fd0ff', '#ffffff'], { n: 26, speed: 220 });
      },
      pick(t) { if (tools.includes(t) && t !== this.tool) { this.tool = t; this.using = false; this.sfx('click'); } },
      place(x, y) { this.pos.x = clamp(x, 0, W); this.pos.y = clamp(y - (this.touch ? 44 : 0), 0, H - 12); },
      hover(x, y) { if (!this.finished) this.place(x, y); },
      down(x, y) {
        if (y >= BAR_Y - 2) { if (x >= DONE.x) return this.end(true); return this.pick(tools[Math.floor((x - 4) / slot)]); }
        if (this.tool === 'polish' && y > BAR_Y - 44) { const k = Math.floor((x - 8) / 40); if (swatches[k]) { this.colorPick = swatches[k]; this.sfx('click'); } return; }
        this.using = true; this.place(x, y); this.last = { ...this.pos }; this.stroke(this.pos.x, this.pos.y, 0, true);
      },
      move(x, y) {
        if (!this.using) return this.place(x, y);
        this.place(x, y); const a = this.last, b = this.pos, d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(d / 3));
        for (let k = 1; k <= n; k++) this.stroke(a.x + (b.x - a.x) * k / n, a.y + (b.y - a.y) * k / n, d / n, false);
        this.last = { ...b };
      },
      up() { this.using = false; },
      key(code, on) { if (!on) return; if (code === 'Enter') return this.end(true); const n = /^Digit(\d)$/.exec(code); if (n) this.pick(tools[n[1] - 1]); },
      stroke(px, py, moved, fresh) {
        const tool = this.tool, R = RADIUS[tool];
        if (tool === 'file') {
          for (let i = 0; i < FING.length; i++) { const f = FING[i], [lx, ly] = toLocal(f, px, py); if (rough[i] > 0 && Math.abs(lx) < f.hw + R && ly > -f.hl - R && ly < -f.hl + f.hw * 1.8) { rough[i] = Math.max(0, rough[i] - moved * 0.009); if (moved > 1.5 && this.now - this.snipAt > 0.09) { this.snipAt = this.now; this.sfx('brush'); } } }
        } else if (tool === 'polish') {
          const col = this.colorPick; let painted = 0;
          for (let i = 0; i < FING.length; i++) {
            if (!nearNail(i, px, py, R)) continue;
            for (const k of live[i]) { const [cx, cy] = cellPos(i, k); if (Math.hypot(cx - px, cy - py) < R) { if (cells[i][k] !== col) painted++; cells[i][k] = col; } }
          }
          let onNail = false, near = false; for (let i = 0; i < FING.length; i++) { if (inNail(i, px, py)) onNail = true; if (nearNail(i, px, py, R)) near = true; }
          if (!onNail && near && this.now - this.smudgeAt > 0.35) { this.smudgeAt = this.now; this.smudgeN++; this.smudges.push({ x: px, y: py, col, r: 5 + rand() * 3 }); this.mood = 'ouch'; this.say('Smudge!', BAD); this.sfx('hit'); }
          if (painted && this.now - this.snipAt > 0.1) { this.snipAt = this.now; this.sfx('dye'); }
        } else if (tool === 'topcoat') {
          for (let i = 0; i < FING.length; i++) { const f = FING[i], [lx, ly] = toLocal(f, px, py); if (Math.abs(lx) < f.hw + 2 && Math.abs(ly) < f.hl + R * 0.5) shine[i] = Math.min(1, shine[i] + moved * 0.012 + (fresh ? 0.02 : 0)); }
        } else if (tool === 'gem' && fresh) {
          for (let i = 0; i < FING.length; i++) if (inNail(i, px, py) && gems[i].length < 4) { gems[i].push({ x: px, y: py, col: GEMS[(gems[i].length + i) % 3] }); this.sfx('ding'); this.fx.burst(this.now, px, py, ['#ffffff', '#ffe06a'], { n: 6, speed: 90 }); return; }
          this.say2('Tap on a nail'); 
        }
      },
      say2(t) { if (this.now - this.hintAt > 2) { this.hintAt = this.now; this.hint = t; } },
      update() {
        this.tick++;
        if (!this.final && this.tick % 6 === 0) {
          this.score = this.calc();
          for (const j of jobs) if (!this.done[j] && this.measure(j) >= (j === 'color' ? 0.85 : 0.9)) { this.done[j] = true; this.say(`${JOBS[j][0]} done!`); this.sfx('ding'); }
        }
      },
      draw(c) { scene(c, this, level); },
    });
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
  // The hand, traced from a photo of a real one (back of the left hand, fingers up): four fingers fanning from a big
  // palm, the middle longest, the pinky shortest and lowest; the thumb grows out of the lower side of the palm and only
  // reaches about as high as the finger knuckles.
  const edge = shade(skin, -0.34), LEN = FING.map((f, i) => i < 4 ? (336 - f.ty) / f.ca : 125);
  const geo = FING.map((f, i) => { const u = [f.sa, -f.ca], r = [f.ca, f.sa], w0 = f.w * 1.06, w1 = f.w * 0.94, tc = [f.tx - u[0] * w1 / 2, f.ty - u[1] * w1 / 2], b = [f.tx - u[0] * LEN[i], f.ty - u[1] * LEN[i]]; return { f, u, r, w0, w1, tc, b }; });
  const along = (G, d, o = 0) => [G.f.tx - G.u[0] * d + G.r[0] * o, G.f.ty - G.u[1] * d + G.r[1] * o];
  const digit = i => {
    const G = geo[i], { f, r } = G;
    c.beginPath(); c.moveTo(G.b[0] - r[0] * G.w0 / 2, G.b[1] - r[1] * G.w0 / 2); c.lineTo(G.tc[0] - r[0] * G.w1 / 2, G.tc[1] - r[1] * G.w1 / 2);
    c.arc(G.tc[0], G.tc[1], G.w1 / 2, f.a + Math.PI, f.a + 2 * Math.PI, false); c.lineTo(G.b[0] + r[0] * G.w0 / 2, G.b[1] + r[1] * G.w0 / 2); c.closePath();
    c.fillStyle = skin; c.fill(); c.lineWidth = 2.6; c.strokeStyle = edge; c.stroke();
    c.lineWidth = f.w * 0.13; c.strokeStyle = shade(skin, 0.1); c.beginPath(); c.moveTo(...along(G, 2.4 * f.w, -f.w * 0.26)); c.lineTo(...along(G, LEN[i] - 20, -f.w * 0.3)); c.stroke();
    c.lineWidth = f.w * 0.1; c.strokeStyle = shade(skin, -0.09); c.beginPath(); c.moveTo(...along(G, 1.2 * f.w, f.w * 0.36)); c.lineTo(...along(G, LEN[i] - 20, f.w * 0.4)); c.stroke();
    c.lineWidth = 1.5; c.strokeStyle = shade(skin, -0.24);
    for (const [d, n] of i < 4 ? [[1.75 * f.w, 2], [3.05 * f.w, 3]] : [[2.0 * f.w, 3]]) for (let k = 0; k < n; k++) { const dd = d + (k - (n - 1) / 2) * 3.6, a0 = along(G, dd, -f.w * 0.28), a1 = along(G, dd - 1.6, 0), a2 = along(G, dd, f.w * 0.28); c.beginPath(); c.moveTo(...a0); c.quadraticCurveTo(...a1, ...a2); c.stroke(); }
  };
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (const i of [0, 1, 3, 2]) digit(i);
  // The palm hides where the fingers end, so they grow out of it.
  const px = geo.slice(0, 4).map(G => along(G, (306 - G.f.ty) / G.f.ca, 0)[0]), xl = px[0] - geo[0].w0 * 0.5, xr = px[3] + geo[3].w0 * 0.5, top = 306;
  c.beginPath(); c.moveTo(xl, top); for (let k = 0; k < 3; k++) { const mx = (px[k] + px[k + 1]) / 2; c.quadraticCurveTo(mx, top - 7, px[k + 1] - geo[k + 1].w0 * 0.5, top); c.lineTo(px[k + 1] + geo[k + 1].w0 * 0.5, top); }
  c.lineTo(xr, top); c.quadraticCurveTo(xr + 14, 380, 252, 440); c.lineTo(262, 490); c.lineTo(8, 490); c.quadraticCurveTo(26, 420, xl - 6, 360); c.quadraticCurveTo(xl - 6, 330, xl, top); c.closePath();
  c.fillStyle = skin; c.fill();
  c.lineWidth = 2.6; c.strokeStyle = edge; c.beginPath(); c.moveTo(xl, top); c.quadraticCurveTo(xl - 6, 330, xl - 6, 360); c.quadraticCurveTo(26, 420, 8, 490); c.stroke();
  // Knuckles and the soft tendons running down the back of the hand.
  c.lineWidth = 1.5; c.strokeStyle = shade(skin, -0.2);
  px.forEach((x, k) => { c.beginPath(); c.arc(x, 322, geo[k].w0 * 0.3, 0.2 * Math.PI, 0.8 * Math.PI); c.stroke(); c.lineWidth = 1.2; c.beginPath(); c.moveTo(x, 336); c.quadraticCurveTo(x + (k - 1.5) * 4, 380, x + (k - 1.5) * 10, 430); c.stroke(); c.lineWidth = 1.5; });
  c.fillStyle = shade(skin, 0.06); c.beginPath(); c.ellipse(130, 410, 70, 40, 0, 0, 7); c.fill();
  // The thumb comes off the lower side of the palm: drawn over it, its root blended in.
  digit(4);
  const tb = geo[4]; c.fillStyle = skin; c.beginPath(); c.ellipse(tb.b[0] + 2, tb.b[1] - 8, 34, 30, tb.f.a, 0, 7); c.fill();
  c.strokeStyle = shade(skin, -0.22); c.lineWidth = 1.6; c.beginPath(); c.moveTo(tb.b[0] - 26, tb.b[1] - 62); c.quadraticCurveTo(tb.b[0] - 6, tb.b[1] - 22, tb.b[0] - 14, tb.b[1] + 16); c.stroke();
  for (let i = 0; i < FING.length; i++) {
    const f = FING[i], pts = nailLocal(f, g.rough[i]);
    c.save(); c.translate(f.cx, f.cy); c.rotate(f.a);
    c.beginPath(); pts.forEach(([x, y], k) => k ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath();
    c.fillStyle = '#fde6e0'; c.fill(); c.save(); c.clip();
    for (const k of g.live[i]) { const col = g.cells[i][k]; if (!col) continue; const cx = k % GX, cy = Math.floor(k / GX); c.fillStyle = col; c.fillRect(-f.hw + cx * 2 * f.hw / GX - 0.6, -f.hl + cy * 2 * f.hl / GY - 0.6, 2 * f.hw / GX + 1.2, 2 * f.hl / GY + 1.2); }
    if (!g.cells[i].some(v => v)) { c.fillStyle = '#fff1ec'; c.beginPath(); c.ellipse(0, f.hl * 0.82, f.hw * 0.62, f.hw * 0.4, 0, Math.PI, 0); c.fill(); }
    c.globalAlpha = 0.16; poly(c, '#ffffff', [[-f.hw, -f.hl], [-f.hw * 0.25, -f.hl], [-f.hw * 0.7, f.hl], [-f.hw, f.hl]]); c.globalAlpha = 1;
    if (g.shine[i] > 0.02) { c.globalAlpha = Math.min(0.85, g.shine[i] * 0.8); poly(c, '#ffffff', [[-f.hw * 0.7, -f.hl * 0.8], [-f.hw * 0.3, -f.hl * 0.85], [-f.hw * 0.5, f.hl * 0.6], [-f.hw * 0.72, f.hl * 0.6]]); gem(c, '#ffffff', f.hw * 0.4, -f.hl * 0.3, 3, 3, { sides: 6, depth: 0 }); c.globalAlpha = 1; }
    c.restore();
    c.lineWidth = 2; c.strokeStyle = 'rgba(130,60,55,.75)'; c.stroke();
    // The cuticle: a rim of skin curling over the base of the nail.
    c.fillStyle = shade(skin, 0.06); c.beginPath(); c.ellipse(0, f.hl + f.hw * 0.05, f.hw * 1.05, f.hw * 0.42, 0, Math.PI, 0); c.fill(); c.strokeStyle = shade(skin, -0.2); c.lineWidth = 1.2; c.stroke();
    c.restore();
    for (const gm of g.gems[i]) { gem(c, gm.col, gm.x, gm.y, 6, 6, { sides: 6, depth: 0.4 }); star4(c, gm.x - 2, gm.y - 2, 2); }
  }
  for (const s of g.smudges) { c.globalAlpha = 0.8; gem(c, s.col, s.x, s.y, s.r, s.r * 0.8, { sides: 7, depth: 0 }); } c.globalAlpha = 1;
  // Header: customer and the order card, pictures with words.
  words(c, `${level.who}: ${level.name}`, 180, 24, 17, '#fffaf0', '#8a2f5a');
  const jobs = g.jobs, cw = Math.min(58, (W - 16) / jobs.length - 4), x0 = 180 - (jobs.length * (cw + 4) - 4) / 2;
  jobs.forEach((j, k) => {
    const x = x0 + k * (cw + 4), done = g.done[j], tool = JOBS[j][1], col = j === 'color' ? (Array.isArray(level.jobs.color) ? level.jobs.color[0] : level.jobs.color) : '#e0508a';
    poly(c, done ? '#1f7a4a' : 'rgba(80,30,60,.82)', [[x, 32], [x + cw, 32], [x + cw, 94], [x, 94]]);
    c.save(); c.translate(x + cw / 2, 72); c.scale(0.4, 0.4); drawTool(c, tool, 0, false, col); c.restore();
    if (j === 'color' && Array.isArray(level.jobs.color)) level.jobs.color.forEach((cc, q) => { c.fillStyle = cc; c.beginPath(); c.arc(x + 8 + q * 11, 40, 4.4, 0, 7); c.fill(); });
    else if (j === 'color') { c.fillStyle = col; c.beginPath(); c.arc(x + cw - 9, 42, 6, 0, 7); c.fill(); c.strokeStyle = '#fffaf0'; c.lineWidth = 1.4; c.stroke(); }
    if (j === 'gems') words(c, `x${typeof level.jobs.gems === 'number' ? level.jobs.gems : 1}`, x + cw - 10, 44, 11, '#ffe06a');
    words(c, JOBS[j][0], x + cw / 2, 89, 10, '#fffaf0');
    c.fillStyle = done ? '#7ae0a4' : '#ffd45c'; c.fillRect(x + 2, 91, (cw - 4) * g.measure(j), 2.5);
    if (done) { c.strokeStyle = '#ffffff'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + cw - 18, 56); c.lineTo(x + cw - 12, 62); c.lineTo(x + cw - 3, 48); c.stroke(); }
  });
  if (!g.final) {
    const { x, y } = g.pos, on = g.using;
    c.save(); c.translate(x, y); drawTool(c, g.tool, t, on, g.colorPick); c.restore();
    c.lineWidth = 1.6; c.strokeStyle = on ? '#ffd45c' : 'rgba(255,255,255,.7)'; c.setLineDash([4, 4]); c.beginPath(); c.arc(x, y, RADIUS[g.tool], 0, 7); c.stroke(); c.setLineDash([]);
    if (g.tool === 'polish') g.swatches.forEach((col, k) => {
      const sx = 8 + k * 40, sel = col === g.colorPick; poly(c, sel ? '#ffffff' : '#1d1b16', [[sx - 3, BAR_Y - 44], [sx + 35, BAR_Y - 44], [sx + 35, BAR_Y - 10], [sx - 3, BAR_Y - 10]]); poly(c, col, [[sx, BAR_Y - 41], [sx + 32, BAR_Y - 41], [sx + 32, BAR_Y - 13], [sx, BAR_Y - 13]]); words(c, COLOR_NAME[col], sx + 16, BAR_Y - 22, 8.5, col === '#f4efe3' || col === '#e8a02c' ? '#1d1b16' : '#ffffff');
    });
    poly(c, 'rgba(60,20,45,.9)', [[0, BAR_Y - 2], [W, BAR_Y - 2], [W, H], [0, H]]);
    g.tools.forEach((tool, k) => {
      const sx = 4 + k * g.slot, sel = tool === g.tool; poly(c, sel ? '#ffd45c' : '#5a2c4a', [[sx, BAR_Y + 2], [sx + g.slot - 3, BAR_Y + 2], [sx + g.slot - 3, H - 4], [sx, H - 4]]);
      words(c, WORD[tool], sx + (g.slot - 3) / 2, H - 10, 10, sel ? '#1d1b16' : '#f6dce8');
      c.save(); c.translate(sx + (g.slot - 3) / 2, H - 20); c.scale(0.27, 0.27); drawTool(c, tool, 0, false, g.colorPick); c.restore();
    });
    c.strokeStyle = '#fffaf0'; c.lineWidth = 7; c.lineCap = 'round'; c.lineJoin = 'round'; poly(c, Object.keys(g.jobs).length && g.jobs.every(j => g.done[j]) ? '#1f7a4a' : '#e8604c', [[DONE.x, BAR_Y + 2], [DONE.x + DONE.w, BAR_Y + 2], [DONE.x + DONE.w, H - 4], [DONE.x, H - 4]]);
    c.beginPath(); c.moveTo(DONE.x + 12, BAR_Y + 22); c.lineTo(DONE.x + 23, BAR_Y + 33); c.lineTo(DONE.x + 41, BAR_Y + 12); c.stroke(); words(c, 'DONE', DONE.x + DONE.w / 2, BAR_Y + 46, 11, '#fffaf0');
    if (t - g.hintAt < 2) words(c, g.hint, 180, 114, 15, '#fffaf0', '#8a2f5a');
    else if (t < 6) { c.globalAlpha = clamp(6 - t, 0, 1); words(c, 'Pick a tool, then work on the nails', 180, 114, 14, '#fffaf0', '#8a2f5a'); c.globalAlpha = 1; }
  }
}
