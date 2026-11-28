// Monster Smash: drive a big truck over car rows and off ramps. Crush, fly, flip, and cross the finish line.
import { shade, poly, gem, beam, gradient, sky, ridge, cloud, shadow, words } from '../lowpoly.js';
import { W, H, base, clamp, lerp, wrap, random, GOOD, BAD, GREAT } from '../kit.js';

const S = 0.8, GROUND = 430, GRAV = 900, SCREEN_X = 110;
const R = 13, WB = 27, AXLE = 11, INERTIA = 2100, CAR_W = 52, CAR_H = 22, FLAT = 7;
const smooth = u => { const v = clamp(u, 0, 1); return v * v * (3 - 2 * v); };

const PALETTES = {
  yard: { top: '#8fcbe8', bottom: '#fde7c4', far: '#b9a58f', near: '#9c7e62', dirt: '#a8794b', grass: '#6aa14f' },
  desert: { top: '#f5b36b', bottom: '#fde3b0', far: '#e49a6c', near: '#c9785a', dirt: '#d9a064', grass: '#c8b05a' },
  quarry: { top: '#9fb4c6', bottom: '#e1e8ee', far: '#8fa1b3', near: '#6f8195', dirt: '#8a7f78', grass: '#7d9a6e' },
  canyon: { top: '#e98a64', bottom: '#fbd5a0', far: '#c4624a', near: '#9e4a3b', dirt: '#b5654a', grass: '#b08d4e' },
  stadium: { top: '#1f2547', bottom: '#4b4f87', far: '#343a6b', near: '#2a2f58', dirt: '#6a4a38', grass: '#4f8f5a' },
};

export default {
  id: 'monster', title: 'Monster Smash', tag: 'Action', color: '#c8412b', deep: true, tapKey: false,
  blurb: 'Crush cars, launch off ramps and land backflips in a huge truck. Spend gems to upgrade it.',
  how: 'Hold the right side to drive and tilt back in the air. Hold the left side to brake and tilt forward.',
  keys: 'Right arrow or D to drive, left arrow or A to brake. Do not land on the roof.',
  levels: [
    { name: 'Junkyard Jam', length: 6000, seconds: 80, pal: 'yard', jump: 0.2, row: 0.55, rampH: 30, rowMax: 4, stars: [1800, 3600, 5400] },
    { name: 'Dirt Derby', length: 8000, seconds: 90, pal: 'desert', jump: 0.3, row: 0.5, rampH: 48, rowMax: 5, stars: [3000, 6000, 9000] },
    { name: 'Quarry Crush', length: 10000, seconds: 100, pal: 'quarry', jump: 0.35, row: 0.45, rampH: 60, rowMax: 6, stars: [3000, 6000, 9000] },
    { name: 'Canyon Run', length: 12000, seconds: 110, pal: 'canyon', jump: 0.4, row: 0.4, rampH: 72, rowMax: 7, stars: [3500, 7000, 10500] },
    { name: 'Stadium Showdown', length: 14000, seconds: 120, pal: 'stadium', jump: 0.45, row: 0.4, rampH: 84, rowMax: 8, stars: [4800, 9600, 14400] },
  ],
  upgrades: [
    { id: 'engine', name: 'Engine', desc: 'More power and a higher top speed.', max: 5, cost: l => [30, 60, 100, 160, 240][l] },
    { id: 'tires', name: 'Big tires', desc: 'More grip on dirt and steep ramps.', max: 5, cost: l => [25, 50, 90, 140, 200][l] },
    { id: 'shocks', name: 'Shocks', desc: 'Softer landings and less bottoming out.', max: 5, cost: l => [25, 50, 90, 140, 200][l] },
  ],
  make(level, rand, up = {}) {
    const eng = up.engine ?? 0, tir = up.tires ?? 0, shk = up.shocks ?? 0;
    const power = 560 * (1 + 0.12 * eng), mu = 1.15 * (1 + 0.07 * tir), kS = 62, cS = 7 + 1.4 * shk, cap = 13 + 2.5 * shk;
    // ---- The course: ramps, hills, and rows of cars, laid out from the seed.
    const feats = [], cars = [], carColors = ['#e8604c', '#f5c542', '#4fa3d9', '#7ac27a', '#b47ad9', '#f08a3c', '#eaeaea'];
    const addRow = (x0, n) => { for (let k = 0; k < n; k++) cars.push({ x: x0 + k * (CAR_W + 6), color: carColors[Math.floor(rand() * carColors.length)], crushed: -1, kind: Math.floor(rand() * 3) }); return x0 + n * (CAR_W + 6); };
    let x = 520;
    while (x < level.length - 500) {
      const roll = rand();
      if (roll < level.jump) {
        const h = 24 + rand() * level.rampH, len = h * 3.4, span = len + 26 + h * 1.15;
        feats.push({ k: 'ramp', x, len, h, span });
        const n = 2 + Math.floor(rand() * 3 + level.rowMax / 3);
        x = addRow(x + span + 14, n) + 160 + rand() * 120;
      } else if (roll < level.jump + level.row) x = addRow(x, 2 + Math.floor(rand() * (level.rowMax - 1))) + 200 + rand() * 160;
      else { const h = 18 + rand() * 30, w = 150 + rand() * 90; feats.push({ k: 'hill', x, len: w, h }); x += w + 220 + rand() * 120; }
    }
    const terrain = px => {
      let h = 0;
      for (const f of feats) {
        const d = px - f.x;
        if (d < 0 || d > (f.span ?? f.len)) continue;
        if (f.k === 'ramp') h += d <= f.len ? f.h * d / f.len : d <= f.len + 26 ? f.h : f.h * (1 - (d - f.len - 26) / (f.h * 1.15));
        else h += f.h * Math.sin(Math.PI * d / f.len) ** 2;
      }
      return GROUND - h;
    };
    // Height of the cars at a point. Physics sees a car flat the moment it is crushed; drawing eases it down.
    const carH = (px, now, drawing) => {
      let h = 0;
      for (const car of cars) {
        const dx = Math.abs(px - car.x);
        if (dx > CAR_W / 2 + 8) continue;
        const ch = car.crushed < 0 ? CAR_H : drawing ? FLAT + (CAR_H - FLAT) * Math.max(0, 1 - (now - car.crushed) / 0.18) : FLAT;
        h = Math.max(h, ch * smooth((CAR_W / 2 + 7 - dx) / 12));
      }
      return h;
    };
    const g = base({
      level, feats, cars, terrain, carH,
      x: 0, y: GROUND - 40, vx: 0, vy: 0, a: 0, w: 0, wheelSpin: 0, camY: -90, pedal: 0, ptr: 0, comp: [0, 0],
      air: 0, rot: 0, combo: 0, comboAt: -9, crushed: 0, flips: 0, crashed: false, contact: [0, 0], push: 0, lives: 3, safe: 0, anchorX: 0, anchorT: 0,
      ground(px) { return terrain(px) - carH(px, this.now); },
      pct() { return Math.round(100 * clamp(this.x / level.length, 0, 1)); },
      hud() { return `${this.pct()}%  Lives ${this.lives}`; },
      down(px) { this.ptr = px > W / 2 ? 1 : -1; },
      move(px) { this.ptr = px > W / 2 ? 1 : -1; },
      up() { this.ptr = 0; },
      lock() { this.gems = Math.floor(this.score / 70) + (this.win ? 15 : 0); },
      update(dt, t) {
        const k = this.keys;
        this.pedal = this.ptr || ((k.has('ArrowRight') || k.has('KeyD') || k.has('Space') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0));
        const ca = Math.cos(this.a), sa = Math.sin(this.a);
        let ax = 0, ay = GRAV, torque = 0, touching = 0;
        const speed = Math.hypot(this.vx, this.vy);
        ax -= 0.0034 * speed * this.vx; ay -= 0.0034 * speed * this.vy;
        // Wheels: springs against the ground, with drive and brake along the slope.
        [-1, 1].forEach((side, wi) => {
          const lx = side * WB, ly = AXLE, rx = lx * ca - ly * sa, ry = lx * sa + ly * ca, wx = this.x + rx, wy = this.y + ry;
          const gy = this.ground(wx), pen = wy + R - gy;
          this.comp[wi] = 0; this.contact[wi] = pen > 0 ? 1 : 0;
          if (pen <= 0) return;
          touching++;
          const slope = (this.ground(wx + 5) - this.ground(wx - 5)) / 10, nl = Math.hypot(slope, 1), nx = slope / nl, ny = -1 / nl, tx = 1 / nl, ty = slope / nl;
          const wvx = this.vx - this.w * ry, wvy = this.vy + this.w * rx, vn = wvx * nx + wvy * ny, vt = wvx * tx + wvy * ty;
          let fn = kS * pen - cS * vn + (pen > cap ? 8 * kS * (pen - cap) : 0);
          fn = Math.max(0, fn);
          let ft;
          if (this.pedal > 0) ft = power / 2;
          else if (this.pedal < 0) ft = -clamp(vt * 4, -260, 260) - (vt < 10 ? 120 : 0);
          else ft = -clamp(vt * 0.8, -60, 60);
          ft = clamp(ft, -mu * fn, mu * fn);
          const fx = fn * nx + ft * tx, fy = fn * ny + ft * ty;
          ax += fx; ay += fy; torque += rx * fy - ry * fx;
          this.comp[wi] = Math.min(pen, cap + 4);
        });
        // Cars go flat under a moving wheel, before it can climb their side.
        for (const sd of [-1, 1]) {
          const rx = sd * WB * ca - AXLE * sa, ry = sd * WB * sa + AXLE * ca, wx = this.x + rx, wy = this.y + ry;
          for (const car of cars) {
            if (car.crushed >= 0 || Math.abs(wx - car.x) > CAR_W / 2 + R) continue;
            if (wy + R > terrain(car.x) - CAR_H + 3 && (speed > 60 || this.push > 0.3)) this.smash(car, wx, wy);
          }
        }
        // Body points: belly scrapes, roof means a rollover.
        for (const [lx, ly, roof] of [[-38, 4, 0], [38, 4, 0], [-20, -24, 1], [22, -24, 1]]) {
          const px = this.x + lx * ca - ly * sa, py = this.y + lx * sa + ly * ca, pen = py - this.ground(px) + (roof ? 0 : 2);
          if (pen <= 0) continue;
          if (roof && Math.abs(this.a) > 1.5 && this.safe <= 0) { this.crash(); continue; }
          const slope = (this.ground(px + 5) - this.ground(px - 5)) / 10, nl = Math.hypot(slope, 1), nx = slope / nl, ny = -1 / nl;
          const rx = px - this.x, ry = py - this.y, vn = (this.vx - this.w * ry) * nx + (this.vy + this.w * rx) * ny;
          const fn = Math.max(0, 500 * pen - 30 * vn);
          ax += fn * nx - this.vx * 0.5; ay += fn * ny; torque += rx * fn * ny - ry * fn * nx;
        }
        // Blocked by a car at low speed? Pushing counts toward crushing it.
        this.push = this.pedal > 0 && Math.abs(this.vx) < 40 && touching ? this.push + dt : 0;
        this.safe -= dt;
        if (!touching) {
          if (!this.pedal && this.air > 0.25) this.w += -this.a * 3 * dt - this.w * 1.2 * dt; // gentle self-righting when you let go
          this.w -= this.pedal * 15 * dt; this.w = clamp(this.w, -8, 8); this.w *= 1 - 0.25 * dt;
          this.air += dt; this.rot += this.w * dt;
        } else {
          if (this.air > 0.35) this.land();
          this.air = 0; this.rot = 0; this.w *= 1 - 1.5 * dt;
        }
        this.vx += ax * dt; this.vy += ay * dt; this.w += torque / INERTIA * dt;
        this.x += this.vx * dt; this.y += this.vy * dt; this.a += this.w * dt;
        if (this.a > Math.PI) this.a -= 2 * Math.PI; if (this.a < -Math.PI) this.a += 2 * Math.PI;
        this.wheelSpin += this.vx / R * dt;
        if (this.x < 40) { this.x = 40; this.vx = Math.max(0, this.vx); }
        if (this.x >= level.length && !this.finished) { this.gain(500 + Math.round(Math.max(0, level.seconds - t) * 8), 'Finish!', GREAT); this.sfx('win'); this.end(true); this.outro = 1.4; }
        // Camera keeps the truck in the lower middle of the screen.
        const want = clamp(this.y - 400, -520, 0);
        this.camY += (want - this.camY) * Math.min(1, dt * 3);
        if (t - this.comboAt > 1.4) this.combo = 0;
        // Stuck for a couple of seconds? A tow truck sets you back on your wheels.
        if (Math.abs(this.x - this.anchorX) > 30 || !this.pedal) { this.anchorX = this.x; this.anchorT = t; }
        else if (t - this.anchorT > 3) { this.anchorT = t; this.say('Tow truck!', GREAT); this.respawn(120, 70); }
        if (this.vx > 90 && touching && this.now % 0.3 < dt) this.sfx('engine');
      },
      smash(car, wx, wy) {
        car.crushed = this.now; this.crushed++;
        this.combo = Math.min(5, this.combo + 1); this.comboAt = this.now;
        this.gain(50 * this.combo, this.combo > 1 ? `Crush x${this.combo}!` : 'Crunch!', this.combo > 2 ? GREAT : GOOD);
        this.sfx('crash'); this.fx.shake(this.now, 3 + this.combo);
        this.fx.burst(this.now, (wx - this.camX()) * S, (wy - this.camY) * S, [car.color, '#ffffff', '#4a4a52', '#f5c542'], { n: 12, speed: 160 });
      },
      land() {
        const flips = Math.floor(Math.abs(this.rot) / (2 * Math.PI) + 0.2), upright = Math.abs(this.a) < 1;
        if (flips >= 1 && upright) { this.flips += flips; this.gain(500 * flips, `${this.rot < 0 ? 'Backflip' : 'Frontflip'}${flips > 1 ? ` x${flips}` : ''}!`, GREAT); this.sfx('win'); this.fx.burst(this.now, SCREEN_X, 300, ['#f5c542', '#ffffff', '#c8412b'], { n: 18 }); }
        else if (this.air > 0.9) { this.gain(Math.round((this.air - 0.8) * 120), 'Big air!', GREAT); this.sfx('thud'); }
        else this.sfx('thud');
      },
      crash() {
        if (this.finished) return;
        this.say('Rolled over!', BAD); this.sfx('crash'); this.fx.shake(this.now, 9);
        this.fx.burst(this.now, SCREEN_X, 330, ['#f5c542', '#e8604c', '#4a4a52', '#ffffff'], { n: 26, speed: 240 });
        this.lives--; this.combo = 0;
        if (this.lives <= 0) { this.crashed = true; this.end(false); this.outro = 1.3; } else this.respawn(160, 0);
      },
      // Back on all four wheels a little further on, with a moment of safety.
      respawn(speed, skip) {
        this.x += skip; this.y = this.ground(this.x) - 50; this.a = 0; this.w = 0; this.vx = speed; this.vy = 0; this.safe = 1.5; this.air = 0; this.rot = 0;
      },
      camX() { return this.x - SCREEN_X / S; },
      draw(c) { scene(c, this, level); },
    });
    return g;
  },
};

function carPic(c, car, h, x, y) {
  const flat = h < 12, col = car.color;
  if (flat) { poly(c, shade(col, -0.35), [[x - 26, y], [x + 26, y], [x + 24, y - 6], [x - 24, y - 5]]); poly(c, shade(col, -0.1), [[x - 20, y - 3], [x + 14, y - 5], [x + 20, y - 1]]); return; }
  poly(c, shade(col, -0.25), [[x - 26, y - 4], [x + 26, y - 4], [x + 26, y], [x - 26, y]]);
  poly(c, col, [[x - 26, y - 4], [x + 26, y - 4], [x + 24, y - 12], [x - 24, y - 12]]);
  poly(c, shade(col, 0.2), [[x - 26, y - 4], [x + 26, y - 4], [x + 24, y - 12], [x - 24, y - 12]].slice(0, 3));
  poly(c, shade(col, -0.1), [[x - 12, y - 12], [x - 6, y - 21], [x + 10, y - 21], [x + 17, y - 12]]);
  poly(c, '#bfe3f5', [[x - 9, y - 13], [x - 5, y - 19], [x + 1, y - 19], [x + 1, y - 13]]); poly(c, '#9cc9e0', [[x + 3, y - 13], [x + 3, y - 19], [x + 9, y - 19], [x + 14, y - 13]]);
  for (const wx of [-15, 15]) { gem(c, '#25262e', x + wx, y - 3, 6.5, 6.5, { sides: 8, depth: 0.1 }); gem(c, '#aeb4c0', x + wx, y - 3, 3, 3, { sides: 6, depth: 0 }); }
  poly(c, '#ffe9a0', [[x + 24, y - 10], [x + 26, y - 8], [x + 24, y - 6]]);
}

function truckPic(c, g, x, y) {
  c.save(); c.translate(x, y); c.rotate(g.a);
  const bodyCol = '#c8412b';
  for (const [wi, side] of [[0, -1], [1, 1]]) {
    const wy = AXLE - Math.min(10, g.comp[wi]) * 0.6 - 1;
    beam(c, '#3a4256', side * WB, -2, side * WB, wy, 5, 5);
  }
  poly(c, '#2b3347', [[-42, -4], [42, -4], [46, 6], [-46, 6]]);
  poly(c, bodyCol, [[-44, -20], [44, -20], [48, -3], [-48, -3]]); poly(c, '#e0644d', [[-44, -20], [44, -20], [41, -14], [-41, -14]]); poly(c, '#9c3322', [[40, -20], [44, -20], [48, -3], [43, -3]]);
  poly(c, '#b83a26', [[-14, -20], [-6, -35], [24, -35], [33, -20]]); poly(c, '#9c3322', [[24, -35], [33, -20], [28, -20]]);
  poly(c, '#bfe3f5', [[-8, -22], [-3, -32], [7, -32], [7, -22]]); poly(c, '#9cc9e0', [[10, -22], [10, -32], [22, -32], [27, -22]]);
  poly(c, '#f5c542', [[-40, -12], [-14, -12], [-20, -7], [-44, -7]]); poly(c, '#f08a3c', [[-30, -12], [-14, -12], [-20, -7], [-34, -7]]);
  poly(c, '#1d2433', [[44, -17], [48, -3], [44, -3]]); poly(c, '#ffe9a0', [[40, -18], [46, -17], [44, -12], [39, -13]]);
  beam(c, '#8a93a3', -34, -22, -34, -34, 3, 3); beam(c, '#8a93a3', -28, -22, -28, -36, 3, 3);
  for (const [wi, side] of [[0, -1], [1, 1]]) {
    const wy = AXLE - Math.min(10, g.comp[wi]) * 0.6 - 1;
    c.save(); c.translate(side * WB, wy); c.rotate(g.wheelSpin);
    gem(c, '#23252d', 0, 0, R + 1, R + 1, { sides: 10, depth: 0.12, turn: 0.2 }); gem(c, '#3a3d4a', 0, 0, R - 3, R - 3, { sides: 10, depth: 0.1 });
    gem(c, '#b9c0cc', 0, 0, 6, 6, { sides: 6, depth: 0.2 }); poly(c, '#e8604c', [[0, -R + 3], [2.5, -4], [-2.5, -4]]);
    c.restore();
  }
  c.restore();
}

function scene(c, g, level) {
  const pal = PALETTES[level.pal], camX = g.camX(), camY = g.camY;
  sky(c, pal.top, pal.bottom, 400);
  if (level.pal === 'stadium') for (let i = 0; i < 24; i++) { c.fillStyle = `rgba(255,255,255,${0.3 + 0.5 * ((i * 7) % 5) / 5})`; c.fillRect((i * 97) % 360, (i * 53) % 200, 2, 2); }
  else gem(c, '#ffd77a', 290, 80 - camY * 0.04, 30, 30, { sides: 12, depth: 0.1 });
  for (let i = 0; i < 3; i++) cloud(c, wrap(i * 200 - camX * 0.05, 520) - 80, 70 + i * 40 - camY * 0.03, 1 - i * 0.2);
  const lift = -camY * S * 0.35;
  c.save(); c.translate(0, lift);
  ridge(c, pal.far, 360, 130, camX * 0.05, 150, 800); ridge(c, pal.near, 396, 90, camX * 0.12, 120, 800);
  c.restore();
  c.save(); c.scale(S, S); c.translate(-camX, -camY);
  const x0 = Math.floor(camX / 14) * 14 - 14, x1 = camX + W / S + 28, bottom = camY + H / S + 20;
  for (let px = x0, k = Math.floor(x0 / 14); px < x1; px += 14, k++) {
    const a = g.terrain(px), b = g.terrain(px + 14), j = ((k * 7) % 5 - 2) * 0.025;
    poly(c, shade(pal.dirt, j - 0.02), [[px, a], [px + 14, b], [px + 14, bottom], [px, bottom]]);
    poly(c, shade(pal.dirt, j - 0.14), [[px, a + 30 + (k % 3) * 14], [px + 14, b + 22 + (k % 4) * 10], [px + 14, bottom], [px, bottom]]);
    poly(c, shade(pal.grass, j), [[px, a], [px + 14, b], [px + 14, b + 7], [px, a + 7]]);
  }
  // Finish arch.
  const fx = level.length;
  if (fx > camX - 80 && fx < camX + W / S + 80) {
    const gy = g.terrain(fx);
    beam(c, '#e8e8ee', fx - 40, gy, fx - 40, gy - 110, 8, 7); beam(c, '#e8e8ee', fx + 40, gy, fx + 40, gy - 110, 8, 7);
    for (let i = 0; i < 8; i++) for (let r = 0; r < 2; r++) poly(c, (i + r) % 2 ? '#1d1b16' : '#ffffff', [[fx - 44 + i * 11, gy - 124 + r * 11], [fx - 33 + i * 11, gy - 124 + r * 11], [fx - 33 + i * 11, gy - 113 + r * 11], [fx - 44 + i * 11, gy - 113 + r * 11]]);
  }
  for (const car of g.cars) if (car.x > camX - 60 && car.x < camX + W / S + 60) carPic(c, car, car.crushed < 0 ? 20 : (g.now - car.crushed < 0.18 ? 14 : 5), car.x, g.terrain(car.x));
  shadow(c, g.x, g.ground(g.x) + 2, 34, 5, 0.18);
  if (g.safe <= 0 || Math.floor(g.now * 12) % 2) truckPic(c, g, g.x, g.y);
  c.restore();
  // Progress bar and pedals.
  c.fillStyle = 'rgba(29,27,22,.55)'; c.fillRect(20, 8, W - 40, 6);
  c.fillStyle = '#f5c542'; c.fillRect(20, 8, (W - 40) * clamp(g.x / level.length, 0, 1), 6);
  poly(c, '#ffffff', [[W - 24, 4], [W - 18, 7], [W - 24, 10]]);
  const pedal = (x, label, on) => { c.globalAlpha = on ? 0.9 : 0.35; poly(c, on ? '#f5c542' : '#1d1b16', [[x, 478], [x + 96, 478], [x + 96, 512], [x, 512]]); c.globalAlpha = 1; words(c, label, x + 48, 502, 16, '#fffaf0'); };
  if (g.now < 8 || g.pedal) { pedal(10, 'BRAKE', g.pedal < 0); pedal(W - 106, 'GAS', g.pedal > 0); }
}
