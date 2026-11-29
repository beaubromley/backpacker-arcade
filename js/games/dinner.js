// Dino Dinner: eat smaller dinosaurs to grow, and run from the bigger ones. Reach the size on the level to rule the valley.
import { shade, poly, gem, beam, shadow, words } from '../lowpoly.js';
import { W, H, base, clamp, lerp, dist, GOOD, BAD, GREAT } from '../kit.js';

// Bigger eats smaller, however slightly. Only dinos of exactly the same size (within TIE) are a tie, and they bounce off each other.
const TIE = 0.75, DASH = 1.7, PAD = [82, 428, 56], SPRINT = { get 0() { return W - 70; }, 1: 436, 2: 48 };
const PALS = [['#43a65a', '#e8d28a'], ['#e8a02c', '#f4e3a8'], ['#4aa0dc', '#d5ecf8'], ['#b47ad9', '#ecd9f6'], ['#e8604c', '#f6d2c8'], ['#7ac27a', '#e0f2c8'], ['#5fb7b0', '#d0eeea']];
const SKIN = { raptor: 0, stego: 1, trike: 2, rex: 3, spino: 4 };
const kindFor = r => r < 14 ? 'raptor' : r < 26 ? 'stego' : r < 42 ? 'trike' : r < 62 ? 'rex' : 'spino';
// Speed barely drops with size, so big dinos are not helpless and small ones cannot always flee. You are a little quicker than a rival your size.
const speedFor = r => Math.max(84, 116 - r * 0.3);
const wrapA = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

export default {
  id: 'dinner', title: 'Dino Dinner', tag: 'Action', color: '#e8a02c', deep: true, wide: true, tapKey: false,
  blurb: 'Eat smaller dinosaurs and you grow. Bump into a bigger one and you are lunch. Rule the valley.',
  how: 'Use the control pad on the left to steer and hold SPRINT on the right to run. The bigger dino eats the smaller one, so watch the sizes and bite with your mouth. Small dinos make you a little bigger; big ones make you much bigger.',
  keys: 'Arrow keys or WASD to steer, space to sprint. With a mouse, click and drag the pad.',
  levels: [
    { name: 'Hatchling Meadow', world: 1100, count: 26, r0: 12, goal: 44, pred: 0.08, seconds: 90, stars: [800, 1500, 2300] },
    { name: 'Fern Forest', world: 1300, count: 30, r0: 12, goal: 54, pred: 0.12, seconds: 100, stars: [800, 1500, 2300] },
    { name: 'Muddy Swamp', world: 1500, count: 34, r0: 12, goal: 64, pred: 0.16, seconds: 110, stars: [800, 1500, 2400] },
    { name: 'Volcano Valley', world: 1700, count: 38, r0: 12, goal: 74, pred: 0.2, seconds: 120, stars: [800, 1500, 2400] },
    { name: 'Apex Island', world: 1900, count: 42, r0: 12, goal: 86, pred: 0.24, seconds: 130, stars: [800, 1500, 2400] },
  ],
  make(level, rand) {
    const WORLD = level.world, mk = (r, x, y, extra = {}) => ({ x, y, r, area: r * r, ang: rand() * 6.28, speed: 0, vx: 0, vy: 0, pal: PALS[Math.floor(rand() * PALS.length)], phase: rand() * 6, tx: x, ty: y, think: rand(), bold: rand(), tail: [], chomp: 0, ...extra });
    const g = base({
      level, W: WORLD, p: mk(level.r0, WORLD / 2, WORLD / 2, { pal: PALS[0], you: true }), ais: [], bits: [], plants: [], lives: 3, safe: 2, eaten: 0, points: 0, dashing: false, stamina: 100, aim: null, stick: null, cam: { x: WORLD / 2, y: WORLD / 2, z: 0.9 }, flash: 0, winAt: 0, kinds: {}, pad: new Set(), keyDir: [0, 0],
      hud() { return `Size ${Math.round(this.p.r)}/${level.goal}`; },
      // A control pad on the bottom left steers and a SPRINT button sits on the bottom right.
      down(x, y, id) {
        if (Math.hypot(x - SPRINT[0], y - SPRINT[1]) < SPRINT[2] + 12) { this.pad.add(id); return; }
        if (!this.stick && (Math.hypot(x - PAD[0], y - PAD[1]) < PAD[2] + 34 || (x < 190 && y > 330))) { this.stick = { id, x: clamp(x, PAD[0] - PAD[2], PAD[0] + PAD[2]), y: clamp(y, PAD[1] - PAD[2], PAD[1] + PAD[2]) }; this.padMove(x, y); }
      },
      move(x, y, id) { if (this.stick && this.stick.id === id) this.padMove(x, y); },
      up(x, y, from, id) { this.pad.delete(id); if (this.stick && this.stick.id === id) this.stick = null; },
      padMove(x, y) { const dx = x - PAD[0], dy = y - PAD[1], d = Math.hypot(dx, dy) || 1, m = Math.min(d, PAD[2]); this.stick.x = PAD[0] + dx / d * m; this.stick.y = PAD[1] + dy / d * m; },
      hover(x, y) { if (!this.aim && !this.stick && !this.touch) this.mouse = { x, y }; },
      lock() { this.gems = Math.floor(this.score / 200); },
      spawn(fresh) {
        const p = this.p;
        // Mix of food, rivals and a few big ones, scaled to how big you are.
        // Small snacks, a few big juicy ones you can just barely eat, rivals about your size, and the occasional giant.
        const roll = rand(), ratio = roll < 0.46 ? 0.35 + rand() * 0.3 : roll < 0.66 ? 0.7 + rand() * 0.14 : roll < 1 - level.pred ? (rand() < 0.5 ? 0.86 + rand() * 0.08 : 1.08 + rand() * 0.12) : 1.4 + rand() * 1.0;
        const r = clamp(p.r * ratio, 6, 130);
        for (let tries = 0; tries < 12; tries++) {
          const a = rand() * Math.PI * 2, d = fresh ? 150 + rand() * (WORLD / 2.2) : 260 + rand() * 260, x = clamp(p.x + Math.cos(a) * d, 40, WORLD - 40), y = clamp(p.y + Math.sin(a) * d, 40, WORLD - 40);
          if (dist(x, y, p.x, p.y) > 170 + p.r * 2) { this.ais.push(mk(r, x, y)); return; }
        }
      },
      update(dt, t) {
        const p = this.p;
        if (!this.ais.length && !this.started) { this.started = true; for (let i = 0; i < level.count; i++) this.spawn(true); for (let i = 0; i < 40; i++) this.plants.push({ x: 40 + rand() * (WORLD - 80), y: 40 + rand() * (WORLD - 80), got: false, born: 0 }); }
        const k = this.keys, kx = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0), ky = (k.has('ArrowDown') || k.has('KeyS') ? 1 : 0) - (k.has('ArrowUp') || k.has('KeyW') ? 1 : 0);
        // Steering: toward the finger (or the mouse), or the keys.
        let dx = 0, dy = 0, mag = 0;
        const sc = this.cam.z, sx = W / 2, sy = 260;
        if (kx || ky) { dx = kx; dy = ky; mag = 1; }
        else if (this.stick) { const ox = this.stick.x - PAD[0], oy = this.stick.y - PAD[1], od = Math.hypot(ox, oy); if (od > 7) { dx = ox / od; dy = oy / od; mag = clamp((od - 7) / (PAD[2] - 12), 0.35, 1); } }
        else if (this.aim || this.mouse) { const tp = this.aim ?? this.mouse, ax = (tp.x - sx) / sc - (p.x - this.cam.x), ay = (tp.y - (this.touch ? 40 : 0) * 0 - sy) / sc - (p.y - this.cam.y), d = Math.hypot(ax, ay); if (d > 4) { dx = ax / d; dy = ay / d; mag = clamp(d / (p.r * 2.5), 0.25, 1); } }
        const dash = (k.has('Space') || this.pad.size > 0) && this.stamina > 5 && mag > 0;
        this.stamina = clamp(this.stamina + (dash ? -45 : 14) * dt, 0, 100);
        const top = speedFor(p.r) * 1.1 * (dash ? DASH : 1) * mag;
        p.vx += (dx * top - p.vx) * Math.min(1, dt * 6); p.vy += (dy * top - p.vy) * Math.min(1, dt * 6);
        this.move1(p, dt); if (mag > 0.05) p.ang += wrapA(Math.atan2(dy, dx) - p.ang) * Math.min(1, dt * 9);
        this.dashing = dash; this.safe = Math.max(0, this.safe - dt); this.flash = Math.max(0, this.flash - dt); p.chomp = Math.max(0, p.chomp - dt * 4);
        // The others think a few times a second.
        for (const d of this.ais) {
          d.think -= dt; d.chomp = Math.max(0, d.chomp - dt * 4);
          if (d.eatenBy) { const e = d.eatenBy; d.x += (e.x - d.x) * Math.min(1, dt * 14); d.y += (e.y - d.y) * Math.min(1, dt * 14); d.r *= 1 - 5 * dt; if (d.r < 2) d.gone = true; continue; }
          if (d.think <= 0) {
            d.think = 0.25 + rand() * 0.25; const sight = 120 + d.r * 2.4; let threat = null, td = 1e9, prey = null, pd = 1e9;
            for (const o of [p, ...this.ais]) { if (o === d || o.eatenBy) continue; const dd = dist(o.x, o.y, d.x, d.y); if (dd > sight) continue; if (o.r > d.r + TIE && dd < td) { td = dd; threat = o; } else if (d.r > o.r + TIE && dd < pd) { pd = dd; prey = o; } }
            if (threat) { const a = Math.atan2(d.y - threat.y, d.x - threat.x) + (rand() - 0.5) * 0.4; d.tx = d.x + Math.cos(a) * 160; d.ty = d.y + Math.sin(a) * 160; d.mode = 'flee'; }
            else if (prey && d.bold > 0.55) { d.tx = prey.x; d.ty = prey.y; d.mode = 'hunt'; }
            else if (dist(d.x, d.y, d.tx, d.ty) < 30 || rand() < 0.25) { d.tx = clamp(d.x + (rand() - 0.5) * 420, 50, WORLD - 50); d.ty = clamp(d.y + (rand() - 0.5) * 420, 50, WORLD - 50); d.mode = 'wander'; }
          }
          const ax = d.tx - d.x, ay = d.ty - d.y, ad = Math.hypot(ax, ay) || 1, sp = speedFor(d.r) * (d.mode === 'flee' || d.mode === 'hunt' ? 1 : 0.55) * (ad < 24 ? 0.4 : 1);
          d.vx += (ax / ad * sp - d.vx) * Math.min(1, dt * 4); d.vy += (ay / ad * sp - d.vy) * Math.min(1, dt * 4); this.move1(d, dt); d.ang += wrapA(Math.atan2(d.vy, d.vx) - d.ang) * Math.min(1, dt * 7);
        }
        // Eating: a dino that is a fifth bigger than another, and touching it, swallows it.
        const all = [p, ...this.ais];
        for (const a of all) {
          if (a.eatenBy) continue;
          for (const b of all) {
            if (a === b || b.eatenBy) continue;
            if (Math.abs(a.r - b.r) <= TIE) {
              // A tie: no eating, just a shove apart.
              const dd = dist(a.x, a.y, b.x, b.y) || 1, lim = (a.r + b.r) * 0.75;
              if (dd < lim && !(a.you && this.safe > 0) && !(b.you && this.safe > 0)) { const nx = (a.x - b.x) / dd, ny = (a.y - b.y) / dd, push = (lim - dd) / 2 + 1; a.x += nx * push; a.y += ny * push; b.x -= nx * push; b.y -= ny * push; a.vx += nx * 140; a.vy += ny * 140; b.vx -= nx * 140; b.vy -= ny * 140; if (t - (this.bumpAt ?? -9) > 0.3) { this.bumpAt = t; this.sfx('thud'); } }
              continue;
            }
            if (a.r < b.r) continue;
            if (b.you && this.safe > 0) continue;
            // Contact is strict: the prey has to reach the biter's mouth, out in front of its head.
            const mx = a.x + Math.cos(a.ang) * a.r * 1.15, my = a.y + Math.sin(a.ang) * a.r * 1.15;
            if (dist(mx, my, b.x, b.y) < a.r * 0.3 + b.r * 0.5) { this.eat(a, b, t); }
          }
        }
        for (const pl of this.plants) if (!pl.got && dist(pl.x, pl.y, p.x, p.y) < p.r + 8) { pl.got = true; pl.born = t; this.grow(p, 14); this.sfx('coin'); this.points += 5; }
        for (const pl of this.plants) if (pl.got && t - pl.born > 12) { pl.got = false; pl.x = 40 + rand() * (WORLD - 80); pl.y = 40 + rand() * (WORLD - 80); }
        this.ais = this.ais.filter(d => !d.gone); while (this.ais.length < level.count) this.spawn(false);
        for (const bt of this.bits) { bt.x += bt.vx * dt; bt.y += bt.vy * dt; } this.bits = this.bits.filter(bt => t - bt.t < 0.6);
        // The camera follows and zooms out as you grow.
        const z = clamp(215 / (112 + p.r * 4.4), 0.3, 1.6); this.cam.z += (z - this.cam.z) * Math.min(1, dt * 2); this.cam.x += (p.x - this.cam.x) * Math.min(1, dt * 6); this.cam.y += (p.y - this.cam.y) * Math.min(1, dt * 6);
        this.score = Math.round(this.points + (p.r - level.r0) * 18 + (this.win ? 500 : 0));
        if (!this.finished && p.r >= level.goal) { this.gain(500 + Math.round((level.seconds - t) * 4), 'Top of the food chain!', GREAT); this.sfx('win'); this.win = true; this.end(true); this.outro = 1.6; }
      },
      move1(d, dt) { d.x = clamp(d.x + d.vx * dt, d.r, WORLD - d.r); d.y = clamp(d.y + d.vy * dt, d.r, WORLD - d.r); d.phase += Math.hypot(d.vx, d.vy) * dt / (d.r * 1.3); },
      grow(d, area) { d.area += area; d.r = Math.sqrt(d.area); },
      eat(a, b, t) {
        b.eatenBy = a; a.chomp = 1;
        // Small dinos are a snack and make you a little bigger. The nearer a dino is to your own size, the more it feeds you.
        const q = clamp(b.r / a.r, 0.1, 0.9); this.grow(a, b.area * (a.you ? 0.1 + 1.5 * q * q * q : 0.6));
        if (a.you) { this.eaten++; const pts = Math.round(b.r * 7); this.points += pts; this.sfx('hit'); this.fx.burst(t, W / 2, 260, [b.pal[0], '#ffffff', '#f5c542'], { n: 10, speed: 140 }); if (b.r > a.r * 0.8) this.say('Big bite! +' + pts, GREAT); else this.say('Chomp! +' + pts, GOOD); }
        if (b.you) {
          this.lives--; this.flash = 0.5; this.sfx('crash'); this.fx.shake(t, 8); this.say('Gobbled!', BAD);
          if (this.lives <= 0) { this.end(false); this.outro = 1.2; } else { const r = Math.max(level.r0, b.r * 0.7); b.eatenBy = null; b.area = r * r; b.r = r; b.x = 150 + rand() * (WORLD - 300); b.y = 150 + rand() * (WORLD - 300); b.vx = b.vy = 0; this.safe = 2.5; }
        }
        for (let i = 0; i < 5; i++) this.bits.push({ x: b.x, y: b.y, vx: (rand() - 0.5) * 200, vy: (rand() - 0.5) * 200, t, c: b.pal[i % 2] });
      },
      draw(c) { scene(c, this, level); },
    });
    return g;
  },
};

// A top-down dino, nose along +x: tapered tail, hip-to-foot legs, body, neck and head.
function dino(c, d, t, you, chomp) {
  const r = d.r, [main, belly] = d.pal, kind = kindFor(r), sw = Math.sin(d.phase * 2) , walk = Math.hypot(d.vx, d.vy) > 8 ? 1 : 0.2;
  c.save(); c.translate(d.x, d.y); c.rotate(d.ang);
  // Tail: a smooth tapered strip that wags.
  const n = 9, spine = [];
  for (let i = 0; i <= n; i++) { const u = i / n; spine.push([-r * (0.6 + u * 1.9), Math.sin(d.phase * 1.3 - u * 3) * r * 0.32 * u * walk, r * 0.5 * (1 - u * 0.92)]); }
  const left = spine.map(([x, y, w]) => [x, y - w]), right = spine.map(([x, y, w]) => [x, y + w]);
  for (let i = 0; i < n; i++) { poly(c, shade(main, i % 2 ? -0.22 : -0.12), [left[i], left[i + 1], spine[i + 1].slice(0, 2), spine[i].slice(0, 2)]); poly(c, shade(main, i % 2 ? -0.02 : 0.08), [spine[i].slice(0, 2), spine[i + 1].slice(0, 2), right[i + 1], right[i]]); }
  // Legs: hip on the body edge to a foot that swings.
  for (let i = 0; i < 4; i++) {
    const side = i % 2 ? 1 : -1, fore = i < 2 ? 1 : -1, ph = d.phase * 2 + (i % 3 === 0 ? 0 : Math.PI), hx = fore * r * 0.5, hy = side * r * 0.5, fx = hx + Math.sin(ph) * r * 0.42 * walk, fy = side * r * 0.98;
    beam(c, shade(main, -0.28), hx, hy, (hx + fx) / 2, side * r * 0.82, r * 0.34, r * 0.28); beam(c, shade(main, -0.32), (hx + fx) / 2, side * r * 0.82, fx, fy, r * 0.28, r * 0.22);
    gem(c, shade(belly, -0.1), fx + r * 0.08, fy, r * 0.2, r * 0.14, { sides: 6, depth: 0.2 });
  }
  // Body.
  gem(c, main, 0, 0, r * 1.05, r * 0.72, { sides: 11, depth: 0.3, turn: 0.1 });
  poly(c, belly, [[-r * 0.6, -r * 0.18], [r * 0.7, -r * 0.14], [r * 0.7, r * 0.14], [-r * 0.6, r * 0.18]]);
  if (kind === 'stego' || kind === 'spino') for (let i = 0; i < 5; i++) { const x = -r * 0.5 + i * r * 0.3, h = r * (kind === 'spino' ? 0.42 : 0.26) * (1 - Math.abs(i - 2) * 0.12); poly(c, kind === 'spino' ? '#e8604c' : '#f08a3c', [[x, 0], [x + r * 0.12, -h], [x + r * 0.24, 0], [x + r * 0.12, h]]); }
  if (you) { poly(c, '#d9822b', [[-r * 0.65, -r * 0.42], [-r * 0.05, -r * 0.46], [-r * 0.05, r * 0.46], [-r * 0.65, r * 0.42]]); poly(c, '#b8681c', [[-r * 0.65, -r * 0.42], [-r * 0.05, -r * 0.46], [-r * 0.05, -r * 0.3], [-r * 0.65, -r * 0.26]]); beam(c, '#8a4f12', -r * 0.05, -r * 0.3, r * 0.3, -r * 0.5, r * 0.08, r * 0.08); beam(c, '#8a4f12', -r * 0.05, r * 0.3, r * 0.3, r * 0.5, r * 0.08, r * 0.08); }
  // Neck and head, lunging when it bites.
  const lunge = chomp * r * 0.35, hx = r * 1.0 + lunge, jaw = chomp * 0.5;
  beam(c, shade(main, 0.05), r * 0.55, 0, hx, 0, r * 0.62, r * 0.55);
  gem(c, shade(main, 0.08), hx + r * 0.1, 0, r * 0.55, r * 0.46, { sides: 8, depth: 0.25 });
  poly(c, shade(main, -0.05), [[hx + r * 0.2, -r * 0.3], [hx + r * 0.85, -r * 0.18], [hx + r * 0.85, r * 0.18], [hx + r * 0.2, r * 0.3]]);
  if (kind === 'trike') for (const s of [-1, 1]) poly(c, '#e8d9b0', [[hx + r * 0.3, s * r * 0.3], [hx + r * 1.0, s * r * 0.5], [hx + r * 0.5, s * r * 0.18]]);
  if (kind === 'rex' || kind === 'spino' || kind === 'raptor') for (let k = 0; k < 3; k++) for (const s of [-1, 1]) poly(c, '#ffffff', [[hx + r * (0.45 + k * 0.13), s * (r * 0.16 + jaw * r * 0.3)], [hx + r * (0.55 + k * 0.13), s * (r * 0.16 + jaw * r * 0.3)], [hx + r * (0.5 + k * 0.13), s * (r * 0.07 + jaw * r * 0.3)]]);
  for (const s of [-1, 1]) { gem(c, '#ffffff', hx + r * 0.18, s * r * 0.26, r * 0.14, r * 0.14, { sides: 7, depth: 0 }); gem(c, '#1d2433', hx + r * 0.22, s * r * 0.26, r * 0.07, r * 0.07, { sides: 6, depth: 0 }); }
  c.restore();
}

function scene(c, g, level) {
  const cam = g.cam, z = cam.z, sx = W / 2, sy = 260, t = g.now;
  c.fillStyle = '#4a9a52'; c.fillRect(0, 0, W, H);
  c.save(); c.translate(sx, sy); c.scale(z, z); c.translate(-cam.x, -cam.y);
  const vx0 = cam.x - (W / 2 + 10) / z - 40, vx1 = cam.x + (W / 2 + 10) / z + 40, vy0 = cam.y - 290 / z - 40, vy1 = cam.y + 290 / z + 40;
  // Ground: big soft tiles, a darker edge where the world ends, and props.
  const T = 120;
  for (let x = Math.floor(vx0 / T) * T; x < vx1; x += T) for (let y = Math.floor(vy0 / T) * T; y < vy1; y += T) {
    if (x < 0 || y < 0 || x >= g.W || y >= g.W) continue; const k = ((x / T) * 7 + (y / T) * 13) % 4;
    poly(c, ['#4a9a52', '#52a45a', '#478f50', '#559e5a'][((k % 4) + 4) % 4], [[x, y], [x + T, y], [x + T, y + T], [x, y + T]]);
    const h = (x * 31 + y * 17) % 97; for (let i = 0; i < 3; i++) { const px = x + ((h * (i + 3)) % T), py = y + ((h * (i + 5)) % T); poly(c, '#3d8346', [[px, py], [px + 10, py - 18], [px + 20, py]]); poly(c, '#4f9d58', [[px + 6, py], [px + 16, py - 22], [px + 26, py]]); }
    if (h % 5 === 0) { const px = x + (h * 3) % T, py = y + (h * 7) % T; gem(c, '#8f939b', px, py, 12, 9, { sides: 6, depth: 0.3 }); }
  }
  c.strokeStyle = '#2f6b43'; c.lineWidth = 16; c.strokeRect(0, 0, g.W, g.W);
  for (const pl of g.plants) { if (pl.got || pl.x < vx0 || pl.x > vx1 || pl.y < vy0 || pl.y > vy1) continue; for (let i = 0; i < 3; i++) poly(c, i % 2 ? '#2f8a4a' : '#3fae5a', [[pl.x, pl.y], [pl.x + Math.cos(i * 2.1) * 12, pl.y + Math.sin(i * 2.1) * 12 - 8], [pl.x + Math.cos(i * 2.1 + 0.8) * 5, pl.y + Math.sin(i * 2.1 + 0.8) * 5]]); gem(c, '#e8412b', pl.x, pl.y - 2, 4.5, 4.5, { sides: 6, depth: 0.3 }); }
  // Everybody, drawn from the back of the screen to the front. Bigger eats smaller.
  const p = g.p, all = [...g.ais, p].filter(d => !d.gone && d.x > vx0 - d.r * 2 && d.x < vx1 + d.r * 2 && d.y > vy0 - d.r * 2 && d.y < vy1 + d.r * 2).sort((a, b) => a.y - b.y);
  for (const d of all) {
    if (!d.eatenBy) { shadow(c, d.x, d.y + d.r * 0.3, d.r * 1.5, d.r * 0.9, 0.2); }
    if (d.you && g.safe > 0 && Math.floor(t * 12) % 2) continue;
    dino(c, d, t, d.you, d.chomp);
  }
  for (const bt of g.bits) { c.globalAlpha = 1 - (t - bt.t) / 0.6; poly(c, bt.c, [[bt.x, bt.y], [bt.x + 7, bt.y + 2], [bt.x + 3, bt.y + 7]]); } c.globalAlpha = 1;
  c.restore();
  if (g.flash > 0) { c.globalAlpha = g.flash; c.fillStyle = '#e8412b'; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
  // HUD: size bar, stamina and the dash button.
  const frac = clamp((p.r - level.r0) / (level.goal - level.r0), 0, 1);
  c.fillStyle = 'rgba(29,27,22,.55)'; c.fillRect(20, 10, W - 40, 8); c.fillStyle = '#f5c542'; c.fillRect(20, 10, (W - 40) * frac, 8);
  c.fillStyle = 'rgba(29,27,22,.55)'; c.fillRect(20, 24, 90, 6); c.fillStyle = '#4aa0dc'; c.fillRect(20, 24, 90 * g.stamina / 100, 6);
  for (let i = 0; i < g.lives; i++) { gem(c, '#e8412b', 140 + i * 18, 28, 7, 6.5, { sides: 6, depth: 0.3 }); gem(c, '#ff8a7a', 138 + i * 18, 26, 2.4, 2, { sides: 5, depth: 0 }); }
  // The control pad and the SPRINT button.
  const sprinting = g.pad.size > 0 || g.keys.has('Space');
  c.globalAlpha = 0.5; c.fillStyle = 'rgba(29,27,22,.6)'; c.beginPath(); c.arc(PAD[0], PAD[1], PAD[2], 0, 7); c.fill(); c.globalAlpha = 0.85; c.lineWidth = 4; c.strokeStyle = '#fffaf0'; c.beginPath(); c.arc(PAD[0], PAD[1], PAD[2], 0, 7); c.stroke();
  c.globalAlpha = 0.7; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, ux = Math.cos(a), uy = Math.sin(a); poly(c, '#fffaf0', [[PAD[0] + ux * (PAD[2] - 7), PAD[1] + uy * (PAD[2] - 7)], [PAD[0] + ux * (PAD[2] - 17) - uy * 7, PAD[1] + uy * (PAD[2] - 17) + ux * 7], [PAD[0] + ux * (PAD[2] - 17) + uy * 7, PAD[1] + uy * (PAD[2] - 17) - ux * 7]]); }
  c.globalAlpha = 1; { const kx = g.stick ? g.stick.x : PAD[0], ky = g.stick ? g.stick.y : PAD[1]; c.fillStyle = g.stick ? '#ffd45c' : 'rgba(255,250,240,.9)'; c.beginPath(); c.arc(kx, ky, 22, 0, 7); c.fill(); c.lineWidth = 3; c.strokeStyle = '#1d1b16'; c.beginPath(); c.arc(kx, ky, 22, 0, 7); c.stroke(); }
  c.fillStyle = sprinting ? 'rgba(255,212,92,.95)' : 'rgba(29,27,22,.6)'; c.beginPath(); c.arc(SPRINT[0], SPRINT[1], SPRINT[2], 0, 7); c.fill();
  c.lineWidth = 5; c.strokeStyle = 'rgba(255,250,240,.35)'; c.beginPath(); c.arc(SPRINT[0], SPRINT[1], SPRINT[2], 0, 7); c.stroke();
  c.strokeStyle = g.stamina < 25 ? '#ff7a5a' : '#4aa0dc'; c.beginPath(); c.arc(SPRINT[0], SPRINT[1], SPRINT[2], -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * g.stamina / 100); c.stroke();
  words(c, 'SPRINT', SPRINT[0], SPRINT[1] + 6, 17, sprinting ? '#1d1b16' : '#fffaf0', sprinting ? '#fff2b0' : '#1d1b16');
  if (t < 9) words(c, 'Steer with the pad, hold SPRINT to run', W / 2, 96, 13, '#fffaf0', '#1d1b16');
  if (t < 7) words(c, 'Bigger dinos eat smaller ones', W / 2, 118, 15, '#fffaf0', '#1d1b16');
}
