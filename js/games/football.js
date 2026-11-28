// Touchdown Drive: a retro top-down football game. Tap an open receiver to throw, then steer the runner upfield.
import { shade, poly, gem, beam, shadow, words } from '../lowpoly.js';
import { W, H, base, clamp, dist, GOOD, BAD, GREAT } from '../kit.js';

const YD = 9, GOAL = 900, END = 990, QB_X = 180, BALL_SPEED = 470;
const ORDINAL = ['', '1st', '2nd', '3rd', '4th'];
const ROUTES = {
  go: [[0, 260]],
  slant: dir => [[0, 30], [dir * 70, 120], [dir * 100, 260]],
  out: dir => [[0, 100], [dir * 130, 110]],
  post: dir => [[0, 90], [dir * 70, 190], [dir * 110, 280]],
  curl: () => [[0, 130], [0, 108]],
  corner: dir => [[0, 95], [-dir * 110, 190], [-dir * 150, 260]],
};
const TEAMS = { you: ['#1f5f9e', '#ffffff'], them: ['#c8412b', '#f5c542'] };

export default {
  id: 'football', title: 'Touchdown Drive', tag: 'Sports', color: '#2f6b43', deep: true,
  blurb: 'Retro football. Read the defense, throw to the open receiver, and run it in for six.',
  how: 'Tap a receiver to throw (green ring means open). After the catch, drag to steer and tap to hurdle.',
  keys: 'Keys 1, 2, 3 throw to a receiver. Left and right arrows steer, space is a burst of speed.',
  levels: [
    { name: 'Pebble Creek Pups', cover: 0.78, rushes: 1, rushAt: 3.8, chase: 86, men: 3, seconds: 90, stars: [800, 2000, 3500] },
    { name: 'Maple Ridge Mustangs', cover: 0.85, rushes: 1, rushAt: 3.2, chase: 92, men: 3, seconds: 90, stars: [800, 1800, 3000] },
    { name: 'Harbor City Hawks', cover: 0.9, rushes: 2, rushAt: 2.8, chase: 98, men: 4, seconds: 90, stars: [700, 1500, 2600] },
    { name: 'Summit State Titans', cover: 0.95, rushes: 2, rushAt: 2.4, chase: 104, men: 4, seconds: 100, stars: [600, 1200, 2200] },
    { name: 'Gold Coast Grizzlies', cover: 1.0, rushes: 3, rushAt: 2.1, chase: 110, men: 5, seconds: 100, stars: [500, 1000, 1800] },
  ],
  make(level, rand) {
    const g = base({
      level, phase: 'huddle', phaseAt: 0, los: 225, gain: 225 + 90, dn: 1, drive: 0, qb: { x: QB_X, y: 207 }, rec: [], def: [], ball: null, runner: null, camY: 160,
      ptrX: QB_X, boostAt: -9, boostLeft: 0, playTime: 0, tds: 0, firsts: 0, yards: 0, banner: '', bannerAt: -9, comp: 0, picks: 0, sacks: 0,
      hud() { const togo = Math.max(1, Math.round((this.gain - this.los) / YD)); return `${ORDINAL[this.dn]} & ${this.gain >= GOAL ? 'Goal' : togo}`; },
      lock() { this.gems = 0; },
      announce(text) { this.banner = text; this.bannerAt = this.now; },
      setup() {
        const los = this.los, flip = rand() < 0.5 ? 1 : -1;
        this.phase = 'huddle'; this.phaseAt = this.now; this.ball = null; this.runner = null; this.playTime = 0;
        this.qb = { x: QB_X, y: los - 20 };
        const names = ['go', 'slant', 'out', 'post', 'curl', 'corner'], starts = [[48, 0], [312, 0], [232, 6]];
        const routeOf = (x, i) => { const dir = x < 180 ? 1 : -1, r = ROUTES[names[Math.floor(rand() * names.length)]]; return typeof r === 'function' ? r(dir) : r; };
        this.rec = starts.map(([x, off], i) => { const rt = routeOf(x, i); return { id: i, x, y: los + off, vx: 0, vy: 0, wp: rt.map(([dx, dy]) => [x + dx, los + off + dy]), seg: 0, speed: 98 + i * 3, open: 0, delay: 0.25 + i * 0.05 }; });
        this.def = [];
        const men = level.men;
        for (let i = 0; i < Math.min(men, 3); i++) this.def.push({ k: 'cover', mark: i, x: starts[i][0], y: los + 36 + (i === 2 ? 14 : 0), speed: 98 * level.cover });
        if (men > 3) this.def.push({ k: 'zone', x: 180, y: los + 110, speed: 90 * level.cover });
        if (men > 4) this.def.push({ k: 'zone', x: 110 * flip + 180, y: los + 70, speed: 88 * level.cover });
        const rn = level.rushes;
        for (let i = 0; i < rn; i++) this.def.push({ k: 'rush', x: 180 + (i - (rn - 1) / 2) * 60, y: los + 10, speed: 74 + level.chase * 0.25, at: level.rushAt + i * 0.25 });
      },
      down1(x, y) { // a tap or click
        if (this.phase === 'play') {
          let best = null, bd = 95;
          for (const r of this.rec) { const d = dist(x, this.sy(r.y) , r.x, this.sy(r.y)) && Math.hypot(x - r.x, y - this.sy(r.y)); if (d < bd) { bd = d; best = r; } }
          if (best) this.throwTo(best);
        } else if (this.phase === 'run') { this.ptrX = x; this.boost(); }
      },
      down(x, y) { this.ptrX = x; this.down1(x, y); },
      move(x) { this.ptrX = x; },
      key(code, on) {
        if (!on) return;
        const n = /^Digit(\d)$/.exec(code);
        if (n && this.phase === 'play' && this.rec[n[1] - 1]) this.throwTo(this.rec[n[1] - 1]);
        if (code === 'Space' && this.phase === 'run') this.boost();
      },
      boost() { if (this.now - this.boostAt > 1.6) { this.boostAt = this.now; this.boostLeft = 0.4; this.sfx('whoosh'); } },
      sy(wy) { return 410 - (wy - this.camY); },
      throwTo(r) {
        const B = { x: this.qb.x, y: this.qb.y };
        let t = 0.6, tx = r.x, ty = r.y;
        for (let k = 0; k < 4; k++) { const [px, py] = this.rpos(r, t); tx = px; ty = py; t = Math.hypot(tx - B.x, ty - B.y) / BALL_SPEED; }
        this.phase = 'air'; this.phaseAt = this.now; this.ball = { x0: B.x, y0: B.y, tx, ty, t0: this.now, t1: this.now + t, r };
        this.sfx('whoosh');
      },
      // Where a receiver will be after t more seconds, if he keeps to his route.
      rpos(r, t) {
        let x = r.x, y = r.y, left = t, seg = r.seg;
        while (left > 0 && seg < r.wp.length) {
          const [wx, wy] = r.wp[seg], d = Math.hypot(wx - x, wy - y), step = r.speed * left;
          if (d <= step) { x = wx; y = wy; left -= d / r.speed; seg++; } else { x += (wx - x) / d * step; y += (wy - y) / d * step; left = 0; }
        }
        return [x, y];
      },
      endPlay(text, color, yardsTo, kind) {
        const to = yardsTo ?? this.los;
        this.phase = 'dead'; this.phaseAt = this.now; this.announce(text);
        const yards = Math.round((to - this.los) / YD);
        if (kind === 'turnover') { this.nextDrive('Turnover!'); return; }
        if (yards > 0) { this.score += yards * 10; this.yards += yards; }
        if (to >= GOAL) { this.tds++; this.score += 400; this.announce('TOUCHDOWN!'); this.sfx('win'); this.fx.burst(this.now, 180, 200, ['#f5c542', '#ffffff', '#1f5f9e', '#c8412b'], { n: 40, speed: 260 }); this.phaseAt = this.now + 0.8; this.nextDrive(null, true); return; }
        this.los = Math.max(40, to);
        if (this.los >= this.gain) { this.firsts++; this.score += 60; this.dn = 1; this.gain = this.los + 90; this.announce('First down!'); this.sfx('coin'); }
        else { this.dn++; if (this.dn > 4) { this.nextDrive('Turned over on downs'); } }
      },
      nextDrive(text, keep) {
        this.drive++; this.los = 225; this.dn = 1; this.gain = 315;
        if (text) { this.announce(text); if (!keep) this.sfx('buzz'); }
      },
      update(dt, t) {
        this.camY += (clamp((this.phase === 'run' && this.runner ? this.runner.y - 250 : this.phase === 'air' ? this.camY : this.los - 40), 0, GOAL - 360) - this.camY) * Math.min(1, dt * 4);
        if (this.phase === 'huddle') { if (!this.rec.length) this.setup(); if (t - this.phaseAt > 0.9) { this.phase = 'play'; this.phaseAt = t; this.sfx('tick'); } return; }
        if (this.phase === 'dead') { if (t - this.phaseAt > 1.4) this.setup(); return; }
        this.playTime += dt;
        const pass = this.phase === 'play' || this.phase === 'air';
        if (pass) {
          for (const r of this.rec) {
            if (this.ball && this.ball.r === r && this.phase === 'air') { } 
            if (this.playTime < r.delay || r.seg >= r.wp.length) { r.vx = r.vy = 0; if (r.seg >= r.wp.length) { r.y += 0; } continue; }
            const [wx, wy] = r.wp[r.seg], d = Math.hypot(wx - r.x, wy - r.y);
            if (d < 2) { r.seg++; continue; }
            r.vx = (wx - r.x) / d * r.speed; r.vy = (wy - r.y) / d * r.speed; r.x += r.vx * dt; r.y += r.vy * dt;
          }
        }
        // Defenders.
        for (const d of this.def) {
          let tx, ty, sp = d.speed;
          if (this.phase === 'run' && this.runner) { tx = this.runner.x + (this.runner.vx || 0) * 0.25; ty = this.runner.y + 30; sp = level.chase; if (d.k === 'cover' && this.runner.y > d.y) { tx = this.runner.x; ty = this.runner.y; } }
          else if (d.k === 'rush') { if (this.playTime < d.at) { tx = d.x; ty = d.y; } else { tx = this.qb.x; ty = this.qb.y; } }
          else if (d.k === 'cover') { const r = this.rec[d.mark]; tx = r.x + r.vx * 0.12; ty = r.y + 11; }
          else { let n = null, bd = 1e9; for (const r of this.rec) { const dd = Math.hypot(r.x - d.x, r.y - d.y); if (dd < bd) { bd = dd; n = r; } } tx = n.x; ty = n.y + 22; }
          if (this.phase === 'air' && this.ball && d.k !== 'rush') { tx = this.ball.tx; ty = this.ball.ty; sp *= 0.9; }
          const dd = Math.hypot(tx - d.x, ty - d.y);
          if (dd > 1) { const step = Math.min(dd, sp * dt); d.x += (tx - d.x) / dd * step; d.y += (ty - d.y) / dd * step; }
          d.face = Math.atan2(ty - d.y, tx - d.x);
          d.run = (d.run ?? 0) + sp * dt / 14;
        }
        for (const r of this.rec) {
          let m = 1e9; for (const d of this.def) m = Math.min(m, Math.hypot(d.x - r.x, d.y - r.y));
          r.open = m; r.run = (r.run ?? 0) + (r.vy ? r.speed * dt / 14 : 0);
        }
        if (this.phase === 'play') {
          for (const d of this.def) if (d.k === 'rush' && Math.hypot(d.x - this.qb.x, d.y - this.qb.y) < 13) { this.sacks++; this.endPlay('Sacked!', BAD, this.los - 54); this.sfx('thud'); this.fx.shake(t, 6); return; }
        }
        if (this.phase === 'air') {
          const b = this.ball;
          if (t >= b.t1) {
            const r = b.r, [rx, ry] = [r.x, r.y], reach = Math.hypot(rx - b.tx, ry - b.ty);
            let near = null, nd = 1e9; for (const d of this.def) { const dd = Math.hypot(d.x - b.tx, d.y - b.ty); if (dd < nd) { nd = dd; near = d; } }
            if (reach > 24) { this.endPlay('Incomplete', BAD, undefined); this.sfx('buzz'); }
            else if (nd < 11 && nd < reach + 3) { this.picks++; this.endPlay('Intercepted!', BAD, undefined, 'turnover'); this.sfx('crash'); this.fx.shake(t, 6); }
            else if (nd < 19) { this.endPlay('Knocked away', BAD); this.sfx('hit'); }
            else { this.comp++; this.score += 20; this.phase = 'run'; this.phaseAt = t; this.runner = { x: rx, y: ry, vx: 0, boost: 0 }; this.say('Caught it!', GOOD); this.sfx('coin'); this.ptrX = rx; }
          }
          return;
        }
        if (this.phase === 'run') {
          const rn = this.runner, k = this.keys, key = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0);
          this.boostLeft = Math.max(0, this.boostLeft - dt);
          const sp = 118 * (this.boostLeft > 0 ? 1.6 : 1), want = key ? rn.x + key * 60 : this.ptrX, dx = clamp(want - rn.x, -165 * dt, 165 * dt);
          rn.vx = dx / dt; rn.x = clamp(rn.x + dx, 10, W - 10); rn.y += sp * dt; rn.run = (rn.run ?? 0) + sp * dt / 12;
          if (rn.y >= GOAL) return this.endPlay('TOUCHDOWN!', GREAT, GOAL);
          for (const d of this.def) if (Math.hypot(d.x - rn.x, d.y - rn.y) < (this.boostLeft > 0 ? 8 : 13)) { this.sfx('thud'); this.fx.shake(t, 4); return this.endPlay('Tackled', BAD, rn.y); }
          if (rn.x <= 11 || rn.x >= W - 11) { if (rn.y > this.los + 8) return this.endPlay('Out of bounds', BAD, rn.y); }
        }
      },
      draw(c) { scene(c, this, level); },
    });
    return g;
  },
};

function player(c, x, y, team, run, face = -Math.PI / 2, ball = false, s = 1) {
  const [jersey, trim] = TEAMS[team], sw = Math.sin(run) * 4 * s;
  shadow(c, x, y + 9 * s, 9 * s, 3 * s, 0.22);
  beam(c, '#2a2f3d', x - 3 * s, y + 2 * s, x - 3 * s, y + 6 * s + sw * 0.5, 4.4 * s, 3.6 * s); beam(c, '#2a2f3d', x - 3 * s, y + 6 * s + sw * 0.5, x - 3.4 * s, y + 10 * s + sw, 3.6 * s, 3 * s);
  beam(c, '#2a2f3d', x + 3 * s, y + 2 * s, x + 3 * s, y + 6 * s - sw * 0.5, 4.4 * s, 3.6 * s); beam(c, '#2a2f3d', x + 3 * s, y + 6 * s - sw * 0.5, x + 3.4 * s, y + 10 * s - sw, 3.6 * s, 3 * s);
  gem(c, jersey, x, y - 2 * s, 8.5 * s, 8 * s, { sides: 7, depth: 0.25 });
  poly(c, trim, [[x - 7 * s, y - 2 * s], [x + 7 * s, y - 2 * s], [x + 6 * s, y + 1 * s], [x - 6 * s, y + 1 * s]]);
  beam(c, '#e0b08a', x - 8 * s, y - 4 * s, x - 10 * s, y - 1 * s - sw * 0.5, 3.2 * s, 2.8 * s); beam(c, '#e0b08a', x - 10 * s, y - 1 * s - sw * 0.5, x - 10.5 * s, y + 3 * s - sw, 2.8 * s, 2.6 * s);
  beam(c, '#e0b08a', x + 8 * s, y - 4 * s, x + 10 * s, y - 1 * s + sw * 0.5, 3.2 * s, 2.8 * s); beam(c, '#e0b08a', x + 10 * s, y - 1 * s + sw * 0.5, x + 10.5 * s, y + 3 * s + sw, 2.8 * s, 2.6 * s);
  gem(c, shade(jersey, -0.15), x, y - 10 * s, 6 * s, 6 * s, { sides: 8, depth: 0.3 });
  poly(c, '#d8dde6', [[x - 4 * s, y - 9 * s], [x + 4 * s, y - 9 * s], [x + 3 * s, y - 6 * s], [x - 3 * s, y - 6 * s]]);
  if (ball) { gem(c, '#8a4f2a', x + 6 * s, y - 6 * s, 5 * s, 3.4 * s, { sides: 6, depth: 0.3 }); }
}

function scene(c, g, level) {
  const cam = g.camY, sy = wy => g.sy(wy);
  // Field: grass stripes every ten yards, yard lines, numbers, end zones.
  c.fillStyle = '#3f8f4c'; c.fillRect(0, 0, W, H);
  for (let k = -2; k < 13; k++) {
    const wy = k * 90, top = sy(wy + 90), bot = sy(wy);
    if (bot < -5 || top > H + 5) continue;
    poly(c, k % 2 ? '#3a8646' : '#449a52', [[0, top], [W, top], [W, bot], [0, bot]]);
    if (k >= 0 && k < 10) {
      poly(c, '#f3f1e6', [[0, bot - 1.5], [W, bot - 1.5], [W, bot + 1.5], [0, bot + 1.5]]);
      for (let x = 70; x < W; x += 110) poly(c, '#f3f1e6', [[x, bot - 5], [x + 2, bot - 5], [x + 2, bot + 5], [x, bot + 5]]);
      const label = k <= 5 ? k * 10 : (10 - k) * 10;
      if (k > 0) { words(c, String(label), 40, bot - 8, 20, 'rgba(243,241,230,.8)'); words(c, String(label), W - 40, bot - 8, 20, 'rgba(243,241,230,.8)'); }
    }
  }
  const gl = sy(GOAL), ge = sy(END);
  poly(c, '#c8412b', [[0, ge], [W, ge], [W, gl], [0, gl]]); words(c, 'HOME', 180, (gl + ge) / 2 + 10, 34, 'rgba(255,250,240,.6)');
  poly(c, '#f3f1e6', [[0, gl - 2], [W, gl - 2], [W, gl + 2], [0, gl + 2]]);
  poly(c, '#f5c542', [[160, ge + 12], [164, ge + 12], [164, ge - 20], [160, ge - 20]]); poly(c, '#f5c542', [[196, ge + 12], [200, ge + 12], [200, ge - 20], [196, ge - 20]]); poly(c, '#f5c542', [[160, ge + 14], [200, ge + 14], [200, ge + 10], [160, ge + 10]]);
  poly(c, '#2a2f3d', [[0, 0], [8, 0], [8, H], [0, H]]); poly(c, '#2a2f3d', [[W - 8, 0], [W, 0], [W, H], [W - 8, H]]);
  // Line of scrimmage and the line to gain.
  poly(c, 'rgba(60,120,220,.7)', [[0, sy(g.los) - 1.5], [W, sy(g.los) - 1.5], [W, sy(g.los) + 1.5], [0, sy(g.los) + 1.5]]);
  if (g.gain < GOAL) poly(c, 'rgba(245,197,66,.9)', [[0, sy(g.gain) - 2], [W, sy(g.gain) - 2], [W, sy(g.gain) + 2], [0, sy(g.gain) + 2]]);
  if (!g.rec.length) return;
  // Routes shown as faint lines before the snap and as open rings during the play.
  if (g.phase === 'huddle') for (const r of g.rec) { c.setLineDash([5, 5]); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.moveTo(r.x, sy(r.y)); for (const [wx, wy] of r.wp) c.lineTo(wx, sy(wy)); c.stroke(); c.setLineDash([]); }
  const draws = [];
  g.def.forEach(d => draws.push([d.y, () => player(c, d.x, sy(d.y), 'them', d.run ?? 0, d.face)]));
  g.rec.forEach(r => { if (g.phase === 'run' && g.runner && g.ball?.r === r) return; draws.push([r.y, () => player(c, r.x, sy(r.y), 'you', r.run ?? 0)]); });
  if (g.runner) draws.push([g.runner.y, () => player(c, g.runner.x, sy(g.runner.y), 'you', g.runner.run ?? 0, 0, true, g.boostLeft > 0 ? 1.15 : 1.05)]);
  if (g.phase !== 'run') draws.push([g.qb.y, () => player(c, g.qb.x, sy(g.qb.y), 'you', 0, 0, g.phase !== 'air' && g.phase !== 'dead', 1.1)]);
  draws.sort((a, b) => b[0] - a[0]).forEach(d => d[1]());
  if (g.phase === 'play') g.rec.forEach((r, i) => {
    const open = r.open > 30 ? '#7ae0a4' : r.open > 20 ? '#ffd45c' : '#ff7a6a', p = 0.5 + 0.5 * Math.sin(g.now * 8 + i);
    c.lineWidth = 2.5; c.strokeStyle = open; c.globalAlpha = 0.65 + 0.35 * p; c.beginPath(); c.arc(r.x, sy(r.y) + 2, 14 + p * 2, 0, 7); c.stroke(); c.globalAlpha = 1;
    words(c, String(i + 1), r.x, sy(r.y) - 18, 12, '#ffffff', '#1d1b16');
  });
  if (g.phase === 'air' && g.ball) {
    const b = g.ball, u = clamp((g.now - b.t0) / (b.t1 - b.t0), 0, 1), x = b.x0 + (b.tx - b.x0) * u, y = b.y0 + (b.ty - b.y0) * u, h = Math.sin(u * Math.PI) * 38;
    shadow(c, x, sy(y) + 2, 6, 2.5, 0.3); gem(c, '#8a4f2a', x, sy(y) - h, 6, 4, { sides: 6, depth: 0.3 });
    c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1.6; c.beginPath(); c.arc(b.tx, sy(b.ty), 12, 0, 7); c.stroke();
  }
  if (g.phase === 'run') { const cool = clamp((g.now - g.boostAt) / 1.6, 0, 1); poly(c, 'rgba(29,27,22,.55)', [[W - 70, 480], [W - 10, 480], [W - 10, 492], [W - 70, 492]]); poly(c, cool >= 1 ? '#7ae0a4' : '#ffd45c', [[W - 68, 482], [W - 68 + 56 * cool, 482], [W - 68 + 56 * cool, 490], [W - 68, 490]]); words(c, 'BURST', W - 40, 476, 10, '#fff', '#1d1b16'); }
  if (g.now - g.bannerAt < 1.4 && g.banner) { const a = clamp(1.4 - (g.now - g.bannerAt), 0, 1); c.globalAlpha = Math.min(1, a * 2); poly(c, 'rgba(29,27,22,.7)', [[0, 214], [W, 214], [W, 262], [0, 262]]); words(c, g.banner, 180, 250, 34, '#ffd45c', '#1d1b16'); c.globalAlpha = 1; }
  if (g.phase === 'huddle' && g.now > 0.3) words(c, `${ORDINAL[g.dn]} and ${g.gain >= GOAL ? 'goal' : Math.max(1, Math.round((g.gain - g.los) / YD))}`, 180, 150, 26, '#fffaf0', '#1d1b16');
  words(c, `TD ${g.tds}   Yards ${g.yards}`, 180, 40, 14, '#fffaf0', '#1d1b16');
  words(c, level.name, 180, 24, 13, 'rgba(255,250,240,.9)', '#1d1b16');
}
