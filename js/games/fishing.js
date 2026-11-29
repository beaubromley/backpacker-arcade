// Deep Sea Haul: lower the hook, hook the fish, and reel them in. Watch for jellyfish and hungry sharks.
import { shade, poly, gem, beam, gradient, shadow, words } from '../lowpoly.js';
import { W, H, base, clamp, lerp, wrap, GOOD, BAD, GREAT } from '../kit.js';

const SURFACE = 112, BOTTOM = 486;
const FISH = [
  { n: 'minnow', c: '#f5a05a', r: 11, v: 10, d: [130, 230] }, { n: 'perch', c: '#7ac27a', r: 14, v: 20, d: [190, 330] },
  { n: 'snapper', c: '#e8604c', r: 17, v: 35, d: [260, 420] }, { n: 'tuna', c: '#5aa0ea', r: 22, v: 60, d: [340, 470] }, { n: 'angler', c: '#b47ad9', r: 20, v: 110, d: [410, 480] },
];

export default {
  id: 'fishing', title: 'Deep Sea Haul', tag: 'Skill', color: '#1f5f9e', wide: true, tapKey: false,
  blurb: 'Fish from a little boat. Deeper water holds bigger fish, but the jellyfish and sharks are down there too.',
  how: 'Press and hold to lower the hook and slide to steer. Let go to reel up. Fish at the surface are yours.',
  keys: 'Space or down arrow to lower, left and right to steer. Release to reel in.',
  levels: [
    { name: 'Quiet Pond', fish: 12, jelly: 0, sharks: 0, cap: 3, depthMax: 320, seconds: 60, stars: [400, 800, 1300] },
    { name: 'Coral Reef', fish: 14, jelly: 2, sharks: 0, cap: 3, depthMax: 400, seconds: 60, stars: [450, 900, 1400] },
    { name: 'Kelp Forest', fish: 15, jelly: 3, sharks: 1, cap: 4, depthMax: 440, seconds: 60, stars: [450, 900, 1400] },
    { name: 'Deep Trench', fish: 16, jelly: 4, sharks: 1, cap: 4, depthMax: 480, seconds: 65, stars: [500, 1000, 1600] },
    { name: 'The Abyss', fish: 18, jelly: 5, sharks: 2, cap: 5, depthMax: 480, seconds: 70, stars: [500, 1000, 1600] },
  ],
  make(level, rand) {
    const spawn = (i, y0) => { const lo = FISH.filter(f => f.d[0] <= level.depthMax - 10), f = lo[Math.floor(rand() * lo.length)] ; const y = clamp(lerp(Math.min(f.d[0], level.depthMax - 20), Math.min(f.d[1], level.depthMax), rand()), SURFACE + 40, BOTTOM - 14) + (y0 ?? 0); return { k: f, x: rand() * W, y, dir: rand() < 0.5 ? -1 : 1, sp: 28 + rand() * 38, caught: false, ph: rand() * 6 }; };
    const wk = W / 360, fish = Array.from({ length: Math.round(level.fish * wk) }, spawn); // same crowding on a wider board
    return base({
      level, fish, jellies: Array.from({ length: Math.round(level.jelly * wk) }, () => ({ x: rand() * W, y: 200 + rand() * 230, ph: rand() * 6, dx: (rand() - 0.5) * 24 })),
      sharks: Array.from({ length: Math.round(level.sharks * wk) }, () => ({ x: rand() * W, y: 300 + rand() * 120, dir: rand() < 0.5 ? -1 : 1 })), hook: { x: W / 2, y: SURFACE + 10 }, hold: false, tx: W / 2, hooked: [], stun: 0, spawn, sold: 0, dive: 0,
      hud() { return `Hooked ${this.hooked.length}/${level.cap}`; },
      down(x) { this.hold = true; this.tx = x; }, move(x) { this.tx = x; }, up() { this.hold = false; }, hover(x) { if (!this.hold) this.tx = x; },
      key(code, on) { if (code === 'Space' || code === 'ArrowDown') this.hold = on; },
      lock() { this.gems = 0; },
      update(dt, t) {
        const k = this.keys, dir = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0);
        if (dir) this.tx = this.hook.x + dir * 80;
        const h = this.hook; this.stun = Math.max(0, this.stun - dt);
        if (!this.stun) h.x += clamp(this.tx - h.x, -190 * dt, 190 * dt);
        const full = this.hooked.length >= level.cap, down = this.hold && !full && !this.stun;
        if (down) h.y = Math.min(level.depthMax, h.y + 175 * dt); else h.y = Math.max(SURFACE + 10, h.y - (240 - 18 * this.hooked.length) * dt);
        for (const f of this.fish) {
          if (f.caught) continue;
          f.x += f.dir * f.sp * dt; if (f.x < -30) f.x = W + 30; if (f.x > W + 30) f.x = -30; f.ph += dt * 4;
          if (!full && !this.stun && Math.hypot(f.x - h.x, f.y - h.y) < f.k.r + 7) { f.caught = true; this.hooked.push(f); this.sfx('hit'); this.say(f.k.v >= 60 ? 'Big one!' : 'Hooked!', f.k.v >= 60 ? GREAT : GOOD); }
        }
        this.hooked.forEach((f, i) => { f.x = h.x + (i % 2 ? 14 : -14) * (1 + (i >> 1) * 0.3); f.y = h.y + 12 + i * 8; f.dir = i % 2 ? 1 : -1; });
        for (const j of this.jellies) { j.ph += dt; j.y += Math.sin(j.ph * 1.6) * 14 * dt; j.x += j.dx * dt; if (j.x < 10 || j.x > W - 10) j.dx *= -1; if (!this.stun && Math.hypot(j.x - h.x, j.y - h.y) < 22) { this.stun = 1.1; this.say('Zap!', BAD); this.sfx('buzz'); this.fx.burst(t, h.x, h.y, ['#f5e642', '#ffffff'], { n: 10, speed: 140 }); for (const f of this.hooked) { f.caught = false; f.dir = rand() < 0.5 ? -1 : 1; } this.hooked = []; } }
        for (const s of this.sharks) { s.x += s.dir * 70 * dt; if (s.x < -60) { s.x = W + 60; s.y = 300 + rand() * 120; } if (s.x > W + 60) { s.x = -60; s.y = 300 + rand() * 120; } s.dir = s.x < 0 ? 1 : s.x > W ? -1 : s.dir; if (this.hooked.length && Math.hypot(s.x - h.x, s.y - h.y) < 40) { const f = this.hooked.pop(); f.caught = true; f.gone = true; this.say('Shark!', BAD); this.sfx('crash'); this.fx.burst(t, s.x, s.y, ['#e8412b', '#ffffff'], { n: 8 }); } }
        // Back at the boat: the catch is sold.
        if (h.y <= SURFACE + 11 && this.hooked.length) { let sum = 0; for (const f of this.hooked) { sum += f.k.v; f.gone = true; } if (this.hooked.length > 1) { sum = Math.round(sum * (1 + 0.15 * (this.hooked.length - 1))); } this.gain(sum, this.hooked.length > 1 ? `Haul! +${sum}` : `+${sum}`, sum >= 60 ? GREAT : GOOD); this.sfx('coin'); this.hooked = []; }
        this.fish = this.fish.map(f => f.gone ? spawn(0) : f);
        for (const f of this.fish) if (f.gone) f.gone = false;
      },
      draw(c) { scene(c, this, level); },
    });
  },
};

function fishPic(c, f, t) {
  const k = f.k, r = k.r, s = f.dir, wig = Math.sin(f.ph) * 3;
  c.save(); c.translate(f.x, f.y); c.scale(s, 1);
  poly(c, shade(k.c, -0.25), [[-r * 0.8, 0], [-r * 1.6, -r * 0.7 + wig], [-r * 1.5, r * 0.7 + wig]]);
  gem(c, k.c, 0, 0, r, r * 0.65, { sides: 9, depth: 0.3 }); poly(c, shade(k.c, 0.3), [[-r * 0.3, -r * 0.1], [r * 0.6, 0], [-r * 0.2, r * 0.3]]);
  poly(c, shade(k.c, -0.2), [[-r * 0.1, -r * 0.6], [r * 0.3, -r * 1.0], [r * 0.5, -r * 0.55]]);
  gem(c, '#ffffff', r * 0.55, -r * 0.12, r * 0.2, r * 0.2, { sides: 6, depth: 0 }); gem(c, '#1d2433', r * 0.6, -r * 0.12, r * 0.1, r * 0.1, { sides: 6, depth: 0 });
  if (k.n === 'angler') { beam(c, '#7a5fa0', r * 0.4, -r * 0.5, r * 0.9, -r * 1.3, 2, 2); gem(c, '#fff2a0', r * 0.9, -r * 1.35, 3, 3, { sides: 6, depth: 0 }); }
  c.restore();
}

function scene(c, g, level) {
  const t = g.now, h = g.hook, depthShade = clamp((h.y - SURFACE) / 380, 0, 1);
  c.fillStyle = gradient(c, 0, SURFACE, '#8fd0f0', '#eaf7ff'); c.fillRect(0, 0, W, SURFACE);
  c.fillStyle = gradient(c, SURFACE, H, '#3f9fd0', '#0f3a6a'); c.fillRect(0, SURFACE, W, H - SURFACE);
  c.globalAlpha = 0.18 * (1 - depthShade); for (let i = 0; i < 5; i++) poly(c, '#ffffff', [[i * 80 + 20, SURFACE], [i * 80 + 46, SURFACE], [i * 80 + 100, H], [i * 80 + 30, H]]); c.globalAlpha = 1;
  c.fillStyle = `rgba(5,15,40,${0.45 * depthShade})`; c.fillRect(0, SURFACE, W, H);
  for (let i = 0; i < 6; i++) { const x = wrap(i * 70 + t * 10, 440) - 40; poly(c, '#7fc4ec', [[x, SURFACE + 2], [x + 30, SURFACE - 4], [x + 60, SURFACE + 2]]); }
  // Sea floor with weeds and rocks.
  poly(c, '#6a5a4a', [[0, BOTTOM], [W, BOTTOM], [W, H], [0, H]]); for (let i = 0, n = Math.ceil(W / 44); i < n; i++) { const x = i * 44 + 10; poly(c, shade('#6a5a4a', i % 2 ? 0.08 : -0.08), [[x, BOTTOM], [x + 30, BOTTOM - 10], [x + 44, BOTTOM]]); const sw = Math.sin(t * 1.5 + i) * 5; poly(c, '#3f8a55', [[x + 8, BOTTOM], [x + 12 + sw, BOTTOM - 40], [x + 16, BOTTOM]]); poly(c, '#4aa065', [[x + 18, BOTTOM], [x + 24 + sw, BOTTOM - 28], [x + 28, BOTTOM]]); }
  for (const j of g.jellies) { const pul = Math.sin(j.ph * 3) * 2; gem(c, '#f2a0e0', j.x, j.y, 14 + pul, 11 - pul * 0.4, { sides: 8, depth: 0.25 }); for (let i = -2; i <= 2; i++) beam(c, '#d98acb', j.x + i * 5, j.y + 6, j.x + i * 5 + Math.sin(j.ph * 2 + i) * 3, j.y + 24, 2, 1); }
  for (const f of g.fish) fishPic(c, f, t);
  for (const s of g.sharks) { c.save(); c.translate(s.x, s.y); c.scale(s.dir, 1); poly(c, '#6a7a8f', [[-30, 0], [-52, -16], [-48, 14]]); gem(c, '#8a9ab0', 0, 0, 34, 14, { sides: 10, depth: 0.3 }); poly(c, '#6a7a8f', [[-4, -12], [8, -30], [16, -10]]); poly(c, '#f4f2ea', [[8, 4], [28, 3], [14, 12]]); gem(c, '#1d2433', 22, -4, 2, 2, { sides: 6, depth: 0 }); c.restore(); }
  // Boat, line and hook.
  const bx = h.x, by = SURFACE - 6 + Math.sin(t * 2) * 1.5;
  poly(c, '#c8412b', [[bx - 36, by - 8], [bx + 36, by - 8], [bx + 26, by + 14], [bx - 26, by + 14]]); poly(c, '#e8604c', [[bx - 36, by - 8], [bx + 36, by - 8], [bx + 33, by - 2], [bx - 33, by - 2]]); poly(c, '#f4f2ea', [[bx - 6, by - 8], [bx + 14, by - 8], [bx + 10, by - 28], [bx - 4, by - 28]]); beam(c, '#8a5f3c', bx - 20, by - 8, bx - 20, by - 36, 3, 3);
  c.strokeStyle = 'rgba(240,240,240,.8)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(bx - 20, by - 34); c.lineTo(bx - 28, by); c.lineTo(h.x, h.y); c.stroke();
  c.lineWidth = 3; c.strokeStyle = g.stun ? '#f5e642' : '#cfd5df'; c.beginPath(); c.arc(h.x, h.y + 6, 6, 0.3, Math.PI * 1.2); c.stroke();
  for (const f of g.hooked) fishPic(c, f, t);
  if (g.stun) words(c, 'ZAPPED', h.x, h.y - 16, 14, '#f5e642', '#1d1b16');
  const dp = Math.round((h.y - SURFACE) / 4); words(c, `${dp} m`, W - 30, 130, 13, '#fffaf0', '#0f3a6a');
  if (t < 6) words(c, 'Hold to lower the hook, release to reel in', W / 2, 60, 15, '#1d2433');
}
