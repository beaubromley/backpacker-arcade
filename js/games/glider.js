// Sky Glider: a little propeller plane in a big 3D world. Pick a city, steer with a stick, fly through the rings
// past the sights, grab coins and land the best score before time runs out.
import { poly, words, gem } from '../lowpoly.js';
import { W, H, base, clamp, random } from '../kit.js';
import { cam, setCam, toView, fillView, project, solid, hex, mix, fogged, F, CY, NEAR, LIGHT } from '../mini3d.js';
import { buildWorld, drawWorld, HALF } from '../world.js';
import { PLACES } from '../places.js';

const STICK = 46, BOOST = { get x() { return W - 46; }, y: 468, r: 31 }, BRAKE = { get x() { return W - 46; }, y: 384, r: 31 };
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));

export default {
  id: 'glider', title: 'Sky Glider', tag: 'Action', color: '#1f5f9e', deep: true, wide: true, tapKey: false, previewTime: 1.2,
  blurb: 'Fly a plane over ten real cities in 3D. Loop through the rings past famous sights and grab coins.',
  how: 'Drag anywhere like a joystick: left and right to turn, up to dive, down to climb. Hold the BOOST button for speed, or the BRAKE button to slow down and turn much tighter. Fly through the gold ring and follow the arrow to the next one.',
  keys: 'Arrow keys or WASD to steer (up dives, down climbs), Space or X to boost, Shift or Z to brake.',
  levels: PLACES.map((p, i) => ({ name: p.name, place: p.id, blurb: p.blurb, seconds: p.seconds, stars: p.stars ?? [1000, 1700, 2300] })),
  upgrades: [
    { id: 'engine', name: 'Engine', desc: 'A faster cruising speed.', max: 5, cost: l => [25, 55, 95, 150, 230][l] },
    { id: 'wings', name: 'Wings', desc: 'Tighter, quicker turns.', max: 5, cost: l => [25, 55, 95, 150, 230][l] },
    { id: 'tank', name: 'Fuel tank', desc: 'A bigger tank for longer boosts.', max: 5, cost: l => [25, 55, 95, 150, 230][l] },
    { id: 'launch', name: 'Coin magnet', desc: 'Grab coins from farther away.', max: 5, cost: l => [20, 45, 80, 130, 200][l] },
  ],
  make(level, rand, up = {}) {
    const place = PLACES.find(p => p.id === level.place) ?? PLACES[0], w = buildWorld(place, random(11 + PLACES.indexOf(place)));
    const eng = up.engine ?? 0, wing = up.wings ?? 0, tank = up.tank ?? 0, mag = up.launch ?? 0;
    const cruise = 250 * (1 + 0.05 * eng), turnRate = 1.45 + 0.12 * wing, maxFuel = 100 + 25 * tank, reach = 30 + 5 * mag;
    const st = place.start, y0 = w.groundAt(st.x, st.z) + st.agl;
    // The rings, each facing along the route.
    const pts = [[st.x, y0, st.z], ...place.rings.map(([x, z, agl]) => [x, Math.max(w.groundAt(x, z) + 60, w.groundAt(x, z) + agl), z])];
    const rings = place.rings.map((_, i) => {
      const p = pts[i + 1], a = pts[i], b = pts[i + 2] ?? [p[0] + (p[0] - a[0]), p[1], p[2] + (p[2] - a[2])];
      let n = [b[0] - a[0], 0, b[2] - a[2]]; const l = Math.hypot(...n) || 1; n = n.map(v => v / l);
      return w.addDyn({ kind: 'ring', x: p[0], y: p[1], z: p[2], n, r: 90, done: false, idx: i });
    });
    const coins = [];
    for (let i = 0; i < rings.length; i++) {
      const a = i ? rings[i - 1] : { x: st.x, y: y0, z: st.z }, b = rings[i], n = 7;
      for (let k = 1; k <= n; k++) { const t = k / (n + 1), x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, y = Math.max(w.groundAt(x, z) + 30, a.y + (b.y - a.y) * t + Math.sin(t * Math.PI) * 24); coins.push(w.addDyn({ kind: 'coin', x, y, z, got: false, ph: k })); }
      if (i % 3 === 1) for (let k = 0; k < 8; k++) { const t = k * Math.PI / 4, ux = b.n[2], uz = -b.n[0]; coins.push(w.addDyn({ kind: 'coin', x: b.x + Math.cos(t) * 46 * ux, y: b.y + Math.sin(t) * 46, z: b.z + Math.cos(t) * 46 * uz, got: false, ph: k })); }
    }
    for (let k = 0; k < 64; k++) { const x = (rand() - 0.5) * HALF * 1.9, z = (rand() - 0.5) * HALF * 1.9; w.addDyn({ kind: 'cloud', x, y: (place.cloud ?? 480) + rand() * 480, z, s: 60 + rand() * 90 }); }
    const sky0 = hex(place.sky[0]), sky1 = hex(place.sky[1]);
    return base({
      level, w, place, rings, coins, next: 0, got: 0, bull: 0, bumps: 0, bumpAt: -9, ding: -9, tNext: 0,
      x: st.x, y: y0, z: st.z, yaw: st.yaw, pitch: 0, roll: 0, speed: cruise, fuel: maxFuel, maxFuel, boosting: false, camYaw: st.yaw, stick: null, boostId: null, brakeId: null, braking: false, ai: null, final: false, prevS: null, msgAt: -9,
      hud() { return `Ring ${Math.min(this.next + 1, rings.length)}/${rings.length}`; },
      axes() {
        if (this.ai) return { brake: false, ...this.ai };
        const k = this.keys; let ax = 0, ay = 0;
        if (this.stick) { ax = clamp((this.stick.x - this.stick.x0) / STICK, -1, 1); ay = clamp((this.stick.y - this.stick.y0) / STICK, -1, 1); }
        if (k.has('ArrowLeft') || k.has('KeyA')) ax -= 1; if (k.has('ArrowRight') || k.has('KeyD')) ax += 1; if (k.has('ArrowUp') || k.has('KeyW')) ay -= 1; if (k.has('ArrowDown') || k.has('KeyS')) ay += 1;
        return { ax: clamp(ax, -1, 1), ay: clamp(ay, -1, 1), boost: this.boostId !== null || k.has('Space') || k.has('KeyX'), brake: this.ai ? false : this.brakeId !== null || k.has('ShiftLeft') || k.has('ShiftRight') || k.has('KeyZ') };
      },
      down(x, y, id) {
        if (Math.hypot(x - BOOST.x, y - BOOST.y) < BOOST.r + 12) { this.boostId = id; return; }
        if (Math.hypot(x - BRAKE.x, y - BRAKE.y) < BRAKE.r + 12) { this.brakeId = id; return; }
        if (!this.stick) this.stick = { id, x0: x, y0: y, x, y };
      },
      move(x, y, id) { if (this.stick && this.stick.id === id) { this.stick.x = x; this.stick.y = y; } },
      up(x, y, from, id) { if (this.boostId === id) this.boostId = null; if (this.brakeId === id) this.brakeId = null; if (this.stick && this.stick.id === id) this.stick = null; },
      calc() { return Math.max(0, this.got * 100 + this.bull * 50 + this.coinN * 10 - this.bumps * 15); },
      coinN: 0,
      lock() { this.gems = this.coinN + this.got * 2; if (!this.final) { this.final = true; } this.score = this.calc() + (this.win ? Math.round(Math.max(0, level.seconds - this.now) * 5) : 0); },
      bump(why) { if (this.now - this.bumpAt < 1) return; this.bumpAt = this.now; this.bumps++; this.speed *= 0.65; this.pitch = Math.max(this.pitch, 0.4); this.say(why, '#c43d2b'); this.sfx('thud'); this.fx.shake(this.now, 5); },
      update(dt, t) {
        if (this.final) return;
        const { ax, ay, boost, brake } = this.axes();
        this.braking = !!brake;
        this.boosting = boost && this.fuel > 0 && !this.braking;
        this.fuel = clamp(this.fuel + (this.boosting ? -28 : 7) * dt, 0, maxFuel);
        this.yaw += ax * turnRate * (this.braking ? 1.8 : 1) * dt;
        this.roll += (ax * 0.8 - this.roll) * Math.min(1, 5 * dt);
        this.pitch += (ay * 0.88 - this.pitch) * Math.min(1, 4.5 * dt);
        const target = (this.braking ? cruise * 0.45 : cruise + (this.boosting ? 170 : 0)) - (this.pitch > 0 ? this.pitch * 60 : this.pitch * 110);
        this.speed += (target - this.speed) * Math.min(1, (this.braking ? 2.4 : 1.3) * dt); this.speed = clamp(this.speed, this.braking ? 90 : 140, 560);
        const cp = Math.cos(this.pitch), px = this.x, py = this.y, pz = this.z;
        this.x += Math.sin(this.yaw) * cp * this.speed * dt; this.z += Math.cos(this.yaw) * cp * this.speed * dt; this.y += Math.sin(this.pitch) * this.speed * dt;
        if (this.y > 2000) { this.y = 2000; this.pitch = Math.min(this.pitch, 0); }
        const lim = HALF - 80; if (Math.abs(this.x) > lim || Math.abs(this.z) > lim) { this.x = clamp(this.x, -lim, lim); this.z = clamp(this.z, -lim, lim); if (t - this.msgAt > 3) { this.msgAt = t; this.say('Edge of the map: turn back', '#c43d2b'); } }
        for (const c of w.colliders) {
          const dx = this.x - c.x, dz = this.z - c.z, d = Math.hypot(dx, dz) || 0.01, top = c.cone ? c.h * Math.max(0, 1 - d / c.r) : c.h;
          if (d < c.r + 10 && this.y < top + 12) { const k = (c.r + 10 - d) / d; this.x += dx * k; this.z += dz * k; this.bump('Bump!'); }
        }
        const g = w.groundAt(this.x, this.z);
        if (this.y < g + 11) { this.y = g + 12; if (this.pitch < 0.2) this.bump('Too low!'); }
        // Rings, in order.
        const r = rings[this.next];
        if (r) {
          const sg = (this.x - r.x) * r.n[0] + (this.z - r.z) * r.n[2], s0 = (px - r.x) * r.n[0] + (pz - r.z) * r.n[2];
          if (s0 * sg <= 0 && s0 !== sg) {
            const u = s0 / (s0 - sg), cx = px + (this.x - px) * u, cy = py + (this.y - py) * u, cz = pz + (this.z - pz) * u, d = Math.hypot(cx - r.x, cy - r.y, cz - r.z);
            if (d < r.r * 1.2) {
              r.done = true; this.got++; this.next++; this.sfx('win'); const bull = d < 26; if (bull) { this.bull++; this.say('Bullseye! +150', '#1f5f9e'); } else this.say('Ring! +100', '#1f7a4a');
              this.fx.burst(t, W / 2, 200, ['#ffd45c', '#ffffff', '#7ae0a4'], { n: 18, speed: 200 });
              if (this.next >= rings.length) { this.win = true; const bonus = Math.round(Math.max(0, level.seconds - t) * 5); this.say(`Course clear! +${bonus} time bonus`, '#1f5f9e'); this.score = this.calc() + bonus; this.end(true); this.outro = 2; }
            }
          }
        }
        for (const c of coins) if (!c.got && Math.abs(c.x - this.x) < reach && Math.abs(c.z - this.z) < reach && Math.abs(c.y - this.y) < reach && Math.hypot(c.x - this.x, c.y - this.y, c.z - this.z) < reach) { c.got = true; this.coinN++; if (t - this.ding > 0.05) { this.ding = t; this.sfx('ding'); } }
        if (!this.finished) this.score = this.calc();
        // Chase camera.
        this.camYaw += wrapA(this.yaw - this.camYaw) * Math.min(1, 3.4 * dt);
        const d = 104, hgt = 30 + this.pitch * 20, cx = this.x - Math.sin(this.camYaw) * d, cz = this.z - Math.cos(this.camYaw) * d, cy = Math.max(w.groundAt(cx, cz) + 10, this.y + hgt - this.pitch * 30);
        setCam(cx, cy, cz, this.camYaw, this.pitch * 0.55 - 0.13);
        cam.fog = hex(place.fog); cam.near = 800; cam.far = 3100;
      },
      draw(c) { scene(c, this, place, sky0, sky1); },
    });
  },
};

// ---- The plane, built once in its own space (x right, y up, z forward) and moved each frame.
function prismZ(r0, r1, z0, z1, sides, color) {
  const ring = (r, z) => Array.from({ length: sides }, (_, i) => { const t = i * Math.PI * 2 / sides; return [r * Math.cos(t), r * Math.sin(t), z]; }), a = ring(r0, z0), b = ring(Math.max(r1, 0.2), z1), f = [];
  for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; f.push([a[i], a[j], b[j], b[i]]); }
  return solid(f, color);
}
const lb = (x, y0, z, ww, h, d, color) => { const s = solid([[[-ww / 2, 0, -d / 2], [ww / 2, 0, -d / 2], [ww / 2, h, -d / 2], [-ww / 2, h, -d / 2]], [[-ww / 2, 0, d / 2], [ww / 2, 0, d / 2], [ww / 2, h, d / 2], [-ww / 2, h, d / 2]], [[-ww / 2, h, -d / 2], [ww / 2, h, -d / 2], [ww / 2, h, d / 2], [-ww / 2, h, d / 2]], [[-ww / 2, 0, -d / 2], [ww / 2, 0, -d / 2], [ww / 2, 0, d / 2], [-ww / 2, 0, d / 2]], [[-ww / 2, 0, -d / 2], [-ww / 2, 0, d / 2], [-ww / 2, h, d / 2], [-ww / 2, h, -d / 2]], [[ww / 2, 0, -d / 2], [ww / 2, 0, d / 2], [ww / 2, h, d / 2], [ww / 2, h, -d / 2]]], color); for (const f of s.faces) f.v = f.v.map(v => [v[0] + x, v[1] + y0, v[2] + z]); s.x += x; s.y += y0; s.z += z; for (const f of s.faces) f.c = [f.c[0] + x, f.c[1] + y0, f.c[2] + z]; return s; };
const PLANE = [
  prismZ(3.4, 3.4, -12, 9, 8, '#f4efe3'), prismZ(3.4, 1, 9, 14, 8, '#d9452f'), prismZ(2.2, 3.4, -18, -12, 8, '#f4efe3'),
  lb(0, -0.7, 1, 38, 1.4, 8, '#d9452f'), lb(0, -0.2, 1, 38, 0.4, 4.5, '#f4efe3'), lb(0, 0.3, -17, 15, 1, 4.5, '#d9452f'), lb(0, 0, -16, 1.4, 9, 6, '#d9452f'),
  lb(0, 3.2, 0, 4.4, 2.2, 6, '#8fd0ee'), lb(-5, -4.4, 3, 1.2, 3, 1.2, '#333'), lb(5, -4.4, 3, 1.2, 3, 1.2, '#333'),
];
function drawPlane(c, g) {
  const sy = Math.sin(g.yaw), cy = Math.cos(g.yaw), sp = Math.sin(g.pitch), cp = Math.cos(g.pitch), sr = Math.sin(g.roll), cr = Math.cos(g.roll);
  const fwd = [sy * cp, sp, cy * cp], r0 = [cy, 0, -sy], u0 = [-sy * sp, cp, -cy * sp];
  const right = r0.map((v, i) => v * cr - u0[i] * sr), up = u0.map((v, i) => v * cr + r0[i] * sr);
  const tf = v => [g.x + right[0] * v[0] + up[0] * v[1] + fwd[0] * v[2], g.y + right[1] * v[0] + up[1] * v[1] + fwd[1] * v[2], g.z + right[2] * v[0] + up[2] * v[1] + fwd[2] * v[2]];
  const rn = n => [right[0] * n[0] + up[0] * n[1] + fwd[0] * n[2], right[1] * n[0] + up[1] * n[1] + fwd[1] * n[2], right[2] * n[0] + up[2] * n[1] + fwd[2] * n[2]];
  const solids = PLANE.map(s => ({ s, c: tf([s.x, s.y, s.z]) })); solids.sort((a, b) => Math.hypot(b.c[0] - cam.x, b.c[1] - cam.y, b.c[2] - cam.z) - Math.hypot(a.c[0] - cam.x, a.c[1] - cam.y, a.c[2] - cam.z));
  for (const { s } of solids) for (const f of s.faces) {
    const n = rn(f.n), fc = tf(f.c);
    if (n[0] * (cam.x - fc[0]) + n[1] * (cam.y - fc[1]) + n[2] * (cam.z - fc[2]) <= 0) continue;
    const lit = 0.55 + 0.5 * Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);
    fillView(c, f.v.map(v => toView(...tf(v), [0, 0, 0]).slice()), `rgb(${Math.min(255, f.base[0] * lit) | 0},${Math.min(255, f.base[1] * lit) | 0},${Math.min(255, f.base[2] * lit) | 0})`, true);
  }
  // The propeller: a blur disc with a spinning blade.
  const nose = project(...tf([0, 0, 14.5]));
  if (nose) { const rr = 9 * F / nose[2]; c.fillStyle = 'rgba(50,55,65,.22)'; c.beginPath(); c.ellipse(nose[0], nose[1], rr, rr, 0, 0, 7); c.fill(); const a = g.now * 60; c.strokeStyle = 'rgba(40,40,50,.8)'; c.lineWidth = Math.max(1.5, 1.4 * F / nose[2]); c.beginPath(); c.moveTo(nose[0] + Math.cos(a) * rr, nose[1] + Math.sin(a) * rr); c.lineTo(nose[0] - Math.cos(a) * rr, nose[1] - Math.sin(a) * rr); c.stroke(); }
}

function drawDyn(g) {
  return (c, o) => {
    if (o.kind === 'cloud') {
      const p = project(o.x, o.y, o.z); if (!p || p[2] > cam.far) return; const rr = o.s * F / p[2], col = fogged([250, 250, 252], p[2]);
      c.fillStyle = col; c.globalAlpha = 0.92; for (const [dx, dy, k] of [[0, 0, 1], [-0.9, 0.2, 0.7], [0.9, 0.15, 0.75], [0.25, -0.35, 0.65]]) { c.beginPath(); c.ellipse(p[0] + dx * rr, p[1] + dy * rr * 0.5, rr * k, rr * k * 0.55, 0, 0, 7); c.fill(); } c.globalAlpha = 1; return;
    }
    if (o.kind === 'coin') {
      if (o.got) return; const p = project(o.x, o.y, o.z); if (!p || p[2] > 2200) return; const rr = Math.max(2, 10 * F / p[2]), sq = Math.abs(Math.cos(g.now * 4 + o.ph));
      poly(c, '#f5c542', [[p[0], p[1] - rr], [p[0] + rr * 0.8 * sq, p[1]], [p[0], p[1] + rr], [p[0] - rr * 0.8 * sq, p[1]]]); poly(c, '#fff0a0', [[p[0], p[1] - rr], [p[0] - rr * 0.8 * sq, p[1]], [p[0], p[1]]]); return;
    }
    if (o.kind === 'ring') {
      if (o.done) return; const cur = g.rings[g.next] === o, n = o.n, ux = n[2], uz = -n[0];
      const seg = 22, pts = Array.from({ length: seg + 1 }, (_, k) => { const t = k * Math.PI * 2 / seg; return project(o.x + Math.cos(t) * o.r * ux, o.y + Math.sin(t) * o.r, o.z + Math.cos(t) * o.r * uz); });
      const d = Math.hypot(o.x - cam.x, o.y - cam.y, o.z - cam.z); if (d > 2600) return;
      if (cur) { const top = project(o.x, o.y + o.r, o.z), hi = project(o.x, o.y + 900, o.z); if (top && hi) { const gr = c.createLinearGradient(0, top[1], 0, hi[1]); gr.addColorStop(0, 'rgba(255,230,120,.7)'); gr.addColorStop(1, 'rgba(255,230,120,0)'); c.strokeStyle = gr; c.lineWidth = Math.max(3, 10 * F / top[2]); c.beginPath(); c.moveTo(top[0], top[1]); c.lineTo(hi[0], hi[1]); c.stroke(); } }
      c.lineCap = 'round'; c.strokeStyle = cur ? '#ffd23c' : 'rgba(255,255,255,.6)';
      for (let k = 0; k < seg; k++) { const a = pts[k], b = pts[k + 1]; if (!a || !b) continue; c.lineWidth = Math.max(1.5, (cur ? 9 : 5) * F / a[2]); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
      if (cur) { c.strokeStyle = 'rgba(255,255,255,.65)'; for (let k = 0; k < seg; k++) { const a = pts[k], b = pts[k + 1]; if (!a || !b) continue; c.lineWidth = Math.max(0.8, 2.5 * F / a[2]); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); } }
    }
  };
}

function scene(c, g, place, sky0, sky1) {
  const hy = CY + F * Math.tan(cam.pitch);
  c.save(); c.translate(W / 2, 260); c.rotate(-g.roll * 0.3); c.translate(-W / 2, -260);
  const top = -260, gr = c.createLinearGradient(0, top, 0, Math.max(top + 10, hy)); gr.addColorStop(0, `rgb(${sky0.map(Math.round)})`); gr.addColorStop(1, `rgb(${sky1.map(Math.round)})`);
  c.fillStyle = gr; c.fillRect(-300, top, W + 600, Math.max(0, hy - top) + 2);
  c.fillStyle = `rgb(${hex(place.fog).join(',')})`; c.fillRect(-300, hy, W + 600, 800);
  const sun = project(cam.x + 3000, cam.y + 1800, cam.z + 3200); if (sun && sun[2] > 0) { c.fillStyle = 'rgba(255,244,190,.9)'; c.beginPath(); c.arc(sun[0], sun[1], 26, 0, 7); c.fill(); }
  const pl = g.w.cellOf(g.x, g.z), gy = g.w.groundAt(g.x, g.z) + 0.6;
  drawWorld(c, g.w, drawDyn(g), (i, j) => {
    if (pl >= 0 && j * 56 + i === pl) { const s = clampShadow(g.y - gy), pts = Array.from({ length: 8 }, (_, k) => { const t = k * Math.PI / 4; return toView(g.x + Math.cos(t) * 16 * s + 2, gy, g.z + Math.sin(t) * 16 * s + 2, [0, 0, 0]).slice(); }); fillView(c, pts, 'rgba(10,20,30,.32)'); }
  });
  drawPlane(c, g);
  if (g.boosting) { c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1.5; for (let k = 0; k < 14; k++) { const a = k * 0.45 + g.now * 3, r0 = 110 + (k * 37 % 60), r1 = r0 + 60; c.beginPath(); c.moveTo(W / 2 + Math.cos(a) * r0, 232 + Math.sin(a) * r0 * 1.3); c.lineTo(W / 2 + Math.cos(a) * r1, 232 + Math.sin(a) * r1 * 1.3); c.stroke(); } }
  c.restore();
  hud(c, g, place);
}
const clampShadow = h => Math.max(0.5, 1.2 - h / 300);

function hud(c, g, place) {
  // Next ring: an arrow that turns with you, with the distance.
  const r = g.rings[g.next];
  if (r) {
    const dx = r.x - g.x, dz = r.z - g.z, dy = r.y - g.y, rel = wrapA(Math.atan2(dx, dz) - g.yaw), dist = Math.hypot(dx, dz);
    c.save(); c.translate(W / 2, 62); c.rotate(rel); c.globalAlpha = 0.95; poly(c, '#ffd23c', [[0, -22], [15, 12], [0, 5], [-15, 12]]); poly(c, '#c9971c', [[0, -22], [15, 12], [0, 5]]); c.restore();
    words(c, `${Math.round(dist / 10)}m`, W / 2, 94, 13, '#fffaf0', '#1d1b16');
    if (Math.abs(dy) > 50) words(c, dy > 0 ? 'UP' : 'DOWN', W / 2 + 52, 66, 12, '#ffd23c', '#1d1b16');
    const p = project(r.x, r.y, r.z); if (p && p[0] > 8 && p[0] < W - 8 && p[1] > 70 && p[1] < 430) { c.strokeStyle = '#ffd23c'; c.lineWidth = 2; c.beginPath(); c.moveTo(p[0] - 9, p[1] - 21); c.lineTo(p[0], p[1] - 12); c.lineTo(p[0] + 9, p[1] - 21); c.stroke(); }
  }
  // The sight you are near.
  let best = null, bd = 1300; for (const l of g.w.labels) { const d = Math.hypot(l.x - g.x, l.z - g.z); if (d < bd) { bd = d; best = l; } }
  if (best) { c.globalAlpha = clamp((1300 - bd) / 400, 0, 1); words(c, best.name, W / 2, 122, 17, '#fffaf0', '#1d1b16'); c.globalAlpha = 1; }
  if (g.now < 4) { c.globalAlpha = clamp(4 - g.now, 0, 1); words(c, place.name, W / 2, 150, 26, '#fffaf0', '#1f3f6e'); words(c, 'Fly through the gold ring', W / 2, 176, 14, '#fffaf0', '#1f3f6e'); c.globalAlpha = 1; }
  // Stick and boost.
  if (g.stick) { const s = g.stick, k = Math.hypot(s.x - s.x0, s.y - s.y0), m = k > STICK ? STICK / k : 1; c.globalAlpha = 0.4; gem(c, '#ffffff', s.x0, s.y0, STICK, STICK, { sides: 18, depth: 0 }); c.globalAlpha = 0.9; gem(c, '#1f5f9e', s.x0 + (s.x - s.x0) * m, s.y0 + (s.y - s.y0) * m, 18, 18, { sides: 12, depth: 0.3 }); c.globalAlpha = 1; }
  else if (g.now < 9) { c.globalAlpha = 0.7; words(c, 'Drag to steer', 100, 470, 15, '#fffaf0', '#1d1b16'); c.globalAlpha = 1; }
  c.fillStyle = g.braking ? '#2f9bf0' : '#1f6fb8'; c.strokeStyle = '#0d3a66'; c.lineWidth = 3; c.beginPath(); c.arc(BRAKE.x, BRAKE.y, BRAKE.r, 0, 7); c.fill(); c.stroke();
  words(c, 'BRAKE', BRAKE.x, BRAKE.y + 1, 13, '#fffaf0', '#12385e');
  const on = g.boosting, f = g.fuel / g.maxFuel;
  c.fillStyle = on ? '#ff8a1f' : '#d93a22'; c.strokeStyle = '#7a1f12'; c.lineWidth = 3; c.beginPath(); c.arc(BOOST.x, BOOST.y, BOOST.r, 0, 7); c.fill(); c.stroke();
  c.strokeStyle = '#ffd45c'; c.lineWidth = 5; c.beginPath(); c.arc(BOOST.x, BOOST.y, BOOST.r + 5, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); c.stroke();
  words(c, 'BOOST', BOOST.x, BOOST.y + 1, 13, '#fffaf0', '#7a1f12');
  words(c, `Coins ${g.coinN}`, W - 60, 40, 12, '#ffe27a', '#1d1b16');
}
