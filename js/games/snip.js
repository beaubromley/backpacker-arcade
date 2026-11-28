// Snip Shop: a little salon. Each customer hands you an order card. Pick tools from the bar and get every job done:
// brush out tangles, snip to the dotted line, buzz the sides, spray and curl, dry, and dye.
import { shade, poly, gem, beam, gradient, words, shadow } from '../lowpoly.js';
import { W, H, base, clamp, BAD } from '../kit.js';

const CX = 180, CY = 270, RX = 80, RY = 94, N = 70, STEP = 4, END_Y = 450, FACE = 0.97;
const rad = a => a * Math.PI / 180;
const bez = (t, a, b, c, d) => { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d; };

// ---- Hair: every strand is a smooth path, up off the scalp, over the head, then falling in a gentle wave.
const STRANDS = Array.from({ length: N }, (_, i) => {
  const a = 3 + 174 * i / (N - 1), sa = Math.sin(rad(a)), side = a < 90 ? 1 : -1, u = Math.pow(sa, 0.85);
  const root = [CX + Math.cos(rad(a)) * RX * 0.95, CY - sa * RY * 0.95];
  let nx = Math.cos(rad(a)) / RX, ny = -Math.sin(rad(a)) / RY; const m = Math.hypot(nx, ny); nx /= m; ny /= m;
  const fall = [CX + side * (RX + 9 + 40 * u), CY + 24 - 16 * u];
  const d = Math.hypot(fall[0] - root[0], fall[1] - root[1]);
  const h1 = 0.16 * d + 12 + 20 * sa, h2 = 0.3 * d + 14;
  const curve = [];
  for (let k = 0; k <= 30; k++) { const t = k / 30; curve.push([bez(t, root[0], root[0] + nx * h1, fall[0], fall[0]), bez(t, root[1], root[1] + ny * h1, fall[1] - h2, fall[1])]); }
  const pts = [root.slice()];
  let carried = 0, last = curve[0];
  for (let k = 1; k < curve.length; k++) {
    let seg = Math.hypot(curve[k][0] - last[0], curve[k][1] - last[1]);
    while (carried + seg >= STEP) {
      const f = (STEP - carried) / seg;
      last = [last[0] + (curve[k][0] - last[0]) * f, last[1] + (curve[k][1] - last[1]) * f];
      pts.push(last.slice()); seg = Math.hypot(curve[k][0] - last[0], curve[k][1] - last[1]); carried = 0;
    }
    carried += seg; last = curve[k];
  }
  const bend = pts.length, [fx, fy] = pts.at(-1);
  for (let y = fy + STEP, k = 1; y <= END_Y; y += STEP, k++) {
    const s = k * STEP;
    pts.push([fx + side * s * 0.07 + Math.sin(s * 0.05 + i * 0.45) * 3.4 * Math.min(1, s / 70), y]);
  }
  return { a, sa, side, u, pts, bend, full: (pts.length - 1) * STEP, buzzy: a < 35 || a > 145 };
});
const pointAt = (st, s) => { const f = clamp(s / STEP, 0, st.pts.length - 1), j = Math.floor(f), p = st.pts[j], q = st.pts[Math.min(j + 1, st.pts.length - 1)], r = f - j; return [p[0] + (q[0] - p[0]) * r, p[1] + (q[1] - p[1]) * r]; };
const lineLength = (st, yAt) => { for (let j = st.bend; j < st.pts.length; j++) if (st.pts[j][1] >= yAt(st.pts[j][0])) return j * STEP; return st.full; };
const STYLES = {
  trim: st => lineLength(st, () => CY + 156),
  shoulder: st => lineLength(st, () => CY + 112),
  bob: st => lineLength(st, () => CY + 58),
  slant: st => lineLength(st, x => CY + 76 + 0.5 * (x - CX)),
  layers: st => lineLength(st, x => CY + 44 + 1.25 * (Math.abs(x - CX) - 89)),
};
const BUZZ_LEN = 28;

// ---- Tools
const TOOLS = ['scissors', 'clippers', 'brush', 'dryer', 'curlers', 'sprayer', 'dye'];
const LABEL = { scissors: 'Scissors', clippers: 'Clippers', brush: 'Brush', dryer: 'Hair dryer', curlers: 'Curlers', sprayer: 'Water sprayer', dye: 'Hair dye' };
const RADIUS = { scissors: 7, clippers: 15, brush: 17, dryer: 32, curlers: 16, sprayer: 28, dye: 17 };
const JOBS = { brush: ['Brush', 'brush'], cut: ['Cut', 'scissors'], buzz: ['Buzz', 'clippers'], dry: ['Dry', 'dryer'], curl: ['Curl', 'curlers', 'sprayer'], dye: ['Dye', 'dye'] };
const DYES = ['#2fa3b5', '#e0508a', '#6d4fa3', '#2f7dd1', '#e8a02c', '#3fae5a'];
const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const rgbStr = (v, k = 1, mix = 0) => `rgb(${v.map(x => Math.round(clamp((x + (255 - x) * mix) * k, 0, 255))).join(',')})`;

const SLOT = 42, BAR_Y = 474, DONE = { x: 304, w: 52 };

export default {
  id: 'snip', title: 'Snip Shop', tag: 'Skill', color: '#2c6b73', deep: true,
  blurb: 'Run a salon. Scissors, clippers, brush, dryer, curlers, sprayer and dye, one order card at a time.',
  how: 'Read the order card at the top, pick tools from the bar, and finish every job. Tap Done when you are happy.',
  keys: 'Mouse or touch. Keys 1 to 7 pick tools, Enter finishes.',
  levels: [
    { name: 'Tidy Trim', who: 'Sam', hair: '#7a4b2a', skin: '#e8b58e', jobs: { brush: 1, cut: 'trim' }, tol: 16, seconds: 55, stars: [350, 600, 820] },
    { name: 'Fresh From the Shower', who: 'Jo', hair: '#1f1b1a', skin: '#a8714a', jobs: { cut: 'shoulder', dry: 1 }, wet: true, tol: 15, seconds: 60, stars: [380, 620, 830] },
    { name: 'Splash of Color', who: 'Max', hair: '#c9692f', skin: '#f0c9a5', jobs: { cut: 'bob', dye: '#2fa3b5' }, tol: 14, seconds: 60, stars: [400, 640, 840] },
    { name: 'Big Curls', who: 'Pat', hair: '#e4b552', skin: '#d99d73', jobs: { cut: 'shoulder', curl: 1, dry: 1 }, tol: 14, seconds: 75, stars: [400, 640, 850] },
    { name: 'The Undercut', who: 'Riley', hair: '#3b2a24', skin: '#8f5f44', jobs: { brush: 1, buzz: 1, cut: 'layers' }, tol: 13, seconds: 75, stars: [400, 620, 780] },
    { name: 'Full Makeover', who: 'Quinn', hair: '#6d4fa3', skin: '#e8b58e', jobs: { brush: 1, buzz: 1, cut: 'slant', curl: 1, dry: 1, dye: '#e0508a' }, tol: 13, seconds: 110, stars: [420, 660, 860] },
  ],
  make(level, rand) {
    const jobs = Object.keys(level.jobs), tools = TOOLS.filter(t => jobs.some(j => JOBS[j].slice(1).includes(t)));
    const want = STRANDS.map(STYLES[level.jobs.cut] ?? (() => 0)), buzz = Boolean(level.jobs.buzz);
    const len = STRANDS.map(st => st.full), hairRgb = hexRgb(level.hair);
    const wet = STRANDS.map(() => level.wet ? 1 : 0), curl = STRANDS.map(() => 0);
    const tangle = STRANDS.map(() => level.jobs.brush ? 0.75 + rand() * 0.25 : 0), col = STRANDS.map(() => hairRgb.slice());
    const target = level.jobs.dye ? hexRgb(level.jobs.dye) : null;
    const swatches = target ? DYES.filter(d => d !== level.jobs.dye).slice(0, 3).concat(level.jobs.dye).sort((a, b) => (a < b) - 0.5 + (rand() - 0.5)) : [];
    const avg = arr => arr.reduce((a, b) => a + b, 0) / arr.length;
    const g = base({
      len, want, wet, curl, tangle, col, tools, swatches, jobs, tool: tools[0], pos: { x: CX, y: 120 }, using: false, last: null, dye: swatches[0] ?? '#2fa3b5',
      seenWet: Boolean(level.wet), nicks: 0, nickAt: -9, snipAt: -9, mood: 'calm', moodAt: -9, final: false, locks: [], done: {}, hint: '', hintAt: -9, tick: 0, level,
      measure(job) {
        switch (job) {
          case 'brush': return clamp(1 - avg(tangle) * 1.05, 0, 1);
          case 'dry': return this.seenWet ? clamp(1 - avg(wet) * 1.05, 0, 1) : 0;
          case 'curl': return clamp(avg(curl) * 1.1, 0, 1);
          case 'dye': return clamp(1 - avg(col.map(c => Math.hypot(c[0] - target[0], c[1] - target[1], c[2] - target[2]))) / 200, 0, 1);
          case 'cut': { let n = 0, good = 0; STRANDS.forEach((st, i) => { if (buzz && st.buzzy) return; n++; if (Math.abs(len[i] - want[i]) <= level.tol) good++; }); return good / n; }
          case 'buzz': { let n = 0, good = 0; STRANDS.forEach((st, i) => { if (!st.buzzy) return; n++; if (Math.abs(len[i] - BUZZ_LEN) <= 14) good++; }); return good / n; }
        }
      },
      calc() { let sum = 0, weight = 0; for (const j of jobs) { const w = j === 'cut' ? 2 : 1; sum += w * this.measure(j); weight += w; } return Math.max(0, Math.round(900 * sum / weight - this.nicks * 40)); },
      hud() { return `Jobs ${Object.values(this.done).filter(Boolean).length}/${jobs.length}`; },
      update(dt) {
        this.tick++;
        if (!this.seenWet && this.tick % 12 === 0 && avg(wet) > 0.5) this.seenWet = true;
        if (!this.final && this.tick % 6 === 0) {
          this.score = this.calc();
          for (const j of jobs) if (!this.done[j] && this.measure(j) >= (j === 'cut' || j === 'buzz' ? 0.85 : 0.9)) { this.done[j] = true; this.say(`${JOBS[j][0]} done!`); this.sfx('ding'); }
        }
        if (this.using && !this.final && this.tick % 4 === 0) this.area(dt * 4);
        for (const k of this.locks) { k.x += k.vx * dt; k.y += k.vy * dt; k.vy += 380 * dt; k.rot += k.spin * dt; }
        this.locks = this.locks.filter(k => this.now - k.t < 1.1);
      },
      lock() {
        const m = this.score / 900, left = Math.max(0, (level.seconds - this.now) / level.seconds);
        this.final = true; this.using = false; this.score = Math.round(this.calc() + 100 * left * clamp(m, 0, 1));
        const good = this.calc() / 900;
        this.mood = good >= 0.85 ? 'happy' : good >= 0.5 ? 'calm' : 'worried'; this.moodAt = this.now;
        this.say(good >= 0.85 ? 'Looks amazing!' : good >= 0.5 ? 'Not bad!' : 'Hmm...', good >= 0.5 ? '#1f7a4a' : BAD);
        this.sfx(good >= 0.5 ? 'win' : 'buzz'); this.outro = 1.6;
        if (good >= 0.85) this.fx.burst(this.now, CX, CY - 110, ['#f5c542', '#ffffff', '#c8412b'], { n: 26, speed: 220 });
      },
      pick(name) { if (tools.includes(name) && name !== this.tool) { this.tool = name; this.using = false; this.sfx('click'); } },
      place(x, y) { this.pos.x = clamp(x, 0, W); this.pos.y = clamp(y - (this.touch ? 44 : 0), 0, H - 12); },
      hover(x, y) { if (!this.finished) this.place(x, y); },
      down(x, y) {
        if (y >= BAR_Y - 2) {
          if (x >= DONE.x) return this.end(true);
          return this.pick(tools[Math.floor((x - 4) / SLOT)]);
        }
        if (this.tool === 'dye' && y > BAR_Y - 42) { const k = Math.floor((x - 8) / 40); if (swatches[k]) { this.dye = swatches[k]; this.sfx('click'); } return; }
        this.using = true; this.place(x, y); this.last = { ...this.pos };
        this.stroke(this.pos.x, this.pos.y, 0);
      },
      move(x, y) {
        if (!this.using) return this.place(x, y);
        this.place(x, y);
        const a = this.last, b = this.pos, dist = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(dist / 4));
        for (let k = 1; k <= n; k++) this.stroke(a.x + (b.x - a.x) * k / n, a.y + (b.y - a.y) * k / n, dist / n);
        this.last = { ...b };
      },
      up() { this.using = false; },
      key(code, down) { if (!down) return; if (code === 'Enter') return this.end(true); const n = /^Digit(\d)$/.exec(code); if (n) this.pick(tools[n[1] - 1]); },
      say2(text) { if (this.now - this.hintAt > 2.5) { this.hintAt = this.now; this.hint = text; } },
      // Tools that work as you drag: scissors, clippers and brush.
      stroke(px, py, moved) {
        const tool = this.tool, R = RADIUS[tool];
        if (tool === 'brush') {
          let hit = false;
          for (let i = 0; i < N; i++) if (tangle[i] > 0 && this.near(i, px, py, R, 3)) { tangle[i] = Math.max(0, tangle[i] - moved * 0.012); hit = true; }
          if (hit && moved > 2 && this.now - this.snipAt > 0.08) { this.snipAt = this.now; this.sfx('brush'); }
          return;
        }
        if (tool !== 'scissors' && tool !== 'clippers') return;
        let cut = false;
        for (let i = 0; i < N; i++) {
          const st = STRANDS[i], top = Math.floor(len[i] / STEP);
          if (tool === 'scissors') {
            if (tangle[i] > 0.45 && this.near(i, px, py, R, 4)) { this.say2('Tangled! Brush it first.'); continue; }
            for (let j = 4; j <= top; j++) { const p = this.pt(i, j); if (Math.hypot(p[0] - px, p[1] - py) < R) { this.trim(i, j * STEP); cut = true; break; } }
          } else if (st.buzzy) { // clippers only reach hair near the scalp, and leave stubble
            for (let j = 3; j <= Math.min(top, 18); j++) { const p = this.pt(i, j); if (Math.hypot(p[0] - px, p[1] - py) < R) { if (len[i] > BUZZ_LEN) { this.trim(i, BUZZ_LEN); cut = true; } break; } }
          }
        }
        if (cut && this.now - this.snipAt > 0.09) { this.snipAt = this.now; this.sfx(tool === 'scissors' ? 'snip' : 'clip'); }
        const ex = (px - CX) / (RX * FACE), ey = (py - CY) / (RY * FACE);
        if (ex * ex + ey * ey < 1 && this.now - this.nickAt > 0.7) {
          this.nickAt = this.now; this.nicks++; this.mood = 'ouch'; this.moodAt = this.now;
          this.say('Ouch!', BAD); this.sfx('hit'); this.fx.shake(this.now, 5); this.fx.burst(this.now, px, py, ['#ffffff', '#e8604c'], { n: 8 });
        }
      },
      trim(i, to) {
        const old = len[i]; len[i] = to;
        if (this.locks.length < 70 && i % 3 === 0) this.locks.push({ x: this.pt(i, Math.floor(to / STEP))[0], y: this.pt(i, Math.floor(to / STEP))[1], vx: (rand() - 0.5) * 60, vy: -20, rot: rand() * 3, spin: (rand() - 0.5) * 8, t: this.now, size: Math.min(26, old - to), shade: (rand() - 0.5) * 0.3, rgb: col[i].slice() });
      },
      // Tools that work while held: sprayer, dryer, curlers and dye.
      area(dt) {
        const tool = this.tool, R = RADIUS[tool], { x, y } = this.pos;
        if (!['sprayer', 'dryer', 'curlers', 'dye'].includes(tool)) return;
        let hit = 0, dry = 0;
        for (let i = 0; i < N; i++) {
          if (!this.near(i, x, y, R, 2)) continue;
          hit++;
          if (tool === 'sprayer') wet[i] = Math.min(1, wet[i] + dt * 2.4);
          else if (tool === 'dryer') { if (wet[i] > 0) dry++; wet[i] = Math.max(0, wet[i] - dt * 1.6); }
          else if (tool === 'curlers') { if (wet[i] > 0.3) curl[i] = Math.min(1, curl[i] + dt * 1.1); else this.say2('Curlers need damp hair. Spray it first!'); }
          else if (tool === 'dye') for (let k = 0; k < 3; k++) col[i][k] += (hexRgb(this.dye)[k] - col[i][k]) * Math.min(1, dt * 3.2);
        }
        if (this.now - this.snipAt > 0.12) {
          this.snipAt = this.now;
          if (tool === 'sprayer') { this.sfx('spray'); this.fx.burst(this.now, x, y, ['#9fd6f0', '#ffffff'], { n: 3, speed: 90, gravity: 420, size: 3, life: 0.5, up: -40 }); }
          if (tool === 'dryer') this.sfx('dryer');
          if (tool === 'curlers' && hit) this.sfx('curl');
          if (tool === 'dye' && hit) this.sfx('dye');
        }
        void dry;
      },
      // Is any part of this strand within r of the point? Checks every `skip` points.
      near(i, px, py, r, skip) { const top = Math.floor(len[i] / STEP); for (let j = 2; j <= top; j += skip) { const p = this.pt(i, j); if (Math.abs(p[0] - px) < r && Math.abs(p[1] - py) < r && Math.hypot(p[0] - px, p[1] - py) < r) return true; } return false; },
      // Where a strand's point sits once curls and tangles are counted (no sway).
      pt(i, j) { return bent(STRANDS[i], j, curl[i], tangle[i], 0, 0); },
      guide() {
        if (!level.jobs.cut) return [];
        const path = []; let prev = null;
        STRANDS.forEach((st, i) => { if (buzz && st.buzzy) { prev = null; return; } const p = pointAt(st, want[i]); if (prev && Math.hypot(p[0] - prev[0], p[1] - prev[1]) > 34) path.push(null); path.push(p); prev = p; });
        const runs = []; let run = [];
        for (const p of path) { if (p) run.push(p); else { runs.push(run); run = []; } }
        runs.push(run);
        return runs.filter(r => r.length > 1).map(r => {
          const a = r[0], b = r[1], y = r.at(-1), z = r.at(-2), la = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, ly = Math.hypot(y[0] - z[0], y[1] - z[1]) || 1;
          return [[a[0] + (a[0] - b[0]) / la * 16, a[1] + (a[1] - b[1]) / la * 16], ...r, [y[0] + (y[0] - z[0]) / ly * 16, y[1] + (y[1] - z[1]) / ly * 16]];
        });
      },
      draw(c) { scene(c, this, level); },
    });
    return g;
  },
};

// A strand's point j with curls and tangles worked in, and an optional gentle sway.
function bent(st, j, curl, tangle, sway, i) {
  const p = st.pts[j], s = j * STEP, k = Math.max(0, s - 56);
  let x = p[0] + sway, y = p[1];
  if (curl > 0) { x += Math.sin(s * 0.3 + i * 0.7) * 8.5 * curl * Math.min(1, k / 40); y -= curl * k * 0.1; }
  if (tangle > 0) x += Math.sin(s * 0.55 + i * 1.3) * 5.5 * tangle + Math.sin(s * 1.3 + i) * 2.2 * tangle;
  return [x, y];
}
function strand(c, g, i, t, width, dx = 0) {
  const st = STRANDS[i], top = Math.floor(g.len[i] / STEP), calm = 1 - 0.7 * g.wet[i], blow = g.using && g.tool === 'dryer' ? 3 : 1;
  c.beginPath();
  for (let j = 0; j <= top; j++) {
    const k = Math.max(0, j * STEP - 60) / 130, sway = Math.sin(t * 1.5 * blow + i * 0.3 + j * 0.05) * 3.2 * k * st.side * calm * blow;
    const p = bent(st, j, g.curl[i], g.tangle[i], sway, i);
    j ? c.lineTo(p[0] + dx, p[1]) : c.moveTo(p[0] + dx, p[1]);
  }
  c.lineWidth = width; c.stroke();
}

// ---- Tool pictures. Drawn with the working end at the origin and the handle going up.
function drawTool(c, tool, t, on, dye) {
  switch (tool) {
    case 'scissors': {
      const open = on ? 0.14 + 0.2 * Math.abs(Math.sin(t * 26)) : 0.36;
      c.save(); c.translate(0, -30);
      for (const s of [-1, 1]) {
        c.save(); c.rotate(s * open);
        poly(c, s > 0 ? '#e9edf3' : '#cfd5df', [[-4.6, -1], [4.6, -1], [0, 34]]);
        poly(c, s > 0 ? '#aab2c0' : '#98a1b0', [[0, -1], [4.6, -1], [0, 34]]);
        beam(c, '#c8412b', 0, -2, 0, -24, 6.5, 6);
        c.lineWidth = 5; c.strokeStyle = '#d9533a'; c.beginPath(); c.ellipse(0, -34, 8, 10.5, 0, 0, 7); c.stroke();
        c.lineWidth = 1.6; c.strokeStyle = '#f08a7a'; c.beginPath(); c.ellipse(-1, -34, 5.6, 8, 0, 3.4, 5.4); c.stroke();
        c.restore();
      }
      gem(c, '#5b6270', 0, 0, 3.6, 3.6, { sides: 6, depth: 0 });
      c.restore(); break;
    }
    case 'clippers': {
      const jx = on ? Math.sin(t * 90) * 0.8 : 0;
      c.save(); c.translate(jx, 0);
      poly(c, '#3b4a5f', [[-13, -10], [13, -10], [15, -66], [-15, -66]]); poly(c, '#52647d', [[-13, -10], [0, -10], [0, -66], [-15, -66]]);
      poly(c, '#d5dae3', [[-14, 0], [14, 0], [13, -10], [-13, -10]]);
      for (let k = -6; k <= 6; k++) poly(c, '#7a8394', [[k * 2 - 0.9, 0], [k * 2 + 0.9, 0], [k * 2, 5]]);
      poly(c, '#e8604c', [[-4, -32], [4, -32], [4, -42], [-4, -42]]);
      c.restore(); break;
    }
    case 'brush':
      beam(c, '#8a5a3a', 0, -36, 0, -86, 10, 9);
      poly(c, '#c98a4a', [[-17, -6], [17, -6], [19, -38], [-19, -38]]); poly(c, '#dba264', [[-17, -6], [0, -6], [0, -38], [-19, -38]]);
      for (let k = -8; k <= 8; k++) beam(c, '#2a2320', k * 2, -6, k * 2 + (on ? Math.sin(t * 40 + k) : 0), 6, 1.8, 1);
      break;
    case 'dryer': {
      beam(c, '#2a3a5c', 12, -58, 24, -92, 12, 11);
      poly(c, '#f08a7a', [[-10, 0], [10, 0], [18, -22], [-18, -22]]); for (let k = -2; k <= 2; k++) beam(c, '#c8412b', k * 5, -2, k * 6, -20, 1.6);
      gem(c, '#e8604c', 0, -46, 21, 26, { sides: 9, depth: 0.25 });
      if (on) for (let k = 0; k < 4; k++) { const u = ((t * 3 + k * 0.25) % 1); c.globalAlpha = 1 - u; beam(c, '#ffffff', (k - 1.5) * 9, 6 + u * 46, (k - 1.5) * 10, 20 + u * 60, 2.4, 1); } c.globalAlpha = 1;
      break;
    }
    case 'curlers': {
      beam(c, '#7b4fa3', 0, -28, 0, -80, 9, 8);
      poly(c, '#e87aa8', [[-13, -2], [13, -2], [13, -30], [-13, -30]]); poly(c, '#f4a3c4', [[-13, -2], [0, -2], [0, -30], [-13, -30]]);
      for (let k = 0; k < 4; k++) { const y = -6 - ((k * 7 + (on ? t * 40 : 0)) % 28); beam(c, '#ffffff', -13, y, 13, y - 3, 2.4, 2.4); }
      break;
    }
    case 'sprayer':
      poly(c, '#2a3a5c', [[-3, 0], [3, 0], [6, -12], [-6, -12]]);
      poly(c, '#e8604c', [[-13, -12], [13, -12], [13, -34], [-13, -34]]); poly(c, '#f08a7a', [[-13, -12], [0, -12], [0, -34], [-13, -34]]);
      poly(c, '#7fd0ff', [[-15, -34], [15, -34], [15, -84], [-15, -84]]); poly(c, '#b9e6ff', [[-15, -34], [-5, -34], [-5, -84], [-15, -84]]);
      poly(c, '#2a3a5c', [[10, -20], [20, -18], [16, -30]]);
      break;
    case 'dye':
      beam(c, '#2a3a5c', 0, -34, 0, -86, 9, 8);
      poly(c, '#cfd5df', [[-8, -34], [8, -34], [8, -42], [-8, -42]]);
      poly(c, dye, [[-10, -34], [10, -34], [5, 0], [-5, 0]]); poly(c, shade(dye, 0.3), [[-10, -34], [0, -34], [0, 0], [-5, 0]]);
      break;
  }
}

function scene(c, g, level) {
  const t = g.now, skin = level.skin;
  // Salon wall, shelf, poster, floor.
  c.fillStyle = gradient(c, 0, 400, '#2c6b73', '#4a9399'); c.fillRect(0, 0, W, H);
  for (let i = 0; i < 6; i++) poly(c, i % 2 ? '#35787f' : '#3a8087', [[i * 70 - 20, 0], [i * 70 + 50, 0], [i * 70 + 10, 410]]);
  poly(c, '#8a5a3a', [[16, 128], [120, 128], [124, 138], [12, 138]]);
  [['#e8604c', 26], ['#f5c542', 52], ['#7fd0ff', 78], ['#9be39a', 100]].forEach(([col, x], i) => { gem(c, col, x + 8, 114 - i % 2 * 4, 8, 12, { sides: 6, depth: 0.25 }); poly(c, shade(col, -0.25), [[x + 3, 123], [x + 13, 123], [x + 13, 128], [x + 3, 128]]); });
  poly(c, '#f5e9c8', [[270, 110], [340, 110], [340, 176], [270, 176]]); poly(c, '#e0a526', [[278, 118], [332, 118], [305, 170]]); poly(c, '#c8412b', [[278, 118], [305, 170], [278, 170]]);
  for (let r = 0; r < 4; r++) for (let k = -1; k < 10; k++) poly(c, (k + r) % 2 ? '#e9e1cf' : '#6f8f96', [[k * 40 + r * 14 - 14, 420 + r * 28], [k * 40 + r * 14 + 26, 420 + r * 28], [k * 40 + r * 18 + 28, 448 + r * 28], [k * 40 + r * 18 - 16, 448 + r * 28]]);
  gem(c, '#8a2f2a', CX, CY + 40, 118, 150, { sides: 10, depth: 0.15 });
  // Hair behind the shoulders.
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (let i = 0; i < N; i += 2) { c.strokeStyle = rgbStr(g.col[i], 0.55 - 0.1 * g.wet[i]); strand(c, g, i, t, 11, STRANDS[i].side * -6); }
  // Cape and neck.
  poly(c, '#3b6fa3', [[CX - 34, CY + 96], [CX + 34, CY + 96], [CX + 150, H], [CX - 150, H]]);
  poly(c, '#2f5d8c', [[CX, CY + 96], [CX + 34, CY + 96], [CX + 150, H], [CX + 40, H]]);
  poly(c, '#5b8fc4', [[CX - 34, CY + 96], [CX, CY + 96], [CX - 40, H], [CX - 150, H]]);
  beam(c, shade(skin, -0.12), CX, CY + 70, CX, CY + 120, 56, 62);
  poly(c, '#ffffff', [[CX - 46, CY + 104], [CX, CY + 124], [CX + 46, CY + 104], [CX + 34, CY + 96], [CX - 34, CY + 96]]);
  shadow(c, CX, CY + 106, 54, 8, 0.18);
  // Ears, head, face.
  for (const s of [-1, 1]) { c.fillStyle = shade(skin, -0.08); c.beginPath(); c.ellipse(CX + s * (RX + 1), CY + 10, 12, 17, 0, 0, 7); c.fill(); c.fillStyle = shade(skin, -0.22); c.beginPath(); c.ellipse(CX + s * (RX + 2), CY + 12, 5, 9, 0, 0, 7); c.fill(); }
  gem(c, skin, CX, CY, RX, RY, { sides: 14, depth: 0.2, turn: 0.1 });
  const blink = (t % 3.6) > 3.45 || g.mood === 'ouch';
  for (const s of [-1, 1]) {
    const ex = CX + s * 28, ey = CY + 4;
    if (blink) beam(c, '#2a2320', ex - 9, ey, ex + 9, ey, 3);
    else { gem(c, '#ffffff', ex, ey, 9, 7, { sides: 8, depth: 0.05 }); gem(c, '#2a2320', ex + clamp((g.pos.x - ex) / 40, -2, 2), ey + 0.5, 4, 4.5, { sides: 6, depth: 0 }); }
    beam(c, '#3b2a24', ex - 10, ey - 16 - (g.mood === 'ouch' ? 4 : 0), ex + 10, ey - 18 + (g.mood === 'worried' ? 4 * s : 0), 4, 3);
  }
  poly(c, shade(skin, -0.14), [[CX, CY + 6], [CX - 9, CY + 34], [CX + 9, CY + 34]]); poly(c, shade(skin, 0.12), [[CX, CY + 6], [CX - 9, CY + 34], [CX, CY + 30]]);
  for (const s of [-1, 1]) gem(c, '#f08a7a', CX + s * 46, CY + 32, 9, 6, { sides: 6, depth: 0 });
  const my = CY + 54, mood = t - g.moodAt < 1.3 || g.final ? g.mood : 'calm';
  if (mood === 'ouch') gem(c, '#5a1f1f', CX, my + 2, 14, 11, { sides: 8, depth: 0.1 });
  else if (mood === 'happy') { poly(c, '#5a1f1f', [[CX - 22, my - 6], [CX + 22, my - 6], [CX, my + 16]]); poly(c, '#ffffff', [[CX - 18, my - 5], [CX + 18, my - 5], [CX + 14, my + 1], [CX - 14, my + 1]]); }
  else if (mood === 'worried') poly(c, '#5a1f1f', [[CX - 14, my + 6], [CX, my], [CX + 14, my + 6], [CX, my + 3]]);
  else poly(c, '#5a1f1f', [[CX - 14, my - 2], [CX, my + 4], [CX + 14, my - 2], [CX, my + 7]]);
  // Hair: smooth strokes, darker and shinier when wet, with a soft highlight.
  if (g.jobs.buzz && !g.done.buzz) { c.globalAlpha = 0.4 + 0.2 * Math.sin(t * 5); c.strokeStyle = '#ffd45c'; STRANDS.forEach((st, i) => { if (st.buzzy && g.len[i] > BUZZ_LEN + 6) { const top = Math.min(18, Math.floor(g.len[i] / STEP)); c.beginPath(); for (let j = 0; j <= top; j++) { const p = bent(st, j, 0, 0, 0, i); j ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); } c.lineWidth = 16; c.stroke(); } }); c.globalAlpha = 1; }
  for (let i = 0; i < N; i++) { c.strokeStyle = rgbStr(g.col[i], 1 - 0.3 * g.wet[i] + ((i * 7) % 5 - 2) * 0.04); strand(c, g, i, t, 9); }
  c.globalAlpha = 0.28 + 0.3 * g.wet[0]; c.strokeStyle = '#ffffff';
  for (let i = 4; i < N; i += 7) { c.globalAlpha = 0.25 + 0.35 * g.wet[i]; strand(c, g, i, t, 2.2, -1); }
  c.globalAlpha = 1;
  for (const k of g.locks) {
    const age = (t - k.t) / 1.1; c.globalAlpha = Math.max(0, 1 - age * age);
    c.save(); c.translate(k.x, k.y); c.rotate(k.rot); c.strokeStyle = rgbStr(k.rgb, 1 + k.shade); c.lineWidth = 5; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(6, k.size / 2, 0, k.size); c.stroke(); c.restore();
  }
  c.globalAlpha = 1;
  // The dotted line for the cut.
  if (!g.final) {
    c.lineJoin = 'round'; c.lineCap = 'butt';
    const runs = g.guide();
    for (const [width, color, dash] of [[7, 'rgba(29,27,22,.4)', []], [3.5, '#ffd45c', [8, 6]]]) {
      c.beginPath(); for (const r of runs) r.forEach((p, k) => k ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]));
      c.lineWidth = width; c.strokeStyle = color; c.setLineDash(dash); c.stroke(); c.setLineDash([]);
    }
  }
  // Header: customer and the order card.
  words(c, `${level.who}: ${level.name}`, CX, 24, 17, '#fffaf0', '#1d1b16');
  const jobs = g.jobs, cw = Math.min(56, (W - 16) / jobs.length - 3), x0 = CX - (jobs.length * (cw + 3) - 3) / 2;
  jobs.forEach((j, k) => {
    const x = x0 + k * (cw + 3), m = g.measure(j), done = g.done[j];
    poly(c, done ? '#1f7a4a' : 'rgba(29,27,22,.72)', [[x, 34], [x + cw, 34], [x + cw, 58], [x, 58]]);
    c.fillStyle = done ? '#7ae0a4' : '#ffd45c'; c.fillRect(x + 2, 55, (cw - 4) * m, 2.5);
    words(c, JOBS[j][0], x + cw / 2 + (j === 'dye' ? 4 : 0), 51, 12.5, '#fffaf0');
    if (j === 'dye') { c.fillStyle = level.jobs.dye; c.beginPath(); c.arc(x + 8, 46, 4.5, 0, 7); c.fill(); c.strokeStyle = '#fffaf0'; c.lineWidth = 1.2; c.stroke(); }
  });
  if (!g.final) {
    // The tool in hand.
    const { x, y } = g.pos, on = g.using;
    c.save(); c.translate(x, y); drawTool(c, g.tool, t, on, g.dye); c.restore();
    c.lineWidth = 1.6; c.strokeStyle = on ? '#ffd45c' : 'rgba(255,255,255,.55)'; c.setLineDash([4, 4]); c.beginPath(); c.arc(x, y, RADIUS[g.tool], 0, 7); c.stroke(); c.setLineDash([]);
    // Colour choices when the dye is out.
    if (g.tool === 'dye') g.swatches.forEach((d, k) => {
      const sx = 8 + k * 40, sel = d === g.dye;
      poly(c, sel ? '#ffffff' : '#1d1b16', [[sx - 3, BAR_Y - 40], [sx + 35, BAR_Y - 40], [sx + 35, BAR_Y - 10], [sx - 3, BAR_Y - 10]]);
      poly(c, d, [[sx, BAR_Y - 37], [sx + 32, BAR_Y - 37], [sx + 32, BAR_Y - 13], [sx, BAR_Y - 13]]); poly(c, shade(d, 0.3), [[sx, BAR_Y - 37], [sx + 32, BAR_Y - 37], [sx, BAR_Y - 13]]);
    });
    // Toolbar.
    poly(c, 'rgba(29,27,22,.88)', [[0, BAR_Y - 2], [W, BAR_Y - 2], [W, H], [0, H]]);
    g.tools.forEach((tool, k) => {
      const sx = 4 + k * SLOT, sel = tool === g.tool;
      poly(c, sel ? '#e0a526' : '#3a3f4d', [[sx, BAR_Y + 2], [sx + SLOT - 3, BAR_Y + 2], [sx + SLOT - 3, H - 4], [sx, H - 4]]);
      c.save(); c.translate(sx + (SLOT - 3) / 2, H - 8); c.scale(0.4, 0.4); drawTool(c, tool, 0, false, g.dye); c.restore();
      words(c, String(k + 1), sx + 8, BAR_Y + 14, 10, sel ? '#1d1b16' : '#9aa3b2');
    });
    const ready = Object.keys(g.jobs).every(j => g.done[j]);
    poly(c, ready ? '#1f7a4a' : '#e8604c', [[DONE.x, BAR_Y + 2], [DONE.x + DONE.w, BAR_Y + 2], [DONE.x + DONE.w, H - 4], [DONE.x, H - 4]]);
    words(c, 'Done', DONE.x + DONE.w / 2, BAR_Y + 31, 17, '#fffaf0');
    words(c, LABEL[g.tool], 292, BAR_Y - 10, 13, '#fffaf0', '#1d1b16');
    if (t - g.hintAt < 2.5) words(c, g.hint, CX, 92, 15, '#fffaf0', '#c43d2b');
    else if (t < 6) { c.globalAlpha = clamp(6 - t, 0, 1); words(c, 'Pick a tool below, then work on the hair', CX, 92, 15, '#fffaf0', '#1d1b16'); c.globalAlpha = 1; }
  }
}
