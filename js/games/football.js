// Touchdown Drive: a retro top-down football game. Tap an open receiver to throw, then run it upfield: left and right to steer,
// spin and stiff arm to shake tacklers, burst for speed.
import { shade, poly, gem, beam, shadow, words } from '../lowpoly.js';
import { W, H, base, clamp, dist, GOOD, BAD, GREAT } from '../kit.js';

const YD = 9, GOAL = 900, END = 990, QB_X = 180, BALL_SPEED = 470, RUN = 108;
// On-screen run controls: three action buttons on the right. Touch anywhere else for a control stick that steers.
const BTN = { spin: [238, 474, 30], arm: [290, 410, 30], burst: [312, 474, 34] };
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
  how: 'Tap a receiver to throw (green ring means open). After the catch, touch anywhere and drag to use the control stick (left and right steer, pull down to slow). SPIN makes a tackler whiff, ARM shoves one away, BURST is a short sprint. Defenders will run you down.',
  keys: 'Keys 1, 2, 3 throw to a receiver. Left and right arrows steer, X spins, Z stiff arms, space is a burst of speed.',
  levels: [
    { name: 'Pebble Creek Pups', cover: 0.8, rushes: 1, rushAt: 3.8, chase: 100, men: 3, deep: 1, seconds: 90, stars: [1000, 2800, 4800] },
    { name: 'Maple Ridge Mustangs', cover: 0.86, rushes: 1, rushAt: 3.2, chase: 106, men: 3, deep: 1, seconds: 90, stars: [900, 2300, 4000] },
    { name: 'Harbor City Hawks', cover: 0.9, rushes: 2, rushAt: 2.8, chase: 112, men: 4, deep: 2, seconds: 90, stars: [800, 1800, 3200] },
    { name: 'Summit State Titans', cover: 0.95, rushes: 2, rushAt: 2.4, chase: 118, men: 4, deep: 2, seconds: 100, stars: [600, 1200, 2200] },
    { name: 'Gold Coast Grizzlies', cover: 1.0, rushes: 3, rushAt: 2.1, chase: 124, men: 5, deep: 3, seconds: 100, stars: [500, 1000, 1800] },
  ],
  make(level, rand) {
    const g = base({
      level, phase: 'huddle', phaseAt: 0, los: 225, gain: 225 + 90, dn: 1, drive: 0, qb: { x: QB_X, y: 207 }, rec: [], def: [], ball: null, runner: null, camY: 160,
      ptrX: QB_X, boostAt: -9, boostLeft: 0, spinAt: -9, armAt: -9, stick: null, dirOvr: null, juked: 0, shoved: 0, runs: 0, tackles: 0, playTime: 0, tds: 0, firsts: 0, yards: 0, banner: '', bannerAt: -9, comp: 0, picks: 0, sacks: 0,
      hud() { const togo = Math.max(1, Math.round((this.gain - this.los) / YD)); return `${ORDINAL[this.dn]} & ${this.gain >= GOAL ? 'Goal' : togo}`; },
      lock() { this.gems = 0; },
      announce(text) { this.banner = text; this.bannerAt = this.now; },
      setup() {
        const los = this.los, flip = rand() < 0.5 ? 1 : -1;
        this.phase = 'huddle'; this.phaseAt = this.now; this.ball = null; this.runner = null; this.playTime = 0; this.blitzed = false;
        this.qb = { x: QB_X, y: los - 20 };
        const names = ['go', 'slant', 'out', 'post', 'curl', 'corner'], starts = [[48, 0], [312, 0], [232, 6]];
        const routeOf = (x, i) => { const dir = x < 180 ? 1 : -1, r = ROUTES[names[Math.floor(rand() * names.length)]]; return typeof r === 'function' ? r(dir) : r; };
        this.rec = starts.map(([x, off], i) => { const rt = routeOf(x, i); return { id: i, x, y: los + off, vx: 0, vy: 0, wp: rt.map(([dx, dy]) => [clamp(x + dx, 28, W - 28), los + off + dy]), seg: 0, speed: 98 + i * 3, open: 0, delay: 0.25 + i * 0.05 }; });
        this.def = [];
        const men = level.men;
        for (let i = 0; i < Math.min(men, 3); i++) this.def.push({ k: 'cover', mark: i, x: starts[i][0], y: los + 36 + (i === 2 ? 14 : 0), speed: 98 * level.cover });
        if (men > 3) this.def.push({ k: 'zone', x: 180, y: los + 110, speed: 90 * level.cover });
        if (men > 4) this.def.push({ k: 'zone', x: 110 * flip + 180, y: los + 70, speed: 88 * level.cover });
        // Safeties play over the top: they stay deeper than the receiver they are watching, and run you down after the catch.
        for (let i = 0; i < level.deep; i++) this.def.push({ k: 'deep', lane: i, x: 180 + (i - (level.deep - 1) / 2) * 120, y: los + 175 + (i % 2) * 25, speed: 96 * level.cover });
        const rn = level.rushes;
        for (let i = 0; i < rn; i++) this.def.push({ k: 'rush', x: 180 + (i - (rn - 1) / 2) * 60, y: los + 10, speed: 74 + level.chase * 0.25, at: level.rushAt + i * 0.25 });
      },
      // Throwing: tap a receiver. Running: hold the left or right side, or use the buttons.
      down(x, y, id) {
        if (this.phase === 'play') {
          let best = null, bd = 95;
          for (const r of this.rec) { const d = Math.hypot(x - r.x, y - this.sy(r.y)); if (d < bd) { bd = d; best = r; } }
          if (best) this.throwTo(best);
        } else if (this.phase === 'run') {
          const hit = name => Math.hypot(x - BTN[name][0], y - BTN[name][1]) < BTN[name][2] + 8;
          if (hit('spin')) return this.spin();
          if (hit('arm')) return this.stiffArm();
          if (hit('burst')) return this.boost();
          if (!this.stick) this.stick = { id, x0: x, y0: y, x, y };
        }
      },
      move(x, y, id) { if (this.stick && this.stick.id === id) { this.stick.x = x; this.stick.y = y; } },
      up(x, y, from, id) { if (this.stick && this.stick.id === id) this.stick = null; },
      key(code, on) {
        if (!on) return;
        const n = /^Digit(\d)$/.exec(code);
        if (n && this.phase === 'play' && this.rec[n[1] - 1]) this.throwTo(this.rec[n[1] - 1]);
        if (this.phase === 'run') { if (code === 'Space') this.boost(); if (code === 'KeyX') this.spin(); if (code === 'KeyZ') this.stiffArm(); }
      },
      // The stick's push, from -1 to 1 sideways, and how hard it is pulled back (0 to 1) to slow down.
      dirIn() { const k = this.keys; let d = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0); if (this.stick) { const sx = this.stick.x - this.stick.x0; d += Math.abs(sx) > 5 ? clamp(sx / 40, -1, 1) : 0; } return this.dirOvr ?? clamp(d, -1, 1); },
      slowIn() { const k = this.keys; let b = k.has('ArrowDown') || k.has('KeyS') ? 1 : 0; if (this.stick) b = Math.max(b, clamp((this.stick.y - this.stick.y0 - 10) / 40, 0, 1)); return b; },
      // Spin: for half a second a tackler who touches you just whiffs. Slows you a little and needs time to recover.
      spin() { if (this.phase === 'run' && this.runner && this.now - this.spinAt > 2.0 && this.runner.spin <= 0) { this.spinAt = this.now; this.runner.spin = 0.5; this.sfx('whoosh'); } },
      // Stiff arm: a quick shove that knocks a tackler in front of you or beside you out of the play. It does nothing to one coming from behind.
      stiffArm() { if (this.phase === 'run' && this.runner && this.now - this.armAt > 1.2) { this.armAt = this.now; this.runner.arm = 0.35; this.runner.armHit = false; this.sfx('thud'); } },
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
        // The five second rush: hold the ball too long and everybody comes after the quarterback.
        if (this.phase === 'play' && this.playTime >= 5 && !this.blitzed) { this.blitzed = true; for (const d of this.def) if (d.k !== 'deep' && d.k !== 'rush') { d.k = 'rush'; d.at = 0; d.speed = 112; } for (const d of this.def) if (d.k === 'rush') { d.at = 0; d.speed = Math.max(d.speed, 108); } this.say('RUSH!', BAD); this.sfx('whoosh'); }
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
          if (d.stun > 0) { d.stun -= dt; d.run = (d.run ?? 0) * 0.9; continue; }
          if (this.phase === 'run' && this.runner) {
            // Pursuit: run to where the runner will be, not where he is. Anybody he has already passed just chases him down from behind.
            const rn = this.runner, spd = level.chase * (d.k === 'zone' ? 1.0 : 0.97), reach = Math.hypot(rn.x - d.x, rn.y - d.y), lead = Math.min(0.7, reach / spd * 0.8);
            tx = clamp(rn.x + (rn.vx || 0) * lead, 10, W - 10); ty = rn.y + (rn.y > d.y ? 0 : RUN * lead); sp = spd;
            if (rn.react > 0 && d.y > rn.y + 40) { tx = d.x; ty = d.y; sp = d.speed * 0.6; }
          }
          else if (d.k === 'deep') {
            // Over the top: watch the deepest receiver in this safety's part of the field, stay behind him and slide with him.
            const n = level.deep, inLane = r => n === 1 || (n === 2 ? (d.lane === 0) === (r.x < 180) : d.lane === 0 ? r.x < 120 : d.lane === 1 ? r.x >= 120 && r.x <= 240 : r.x > 240);
            let w = null; for (const r of this.rec) if (inLane(r) && (!w || r.y > w.y)) w = r; if (!w) for (const r of this.rec) if (!w || r.y > w.y) w = r;
            tx = w.x * 0.85 + d.x * 0.15; ty = Math.max(this.los + 120, w.y + 34); sp = d.speed;
          }
          else if (d.k === 'rush') { if (this.playTime < d.at) { tx = d.x; ty = d.y; } else { tx = this.qb.x; ty = this.qb.y; } }
          else if (d.k === 'cover') { const r = this.rec[d.mark]; tx = r.x + r.vx * 0.12; ty = r.y + 11; }
          else { let n = null, bd = 1e9; for (const r of this.rec) { const dd = Math.hypot(r.x - d.x, r.y - d.y); if (dd < bd) { bd = dd; n = r; } } tx = n.x; ty = n.y + 22; }
          if (this.phase === 'air' && this.ball && d.k !== 'rush' && (d.k !== 'deep' || this.ball.ty > this.los + 100)) { tx = this.ball.tx; ty = this.ball.ty; sp *= 0.9; }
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
            else { this.comp++; this.score += 20; this.phase = 'run'; this.phaseAt = t; this.runner = { x: rx, y: ry, vx: 0, boost: 0, spin: 0, arm: 0, armHit: false, react: 0.3 }; this.runs++; this.stick = null; for (const d of this.def) d.stun = 0; this.say('Caught it!', GOOD); this.sfx('coin'); }
          }
          return;
        }
        if (this.phase === 'run') {
          const rn = this.runner, dir = this.dirIn();
          this.boostLeft = Math.max(0, this.boostLeft - dt); rn.react = Math.max(0, rn.react - dt); rn.spin = Math.max(0, rn.spin - dt); rn.arm = Math.max(0, rn.arm - dt);
          // Left and right set the sideways speed; it eases in and out so the runner leans into cuts.
          const spinning = rn.spin > 0, sp = RUN * (this.boostLeft > 0 ? 1.6 : 1) * (spinning ? 0.8 : 1) * (1 - 0.4 * this.slowIn());
          rn.vx += (dir * 175 - rn.vx) * Math.min(1, dt * 11);
          rn.x = clamp(rn.x + rn.vx * dt, 10, W - 10); rn.y += sp * dt * (1 - Math.min(0.2, Math.abs(rn.vx) / 175 * 0.2)); rn.run = (rn.run ?? 0) + sp * dt / 12;
          if (rn.y >= GOAL) return this.endPlay('TOUCHDOWN!', GREAT, GOAL);
          // The stiff arm shoves one tackler in front of you or beside you out of the way.
          if (rn.arm > 0 && !rn.armHit) {
            for (const d of this.def) if (!(d.stun > 0) && d.y >= rn.y - 6 && Math.hypot(d.x - rn.x, d.y - rn.y) < 27) {
              rn.armHit = true; d.stun = 0.9; const dd = Math.hypot(d.x - rn.x, d.y - rn.y) || 1; d.x += (d.x - rn.x) / dd * 22; d.y += 6; this.shoved++; this.score += 30; this.say('Stiff arm!', GREAT); this.sfx('hit'); this.fx.burst(t, rn.x, this.sy(rn.y), ['#ffffff', '#f5c542'], { n: 8, speed: 120 }); break;
            }
          }
          for (const d of this.def) {
            if (d.stun > 0) continue;
            if (Math.hypot(d.x - rn.x, d.y - rn.y) < (this.boostLeft > 0 ? 9 : 13)) {
              if (spinning) { d.stun = 1.0; this.juked++; this.score += 25; this.say('Juked!', GREAT); this.sfx('boing'); this.fx.burst(t, rn.x, this.sy(rn.y), ['#ffffff', '#7ae0a4'], { n: 8, speed: 120 }); continue; }
              this.sfx('thud'); this.fx.shake(t, 4); this.tackles++; return this.endPlay('Tackled', BAD, rn.y);
            }
          }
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
  if (g.runner) draws.push([g.runner.y, () => {
    const rn = g.runner, x = rn.x, y = sy(rn.y);
    player(c, x, y, 'you', rn.run ?? 0, 0, true, g.boostLeft > 0 ? 1.15 : 1.05);
    if (rn.spin > 0) { const u = 1 - rn.spin / 0.5; c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(x, y - 2, 17, u * 12 + i * 2.1, u * 12 + i * 2.1 + 1.1); c.stroke(); } }
    if (rn.arm > 0) { const side = rn.vx < -10 ? -1 : 1, ext = Math.sin((1 - rn.arm / 0.35) * Math.PI); beam(c, '#e0b08a', x + side * 8, y - 4, x + side * (10 + 16 * ext), y - 8 - 6 * ext, 3.4, 3); gem(c, '#e0b08a', x + side * (11 + 16 * ext), y - 8 - 6 * ext, 3.2, 3.2, { sides: 6, depth: 0.1 }); }
  }]);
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
  if (g.phase === 'run' && g.runner) {
    // Run controls: SPIN / ARM / BURST on the right, each with a ring that fills as it recharges, and the stick wherever you touch.
    const btn = (name, label, on, cool) => {
      const [x, y, r] = BTN[name]; c.fillStyle = on ? 'rgba(255,212,92,.95)' : 'rgba(29,27,22,.55)'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
      c.lineWidth = 4; c.strokeStyle = cool < 1 ? 'rgba(255,250,240,.3)' : 'rgba(255,250,240,.9)'; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke();
      if (cool < 1) { c.strokeStyle = '#4aa0dc'; c.beginPath(); c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * cool); c.stroke(); }
      words(c, label, x, y + 5, r > 32 ? 15 : 13, on ? '#1d1b16' : '#fffaf0', on ? '#fff2b0' : '#1d1b16');
    };
    btn('spin', 'SPIN', g.runner.spin > 0, clamp((g.now - g.spinAt) / 2.0, 0, 1)); btn('arm', 'ARM', g.runner.arm > 0, clamp((g.now - g.armAt) / 1.2, 0, 1)); btn('burst', 'BURST', g.boostLeft > 0, clamp((g.now - g.boostAt) / 1.6, 0, 1));
    if (g.stick) {
      const st = g.stick, dx = st.x - st.x0, dy = st.y - st.y0, d = Math.hypot(dx, dy) || 1, m = Math.min(d, 46), kx = st.x0 + dx / d * m, ky = st.y0 + dy / d * m;
      c.globalAlpha = 0.4; c.fillStyle = '#1d1b16'; c.beginPath(); c.arc(st.x0, st.y0, 46, 0, 7); c.fill();
      c.globalAlpha = 0.8; c.lineWidth = 4; c.strokeStyle = '#fffaf0'; c.beginPath(); c.arc(st.x0, st.y0, 46, 0, 7); c.stroke();
      c.globalAlpha = 0.95; gem(c, '#fffaf0', kx, ky, 17, 17, { sides: 12, depth: 0.2 }); c.globalAlpha = 1;
    }
    if (g.runs <= 2 && g.now - g.phaseAt < 5 && !g.stick) { words(c, 'Touch anywhere and drag to steer', 180, 330, 15, '#fffaf0', '#1d1b16'); words(c, 'SPIN: tacklers whiff. ARM: shove them away', 180, 350, 12, '#fffaf0', '#1d1b16'); }
  }
  if (g.now - g.bannerAt < 1.4 && g.banner) { const a = clamp(1.4 - (g.now - g.bannerAt), 0, 1); c.globalAlpha = Math.min(1, a * 2); poly(c, 'rgba(29,27,22,.7)', [[0, 214], [W, 214], [W, 262], [0, 262]]); words(c, g.banner, 180, 250, 34, '#ffd45c', '#1d1b16'); c.globalAlpha = 1; }
  if (g.phase === 'huddle' && g.now > 0.3) words(c, `${ORDINAL[g.dn]} and ${g.gain >= GOAL ? 'goal' : Math.max(1, Math.round((g.gain - g.los) / YD))}`, 180, 150, 26, '#fffaf0', '#1d1b16');
  words(c, `TD ${g.tds}   Yards ${g.yards}`, 180, 40, 14, '#fffaf0', '#1d1b16');
  if (g.phase === 'play' || g.phase === 'air') {
    // The pocket clock: five seconds before the rush comes.
    const left = Math.max(0, 5 - g.playTime), danger = left < 1.5;
    poly(c, 'rgba(29,27,22,.6)', [[120, 52], [240, 52], [240, 62], [120, 62]]); poly(c, left <= 0 ? '#e8412b' : danger ? '#ff9a3c' : '#7ae0a4', [[122, 54], [122 + 116 * (left / 5), 54], [122 + 116 * (left / 5), 60], [122, 60]]);
    words(c, left <= 0 ? 'RUSH!' : `Rush in ${left.toFixed(1)}`, 180, 76, 12, left <= 0 || danger ? '#ffd45c' : '#fffaf0', '#1d1b16');
  }
  words(c, level.name, 180, 24, 13, 'rgba(255,250,240,.9)', '#1d1b16');
}
