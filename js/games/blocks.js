// Block Bash: smash every brick with the ball, catch the power-ups, and don't let the ball past the paddle.
import { shade, poly, gem, beam, block, shadow, words } from '../lowpoly.js';
import { W, H, base, clamp, GOOD, BAD, GREAT } from '../kit.js';

let BW = 40, PW0 = 72;
const BH = 18, TOP = 78, PAD_Y = 478, BR = 7;
const COLORS = { 1: ['#e8604c', '#f5c542', '#4aa0dc', '#7ac27a', '#b47ad9'], 2: ['#8f939b'], 3: ['#e0a526'] };
const PATTERNS = [
  ['11111111', '11111111', '11111111', '11111111'],
  ['1.1.1.1.', '.1.1.1.1', '1.1.1.1.', '.1.1.1.1', '1.1.1.1.'],
  ['...11...', '..1111..', '.111111.', '11111111', '11111111'],
  ['22222222', '21111112', '21....12', '21111112', '22222222'],
  ['1..11..1', '.1.22.1.', '..1221..', '.1.22.1.', '1..11..1', '33333333'],
  ['12121212', '21212121', '12333321', '21212121', '12121212', '33.33.33'],
];

export default {
  id: 'blocks', title: 'Block Bash', tag: 'Puzzle', color: '#4aa0dc', wide: true, tapKey: false,
  blurb: 'The classic brick breaker with power-ups: wide paddle, multi-ball, slow ball and extra lives.',
  how: 'Slide to move the paddle. Tap to launch the ball. Catch the falling power-ups.',
  keys: 'Move the mouse or use left and right arrows. Space launches.',
  levels: PATTERNS.map((rows, i) => ({ name: ['Warm Up', 'Checkerboard', 'Pyramid', 'The Fortress', 'Bulls-eye', 'Gold Rush'][i], rows, speed: 300 + i * 18, lives: 3, seconds: 150, stars: [[500, 800, 1000], [450, 700, 900], [500, 800, 1050], [700, 1100, 1450], [800, 1250, 1700], [1100, 1700, 2300]][i] })),
  make(level, rand) {
    BW = (W - 40) / level.rows[0].length; PW0 = Math.round(72 * (1 + (W / 360 - 1) * 0.5)); // bricks and paddle grow with the board
    const bricks = [];
    level.rows.forEach((row, ri) => [...row].forEach((ch, ci) => { if (ch >= '1' && ch <= '3') bricks.push({ x: 20 + ci * BW + (ci === 0 ? 0 : 0), y: TOP + ri * (BH + 3), hp: Number(ch), hp0: Number(ch), col: Number(ch) === 1 ? COLORS[1][(ri + ci) % 5] : COLORS[ch][0] }); }));
    const g = base({
      level, bricks, px: W / 2, pw: PW0, wide: 0, slow: 0, lives: level.lives, balls: [], caps: [], tx: W / 2, serve: true,
      hud() { return `Lives ${this.lives}  Bricks ${this.bricks.filter(b => b.hp > 0).length}`; },
      down(x) { this.tx = x; this.launch(); }, move(x) { this.tx = x; }, hover(x) { this.tx = x; },
      key(code, on) { if (on && (code === 'Space' || code === 'ArrowUp')) this.launch(); },
      launch() { for (const b of this.balls) if (b.stuck) { const a = -Math.PI / 2 + (rand() - 0.5) * 0.6; b.stuck = false; b.vx = Math.cos(a) * level.speed; b.vy = Math.sin(a) * level.speed; this.sfx('whoosh'); } },
      newBall() { this.balls = [{ x: this.px, y: PAD_Y - BR - 2, vx: 0, vy: 0, stuck: true }]; },
      lock() { this.gems = 0; },
      update(dt, t) {
        const k = this.keys, dir = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0);
        if (dir) this.tx = this.px + dir * 120;
        this.px += clamp(this.tx - this.px, -620 * dt, 620 * dt); this.pw = PW0 + (this.wide > 0 ? PW0 / 2 : 0); this.px = clamp(this.px, this.pw / 2 + 4, W - this.pw / 2 - 4);
        this.wide = Math.max(0, this.wide - dt); this.slow = Math.max(0, this.slow - dt);
        if (!this.balls.length) this.newBall();
        const sp = this.slow > 0 ? 0.7 : 1;
        for (const b of this.balls) {
          if (b.stuck) { b.x = this.px; b.y = PAD_Y - BR - 2; continue; }
          b.x += b.vx * dt * sp; b.y += b.vy * dt * sp;
          if (b.x < BR) { b.x = BR; b.vx = Math.abs(b.vx); this.sfx('click'); } if (b.x > W - BR) { b.x = W - BR; b.vx = -Math.abs(b.vx); this.sfx('click'); } if (b.y < BR + 38) { b.y = BR + 38; b.vy = Math.abs(b.vy); this.sfx('click'); }
          if (b.vy > 0 && b.y + BR >= PAD_Y && b.y + BR <= PAD_Y + 14 && Math.abs(b.x - this.px) < this.pw / 2 + BR) {
            const off = clamp((b.x - this.px) / (this.pw / 2), -1, 1), a = -Math.PI / 2 + off * 1.0, s = Math.min(560, Math.hypot(b.vx, b.vy) * 1.012);
            b.vx = Math.cos(a) * s; b.vy = Math.sin(a) * s; b.y = PAD_Y - BR; this.sfx('bounce');
          }
          for (const br of this.bricks) {
            if (br.hp <= 0) continue;
            const nx = clamp(b.x, br.x, br.x + BW - 2), ny = clamp(b.y, br.y, br.y + BH), dx = b.x - nx, dy = b.y - ny;
            if (dx * dx + dy * dy < BR * BR) {
              if (Math.abs(dx) > Math.abs(dy)) b.vx = Math.sign(dx || 1) * Math.abs(b.vx); else b.vy = Math.sign(dy || 1) * Math.abs(b.vy);
              br.hp--; this.sfx(br.hp > 0 ? 'click' : 'pop');
              if (br.hp <= 0) { this.score += 10 * br.hp0; this.fx.burst(t, br.x + BW / 2, br.y + BH / 2, [br.col, '#ffffff'], { n: 6, speed: 110 }); if (rand() < 0.16) this.caps.push({ x: br.x + BW / 2, y: br.y, k: ['W', 'M', 'S', 'L'][Math.floor(rand() * 4)] }); }
              break;
            }
          }
        }
        this.balls = this.balls.filter(b => b.y < H + 20);
        if (!this.balls.length && !this.finished) { this.lives--; this.sfx('lose'); if (this.lives <= 0) { this.say('Game over', BAD); this.end(false); this.outro = 1.0; } else { this.say('Ball lost', BAD); this.newBall(); } }
        for (const cp of this.caps) { cp.y += 120 * dt; if (cp.y > PAD_Y - 6 && cp.y < PAD_Y + 12 && Math.abs(cp.x - this.px) < this.pw / 2 + 10) { cp.got = true; this.score += 25; this.sfx('coin');
          if (cp.k === 'W') { this.wide = 12; this.say('Wide paddle', GREAT); } else if (cp.k === 'S') { this.slow = 10; this.say('Slow ball', GREAT); } else if (cp.k === 'L') { this.lives = Math.min(5, this.lives + 1); this.say('Extra life', GREAT); } else { const src = this.balls.find(b => !b.stuck) ?? this.balls[0]; for (const a of [-0.5, 0.5]) this.balls.push({ x: src.x, y: src.y, vx: src.vx ? src.vx * Math.cos(a) - src.vy * Math.sin(a) : 0, vy: src.vy ? src.vx * Math.sin(a) + src.vy * Math.cos(a) : -300, stuck: false }); this.say('Multi-ball', GREAT); } } }
        this.caps = this.caps.filter(cp => !cp.got && cp.y < H + 10);
        if (!this.finished && this.bricks.every(b => b.hp <= 0)) { const bonus = 200 + this.lives * 100; this.gain(bonus, `Cleared! +${bonus}`, GREAT); this.sfx('win'); this.end(true); this.outro = 1.4; }
      },
      draw(c) { scene(c, this, level); },
    });
    return g;
  },
};

function scene(c, g, level) {
  c.fillStyle = '#1d2740'; c.fillRect(0, 0, W, H); for (let i = 0, n = Math.ceil(W / 50) + 1; i < n; i++) poly(c, i % 2 ? '#212c47' : '#26324f', [[i * 50 - 10, 0], [i * 50 + 30, 0], [i * 50 + 10, H]]);
  poly(c, '#12182a', [[0, 0], [W, 0], [W, 38], [0, 38]]); words(c, level.name, W / 2, 26, 17, '#fffaf0');
  for (const b of g.bricks) if (b.hp > 0) { block(c, b.col, b.x, b.y + 3, BW - 3, BH - 3, 3); if (b.hp0 === 3 || (b.hp0 === 2 && b.hp === 1)) { c.globalAlpha = 0.5; poly(c, '#ffffff', [[b.x + 4, b.y + 4], [b.x + 14, b.y + 4], [b.x + 6, b.y + 9]]); c.globalAlpha = 1; } }
  for (const cp of g.caps) { const col = { W: '#4aa0dc', M: '#e0508a', S: '#7ac27a', L: '#e8412b' }[cp.k]; gem(c, col, cp.x, cp.y, 11, 9, { sides: 8, depth: 0.3 }); words(c, cp.k, cp.x, cp.y + 5, 12, '#ffffff'); }
  shadow(c, g.px + 2, PAD_Y + 12, g.pw / 2, 3, 0.3);
  poly(c, '#cfd5df', [[g.px - g.pw / 2, PAD_Y], [g.px + g.pw / 2, PAD_Y], [g.px + g.pw / 2 - 4, PAD_Y + 12], [g.px - g.pw / 2 + 4, PAD_Y + 12]]); poly(c, '#e8ecf4', [[g.px - g.pw / 2, PAD_Y], [g.px + g.pw / 2, PAD_Y], [g.px + g.pw / 2 - 2, PAD_Y + 4], [g.px - g.pw / 2 + 2, PAD_Y + 4]]);
  for (const s of [-1, 1]) gem(c, '#e8604c', g.px + s * (g.pw / 2 - 2), PAD_Y + 6, 7, 7, { sides: 6, depth: 0.25 });
  for (const b of g.balls) { shadow(c, b.x + 2, b.y + 5, BR, 2.4, 0.25); gem(c, '#fffaf0', b.x, b.y, BR, BR, { sides: 9, depth: 0.3 }); }
  if (g.balls.some(b => b.stuck)) words(c, 'Tap to launch', W / 2, 400, 16, '#fffaf0');
  if (g.wide > 0) words(c, 'WIDE', 40, 494, 11, '#4aa0dc'); if (g.slow > 0) words(c, 'SLOW', W - 30, 494, 11, '#7ac27a');
}
