// Monster Smash: a 3D stadium. Drive a monster truck from behind, crush cars, launch off ramps, and land flips, rolls and spins.
import { shade, poly, gem, gradient, words, ease } from '../lowpoly.js';
import { makeCamera, project, Scene3D, box, wheel, wedge, xform } from '../mesh.js';
import { W, H, base, clamp, lerp, GOOD, BAD, GREAT } from '../kit.js';

const TAU = Math.PI * 2, GRAV = 34, A = 320, B = 560, APRON = 64, EDGE = 12;
const norm = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
const CAR_COLORS = ['#e8604c', '#f5c542', '#4fa3d9', '#7ac27a', '#b47ad9', '#f08a3c', '#e8e8ee'];
const CROWD = ['#e8604c', '#f5c542', '#4fa3d9', '#7ac27a', '#b47ad9', '#f4f2ea'];

export default {
  id: 'monster', title: 'Monster Smash', tag: 'Action', color: '#c8412b', deep: true, wide: true, tapKey: false,
  blurb: 'A 3D stadium and a monster truck. Crush cars, fly off ramps and land flips, barrel rolls and spins for the crowd.',
  how: 'Drag anywhere to steer (pull down to brake). HOP and NITRO are the big buttons; hop at the top of a ramp for extra air. In the air the stick flips and rolls you and SPIN turns you around. Chain tricks for combos up to x10, string landings into a streak, and watch out: a crooked landing bounces you around and you may end up upside down.',
  keys: 'Left and right to steer, down to brake, space for nitro, Z to hop. In the air: up dives forward, down tips back, left and right roll, X spins.',
  levels: [
    { name: 'Warm-Up Lap', ramps: 4, groups: 5, hills: 2, mega: 0, seconds: 90, stars: [6000, 15000, 28000] },
    { name: 'Car Crusher', ramps: 4, groups: 9, hills: 2, mega: 0, seconds: 90, stars: [7000, 17000, 32000] },
    { name: 'Mega Ramp Show', ramps: 4, groups: 6, hills: 3, mega: 2, seconds: 90, stars: [9000, 21000, 38000] },
    { name: 'Night Stadium', ramps: 5, groups: 8, hills: 3, mega: 2, night: true, seconds: 90, stars: [10000, 24000, 42000] },
    { name: 'Grand Finale', ramps: 6, groups: 10, hills: 4, mega: 3, night: true, seconds: 100, stars: [12000, 28000, 48000] },
  ],
  upgrades: [
    { id: 'engine', name: 'Engine', desc: 'More power and a higher top speed.', max: 5, cost: l => [30, 60, 100, 160, 240][l] },
    { id: 'tires', name: 'Big tires', desc: 'More grip, so tighter turns and fewer slides.', max: 5, cost: l => [25, 50, 90, 140, 200][l] },
    { id: 'shocks', name: 'Shocks', desc: 'Forgiving landings, even when you come down crooked.', max: 5, cost: l => [25, 50, 90, 140, 200][l] },
    { id: 'nitro', name: 'Nitro tank', desc: 'A bigger tank that refills faster.', max: 5, cost: l => [25, 50, 90, 140, 200][l] },
  ],
  make(level, rand, up = {}) {
    const eng = up.engine ?? 0, tir = up.tires ?? 0, shk = up.shocks ?? 0, nit = up.nitro ?? 0;
    const maxS = 84 * (1 + 0.07 * eng), accel = 74 * (1 + 0.1 * eng), grip = 6 * (1 + 0.1 * tir), tol = 0.75 + 0.1 * shk, tank = 100 + 20 * nit;
    // ---- The arena: ramps, car piles and dirt hills, laid out from the seed.
    const ramps = [], cars = [], hills = [], taken = [[0, -B + 60, 50]];
    const free = (x, z, r) => taken.every(([tx, tz, tr]) => Math.hypot(tx - x, tz - z) > r + tr);
    const spot = (r, mx = 40, mz = 50) => { for (let i = 0; i < 80; i++) { const x = (rand() * 2 - 1) * (A - mx), z = (rand() * 2 - 1) * (B - mz); if (free(x, z, r)) { taken.push([x, z, r]); return [x, z]; } } return null; };
    for (let i = 0; i < level.ramps + level.mega; i++) {
      // Ramps sit well inside the arena and point toward the middle, so there is always room to land.
      const mega = i >= level.ramps, h = mega ? 30 + rand() * 10 : 13 + rand() * 8, len = h * 2.8, p = spot(len / 2 + 24, 150, 280), yaw = ((p?.[1] ?? 0) > 0 ? Math.PI : 0) + (rand() - 0.5) * 0.5;
      if (p) ramps.push({ x: p[0] - Math.sin(yaw) * len / 2, z: p[1] - Math.cos(yaw) * len / 2, yaw, w: mega ? 38 : 28, len, h, mega });
    }
    for (let i = 0; i < level.hills; i++) { const p = spot(30); if (p) hills.push({ x: p[0], z: p[1], r: 24 + rand() * 12, h: 4 + rand() * 3 }); }
    for (let i = 0; i < level.groups; i++) {
      const p = spot(36); if (!p) continue; const yaw = (rand() - 0.5) * 1.2 + (rand() < 0.5 ? 0 : Math.PI / 2), n = 3 + Math.floor(rand() * 4), pyramid = rand() < 0.35;
      for (let k = 0; k < n; k++) cars.push({ x: p[0] + Math.cos(yaw) * (k - n / 2) * 7, z: p[1] - Math.sin(yaw) * (k - n / 2) * 7, yaw: yaw + Math.PI / 2, y: 0, color: CAR_COLORS[Math.floor(rand() * CAR_COLORS.length)], crushed: -1 });
      if (pyramid) for (let k = 1; k < n - 1; k++) cars.push({ x: p[0] + Math.cos(yaw) * (k - n / 2) * 7, z: p[1] - Math.sin(yaw) * (k - n / 2) * 7, yaw: yaw + Math.PI / 2, y: 4.6, color: CAR_COLORS[Math.floor(rand() * CAR_COLORS.length)], crushed: -1 });
    }
    const terrain = (x, z) => {
      let h = 0;
      for (const r of ramps) { const dx = x - r.x, dz = z - r.z, u = dx * Math.sin(r.yaw) + dz * Math.cos(r.yaw), v = dx * Math.cos(r.yaw) - dz * Math.sin(r.yaw); if (u >= 0 && u <= r.len && Math.abs(v) <= r.w / 2) h = Math.max(h, r.h * u / r.len); }
      for (const o of hills) { const d = Math.hypot(x - o.x, z - o.z); if (d < o.r) h = Math.max(h, o.h * (0.5 + 0.5 * Math.cos(Math.PI * d / o.r))); }
      return h;
    };
    // The stands never change, so build them once.
    const stands = [], dark = level.night;
    const addStand = (x0, z0, x1, z1, nx, nz) => {
      const len = Math.hypot(x1 - x0, z1 - z0), steps = Math.ceil(len / 14), dx = (x1 - x0) / steps, dz = (z1 - z0) / steps;
      for (let i = 0; i < steps; i++) {
        const ax = x0 + dx * i, az = z0 + dz * i, bx = ax + dx, bz = az + dz;
        stands.push({ pts: [[ax, 0, az], [bx, 0, bz], [bx, 5.5, bz], [ax, 5.5, az]], color: i % 2 ? '#e8e8ee' : '#c8412b' });
        for (let t = 0; t < 3; t++) {
          const o0 = 8 + t * 9, o1 = o0 + 9, y0 = 6 + t * 8, y1 = y0 + 8;
          stands.push({ pts: [[ax + nx * o0, y0, az + nz * o0], [bx + nx * o0, y0, bz + nz * o0], [bx + nx * o1, y1, bz + nz * o1], [ax + nx * o1, y1, az + nz * o1]], color: shade(CROWD[(i * 3 + t * 5) % 6], dark ? -0.35 : 0) });
          stands.push({ pts: [[ax + nx * o0, y0 - 1, az + nz * o0], [bx + nx * o0, y0 - 1, bz + nz * o0], [bx + nx * o0, y0, bz + nz * o0], [ax + nx * o0, y0, az + nz * o0]], color: dark ? '#2a2f45' : '#6a7080' });
        }
      }
    };
    const SA = A + APRON, SB = B + APRON;
    addStand(-SA, -SB, -SA, SB, -1, 0); addStand(SA, -SB, SA, SB, 1, 0); addStand(-SA, SB, SA, SB, 0, 1); addStand(-SA, -SB, SA, -SB, 0, -1);
    // The wall around the floor, in red and white blocks.
    for (let k = 0, i = -A; i < A; i += 30, k++) for (const sz of [-1, 1]) for (const f of box(i + 15, 0, sz * (B + 3), 30, 5.5, 5, k % 2 ? '#e8e8ee' : '#c8412b')) stands.push(f);
    for (let k = 0, i = -B; i < B; i += 30, k++) for (const sx of [-1, 1]) for (const f of box(sx * (A + 3), 0, i + 15, 5, 5.5, 30, k % 2 ? '#e8e8ee' : '#c8412b')) stands.push(f);
    for (const f of stands) { f.cx = f.pts.reduce((s, p) => s + p[0], 0) / f.pts.length; f.cz = f.pts.reduce((s, p) => s + p[2], 0) / f.pts.length; }
    const g = base({
      level, ramps, cars, hills, terrain, stands,
      x: 0, z: -B + 60, y: 0, yaw: 0, vx: 0, vz: 0, vy: 0, pitch: 0, roll: 0, grounded: true, air: 0, accP: 0, accR: 0, accY: 0, wreck: 0, tumble: null, streak: 0, bestStreak: 0, pops: [], pulse: -9, wp: 0, wr: 0, nitro: tank, tank, combo: 1, comboAt: -9, crushed: 0, flips: 0, drift: 0, driftPts: 0,
      susp: [0, 0, 0, 0], spin: 0, steerVis: 0, cam: makeCamera(), camYaw: 0, camY: 8, dust: [], pad: new Set(), stick: null, hopWant: false, ovr: null, shake: 0, lastLand: -9, speedNow: 0, fov: 300,
      hud() { return ''; },
      // A control stick wherever you touch: drag to steer, and drag down to brake. In the air the same stick flips and rolls.
      // While driving there are two big buttons, HOP and NITRO; in the air the lower one becomes SPIN.
      down(x, y, id) {
        if (Math.hypot(x - (W - 64), y - 436) < 64) { this.pad.add((this.grounded ? 'nitro:' : 'spin:') + id); return; }
        if (this.grounded && Math.hypot(x - (W - 64), y - 336) < 54) { this.hopWant = true; this.hopFlash = this.now; return; }
        if (this.stick) return;
        this.stick = { id, x0: x, y0: y, x, y };
      },
      move(x, y, id) { if (this.stick && this.stick.id === id) { this.stick.x = x; this.stick.y = y; } },
      up(x, y, from, id) { if (this.stick && this.stick.id === id) this.stick = null; this.pad.delete('nitro:' + id); this.pad.delete('spin:' + id); },
      key(code, on) { if (on && code === 'KeyZ') this.hopWant = true; },
      lock() { this.gems = Math.floor(this.score / 150); },
      inputs(dt = 1 / 120) {
        const k = this.keys, s = this.stick;
        let steer = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0);
        // Flight-stick style: up sends the nose down, down tips it back.
        let pitch = (k.has('ArrowDown') || k.has('KeyS') ? 1 : 0) - (k.has('ArrowUp') || k.has('KeyW') ? 1 : 0);
        let brake = k.has('ArrowDown') || k.has('KeyS'), nitro = k.has('Space') || [...this.pad].some(n => n[0] === 'n'), spinHeld = k.has('KeyX') || [...this.pad].some(n => n[0] === 's');
        // The stick: how far you drag from where you touched, up to 50 pixels. On the ground it steers (smoothly) and a pull
        // down brakes. In the air it is exact, so letting go stops the turn and keeps the rotation.
        const sx = s ? clamp((s.x - s.x0) / 50, -1, 1) : 0, sy = s ? clamp((s.y - s.y0) / 50, -1, 1) : 0;
        this.ts = this.grounded ? (this.ts ?? 0) + (sx - (this.ts ?? 0)) * Math.min(1, dt * 10) : sx;
        steer += this.ts;
        if (s) { if (this.grounded) { if (sy > 0.7) brake = true; } else pitch += sy; }
        const o = { steer: clamp(steer, -1, 1), pitch: clamp(pitch, -1, 1), brake, nitro, spin: spinHeld ? 1 : 0, spinDir: s && Math.abs(sx) > 0.3 ? Math.sign(sx) : 1, hop: this.hopWant };
        return this.ovr ? { ...o, ...this.ovr } : o;
      },
      update(dt, t) {
        const inp = this.inputs(dt); this.hopWant = false;
        if (this.tumble) { this.tumbleStep(dt, t, inp); this.camera(dt); return; }
        const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
        const gh = terrain(this.x, this.z);
        let sp = this.vx * fx + this.vz * fz;
        const boost = inp.nitro && this.nitro > 0;
        if (boost) this.nitro = Math.max(0, this.nitro - 38 * dt); else this.nitro = Math.min(this.tank, this.nitro + (6 + 2 * nit) * dt);
        if (this.grounded) {
          // After a backwards landing the truck keeps driving in reverse until you brake to a stop (or a few seconds pass).
          if (this.rev && (t - this.revAt > 3 || (inp.brake && Math.abs(sp) < 3))) this.rev = false;
          const rv = this.rev ? -1 : 1, top = maxS * (boost ? 1.5 : 1) * (this.rev ? 0.7 : 1), want = this.rev ? (inp.brake ? 0 : -top) : inp.brake ? (sp > 3 ? 0 : -16) : top;
          const turn = (4.0 - Math.abs(sp) * 0.012) * (inp.brake && sp > 25 ? 1.35 : 1);
          this.yaw += inp.steer * turn * clamp(Math.abs(sp) / 30, 0.45, 1) * (sp < 0 ? -1 : 1) * dt;
          // Speed along the new heading, plus whatever is still sliding sideways (grip bleeds it off).
          const nfx = Math.sin(this.yaw), nfz = Math.cos(this.yaw);
          let along = this.vx * nfx + this.vz * nfz;
          const slx = this.vx - nfx * along, slz = this.vz - nfz * along;
          along = rv * (rv * along + clamp(rv * want - rv * along, -90 * dt, accel * (boost ? 2.1 : 1) * dt));
          const gp = grip * (inp.brake && Math.abs(inp.steer) > 0.2 ? 0.28 : 1), keep = Math.max(0, 1 - gp * dt);
          this.vx = nfx * along + slx * keep; this.vz = nfz * along + slz * keep;
          const lat = Math.abs(this.vx * Math.cos(this.yaw) - this.vz * Math.sin(this.yaw));
          if (lat > 12 && Math.abs(sp) > 25) { this.drift += dt; this.driftPts += dt * 60; if (Math.floor(t * 12) % 2 === 0) this.puff(this.x - fx * 6, 0.5, this.z - fz * 6, 2); if (this.drift > 0.4) this.fx.say(t, `Drift ${Math.round(this.driftPts)}`, GOOD); }
          else { if (this.driftPts > 60) { this.award(Math.round(this.driftPts), 'Drift', ''); } this.drift = 0; this.driftPts = 0; }
          if (inp.hop) { this.hop(t); this.grounded = false; this.air = 0; this.accP = this.accR = this.accY = 0; }
        } else {
          // In the air: flips, rolls and spins. Whatever rotation you give the truck, it keeps when you let go.
          const rate = 6.2;
          this.lastWp = inp.pitch * rate; this.lastWr = inp.steer * rate * 0.9;
          if (inp.pitch) { this.pitch += inp.pitch * rate * dt; this.accP += inp.pitch * rate * dt; }
          if (inp.steer) { this.roll += inp.steer * rate * 0.9 * dt; this.accR += inp.steer * rate * 0.9 * dt; }
          if (inp.spin) { const d = (inp.spinDir ?? (inp.steer || 1)) * 4.2 * dt; this.yaw += d; this.accY += d; }
          this.air += dt;
        }
        // Nitro speed does not carry all the way across the stadium: in the air the extra speed bleeds off, so a jump stays in the arena.
        if (!this.grounded) { const dg = Math.max(0, 1 - 0.12 * dt); this.vx *= dg; this.vz *= dg; const hs0 = Math.hypot(this.vx, this.vz), cap = maxS * 1.25; if (hs0 > cap) { const k = (cap + (hs0 - cap) * (1 - 1.0 * dt)) / hs0; this.vx *= k; this.vz *= k; } }
        // A cushion of air near the walls: a truck flying toward one slows down instead of slamming into it.
        if (!this.grounded) {
          const cush = 90, push = (pos, lim, v) => { const near = Math.abs(pos) - (lim - cush); return near > 0 && pos * v > 0 ? 1 - Math.min(0.9, near / cush * 2.2 * dt * 3) : 1; };
          this.vx *= push(this.x, A, this.vx); this.vz *= push(this.z, B, this.vz);
        }
        // Move, with arena walls and ramp backs in the way.
        let nx = this.x + this.vx * dt, nz = this.z + this.vz * dt;
        // Running into the side or back of a ramp: slide along it instead of stopping dead.
        if (this.grounded && terrain(nx, nz) - this.y > 4.5) {
          const okX = terrain(nx, this.z) - this.y <= 4.5, okZ = terrain(this.x, nz) - this.y <= 4.5;
          if (okX) { nz = this.z; this.vz *= -0.2; } else if (okZ) { nx = this.x; this.vx *= -0.2; } else { this.vx *= -0.2; this.vz *= -0.2; nx = this.x; nz = this.z; }
          if (t - (this.bumpAt ?? -9) > 0.4) { this.bumpAt = t; this.sfx('thud'); this.shake = 0.3; }
        }
        if (Math.abs(nx) > A - EDGE) { nx = Math.sign(nx) * (A - EDGE); this.vx *= -0.4; this.vz *= 0.8; this.hitWall(t); }
        if (Math.abs(nz) > B - EDGE) { nz = Math.sign(nz) * (B - EDGE); this.vz *= -0.4; this.vx *= 0.8; this.hitWall(t); }
        this.x = nx; this.z = nz;
        // Up and down.
        const ghn = terrain(this.x, this.z);
        if (this.grounded) {
          const dy = ghn - this.y, vyG = dy / dt;
          if (vyG < -55) { this.grounded = false; this.air = 0; this.accP = this.accR = this.accY = 0; this.vy = Math.max(0, this.vyLast ?? 0); }
          else { this.y = ghn; this.vyLast = clamp(vyG * 1.18, 0, 80); this.vy = 0; }
        }
        if (!this.grounded) {
          this.vy -= GRAV * dt; this.y += this.vy * dt;
          if (this.y <= ghn && this.vy < 0) { this.y = ghn; this.land(t, ghn); }
        }
        // Lean with the ground.
        if (this.grounded) {
          const f = (px, pz) => terrain(this.x + px, this.z + pz), pf = Math.atan2(f(fx * 6, fz * 6) - f(-fx * 6, -fz * 6), 12), rr = Math.atan2(f(-rx * 5, -rz * 5) - f(rx * 5, rz * 5), 10) * 0.7 * -1;
          this.pitch += (pf - this.pitch) * Math.min(1, dt * 9); this.roll += (rr * 0 - this.roll) * Math.min(1, dt * 9);
        }
        // Cars go flat under the truck.
        for (const c of cars) {
          if (c.crushed >= 0) continue;
          if (Math.hypot(c.x - this.x, c.z - this.z) < 8.6 && this.y - c.y < 5.5 + (c.y ? 0 : 0)) this.smash(c, t);
        }
        this.spin += sp / 4.4 * dt; this.steerVis += (inp.steer * 0.45 - this.steerVis) * Math.min(1, dt * 10);
        for (let i = 0; i < 4; i++) this.susp[i] += (0 - this.susp[i]) * Math.min(1, dt * 7) - (this.grounded ? 0 : 0);
        if (!this.grounded) this.comboAt = Math.max(this.comboAt, t - 1.2);
        if (t - this.comboAt > 2.2) this.combo = 1;
        this.shake = Math.max(0, this.shake - dt);
        for (const d of this.dust) { d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.vy -= 8 * dt; }
        this.dust = this.dust.filter(d => t - d.t < d.life);
        if (this.grounded && Math.hypot(this.vx, this.vz) > 28 && Math.floor(t * 16) !== Math.floor((t - dt) * 16)) this.puff(this.x - fx * 6 + rx * 5 * (rand() - 0.5) * 2, 0.4, this.z - fz * 6, 1);
        this.speedNow = Math.hypot(this.vx, this.vz);
        // Wedged against something for a couple of seconds? A tow truck points you back at the middle.
        if (this.grounded && this.speedNow < 5 && !inp.brake) { this.stuck = (this.stuck ?? 0) + dt; if (this.stuck > 2.4) { this.stuck = 0; this.yaw = Math.atan2(-this.x, -this.z); this.freeUp(); this.vx = Math.sin(this.yaw) * 30; this.vz = Math.cos(this.yaw) * 30; this.say('Tow truck!', GREAT); } } else this.stuck = 0;
        this.camera(dt);
      },
      // Tow truck: set the truck down on open ground a little way toward the middle of the arena.
      freeUp() {
        const d = Math.hypot(this.x, this.z) || 1, ux = -this.x / d, uz = -this.z / d;
        for (let k = 1; k <= 40; k++) { const x = this.x + ux * k * 4, z = this.z + uz * k * 4; if (terrain(x, z) < 0.5 && terrain(x + 6, z) < 0.5 && terrain(x - 6, z) < 0.5 && terrain(x, z + 6) < 0.5 && terrain(x, z - 6) < 0.5) { this.x = x; this.z = z; this.y = terrain(x, z); return; } }
      },
      // A hop keeps the climb speed of the ramp under you, and popping at the very top of a ramp adds a big extra kick.
      hop(t) {
        let kick = 0;
        for (const r of ramps) {
          const dx = this.x - r.x, dz = this.z - r.z, u = (dx * Math.sin(r.yaw) + dz * Math.cos(r.yaw)) / r.len, v = dx * Math.cos(r.yaw) - dz * Math.sin(r.yaw);
          if (u > 0.05 && u < 1.02 && Math.abs(v) <= r.w / 2 + 2) kick = Math.max(kick, u > 0.75 ? 6 + r.h * 0.3 : 0);
        }
        this.vy = 16 + (this.vyLast ?? 0) * 0.9 + kick; this.vyLast = 0; this.sfx('boing');
        if (kick) { this.say('Ramp pop!', GOOD); this.nitro = Math.min(this.tank, this.nitro + 6); }
      },
      hitWall(t) { if (t - (this.wallAt ?? -9) > 0.4) { this.wallAt = t; this.sfx('thud'); this.shake = 0.35; } const sp = Math.hypot(this.vx, this.vz); if (sp > 6 && !this.rev) this.yaw += norm(Math.atan2(this.vx, this.vz) - this.yaw) * 0.6; },
      puff(x, y, z, n) { for (let i = 0; i < n; i++) this.dust.push({ x, y, z, vx: (rand() - 0.5) * 8, vy: 4 + rand() * 4, vz: (rand() - 0.5) * 8, t: this.now, life: 0.7, size: 3 + rand() * 3 }); },
      smash(c, t) {
        c.crushed = t; this.crushed++; this.combo = Math.min(10, this.combo + 1); this.comboAt = t; this.pulse = t;
        this.award(80 * this.combo, this.combo > 1 ? `Crush x${this.combo}` : 'Crunch', ''); this.sfx('crash'); this.shake = 0.3; this.nitro = Math.min(this.tank, this.nitro + 8);
        this.puff(c.x, 3, c.z, 8); const p = project(this.cam, c.x, 3, c.z); if (p) this.fx.burst(t, p.x, p.y, [c.color, '#ffffff', '#4a4a52', '#f5c542'], { n: 14, speed: 160 });
        const s = Math.hypot(this.vx, this.vz) * 0.94, d = Math.hypot(this.vx, this.vz) || 1; this.vx *= s / d; this.vz *= s / d;
      },
      // Touchdown. A clean landing scores right away; anything crooked starts a tumble where the truck bounces and rocks until it
      // comes to rest, and then it either landed it (on its wheels) or is upside down.
      land(t, gh) {
        const slope = Math.atan2(terrain(this.x + Math.sin(this.yaw) * 6, this.z + Math.cos(this.yaw) * 6) - terrain(this.x - Math.sin(this.yaw) * 6, this.z - Math.cos(this.yaw) * 6), 12);
        const pe = Math.abs(norm(this.pitch - slope)), re = Math.abs(norm(this.roll)), flips = Math.abs(this.accP) > 4.9 ? Math.round(Math.abs(this.accP) / TAU) : 0, rolls = Math.abs(this.accR) > 4.9 ? Math.round(Math.abs(this.accR) / TAU) : 0, spins = Math.abs(this.accY) > 5.2 ? Math.round(Math.abs(this.accY) / TAU) : 0;
        const air = this.air, hard = this.vy < -34;
        const hs = Math.hypot(this.vx, this.vz), backwards = hs > 12 && this.vx * Math.sin(this.yaw) + this.vz * Math.cos(this.yaw) < -0.5 * hs;
        // Every trick in the jump is its own link in the chain: each one is worth its points times the combo, then bumps the combo up one.
        const tricks = [];
        for (let k = 0; k < flips; k++) tricks.push([this.accP > 0 ? 'Backflip' : 'Frontflip', 500]);
        for (let k = 0; k < rolls; k++) tricks.push(['Barrel roll', 400]);
        for (let k = 0; k < spins; k++) tricks.push(['360 spin', 300]);
        if (backwards) tricks.push(['Backwards', 350]);
        const info = { tricks, air, backwards, hard, flips };
        this.vyLast = 0; this.lastLand = t; this.accP = this.accR = this.accY = 0; this.air = 0;
        // Land on your wheels (within the shocks' tolerance) and the truck just takes it. Only a landing on the nose, tail or side bounces.
        if (Math.max(pe, re) <= tol) { this.grounded = true; this.pitch = norm(this.pitch); this.roll = norm(this.roll); this.finish(t, info, 1, false); return; }
        // Off a little or a lot: bounce. The bigger the miss, the wilder the bounce.
        const miss = Math.max(pe, re), esP = norm(this.pitch - slope), esR = norm(this.roll), kick = clamp(miss, 0.3, 2.4);
        this.tumble = { t: 0, phase: 'bounce', info, bounces: 0, rest: 0 };
        // The wheels that hit first rock the truck toward level, and whatever spin it had in the air carries on.
        this.vy = Math.max(6, -this.vy * 0.4 + 4 * kick); this.wp = (this.lastWp ?? 0) * 0.6 - Math.sin(2 * esP) * 1.8; this.wr = (this.lastWr ?? 0) * 0.6 - Math.sin(2 * esR) * 1.8;
        this.sfx('thud'); this.shake = 0.4; this.puff(this.x, 1, this.z, 10);
      },
      tumbleStep(dt, t, inp) {
        const T = this.tumble;
        T.t += dt;
        if (T.phase === 'bounce') {
          this.vy -= GRAV * dt; this.y += this.vy * dt;
          this.pitch += this.wp * dt; this.roll += this.wr * dt;
          // You can still steer the truck's orientation while it bounces around: line up the wheels and land it.
          const grab = this.y <= terrain(this.x, this.z) + 0.6 ? 0.55 : 0.9, rate = 6.2 * grab;
          if (inp.pitch) this.pitch += inp.pitch * rate * dt;
          if (inp.steer) this.roll += inp.steer * rate * 0.9 * dt;
          if (inp.spin) this.yaw += (inp.spinDir ?? 1) * 3 * dt;
          let nx = this.x + this.vx * dt, nz = this.z + this.vz * dt;
          if (Math.abs(nx) > A - EDGE) { nx = Math.sign(nx) * (A - EDGE); this.vx *= -0.4; }
          if (Math.abs(nz) > B - EDGE) { nz = Math.sign(nz) * (B - EDGE); this.vz *= -0.4; }
          if (terrain(nx, nz) - this.y > 4.5) { nx = this.x; nz = this.z; this.vx *= -0.3; this.vz *= -0.3; }
          this.x = nx; this.z = nz;
          const gh = terrain(this.x, this.z), touching = this.y <= gh + 0.4;
          if (this.y <= gh) {
            this.y = gh;
            if (this.vy < -7) {
              const sp = -this.vy; this.vy = sp * 0.46; T.bounces++; this.shake = Math.min(0.5, sp / 60); this.sfx('thud'); this.puff(this.x, 1, this.z, 5);
              this.vx *= 0.84; this.vz *= 0.84; this.wp += (rand() - 0.5) * 2.4 * Math.min(1, sp / 30); this.wr += (rand() - 0.5) * 2.4 * Math.min(1, sp / 30);
            } else this.vy = 0;
          }
          if (touching) {
            // On the ground the truck rocks toward whichever way up is nearest: wheels down or roof down.
            const k = 30 + 4 * shk, damp = Math.max(0, 1 - 3.4 * dt);
            this.wp += -Math.sin(2 * this.pitch) * k * dt * 0.5; this.wr += -Math.sin(2 * this.roll) * k * dt * 0.5; this.wp *= damp; this.wr *= damp;
            const f = Math.max(0, 1 - 1.3 * dt); this.vx *= f; this.vz *= f;
          } else { this.wp *= 1 - 0.2 * dt; this.wr *= 1 - 0.2 * dt; }
          const calm = touching && this.vy < 1 && Math.abs(this.wp) < 0.9 && Math.abs(this.wr) < 0.9 && Math.abs(inp.pitch) < 0.25 && Math.abs(inp.steer) < 0.25;
          T.rest = calm ? T.rest + dt : 0;
          if (T.rest > 0.15 || T.t > 6) {
            this.pitch = norm(this.pitch); this.roll = norm(this.roll);
            const up = Math.cos(this.pitch) * Math.cos(this.roll);
            if (up > 0.2) {
              // Landed it, after all that.
              this.tumble = null; this.grounded = true; this.wp = this.wr = 0;
              if (T.bounces >= 2) this.award(250 * T.bounces, 'Saved it!', 'big'); this.finish(t, T.info, 0.75, T.bounces >= 2);
            } else {
              // Upside down: the streak and combo are gone. Sit there a moment, then roll back onto the wheels.
              T.phase = 'flop'; T.at = T.t; this.wreck = 2.4; this.combo = 1; this.streak = 0; this.vx = this.vz = 0; this.vy = 0;
              this.say('Upside down!', BAD); this.sfx('crash'); this.shake = 0.5; this.puff(this.x, 2, this.z, 12);
            }
          }
        } else if (T.phase === 'flop') {
          this.wreck -= dt;
          if (T.t - T.at > 1.1) { T.phase = 'right'; T.at = T.t; T.p0 = this.pitch; T.r0 = this.roll; T.axis = Math.abs(this.roll) >= Math.abs(this.pitch) ? 'roll' : 'pitch'; }
        } else {
          this.wreck -= dt;
          const u = clamp((T.t - T.at) / 0.8, 0, 1), e = u * u * (3 - 2 * u), a0 = T.axis === 'roll' ? T.r0 : T.p0, end = (a0 >= 0 ? 1 : -1) * TAU, v = a0 + (end - a0) * e;
          if (T.axis === 'roll') { this.roll = v; this.pitch = T.p0 * (1 - e); } else { this.pitch = v; this.roll = T.r0 * (1 - e); }
          this.y = terrain(this.x, this.z) + Math.sin(u * Math.PI) * 5;
          if (u >= 1) { this.pitch = this.roll = 0; this.tumble = null; this.wreck = 0; this.grounded = true; this.air = 0; this.vx = Math.sin(this.yaw) * 20; this.vz = Math.cos(this.yaw) * 20; this.sfx('boing'); this.puff(this.x, 1, this.z, 8); }
        }
      },
      // Score a finished landing: tricks, big air, the landing streak.
      finish(t, info, factor, saved) {
        const { tricks, air, backwards, hard, flips } = info;
        if (backwards) { this.rev = true; this.revAt = t; }
        if (tricks.length) {
          let total = 0; for (const [, v] of tricks) { total += v * this.combo; this.combo = Math.min(10, this.combo + 1); this.pulse = t; }
          total = Math.round((total + air * 40) * factor);
          const names = tricks.map(k => k[0]).reduce((a, n) => { const e = a.find(x => x[0] === n); e ? e[1]++ : a.push([n, 1]); return a; }, []).map(([n, c]) => c > 1 ? `${n} x${c}` : n).join(' + ');
          this.award(total, names, tricks.length > 1 ? 'big' : '');
          this.flips += flips; this.sfx('win'); this.comboAt = t; this.nitro = Math.min(this.tank, this.nitro + 12 * tricks.length);
        } else if (air > 1.0) { const b = Math.round((air - 0.9) * 120 * factor); this.award(b, 'Big air', ''); this.sfx('thud'); }
        else this.sfx('thud');
        // Every landing that sticks keeps the streak alive, and long streaks pay.
        if (tricks.length || air > 1.0) {
          this.streak++; this.bestStreak = Math.max(this.bestStreak ?? 0, this.streak);
          if (this.streak >= 2) { const b = 100 * Math.min(this.streak, 10); this.award(b, `${this.streak} landings in a row`, this.streak >= 5 ? 'big' : ''); }
        }
        this.shake = Math.max(this.shake, hard ? 0.4 : 0.2); this.puff(this.x, 1, this.z, 10);
        const p = project(this.cam, this.x, 2, this.z); if (p && (hard || tricks.length || saved)) this.fx.burst(t, p.x, p.y, ['#d9b070', '#ffffff', '#f5c542'], { n: 12 + tricks.length * 4, speed: 150 });
      },
      // Score popups: the bigger the points, the bigger the number; the colour follows the combo.
      award(points, text, size) {
        this.score = Math.max(0, this.score + points);
        this.pops.push({ t: this.now, name: text, pts: points, big: size === 'big', tier: this.combo });
        if (this.pops.length > 4) this.pops.shift();
      },
      camera(dt) {
        const cam = this.cam, speed = this.speedNow ?? 0;
        // The camera follows where the truck is heading; in the air or in reverse that is the direction of travel, not where its nose points.
        const hs = Math.hypot(this.vx, this.vz), target = !this.grounded && hs > 8 ? Math.atan2(this.vx, this.vz) : this.yaw + (this.rev ? Math.PI : 0);
        this.camYaw += norm(target - this.camYaw) * Math.min(1, dt * 3.2);
        this.camY += (this.y * 0.55 - this.camY) * Math.min(1, dt * 3);
        const dist = 48 + speed * 0.1, h = 22 + this.camY * 0.5 + (this.grounded ? 0 : 3), sx = Math.sin(this.camYaw), cz = Math.cos(this.camYaw);
        cam.x = this.x - sx * dist; cam.z = this.z - cz * dist; cam.y = h + this.camY;
        cam.yaw = this.camYaw; cam.pitch = Math.atan2(cam.y - (this.y * 0.93 + 7), dist) * 0.98; cam.f = lerp(cam.f, 300 + (this.nitro < this.tank && this.nitro > 0 ? 28 : 0) + Math.min(28, speed * 0.2), Math.min(1, dt * 4));
        cam.cy = 210;
      },
      draw(c) { scene(c, this, level); },
    });
    return g;
  },
};

// Combo colours climb from white through gold and orange to red, magenta and, at the cap, ice blue.
const TIERS = ['#fffaf0', '#fffaf0', '#fffaf0', '#ffd45c', '#ffd45c', '#ff9a3c', '#ff9a3c', '#ff5a3c', '#ff4fd8', '#b06cff', '#5ce1ff'];
const tierColor = n => TIERS[clamp(Math.round(n), 1, 10)];
function hudCombo(c, g) {
  const t = g.now, col = tierColor(g.combo), age = t - g.pulse, bump = age < 0.35 ? 1 + 0.45 * Math.sin(age / 0.35 * Math.PI) : 1;
  // The combo number grows with the combo and shakes at the top.
  if (g.combo > 1) {
    const left = clamp(1 - (t - g.comboAt) / 2.2, 0, 1), size = (18 + g.combo * 2.4) * bump, jig = g.combo >= 10 ? Math.sin(t * 40) * 1.5 : 0, y = 52 + size * 0.8;
    words(c, g.combo >= 10 ? 'COMBO MAX' : 'COMBO', W / 2 + jig, 42, 11, col, '#1d1b16');
    words(c, `x${g.combo}`, W / 2 + jig, y, size, col, '#1d1b16');
    c.fillStyle = 'rgba(29,27,22,.55)'; c.fillRect(W / 2 - 35, y + 7, 70, 5); c.fillStyle = col; c.fillRect(W / 2 - 35, y + 7, 70 * (g.grounded ? left : 1), 5);
  }
  if (g.streak >= 2) words(c, `STREAK ${g.streak}`, 62, 62, 12 + Math.min(6, g.streak), g.streak >= 5 ? '#ffd45c' : '#fffaf0', '#1d1b16');
  // Score popups drift up and fade, low on the left of the screen. Bigger points mean a bigger number.
  let row = 0;
  for (let i = g.pops.length - 1; i >= 0; i--) {
    const p = g.pops[i], u = (t - p.t) / 1.8; if (u > 1) continue;
    const size = clamp(18 + Math.sqrt(Math.max(0, p.pts)) * 0.5, 18, 38) * (p.big ? 1.12 : 1), pc = tierColor(p.tier), y = 410 - row * 52 - ease(u * 1.4) * 22;
    c.globalAlpha = Math.min(1, (1 - u) * 3);
    words(c, p.name, 112, y - size * 0.75, p.big ? 14 : 12, '#fffaf0', '#1d1b16');
    words(c, `+${p.pts}`, 112, y + size * 0.2, size * (1 + 0.25 * Math.max(0, 1 - u * 8)), pc, '#1d1b16');
    row++;
  }
  c.globalAlpha = 1;
}
function truckFaces(g) {
  const red = '#d0432b', dark = '#2a2f3d', glass = '#8fd0f0', trim = '#f5c542', f = [];
  f.push(...box(0, 5.0, 0, 8.4, 1.4, 15, dark), ...box(0, 6.2, -0.4, 10, 3.0, 15.4, red, '#e8604c'), ...box(0, 9.2, -2.3, 8.8, 3.6, 7.2, '#b83a26', '#d0432b'));
  f.push({ pts: [[-3.9, 9.3, 1.3], [3.9, 9.3, 1.3], [3.6, 12.5, 0.9], [-3.6, 12.5, 0.9]], color: glass }, { pts: [[-3.9, 9.3, -5.9], [3.9, 9.3, -5.9], [3.6, 12.5, -5.5], [-3.6, 12.5, -5.5]], color: shade(glass, -0.2) });
  for (const s of [-1, 1]) {
    f.push({ pts: [[s * 4.42, 9.9, 0.6], [s * 4.42, 9.9, -4.8], [s * 4.42, 12.3, -4.5], [s * 4.42, 12.3, 0.3]], color: glass });
    f.push({ pts: [[s * 5.02, 6.4, 6.4], [s * 5.02, 6.4, -1], [s * 5.02, 8.7, -1]], color: '#f08a3c' }, { pts: [[s * 5.03, 6.4, 6.4], [s * 5.03, 6.4, 1.5], [s * 5.03, 7.7, 1.5]], color: trim });
    f.push(...box(s * 3.5, 7.7, 7.9, 2.0, 1.3, 0.6, '#fff2a0'), ...box(s * 3.4, 12.8, -6, 0.9, 4, 0.9, '#b9c0cc'));
  }
  f.push(...box(0, 5.2, 8.1, 10.8, 1.5, 1.2, dark), { pts: [[-3.2, 6.8, 7.34], [3.2, 6.8, 7.34], [3.2, 8.4, 7.34], [-3.2, 8.4, 7.34]], color: '#14161d' });
  f.push(...box(0, 12.8, -2.4, 7, 0.8, 1.2, trim), ...box(0, 4.2, 5.6, 13, 0.9, 0.9, dark), ...box(0, 4.2, -5.6, 13, 0.9, 0.9, dark), ...box(0, 12.1, 0.2, 9.2, 0.4, 0.5, '#9c3322'));
  return f;
}
function carFaces(color, crushed) {
  if (crushed) return [...box(0, 0, 0, 5.4, 1.3, 11.4, shade(color, -0.35), shade(color, -0.2))];
  return [...box(0, 0.6, 0, 5.2, 2.3, 11, color), ...box(0, 2.9, -0.6, 4.7, 1.8, 5.6, shade(color, 0.12), '#bfe3f5'), ...box(0, 0, 0, 5.4, 0.9, 10.2, '#25262e'),
    { pts: [[-2.35, 3.1, 2.2], [2.35, 3.1, 2.2], [2.2, 4.6, 1.9], [-2.2, 4.6, 1.9]], color: '#9cc9e0' }, ...box(-1.8, 1.4, 5.55, 1.1, 0.7, 0.2, '#fff2a0'), ...box(1.8, 1.4, 5.55, 1.1, 0.7, 0.2, '#fff2a0')];
}

function scene(c, g, level) {
  const cam = g.cam, night = level.night;
  c.fillStyle = gradient(c, 0, 330, night ? '#0e1230' : '#6fb6ec', night ? '#3a3f78' : '#f4e6c8'); c.fillRect(0, 0, W, 330);
  if (night) for (let i = 0; i < 28; i++) { c.fillStyle = `rgba(255,255,255,${0.25 + 0.5 * ((i * 7) % 5) / 5})`; c.fillRect((i * 83) % W, (i * 37) % 160, 2, 2); }
  c.fillStyle = night ? '#242a52' : '#9bb0c8'; c.fillRect(0, cam.cy - 50, W, 400);
  const sc = new Scene3D(cam);
  // The dirt floor: tiles with a few painted lines for a sense of speed.
  const ground = new Scene3D(cam);
  const GX = A + APRON, GZ = B + APRON;
  for (let tx = -Math.ceil(GX / 34) * 34; tx < GX; tx += 34) for (let tz = -Math.ceil(GZ / 34) * 34; tz < GZ; tz += 34) {
    if (Math.hypot(tx + 17 - g.x, tz + 17 - g.z) > 430) continue;
    const k = ((Math.floor(tx / 34) * 7 + Math.floor(tz / 34) * 13) % 5 + 5) % 5, inside = tx + 34 <= A && tx >= -A && tz + 34 <= B && tz >= -B;
    ground.face([[tx, 0, tz], [tx + 34, 0, tz], [tx + 34, 0, tz + 34], [tx, 0, tz + 34]], inside ? ['#a8794b', '#b0804f', '#a07245', '#b38453', '#9c6e42'][k] : ['#8b8f98', '#838790', '#91959e', '#868a93', '#7d818a'][k]);
  }
  for (let z = -B + 20; z < B; z += 60) for (let x = -A; x < A; x += 34) if (Math.hypot(x + 17 - g.x, z - g.z) < 430) ground.face([[x, 0.05, z], [x + 34.5, 0.05, z], [x + 34.5, 0.05, z + 1.2], [x, 0.05, z + 1.2]], '#d9b88a');
  ground.flush(c);
  // Walls, stands and light towers.
  const cs = Math.sin(cam.yaw), cc = Math.cos(cam.yaw);
  for (const f of g.stands) { const d = (f.cx - cam.x) * cs + (f.cz - cam.z) * cc; if (d < -10 || d > 420) continue; sc.face(f.pts, f.color); }
  for (const [lx, lz] of [[-A - APRON - 30, -B - APRON - 30], [A + APRON + 30, -B - APRON - 30], [-A - APRON - 30, B + APRON + 30], [A + APRON + 30, B + APRON + 30]]) { sc.add([...box(0, 0, 0, 3, 95, 3, '#8a93a3'), ...box(0, 92, 0, 14, 7, 5, night ? '#fff6c0' : '#dfe6f0')], { x: lx, y: 0, z: lz }); }
  // Ramps, hills and cars.
  for (const r of g.ramps) sc.add(wedge(r.w, r.len, r.h, r.mega ? '#e0a526' : '#d9d9e0', r.mega ? '#c8412b' : '#e8604c'), { x: r.x, y: 0, z: r.z, yaw: r.yaw });
  for (const h of g.hills) { const pts = []; for (let i = 0; i < 10; i++) pts.push([h.x + Math.cos(i / 10 * TAU) * h.r, 0, h.z + Math.sin(i / 10 * TAU) * h.r]); for (let i = 0; i < 10; i++) { const j = (i + 1) % 10; sc.face([pts[i], pts[j], [h.x, h.h, h.z]], i % 2 ? '#a07245' : '#b38453'); } }
  for (const car of g.cars) { const d = (car.x - cam.x) * cs + (car.z - cam.z) * cc; if (d < -8 || d > 360) continue; const crushed = car.crushed >= 0; sc.add(carFaces(car.color, crushed), { x: car.x, y: car.y + (crushed ? 0 : 0), z: car.z, yaw: car.yaw }); }
  // The truck: body tilts with the suspension, wheels spin and steer.
  const pose = { x: g.x, y: g.y, z: g.z, yaw: g.yaw, pitch: g.pitch, roll: g.roll };
  {
    sc.add(truckFaces(g), pose);
    const wf = [];
    for (const [sx, sz, st] of [[-1, 5.8, 1], [1, 5.8, 1], [-1, -5.8, 0], [1, -5.8, 0]]) wf.push(...wheel(sx * 6.5, 4.5, sz, 4.5, 3.6, 12, g.spin * (sx), st ? g.steerVis : 0, '#1d1f26', '#cfd5df', '#34373f'));
    sc.add(wf, pose);
  }
  // A soft shadow under the truck.
  const sp = project(cam, g.x, g.terrain(g.x, g.z) + 0.1, g.z);
  sc.flush(c);
  if (sp) { c.fillStyle = `rgba(20,16,10,${clamp(0.3 - g.y * 0.012, 0.05, 0.3)})`; c.beginPath(); c.ellipse(sp.x, sp.y + 4, 36 * sp.s * 0.14 + 8, 11 * sp.s * 0.1 + 3, 0, 0, 7); c.fill(); }
  for (const d of g.dust) { const p = project(cam, d.x, d.y, d.z); if (!p) continue; const u = (g.now - d.t) / d.life; c.globalAlpha = 0.5 * (1 - u); c.fillStyle = '#d9c09a'; c.beginPath(); c.arc(p.x, p.y, d.size * p.s * 0.2 * (0.6 + u), 0, 7); c.fill(); }
  c.globalAlpha = 1;
  // HUD: nitro, speed and the on-screen buttons.
  c.fillStyle = 'rgba(29,27,22,.55)'; c.fillRect(20, 12, 120, 9); c.fillStyle = '#4aa0dc'; c.fillRect(20, 12, 120 * g.nitro / g.tank, 9); words(c, 'NITRO', 80, 36, 11, '#fffaf0', '#1d1b16');
  words(c, `${Math.round(g.speedNow * 1.6)} km/h`, W - 60, 24, 15, '#fffaf0', '#1d1b16');
  hudCombo(c, g);
  // Controls on screen: big buttons while driving, and the stick wherever it was touched.
  // Two big flat buttons on the right, away from the stick.
  const btn = (x, y, r, label, on) => { c.fillStyle = on ? 'rgba(255,212,92,.95)' : 'rgba(29,27,22,.55)'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.lineWidth = 4; c.strokeStyle = on ? '#fffaf0' : 'rgba(255,250,240,.85)'; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); words(c, label, x, y + 7, r > 50 ? 20 : 18, on ? '#1d1b16' : '#fffaf0'); };
  if (g.grounded) { btn(W - 64, 336, 44, 'HOP', g.now - (g.hopFlash ?? -9) < 0.2); btn(W - 64, 436, 54, 'NITRO', [...g.pad].some(n => n[0] === 'n')); } else btn(W - 64, 436, 54, 'SPIN', [...g.pad].some(n => n[0] === 's'));
  if (g.stick) {
    const s = g.stick, kx = clamp(s.x, s.x0 - 50, s.x0 + 50), ky = clamp(s.y, s.y0 - 50, s.y0 + 50);
    c.globalAlpha = 0.45; c.lineWidth = 4; c.strokeStyle = '#fffaf0'; c.beginPath(); c.arc(s.x0, s.y0, 50, 0, 7); c.stroke(); c.globalAlpha = 0.9; gem(c, '#fffaf0', kx, ky, 17, 17, { sides: 12, depth: 0.2 }); c.globalAlpha = 1;
    if (!g.grounded) { words(c, 'DIVE', s.x0, s.y0 - 62, 12, '#fffaf0', '#1d1b16'); words(c, 'TIP BACK', s.x0, s.y0 + 72, 12, '#fffaf0', '#1d1b16'); words(c, 'ROLL', s.x0 - 78, s.y0 + 4, 12, '#fffaf0', '#1d1b16'); words(c, 'ROLL', s.x0 + 78, s.y0 + 4, 12, '#fffaf0', '#1d1b16'); }
  } else if (g.now < 9) words(c, g.grounded ? 'Touch anywhere and drag to steer' : 'Touch and drag to flip and roll', W / 2 - 30, 330, 15, '#fffaf0', '#1d1b16');
  if ([...g.pad].some(n => n[0] === 'n')) words(c, 'NITRO!', W / 2, 400, 22, '#ffd45c', '#1d1b16');
  if (g.tumble?.phase === 'bounce') words(c, 'Steer to land on your wheels!', W / 2, 300, 15, '#ffd45c', '#1d1b16'); else if (!g.grounded && g.now > 1 && g.now < 45 && !g.stick) words(c, 'Drag anywhere: up dives, down tips back, sideways rolls', W / 2, 300, 14, 'rgba(255,250,240,.92)', '#1d1b16');
}
