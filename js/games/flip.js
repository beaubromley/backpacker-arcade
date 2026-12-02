// Flip Zone: bounce on a trampoline, build height with well-timed pumps, then tuck into backflips and stick the landing.
import { shade, poly, gem, beam, limb, gradient, sky, cloud, shadow, words, pine } from '../lowpoly.js';
import { W, H, base, clamp, wrap, GOOD, BAD, GREAT } from '../kit.js';
import { halves } from '../halves.js';

const MAT_Y = 410, GRAV = 1500;
let CX = 180; // the trampoline sits in the middle of the board
// The mat holds you for MAT seconds. Bend your legs as you land and let go just past the bottom (SWEET) to be thrown higher.
const MAT = 0.28, SWEET = 0.56;
const TAU = Math.PI * 2;
const norm = a => { const n = ((a + Math.PI) % TAU + TAU) % TAU - Math.PI; return n; };
const SETS = {
  yard: { top: '#8fd0f0', bottom: '#eaf7e0', ground: '#6aa14f', far: '#9fc9a8', crowd: false },
  gym: { top: '#d9c8a0', bottom: '#f1e5c4', ground: '#c98a4a', far: '#c8b48a', crowd: true },
  beach: { top: '#6fc4ee', bottom: '#fdeec8', ground: '#efd49a', far: '#7fbfd0', crowd: false },
  tent: { top: '#8a3a4a', bottom: '#d9784a', ground: '#9a6a3a', far: '#7a3040', crowd: true },
  arena: { top: '#1f2547', bottom: '#59609a', ground: '#4a5fa0', far: '#343a6b', crowd: true },
};

export default {
  id: 'flip', title: 'Flip Zone', tag: 'Sports', color: '#e0508a', deep: true, wide: true, tapKey: false,
  blurb: 'Pump the trampoline for height, tuck into backflips, and stick every landing for the judges.',
  how: 'Left thumb: hold to bend your legs any time in the air, then let go in the green on the bar, just after you land, to jump higher. Right thumb: hold in the air to flip, let go to land.',
  keys: 'Hold space to bend your knees as you land, let go just after the bounce. Hold right arrow or X in the air to flip.',
  levels: [
    { name: 'Backyard Bounce', set: 'yard', vmax: 780, window: 0.24, decay: 0.93, seconds: 60, stars: [600, 1800, 3800] },
    { name: 'School Gym', set: 'gym', vmax: 850, window: 0.21, decay: 0.92, seconds: 60, stars: [1100, 3300, 7000] },
    { name: 'Beach Party', set: 'beach', vmax: 920, window: 0.18, decay: 0.91, seconds: 60, stars: [2000, 6000, 13000] },
    { name: 'Circus Tent', set: 'tent', vmax: 980, window: 0.15, decay: 0.9, seconds: 60, stars: [2800, 8500, 19000] },
    { name: 'Olympic Arena', set: 'arena', vmax: 1040, window: 0.13, decay: 0.89, seconds: 60, stars: [3300, 10000, 22000] },
  ],
  upgrades: [
    { id: 'legs', name: 'Springy legs', desc: 'A stronger push off the mat, so every bounce goes higher.', max: 5, cost: l => [25, 50, 90, 140, 200][l] },
    { id: 'spin', name: 'Fast spin', desc: 'Tuck tighter and rotate faster, for more flips in the air.', max: 5, cost: l => [25, 50, 90, 140, 200][l] },
  ],
  make(level, rand, up = {}) {
    const legs = up.legs ?? 0, spinUp = up.spin ?? 0;
    return base({
      level, h: 0, vy: 570, vin: 570, crouchS: 0, stretch: 0, xo: 0, landX: 0, landAt: -9, perfectAt: -9, a: 0, w: 0, onMat: true, matT: 0, dip: 0, bend: false, bendIds: new Set(), bendAt: -9, letGoAt: -9, touchAt: -9, holding: false, ptrs: new Set(), flipPtr: null, jump: 0, rot: 0, apex: 0, combo: 0, fall: 0, stuck: 0, flips: 0, card: null, cardAt: -9, wobble: 0, pumpAt: -9, crowd: 0,
      hud() { return `Jumps ${this.jump}`; },
      down(x, y, id) {
        if (x < W / 2) this.bendDown(id);
        else { this.ptrs.add(id); this.holding = true; }
      },
      up(x, y, from, id) { if (from.x < W / 2) this.bendUp(id); else { this.ptrs.delete(id); if (!this.ptrs.size) this.holding = false; } },
      key(code, on) {
        if (code === 'Space') on ? this.bendDown('key') : this.bendUp('key');
        if (['ArrowRight', 'KeyX', 'KeyD', 'ArrowUp'].includes(code)) this.keyHold = on;
      },
      // Holding bends the legs; letting go straightens them. When you let go decides how high the mat throws you.
      bendDown(id) { this.bendIds.add(id); if (!this.bend) { this.bend = true; this.bendAt = this.now; } },
      bendUp(id) { this.bendIds.delete(id); if (!this.bendIds.size && this.bend) { this.bend = false; this.letGoAt = this.now; } },
      lock() { this.gems = Math.floor(this.score / 150); },
      update(dt, t) {
        const flip = this.holding || this.keys.has('ArrowRight') || this.keys.has('KeyX') || this.keys.has('KeyD') || this.keys.has('ArrowUp');
        this.crowd = Math.max(0, this.crowd - dt);
        // Legs: bent while you hold, straight when you let go, and stretched out just after the push.
        const crouchT = this.fall ? 0 : this.bend ? (this.onMat ? 1 : 0.65) : 0;
        this.crouchS += (crouchT - this.crouchS) * Math.min(1, dt * (this.onMat ? 22 : 12));
        this.stretch = Math.max(0, this.stretch - dt * 4.5);
        this.tuckAmt = (this.tuckAmt ?? 0) + (((flip && !this.onMat && this.h > 12) ? 1 : 0) - (this.tuckAmt ?? 0)) * Math.min(1, dt * 13);
        if (this.fall > 0) { // wiped out: a moment on the mat
          this.fall -= dt; this.dip = Math.max(0, this.dip - 40 * dt);
          if (this.fall <= 0) { this.fall = 0; this.vy = 540; this.onMat = false; this.h = 1; this.a = 0; this.w = 0; this.rot = 0; this.apex = 0; }
          return;
        }
        if (this.onMat) {
          // On the mat: it sags, then throws you back up.
          this.xo += (0 - this.xo) * Math.min(1, dt * 8);
          this.matT += dt; this.dip = Math.sin(clamp(this.matT / MAT, 0, 1) * Math.PI) * 22 * clamp(this.vin / 700, 0.4, 1.4) * (this.bend ? 1.15 : 0.9);
          if (this.matT >= MAT) this.launch();
          return;
        }
        // In the air.
        this.vy -= GRAV * dt; this.h += this.vy * dt; this.apex = Math.max(this.apex, this.h);
        if (flip && this.h > 12) this.w = Math.min(10.5 * (1 + 0.1 * spinUp), this.w + 46 * (1 + 0.1 * spinUp) * dt); else this.w *= 1 - Math.min(1, 7 * dt);
        this.a += this.w * dt; this.rot += this.w * dt;
        // Not tucked: the body settles back to feet-down by itself (not instantly), so a plain bounce lands straight up and down.
        if (!flip) this.a += (Math.round(this.a / TAU) * TAU - this.a) * (1 - Math.exp(-2.8 * dt));
        this.dip = Math.max(0, this.dip - 60 * dt);
        if (this.h <= 0 && this.vy < 0) this.land(t);
      },
      land(t) {
        this.h = 0; this.vin = -this.vy; this.onMat = true; this.matT = 0; this.touchAt = t; this.sfx('bounce');
        this.jump++;
        const n = Math.abs(norm(this.a)), spins = Math.round(Math.abs(this.rot) / TAU), flipped = Math.abs(this.rot) > TAU * 0.8;
        let quality = n < 0.38 ? 3 : n < 0.75 ? 2 : n < 1.25 ? 1 : 0, text;
        if (quality === 0) { this.wipe(); return; }
        // Land crooked and you land off to the side. Land dead straight and you get a bonus.
        this.xo = clamp(norm(this.a) * 40, -48, 48); this.landX = this.xo; this.landAt = t;
        const perfect = n < 0.14 && flipped, bonus = perfect ? 150 + 120 * spins : 0; // a perfect landing only counts after a flip, not for bouncing straight up and down
        if (perfect) { this.perfectAt = t; this.score += bonus; this.sfx('coin'); }
        if (flipped) {
          const mult = [0, 0.3, 0.7, 1][quality], combo = quality === 3 ? Math.min(3, this.combo + 1) : 0, pts = Math.round(spins * spins * 450 * mult * (1 + 0.5 * (this.combo)) + this.apex / 10 * 3); // each extra flip makes every flip count for more: a double is worth 4 singles, a triple 9
          this.combo = combo; this.flips += spins; this.score += pts;
          text = quality === 3 ? (spins > 2 ? `Triple flip stuck! +${pts}` : spins > 1 ? `Double flip stuck! +${pts}` : `Stuck it! +${pts}`) : quality === 2 ? `Nice landing +${pts}` : `Sloppy +${pts}`;
          if (bonus) text += `  PERFECT +${bonus}`;
          this.card = { text, q: quality }; this.cardAt = t; this.crowd = quality === 3 ? 1.2 : 0.5;
          this.say(text, quality === 3 ? GREAT : quality === 2 ? GOOD : BAD);
          this.sfx(quality === 3 ? 'win' : 'ding'); if (quality === 3) this.fx.burst(t, CX, MAT_Y - 30, ['#f5c542', '#ffffff', '#e0508a'], { n: 18, speed: 200 });
        } else { this.score += Math.max(0, Math.round((this.apex - 160) / 8)); this.combo = quality === 3 ? this.combo : 0; }
        this.a = norm(this.a); this.w = 0; this.rot = 0; this.apex = 0;
        if (quality === 1) this.vin *= 0.8;
      },
      wipe() {
        this.combo = 0; this.score = Math.max(0, this.score - 100); this.fall = 0.9; this.onMat = true; this.matT = 0; this.vin = 540;
        this.say('Wipeout! -100', BAD); this.sfx('thud'); this.fx.shake(this.now, 6); this.card = { text: 'Wipeout!', q: 0 }; this.cardAt = this.now;
      },
      launch() {
        // Bend as you land, then let go just after the bottom of the bounce: the later the legs push, the bigger the kick.
        const win = level.window, rel = this.letGoAt - this.touchAt, bent = this.bendAt <= this.touchAt + 0.09;
        let v = this.vin * level.decay;
        if (this.bend && bent) this.say('Let go sooner!', BAD);
        else if (bent && this.letGoAt > this.touchAt && rel < MAT + 0.05) {
          const off = Math.abs(rel - MAT * SWEET);
          if (off < win * 0.5) { v = this.vin * 0.98 + 110; this.say('Perfect pump!', GREAT); this.sfx('boing'); }
          else if (off < win) { v = this.vin * 0.98 + 48; this.say('Good pump', GOOD); this.sfx('boing'); }
          else if (off < win * 1.8) v = this.vin * 0.96;
        }
        this.stretch = 1; this.vy = clamp(v * (1 + 0.045 * legs), 490 * (1 + 0.03 * legs), level.vmax * (1 + 0.05 * legs)); this.onMat = false; this.h = 1; this.letGoAt = -9; this.a = norm(this.a);
      },
      draw(c) { scene(c, this, level); },
    });
  },
};

function kid(c, g, x, y) {
  // Feet at (x, y), drawn rotated about the middle of the body. Tucked while the flip is held.
  const tuck = g.tuckAmt ?? 0, skin = '#e8b58e', shirt = '#e0508a', pants = '#2f5d8c';
  const cr = g.crouchS ?? 0, st = g.stretch ?? 0, drop = 11 * cr;
  c.save(); c.translate(x, y - 26); c.rotate(-g.a); c.translate(0, 26 + drop);
  // Backpack (it is a backpacker arcade).
  poly(c, '#d9822b', [[-17, -40], [-8, -42], [-8, -18], [-16, -20]]); poly(c, '#b8681c', [[-17, -40], [-8, -42], [-8, -36], [-17, -34]]);
  // Legs.
  const lerpv = (a, b) => a + (b - a) * tuck, mix = (p, q) => [p[0] + (q[0] - p[0]) * tuck, p[1] + (q[1] - p[1]) * tuck];
  // Standing: feet stay planted on the mat while the hips drop and the knees push forward. Tucked: knees up to the chest.
  const fy = -drop - st * 3.5, pose = (hx, fx) => ({ k: mix([hx + 7.5 * cr, (-20 + fy) / 2 + 1], hx < 0 ? [-2.8, -7.4] : [10.8, -7.4]), f: mix([fx, fy], hx < 0 ? [13, -14] : [22, -12]) });
  for (const [hx, fx] of [[-4, -5], [4, 6]]) {
    const { k, f } = pose(hx, fx);
    beam(c, pants, hx, -20, k[0], k[1], 8, 7); beam(c, pants, k[0], k[1], f[0], f[1], 7, 6);
    gem(c, '#ffffff', f[0] + (1 - tuck) * 1.5, f[1] + (1 - tuck) * 1.2, 5 - 1.6 * st, 3.5 + 1.2 * st, { sides: 6, depth: 0.1 });
  }
  // Body, arms, head.
  gem(c, shirt, 0, -30, 10, 13, { sides: 8, depth: 0.25 }); poly(c, '#ffffff', [[-9, -26], [9, -26], [8, -22], [-8, -22]]);
  const armUp = -40 + 24 * cr, swing = Math.sin(g.now * 6) * 3 * (1 - tuck);
  limb(c, skin, 6, -36, lerpv(11, 13), lerpv(armUp + 8 + swing, -26), lerpv(8, 12), lerpv(armUp + swing, -22), 5, 4.4, 4); limb(c, skin, -6, -36, lerpv(-11, 9), lerpv(armUp + 8 - swing, -26), lerpv(-8, 10), lerpv(armUp - swing, -22), 5, 4.4, 4);
  const hy = lerpv(-48, -34);
  gem(c, skin, 4, hy, 8.5, 9, { sides: 9, depth: 0.2 });
  poly(c, '#5a3a24', [[-4, hy - 4], [12, hy - 9], [13, hy - 3], [-3, hy]]); poly(c, '#c8412b', [[-4, hy - 2], [13, hy - 5], [13, hy - 2], [-4, hy + 1]]);
  gem(c, '#1d2433', 9, hy - 0.5, 1.4, 1.6, { sides: 6, depth: 0 });
  poly(c, '#7a3a2a', [[8, hy + 4], [12, hy + 3], [10, hy + 6]]);
  c.restore();
}

function scene(c, g, level) {
  const set = SETS[level.set], t = g.now;
  // The camera climbs with the jumper once they would leave the top of the frame, and comes back down as they fall.
  const camY = g.onMat ? 0 : Math.max(0, g.h - 200);
  sky(c, set.top, set.bottom, MAT_Y + 40 + camY);
  c.save(); c.translate(0, camY);
  if (level.set === 'yard' || level.set === 'beach') { gem(c, '#fff2b0', W - 70, 80, 28, 28, { sides: 12, depth: 0.1 }); for (let i = 0, n = Math.ceil(W / 190) + 2; i < n; i++) cloud(c, wrap(i * 190 + t * 6, n * 190) - 80, 70 + (i % 3) * 40, 1 - (i % 3) * 0.2); }
  if (level.set === 'yard') for (let i = 0; i < 5; i++) pine(c, 30 + i * 80 + (i % 2) * 14, MAT_Y + 26, 1.2 - (i % 3) * 0.15, i % 2 ? '#3d8a55' : '#4a9a5c');
  if (level.set === 'beach') { poly(c, '#4fa8d0', [[0, 280], [W, 280], [W, 340], [0, 340]]); poly(c, '#7fd0e8', [[0, 280], [W, 280], [W, 296], [0, 296]]); for (let i = 0, n = Math.ceil(W / 70) + 2; i < n; i++) poly(c, '#ffffff', [[wrap(i * 70 + t * 12, n * 70) - 20, 330], [wrap(i * 70 + t * 12, n * 70), 324], [wrap(i * 70 + t * 12, n * 70) + 20, 330]]); }
  if (set.crowd) {
    for (let row = 0; row < 3; row++) for (let i = 0, nc = Math.ceil(W / 28) + 1; i < nc; i++) {
      const bounce = g.crowd > 0 ? Math.abs(Math.sin(t * 12 + i + row)) * 10 : Math.sin(t * 2 + i * 2 + row) * 1.2, x = i * 28 + (row % 2) * 14 - 6, y = 250 + row * 34 - bounce;
      gem(c, ['#c25a48', '#d6a944', '#5a97bd', '#8a73b0', '#6fae6a'][(i * 3 + row) % 5], x, y + 12, 9, 11, { sides: 6, depth: 0.2 }); gem(c, ['#e8b58e', '#c98d66', '#8f5f44'][(i + row) % 3], x, y - 2, 6, 6.5, { sides: 7, depth: 0.2 });
    }
    poly(c, 'rgba(29,27,22,.25)', [[0, 240], [W, 240], [W, MAT_Y + 40], [0, MAT_Y + 40]]);
  }
  if (level.set === 'arena') for (const x of [CX - 260, CX - 130, CX, CX + 130, CX + 260]) { c.globalAlpha = 0.14; poly(c, '#fff6cf', [[x - 6, 0], [x + 6, 0], [x + 60, 360], [x - 60, 360]]); c.globalAlpha = 1; }
  if (level.set === 'tent') for (let i = 0, n = Math.ceil(W / 48) + 2; i < n; i++) poly(c, i % 2 ? '#c8412b' : '#f5e9c8', [[i * 48 - 30, 0], [i * 48 + 18, 0], [CX, -40 + 0]]);
  poly(c, set.ground, [[0, MAT_Y + 40], [W, MAT_Y + 40], [W, H], [0, H]]);
  for (let i = 0, n = Math.ceil(W / 44) + 2; i < n; i++) poly(c, shade(set.ground, i % 2 ? 0.06 : -0.06), [[i * 44 - 10, MAT_Y + 40], [i * 44 + 34, MAT_Y + 40], [i * 44 + 90, H], [i * 44 + 30, H]]);
  // The trampoline: legs, frame, springs and a sagging mat.
  const dip = g.dip, left = CX - 90, right = CX + 90, mat = MAT_Y;
  for (const lx of [left + 6, right - 6]) beam(c, '#3a4256', lx, mat + 14, lx - (lx < CX ? 10 : -10), mat + 52, 8, 7);
  beam(c, '#3a4256', left, mat + 8, right, mat + 8, 6, 6);
  for (let i = 0; i <= 14; i++) { const x = left + i * (right - left) / 14, sag = Math.sin(i / 14 * Math.PI) * dip; beam(c, '#cfd5df', x, mat + 8, x, mat + 8 + sag * 0.0 - 1, 2, 2); }
  c.beginPath(); for (let i = 0; i <= 28; i++) { const x = left + i * (right - left) / 28, y = mat + Math.sin(i / 28 * Math.PI) * dip; i ? c.lineTo(x, y) : c.moveTo(x, y); }
  c.lineTo(right, mat + 9); c.lineTo(left, mat + 9); c.closePath(); c.fillStyle = '#2f5d8c'; c.fill();
  c.beginPath(); for (let i = 0; i <= 28; i++) { const x = left + i * (right - left) / 28, y = mat + Math.sin(i / 28 * Math.PI) * dip; i ? c.lineTo(x, y) : c.moveTo(x, y); }
  c.lineWidth = 5; c.strokeStyle = '#5b8fc4'; c.stroke();
  for (const x of [left, right]) gem(c, '#e0508a', x, mat + 2, 7, 7, { sides: 6, depth: 0.2 });
  // Shadow shrinks with height. Then the kid.
  const feet = mat + (g.onMat ? dip : -g.h);
  // A target in the middle of the mat, bright for a moment after a perfect landing.
  const glowP = clamp(1 - (t - g.perfectAt) / 0.9, 0, 1);
  c.globalAlpha = 0.5 + 0.5 * glowP; c.lineWidth = 3 + glowP * 3; c.strokeStyle = glowP ? '#ffd45c' : 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(CX, mat + dip * 0.9 + 1, 26 + glowP * 8, 5 + glowP * 2, 0, 0, 7); c.stroke(); c.globalAlpha = 1;
  const kx = CX + g.xo;
  shadow(c, kx, mat + 26, clamp(34 - g.h / 9, 8, 34), 6, 0.2);
  if (g.fall > 0) { c.save(); c.translate(kx, mat + dip - 8); c.rotate(-1.5); c.translate(-kx, -(mat + dip - 8)); kid(c, g, kx, mat + dip - 8); c.restore(); }
  else kid(c, g, kx, feet);
  if (g.onMat && Math.abs(g.landX) > 6 && t - g.landAt < 0.4) words(c, g.landX < 0 ? '< off centre' : 'off centre >', kx, mat - 74, 12, '#fffaf0', '#1d1b16');
  c.restore();
  // Height meter, judges' card and pump timing hint.
  poly(c, 'rgba(29,27,22,.5)', [[W - 30, 60], [W - 18, 60], [W - 18, 400], [W - 30, 400]]); const hm = clamp((g.h + (g.onMat ? 0 : 0)) / 340, 0, 1); poly(c, '#f5c542', [[W - 29, 400 - 340 * hm], [W - 19, 400 - 340 * hm], [W - 19, 400], [W - 29, 400]]);
  if (g.card && t - g.cardAt < 1.5) { c.globalAlpha = clamp(1.5 - (t - g.cardAt), 0, 1); words(c, g.card.text, W / 2, 110, 22, g.card.q === 3 ? '#ffd45c' : '#fffaf0', '#1d1b16'); c.globalAlpha = 1; }
  halves(c, t, 'BEND, LET GO', 'HOLD: FLIP', g.bend, g.holding, 'Hold to bend any time in the air. Let go in the green.');
  if (g.bend && !g.fall) {
    // The release bar: it appears the moment you bend. The marker counts down to touchdown, then rides the mat. Let go in the green.
    const lead = 0.8, total = lead + MAT, x0 = W / 2 - 130, w = 260, y = 118, zc = (lead + MAT * SWEET) / total, zw = Math.max(0.04, level.window * 0.5 / total);
    const tl = g.onMat ? -g.matT : (g.vy + Math.sqrt(g.vy * g.vy + 2 * GRAV * Math.max(0, g.h))) / GRAV, pos = clamp((lead - tl) / total, 0, 1), inZone = Math.abs(pos - zc) < zw;
    poly(c, 'rgba(29,27,22,.78)', [[x0 - 5, y - 15], [x0 + w + 5, y - 15], [x0 + w + 5, y + 15], [x0 - 5, y + 15]]);
    poly(c, inZone ? '#b9ffd4' : '#7ae0a4', [[x0 + w * (zc - zw), y - 11], [x0 + w * (zc + zw), y - 11], [x0 + w * (zc + zw), y + 11], [x0 + w * (zc - zw), y + 11]]);
    poly(c, 'rgba(255,255,255,.6)', [[x0 + w * lead / total - 1.5, y - 15], [x0 + w * lead / total + 1.5, y - 15], [x0 + w * lead / total + 1.5, y + 15], [x0 + w * lead / total - 1.5, y + 15]]);
    poly(c, inZone ? '#2f8a4a' : '#ffffff', [[x0 + w * pos - 4, y - 19], [x0 + w * pos + 4, y - 19], [x0 + w * pos + 4, y + 19], [x0 + w * pos - 4, y + 19]]);
    words(c, 'LAND', x0 + w * lead / total, y + 34, 12, 'rgba(255,255,255,.85)', '#1d1b16'); words(c, 'LET GO', x0 + w * zc, y - 22, 13, '#7ae0a4', '#1d1b16');
    // And a cue you cannot miss on the trampoline itself: it glows and says so when the moment comes.
    if (inZone) { c.globalAlpha = 0.5 + 0.4 * Math.sin(t * 30); c.lineWidth = 6; c.strokeStyle = '#7ae0a4'; c.beginPath(); c.ellipse(CX, mat + 4, 96, 16, 0, 0, 7); c.stroke(); c.globalAlpha = 1; words(c, 'LET GO!', kx, mat - 96, 30, '#7ae0a4', '#1d1b16'); }
  }
  words(c, `Flips ${g.flips}  Combo x${g.combo + 1}`, W / 2, 34, 15, '#fffaf0', '#1d1b16');
}
