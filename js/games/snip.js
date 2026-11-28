// Snip Shop: trim the customer's hair to the dotted line without nicking their skin.
import { shade, poly, gem, beam, gradient, words, shadow } from '../lowpoly.js';
import { W, H, base, clamp, BAD } from '../kit.js';

const CX = 180, CY = 296, RX = 80, RY = 94, N = 66, MAXL = 74, R = 11;
const rad = a => a * Math.PI / 180;
const smooth = u => { const v = clamp(u, 0, 1); return v * v * (3 - 2 * v); };
// One strand every few degrees from one ear, over the top, to the other.
const STRANDS = Array.from({ length: N }, (_, i) => {
  const a = -8 + 196 * i / (N - 1), r = rad(a);
  let nx = Math.cos(r) / RX, ny = -Math.sin(r) / RY; const m = Math.hypot(nx, ny);
  return { a, bx: CX + Math.cos(r) * RX, by: CY - Math.sin(r) * RY, nx: nx / m, ny: ny / m };
});
// How long each style wants the hair to be at each angle.
const STYLES = {
  buzz: () => 12,
  trim: () => 30,
  mohawk: a => Math.abs(a - 90) < 17 ? 62 : 10,
  bowl: a => a < 38 || a > 142 ? 56 : 34,
  pomp: a => 14 + 50 * smooth((Math.sin(rad(a)) - 0.5) / 0.5),
  sweep: a => 16 + 48 * smooth((a + 8) / 196),
};

export default {
  id: 'snip', title: 'Snip Shop', tag: 'Skill', color: '#2c6b73', deep: true,
  blurb: 'Give every customer the cut they asked for.',
  how: 'Drag the clippers along the dotted line. Keep them off the skin.',
  keys: 'Mouse or touch. Press Enter or tap Done to finish early.',
  levels: [
    { name: 'Buzz Cut', who: 'Sam', style: 'buzz', hair: '#6b4a2f', skin: '#e8b58e', tol: 12, seconds: 35, stars: [380, 620, 820] },
    { name: 'Short Trim', who: 'Jo', style: 'trim', hair: '#1f1b1a', skin: '#a8714a', tol: 11, seconds: 35, stars: [400, 640, 840] },
    { name: 'Mohawk', who: 'Max', style: 'mohawk', hair: '#d45a4a', skin: '#f0c9a5', tol: 10, seconds: 40, stars: [400, 640, 830] },
    { name: 'Bowl Cut', who: 'Pat', style: 'bowl', hair: '#e4b552', skin: '#d99d73', tol: 10, seconds: 40, stars: [420, 650, 840] },
    { name: 'Pompadour', who: 'Riley', style: 'pomp', hair: '#3b2a24', skin: '#8f5f44', tol: 9, seconds: 45, stars: [420, 660, 850] },
    { name: 'Side Sweep', who: 'Quinn', style: 'sweep', hair: '#6d4fa3', skin: '#e8b58e', tol: 8, seconds: 45, stars: [420, 660, 860] },
  ],
  make(level, rand) {
    const want = STRANDS.map(s => STYLES[level.style](s.a));
    const len = STRANDS.map(() => MAXL + (rand() - 0.5) * 6);
    const g = base({
      len, want, tool: { x: CX, y: 130 }, cutting: false, last: null, nicks: 0, nickAt: -9, snipAt: -9, bitAt: -9, mood: 'calm', moodAt: -9, final: false,
      match() { let good = 0, err = 0; len.forEach((l, i) => { const e = Math.abs(l - want[i]); if (e <= level.tol) good++; err += Math.min(e, 40); }); return { good: good / N, err: err / N }; },
      calc() { const m = this.match(); return Math.max(0, Math.round(800 * m.good + 200 * (1 - m.err / 40) - this.nicks * 40)); },
      hud() { return `Match ${Math.round(this.match().good * 100)}%`; },
      update(dt, t) { if (!this.final) this.score = this.calc(); },
      lock() {
        const m = this.match(), left = Math.max(0, (level.seconds - this.now) / level.seconds);
        this.final = true; this.score = Math.round(this.calc() + 100 * left * m.good);
        this.mood = m.good >= 0.85 ? 'happy' : m.good >= 0.5 ? 'calm' : 'worried'; this.moodAt = this.now;
        this.say(m.good >= 0.85 ? 'Perfect cut!' : m.good >= 0.5 ? 'Not bad!' : 'Hmm...', m.good >= 0.5 ? '#1f7a4a' : BAD);
        this.sfx(m.good >= 0.5 ? 'cheer' : 'buzz'); this.outro = 1.6;
        const [x, y] = [CX, CY - 110];
        if (m.good >= 0.85) this.fx.burst(this.now, x, y, ['#f5c542', '#ffffff', '#c8412b'], { n: 26, speed: 220 });
      },
      place(x, y) { this.tool.x = clamp(x, 0, W); this.tool.y = clamp(y - (this.touch ? 36 : 0), 0, H); },
      hover(x, y) { if (!this.finished) this.place(x, y); },
      down(x, y) {
        if (x > 262 && y > 466) return this.end(true);
        this.cutting = true; this.place(x, y); this.last = { ...this.tool }; this.cutAt(this.tool.x, this.tool.y);
      },
      move(x, y) {
        this.place(x, y);
        if (!this.cutting) return;
        const a = this.last, b = this.tool, n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 4));
        for (let k = 1; k <= n; k++) this.cutAt(a.x + (b.x - a.x) * k / n, a.y + (b.y - a.y) * k / n);
        this.last = { ...b };
      },
      up() { this.cutting = false; },
      key(code, down) { if (down && code === 'Enter') this.end(true); },
      cutAt(px, py) {
        let cut = false, nick = false;
        for (let i = 0; i < N; i++) {
          const s = STRANDS[i], dx = px - s.bx, dy = py - s.by, d = dx * s.nx + dy * s.ny, p = Math.abs(dx * s.ny - dy * s.nx);
          if (p > R) continue;
          if (d < 2 && d > -26 && p < R * 0.8) nick = true;
          else if (d >= 2 && d < len[i]) { len[i] = Math.max(3, d); cut = true; }
        }
        if (cut && this.now - this.snipAt > 0.1) { this.snipAt = this.now; this.sfx('snip'); }
        if (cut && this.now - this.bitAt > 0.05) { this.bitAt = this.now; this.fx.burst(this.now, px, py, [shade(level.hair, 0.1), level.hair, shade(level.hair, -0.2)], { n: 2, speed: 50, gravity: 340, size: 4, life: 0.7, up: 10 }); }
        if (nick && this.now - this.nickAt > 0.7) {
          this.nickAt = this.now; this.nicks++; this.mood = 'ouch'; this.moodAt = this.now;
          this.say('Ouch!', BAD); this.sfx('hit'); this.fx.shake(this.now, 5);
          this.fx.burst(this.now, px, py, ['#ffffff', '#e8604c'], { n: 8 });
        }
      },
      draw(c) { scene(c, this, level); },
    });
    return g;
  },
};

function scene(c, g, level) {
  const t = g.now;
  // Salon wall with soft facets, a shelf, and a checkered floor.
  c.fillStyle = gradient(c, 0, 400, '#2c6b73', '#4a9399'); c.fillRect(0, 0, W, H);
  for (let i = 0; i < 6; i++) poly(c, i % 2 ? '#35787f' : '#3a8087', [[i * 70 - 20, 0], [i * 70 + 50, 0], [i * 70 + 10, 410]]);
  poly(c, '#8a5a3a', [[16, 120], [120, 120], [124, 130], [12, 130]]);
  [['#e8604c', 26], ['#f5c542', 52], ['#7fd0ff', 78], ['#9be39a', 100]].forEach(([col, x], i) => { gem(c, col, x + 8, 106 - i % 2 * 4, 8, 12, { sides: 6, depth: 0.25 }); poly(c, shade(col, -0.25), [[x + 3, 115], [x + 13, 115], [x + 13, 120], [x + 3, 120]]); });
  poly(c, '#f5e9c8', [[262, 56], [338, 56], [338, 134], [262, 134]]); poly(c, '#e0a526', [[270, 64], [330, 64], [300, 126]]); poly(c, '#c8412b', [[270, 64], [300, 126], [270, 126]]);
  for (let r = 0; r < 4; r++) for (let k = -1; k < 10; k++) poly(c, (k + r) % 2 ? '#e9e1cf' : '#6f8f96', [[k * 40 + r * 14 - 14, 410 + r * 28], [k * 40 + r * 14 + 26, 410 + r * 28], [k * 40 + r * 18 + 28, 438 + r * 28], [k * 40 + r * 18 - 16, 438 + r * 28]]);
  // Chair back, cape and neck.
  gem(c, '#8a2f2a', CX, 330, 118, 150, { sides: 10, depth: 0.15 });
  poly(c, '#3b6fa3', [[CX - 34, CY + 96], [CX + 34, CY + 96], [CX + 150, H], [CX - 150, H]]);
  poly(c, '#2f5d8c', [[CX, CY + 96], [CX + 34, CY + 96], [CX + 150, H], [CX + 40, H]]);
  poly(c, '#5b8fc4', [[CX - 34, CY + 96], [CX, CY + 96], [CX - 40, H], [CX - 150, H]]);
  for (let k = 0; k < 4; k++) poly(c, '#ffffff', [[CX - 120 + k * 60, 470], [CX - 100 + k * 60, 470], [CX - 90 + k * 60, 490], [CX - 110 + k * 60, 490]]);
  beam(c, shade(level.skin, -0.12), CX, CY + 70, CX, CY + 120, 56, 62);
  poly(c, '#ffffff', [[CX - 46, CY + 104], [CX, CY + 124], [CX + 46, CY + 104], [CX + 34, CY + 96], [CX - 34, CY + 96]]);
  shadow(c, CX, CY + 106, 54, 8, 0.18);
  // Ears, head and face.
  const skin = level.skin;
  for (const s of [-1, 1]) { gem(c, shade(skin, -0.08), CX + s * (RX + 2), CY + 10, 13, 18, { sides: 7 }); gem(c, shade(skin, -0.25), CX + s * (RX + 3), CY + 12, 5, 9, { sides: 5, depth: 0 }); }
  gem(c, skin, CX, CY, RX, RY, { sides: 14, depth: 0.2, turn: 0.1 });
  const blink = (t % 3.6) > 3.45 || g.mood === 'ouch';
  for (const s of [-1, 1]) {
    const ex = CX + s * 28, ey = CY + 4;
    if (blink) beam(c, '#2a2320', ex - 9, ey, ex + 9, ey, 3);
    else { gem(c, '#ffffff', ex, ey, 9, 7, { sides: 8, depth: 0.05 }); gem(c, '#2a2320', ex + (g.cutting ? clamp((g.tool.x - ex) / 40, -2, 2) : 0), ey + 0.5, 4, 4.5, { sides: 6, depth: 0 }); }
    beam(c, '#3b2a24', ex - 10, ey - 16 - (g.mood === 'ouch' ? 4 : 0), ex + 10, ey - 18 + (g.mood === 'worried' ? 4 * s : 0), 4, 3);
  }
  poly(c, shade(skin, -0.14), [[CX, CY + 6], [CX - 9, CY + 34], [CX + 9, CY + 34]]); poly(c, shade(skin, 0.12), [[CX, CY + 6], [CX - 9, CY + 34], [CX, CY + 30]]);
  for (const s of [-1, 1]) gem(c, '#f08a7a', CX + s * 46, CY + 32, 9, 6, { sides: 6, depth: 0 });
  const my = CY + 54, mood = t - g.moodAt < 1.3 || g.final ? g.mood : 'calm';
  if (mood === 'ouch') gem(c, '#5a1f1f', CX, my + 2, 14, 11, { sides: 8, depth: 0.1 });
  else if (mood === 'happy') { poly(c, '#5a1f1f', [[CX - 22, my - 6], [CX + 22, my - 6], [CX, my + 16]]); poly(c, '#ffffff', [[CX - 18, my - 5], [CX + 18, my - 5], [CX + 14, my + 1], [CX - 14, my + 1]]); }
  else if (mood === 'worried') { poly(c, '#5a1f1f', [[CX - 14, my + 6], [CX, my], [CX + 14, my + 6], [CX, my + 3]]); }
  else poly(c, '#5a1f1f', [[CX - 14, my - 2], [CX, my + 4], [CX + 14, my - 2], [CX, my + 7]]);
  // Hair: a band of facets between neighbouring strands.
  const tips = STRANDS.map((s, i) => [s.bx * 0.99 + (CX * 0.01) + s.nx * g.len[i], s.by * 0.99 + (CY * 0.01) + s.ny * g.len[i]]);
  const roots = STRANDS.map(s => [CX + (s.bx - CX) * 0.93, CY + (s.by - CY) * 0.93]);
  for (let i = 0; i < N - 1; i++) {
    const lit = 0.16 - (STRANDS[i].a / 180) * 0.3 + ((i * 7) % 5 - 2) * 0.05;
    poly(c, shade(level.hair, lit), [roots[i], roots[i + 1], tips[i + 1], tips[i]]);
  }
  // The dotted line to cut along.
  if (!g.final) {
    c.beginPath(); STRANDS.forEach((s, i) => { const x = s.bx + s.nx * g.want[i], y = s.by + s.ny * g.want[i]; i ? c.lineTo(x, y) : c.moveTo(x, y); });
    c.lineJoin = 'round'; c.lineWidth = 6; c.strokeStyle = 'rgba(29,27,22,.35)'; c.setLineDash([]); c.stroke();
    c.lineWidth = 3; c.strokeStyle = '#ffd45c'; c.setLineDash([7, 6]); c.stroke(); c.setLineDash([]);
  }
  // Customer name and the clippers.
  words(c, `${level.who}: "${level.name}"`, CX, 38, 20, '#fffaf0', '#1d1b16');
  if (!g.final) {
    const { x, y } = g.tool;
    beam(c, '#aeb6c4', x, y - 4, x, y - 50, 22, 18); beam(c, '#e8604c', x, y - 46, x, y - 72, 18, 16);
    poly(c, '#ffffff', [[x - 8, y - 20], [x - 4, y - 20], [x - 4, y - 40], [x - 8, y - 38]]);
    for (let k = -4; k <= 4; k++) poly(c, '#59616f', [[x + k * 2.5 - 1.2, y - 6], [x + k * 2.5 + 1.2, y - 6], [x + k * 2.5, y + 3]]);
    c.lineWidth = 2; c.strokeStyle = g.cutting ? '#ffd45c' : 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(x, y, R, 0, 7); c.stroke();
    // Done button.
    poly(c, '#1d1b16', [[262, 468], [352, 468], [352, 508], [262, 508]]); words(c, 'Done', 307, 496, 22, '#fffaf0');
    if (t < 5) { c.globalAlpha = clamp(5 - t, 0, 1); words(c, 'Trace the dotted line', CX, 450, 18, '#fffaf0', '#1d1b16'); c.globalAlpha = 1; }
  }
}
