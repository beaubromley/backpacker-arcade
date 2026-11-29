// Puck Duel: air hockey against the computer. Drag your mallet and slam the puck into the other goal.
import { shade, poly, gem, beam, shadow, words } from '../lowpoly.js';
import { W, H, base, clamp, GOOD, BAD, GREAT } from '../kit.js';

const T = 16, B = H - 16, RP = 12, RM = 24, MAXV = 900;
// The rink is as wide as the board; the goals stay the same size, in the middle.
let L = 16, R = W - 16, GOAL_L = 124, GOAL_R = 236;

export default {
  id: 'puck', title: 'Puck Duel', tag: 'Sports', color: '#1f5f9e', wide: true, tapKey: false,
  blurb: 'Air hockey against the computer. First to seven goals, or the best score when time runs out.',
  how: 'Drag to move your mallet in your half. Hit the puck hard and aim for the gap.',
  keys: 'Move the mouse or drag with your finger.',
  levels: [
    { name: 'Rookie Rink', speed: 230, react: 0.28, aim: 70, to: 7, seconds: 75, stars: [200, 450, 700] },
    { name: 'Club Night', speed: 310, react: 0.2, aim: 45, to: 7, seconds: 75, stars: [250, 500, 750] },
    { name: 'Regional Rivals', speed: 390, react: 0.14, aim: 30, to: 7, seconds: 75, stars: [200, 450, 750] },
    { name: 'National Team', speed: 470, react: 0.09, aim: 18, to: 7, seconds: 75, stars: [150, 400, 700] },
    { name: 'Puck Master', speed: 560, react: 0.05, aim: 10, to: 7, seconds: 75, stars: [100, 350, 650] },
  ],
  make(level, rand) {
    L = 16; R = W - 16; GOAL_L = W / 2 - 56; GOAL_R = W / 2 + 56;
    const serve = dir => ({ x: W / 2, y: H / 2 + dir * 40, vx: 0, vy: 0 });
    return base({
      level, me: { x: W / 2, y: 430, vx: 0, vy: 0 }, ai: { x: W / 2, y: 90, vx: 0, vy: 0, tx: W / 2, ty: 90, at: 0 }, puck: serve(1), mine: 0, theirs: 0, serveAt: 0.5, hold: true, ptr: null, banner: '', bannerAt: -9, last: 0,
      hud() { return `${this.mine} to ${this.theirs}`; },
      hover(x, y) { this.target = { x, y }; },
      down(x, y) { this.target = { x, y }; }, move(x, y) { this.target = { x, y }; },
      lock() { this.score = Math.max(0, this.mine * 100 - this.theirs * 30 + (this.mine > this.theirs ? 150 + (this.mine >= level.to ? 100 : 0) : 0)); },
      update(dt, t) {
        const me = this.me, ai = this.ai, p = this.puck;
        // Player mallet chases the pointer, limited to its own half.
        if (this.target) { const tx = clamp(this.target.x, L + RM, R - RM), ty = clamp(this.target.y - (this.touch ? 30 : 0), H / 2 + RM, B - RM), dx = tx - me.x, dy = ty - me.y, d = Math.hypot(dx, dy), step = Math.min(d, 1500 * dt); me.vx = d ? dx / d * step / dt : 0; me.vy = d ? dy / d * step / dt : 0; me.x += me.vx * dt; me.y += me.vy * dt; }
        // The computer: guard the goal, and go after the puck when it is in its half and slow.
        if (t - ai.at > level.react) { ai.at = t; const inHalf = p.y < H / 2 + 10, slow = Math.hypot(p.vx, p.vy) < 260; if (inHalf && (slow || p.y < 200)) { ai.tx = clamp(p.x + (rand() - 0.5) * level.aim + (p.vx > 0 ? -8 : 8), L + RM, R - RM); ai.ty = clamp(p.y - 28, T + RM, H / 2 - RM); } else { ai.tx = clamp(180 + (p.x - 180) * 0.5 + (rand() - 0.5) * level.aim, L + RM, R - RM); ai.ty = 82; } }
        { const dx = ai.tx - ai.x, dy = ai.ty - ai.y, d = Math.hypot(dx, dy), step = Math.min(d, level.speed * dt); ai.vx = d ? dx / d * step / dt : 0; ai.vy = d ? dy / d * step / dt : 0; ai.x += ai.vx * dt; ai.y += ai.vy * dt; }
        if (this.serveAt > t) { return; }
        p.x += p.vx * dt; p.y += p.vy * dt; const f = Math.max(0, 1 - 0.35 * dt); p.vx *= f; p.vy *= f;
        if (p.x < L + RP) { p.x = L + RP; p.vx = Math.abs(p.vx) * 0.92; this.sfx('click'); } if (p.x > R - RP) { p.x = R - RP; p.vx = -Math.abs(p.vx) * 0.92; this.sfx('click'); }
        const inGoal = p.x > GOAL_L + 4 && p.x < GOAL_R - 4;
        if (p.y < T + RP && !inGoal) { p.y = T + RP; p.vy = Math.abs(p.vy) * 0.92; this.sfx('click'); }
        if (p.y > B - RP && !inGoal) { p.y = B - RP; p.vy = -Math.abs(p.vy) * 0.92; this.sfx('click'); }
        for (const m of [me, ai]) {
          const dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy);
          if (d < RM + RP && d > 0.01) {
            const nx = dx / d, ny = dy / d;
            p.x = m.x + nx * (RM + RP); p.y = m.y + ny * (RM + RP);
            const rel = (p.vx - m.vx) * nx + (p.vy - m.vy) * ny;
            if (rel < 0) { p.vx -= 1.9 * rel * nx; p.vy -= 1.9 * rel * ny; this.sfx('hit'); this.fx.burst(t, p.x, p.y, ['#ffffff', '#7fd0ff'], { n: 4, speed: 90 }); }
            const sp = Math.hypot(p.vx, p.vy); if (sp > MAXV) { p.vx *= MAXV / sp; p.vy *= MAXV / sp; }
          }
        }
        // Pinned: a mallet pressing a slow puck into a wall or corner for more than a moment. The puck is freed and goes to the other player.
        { const pressed = [me, ai].some(m => Math.hypot(p.x - m.x, p.y - m.y) < RM + RP + 3); this.pinned = pressed && Math.hypot(p.vx, p.vy) < 140 ? (this.pinned || 0) + dt : 0;
          if (this.pinned > 1.6) { const toMe = p.y < H / 2; this.pinned = 0; this.puck = serve(toMe ? 1 : -1); this.serveAt = t + 0.9; this.say(toMe ? 'Pinned! Your puck' : 'Pinned! Their puck', GOOD); this.sfx('buzz'); return; } }
        if (p.y < -RP || p.y > H + RP) {
          const mine = p.y < 0;
          if (mine) { this.mine++; this.say('GOAL!', GREAT); this.sfx('win'); } else { this.theirs++; this.say('They scored', BAD); this.sfx('buzz'); }
          this.fx.burst(t, p.x, mine ? 30 : H - 30, ['#ffffff', '#f5c542', mine ? '#1f5f9e' : '#c8412b'], { n: 20, speed: 220 });
          this.score = Math.max(0, this.mine * 100 - this.theirs * 30);
          if (this.mine >= level.to || this.theirs >= level.to) { this.lock(); this.end(this.mine > this.theirs); this.outro = 1.0; return; }
          this.puck = serve(mine ? -1 : 1); this.serveAt = t + 1.0;
        }
        this.score = Math.max(0, this.mine * 100 - this.theirs * 30);
      },
      draw(c) { scene(c, this); },
    });
  },
};

function mallet(c, x, y, color) { shadow(c, x + 3, y + 5, RM, RM * 0.4, 0.22); gem(c, shade(color, -0.2), x, y, RM, RM, { sides: 12, depth: 0.3 }); gem(c, color, x, y, RM * 0.66, RM * 0.66, { sides: 10, depth: 0.35 }); gem(c, shade(color, 0.3), x - 2, y - 2, RM * 0.3, RM * 0.3, { sides: 8, depth: 0.1 }); }

function scene(c, g) {
  c.fillStyle = '#1d2740'; c.fillRect(0, 0, W, H);
  poly(c, '#5b86b8', [[L - 8, T - 8], [R + 8, T - 8], [R + 8, B + 8], [L - 8, B + 8]]);
  poly(c, '#d5ecf8', [[L, T], [R, T], [R, B], [L, B]]);
  for (let i = 0; i < 8; i++) poly(c, i % 2 ? '#cfe7f5' : '#dcf0fa', [[L, T + i * 61], [R, T + i * 61], [R, T + (i + 1) * 61], [L, T + (i + 1) * 61]]);
  c.strokeStyle = 'rgba(200,60,60,.5)'; c.lineWidth = 3; c.beginPath(); c.moveTo(L, H / 2); c.lineTo(R, H / 2); c.stroke(); c.strokeStyle = 'rgba(31,78,121,.4)'; c.beginPath(); c.arc(W / 2, H / 2, 46, 0, 7); c.stroke();
  poly(c, '#c8412b', [[GOAL_L, T - 8], [GOAL_R, T - 8], [GOAL_R, T + 4], [GOAL_L, T + 4]]); poly(c, '#1f4e79', [[GOAL_L, B - 4], [GOAL_R, B - 4], [GOAL_R, B + 8], [GOAL_L, B + 8]]);
  poly(c, '#12182a', [[GOAL_L + 4, 0], [GOAL_R - 4, 0], [GOAL_R - 4, T], [GOAL_L + 4, T]]); poly(c, '#12182a', [[GOAL_L + 4, B], [GOAL_R - 4, B], [GOAL_R - 4, H], [GOAL_L + 4, H]]);
  words(c, String(g.theirs), 40, 270, 38, 'rgba(200,65,43,.55)'); words(c, String(g.mine), 40, 316, 38, 'rgba(31,78,121,.65)');
  mallet(c, g.ai.x, g.ai.y, '#c8412b'); mallet(c, g.me.x, g.me.y, '#1f5f9e');
  const p = g.puck; shadow(c, p.x + 2, p.y + 4, 12, 4.5, 0.28); gem(c, '#23272f', p.x, p.y, 12, 12, { sides: 10, depth: 0.35 }); gem(c, '#f5c542', p.x, p.y, 5, 5, { sides: 8, depth: 0.1 });
  if (g.serveAt > g.now) words(c, 'Get ready', W / 2, 250, 22, '#1d2740', '#ffffff');
  if (g.now < 4) words(c, 'Drag to move your mallet', W / 2, 500, 15, '#1d2740');
}
