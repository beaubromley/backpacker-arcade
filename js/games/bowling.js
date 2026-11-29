// Strike Zone: ten frames of bowling. Start your swipe where you want the ball, and flick up the lane.
import { shade, poly, gem, beam, shadow, words } from '../lowpoly.js';
import { W, H, base, clamp, GOOD, BAD, GREAT } from '../kit.js';

const FOUL = 458, RB = 11, RP = 7.5, BACK = 44;
const HOME0 = [[180, 150], [169, 130], [191, 130], [158, 110], [180, 110], [202, 110], [147, 90], [169, 90], [191, 90], [213, 90]];
// The lane stays in the middle of the board; a wide board gets score cards on both sides.
let LEFT = 110, RIGHT = 250, HOME = HOME0;
const layout = () => { const o = Math.round(W / 2 - 180); LEFT = 110 + o; RIGHT = 250 + o; HOME = HOME0.map(([x, y]) => [x + o, y]); };

// Classic scoring from a list of rolls; counts what it can as the game goes on.
export function tally(rolls) {
  let total = 0, i = 0;
  for (let f = 0; f < 10; f++) {
    if (rolls[i] === undefined) break;
    if (rolls[i] === 10) { if (rolls[i + 1] === undefined || rolls[i + 2] === undefined) { total += 10 + (rolls[i + 1] ?? 0) + (rolls[i + 2] ?? 0); i += 1; continue; } total += 10 + rolls[i + 1] + rolls[i + 2]; i += 1; }
    else if (rolls[i + 1] !== undefined && rolls[i] + rolls[i + 1] === 10) { total += 10 + (rolls[i + 2] ?? 0); i += 2; }
    else { total += rolls[i] + (rolls[i + 1] ?? 0); i += 2; }
  }
  return total;
}

export default {
  id: 'bowling', title: 'Strike Zone', tag: 'Sports', color: '#1f5f9e', wide: true, tapKey: false,
  blurb: 'Ten frames, real bowling scoring. Strikes and spares pile up the points.',
  how: 'Put your finger where the ball should start, then flick up the lane. A longer flick is faster.',
  keys: 'Mouse or touch. Click near the foul line and drag up.',
  levels: [
    { name: 'Bumper Lanes', bumpers: true, drift: 0, mass: 3.4, seconds: 150, stars: [100, 150, 200] },
    { name: 'League Night', bumpers: false, drift: 0, mass: 3.4, seconds: 150, stars: [100, 170, 230] },
    { name: 'Slippery Oil', bumpers: false, drift: 70, mass: 3.4, seconds: 150, stars: [60, 110, 160] },
    { name: 'Heavy Pins', bumpers: false, drift: 30, mass: 2.4, seconds: 150, stars: [70, 120, 170] },
    { name: 'Wobbly Rack', bumpers: false, drift: 40, mass: 3, shift: 34, seconds: 150, stars: [70, 120, 170] },
  ],
  make(level, rand) {
    layout();
    const rack = () => HOME.map(([x, y]) => ({ x, y, hx: x, hy: y, vx: 0, vy: 0, down: false, fall: 0 }));
    return base({
      level, pins: rack(), ball: null, state: 'aim', rolls: [], frame: 1, roll: 1, stateAt: 0, settle: 0, knocked: 0, shiftOff: 0, shiftT: 0, banner: '', bannerAt: -9, aimX: W / 2, aim: null, standing: 10, firstOfTenth: 0,
      hud() { return `Frame ${Math.min(10, this.frame)}`; },
      lock() {},
      down(x, y) { if (this.state === 'aim' && y > 330) this.aim = { x: clamp(x, LEFT + 8, RIGHT - 8), y }; },
      move(x, y) { if (this.aim) this.aimX = clamp(this.aim.x + (x - this.aim.x) * 0, LEFT + 8, RIGHT - 8); },
      up(x, y, from) {
        if (this.state !== 'aim' || !this.aim) return;
        const dy = from.y - y, dx = x - from.x;
        this.aim = null;
        if (dy < 40) return;
        const angle = clamp(Math.atan2(dx, dy), -0.42, 0.42), speed = clamp(dy * 2.4, 250, 560);
        this.ball = { x: clamp(from.x, LEFT + 8, RIGHT - 8), y: FOUL, vx: Math.sin(angle) * speed, vy: -Math.cos(angle) * speed, gutter: false, spin: dx * 0.02, t0: this.now };
        this.prevDown = this.pins.filter(p => p.down).length; this.state = 'roll'; this.stateAt = this.now; this.knocked = 0; this.sfx('whoosh');
      },
      update(dt, t) {
        if (this.state === 'aim') {
          if (level.shift) { const off = Math.sin(t * 1.3) * level.shift, d = off - this.shiftOff; this.shiftOff = off; for (const p of this.pins) if (!p.down) { p.x += d; p.hx += d; } }
          return;
        }
        const live = this.pins;
        if (this.ball) {
          const b = this.ball;
          if (!b.gutter) {
            b.vx += (Math.sin((t - b.t0) * 2.2) * level.drift + b.spin * 30) * dt;
            if (b.x < LEFT || b.x > RIGHT) { if (level.bumpers) { b.x = clamp(b.x, LEFT, RIGHT); b.vx *= -0.6; } else { b.gutter = true; b.vx = 0; b.x = b.x < W / 2 ? LEFT - 9 : RIGHT + 9; this.sfx('thud'); } }
          }
          b.x += b.vx * dt; b.y += b.vy * dt;
          if (!b.gutter) for (const p of live) {
            const dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy);
            if (d < RB + RP && d > 0.01) {
              const nx = dx / d, ny = dy / d, rel = (b.vx - p.vx) * nx + (b.vy - p.vy) * ny;
              if (rel > 0) { const imp = (1.5 * rel * level.mass) / (1 + level.mass); p.vx += nx * imp * 1.4; p.vy += ny * imp * 1.4; b.vx -= nx * imp / level.mass * 0.8; b.vy -= ny * imp / level.mass * 0.8; if (!p.down) { p.down = true; this.sfx('hit'); } }
              p.x = b.x + nx * (RB + RP); p.y = b.y + ny * (RB + RP);
            }
          }
          if (b.y < BACK - 20) { this.ball = null; this.settle = 0; }
        }
        // Pins push each other, slide to a stop and fall when hit.
        for (const p of live) {
          p.x += p.vx * dt; p.y += p.vy * dt; const f = Math.max(0, 1 - 2.0 * dt); p.vx *= f; p.vy *= f;
          if (p.x < LEFT - 12) { p.x = LEFT - 12; p.vx = Math.abs(p.vx) * 0.5; } if (p.x > RIGHT + 12) { p.x = RIGHT + 12; p.vx = -Math.abs(p.vx) * 0.5; }
          if (p.y < BACK) { p.y = BACK; p.vy = Math.abs(p.vy) * 0.4; }
          if (!p.down && Math.hypot(p.x - p.hx, p.y - p.hy) > 9) p.down = true;
          if (p.down) p.fall = Math.min(1, p.fall + dt * 4);
        }
        for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
          const a = live[i], c = live[j], dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy);
          if (d < RP * 2 && d > 0.01) {
            const nx = dx / d, ny = dy / d, rel = (a.vx - c.vx) * nx + (a.vy - c.vy) * ny;
            if (rel > 0) { a.vx -= nx * rel * 0.85; a.vy -= ny * rel * 0.85; c.vx += nx * rel * 0.85; c.vy += ny * rel * 0.85; if (rel > 25) { if (!a.down) a.down = true; if (!c.down) c.down = true; } }
            const push = (RP * 2 - d) / 2; a.x -= nx * push; a.y -= ny * push; c.x += nx * push; c.y += ny * push;
          }
        }
        if (this.state === 'roll' && !this.ball) {
          this.settle += dt;
          const moving = live.some(p => Math.hypot(p.vx, p.vy) > 6);
          if (!moving && this.settle > 0.6 || this.settle > 3) this.finishRoll(t);
        } else if (this.state === 'roll' && this.ball && t - this.stateAt > 5) this.ball = null;
        if (this.state === 'between' && t - this.stateAt > 1.1) this.next(t);
      },
      finishRoll(t) {
        const down = this.pins.filter(p => p.down).length;
        const knocked = down - this.standingBefore();
        this.rolls.push(knocked); this.knocked = knocked; this.score = tally(this.rolls);
        const f = this.frame, strike = knocked === 10 || (this.roll === 1 && this.pins.filter(p => !p.down).length === 0), spare = this.roll === 2 && this.pins.every(p => p.down) && !strike;
        this.banner = strike ? 'STRIKE!' : this.pins.every(p => p.down) ? 'Spare!' : knocked === 0 ? 'Gutter ball' : `${knocked} down`; this.bannerAt = t;
        this.sfx(strike ? 'win' : knocked ? 'ding' : 'buzz');
        if (strike) this.fx.burst(t, W / 2, 200, ['#f5c542', '#ffffff', '#1f5f9e'], { n: 26, speed: 230 });
        this.state = 'between'; this.stateAt = t; this.lastStrike = strike; this.lastSpare = spare;
        void f;
      },
      standingBefore() { return this.prevDown ?? 0; },
      next(t) {
        const allDown = this.pins.every(p => p.down);
        let resetRack = false, done = false;
        if (this.frame < 10) { if (this.roll === 1 && !allDown) { this.roll = 2; } else { this.frame++; this.roll = 1; resetRack = true; } }
        else {
          const r = this.rolls.slice(this.tenthStart ??= this.rolls.length - 1);
          if (this.roll === 1) { this.roll = 2; if (allDown) resetRack = true; }
          else if (this.roll === 2) { const first = r[0], second = r[1]; if (first === 10 || first + second === 10) { this.roll = 3; if (allDown) resetRack = true; else if (first + second === 10) resetRack = true; } else done = true; }
          else done = true;
        }
        if (done) { this.end(true); this.outro = 0.4; return; }
        if (resetRack) this.pins = HOME.map(([x, y]) => ({ x: x + this.shiftOff, y, hx: x + this.shiftOff, hy: y, vx: 0, vy: 0, down: false, fall: 0 }));
        else this.pins = this.pins.filter(p => !p.down).map(p => ({ ...p, vx: 0, vy: 0 }));
        this.prevDown = 0; this.state = 'aim'; this.ball = null;
      },
      draw(c) { scene(c, this, level); },
    });
  },
};

function scene(c, g, level) {
  c.fillStyle = '#2a2f3d'; c.fillRect(0, 0, W, H);
  for (let i = 0, nb = Math.ceil(W / 50) + 1; i < nb; i++) poly(c, i % 2 ? '#262b38' : '#2e3445', [[i * 50 - 10, 0], [i * 50 + 30, 0], [i * 50 + 10, H]]);
  // Lane: planks, arrows, foul line; gutters either side.
  poly(c, '#15181f', [[LEFT - 22, 30], [RIGHT + 22, 30], [RIGHT + 22, H], [LEFT - 22, H]]);
  for (const [x0, x1] of [[LEFT - 20, LEFT], [RIGHT, RIGHT + 20]]) { poly(c, '#0d0f14', [[x0, 30], [x1, 30], [x1, H], [x0, H]]); poly(c, '#262b38', [[x0, 30], [x0 + 3, 30], [x0 + 3, H], [x0, H]]); }
  if (level.bumpers) for (const x of [LEFT - 4, RIGHT + 0]) beam(c, '#e0508a', x + 2, 40, x + 2, FOUL + 10, 8, 8);
  for (let i = 0; i < 7; i++) poly(c, i % 2 ? '#d9a366' : '#e2b078', [[LEFT + i * 20, 30], [LEFT + (i + 1) * 20, 30], [LEFT + (i + 1) * 20, H], [LEFT + i * 20, H]]);
  poly(c, '#6a4a2a', [[LEFT, 30], [RIGHT, 30], [RIGHT, 70], [LEFT, 70]]);
  for (let k = 0; k < 7; k++) poly(c, '#b8682a', [[LEFT + 10 + k * 20 - 4, 340 + Math.abs(k - 3) * 10], [LEFT + 10 + k * 20 + 4, 340 + Math.abs(k - 3) * 10], [LEFT + 10 + k * 20, 354 + Math.abs(k - 3) * 10]]);
  poly(c, '#c8412b', [[LEFT, FOUL + 6], [RIGHT, FOUL + 6], [RIGHT, FOUL + 9], [LEFT, FOUL + 9]]);
  // Pins.
  for (const p of g.pins) {
    shadow(c, p.x + 1, p.y + 3, 6, 2.4, 0.22);
    if (p.fall > 0.2) { c.globalAlpha = 1 - p.fall * 0.45; c.save(); c.translate(p.x, p.y); c.rotate(p.fall * 1.4 + p.x); poly(c, '#eaeaea', [[-9, -3], [9, -3], [9, 3], [-9, 3]]); poly(c, '#c8412b', [[-3, -3], [1, -3], [1, 3], [-3, 3]]); c.restore(); c.globalAlpha = 1; }
    else { gem(c, '#f4f2ea', p.x, p.y, RP, RP, { sides: 8, depth: 0.3 }); poly(c, '#c8412b', [[p.x - 6, p.y - 1.5], [p.x + 6, p.y - 1.5], [p.x + 5, p.y + 1.5], [p.x - 5, p.y + 1.5]]); }
  }
  if (g.ball) { const b = g.ball; shadow(c, b.x + 2, b.y + 4, 11, 4, 0.25); gem(c, '#2f4f9e', b.x, b.y, RB, RB, { sides: 12, depth: 0.35 }); for (const [dx, dy] of [[-3, -2], [2, -4], [3, 1]]) gem(c, '#14203f', b.x + dx, b.y + dy, 1.8, 1.8, { sides: 6, depth: 0 }); }
  if (g.state === 'aim') {
    // The ball waits where the swipe begins.
    const x = g.aim ? g.aim.x : W / 2; shadow(c, x + 2, FOUL + 4, 11, 4, 0.25); gem(c, '#2f4f9e', x, FOUL, RB, RB, { sides: 12, depth: 0.35 });
    if (g.aim) { c.setLineDash([6, 6]); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.moveTo(x, FOUL); c.lineTo(x, 80); c.stroke(); c.setLineDash([]); }
    else if (g.now < 8) words(c, 'Swipe up from the foul line', W / 2, 430, 15, '#fffaf0', '#1d1b16');
  }
  const frameBoxes = 10, side = W >= 480;
  for (let i = 0; i < (side ? 0 : frameBoxes); i++) { const x = 20 + i * 32, on = i + 1 === g.frame; poly(c, on ? '#e0a526' : 'rgba(255,255,255,.18)', [[x, 8], [x + 28, 8], [x + 28, 28], [x, 28]]); words(c, String(i + 1), x + 14, 23, 13, on ? '#1d1b16' : '#fffaf0'); }
  if (g.now - g.bannerAt < 1.3) { c.globalAlpha = clamp(1.3 - (g.now - g.bannerAt), 0, 1); words(c, g.banner, W / 2, 250, 38, '#ffd45c', '#1d1b16'); c.globalAlpha = 1; }
  words(c, `Roll ${g.roll}   Total ${g.score}`, W / 2, 52, 15, '#fffaf0', '#1d1b16');
  if (side) sideCards(c, g, level);
}

// Marks for each frame from the list of rolls: X for a strike, / for a spare, - for a miss.
function marks(rolls) {
  const out = []; let i = 0;
  for (let f = 0; f < 10 && rolls[i] !== undefined; f++) {
    const m = n => n === 0 ? '-' : String(n);
    if (f === 9) { const r = rolls.slice(i); let str = ''; r.forEach((n, k) => { str += (n === 10 ? 'X' : k > 0 && r[k - 1] !== 10 && r[k - 1] + n === 10 ? '/' : m(n)) + ' '; }); out.push(str.trim()); break; }
    if (rolls[i] === 10) { out.push('X'); i += 1; }
    else if (rolls[i + 1] !== undefined) { out.push(m(rolls[i]) + ' ' + (rolls[i] + rolls[i + 1] === 10 ? '/' : m(rolls[i + 1]))); i += 2; }
    else { out.push(m(rolls[i])); i += 1; }
  }
  return out;
}
// A wide board has room beside the lane: the score card on the left, the rack and a tip on the right.
function sideCards(c, g, level) {
  const lx = 16, lw = LEFT - 60 - lx, rx = RIGHT + 44, rw = W - 16 - rx;
  if (lw < 90 || rw < 90) return;
  const card = (x, y, w, h) => { c.fillStyle = 'rgba(12,16,28,.6)'; c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 1.5; c.beginPath(); c.roundRect(x, y, w, h, 12); c.fill(); c.stroke(); };
  const m = marks(g.rolls);
  card(lx, 40, lw, 330); words(c, 'SCORE CARD', lx + lw / 2, 66, 14, '#ffd45c', '#0d1018'); words(c, String(Math.round(g.score)), lx + lw / 2, 112, 40, '#fffaf0', '#0d1018');
  const bw = (lw - 30) / 2;
  for (let i = 0; i < 10; i++) { const x = lx + 10 + (i % 2) * (bw + 10), y = 134 + Math.floor(i / 2) * 46, on = i + 1 === g.frame; c.fillStyle = on ? '#e0a526' : 'rgba(255,255,255,.14)'; c.beginPath(); c.roundRect(x, y, bw, 38, 6); c.fill(); words(c, String(i + 1), x + 12, y + 14, 11, on ? '#1d1b16' : '#bcd0e8'); words(c, m[i] ?? '', x + bw / 2 + 4, y + 30, 16, on ? '#1d1b16' : '#fffaf0'); }
  card(rx, 40, rw, 150); words(c, 'PINS LEFT', rx + rw / 2, 66, 14, '#ffd45c', '#0d1018'); words(c, String(g.pins.filter(p => !p.down).length), rx + rw / 2, 126, 54, '#fffaf0', '#0d1018'); words(c, `Frame ${Math.min(10, g.frame)}  Roll ${g.roll}`, rx + rw / 2, 164, 14, '#bcd0e8', '#0d1018');
  card(rx, 206, rw, 120); words(c, level.bumpers ? 'Bumpers are up' : 'No bumpers', rx + rw / 2, 232, 13, '#ffd45c', '#0d1018'); words(c, 'Start your swipe where', rx + rw / 2, 258, 12, '#fffaf0', '#0d1018'); words(c, 'you want the ball, then', rx + rw / 2, 276, 12, '#fffaf0', '#0d1018'); words(c, 'flick up the lane.', rx + rw / 2, 294, 12, '#fffaf0', '#0d1018');
}
