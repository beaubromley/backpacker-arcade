// Bullseye: archery. Aim the crosshair, hold your breath to steady it, read the wind, and let go.
import { shade, poly, gem, beam, gradient, sky, ridge, cloud, pine, shadow, words } from '../lowpoly.js';
import { W, H, base, clamp, lerp, GOOD, BAD, GREAT } from '../kit.js';

let TX = 180;
const TY = 200;
const RINGS = [['#f5d442', 10], ['#e8412b', 9], ['#e8412b', 8], ['#4aa0dc', 7], ['#4aa0dc', 6], ['#2a2f3d', 5], ['#2a2f3d', 4], ['#f4f2ea', 3], ['#f4f2ea', 2], ['#f4f2ea', 1]];

export default {
  id: 'bullseye', title: 'Bullseye', tag: 'Skill', color: '#e0a526', wide: true, tapKey: false,
  blurb: 'Six arrows, one target. Steer the crosshair with the stick, hold to steady your aim, check the wind, then release.',
  how: 'Touch anywhere and drag to use the control stick: it moves the crosshair, which stays where you left it. Keep holding to steady your aim, then let go to shoot.',
  keys: 'Arrow keys or WASD move the crosshair. Hold Space to steady and release to shoot. With a mouse, click and drag the stick.',
  levels: [
    { name: 'Backyard Range', size: 74, wind: 0, sway: 18, arrows: 6, seconds: 80, stars: [30, 42, 52] },
    { name: 'Meadow Shoot', size: 64, wind: 1, sway: 22, arrows: 6, seconds: 80, stars: [28, 40, 50] },
    { name: 'Breezy Hill', size: 56, wind: 2, sway: 26, arrows: 6, seconds: 80, stars: [26, 38, 48] },
    { name: 'Far Target', size: 44, wind: 2, sway: 28, arrows: 6, seconds: 80, stars: [24, 36, 46] },
    { name: 'Moving Target', size: 48, wind: 2.5, sway: 28, move: 70, arrows: 6, seconds: 90, stars: [22, 34, 44] },
  ],
  make(level, rand) {
    TX = W / 2;
    return base({
      level, aim: { x: TX, y: TY }, held: 0, holding: false, shots: [], inFlight: null, fired: 0, windNow: 0, windDir: rand() < 0.5 ? -1 : 1, tgt: 0, ptr: { x: TX, y: TY }, stick: null, banner: '', bannerAt: -9, x10: 0,
      hud() { return `Arrow ${Math.min(level.arrows, this.fired + 1)}/${level.arrows}`; },
      // The crosshair is moved by a control stick, so it stays put when you touch down, wherever your finger lands.
      down(x, y, id) { this.holding = true; this.held = 0; if (!this.stick) this.stick = { id, x0: x, y0: y, x, y }; },
      move(x, y, id) { if (this.stick && this.stick.id === id) { this.stick.x = x; this.stick.y = y; } },
      key(code, on) { if (code === 'Space') { if (on) { this.holding = true; this.held = 0; } else this.release(); } },
      up(x, y, from, id) { if (this.stick && this.stick.id === id) this.stick = null; this.release(); },
      release() { if (!this.holding || this.inFlight || this.finished) return; this.holding = false; this.shoot(); },
      lock() { this.gems = 0; },
      crosshair(t) {
        const amp = level.sway * (1 - 0.65 * Math.min(1, this.held / 1.5)) + Math.max(0, this.held - 2.5) * 14;
        return { x: this.ptr.x + Math.sin(t * 2.3) * amp + Math.sin(t * 5.1) * amp * 0.3, y: this.ptr.y + Math.cos(t * 1.9) * amp + Math.cos(t * 4.3) * amp * 0.3 };
      },
      shoot() {
        const ch = this.crosshair(this.now), wind = this.windNow * 9;
        this.inFlight = { sx: W / 2, sy: 470, tx: ch.x + wind, ty: ch.y + 6, t0: this.now, dur: 0.5 }; this.fired++; this.sfx('whoosh');
      },
      update(dt, t) {
        this.windNow = level.wind * this.windDir * (0.7 + 0.3 * Math.sin(t * 0.7));
        this.tgt = level.move ? Math.sin(t * 0.9) * level.move : 0;
        if (this.holding) this.held += dt;
        // Push the stick to slide the crosshair: a small push is slow and precise, a full push is quick.
        let vx = 0, vy = 0; const k = this.keys;
        if (this.stick) { const sx = this.stick.x - this.stick.x0, sy = this.stick.y - this.stick.y0, sd = Math.hypot(sx, sy), m = Math.min(1, sd / 56); if (sd > 5) { const sp = 30 + 190 * m * m; vx = sx / sd * sp; vy = sy / sd * sp; } }
        const kx = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0), ky = (k.has('ArrowDown') || k.has('KeyS') ? 1 : 0) - (k.has('ArrowUp') || k.has('KeyW') ? 1 : 0);
        if (kx || ky) { vx += kx * 110; vy += ky * 110; }
        if (vx || vy) this.ptr = { x: clamp(this.ptr.x + vx * dt, 18, W - 18), y: clamp(this.ptr.y + vy * dt, 62, 430) };
        const f = this.inFlight;
        if (f && t - f.t0 >= f.dur) {
          this.inFlight = null;
          const cx = TX + this.tgt, d = Math.hypot(f.tx - cx, f.ty - TY), ringW = level.size / 10, ring = Math.floor(d / ringW);
          const pts = ring < 10 ? 10 - ring : 0;
          this.shots.push({ x: f.tx, y: f.ty, off: this.tgt, pts });
          this.score += pts + (d < ringW * 0.5 ? 2 : 0); if (d < ringW * 0.5) this.x10++;
          this.banner = pts ? (d < ringW * 0.5 ? 'BULLSEYE!' : `${pts} points`) : 'Missed!'; this.bannerAt = t;
          this.sfx(pts >= 9 ? 'win' : pts ? 'thud' : 'buzz'); if (pts >= 9) this.fx.burst(t, f.tx, f.ty, ['#f5d442', '#ffffff'], { n: 12, speed: 160 });
          this.windDir = rand() < 0.5 ? -1 : 1;
          if (this.fired >= level.arrows) { this.end(true); this.outro = 1.4; }
        }
      },
      draw(c) { scene(c, this, level); },
    });
  },
};

function scene(c, g, level) {
  const t = g.now;
  sky(c, '#7fc4ee', '#eef8ff', 330); gem(c, '#fff3b0', W - 50, 96, 24, 24, { sides: 12, depth: 0.1 });
  for (let i = 0, n = Math.ceil(W / 170) + 2; i < n; i++) cloud(c, ((i * 170 + t * 8) % (n * 170)) - 80, 60 + (i % 3) * 40, 1 - (i % 3) * 0.2);
  ridge(c, '#9fc9a8', 330, 80, 20, 150, 340); ridge(c, '#6fa97e', 346, 56, 90, 110, 360);
  for (let i = 0, n = Math.ceil(W / 80); i < n; i++) pine(c, 30 + i * 80, 340, 0.8 + (i % 2) * 0.2, i % 2 ? '#3d8a55' : '#4a9a5c');
  poly(c, '#5ea04f', [[0, 330], [W, 330], [W, H], [0, H]]); for (let i = 0, n = Math.ceil(W / 48) + 2; i < n; i++) poly(c, i % 2 ? '#58994a' : '#64a855', [[i * 48 - 10, 330], [i * 48 + 30, 330], [i * 48 + 60, H], [i * 48 - 20, H]]);
  // The target on a stand.
  const cx = TX + g.tgt, R = level.size;
  beam(c, '#6a4a2a', cx - R * 0.5, 340, cx - 6, TY + 20, 8, 6); beam(c, '#6a4a2a', cx + R * 0.5, 340, cx + 6, TY + 20, 8, 6);
  gem(c, '#d9c07a', cx, TY, R + 8, R + 8, { sides: 20, depth: 0.1 });
  RINGS.forEach(([col, _], i) => gem(c, col, cx, TY, R * (1 - i * 0.1), R * (1 - i * 0.1), { sides: 20, depth: 0.08, turn: 0.1 }));
  for (const s of g.shots) { const x = s.x + (g.tgt - s.off); beam(c, '#8a5f3c', x, s.y, x + 14, s.y + 22, 2.2, 2.2); poly(c, '#e8412b', [[x + 12, s.y + 20], [x + 17, s.y + 19], [x + 15, s.y + 25]]); poly(c, '#ffffff', [[x + 10, s.y + 17], [x + 14, s.y + 16], [x + 13, s.y + 21]]); gem(c, '#4a4f5c', x, s.y, 2, 2, { sides: 5, depth: 0 }); }
  // Wind gauge across the top: the arrow points the way the wind pushes your arrow, and gets longer as it gets stronger.
  {
    const w = g.windNow, y = 29, cx0 = 208, flap = Math.sin(t * 9) * 1.5;
    c.fillStyle = 'rgba(29,27,22,.62)'; c.beginPath(); c.roundRect(52, 10, 256, 40, 10); c.fill();
    words(c, level.wind ? `WIND ${Math.abs(w).toFixed(1)}` : 'NO WIND', 100, y + 5, 13, '#fffaf0');
    c.strokeStyle = 'rgba(255,250,240,.55)'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx0, y - 12); c.lineTo(cx0, y + 12); c.stroke();
    if (level.wind && Math.abs(w) > 0.05) {
      const dir = Math.sign(w), tip = cx0 + w * 28, head = 9 + flap;
      beam(c, '#ffd45c', cx0, y, tip - dir * head, y, 6, 6);
      poly(c, '#ffd45c', [[tip, y], [tip - dir * head, y - 9], [tip - dir * head, y + 9]]);
    }
  }
  // Arrow in flight.
  const f = g.inFlight;
  if (f) { const u = clamp((t - f.t0) / f.dur, 0, 1), x = lerp(f.sx, f.tx, u), y = lerp(f.sy, f.ty, u) - Math.sin(u * Math.PI) * 28, s = lerp(1.3, 0.5, u); beam(c, '#8a5f3c', x, y, x - (f.tx - f.sx) * 0.04 * s, y + 28 * s, 3, 3); poly(c, '#e8412b', [[x - 3, y + 24 * s], [x + 3, y + 24 * s], [x, y + 32 * s]]); }
  // The bow and the crosshair.
  const draw = g.holding ? Math.min(1, g.held / 0.6) : 0;
  c.lineWidth = 6; c.strokeStyle = '#8a5f3c'; c.beginPath(); c.arc(W / 2, 500, 52, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
  c.lineWidth = 1.8; c.strokeStyle = '#f4f2ea'; c.beginPath(); c.moveTo(W / 2 - 52 * Math.cos(0.15 * Math.PI) * -1 * 0 - 50, 484); c.lineTo(W / 2, 484 + draw * 26); c.lineTo(W / 2 + 50, 484); c.stroke();
  if (!g.inFlight && g.fired < level.arrows) { beam(c, '#8a5f3c', W / 2, 484 + draw * 26, W / 2, 440 + draw * 26, 3, 3); poly(c, '#4a4f5c', [[177, 440 + draw * 26], [183, 440 + draw * 26], [W / 2, 430 + draw * 26]]); }
  const ch = g.crosshair(t);
  c.lineWidth = 2; c.strokeStyle = g.holding ? '#ffffff' : 'rgba(255,255,255,.6)'; c.beginPath(); c.arc(ch.x, ch.y, 14, 0, 7); c.moveTo(ch.x - 22, ch.y); c.lineTo(ch.x - 6, ch.y); c.moveTo(ch.x + 6, ch.y); c.lineTo(ch.x + 22, ch.y); c.moveTo(ch.x, ch.y - 22); c.lineTo(ch.x, ch.y - 6); c.moveTo(ch.x, ch.y + 6); c.lineTo(ch.x, ch.y + 22); c.stroke();
  if (g.holding) { c.fillStyle = 'rgba(29,27,22,.55)'; c.fillRect(20, 52, 90, 8); c.fillStyle = g.held > 2.5 ? '#e8412b' : '#7ae0a4'; c.fillRect(20, 52, 90 * clamp(1 - g.held / 3.2, 0, 1), 8); words(c, 'BREATH', 66, 48, 11, '#fffaf0', '#1d1b16'); }
  if (g.now - g.bannerAt < 1.2) { c.globalAlpha = clamp(1.2 - (g.now - g.bannerAt), 0, 1); words(c, g.banner, W / 2, 110, 32, '#ffd45c', '#1d1b16'); c.globalAlpha = 1; }
  if (g.stick) {
    const st = g.stick, dx = st.x - st.x0, dy = st.y - st.y0, d = Math.hypot(dx, dy) || 1, m = Math.min(d, 46), kx = st.x0 + dx / d * m, ky = st.y0 + dy / d * m;
    c.globalAlpha = 0.4; c.fillStyle = '#1d1b16'; c.beginPath(); c.arc(st.x0, st.y0, 46, 0, 7); c.fill();
    c.globalAlpha = 0.8; c.lineWidth = 4; c.strokeStyle = '#fffaf0'; c.beginPath(); c.arc(st.x0, st.y0, 46, 0, 7); c.stroke();
    c.globalAlpha = 0.95; gem(c, '#fffaf0', kx, ky, 17, 17, { sides: 12, depth: 0.2 }); c.globalAlpha = 1;
  }
  if (t < 8 && !g.fired) { words(c, 'Drag to move the crosshair', W / 2, 366, 14, '#fffaf0', '#1d1b16'); words(c, 'Hold to steady, release to shoot', W / 2, 386, 14, '#fffaf0', '#1d1b16'); }
}
