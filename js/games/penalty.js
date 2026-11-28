// Penalty Kicks: flick the ball past the keeper. Aim for the corners, beat the wall, and stay calm.
import { shade, poly, gem, beam, gradient, shadow, words } from '../lowpoly.js';
import { W, H, base, clamp, lerp, GOOD, BAD, GREAT } from '../kit.js';

const POST_L = 72, POST_R = 288, BAR = 146, GROUND = 250;

export default {
  id: 'penalty', title: 'Penalty Kicks', tag: 'Sports', color: '#2f6b43', tapKey: false,
  blurb: 'One kicker, one keeper, five shots. Pick a corner, and curl your swipe to bend it around the wall.',
  how: 'Swipe up from the ball. The direction picks the corner and a longer swipe sends it higher. Curve your swipe and the ball bends the same way, around the wall and past the keeper.',
  keys: 'Mouse or touch. Click near the ball and drag up toward the corner you want, curving your line to bend it.',
  levels: [
    { name: 'Practice Match', kicks: 5, read: 0.2, reach: 40, wall: 0, seconds: 90, stars: [250, 450, 700] },
    { name: 'Local Derby', kicks: 5, read: 0.35, reach: 44, wall: 0, seconds: 90, stars: [250, 450, 700] },
    { name: 'Cup Quarter Final', kicks: 5, read: 0.45, reach: 46, wall: 3, seconds: 90, stars: [200, 400, 650] },
    { name: 'Semi Final', kicks: 6, read: 0.55, reach: 48, wall: 3, seconds: 100, stars: [250, 500, 800] },
    { name: 'The Final', kicks: 6, read: 0.65, reach: 52, wall: 4, seconds: 100, stars: [250, 450, 750] },
  ],
  make(level, rand) {
    return base({
      level, results: [], path: [], taken: 0, goals: 0, streak: 0, ball: null, keeper: { x: 180, y: GROUND - 6, dive: 0, tx: 180, ty: 190, t0: 0, dir: 0 }, state: 'aim', stateAt: 0, banner: '', bannerAt: -9, aim: null, wallX: 180, result: '', cheer: 0,
      hud() { return `Kick ${Math.min(level.kicks, this.taken + (this.state === 'aim' ? 1 : 0))}/${level.kicks}  Goals ${this.goals}`; },
      down(x, y) { if (this.state === 'aim' && y > 360) { this.aim = { x, y }; this.path = [[x, y]]; } },
      move(x, y) { if (this.aim && this.path.length < 240) this.path.push([x, y]); },
      up(x, y, from) {
        if (this.state !== 'aim' || !this.aim) return;
        const path = this.path.length > 1 ? this.path : [[from.x, from.y], [x, y]];
        this.aim = null; this.path = [];
        const L = from.y - y;
        if (L < 40) return;
        // How much the swipe curved: the widest sideways gap between the finger's path and the straight line from start to end, as a share of that line.
        const vx = x - from.x, vy = y - from.y, chord = Math.hypot(vx, vy) || 1; let sag = 0;
        for (const [px, py] of path) { const d = (vx * (py - from.y) - vy * (px - from.x)) / chord; if (Math.abs(d) > Math.abs(sag)) sag = d; }
        const bend = Math.abs(sag / chord) < 0.04 ? 0 : clamp(sag / chord * 430, -135, 135);
        // Extend the swipe line to the goal to find where the ball is headed; a longer swipe lifts it.
        const tx = clamp(180 + (x - from.x) / L * 190, 10, 350), ty = GROUND - clamp(L / 250, 0.12, 1.15) * 105 + (rand() - 0.5) * 6;
        this.ball = { sx: 180, sy: 440, tx, ty, bend, t0: this.now, dur: 0.55, done: false };
        // The keeper may read the shot, or guess a side.
        const read = rand() < level.read * (Math.abs(bend) > 40 ? 0.55 : 1), side = tx < 160 ? -1 : tx > 200 ? 1 : 0, guess = [-1, 0, 1][Math.floor(rand() * 3)];
        const dir = read ? side : guess;
        this.keeper.dir = dir; this.keeper.t0 = this.now + 0.08;
        this.keeper.tx = 180 + dir * 105 * (read ? clamp(Math.abs(tx - 180) / 105, 0.35, 1) : 1); this.keeper.ty = read ? clamp(ty, 160, GROUND - 24) : 195;
        this.state = 'kick'; this.stateAt = this.now; this.sfx('kick');
        this.taken++;
      },
      update(dt, t) {
        const k = this.keeper;
        if (this.state === 'aim' && !this.aim) { k.x += (180 - k.x) * Math.min(1, dt * 4) + Math.sin(t * 2) * 0.2; k.y += (GROUND - 6 - k.y) * Math.min(1, dt * 5); k.dive = Math.max(0, k.dive - dt * 3); }
        if (this.state === 'kick') {
          const u = clamp((t - k.t0) / 0.42, 0, 1), e = 1 - (1 - u) ** 2;
          k.x = lerp(180, k.tx, e); k.y = lerp(GROUND - 6, k.ty + 18, e * (k.dir === 0 ? 0.3 : 1)); k.dive = u;
          const b = this.ball;
          if (!b.done && t - b.t0 >= b.dur) {
            b.done = true;
            const tx = b.tx, ty = b.ty;
            const blockedByWall = level.wall && Math.abs(lerp(180, tx, 0.42) + (b.bend ?? 0) * Math.sin(Math.PI * 0.42) - this.wallX) < 12 + level.wall * 9 && ty > 205;
            const reach = level.reach, saved = Math.hypot(k.x - tx, (k.y - 22) - ty) < reach;
            let text, color = BAD, pts = 0;
            if (blockedByWall) text = 'Blocked by the wall!';
            else if (tx < POST_L - 8 || tx > POST_R + 8 || ty < BAR - 8) text = ty < BAR - 8 ? 'Over the bar!' : 'Wide!';
            else if (Math.abs(tx - POST_L) < 7 || Math.abs(tx - POST_R) < 7 || Math.abs(ty - BAR) < 6) { text = 'Off the post!'; pts = 20; }
            else if (saved) { text = 'Saved!'; this.sfx('thud'); }
            else {
              this.goals++; this.streak++;
              const corner = (tx < POST_L + 38 || tx > POST_R - 38) && ty < GROUND - 40 ? 60 : 0;
              const curl = Math.abs(b.bend ?? 0) > 40 ? 40 : 0;
              pts = 100 + corner + curl + (this.streak > 1 ? (this.streak - 1) * 25 : 0);
              text = corner ? `Top corner! +${pts}` : curl ? `Curler! +${pts}` : `GOAL! +${pts}`; color = GREAT; this.sfx('win'); this.cheer = 1.4;
              this.fx.burst(t, tx, ty + 40, ['#ffffff', '#f5c542', '#2f6b43'], { n: 22, speed: 220 });
            }
            if (color === BAD) { this.streak = 0; this.sfx('buzz'); }
            this.results[this.taken - 1] = color === GREAT; this.score += pts; this.banner = text; this.bannerAt = t;
            this.state = 'after'; this.stateAt = t;
          }
        }
        this.cheer = Math.max(0, this.cheer - dt);
        if (this.state === 'after' && t - this.stateAt > 1.5) { if (this.taken >= level.kicks) { this.end(true); this.outro = 0.4; } else { this.state = 'aim'; this.ball = null; } }
      },
      draw(c) { scene(c, this, level); },
    });
  },
};

function scene(c, g, level) {
  const t = g.now;
  c.fillStyle = gradient(c, 0, 240, '#2c3e63', '#51698f'); c.fillRect(0, 0, W, 250);
  for (let r = 0; r < 4; r++) for (let i = 0; i < 19; i++) {
    const x = i * 20 + (r % 2) * 10 - 4, y = 48 + r * 24 - (g.cheer > 0 ? Math.abs(Math.sin(t * 14 + i + r)) * 7 : Math.sin(t * 2 + i * 2 + r) * 0.8);
    gem(c, ['#c25a48', '#d6a944', '#c9d2e0', '#5a97bd', '#8a73b0'][(i * 7 + r * 3) % 5], x, y + 8, 7, 8, { sides: 6, depth: 0.22 }); gem(c, ['#e8b58e', '#c98d66', '#8f5f44'][(i + r) % 3], x, y - 2, 4.5, 5, { sides: 7, depth: 0.2 });
  }
  poly(c, 'rgba(20,28,48,.5)', [[0, 40], [W, 40], [W, 250], [0, 250]]);
  // Grass in stripes, with perspective toward the goal.
  for (let i = 0; i < 9; i++) poly(c, i % 2 ? '#3a8646' : '#449a52', [[0, 250 + i * i * 4.2], [W, 250 + i * i * 4.2], [W, 250 + (i + 1) * (i + 1) * 4.2], [0, 250 + (i + 1) * (i + 1) * 4.2]]);
  poly(c, '#f3f1e6', [[0, GROUND], [W, GROUND], [W, GROUND + 3], [0, GROUND + 3]]); gem(c, '#f3f1e6', 180, 440, 4, 2.2, { sides: 6, depth: 0 });
  // Goal: net, posts and bar.
  c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1;
  for (let x = POST_L; x <= POST_R; x += 14) { c.beginPath(); c.moveTo(x, BAR); c.lineTo(x, GROUND); c.stroke(); }
  for (let y = BAR; y <= GROUND; y += 13) { c.beginPath(); c.moveTo(POST_L, y); c.lineTo(POST_R, y); c.stroke(); }
  beam(c, '#f4f4f0', POST_L, GROUND + 2, POST_L, BAR, 7, 7); beam(c, '#f4f4f0', POST_R, GROUND + 2, POST_R, BAR, 7, 7); beam(c, '#f4f4f0', POST_L - 3, BAR, POST_R + 3, BAR, 7, 7);
  if (level.wall) for (let i = 0; i < level.wall; i++) {
    const x = g.wallX + (i - (level.wall - 1) / 2) * 17, y = 330;
    beam(c, '#2a2f3d', x - 3, y + 8, x - 3, y + 26, 5, 5); beam(c, '#2a2f3d', x + 3, y + 8, x + 3, y + 26, 5, 5);
    gem(c, '#e8604c', x, y, 9, 13, { sides: 7, depth: 0.25 }); gem(c, '#e0b08a', x, y - 14, 5.5, 6, { sides: 7, depth: 0.2 });
  }
  // Keeper.
  const k = g.keeper, lean = (k.x - 180) / 105 * 0.9 * k.dive;
  shadow(c, k.x, GROUND + 6, 20, 4, 0.2);
  c.save(); c.translate(k.x, k.y); c.rotate(lean);
  beam(c, '#2a2f3d', -5, 8, -7, 28, 7, 6); beam(c, '#2a2f3d', 5, 8, 7, 28, 7, 6);
  gem(c, '#f5c542', 0, -8, 13, 18, { sides: 8, depth: 0.25 }); poly(c, '#e8a02c', [[-13, -4], [13, -4], [12, 2], [-12, 2]]);
  const up = k.dive > 0.2 ? -30 * k.dive : -4;
  beam(c, '#f5c542', -11, -14, -22 - 8 * k.dive, -22 + up * 0.5, 6, 5); beam(c, '#f5c542', 11, -14, 22 + 8 * k.dive, -22 + up * 0.5, 6, 5);
  gem(c, '#ffffff', -24 - 8 * k.dive, -24 + up * 0.5, 5, 5, { sides: 6, depth: 0.1 }); gem(c, '#ffffff', 24 + 8 * k.dive, -24 + up * 0.5, 5, 5, { sides: 6, depth: 0.1 });
  gem(c, '#e0b08a', 0, -30, 7, 7.5, { sides: 8, depth: 0.2 }); poly(c, '#3b2a24', [[-6, -33], [6, -35], [7, -30], [-6, -29]]);
  c.restore();
  // The ball in flight, shrinking toward the goal.
  if (g.ball) {
    const b = g.ball, u = clamp((t - b.t0) / b.dur, 0, 1), e = u, bx = (b.bend ?? 0) * Math.sin(Math.PI * u), x = lerp(b.sx, b.tx, e) + bx, y = lerp(b.sy, b.ty, e) - Math.sin(u * Math.PI) * 40, s = lerp(1, 0.4, u);
    // A faint trail shows the curve the ball is taking.
    if (b.bend) { c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2; c.beginPath(); for (let k = 0; k <= u + 0.001; k += 0.04) { const kx = lerp(b.sx, b.tx, k) + b.bend * Math.sin(Math.PI * k), ky = lerp(b.sy, b.ty, k) - Math.sin(k * Math.PI) * 40; k ? c.lineTo(kx, ky) : c.moveTo(kx, ky); } c.stroke(); }
    shadow(c, lerp(b.sx, b.tx, e) + bx, lerp(b.sy, GROUND + 4, e), 9 * s, 3 * s, 0.25);
    gem(c, '#f6f6f2', x, y, 11 * s, 11 * s, { sides: 10, depth: 0.25 }); for (let i = 0; i < 4; i++) { const a = i * 1.57 + t * 12; poly(c, '#2a2f3d', [[x + Math.cos(a) * 6 * s, y + Math.sin(a) * 6 * s], [x + Math.cos(a + 0.5) * 3 * s, y + Math.sin(a + 0.5) * 3 * s], [x + Math.cos(a - 0.5) * 3 * s, y + Math.sin(a - 0.5) * 3 * s]]); }
  } else { shadow(c, 182, 452, 13, 4, 0.25); gem(c, '#f6f6f2', 180, 440, 13, 13, { sides: 10, depth: 0.25 }); poly(c, '#2a2f3d', [[180, 434], [186, 440], [180, 446], [174, 440]]); }
  if (g.state === 'aim' && g.aim && g.path.length > 1) {
    // The finger's path, so you can see the curve you are drawing.
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 4; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); g.path.forEach(([px, py], i) => i ? c.lineTo(px, py) : c.moveTo(px, py)); c.stroke();
    const [lx, ly] = g.path[g.path.length - 1]; gem(c, '#ffd45c', lx, ly, 7, 7, { sides: 8, depth: 0.2 });
  }
  if (g.state === 'aim' && g.now < 10 && !g.aim) { words(c, 'Swipe up from the ball', 180, 482, 16, '#fffaf0', '#1d1b16'); words(c, 'Curve your swipe to bend it', 180, 502, 13, '#ffd45c', '#1d1b16'); }
  if (g.now - g.bannerAt < 1.4) { c.globalAlpha = clamp(1.4 - (g.now - g.bannerAt), 0, 1); words(c, g.banner, 180, 120, 28, '#ffd45c', '#1d1b16'); c.globalAlpha = 1; }
  for (let i = 0; i < level.kicks; i++) { const x = 180 + (i - (level.kicks - 1) / 2) * 22; c.fillStyle = i < g.taken ? (g.results?.[i] ? '#7ae0a4' : '#e8604c') : 'rgba(255,255,255,.4)'; c.beginPath(); c.arc(x, 24, 7, 0, 7); c.fill(); }
}
