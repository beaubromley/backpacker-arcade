// Snip Shop: a little salon. Each customer hands you an order card. Pick tools from the bar and get every job done:
// brush out tangles, snip to the dotted line, buzz the sides, spray and curl, dry, and dye.
import { shade, poly, gem, beam, gradient, words, shadow } from '../lowpoly.js';
import { W, H, base, clamp, BAD } from '../kit.js';

const CX = 180, CY = 270, RX = 80, RY = 94, N = 70, STEP = 4, END_Y = 450, FACE = 0.97;
const rad = a => a * Math.PI / 180;
const bez = (t, a, b, c, d) => { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d; };

// ---- Hair: every strand is a smooth path, up off the scalp, over the head, then falling in a gentle wave.
const HEAD = Array.from({ length: N }, (_, i) => {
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
  return { kind: 'head', a, sa, side, u, pts, bend, full: (pts.length - 1) * STEP, buzzy: a < 35 || a > 145 };
});
// ---- Beards: strands rooted along the jaw, leaving the face and then hanging straight down.
const NB = 44, END_B = 520;
const BEARD = Array.from({ length: NB }, (_, i) => {
  const t = i / (NB - 1), a = 196 + 148 * t;
  const root = [CX + Math.cos(rad(a)) * RX * 0.93, CY - Math.sin(rad(a)) * RY * 0.93];
  let nx = Math.cos(rad(a)) / RX, ny = -Math.sin(rad(a)) / RY; const m = Math.hypot(nx, ny); nx /= m; ny /= m;
  const th0 = Math.atan2(ny, nx), pts = [root.slice()]; let x = root[0], y = root[1];
  for (let k = 1; k < 80; k++) {
    const sLen = k * STEP, th = th0 + (Math.PI / 2 - th0) * (1 - Math.exp(-sLen / 14));
    x += Math.cos(th) * STEP + Math.sin(sLen * 0.07 + i * 0.6) * 0.5; y += Math.sin(th) * STEP; pts.push([x, y]);
    if (y >= END_B) break;
  }
  return { kind: 'beard', a, t, sa: 1, side: t < 0.5 ? -1 : 1, u: 1, pts, bend: 4, full: (pts.length - 1) * STEP, buzzy: t < 0.2 || t > 0.8 };
});
const chinAt = st => Math.sin(Math.PI * st.t);
const BEARD_STYLES = {
  neat: st => 36 + 52 * Math.pow(chinAt(st), 0.8),
  goatee: st => 58 + 56 * Math.pow(chinAt(st), 2),
  long: st => 96 + 36 * chinAt(st),
  point: st => 40 + 100 * Math.pow(chinAt(st), 2.4),
};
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

// ---- Small features for the old customer: tufts in the ears, hair in the nose and bushy eyebrows.
const tuft = (kind, side, root, th0, total, bendStep) => {
  const pts = [root.slice()]; let x = root[0], y = root[1], th = th0;
  for (let k = 1; k <= total / STEP; k++) { th += bendStep; x += Math.cos(th) * STEP; y += Math.sin(th) * STEP; pts.push([x, y]); }
  return { kind, side, sa: 1, u: 1, pts, bend: 3, full: (pts.length - 1) * STEP, buzzy: kind === 'ear' };
};
const FEAT = [];
for (const side of [-1, 1]) {
  for (let i = 0; i < 10; i++) FEAT.push(tuft('ear', side, [CX + side * (RX + 4), CY + 8 + i * 1.6], side > 0 ? rad(-30 + i * 9) : rad(210 - i * 9), 38 + (i % 4) * 5, side > 0 ? 0.03 : -0.03));
  for (let i = 0; i < 7; i++) FEAT.push(tuft('nose', side, [CX + side * 6, CY + 32], rad(90 + side * (8 + i * 7)), 32 + (i % 3) * 5, side * 0.015));
  for (let i = 0; i < 9; i++) { const u = i / 8, bx = CX + side * 28 - 14 + 28 * u, by = CY + 4 - 16 - 4 * Math.sin(Math.PI * u); FEAT.push(tuft('brow', side, [bx, by], rad(-90 + (u - 0.5) * 60 * side + (i % 3) * 3), 32 + 12 * Math.sin(Math.PI * u) + (i % 3) * 3, (u - 0.5) * 0.04 * side)); }
}
const FEAT_WIDTH = { ear: 4, nose: 3, brow: 5 };

// ---- Tools
const TOOLS = ['scissors', 'clippers', 'razor', 'brush', 'dryer', 'curlers', 'sprayer', 'dye', 'shampoo', 'tonic'];
const LABEL = { scissors: 'Scissors', clippers: 'Clippers', brush: 'Brush', dryer: 'Hair dryer', curlers: 'Curlers', sprayer: 'Water sprayer', dye: 'Hair dye', shampoo: 'Shampoo', tonic: 'Hair tonic', razor: 'Razor' };
const RADIUS = { scissors: 7, razor: 12, clippers: 15, brush: 17, dryer: 32, curlers: 16, sprayer: 28, dye: 17, shampoo: 22, tonic: 26 };
const JOBS = { brush: ['Brush', 'brush'], cut: ['Cut', 'scissors'], beard: ['Beard', 'scissors'], buzz: ['Buzz', 'clippers'], dry: ['Dry', 'dryer'], curl: ['Curl', 'curlers', 'sprayer'], dye: ['Dye', 'dye'], undye: ['Redye', 'dye'], shave: ['Shave', 'razor'], ears: ['Ears', 'razor'], nose: ['Nose', 'scissors'], brows: ['Brows', 'scissors'], wash: ['Wash', 'shampoo', 'sprayer'] };
const DYES = ['#2fa3b5', '#e0508a', '#6d4fa3', '#2f7dd1', '#e8a02c', '#3fae5a'];
const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const rgbStr = (v, k = 1, mix = 0) => `rgb(${v.map(x => Math.round(clamp((x + (255 - x) * mix) * k, 0, 255))).join(',')})`;

const SHORT = { scissors: 'Cut', clippers: 'Buzz', razor: 'Shave', brush: 'Brush', dryer: 'Dry', curlers: 'Curl', sprayer: 'Spray', dye: 'Dye', shampoo: 'Wash', tonic: 'Grow' };
const SLOT = 42, BAR_Y = 474, DONE = { x: 304, w: 52 };

export default {
  id: 'snip', title: 'Snip Shop', tag: 'Skill', color: '#2c6b73', deep: true,
  blurb: 'Run a salon. Scissors, clippers, brush, dryer, curlers, sprayer, shampoo and dye: haircuts, beards, a sasquatch who wants everything, and a freestyle chair.',
  how: 'Read the order card at the top: each picture is a tool and a spot on the head. Pick that tool from the bar and finish every job. On the freestyle level there is no card: use any tool, any way, and earn style points. Tap Done when you are happy.',
  keys: 'Mouse or touch. Keys 1 to 7 pick tools, Enter finishes.',
  levels: [
    { name: 'Tidy Trim', who: 'Sam', hair: '#7a4b2a', skin: '#e8b58e', jobs: { brush: 1, cut: 'trim' }, tol: 16, seconds: 55, stars: [350, 600, 820] },
    { name: 'Fresh From the Shower', who: 'Jo', hair: '#1f1b1a', skin: '#a8714a', jobs: { cut: 'shoulder', dry: 1 }, wet: true, tol: 15, seconds: 60, stars: [380, 620, 830] },
    { name: 'Splash of Color', who: 'Max', hair: '#c9692f', skin: '#f0c9a5', jobs: { cut: 'bob', dye: '#2fa3b5' }, tol: 14, seconds: 60, stars: [400, 640, 840] },
    { name: 'Big Curls', who: 'Pat', hair: '#e4b552', skin: '#d99d73', jobs: { cut: 'shoulder', curl: 1, dry: 1 }, tol: 14, seconds: 75, stars: [400, 640, 850] },
    { name: 'The Undercut', who: 'Riley', hair: '#3b2a24', skin: '#8f5f44', jobs: { brush: 1, buzz: 1, cut: 'layers' }, tol: 13, seconds: 75, stars: [400, 620, 780] },
    { name: 'Full Makeover', who: 'Quinn', hair: '#6d4fa3', skin: '#e8b58e', jobs: { brush: 1, buzz: 1, cut: 'slant', curl: 1, dry: 1, dye: '#e0508a' }, tol: 13, seconds: 110, stars: [420, 660, 860] },
    { name: 'Smooth Operator', who: 'Boris', bald: true, beard: true, hair: '#3b2a24', beardColor: '#3b2a24', skin: '#d99d73', jobs: { brush: 1, shave: 1, beard: 'goatee' }, tol: 16, seconds: 85, stars: [380, 600, 780] },
    { name: 'Sasquatch Spa', who: 'Sasquatch', beard: true, fur: true, tangle: 1, hair: '#6b4a2e', beardColor: '#6b4a2e', skin: '#7a5638', jobs: { wash: 1, brush: 1, cut: 'bob', beard: 'neat', curl: 1, dry: 1, dye: '#2fa3b5', undye: 1 }, tol: 16, seconds: 240, stars: [400, 640, 820] },
    { name: 'Freestyle', who: 'Alex', free: true, beard: true, hair: '#7a4b2a', beardColor: '#7a4b2a', skin: '#e8b58e', jobs: {}, tol: 16, seconds: 110, stars: [300, 500, 680] },
    { name: 'Old Timer', who: 'Grandpa Gus', old: true, hair: '#d9d9de', skin: '#e0b08e', jobs: { ears: 1, nose: 1, brows: 'neat' }, tol: 11, seconds: 75, stars: [400, 650, 820] },
  ],
  make(level, rand) {
    // Which strands this customer has: head hair, a beard, or just a beard (the bald customer).
    const S = level.old ? FEAT : level.bald ? BEARD : level.beard ? HEAD.concat(BEARD) : HEAD, free = Boolean(level.free);
    const jobs = Object.keys(level.jobs), tools = free ? TOOLS.slice() : TOOLS.filter(t => jobs.some(j => JOBS[j].slice(1).includes(t)));
    const buzz = Boolean(level.jobs.buzz || level.jobs.shave);
    const want = S.map(st => st.kind === 'brow' ? 20 : (st.kind === 'beard' ? BEARD_STYLES[level.jobs.beard] : STYLES[level.jobs.cut])?.(st) ?? 0);
    const len = S.map(st => st.full), hairRgb = hexRgb(level.hair), beardRgb = hexRgb(level.beardColor ?? level.hair), orig = S.map(st => (st.kind === 'beard' ? beardRgb : hairRgb).slice());
    const wet = S.map(() => level.wet ? 1 : 0), curl = S.map(() => 0), foam = S.map(() => 0), soap = S.map(() => 0);
    const tangle = S.map(() => level.jobs.brush ? Math.min(1, level.tangle ?? 0.75 + rand() * 0.25) : 0), col = S.map(st => (st.kind === 'beard' ? beardRgb : hairRgb).slice());
    const target = level.jobs.dye ? hexRgb(level.jobs.dye) : null;
    const swatches = free ? DYES.slice() : target ? DYES.filter(d => d !== level.jobs.dye).slice(0, 3).concat(level.jobs.dye, level.jobs.undye ? [level.hair] : []).sort((a, b) => (a < b) - 0.5 + (rand() - 0.5)) : [];
    const avg = arr => arr.reduce((a, b) => a + b, 0) / arr.length;
    const slot = Math.min(SLOT, Math.floor((DONE.x - 8) / tools.length));
    const g = base({
      S, free, used: new Set(), orig, foam, soap, slot, mindAt: null, len, want, wet, curl, tangle, col, tools, swatches, jobs, tool: tools[0], pos: { x: CX, y: 120 }, using: false, last: null, dye: swatches[0] ?? '#2fa3b5',
      seenWet: Boolean(level.wet), touched: {}, nicks: 0, nickAt: -9, snipAt: -9, mood: 'calm', moodAt: -9, final: false, locks: [], done: {}, hint: '', hintAt: -9, tick: 0, level,
      measure(job) {
        switch (job) {
          case 'brush': return clamp(1 - avg(tangle) * 1.05, 0, 1);
          case 'dry': return this.seenWet ? clamp(1 - avg(wet) * 1.05, 0, 1) : 0;
          case 'curl': return clamp(avg(curl) * 1.1, 0, 1);
          case 'wash': return clamp(avg(soap.map((v, i) => Math.min(1, v * 1.05) * (1 - foam[i]))) * 1.03, 0, 1);
          case 'undye': return this.done.dye ? clamp(1 - avg(col.map((c, i) => Math.hypot(c[0] - orig[i][0], c[1] - orig[i][1], c[2] - orig[i][2]))) / 200, 0, 1) : 0;
          case 'dye': return clamp(1 - avg(col.map(c => Math.hypot(c[0] - target[0], c[1] - target[1], c[2] - target[2]))) / 200, 0, 1);
          case 'cut': { let n = 0, good = 0; S.forEach((st, i) => { if (st.kind !== 'head' || (buzz && st.buzzy)) return; n++; if (Math.abs(len[i] - want[i]) <= level.tol) good++; }); return good / n; }
          case 'beard': { let n = 0, good = 0; S.forEach((st, i) => { if (st.kind !== 'beard' || (buzz && st.buzzy)) return; n++; if (Math.abs(len[i] - want[i]) <= level.tol + 10) good++; }); return n ? good / n : 1; }
          case 'shave': { let n = 0, good = 0; S.forEach((st, i) => { if (!st.buzzy || st.kind === 'ear') return; n++; if (len[i] <= 1) good++; }); return n ? good / n : 1; }
          case 'ears': { let n = 0, good = 0; S.forEach((st, i) => { if (st.kind !== 'ear') return; n++; if (len[i] <= 8) good++; }); return n ? good / n : 1; }
          case 'nose': { let n = 0, good = 0; S.forEach((st, i) => { if (st.kind !== 'nose') return; n++; if (len[i] <= 22) good++; }); return n ? good / n : 1; }
          case 'brows': { let n = 0, good = 0; S.forEach((st, i) => { if (st.kind !== 'brow') return; n++; if (Math.abs(len[i] - want[i]) <= level.tol) good++; }); return n ? good / n : 1; }
          case 'buzz': { let n = 0, good = 0; S.forEach((st, i) => { if (!st.buzzy) return; n++; if (Math.abs(len[i] - BUZZ_LEN) <= 14) good++; }); return good / n; }
        }
      },
      // Freestyle has no order card. Style points come from using the tools, how much colour and curl you add, and how interesting the cut is.
      freeParts() {
        const n = len.length, mean = len.reduce((a, l, i) => a + l / S[i].full, 0) / n, sd = Math.sqrt(len.reduce((a, l, i) => a + (l / S[i].full - mean) ** 2, 0) / n);
        const dye = clamp(avg(col.map((c, i) => Math.hypot(c[0] - orig[i][0], c[1] - orig[i][1], c[2] - orig[i][2]))) / 150, 0, 1);
        return { tools: this.used.size, dye, curl: clamp(avg(curl) * 1.4, 0, 1), cut: clamp(0.5 * (sd / 0.16) + 0.5 * ((1 - mean) / 0.45), 0, 1) };
      },
      calc() {
        if (free) { const f = this.freeParts(); return Math.max(0, Math.round(Math.min(9, f.tools) * 55 + f.dye * 150 + f.curl * 60 + f.cut * 150 - this.nicks * 40)); }
        let sum = 0, weight = 0; for (const j of jobs) { const w = j === 'cut' || j === 'beard' ? 2 : 1; sum += w * this.prog(j); weight += w; } return Math.max(0, Math.round(900 * sum / weight - this.nicks * 40));
      },
      // Progress on a job as shown to the player. Once the customer has changed his mind, the first dye job counts as done for good.
      prog(j) { return j === 'dye' && jobs.includes('undye') && this.done.dye ? 1 : this.measure(j); },
      hud() { return free ? `Style ${Math.round(this.score)}` : `Jobs ${Object.values(this.done).filter(Boolean).length}/${jobs.length}`; },
      update(dt) {
        this.tick++;
        if (!this.seenWet && this.tick % 12 === 0 && avg(wet) > 0.5) this.seenWet = true;
        if (!this.final && this.tick % 6 === 0) {
          this.score = this.calc();
          for (const j of jobs) if (!this.done[j] && this.measure(j) >= (['cut', 'buzz', 'beard', 'shave', 'ears', 'nose', 'brows'].includes(j) ? 0.85 : 0.9)) { this.done[j] = true; this.say(`${JOBS[j][0]} done!`); this.sfx('ding'); if (j === 'dye' && jobs.includes('undye')) this.mindAt = this.now + 1.3; }
        if (this.mindAt !== null && this.now >= this.mindAt) { this.mindAt = null; this.mood = 'worried'; this.moodAt = this.now; this.say('Wait... I changed my mind!', BAD); this.sfx('buzz'); }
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
          return this.pick(tools[Math.floor((x - 4) / slot)]);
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
      say2(tool) { if (this.now - this.hintAt > 2.5) { this.hintAt = this.now; this.hint = tool; } },
      // Tools that work as you drag: scissors, clippers and brush.
      stroke(px, py, moved) {
        const tool = this.tool, R = RADIUS[tool];
        if (tool === 'brush') {
          let hit = false;
          for (let i = 0; i < S.length; i++) if (tangle[i] > 0 && this.near(i, px, py, R, 3)) { tangle[i] = Math.max(0, tangle[i] - moved * 0.012); hit = true; }
          if (free && moved > 2) { for (let i = 0; i < S.length; i++) if (this.near(i, px, py, R, 3)) { this.touched.brush = (this.touched.brush ?? 0) + 1; break; } if ((this.touched.brush ?? 0) > 12) this.used.add('brush'); }
          if (hit && moved > 2 && this.now - this.snipAt > 0.08) { this.snipAt = this.now; this.sfx('brush'); }
          return;
        }
        if (tool !== 'scissors' && tool !== 'clippers' && tool !== 'razor') return;
        let cut = false;
        for (let i = 0; i < S.length; i++) {
          const st = S[i], top = Math.floor(len[i] / STEP);
          if (tool === 'scissors') {
            if (tangle[i] > 0.45 && this.near(i, px, py, R, 4)) { this.say2('brush'); continue; }
            for (let j = 4; j <= top; j++) { const p = this.pt(i, j); if (Math.hypot(p[0] - px, p[1] - py) < R) { this.trim(i, j * STEP); cut = true; break; } }
          } else if (st.buzzy) { // clippers and the razor only reach hair near the skin: clippers leave stubble, the razor takes it all the way off
            const floor = tool === 'razor' ? 0 : BUZZ_LEN;
            for (let j = 1; j <= Math.min(top, 18); j++) { const p = this.pt(i, j); if (Math.hypot(p[0] - px, p[1] - py) < R) { if (len[i] > floor) { this.trim(i, floor); cut = true; } break; } }
          }
        }
        if (cut) { this.touched[tool] = (this.touched[tool] ?? 0) + 1; if (this.touched[tool] > 8) this.used.add(tool); }
        if (cut && this.now - this.snipAt > 0.09) { this.snipAt = this.now; this.sfx(tool === 'scissors' ? 'snip' : 'clip'); }
        const ex = (px - CX) / (RX * FACE), ey = (py - CY) / (RY * FACE);
        // The old customer's hairs are all on his face, so only the eyes and mouth count as a nick.
        const onSkin = level.old ? Math.hypot(px - CX - 28, py - CY - 4) < 12 || Math.hypot(px - CX + 28, py - CY - 4) < 12 || Math.hypot(px - CX, py - CY - 54) < 13 : ex * ex + ey * ey < 1;
        if (onSkin && this.now - this.nickAt > 0.7) {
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
        if (!['sprayer', 'dryer', 'curlers', 'dye', 'shampoo', 'tonic'].includes(tool)) return;
        let hit = 0, dry = 0;
        for (let i = 0; i < S.length; i++) {
          if (!this.near(i, x, y, R, 2)) continue;
          hit++;
          if (tool === 'sprayer') { wet[i] = Math.min(1, wet[i] + dt * 2.4); foam[i] = Math.max(0, foam[i] - dt * 2.2); }
          else if (tool === 'shampoo') { foam[i] = Math.min(1, foam[i] + dt * 2.4); soap[i] = Math.max(soap[i], foam[i]); wet[i] = Math.min(1, wet[i] + dt * 0.8); }
          else if (tool === 'tonic') len[i] = Math.min(S[i].full, len[i] + dt * 110);
          else if (tool === 'dryer') { if (wet[i] > 0) dry++; wet[i] = Math.max(0, wet[i] - dt * 1.6); }
          else if (tool === 'curlers') { if (wet[i] > 0.3) curl[i] = Math.min(1, curl[i] + dt * 1.1); else this.say2('sprayer'); }
          else if (tool === 'dye') for (let k = 0; k < 3; k++) col[i][k] += (hexRgb(this.dye)[k] - col[i][k]) * Math.min(1, dt * 3.2);
        }
        if (hit) { this.touched[tool] = (this.touched[tool] ?? 0) + hit; if (this.touched[tool] > 25) this.used.add(tool); }
        if (this.now - this.snipAt > 0.12) {
          this.snipAt = this.now;
          if (tool === 'sprayer') { this.sfx('spray'); this.fx.burst(this.now, x, y, ['#9fd6f0', '#ffffff'], { n: 3, speed: 90, gravity: 420, size: 3, life: 0.5, up: -40 }); }
          if (tool === 'dryer') this.sfx('dryer');
          if (tool === 'curlers' && hit) this.sfx('curl');
          if (tool === 'dye' && hit) this.sfx('dye');
          if (tool === 'shampoo') { this.sfx('spray'); this.fx.burst(this.now, x, y, ['#ffffff', '#cfe9ff'], { n: 3, speed: 60, gravity: 100, size: 5, life: 0.7, up: 20 }); }
          if (tool === 'tonic' && hit) { this.sfx('dye'); this.fx.burst(this.now, x, y, ['#7ae0a4', '#ffffff'], { n: 2, speed: 50, gravity: -60, size: 4, life: 0.6, up: 10 }); }
        }
        void dry;
      },
      // Is any part of this strand within r of the point? Checks every `skip` points.
      near(i, px, py, r, skip) { const top = Math.floor(len[i] / STEP); for (let j = 2; j <= top; j += skip) { const p = this.pt(i, j); if (Math.abs(p[0] - px) < r && Math.abs(p[1] - py) < r && Math.hypot(p[0] - px, p[1] - py) < r) return true; } return false; },
      // Where a strand's point sits once curls and tangles are counted (no sway).
      pt(i, j) { return bent(S[i], j, curl[i], tangle[i], 0, 0); },
      // The dotted lines to cut along: one for the head hair and one for the beard, where the order calls for them.
      guide() {
        const out = [];
        for (const [kind, job] of [['head', 'cut'], ['beard', 'beard'], ['brow', 'brows']]) {
          if (!level.jobs[job]) continue;
          const path = []; let prev = null;
          S.forEach((st, i) => { if (st.kind !== kind) return; if (buzz && st.buzzy) { prev = null; return; } const p = pointAt(st, want[i]); if (prev && Math.hypot(p[0] - prev[0], p[1] - prev[1]) > 34) path.push(null); path.push(p); prev = p; });
          const runs = []; let run = [];
          for (const p of path) { if (p) run.push(p); else { runs.push(run); run = []; } }
          runs.push(run);
          for (const r of runs) {
            if (r.length < 2) continue;
            const a = r[0], b = r[1], y = r.at(-1), z = r.at(-2), la = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, ly = Math.hypot(y[0] - z[0], y[1] - z[1]) || 1;
            out.push([[a[0] + (a[0] - b[0]) / la * 16, a[1] + (a[1] - b[1]) / la * 16], ...r, [y[0] + (y[0] - z[0]) / ly * 16, y[1] + (y[1] - z[1]) / ly * 16]]);
          }
        }
        return out;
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
  const st = g.S[i], top = Math.floor(g.len[i] / STEP), calm = 1 - 0.7 * g.wet[i], blow = g.using && g.tool === 'dryer' ? 3 : 1;
  c.beginPath();
  for (let j = 0; j <= top; j++) {
    const k = Math.max(0, j * STEP - 60) / 130, sway = Math.sin(t * 1.5 * blow + i * 0.3 + j * 0.05) * 3.2 * k * st.side * calm * blow;
    const p = bent(st, j, g.curl[i], g.tangle[i], sway, i);
    j ? c.lineTo(p[0] + dx, p[1]) : c.moveTo(p[0] + dx, p[1]);
  }
  c.lineWidth = width; c.stroke();
}

// Little pictures that say where a job goes (head hair, beard, eyebrows, ears, nose), so nobody has to read.
function jobGlyph(c, job, x, y) {
  const faceJobs = ['cut', 'beard', 'brows', 'ears', 'nose', 'shave'];
  if (!faceJobs.includes(job)) return;
  c.save(); c.translate(x + 8, y + 8); c.lineCap = 'round'; c.lineJoin = 'round';
  c.fillStyle = '#f1c9a5'; c.beginPath(); c.arc(0, 1, 6.5, 0, 7); c.fill();
  c.strokeStyle = '#6b3f1f'; c.fillStyle = '#6b3f1f';
  if (job === 'cut') { c.lineWidth = 3.2; c.beginPath(); c.arc(0, 0, 7.5, Math.PI * 1.02, Math.PI * 1.98); c.stroke(); c.lineWidth = 2.4; c.beginPath(); c.moveTo(-7.5, 0); c.lineTo(-7.5, 7); c.moveTo(7.5, 0); c.lineTo(7.5, 7); c.stroke(); }
  if (job === 'beard') { c.beginPath(); c.arc(0, 1, 7, 0.15, Math.PI - 0.15); c.lineTo(-6, 4); c.lineTo(6, 4); c.closePath(); c.fill(); }
  if (job === 'brows') { c.lineWidth = 3.4; c.beginPath(); c.moveTo(-5.5, -2); c.lineTo(-1, -3.6); c.moveTo(1, -3.6); c.lineTo(5.5, -2); c.stroke(); c.fillStyle = '#1d1b16'; c.beginPath(); c.arc(-3, 1, 1.1, 0, 7); c.arc(3, 1, 1.1, 0, 7); c.fill(); }
  if (job === 'ears') { c.fillStyle = '#e8b58e'; c.beginPath(); c.ellipse(-7.5, 1, 2.6, 4, 0, 0, 7); c.ellipse(7.5, 1, 2.6, 4, 0, 0, 7); c.fill(); c.lineWidth = 1.6; c.beginPath(); c.moveTo(-9.5, 2); c.lineTo(-12, 5); c.moveTo(9.5, 2); c.lineTo(12, 5); c.stroke(); }
  if (job === 'nose') { c.fillStyle = '#e0a47c'; c.beginPath(); c.moveTo(0, -2); c.lineTo(-2.8, 3); c.lineTo(2.8, 3); c.closePath(); c.fill(); c.lineWidth = 1.5; c.beginPath(); c.moveTo(-1.4, 3.4); c.lineTo(-2.2, 6); c.moveTo(1.4, 3.4); c.lineTo(2.2, 6); c.stroke(); }
  if (job === 'shave') { c.strokeStyle = '#ffffff'; c.lineWidth = 1.6; c.beginPath(); c.arc(0, 1, 5, 0.3, Math.PI - 0.3); c.stroke(); }
  c.restore();
}

// ---- Tool pictures. Drawn with the working end at the origin and the handle going up. Every tool has an outline so it reads on any background.
const OUT = '#1d1b16';
function outlined(c, color, pts, light = 0.18, dark = -0.18) {
  // A flat shape with a darker right half, a lighter left edge and a dark outline.
  c.lineJoin = 'round'; c.fillStyle = color; c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fill();
  c.lineWidth = 2.2; c.strokeStyle = OUT; c.stroke();
}
function drawTool(c, tool, t, on, dye) {
  switch (tool) {
    case 'scissors': {
      const open = on ? 0.14 + 0.2 * Math.abs(Math.sin(t * 26)) : 0.36;
      c.save(); c.translate(0, -30);
      for (const s of [-1, 1]) {
        c.save(); c.rotate(s * open);
        outlined(c, s > 0 ? '#eef1f6' : '#cfd5df', [[-4.8, -1], [4.8, -1], [0, 35]]);
        poly(c, s > 0 ? '#aab2c0' : '#98a1b0', [[0, -1], [4.6, -1], [0, 34]]);
        beam(c, '#c8412b', 0, -2, 0, -24, 6.5, 6);
        c.lineWidth = 5.5; c.strokeStyle = '#d9533a'; c.beginPath(); c.ellipse(0, -34, 8, 10.5, 0, 0, 7); c.stroke();
        c.lineWidth = 1.6; c.strokeStyle = '#f5b0a2'; c.beginPath(); c.ellipse(-1, -34, 5.6, 8, 0, 3.4, 5.4); c.stroke();
        c.lineWidth = 1.4; c.strokeStyle = OUT; c.beginPath(); c.ellipse(0, -34, 10.6, 13.2, 0, 0, 7); c.stroke();
        c.restore();
      }
      gem(c, '#5b6270', 0, 0, 3.8, 3.8, { sides: 6, depth: 0 });
      c.restore(); break;
    }
    case 'clippers': {
      const jx = on ? Math.sin(t * 90) * 0.8 : 0;
      c.save(); c.translate(jx, 0);
      outlined(c, '#3f4f66', [[-14, -12], [14, -12], [16, -70], [-16, -70]]); poly(c, '#5b6f8a', [[-14, -12], [-2, -12], [-2, -70], [-16, -70]]);
      for (let k = 0; k < 4; k++) beam(c, '#2b3748', -9, -28 - k * 7, 9, -28 - k * 7, 2, 2);
      outlined(c, '#dfe4ec', [[-15, 0], [15, 0], [14, -12], [-14, -12]]);
      for (let k = -7; k <= 7; k++) poly(c, '#6f788a', [[k * 2 - 0.9, 0], [k * 2 + 0.9, 0], [k * 2, 5]]);
      outlined(c, '#e8604c', [[-4.5, -50], [4.5, -50], [4.5, -60], [-4.5, -60]]);
      gem(c, '#7ae0a4', 0, -74, 2.6, 2.6, { sides: 6, depth: 0 });
      c.restore(); break;
    }
    case 'razor': {
      const jx = on ? Math.sin(t * 50) * 0.6 : 0;
      c.save(); c.translate(jx, 0);
      outlined(c, '#3b4a5f', [[-5, -20], [5, -20], [6, -78], [-6, -78]]); poly(c, '#566a85', [[-5, -20], [0, -20], [0, -78], [-6, -78]]);
      outlined(c, '#e8604c', [[-6.5, -36], [6.5, -36], [6.5, -54], [-6.5, -54]]);
      outlined(c, '#e9edf3', [[-17, -4], [17, -4], [15, -21], [-15, -21]]); poly(c, '#b4bccb', [[-17, -4], [0, -4], [0, -21], [-15, -21]]);
      outlined(c, '#8e98aa', [[-17, 0], [17, 0], [17, -4], [-17, -4]]);
      c.restore(); break;
    }
    case 'brush':
      outlined(c, '#8a5a3a', [[-5, -32], [5, -32], [6, -88], [-6, -88]]); poly(c, '#a8734c', [[-5, -32], [0, -32], [0, -88], [-6, -88]]);
      outlined(c, '#d9a066', [[-19, -8], [19, -8], [21, -36], [-21, -36]]); poly(c, '#ecbd86', [[-19, -8], [0, -8], [0, -36], [-21, -36]]);
      for (let r = 0; r < 2; r++) for (let k = -8; k <= 8; k++) { const sway = on ? Math.sin(t * 40 + k + r) * 1.2 : 0; beam(c, '#2a2320', k * 2.2, -8 + r * 0, k * 2.2 + sway, 7 + (r ? 0 : 0), 1.8, 1.2); }
      for (let k = -2; k <= 2; k++) gem(c, '#8a5a3a', k * 8, -22, 1.8, 1.8, { sides: 5, depth: 0 });
      break;
    case 'dryer': {
      // A real hair dryer: a barrel with a nozzle you point at the hair, a grille on the back and an angled handle.
      outlined(c, '#6b7385', [[-11, 0], [11, 0], [17, -20], [-17, -20]]);
      for (let k = -2; k <= 2; k++) beam(c, '#2b3140', k * 4.4, -1, k * 5.4, -19, 1.6);
      outlined(c, '#ec6a54', [[-19, -20], [19, -20], [19, -62], [-19, -62]]); poly(c, '#f58f7c', [[-19, -20], [-4, -20], [-4, -62], [-19, -62]]); poly(c, '#c8412b', [[8, -20], [19, -20], [19, -62], [8, -62]]);
      outlined(c, '#c8412b', [[-19, -62], [19, -62], [15, -72], [-15, -72]]);
      for (let k = -2; k <= 2; k++) beam(c, '#7a2a1c', k * 5, -64, k * 4.2, -71, 1.5);
      outlined(c, '#2f3d63', [[7, -50], [20, -50], [30, -92], [17, -92]]); poly(c, '#46598a', [[7, -50], [13, -50], [23, -92], [17, -92]]);
      outlined(c, '#e8e8e0', [[-4, -44], [4, -44], [4, -50], [-4, -50]]);
      beam(c, '#2b3140', 24, -92, 26, -100, 3, 3);
      if (on) for (let k = 0; k < 5; k++) { const u = ((t * 3 + k * 0.2) % 1); c.globalAlpha = (1 - u) * 0.9; beam(c, '#ffffff', (k - 2) * 8, 6 + u * 46, (k - 2) * 10, 18 + u * 62, 2.6, 1); } c.globalAlpha = 1;
      break;
    }
    case 'curlers': {
      // A curling iron: a long barrel with a clamp, a handle and a dial.
      outlined(c, '#d9577f', [[-9, 0], [9, 0], [11, -58], [-11, -58]]); poly(c, '#f08aab', [[-9, 0], [-1, 0], [-1, -58], [-11, -58]]);
      for (let k = 0; k < 4; k++) { const y = -8 - ((k * 12 + (on ? t * 44 : 0)) % 48); beam(c, 'rgba(255,255,255,.55)', -10, y, 10, y - 4, 2, 2); }
      outlined(c, '#cfd5df', [[8, -6], [18, -10], [18, -50], [10, -50]]);
      outlined(c, '#4b3a6b', [[-8, -58], [8, -58], [9, -90], [-9, -90]]); poly(c, '#6b53a0', [[-8, -58], [0, -58], [0, -90], [-9, -90]]);
      gem(c, '#ffd45c', 0, -72, 3.4, 3.4, { sides: 6, depth: 0.1 });
      break;
    }
    case 'sprayer':
      // A spray bottle held nozzle-down: the nozzle at the tip, the trigger head, then the water.
      outlined(c, '#cfd5df', [[-3, 0], [3, 0], [5, -14], [-5, -14]]); gem(c, '#ffffff', 0, 1, 2, 2, { sides: 5, depth: 0 });
      outlined(c, '#e8604c', [[-14, -14], [14, -14], [16, -34], [-14, -34]]); poly(c, '#f58f7c', [[-14, -14], [-2, -14], [-2, -34], [-14, -34]]);
      outlined(c, '#2f3d63', [[10, -20], [22, -16], [18, -32]]);
      outlined(c, '#9edbff', [[-16, -34], [16, -34], [16, -86], [-16, -86]]); poly(c, '#cfeeff', [[-16, -34], [-5, -34], [-5, -86], [-16, -86]]); poly(c, '#4aa9e8', [[-16, -52], [16, -52], [16, -86], [-16, -86]]);
      outlined(c, '#2f3d63', [[-6, -86], [6, -86], [6, -92], [-6, -92]]);
      if (on) for (let k = 0; k < 4; k++) { const u = ((t * 4 + k * 0.25) % 1); c.globalAlpha = 1 - u; gem(c, '#cfeeff', (k - 1.5) * 8, 10 + u * 30, 2.6, 2.6, { sides: 5, depth: 0 }); } c.globalAlpha = 1;
      break;
    case 'dye':
      // A bottle of colour with an applicator brush at the tip.
      outlined(c, '#e8d9b0', [[-3.5, 0], [3.5, 0], [6, -14], [-6, -14]]); poly(c, dye, [[-3, 0], [3, 0], [2, 8], [-2, 8]]);
      outlined(c, '#cfd5df', [[-9, -14], [9, -14], [9, -22], [-9, -22]]);
      outlined(c, dye, [[-13, -22], [13, -22], [14, -78], [-14, -78]]); poly(c, shade(dye, 0.3), [[-13, -22], [-3, -22], [-3, -78], [-14, -78]]);
      outlined(c, '#f4efe0', [[-9, -38], [9, -38], [9, -62], [-9, -62]]); gem(c, dye, 0, -50, 4.4, 4.4, { sides: 8, depth: 0.1 });
      outlined(c, '#2f3d63', [[-8, -78], [8, -78], [6, -88], [-6, -88]]);
      break;
    case 'shampoo':
      // A pump bottle held cap-down, with foam at the tip.
      for (const [fx, fy, fr] of [[0, 4, 7], [-7, 0, 5], [7, 1, 5.5], [3, -5, 5]]) gem(c, '#ffffff', fx, fy, fr, fr, { sides: 8, depth: 0.1 });
      outlined(c, '#cfd5df', [[-5, -6], [5, -6], [7, -16], [-7, -16]]);
      outlined(c, '#8a5fc4', [[-14, -16], [14, -16], [15, -76], [-15, -76]]); poly(c, '#ac86dc', [[-14, -16], [-2, -16], [-2, -76], [-15, -76]]);
      outlined(c, '#f6fbff', [[-10, -30], [10, -30], [10, -58], [-10, -58]]); gem(c, '#8a5fc4', 0, -44, 5, 5, { sides: 8, depth: 0.1 });
      outlined(c, '#cfd5df', [[-4, -76], [4, -76], [4, -90], [-4, -90]]); beam(c, '#cfd5df', 0, -90, 11, -90, 5, 5);
      if (on) for (let k = 0; k < 3; k++) gem(c, '#ffffff', (k - 1) * 9, 8 + ((t * 40 + k * 9) % 20), 4, 4, { sides: 6, depth: 0 });
      break;
    case 'tonic':
      // A green dropper bottle: the drop is at the tip.
      gem(c, '#7ae0a4', 0, 5, 3.4, 4.4, { sides: 6, depth: 0.1 });
      outlined(c, '#e8f3e8', [[-3, -2], [3, -2], [4, -16], [-4, -16]]);
      outlined(c, '#2f8a4a', [[-6, -16], [6, -16], [6, -26], [-6, -26]]);
      outlined(c, '#3fae5a', [[-15, -26], [15, -26], [13, -74], [-13, -74]]); poly(c, '#6fd08a', [[-15, -26], [-3, -26], [-3, -74], [-13, -74]]);
      outlined(c, '#f5fff5', [[-9, -38], [9, -38], [9, -62], [-9, -62]]); poly(c, '#3fae5a', [[-2, -58], [2, -58], [2, -42], [-2, -42]]); poly(c, '#3fae5a', [[-7, -52], [7, -52], [7, -48], [-7, -48]]);
      if (on) for (let k = 0; k < 4; k++) { const u = (t * 2 + k * 0.25) % 1; c.globalAlpha = 1 - u; gem(c, '#7ae0a4', (k - 1.5) * 8, 6 + u * 30, 3, 3, { sides: 5, depth: 0 }); } c.globalAlpha = 1;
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
  // Hair behind the shoulders.
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (let i = 0; i < g.S.length; i += 2) { if (g.S[i].kind !== 'head') continue; c.strokeStyle = rgbStr(g.col[i], 0.55 - 0.1 * g.wet[i]); strand(c, g, i, t, 11, g.S[i].side * -6); }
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
    if (!level.old) beam(c, '#3b2a24', ex - 10, ey - 16 - (g.mood === 'ouch' ? 4 : 0), ex + 10, ey - 18 + (g.mood === 'worried' ? 4 * s : 0), 4, 3);
  }
  poly(c, shade(skin, -0.14), [[CX, CY + 6], [CX - 9, CY + 34], [CX + 9, CY + 34]]); poly(c, shade(skin, 0.12), [[CX, CY + 6], [CX - 9, CY + 34], [CX, CY + 30]]);
  for (const s of [-1, 1]) gem(c, '#f08a7a', CX + s * 46, CY + 32, 9, 6, { sides: 6, depth: 0 });
  // A bald head shines; a furry customer has tufts all over the face.
  if (level.old) { // wrinkles, and a few age spots
    c.lineCap = 'round'; c.lineWidth = 1.6; c.strokeStyle = shade(level.skin, -0.28);
    for (const sd of [-1, 1]) { for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(CX + sd * (44 + k * 3), CY + 4 + k * 4); c.quadraticCurveTo(CX + sd * (50 + k * 3), CY + 8 + k * 4, CX + sd * (46 + k * 3), CY + 13 + k * 4); c.stroke(); } c.beginPath(); c.moveTo(CX + sd * 22, CY + 44); c.quadraticCurveTo(CX + sd * 30, CY + 52, CX + sd * 24, CY + 62); c.stroke(); }
    c.fillStyle = shade(level.skin, -0.2); for (const [ax, ay] of [[-52, -30], [58, -22], [-40, -55]]) { c.beginPath(); c.arc(CX + ax, CY + ay, 2.6, 0, 7); c.fill(); }
  }
  if (level.bald || level.old) { c.globalAlpha = 0.45; poly(c, '#ffffff', [[CX - 38, CY - 62], [CX - 6, CY - 80], [CX + 4, CY - 74], [CX - 28, CY - 48]]); c.globalAlpha = 0.25; poly(c, '#ffffff', [[CX - 52, CY - 34], [CX - 44, CY - 46], [CX - 40, CY - 38]]); c.globalAlpha = 1; }
  if (level.fur) {
    c.lineCap = 'round'; c.lineWidth = 2.4;
    for (let k = 0; k < 150; k++) {
      const ang = k * 2.399, rr = Math.sqrt((k + 0.5) / 150) * 0.93, x = CX + Math.cos(ang) * RX * rr, y = CY + Math.sin(ang) * RY * rr;
      if (Math.hypot(x - CX - 28, y - CY - 4) < 15 || Math.hypot(x - CX + 28, y - CY - 4) < 15 || (Math.abs(x - CX) < 14 && y > CY + 4 && y < CY + 38) || (Math.abs(x - CX) < 26 && y > CY + 44 && y < CY + 64)) continue;
      c.strokeStyle = shade(level.skin, k % 3 ? -0.22 : 0.14); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(k) * 3, y + 8 + (k % 4)); c.stroke();
    }
  }
  if (g.S.some(st => st.kind === 'beard')) {
    // Stubble under the beard so the jaw is never bare, then the beard itself.
    let r = 0, gg = 0, b = 0, n = 0, wetSum = 0; g.S.forEach((st, i) => { if (st.kind === 'beard') { r += g.col[i][0]; gg += g.col[i][1]; b += g.col[i][2]; wetSum += g.wet[i]; n++; } });
    c.globalAlpha = 0.86; c.fillStyle = rgbStr([r / n, gg / n, b / n], 0.88 - 0.2 * wetSum / n); c.beginPath();
    BEARD.forEach((st, k) => { const p = st.pts[0]; k ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }); c.lineTo(CX + RX * 0.66, CY + 36); c.lineTo(CX, CY + 46); c.lineTo(CX - RX * 0.66, CY + 36); c.closePath(); c.fill(); c.globalAlpha = 1;
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (let i = 0; i < g.S.length; i++) { if (g.S[i].kind !== 'beard') continue; c.strokeStyle = rgbStr(g.col[i], 1 - 0.3 * g.wet[i] + ((i * 7) % 5 - 2) * 0.04); strand(c, g, i, t, 8); }
    for (let i = 0; i < g.S.length; i++) { if (g.S[i].kind !== 'beard' || g.foam[i] < 0.05) continue; c.globalAlpha = Math.min(0.9, g.foam[i] * 0.95); c.strokeStyle = '#f6fbff'; strand(c, g, i, t, 9); }
    for (let i = 3; i < g.S.length; i += 6) { if (g.S[i].kind !== 'beard') continue; c.globalAlpha = 0.22 + 0.35 * g.wet[i]; c.strokeStyle = '#ffffff'; strand(c, g, i, t, 2, -1); }
    c.globalAlpha = 1;
  }
  const my = CY + 54, mood = t - g.moodAt < 1.3 || g.final ? g.mood : 'calm';
  if (mood === 'ouch') gem(c, '#5a1f1f', CX, my + 2, 14, 11, { sides: 8, depth: 0.1 });
  else if (mood === 'happy') { poly(c, '#5a1f1f', [[CX - 22, my - 6], [CX + 22, my - 6], [CX, my + 16]]); poly(c, '#ffffff', [[CX - 18, my - 5], [CX + 18, my - 5], [CX + 14, my + 1], [CX - 14, my + 1]]); }
  else if (mood === 'worried') poly(c, '#5a1f1f', [[CX - 14, my + 6], [CX, my], [CX + 14, my + 6], [CX, my + 3]]);
  else poly(c, '#5a1f1f', [[CX - 14, my - 2], [CX, my + 4], [CX + 14, my - 2], [CX, my + 7]]);
  for (let i = 0; i < g.S.length; i++) { const k = g.S[i].kind; if (!FEAT_WIDTH[k]) continue; c.strokeStyle = rgbStr(g.col[i], 1 - 0.3 * g.wet[i] + ((i * 7) % 5 - 2) * 0.05); strand(c, g, i, t, FEAT_WIDTH[k]); }
  // Hair: smooth strokes, darker and shinier when wet, with a soft highlight.
  if (g.jobs.includes('buzz') && !g.done.buzz) { c.globalAlpha = 0.4 + 0.2 * Math.sin(t * 5); c.strokeStyle = '#ffd45c'; g.S.forEach((st, i) => { if (st.buzzy && g.len[i] > BUZZ_LEN + 6) { const top = Math.min(18, Math.floor(g.len[i] / STEP)); c.beginPath(); for (let j = 0; j <= top; j++) { const p = bent(st, j, 0, 0, 0, i); j ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); } c.lineWidth = 16; c.stroke(); } }); c.globalAlpha = 1; }
  if (g.jobs.includes('shave') && !g.done.shave) { c.globalAlpha = 0.45 + 0.25 * Math.sin(t * 6); c.strokeStyle = '#7fe0ff'; g.S.forEach((st, i) => { if (st.buzzy && st.kind !== 'ear' && g.len[i] > 1) { const top = Math.min(18, Math.floor(g.len[i] / STEP)); c.beginPath(); for (let j = 0; j <= top; j++) { const p = bent(st, j, 0, 0, 0, i); j ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); } c.lineWidth = 14; c.stroke(); } }); c.globalAlpha = 1; }
  for (let i = 0; i < g.S.length; i++) { if (g.S[i].kind !== 'head') continue; c.strokeStyle = rgbStr(g.col[i], 1 - 0.3 * g.wet[i] + ((i * 7) % 5 - 2) * 0.04); strand(c, g, i, t, 9); }
  c.globalAlpha = 0.28 + 0.3 * g.wet[0]; c.strokeStyle = '#ffffff';
  for (let i = 0; i < g.S.length; i++) { if (g.S[i].kind !== 'head' || g.foam[i] < 0.05) continue; c.globalAlpha = Math.min(0.9, g.foam[i] * 0.95); c.strokeStyle = '#f6fbff'; strand(c, g, i, t, 11); }
  for (let i = 4; i < g.S.length; i += 7) { if (g.S[i].kind !== 'head') continue; c.globalAlpha = 0.25 + 0.35 * g.wet[i]; strand(c, g, i, t, 2.2, -1); }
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
  // The order card is all pictures: the tool for each job, a little face showing where it goes, a bar for progress and a tick when it is done.
  const jobs = g.jobs, cw = Math.min(46, (W - 16) / jobs.length - 3), x0 = CX - (jobs.length * (cw + 3) - 3) / 2, scaleT = cw < 42 ? 0.32 : 0.37;
  jobs.forEach((j, k) => {
    const x = x0 + k * (cw + 3), m = g.prog(j), done = g.done[j], hidden = j === 'undye' && !g.done.dye;
    poly(c, done ? '#1f7a4a' : hidden ? 'rgba(29,27,22,.42)' : 'rgba(29,27,22,.78)', [[x, 32], [x + cw, 32], [x + cw, 90], [x, 90]]);
    if (hidden) { words(c, '?', x + cw / 2, 64, 26, '#fffaf0'); }
    else {
      const tool = JOBS[j][1], dyeCol = j === 'dye' ? level.jobs.dye : level.hair;
      c.save(); c.translate(x + cw / 2 + 2, 70); c.scale(scaleT, scaleT); drawTool(c, tool, 0, false, j === 'undye' || j === 'dye' ? dyeCol : g.dye); c.restore();
      jobGlyph(c, j, x + 2, 34);
      if (j === 'dye' || j === 'undye') { c.fillStyle = dyeCol; c.beginPath(); c.arc(x + cw - 8, 42, 5, 0, 7); c.fill(); c.strokeStyle = '#fffaf0'; c.lineWidth = 1.4; c.stroke(); }
    }
    words(c, hidden ? 'Surprise' : JOBS[j][0], x + cw / 2, 85, cw < 42 ? 8.5 : 10, '#fffaf0');
    c.fillStyle = done ? '#7ae0a4' : '#ffd45c'; c.fillRect(x + 2, 87, (cw - 4) * (hidden ? 0 : m), 2.5);
    if (done) { c.strokeStyle = '#ffffff'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + cw - 16, 52); c.lineTo(x + cw - 11, 58); c.lineTo(x + cw - 3, 44); c.stroke(); }
  });
  if (g.free) {
    // No order card in freestyle: seven tool lights and a style meter instead.
    const f = g.freeParts(), pips = TOOLS.map((tl, k) => ({ tl, on: g.used.has(tl), x: CX - 4 * 24 + k * 24 }));
    poly(c, 'rgba(29,27,22,.72)', [[CX - 118, 32], [CX + 118, 32], [CX + 118, 66], [CX - 118, 66]]);
    for (const p of pips) { c.fillStyle = p.on ? '#ffd45c' : 'rgba(255,255,255,.22)'; c.beginPath(); c.arc(p.x, 45, 8, 0, 7); c.fill(); c.save(); c.translate(p.x, 52); c.scale(0.16, 0.16); drawTool(c, p.tl, 0, false, g.dye); c.restore(); }
    words(c, `Style ${Math.round(g.score)}  -  try every tool!`, CX, 62, 11, '#fffaf0');
  }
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
      const sx = 4 + k * g.slot, sel = tool === g.tool;
      poly(c, sel ? '#e0a526' : '#3a3f4d', [[sx, BAR_Y + 2], [sx + g.slot - 3, BAR_Y + 2], [sx + g.slot - 3, H - 4], [sx, H - 4]]);
      c.save(); c.translate(sx + (g.slot - 3) / 2, H - 6); c.scale(g.slot < 38 ? 0.3 : 0.36, g.slot < 38 ? 0.3 : 0.36); drawTool(c, tool, 0, false, g.dye); c.restore();
      words(c, SHORT[tool], sx + (g.slot - 3) / 2, BAR_Y + 13, g.slot < 38 ? 8 : 9.5, sel ? '#1d1b16' : '#d5dbe6');
    });
    const ready = Object.keys(g.jobs).every(j => g.done[j]);
    poly(c, ready ? '#1f7a4a' : '#e8604c', [[DONE.x, BAR_Y + 2], [DONE.x + DONE.w, BAR_Y + 2], [DONE.x + DONE.w, H - 4], [DONE.x, H - 4]]);
    // Done is a big tick, not a word.
    c.strokeStyle = '#fffaf0'; c.lineWidth = 7; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(DONE.x + 12, BAR_Y + 22); c.lineTo(DONE.x + 23, BAR_Y + 33); c.lineTo(DONE.x + 41, BAR_Y + 12); c.stroke(); words(c, 'DONE', DONE.x + DONE.w / 2, BAR_Y + 46, 11, '#fffaf0');
    if (g.jobs.includes('shave') && !g.done.shave) { poly(c, 'rgba(20,60,90,.85)', [[24, 436], [336, 436], [336, 462], [24, 462]]); words(c, g.tool === 'razor' ? 'Razor: wipe the glowing blue fuzz' : 'Pick the Shave razor, then wipe the blue fuzz', 180, 449, 12.5, '#bff0ff'); }
    if (t - g.hintAt < 2.5) {
      // A hint is a picture of the tool you need first, with a bang.
      const a = clamp(2.5 - (t - g.hintAt), 0, 1); c.globalAlpha = Math.min(1, a * 2);
      poly(c, 'rgba(196,61,43,.92)', [[CX - 40, 84], [CX + 40, 84], [CX + 40, 150], [CX - 40, 150]]); c.save(); c.translate(CX - 8, 142); c.scale(0.5, 0.5); drawTool(c, g.hint, t, false, g.dye); c.restore(); words(c, '!', CX + 26, 126, 34, '#fffaf0', '#7a1f12'); words(c, g.hint === 'brush' ? 'Brush first' : g.hint === 'sprayer' ? 'Spray first' : SHORT[g.hint], CX, 164, 14, '#fffaf0', '#1d1b16'); c.globalAlpha = 1;
    } else if (t < 6) {
      // At the start, point at the hair with the tool in hand.
      c.globalAlpha = clamp(6 - t, 0, 1); const bob = Math.sin(t * 6) * 4;
      poly(c, 'rgba(29,27,22,.6)', [[CX - 34, 96], [CX + 34, 96], [CX + 34, 160], [CX - 34, 160]]); c.save(); c.translate(CX, 140 + bob * 0.3); c.scale(0.5, 0.5); drawTool(c, g.tool, t, false, g.dye); c.restore();
      words(c, SHORT[g.tool] + ' tool', CX, 166, 13, '#fffaf0', '#1d1b16'); poly(c, '#ffd45c', [[CX - 12, 172 + bob], [CX + 12, 172 + bob], [CX, 188 + bob]]); c.globalAlpha = 1;
    }
  }
}
