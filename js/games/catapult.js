// Catapult Crush: slingshot a boulder into the towers and pop every grumble hiding inside. Fewer shots, bigger bonus.
import { shade, poly, gem, beam, block, gradient, sky, ridge, cloud, pine, shadow, words } from '../lowpoly.js';
import { W, H, base, clamp, GOOD, BAD, GREAT } from '../kit.js';

const GROUND = 450, CELL = 24, SY = 372, GRAV = 880;
// The slingshot and the towers sit together in the middle of the board, so a wide board just shows more countryside.
let SX = 62, ORIGIN_X = 176;
const TYPES = { W: { c: '#c98d56', need: 150, pts: 10, hp: 1 }, S: { c: '#8f939b', need: 330, pts: 25, hp: 2 }, G: { c: '#9fd6f0', need: 60, pts: 5, hp: 1 }, T: { c: '#6fc46a', need: 40, pts: 200, hp: 1, target: true } };
const LAYOUTS = [
  ['..T..', '.WWW.', '.WTW.', '.WWW.'],
  ['T.....T', 'WW...WW', 'WGW.WGW', 'WWW.WWW'],
  ['...T...', '..WWW..', '..WTW..', '.WWGWW.', 'WWWWWWW'],
  ['T.....T', 'WS...SW', 'WG.T.GW', 'WWWWWWW', 'WSSSSSW'],
  ['.T.T.T.', '.WWWWW.', '.SGGGS.', '.SWTWS.', 'WSSSSSW'],
];
const SHOTS = [5, 5, 5, 6, 6];
const parse = rows => { const cells = []; rows.forEach((row, ri) => [...row].forEach((ch, ci) => { if (TYPES[ch]) cells.push({ ch, col: ci, row: rows.length - 1 - ri, y: 0, vy: 0, hp: TYPES[ch].hp }); })); return cells; };

export default {
  id: 'catapult', title: 'Catapult Crush', tag: 'Skill', color: '#c8412b', wide: true, tapKey: false,
  blurb: 'Fling boulders at wobbly towers. Pop every green grumble and save your shots for the bonus.',
  how: 'Touch anywhere and drag back like a joystick: the boulder flies the opposite way, along the dotted path. Let go to fire. Unused shots earn a bonus. Stone is tough; wood and glass break easily.',
  keys: 'Click anywhere and drag back, then release.',
  levels: LAYOUTS.map((rows, i) => ({ name: ['Wooden Hut', 'Twin Towers', 'The Pyramid', 'Stone Keep', 'Grumble Castle'][i], rows, shots: SHOTS[i], seconds: 100, stars: [[500, 800, 1100], [650, 1000, 1400], [700, 1100, 1500], [800, 1300, 1800], [900, 1400, 1900]][i] })),
  make(level, rand) {
    SX = 62 + Math.round((W - 360) / 2); ORIGIN_X = 176 + Math.round((W - 360) / 2);
    const cells = parse(level.rows);
    const rowsN = level.rows.length;
    return base({
      level, cells, shots: level.shots, ball: null, drag: null, pops: 0, targets: cells.filter(c => TYPES[c.ch].target).length, ended: 0, banner: '', bannerAt: -9, breakAt: -9, debris: [],
      cellX(cc) { return ORIGIN_X + cc.col * CELL; }, cellY(cc) { return GROUND - (cc.row + 1) * CELL; },
      hud() { return `Shots ${this.shots}`; },
      down(x, y) { if (!this.ball && this.shots > 0 && !this.ended) this.drag = { x, y, cx: x, cy: y }; },
      move(x, y) { if (this.drag) { this.drag.cx = x; this.drag.cy = y; } },
      up() {
        const d = this.drag; this.drag = null; if (!d || this.ball) return;
        const pull = this.pullVec(d); if (pull.len < 14) return;
        this.ball = { x: SX + pull.px, y: SY + pull.py, vx: -pull.px * 7.2, vy: -pull.py * 7.2, r: 9, bounces: 0, t0: this.now, hits: 0 }; this.shots--; this.sfx('whoosh');
      },
      pullVec(d) { let px = d.cx - d.x, py = d.cy - d.y; const len = Math.hypot(px, py), m = Math.min(len, 80); if (len > 0) { px *= m / len; py *= m / len; } return { px: Math.min(px, 20), py, len: m }; },
      lock() { this.gems = 0; },
      update(dt, t) {
        const b = this.ball;
        if (b) {
          b.vy += GRAV * dt; b.x += b.vx * dt; b.y += b.vy * dt;
          if (b.y > GROUND - b.r) { b.y = GROUND - b.r; b.vy *= -0.4; b.vx *= 0.7; if (Math.abs(b.vy) > 40) this.sfx('thud'); b.bounces++; }
          let touch = b.y >= GROUND - b.r - 0.5;
          for (const cc of this.cells) {
            if (cc.dead) continue;
            const x = this.cellX(cc), y = this.cellY(cc) + cc.y, T = TYPES[cc.ch];
            const nx = clamp(b.x, x, x + CELL), ny = clamp(b.y, y, y + CELL), dx = b.x - nx, dy = b.y - ny, d = Math.hypot(dx, dy);
            if (d < b.r) {
              const sp = Math.hypot(b.vx, b.vy);
              if (sp > T.need * (T.target ? 1 : 1) || T.target) {
                cc.hp--; if (cc.hp <= 0) this.smash(cc, t); else { this.sfx('hit'); cc.crack = true; }
                b.vx *= 0.72; b.vy *= 0.72; b.hits++;
              } else if (d > 0.01) { touch = true; const nxn = dx / d, nyn = dy / d; b.x = nx + nxn * b.r; b.y = ny + nyn * b.r; const vn = b.vx * nxn + b.vy * nyn; if (vn < 0) { b.vx -= 1.4 * vn * nxn; b.vy -= 1.4 * vn * nyn; this.sfx('thud'); } }
            }
          }
          // A boulder that just sits on a block or the ground is spent: the shot ends instead of waiting.
          b.restT = touch && Math.hypot(b.vx, b.vy) < 45 ? (b.restT || 0) + dt : 0;
          if (b.x > W + 40 || b.x < -60 || b.restT > 0.7 || (b.bounces > 3) || (Math.hypot(b.vx, b.vy) < 25 && b.y >= GROUND - b.r - 1) || t - b.t0 > 5) { this.ball = null; this.after = t; }
        }
        // Blocks drop when what was holding them up is gone.
        let moving = false;
        for (const col of new Set(this.cells.map(c => c.col))) {
          const stack = this.cells.filter(c => c.col === col && !c.dead).sort((a, b) => a.row - b.row);
          stack.forEach((cc, i) => { if (cc.row > i) { cc.row--; cc.y -= CELL; } });
        }
        for (const cc of this.cells) { if (cc.dead) continue; if (cc.y < 0) { cc.vy += 1400 * dt; cc.y += cc.vy * dt; if (cc.y >= 0) { cc.y = 0; if (cc.vy > 200) this.sfx('thud'); cc.vy = 0; } moving = true; } }
        // A block landing on a grumble pops it.
        for (const cc of this.cells) if (!cc.dead && TYPES[cc.ch].target) { const above = this.cells.find(o => !o.dead && o.col === cc.col && o.row === cc.row + 1 && o.y < -2 && !TYPES[o.ch].target); if (above && above.vy > 260) this.smash(cc, t); }
        this.debris = this.debris.filter(d => t - d.t < 0.8); for (const d of this.debris) { d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 700 * dt; }
        const targetsLeft = this.cells.filter(c => !c.dead && TYPES[c.ch].target).length;
        if (!this.finished && !this.ball && !moving && t - (this.after ?? 0) > 0.8) {
          if (targetsLeft === 0) { const bonus = this.shots * 150; this.gain(bonus, `Cleared! +${bonus} bonus`, GREAT); this.sfx('win'); this.end(true); this.outro = 1.6; }
          else if (this.shots <= 0) { this.say('Out of shots', BAD); this.sfx('buzz'); this.end(false); this.outro = 1.2; }
        }
      },
      smash(cc, t) {
        cc.dead = true; const T = TYPES[cc.ch];
        this.score += T.pts; if (T.target) { this.pops++; this.say('Pop! +200', GREAT); this.sfx('win'); } else this.sfx(cc.ch === 'G' ? 'pop' : 'crash');
        for (let i = 0; i < 5; i++) this.debris.push({ x: this.cellX(cc) + CELL / 2, y: this.cellY(cc) + cc.y + CELL / 2, vx: (rand() - 0.5) * 220, vy: -rand() * 200, t, c: T.c });
      },
      draw(c) { scene(c, this, level); },
    });
  },
};

function scene(c, g, level) {
  const t = g.now;
  sky(c, '#8fcbe8', '#fde7c4', GROUND); gem(c, '#ffd77a', W - 60, 70, 26, 26, { sides: 12, depth: 0.1 });
  for (let i = 0, n = Math.ceil(W / 190) + 2; i < n; i++) cloud(c, ((i * 190 + t * 5) % (n * 190)) - 80, 60 + (i % 3) * 38, 1 - (i % 3) * 0.2);
  ridge(c, '#b9a58f', GROUND - 40, 110, 40, 150, GROUND); ridge(c, '#9c7e62', GROUND - 10, 70, 100, 110, GROUND); for (let i = 0; i < 3; i++) pine(c, ORIGIN_X - 26 + i * 70, GROUND - 4, 0.9, '#4a9a5c');
  poly(c, '#6aa14f', [[0, GROUND], [W, GROUND], [W, H], [0, H]]); for (let i = 0, ng = Math.ceil(W / 44) + 2; i < ng; i++) poly(c, i % 2 ? '#64a249' : '#70ab55', [[i * 44, GROUND], [i * 44 + 44, GROUND], [i * 44 + 66, H], [i * 44 + 22, H]]);
  // The slingshot, with its band.
  beam(c, '#6a4a2a', SX - 8, GROUND, SX - 8, SY + 6, 10, 8); beam(c, '#6a4a2a', SX + 8, GROUND, SX + 8, SY - 4, 10, 8); beam(c, '#6a4a2a', SX - 8, SY + 6, SX - 16, SY - 12, 8, 6); beam(c, '#6a4a2a', SX + 8, SY - 4, SX + 16, SY - 22, 8, 6);
  const drag = g.drag && !g.ball ? g.pullVec(g.drag) : null, bx = drag ? SX + drag.px : SX, by = drag ? SY + drag.py : SY;
  c.lineWidth = 4; c.strokeStyle = '#3a2a1a'; c.beginPath(); c.moveTo(SX - 16, SY - 12); c.lineTo(bx, by); c.lineTo(SX + 16, SY - 22); c.stroke();
  if (g.drag && !g.ball) { const d0 = g.drag; c.globalAlpha = 0.55; gem(c, '#ffffff', d0.x, d0.y, 30, 30, { sides: 14, depth: 0 }); c.globalAlpha = 0.9; gem(c, '#c8412b', d0.cx === d0.x && d0.cy === d0.y ? d0.x : d0.x + (drag ? drag.px : 0), d0.y + (drag ? drag.py : 0), 12, 12, { sides: 10, depth: 0.3 }); c.globalAlpha = 1; }
  if (!g.ball && g.shots > 0) gem(c, '#8f939b', bx, by, 9, 9, { sides: 9, depth: 0.35 });
  if (drag && drag.len > 14) { let x = bx, y = by, vx = -drag.px * 7.2, vy = -drag.py * 7.2; for (let i = 0; i < 16; i++) { for (let k = 0; k < 4; k++) { vy += GRAV * 0.016 / 4 * 1; x += vx * 0.016 / 4; y += vy * 0.016 / 4; } c.globalAlpha = 1 - i / 18; gem(c, '#ffffff', x, y, 2.6, 2.6, { sides: 5, depth: 0 }); } c.globalAlpha = 1; }
  // The towers.
  for (const cc of g.cells) {
    if (cc.dead) continue; const T = TYPES[cc.ch], x = g.cellX(cc), y = g.cellY(cc) + cc.y;
    if (T.target) { shadow(c, x + CELL / 2, y + CELL, 10, 3, 0.2); gem(c, T.c, x + CELL / 2, y + CELL / 2 + 1, 11, 10, { sides: 9, depth: 0.3 }); gem(c, '#ffffff', x + CELL / 2 - 4, y + CELL / 2 - 2, 3.2, 3.6, { sides: 7, depth: 0 }); gem(c, '#ffffff', x + CELL / 2 + 4, y + CELL / 2 - 2, 3.2, 3.6, { sides: 7, depth: 0 }); gem(c, '#1d2433', x + CELL / 2 - 4, y + CELL / 2 - 1, 1.5, 1.8, { sides: 6, depth: 0 }); gem(c, '#1d2433', x + CELL / 2 + 4, y + CELL / 2 - 1, 1.5, 1.8, { sides: 6, depth: 0 }); poly(c, '#1d2433', [[x + CELL / 2 - 4, y + CELL / 2 + 6], [x + CELL / 2 + 4, y + CELL / 2 + 6], [x + CELL / 2, y + CELL / 2 + 3]]); }
    else { block(c, T.c, x + 1, y + 2, CELL - 3, CELL - 3, 4); if (cc.ch === 'S' && cc.hp < 2) { c.strokeStyle = '#4a4f5c'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x + 5, y + 4); c.lineTo(x + 12, y + 14); c.lineTo(x + 9, y + 20); c.stroke(); } if (cc.ch === 'G') { c.globalAlpha = 0.6; poly(c, '#ffffff', [[x + 4, y + 5], [x + 9, y + 5], [x + 5, y + 13]]); c.globalAlpha = 1; } }
  }
  for (const d of g.debris) { c.globalAlpha = 1 - (t - d.t) / 0.8; poly(c, d.c, [[d.x, d.y], [d.x + 5, d.y + 1], [d.x + 2, d.y + 5]]); } c.globalAlpha = 1;
  if (g.ball) { const b = g.ball; shadow(c, b.x, GROUND + 3, b.r, 3, 0.2); gem(c, '#8f939b', b.x, b.y, b.r, b.r, { sides: 9, depth: 0.35, turn: t * 8 }); }
  // Shots left as little boulders.
  for (let i = 0; i < g.shots; i++) gem(c, '#8f939b', 20 + i * 22, 492, 8, 8, { sides: 8, depth: 0.3 });
  words(c, `Spare shot bonus +${g.shots * 150}`, W - 110, 492, 12, '#fffaf0', '#1d1b16');
  const left = g.cells.filter(c => !c.dead && TYPES[c.ch].target).length; words(c, `Grumbles ${left}`, W - 60, 34, 14, '#fffaf0', '#1d1b16');
  if (t < 6 && g.shots === level.shots) words(c, 'Drag anywhere to aim, let go to fire', W / 2, 120, 18, '#1d2433', '#ffffff');
}
