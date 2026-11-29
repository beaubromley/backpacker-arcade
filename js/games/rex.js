// Rex Run: a dinosaur outruns a wall of doom. Jump rocks, duck under flyers, dodge meteors, grab eggs.
import { shade, poly, gem, beam, limb, sky, ridge, cloud, pine, shadow, words } from '../lowpoly.js';
import { W, H, base, clamp, wrap, GOOD, BAD, GREAT } from '../kit.js';
import { halves } from '../halves.js';

const GROUND = 400, GRAV = 1900;
let DX = 96; // where the runner stands: about a quarter of the way across, whatever the board's width
const THEMES = {
  jungle: { top: '#7fd0e8', bottom: '#e8f6d8', far: '#7fae8c', near: '#4f8a63', dirt: '#8a5f3c', grass: '#4c9a52' },
  swamp: { top: '#a9c8b0', bottom: '#e8efc8', far: '#7f9a7c', near: '#5f7f62', dirt: '#6f5a3a', grass: '#6a8f4a' },
  volcano: { top: '#4b2a44', bottom: '#f08a4c', far: '#7a3a3a', near: '#552a2e', dirt: '#4a3030', grass: '#7a4a2a' },
  canyon: { top: '#f0a870', bottom: '#fde6b8', far: '#d98860', near: '#b86a4a', dirt: '#c98a58', grass: '#b9a05a' },
  ash: { top: '#2e2a3e', bottom: '#b0605a', far: '#4a3a4a', near: '#38303c', dirt: '#3a3038', grass: '#5a4a46' },
};

export default {
  id: 'rex', title: 'Rex Run', tag: 'Action', color: '#2f6b43', deep: true, wide: true, tapKey: false,
  blurb: 'A meteor shower is coming. Run for your life, grab eggs, and keep ahead of the doom wall.',
  how: 'Tap the right half to jump (hold for a higher jump). Hold the left half to duck. Eggs push the wall back.',
  keys: 'Space or up arrow to jump, down arrow to duck.',
  levels: [
    { name: 'Jungle Trail', theme: 'jungle', length: 7500, v0: 250, accel: 3.5, wall: 0.96, rocks: 1, flyers: 0, pits: 0.1, meteors: 0, stars: [1400, 2500, 3300] },
    { name: 'Muddy Swamp', theme: 'swamp', length: 9500, v0: 260, accel: 4, wall: 0.98, rocks: 1, flyers: 0.25, pits: 0.2, meteors: 0, stars: [1600, 2900, 3800] },
    { name: 'Volcano Pass', theme: 'volcano', length: 11500, v0: 270, accel: 4.5, wall: 1.0, rocks: 1, flyers: 0.3, pits: 0.2, meteors: 0.3, stars: [1700, 3100, 4100] },
    { name: 'Red Canyon', theme: 'canyon', length: 13500, v0: 285, accel: 5, wall: 1.02, rocks: 1, flyers: 0.35, pits: 0.3, meteors: 0.35, stars: [1800, 3200, 4300] },
    { name: 'Ash Fields', theme: 'ash', length: 16000, v0: 300, accel: 5.5, wall: 1.04, rocks: 1, flyers: 0.4, pits: 0.3, meteors: 0.45, stars: [2000, 3600, 4700] },
  ],
  upgrades: [
    { id: 'legs', name: 'Strong legs', desc: 'Jump higher and farther.', max: 5, cost: l => [20, 45, 80, 130, 200][l] },
    { id: 'skin', name: 'Thick skin', desc: 'Bumps slow you down and push the wall less.', max: 5, cost: l => [20, 45, 80, 130, 200][l] },
    { id: 'roar', name: 'Mighty roar', desc: 'Eggs push the doom wall back farther.', max: 5, cost: l => [20, 45, 80, 130, 200][l] },
  ],
  make(level, rand, up = {}) {
    DX = Math.round(W * 0.27);
    const legs = up.legs ?? 0, skin = up.skin ?? 0, roar = up.roar ?? 0;
    const jumpV = 640 * (1 + 0.04 * legs);
    // ---- Course: obstacles and eggs along the ground, laid out ahead of time.
    const obs = [], eggs = [];
    let x = 700, last = '';
    while (x < level.length) {
      const speed = level.v0 + level.accel * (x / 280), room = speed * 1.05 + 40;
      const roll = rand();
      let kind = 'rock';
      if (roll < level.pits && last !== 'pit') kind = 'pit';
      else if (roll < level.pits + level.flyers && last !== 'fly') kind = rand() < 0.65 ? 'low' : 'high';
      else if (roll < level.pits + level.flyers + level.meteors) kind = 'meteor';
      else kind = rand() < 0.5 ? 'rock' : 'log';
      if (kind === 'rock') { const n = rand() < 0.3 ? 2 : 1; for (let k = 0; k < n; k++) obs.push({ k: 'rock', x: x + k * 34, w: 26, h: 26 + Math.floor(rand() * 16) }); x += room + (n - 1) * 34; }
      else if (kind === 'log') { obs.push({ k: 'log', x, w: 54, h: 24 }); x += room + 40; }
      else if (kind === 'pit') { const w = 60 + Math.floor(rand() * 50 + level.v0 / 8); obs.push({ k: 'pit', x, w }); x += room + w; }
      else if (kind === 'low') { obs.push({ k: 'fly', x, w: 36, y: 34, h: 24 }); x += room + 60; }
      else if (kind === 'high') { obs.push({ k: 'fly', x, w: 36, y: 92, h: 24 }); x += room; }
      else { obs.push({ k: 'meteor', x: x + 120, w: 60, hit: 0, warned: false }); x += room + 90; }
      last = kind === 'low' || kind === 'high' ? 'fly' : kind;
      // A line of eggs between obstacles, sometimes in the air.
      if (rand() < 0.75) { const n = 3 + Math.floor(rand() * 3), air = rand() < 0.45, ex = x - room * 0.55; for (let k = 0; k < n; k++) eggs.push({ x: ex + k * 34, y: air ? 70 + Math.sin(k / (n - 1) * Math.PI) * 40 : 16, got: false }); }
    }
    const pitAt = px => obs.find(o => o.k === 'pit' && px > o.x + 6 && px < o.x + o.w - 6);
    return base({
      level, obs, eggs, d: 0, vy: 0, y: 0, lead: 200, stun: 0, duck: false, ptr: 0, count: 0, falling: 0, run: 0, flash: 0, speed: level.v0, jumpHeld: false, shards: [],
      pct() { return Math.round(100 * clamp(this.d / level.length, 0, 1)); },
      hud() { return `${this.pct()}%  Eggs ${this.count}`; },
      wantJump() { if (this.y === 0 && !this.falling) { this.vy = jumpV; this.sfx('jump'); } this.jumpHeld = true; },
      down(px) { if (px < W / 2) this.ptr = -1; else this.wantJump(); },
      up(x, y, from) { if (from.x < W / 2) this.ptr = 0; else this.jumpHeld = false; },
      key(code, down) {
        if (['Space', 'ArrowUp', 'KeyW'].includes(code)) { if (down) this.wantJump(); else this.jumpHeld = false; }
      },
      lock() { this.gems = Math.floor(this.score / 90) + (this.win ? 12 : 0); },
      update(dt, t) {
        const k = this.keys;
        this.duck = this.ptr < 0 || k.has('ArrowDown') || k.has('KeyS');
        const target = level.v0 + level.accel * (this.d / 280);
        this.speed += (target * (this.stun > 0 ? 0.55 : 1) - this.speed) * Math.min(1, dt * 3);
        this.stun = Math.max(0, this.stun - dt); this.flash = Math.max(0, this.flash - dt);
        const v = this.speed;
        if (this.falling) {
          this.falling += dt; this.y -= 420 * dt;
          if (this.falling > 0.55) { this.falling = 0; this.y = 0; this.vy = 0; this.d = this.pitEnd + 12; this.hurt(60, 'Splash!'); }
        } else {
          this.d += v * dt;
          // Variable jump height: letting go early cuts the jump short. Ducking in the air drops faster.
          if (this.y > 0 || this.vy > 0) {
            this.vy -= (GRAV + (this.duck ? 1400 : 0)) * dt;
            if (!this.jumpHeld && this.vy > 220 && !k.has('Space') && !k.has('ArrowUp')) this.vy = 220;
            this.y += this.vy * dt;
            if (this.y <= 0) { this.y = 0; this.vy = 0; this.sfx('thud'); this.fx.burst(this.now, DX, GROUND, ['#d9b070', '#c9a060'], { n: 6, speed: 80, up: 20, life: 0.4 }); }
          }
          const pit = this.y === 0 ? pitAt(this.d) : null;
          if (pit) { this.falling = 0.001; this.pitEnd = pit.x + pit.w; this.sfx('thud'); }
        }
        this.run += v * dt / 22;
        // Eggs and obstacles.
        const hh = this.duck && this.y === 0 ? 22 : 44;
        for (const e of eggs) if (!e.got && Math.abs(e.x - this.d) < 20 && e.y + 8 > this.y && e.y - 8 < this.y + hh) {
          e.got = true; this.count++; this.gain(25); this.sfx('coin'); this.lead = Math.min(320, this.lead + 22 + 7 * roar); this.fx.burst(this.now, DX + 10, GROUND - e.y - 10, ['#fff2b0', '#f5c542'], { n: 5, speed: 90 });
          if (this.count % 10 === 0) { this.lead = Math.min(320, this.lead + 60 + 20 * roar); this.say('Mighty roar!', GREAT); this.sfx('boing'); }
        }
        for (const o of obs) {
          if (o.x > this.d + 420) break;
          if (o.k === 'meteor') {
            const dist = o.x - this.d;
            if (dist < 330 && !o.warned) { o.warned = true; o.at = t; }
            if (o.warned && t - o.at > 1.1 && !o.hit) { o.hit = t; this.fx.shake(t, 5); this.sfx('crash'); }
            if (o.hit && t - o.hit < 0.3 && Math.abs(o.x - this.d) < 34 && this.y < 30 && !this.flash) this.hurt(80, 'Meteor!');
            continue;
          }
          if (o.k === 'pit' || this.falling) continue;
          const left = o.x - 14, right = o.x + o.w + 14;
          if (this.d + 12 > o.x && this.d - 12 < o.x + o.w) {
            const bottom = o.k === 'fly' ? o.y : 0, top = o.k === 'fly' ? o.y + o.h : o.h;
            if (!this.flash && this.y < top - 4 && this.y + hh > bottom + 4) { o.k === 'fly' ? this.hurt(70, 'Squawk!') : this.hurt(70, 'Bonk!'); }
          }
          void left; void right;
        }
        // The wall of doom.
        this.lead += (v * (1 - level.wall * (1 + 0.04 * Math.min(1, this.d / level.length))) ) * dt;
        this.lead = Math.min(this.lead, 340);
        if (!this.finished && this.lead <= 0) { this.say('Caught!', BAD); this.sfx('crash'); this.end(false); this.outro = 1.2; }
        this.score = Math.round(this.d / 6 + this.count * 25 + (this.win ? 600 : 0));
        if (!this.finished && this.d >= level.length) { this.score += 0; this.win = true; this.gain(600 + Math.round(clamp(this.lead, 0, 340) * 2), 'Safe!', GREAT); this.sfx('win'); this.end(true); this.outro = 1.4; }
        if (this.finished && this.win) this.d += 120 * dt;
      },
      hurt(amount, text) {
        this.stun = 0.8; this.flash = 1.0; this.lead -= amount * (1 - 0.1 * skin); this.say(text, BAD); this.sfx('hit'); this.fx.shake(this.now, 4);
        this.fx.burst(this.now, DX, GROUND - 24, ['#ffffff', '#f5c542'], { n: 8 });
      },
      draw(c) { scene(c, this, level); },
    });
  },
};

function dino(c, g, y) {
  const duck = g.duck && g.y === 0 && !g.falling, running = g.y === 0 && !g.falling, ph = g.run, blink = g.flash > 0 && Math.floor(g.now * 14) % 2;
  if (blink) return;
  const bob = running ? Math.abs(Math.sin(ph)) * 2.4 : 0, wag = Math.sin(g.now * 10) * (running ? 3.2 : 1.2);
  c.save(); c.translate(DX, y - bob);
  if (g.falling) c.rotate(Math.min(1.2, g.falling * 3));
  const lean = duck ? 0.35 : running ? 0 : clamp(-g.vy / 2200, -0.2, 0.2), skin = '#43a65a';
  c.rotate(lean);
  // Tail, legs, body, head.
  const td = duck ? 4 : 0;
  poly(c, shade(skin, -0.2), [[-6, -26], [-23, -24 + td + wag * 0.4], [-23, -16 + td + wag * 0.4], [-8, -12]]); poly(c, shade(skin, 0.08), [[-6, -26], [-23, -24 + td + wag * 0.4], [-14, -29 + td]]);
  poly(c, shade(skin, -0.28), [[-23, -24 + td + wag * 0.4], [-40, -21 + td + wag], [-23, -16 + td + wag * 0.4]]); poly(c, shade(skin, 0.02), [[-23, -24 + td + wag * 0.4], [-40, -21 + td + wag], [-30, -25 + td + wag * 0.5]]);
  for (const side of [0, Math.PI]) {
    const sw = running ? Math.sin(ph + side) : 0.5 - side / 6, lift = running ? Math.max(0, Math.cos(ph + side)) * 7 : 6;
    const fx = sw * 11, fy = -lift;
    beam(c, shade(skin, -0.25), -2, -16, fx * 0.6 - 3, -8 - lift / 2, 7, 5); beam(c, shade(skin, -0.25), fx * 0.6 - 3, -8 - lift / 2, fx + 3, fy - 1, 5, 4); beam(c, shade(skin, -0.3), fx + 2, fy - 1, fx + 11, fy - 1, 4, 3);
  }
  const bodyY = duck ? -18 : -28;
  gem(c, skin, 0, bodyY, 19, duck ? 11 : 15, { sides: 9 });
  gem(c, '#e8d28a', 4, bodyY + 5, 11, 7, { sides: 7, depth: 0.2 });
  for (let k = 0; k < 3; k++) poly(c, '#2f7a42', [[-12 + k * 9, bodyY - 12 + (duck ? 4 : 0)], [-8 + k * 9, bodyY - 20 + (duck ? 4 : 0)], [-4 + k * 9, bodyY - 12 + (duck ? 4 : 0)]]);
  limb(c, shade(skin, -0.1), 10, bodyY + 3, 15, bodyY + 8 + Math.sin(ph * 2) * 1.5, 19 + Math.sin(ph * 2) * 2, bodyY + 5, 4.4, 3.6, 3);
  const hy = duck ? -22 : -44, hx = duck ? 22 : 14;
  beam(c, skin, 8, bodyY - 4, hx, hy + 6, 11, 10);
  gem(c, skin, hx + 6, hy, 14, 10.5, { sides: 8 }); poly(c, shade(skin, -0.2), [[hx + 4, hy + 4], [hx + 21, hy + 3], [hx + 20, hy + 9], [hx + 5, hy + 10]]);
  for (let k = 0; k < 4; k++) poly(c, '#ffffff', [[hx + 8 + k * 3.4, hy + 4], [hx + 10 + k * 3.4, hy + 4], [hx + 9 + k * 3.4, hy + 7.5]]);
  gem(c, '#ffffff', hx + 7, hy - 3, 3.6, 3.6, { sides: 8, depth: 0 }); gem(c, '#1d2433', hx + 8, hy - 3, 1.9, 1.9, { sides: 6, depth: 0 });
  beam(c, shade(skin, -0.25), 6, bodyY + 2, 12, bodyY + 8, 3.5, 2.5);
  c.restore();
}

function scene(c, g, level) {
  const th = THEMES[level.theme], d = g.d, volc = level.theme === 'volcano' || level.theme === 'ash';
  sky(c, th.top, th.bottom, GROUND);
  if (volc) for (let i = 0; i < 18; i++) { c.fillStyle = `rgba(255,${180 + (i * 13) % 60},120,${0.2 + 0.3 * (((i * 7) + Math.floor(g.now * 3)) % 5) / 5})`; c.fillRect(wrap(i * 61 - d * 0.1, W + 20) - 10, (i * 47) % 300, 3, 3); }
  else gem(c, '#ffe9a0', W - 68, 76, 30, 30, { sides: 12, depth: 0.1 });
  for (let i = 0, n = Math.ceil(W / 190) + 2; i < n; i++) cloud(c, wrap(i * 190 - d * 0.04, n * 190) - 80, 60 + (i % 3) * 38, 0.9 - (i % 3) * 0.2);
  // A volcano in the background.
  if (volc) { const vx = wrap(-d * 0.03, 700) + 120; poly(c, th.far, [[vx - 90, GROUND - 40], [vx - 22, GROUND - 190], [vx + 22, GROUND - 190], [vx + 90, GROUND - 40]]); poly(c, shade(th.far, -0.2), [[vx + 22, GROUND - 190], [vx + 90, GROUND - 40], [vx + 20, GROUND - 40]]); poly(c, '#ff7a3c', [[vx - 22, GROUND - 190], [vx + 22, GROUND - 190], [vx + 8, GROUND - 200], [vx - 8, GROUND - 205]]); }
  ridge(c, th.far, GROUND - 40, 110, d * 0.08, 150, GROUND); ridge(c, th.near, GROUND - 10, 70, d * 0.2, 110, GROUND);
  if (level.theme === 'jungle' || level.theme === 'swamp') for (let i = 0, n = Math.ceil(W / 120) + 2; i < n; i++) pine(c, wrap(i * 120 - d * 0.4, n * 120) - 40, GROUND - 8, 1.1 - (i % 3) * 0.1, i % 2 ? '#3d8a55' : '#4a9a5c');
  // Ground, with gaps for pits.
  c.fillStyle = th.dirt; c.fillRect(0, GROUND, W, H - GROUND);
  for (let px = 0; px < W; px += 12) {
    const wx = d + px - DX; if (pitInRange(g, wx)) continue;
    poly(c, shade(th.grass, ((Math.floor(wx / 12) * 7) % 5 - 2) * 0.03), [[px, GROUND], [px + 12, GROUND], [px + 12, GROUND + 7], [px, GROUND + 7]]);
  }
  for (let i = 0; i < 14; i++) { const x = wrap(i * 43 - d, 600) - 40, y = GROUND + 20 + (i * 37) % 80; poly(c, shade(th.dirt, -0.12), [[x, y], [x + 14, y - 5], [x + 26, y + 1]]); poly(c, shade(th.dirt, 0.1), [[x, y], [x + 26, y + 1], [x + 12, y + 5]]); }
  for (const o of g.obs) {
    const x = DX + o.x - d;
    if (x < -90 || x > W + 80) continue;
    if (o.k === 'pit') { c.fillStyle = '#1d1420'; c.fillRect(x, GROUND, o.w, H - GROUND); poly(c, '#2e2030', [[x, GROUND], [x + o.w, GROUND], [x + o.w - 8, GROUND + 40], [x + 8, GROUND + 40]]); }
    else if (o.k === 'rock') { gem(c, '#8f939b', x + o.w / 2, GROUND - o.h / 2 + 2, o.w / 2 + 3, o.h / 2 + 3, { sides: 6, depth: 0.3 }); shadow(c, x + o.w / 2, GROUND + 2, o.w / 2 + 4, 3, 0.2); }
    else if (o.k === 'log') { poly(c, '#7a4f2e', [[x, GROUND], [x + 6, GROUND - 24], [x + o.w - 6, GROUND - 24], [x + o.w, GROUND]]); poly(c, '#945f38', [[x + 6, GROUND - 24], [x + o.w - 6, GROUND - 24], [x + o.w - 10, GROUND - 14], [x + 10, GROUND - 14]]); gem(c, '#c9955a', x + o.w - 4, GROUND - 12, 6, 12, { sides: 7, depth: 0.1 }); }
    else if (o.k === 'fly') { const by = GROUND - o.y - o.h / 2, fl = Math.sin(g.now * 12 + o.x) * 12; poly(c, '#6a4a7a', [[x + 8, by], [x + 22, by - 4 - fl], [x + 36, by + 2]]); poly(c, '#7d5a8f', [[x + 18, by], [x + 30, by - 8 + fl], [x + 40, by + 1]]); gem(c, '#8a68a0', x + 20, by + 2, 13, 7, { sides: 7 }); poly(c, '#f2b23e', [[x + 2, by + 1], [x + 12, by - 3], [x + 12, by + 4]]); gem(c, '#ffffff', x + 10, by - 2, 2, 2, { sides: 6, depth: 0 }); poly(c, '#6a4a7a', [[x + 34, by], [x + 46, by - 6], [x + 44, by + 4]]); }
    else if (o.k === 'meteor' && o.warned) {
      const since = g.now - o.at, u = clamp(since / 1.1, 0, 1);
      if (!o.hit) { c.globalAlpha = 0.35 + 0.3 * Math.sin(g.now * 20); c.fillStyle = '#e8412b'; c.beginPath(); c.ellipse(x, GROUND + 4, 30, 6, 0, 0, 7); c.fill(); c.globalAlpha = 1; const my = -40 + u * (GROUND + 30), mx = x - (1 - u) * 90; poly(c, '#ffb04a', [[mx + 22, my - 38], [mx - 4, my + 2], [mx + 8, my + 4]]); gem(c, '#5a3a32', mx, my, 13, 13, { sides: 7, depth: 0.3 }); gem(c, '#ff7a3c', mx - 3, my - 3, 5, 5, { sides: 6, depth: 0.1 }); }
      else if (g.now - o.hit < 0.35) { const e = (g.now - o.hit) / 0.35; c.globalAlpha = 1 - e; gem(c, '#ffb04a', x, GROUND - 14, 20 + e * 34, 16 + e * 22, { sides: 9, depth: 0.2 }); gem(c, '#fff2b0', x, GROUND - 14, 10 + e * 16, 8 + e * 10, { sides: 8, depth: 0.1 }); c.globalAlpha = 1; }
    }
  }
  for (const e of g.eggs) { const x = DX + e.x - d; if (e.got || x < -20 || x > W + 20) continue; const y = GROUND - e.y - 8 + Math.sin(g.now * 4 + e.x) * 2; gem(c, '#fff4cf', x, y, 6, 8, { sides: 8, depth: 0.25 }); poly(c, '#7fd0b0', [[x - 3, y - 2], [x + 2, y - 4], [x + 4, y + 1]]); }
  const feet = GROUND - g.y;
  shadow(c, DX, GROUND + 3, clamp(26 - g.y / 8, 8, 26));
  dino(c, g, g.falling ? GROUND + (g.y < 0 ? -g.y * 0.3 : 0) : feet);
  // The wall of doom: fire and smoke on the left edge.
  const wx = DX - g.lead;
  if (wx > -140) {
    const x0 = wx;
    c.fillStyle = '#7a1f1a'; c.fillRect(0, 0, Math.max(0, x0 - 10), H);
    for (let k = -1; k < 14; k++) {
      const y = k * 42, jig = Math.sin(g.now * 6 + k * 1.7) * 9, nx = x0 + jig + (k % 2 ? 10 : -6);
      poly(c, '#d4351f', [[nx - 120, y], [nx - 20, y], [nx + 6, y + 21], [nx - 20, y + 42], [nx - 120, y + 42]]);
      poly(c, '#f07a2a', [[nx - 50, y + 6], [nx - 12, y + 6], [nx + 2, y + 21], [nx - 12, y + 36], [nx - 50, y + 36]]);
      poly(c, '#ffd45c', [[nx - 24, y + 12], [nx - 8, y + 14], [nx - 6, y + 21], [nx - 10, y + 28], [nx - 24, y + 30]]);
    }
    c.fillStyle = 'rgba(40,20,20,.35)'; c.fillRect(0, 0, W, 0);
    if (g.lead < 110) { c.globalAlpha = (110 - g.lead) / 220 + 0.1 * Math.sin(g.now * 14); c.fillStyle = '#e8412b'; c.fillRect(0, 0, W, H); c.globalAlpha = 1; words(c, 'Run!', W / 2, 150, 36, '#fffaf0', '#7a1f1a'); }
  }
  c.fillStyle = 'rgba(29,27,22,.55)'; c.fillRect(20, 8, W - 40, 6); c.fillStyle = '#f5c542'; c.fillRect(20, 8, (W - 40) * clamp(g.d / level.length, 0, 1), 6);
  halves(c, g.now, 'HOLD: DUCK', 'TAP: JUMP', g.ptr < 0, g.jumpHeld);
}
function pitInRange(g, wx) { for (const o of g.obs) { if (o.k === 'pit' && wx >= o.x && wx < o.x + o.w) return true; if (o.x > wx + 20) break; } return false; }
