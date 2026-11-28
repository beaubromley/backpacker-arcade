// Sky Glider: fly a little propeller plane as far as you can. Climbing trades speed for height, diving trades it back.
import { shade, poly, gem, beam, gradient, sky, cloud, ridge, shadow, words } from '../lowpoly.js';
import { W, H, base, clamp, wrap, GOOD, BAD, GREAT } from '../kit.js';

const SX = 110, GROUND_Y = 440, DRAG = 0.00085, GRAV_PITCH = 520, STALL = 95;
const THEMES = {
  meadow: { top: '#6fc4ee', bottom: '#eaf7ff', far: '#9fc9a8', near: '#6fa97e', dirt: '#6aa14f', side: '#8a6a4a' },
  desert: { top: '#f3b27a', bottom: '#fde9c0', far: '#e7b08a', near: '#d19a68', dirt: '#e0bd7a', side: '#c49a5c' },
  alps: { top: '#7fb4e6', bottom: '#eef6ff', far: '#aab9d0', near: '#8296b4', dirt: '#e8eef6', side: '#7a8ca6' },
  dusk: { top: '#4a3f7a', bottom: '#f4a578', far: '#6a5a8f', near: '#4e4672', dirt: '#4f7a5a', side: '#3a3550' },
  storm: { top: '#56606f', bottom: '#aab4c0', far: '#6b7686', near: '#556070', dirt: '#5a7a58', side: '#454c5a' },
};

export default {
  id: 'glider', title: 'Sky Glider', tag: 'Action', color: '#1f5f9e', deep: true, tapKey: false,
  blurb: 'Launch, climb, dive and boost your way across the map. Collect coins and buy a better plane.',
  how: 'Hold the right side to pitch up, let go to dive. Hold the left side to boost. Watch your speed.',
  keys: 'Space or up arrow: nose up. Right arrow or X: boost. Land gently to finish.',
  levels: [
    { name: 'Sunny Valley', theme: 'meadow', goal: 12000, seconds: 70, hills: 40, peaks: 0, birds: 0, storms: 0, stars: [1200, 2200, 3000] },
    { name: 'Desert Dunes', theme: 'desert', goal: 18000, seconds: 90, hills: 60, peaks: 0.3, birds: 0.3, storms: 0, stars: [1800, 3000, 4100] },
    { name: 'Snowy Alps', theme: 'alps', goal: 24000, seconds: 110, hills: 70, peaks: 0.6, birds: 0.4, storms: 0, stars: [2200, 3800, 5200] },
    { name: 'Sunset Ridge', theme: 'dusk', goal: 30000, seconds: 130, hills: 80, peaks: 0.8, birds: 0.6, storms: 0.3, stars: [2600, 4500, 6200] },
    { name: 'Thunder Run', theme: 'storm', goal: 36000, seconds: 150, hills: 90, peaks: 0.9, birds: 0.7, storms: 0.7, stars: [3000, 5200, 7200] },
  ],
  upgrades: [
    { id: 'engine', name: 'Engine', desc: 'More thrust for a higher cruising speed.', max: 5, cost: l => [25, 55, 95, 150, 230][l] },
    { id: 'wings', name: 'Wings', desc: 'Glide farther before you start to sink.', max: 5, cost: l => [25, 55, 95, 150, 230][l] },
    { id: 'tank', name: 'Fuel tank', desc: 'A bigger tank for longer boosts.', max: 5, cost: l => [25, 55, 95, 150, 230][l] },
    { id: 'launch', name: 'Launcher', desc: 'Start with more speed.', max: 5, cost: l => [20, 45, 80, 130, 200][l] },
  ],
  make(level, rand, up = {}) {
    const eng = up.engine ?? 0, wing = up.wings ?? 0, tank = up.tank ?? 0, lau = up.launch ?? 0;
    const thrust = 80 + 10 * eng, cruise = 210 - 12 * wing, maxFuel = 100 + 25 * tank;
    // ---- The map: rolling hills with peaks, and things to collect or avoid along the way.
    const peaks = [], coins = [], rings = [], cans = [], birds = [], storms = [];
    for (let x = 1400; x < level.goal + 800; x += 700 + rand() * 600) if (rand() < level.peaks) { const h = 90 + rand() * (90 + level.peaks * 120); peaks.push({ x, w: 120 + h * 2, h }); }
    const groundAt = x => Math.max(0, level.hills * (0.5 + 0.5 * Math.sin(x / 420 + 1) * Math.cos(x / 180)) * Math.min(1, Math.max(0, x - 200) / 600)
      + peaks.reduce((h, p) => { const d = Math.abs(x - p.x); return d < p.w ? Math.max(h, p.h * (1 - d / p.w)) : h; }, 0));
    for (let x = 500; x < level.goal + 400; x += 380 + rand() * 260) { const n = 5 + Math.floor(rand() * 4), alt = 70 + rand() * 230; for (let k = 0; k < n; k++) coins.push({ x: x + k * 30, alt: alt + Math.sin(k / (n - 1) * Math.PI) * 50, got: false }); }
    for (let x = 1100; x < level.goal; x += 900 + rand() * 500) rings.push({ x, alt: 90 + rand() * 230, got: false });
    for (let x = 1500; x < level.goal; x += 1100 + rand() * 500) cans.push({ x, alt: 100 + rand() * 200, got: false });
    for (let x = 1800; x < level.goal; x += 1000 + rand() * 600) if (rand() < level.birds) birds.push({ x, alt: 120 + rand() * 220, n: 3 + Math.floor(rand() * 3), hit: false });
    for (let x = 2400; x < level.goal; x += 1600 + rand() * 800) if (rand() < level.storms) storms.push({ x, alt: 160 + rand() * 180, r: 80 + rand() * 40 });
    return base({
      level, peaks, coins, rings, cans, birds, storms, groundAt,
      x: 0, alt: groundAt(0) + 120, s: 330 + 40 * lau, th: 0.32, fuel: maxFuel, maxFuel, hold: false, boost: false, ptr: 0, camAlt: 0, collected: 0, ringsHit: 0, landed: false, crashed: false, jolt: 0, trail: [], sinkV: 0,
      meters() { return Math.round(this.x / 10); },
      hud() { return `${this.meters()}m  Fuel ${Math.round(100 * this.fuel / this.maxFuel)}%`; },
      down(px) { if (px < W * 0.34) { this.ptr = -1; } else this.ptr = 1; },
      move(px) { this.ptr = px < W * 0.34 ? -1 : 1; },
      up() { this.ptr = 0; },
      lock() { this.gems = this.collected + Math.floor(this.score / 100) + (this.win ? 10 : 0); },
      update(dt, t) {
        const k = this.keys;
        this.hold = this.ptr > 0 || k.has('Space') || k.has('ArrowUp') || k.has('KeyW');
        this.boost = (this.ptr < 0 || k.has('ArrowRight') || k.has('KeyX') || k.has('KeyD')) && this.fuel > 0 && !this.landed;
        const ground = groundAt(this.x);
        if (this.landed) {
          this.s = Math.max(0, this.s - 230 * dt); this.x += this.s * dt; this.alt = groundAt(this.x) + 6; this.th = 0;
          if (this.s < 15 && !this.finished) { this.end(this.win); this.outro = 1.0; }
          this.score = this.tally(); return;
        }
        // Pitch: hold to raise the nose, let go to drop it a little.
        // The first moment is an auto-launch, so nobody crashes before their finger is down.
        const hold = t < 1.3 ? this.th < 0.22 : this.hold;
        this.th += ((hold ? 1.7 : -0.8) * dt);
        this.th = clamp(this.th, hold || this.th > -0.55 ? -0.55 : -0.55, 0.95);
        if (this.s < STALL) this.th -= 2.2 * dt; // too slow: the nose drops
        // Speed: thrust and boost against drag, and gravity along the climb or dive.
        const fire = this.boost ? 300 : 0;
        if (this.boost) { this.fuel = Math.max(0, this.fuel - 24 * dt); if (Math.floor(t * 20) !== Math.floor((t - dt) * 20)) this.fx.burst(t, SX - 30, sy(this, this.alt) + 4, ['#ffd45c', '#ff8a3c', '#ffffff'], { n: 1, speed: 60, gravity: 0, size: 5, life: 0.35, up: 0 }); }
        this.s += (thrust + fire - DRAG * this.s * this.s - GRAV_PITCH * Math.sin(this.th)) * dt;
        this.s = clamp(this.s, 0, 700);
        // Below cruise speed the wings stop holding you up.
        this.sinkV = Math.max(0, cruise - this.s) * 0.85;
        const turbulence = this.inStorm() ? Math.sin(t * 21) * 70 + 40 : 0;
        this.x += this.s * Math.cos(this.th) * dt;
        this.alt += (this.s * Math.sin(this.th) - this.sinkV - turbulence * 0.6) * dt;
        if (this.inStorm()) this.s = Math.max(0, this.s - 90 * dt);
        this.jolt = Math.max(0, this.jolt - dt);
        // Collectibles and hazards.
        for (const c of coins) if (!c.got && Math.abs(c.x - this.x) < 22 && Math.abs(c.alt - this.alt) < 24) { c.got = true; this.collected++; this.gain(10); this.sfx('coin'); }
        for (const r of rings) if (!r.got && Math.abs(r.x - this.x) < 14 && Math.abs(r.alt - this.alt) < 44) { r.got = true; this.ringsHit++; this.s = Math.min(700, this.s + 90); this.gain(50, 'Ring! +50', GREAT); this.sfx('ding'); this.fx.burst(t, SX, sy(this, this.alt), ['#7ae0a4', '#ffffff'], { n: 10 }); }
        for (const c of cans) if (!c.got && Math.abs(c.x - this.x) < 26 && Math.abs(c.alt - this.alt) < 28) { c.got = true; this.fuel = Math.min(this.maxFuel, this.fuel + 45); this.say('Fuel!', GREAT); this.sfx('boing'); }
        for (const b of birds) { if (b.hit || Math.abs(b.x - this.x) > 60) continue; for (let i = 0; i < b.n; i++) { const bx = b.x + i * 24 - this.x * 0 - t * 20, by = b.alt + (i % 2 ? 14 : -10); if (Math.abs(bx - this.x) < 18 && Math.abs(by - this.alt) < 16) { b.hit = true; this.s *= 0.7; this.jolt = 0.4; this.say('Bird!', BAD); this.sfx('hit'); this.fx.shake(t, 5); this.fx.burst(t, SX, sy(this, this.alt), ['#ffffff', '#8a93a3'], { n: 8 }); break; } } }
        // Touching the ground: a gentle skid is a landing, a steep one is a crash.
        if (this.alt <= ground + 4 && !this.finished) {
          if (this.th > -0.4 && this.s < 400 && this.peakAt(this.x) < 20) { this.landed = true; this.alt = ground + 6; this.say('Landed!', GOOD); this.sfx('thud'); }
          else this.crash();
        }
        if (this.x >= level.goal && !this.win) { this.win = true; this.winAt = t; this.say('Made it!', GREAT); this.sfx('win'); this.gain(500 + Math.round(Math.max(0, level.seconds - t) * 6), '', GREAT); }
        if (this.win && t - this.winAt > 1.6 && !this.finished) { this.end(true); this.outro = 0.8; }
        this.camAlt += (Math.max(0, this.alt - 170) - this.camAlt) * Math.min(1, dt * 3);
        this.score = this.tally();
        if (this.win && this.alt <= ground + 4) this.landed = true;
      },
      tally() { return Math.round(this.meters() * 1.6 + this.collected * 10 + this.ringsHit * 50 + (this.win ? 500 : 0)); },
      peakAt(x) { return this.peaks.some(p => Math.abs(x - p.x) < p.w * 0.9) ? 99 : 0; },
      inStorm() { return storms.some(s => Math.hypot(s.x - this.x, (s.alt - this.alt) * 1.0) < s.r); },
      crash() { this.crashed = true; this.say('Crash!', BAD); this.sfx('crash'); this.fx.shake(this.now, 9); this.fx.burst(this.now, SX, sy(this, this.alt), ['#f5c542', '#e8604c', '#4a4a52', '#ffffff'], { n: 24, speed: 220 }); this.end(false); this.outro = 1.2; },
      draw(c) { scene(c, this, level); },
    });
  },
};

const sy = (g, alt) => GROUND_Y - (alt - g.camAlt);

function plane(c, g, x, y) {
  c.save(); c.translate(x, y); c.rotate(-g.th * 0.9 + (g.jolt ? Math.sin(g.now * 50) * 0.15 : 0));
  const red = '#d9452f', white = '#f7f2e6';
  poly(c, shade(red, -0.2), [[-34, 0], [-52, -12], [-46, -2], [-36, 6]]); poly(c, red, [[-46, -2], [-52, -12], [-40, -4]]);
  poly(c, '#b23a28', [[-30, -2], [-40, -14], [-26, -4]]);
  poly(c, shade(white, -0.15), [[-4, 4], [14, 10], [-22, 12], [-30, 8]]);
  gem(c, white, -2, 0, 36, 12, { sides: 9, depth: 0.25 }); poly(c, red, [[-34, -2], [-10, -6], [-10, 6], [-34, 4]]);
  poly(c, '#9fd6f0', [[-14, -8], [-2, -16], [8, -8]]); gem(c, '#d9a37a', -3, -9, 5, 5, { sides: 7, depth: 0.2 }); poly(c, '#5b8a4a', [[-9, -12], [3, -14], [4, -11], [-9, -9]]);
  poly(c, red, [[28, -6], [34, -4], [34, 4], [28, 6]]);
  poly(c, '#e8e3d3', [[-6, 3], [20, 7], [10, 13], [-18, 9]]); poly(c, shade(white, -0.25), [[-6, 3], [4, 4], [-6, 8]]);
  const spin = g.now * 70;
  c.fillStyle = `rgba(60,60,70,${0.25 + 0.25 * Math.abs(Math.sin(spin))})`; c.beginPath(); c.ellipse(36, 0, 3.5, 13, 0, 0, 7); c.fill();
  beam(c, '#3a3d4a', 36, -12 * Math.sin(spin), 36, 12 * Math.sin(spin), 3, 3);
  poly(c, '#3a3d4a', [[-2, 12], [4, 12], [3, 20], [-3, 20]]); gem(c, '#2a2d36', 0, 22, 4.5, 4.5, { sides: 7, depth: 0.1 });
  if (g.boost) { poly(c, '#ffd45c', [[-48, -2], [-72 - Math.random() * 10, 0], [-48, 4]]); poly(c, '#ff8a3c', [[-48, 0], [-62, 1], [-48, 3]]); }
  c.restore();
}

function scene(c, g, level) {
  const th = THEMES[level.theme], cam = g.camAlt, x0 = g.x - SX;
  sky(c, th.top, th.bottom, 440);
  c.fillStyle = gradient(c, 0, 440, 'rgba(10,20,60,0.5)', 'rgba(10,20,60,0)'); c.globalAlpha = clamp(cam / 600, 0, 1); c.fillRect(0, 0, W, 440); c.globalAlpha = 1;
  if (level.theme !== 'storm') gem(c, '#fff3b0', 290, 70 + cam * 0.05, 28, 28, { sides: 12, depth: 0.1 });
  for (let i = 0; i < 4; i++) cloud(c, wrap(i * 160 - x0 * (0.04 + i * 0.01), 560) - 100, 80 + i * 70 + cam * (0.08 + i * 0.02), 1.1 - i * 0.15);
  c.save(); c.translate(0, cam * 0.35);
  ridge(c, th.far, GROUND_Y - 30, 150, x0 * 0.06, 160, GROUND_Y + 600); ridge(c, th.near, GROUND_Y - 6, 95, x0 * 0.16, 120, GROUND_Y + 600);
  c.restore();
  for (const s of g.storms) { const x = SX + s.x - g.x; if (x < -150 || x > W + 150) continue; const y = sy(g, s.alt); for (const [dx, dy, r, col] of [[-40, 10, 46, '#4a505e'], [0, -8, 60, '#3a3f4c'], [42, 8, 48, '#4a505e'], [8, 18, 50, '#565c6a']]) gem(c, col, x + dx, y + dy, r, r * 0.72, { sides: 9, depth: 0.2 }); if (Math.sin(g.now * 9 + s.x) > 0.93) poly(c, '#fff3a0', [[x, y + 10], [x - 12, y + 40], [x - 2, y + 40], [x - 16, y + 74], [x + 10, y + 36], [x, y + 36], [x + 10, y + 10]]); }
  // Ground.
  for (let px = -16; px < W + 32; px += 16) {
    const wx = x0 + px, a = sy(g, g.groundAt(wx)), b = sy(g, g.groundAt(wx + 16));
    poly(c, shade(th.side, ((Math.floor(wx / 16) * 7) % 5 - 2) * 0.03), [[px, a], [px + 16, b], [px + 16, H + 10], [px, H + 10]]);
    poly(c, shade(th.dirt, ((Math.floor(wx / 16) * 5) % 5 - 2) * 0.03), [[px, a], [px + 16, b], [px + 16, b + 9], [px, a + 9]]);
  }
  // Launch ramp and finish.
  { const rx = SX - g.x; if (rx > -120) { poly(c, '#8a6a4a', [[rx - 60, sy(g, g.groundAt(0))], [rx + 14, sy(g, g.groundAt(0) + 60)], [rx + 14, sy(g, g.groundAt(0))]]); beam(c, '#e8e8ee', rx + 10, sy(g, g.groundAt(0)), rx + 10, sy(g, g.groundAt(0) + 70), 4, 4); } }
  { const fx = SX + g.level.goal - g.x; if (fx > -60 && fx < W + 60) { const gy = sy(g, g.groundAt(g.level.goal)); beam(c, '#e8e8ee', fx, gy, fx, gy - 140, 6, 5); for (let i = 0; i < 4; i++) for (let r = 0; r < 3; r++) poly(c, (i + r) % 2 ? '#1d1b16' : '#ffffff', [[fx + i * 12, gy - 140 + r * 12], [fx + 12 + i * 12, gy - 140 + r * 12], [fx + 12 + i * 12, gy - 128 + r * 12], [fx + i * 12, gy - 128 + r * 12]]); } }
  const item = (it, draw) => { const x = SX + it.x - g.x; if (x > -40 && x < W + 40 && !it.got) draw(x, sy(g, it.alt)); };
  for (const co of g.coins) item(co, (x, y) => { const sq = Math.abs(Math.cos(g.now * 4 + co.x)); poly(c, '#f5c542', [[x, y - 9], [x + 7 * sq, y], [x, y + 9], [x - 7 * sq, y]]); poly(c, '#fff0a0', [[x, y - 9], [x - 7 * sq, y], [x, y]]); });
  for (const r of g.rings) item(r, (x, y) => { c.lineWidth = 5; c.strokeStyle = '#2fb56a'; c.beginPath(); c.ellipse(x, y, 9, 44, 0, 0, 7); c.stroke(); c.lineWidth = 2; c.strokeStyle = '#b8f2d0'; c.beginPath(); c.ellipse(x - 1, y, 8, 42, 0, 4, 6); c.stroke(); });
  for (const f of g.cans) item(f, (x, y) => { poly(c, '#2f7dd1', [[x - 9, y - 11], [x + 9, y - 11], [x + 9, y + 11], [x - 9, y + 11]]); poly(c, '#5aa0ea', [[x - 9, y - 11], [x, y - 11], [x, y + 11], [x - 9, y + 11]]); poly(c, '#f5c542', [[x - 4, y - 5], [x + 4, y - 5], [x + 4, y + 3], [x - 4, y + 3]]); poly(c, '#dfe6f0', [[x - 3, y - 15], [x + 3, y - 15], [x + 3, y - 11], [x - 3, y - 11]]); });
  for (const b of g.birds) for (let i = 0; i < b.n; i++) { if (b.hit) break; const x = SX + b.x + i * 24 - g.now * 20 - g.x, y = sy(g, b.alt + (i % 2 ? 14 : -10)), fl = Math.sin(g.now * 10 + i) * 9; if (x < -30 || x > W + 30) continue; poly(c, '#4a3f55', [[x - 12, y + fl * 0.4], [x, y - 4], [x + 12, y + fl * 0.4], [x, y + 2]]); poly(c, '#6a5a78', [[x - 12, y - fl], [x, y - 3], [x - 4, y + 2]]); poly(c, '#6a5a78', [[x + 12, y - fl], [x, y - 3], [x + 4, y + 2]]); }
  const py = sy(g, g.alt);
  shadow(c, SX, sy(g, g.groundAt(g.x)) + 3, clamp(30 - (g.alt - g.groundAt(g.x)) / 10, 6, 30), 4, 0.15);
  if (!g.crashed) plane(c, g, SX, py);
  // Speed and fuel gauges.
  const gx = 12; c.fillStyle = 'rgba(29,27,22,.6)'; c.fillRect(gx, 24, 70, 8); c.fillStyle = g.s < STALL + 30 ? '#e8412b' : '#7ae0a4'; c.fillRect(gx, 24, 70 * clamp(g.s / 500, 0, 1), 8);
  c.fillStyle = 'rgba(29,27,22,.6)'; c.fillRect(gx, 38, 70, 8); c.fillStyle = '#ffd45c'; c.fillRect(gx, 38, 70 * g.fuel / g.maxFuel, 8);
  words(c, 'SPEED', gx + 100, 32, 11, '#fffaf0', '#1d1b16'); words(c, 'FUEL', gx + 94, 46, 11, '#fffaf0', '#1d1b16');
  c.fillStyle = 'rgba(29,27,22,.55)'; c.fillRect(20, 8, W - 40, 6); c.fillStyle = '#f5c542'; c.fillRect(20, 8, (W - 40) * clamp(g.x / level.goal, 0, 1), 6);
  if (g.s < STALL + 25 && !g.landed) words(c, 'Too slow! Nose down!', 180, 110, 22, '#fffaf0', '#c43d2b');
  const pedal = (x, label, on) => { c.globalAlpha = on ? 0.9 : 0.3; poly(c, on ? '#f5c542' : '#1d1b16', [[x, 478], [x + 96, 478], [x + 96, 512], [x, 512]]); c.globalAlpha = 1; words(c, label, x + 48, 502, 16, '#fffaf0'); };
  if (g.now < 8 || g.ptr) { pedal(10, 'BOOST', g.ptr < 0); pedal(W - 106, 'NOSE UP', g.ptr > 0); }
}
