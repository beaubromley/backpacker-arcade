// Cupcake Cafe: read the order card, then bake a tray. Pour the right batter, pipe the right frosting without
// splatting, shake on sprinkles and put a topper on each cupcake. Tools sit in a bar, orders show picture and word.
import { shade, poly, gem, gradient, words } from '../lowpoly.js';
import { W, H, base, clamp, BAD } from '../kit.js';

const BAR_Y = 474, DONE = { x: 304, w: 52 }, GX = 8, GY = 5;
const BATTER = { '#f1d9a0': 'Vanilla', '#7a4a30': 'Choco', '#f2a0b8': 'Berry', '#a9dcc0': 'Mint' };
const FROST = { '#f7a8c4': 'Pink', '#fffaf0': 'Cream', '#7a4a30': 'Choco', '#8fd6b0': 'Mint', '#ffe27a': 'Lemon', '#b793e0': 'Grape' };
const TOOLS = ['batter', 'frost', 'sprinkle', 'topper'];
const WORD = { batter: 'Batter', frost: 'Frost', sprinkle: 'Sprinkle', topper: 'Topper' };
const JOBS = { batter: ['Batter', 'batter'], frost: ['Frost', 'frost'], sprinkles: ['Sprinkles', 'sprinkle'], topper: ['Topper', 'topper'] };
const RADIUS = { batter: 14, frost: 11, sprinkle: 12, topper: 13 };
const SPR = ['#e0508a', '#3fa9d8', '#ffd45c', '#58bf6e', '#ffffff'];
const LINERS = ['#e0508a', '#3fa9d8', '#e8a02c', '#6d4fa3'];

// Where cupcake i sits when n are on the tray: centre x, top of the liner y, half width.
const cupGeo = (i, n) => { const s = n > 3 ? 0.82 : 1, gap = 360 / n; return { x: gap * (i + 0.5), top: 340, hw: 38 * s, s }; };
const domeRx = c => c.hw * 1.05, domeRy = c => 40 * c.s, domeCy = c => c.top - 16 * c.s;
const inDome = (c, x, y) => { const dx = (x - c.x) / domeRx(c), dy = (y - domeCy(c)) / domeRy(c); return dx * dx + dy * dy <= 1 && y <= c.top + 2; };

export default {
  id: 'cupcakes', title: 'Cupcake Cafe', tag: 'Skill', color: '#f7a8c4', deep: true,
  blurb: 'Run a bakery counter. Pour the batter, pipe the frosting, shake on sprinkles and finish each cupcake with a topper.',
  how: 'Read the order card at the top: each picture is a tool and what it is for. Pick a tool from the bar, drag to pour, pipe and sprinkle, tap for toppers, then tap the tick when the tray is done.',
  keys: 'Mouse or touch. Keys 1 to 4 pick tools, Enter finishes.',
  levels: [
    { name: 'Pink Swirls', who: 'Nora', n: 3, jobs: { frost: ['#f7a8c4', '#f7a8c4', '#f7a8c4'], topper: 1 }, seconds: 70, stars: [400, 650, 830] },
    { name: 'Sprinkle Party', who: 'Ellie', n: 3, jobs: { frost: ['#fffaf0', '#8fd6b0', '#ffe27a'], sprinkles: 7 }, seconds: 80, stars: [410, 660, 842] },
    { name: 'Fresh Batch', who: 'Ruby', n: 3, jobs: { batter: ['#7a4a30', '#f1d9a0', '#f2a0b8'], frost: ['#fffaf0', '#f7a8c4', '#7a4a30'], topper: 1 }, seconds: 100, stars: [420, 670, 854] },
    { name: 'Birthday Box', who: 'Jade', n: 4, jobs: { batter: ['#f1d9a0', '#7a4a30', '#a9dcc0', '#f2a0b8'], frost: ['#b793e0', '#fffaf0', '#ffe27a', '#f7a8c4'], sprinkles: 7 }, seconds: 115, stars: [430, 680, 866] },
    { name: 'Grand Bakeoff', who: 'Sofia', n: 4, jobs: { batter: ['#7a4a30', '#a9dcc0', '#f1d9a0', '#f2a0b8'], frost: ['#fffaf0', '#7a4a30', '#b793e0', '#8fd6b0'], sprinkles: 8, topper: 1 }, seconds: 130, stars: [440, 690, 878] },
  ],
  make(level, rand) {
    const n = level.n, jobs = Object.keys(level.jobs), tools = TOOLS.filter(t => jobs.some(j => JOBS[j][1] === t)), geo = Array.from({ length: n }, (_, i) => cupGeo(i, n));
    const slot = Math.min(60, Math.floor((DONE.x - 8) / tools.length)), need = typeof level.jobs.sprinkles === 'number' ? level.jobs.sprinkles : 0;
    const want = (j, i) => level.jobs[j][i];
    const uniq = j => [...new Set(level.jobs[j])];
    const sw = { batter: level.jobs.batter ? Object.keys(BATTER).filter(c => uniq('batter').includes(c) || true).slice(0, 4) : [], frost: level.jobs.frost ? [...new Set([...uniq('frost'), ...Object.keys(FROST)])].slice(0, 6) : [] };
    const cake = geo.map(() => level.jobs.batter ? { col: null, fill: 0 } : { col: '#f1d9a0', fill: 1 });
    const cells = geo.map(() => new Array(GX * GY).fill(null)), sprinkles = geo.map(() => []), toppers = geo.map(() => false);
    const cellPos = (i, k) => { const c = geo[i], bx = c.x - domeRx(c), by = domeCy(c) - domeRy(c), cx = k % GX, cy = Math.floor(k / GX); return [bx + (cx + 0.5) * (2 * domeRx(c) / GX), by + (cy + 0.5) * (domeRy(c) * 1.4 / GY)]; };
    const live = geo.map((c, i) => Array.from({ length: GX * GY }, (_, k) => k).filter(k => inDome(c, ...cellPos(i, k))));
    const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
    return base({
      level, jobs, tools, slot, geo, sw, cake, cells, sprinkles, toppers, live, cellPos, need,
      tool: tools[0], pos: { x: 180, y: 160 }, using: false, last: null, pick2: { batter: sw.batter[0], frost: sw.frost[0] },
      splats: [], splatN: 0, splatAt: -9, done: {}, final: false, tick: 0, soundAt: -9, hint: '', hintAt: -9, dropAcc: 0,
      measure(j) {
        switch (j) {
          case 'batter': return avg(geo.map((_, i) => cake[i].col === want('batter', i) ? Math.min(1, cake[i].fill) : 0));
          case 'frost': return clamp(avg(geo.map((_, i) => live[i].filter(k => cells[i][k] === want('frost', i)).length / live[i].length)) * 1.05, 0, 1);
          case 'sprinkles': return avg(geo.map((_, i) => Math.min(1, sprinkles[i].length / need)));
          case 'topper': return avg(geo.map((_, i) => toppers[i] ? 1 : 0));
        }
      },
      calc() { let s = 0; for (const j of jobs) s += this.measure(j); return Math.max(0, Math.round(900 * s / jobs.length - this.splatN * 30)); },
      hud() { return `Jobs ${Object.values(this.done).filter(Boolean).length}/${jobs.length}`; },
      lock() {
        const left = Math.max(0, (level.seconds - this.now) / level.seconds), m = this.calc() / 900;
        this.final = true; this.using = false; this.score = Math.round(this.calc() + 100 * left * clamp(m, 0, 1));
        this.say(m >= 0.85 ? 'Delicious!' : m >= 0.5 ? 'Tasty!' : 'Hmm...', m >= 0.5 ? '#1f7a4a' : BAD); this.sfx(m >= 0.5 ? 'win' : 'buzz');
        if (m >= 0.85) this.fx.burst(this.now, 180, 200, ['#ff9ac9', '#ffe06a', '#7fd0ff', '#ffffff'], { n: 26, speed: 220 });
      },
      pick(t) { if (tools.includes(t) && t !== this.tool) { this.tool = t; this.using = false; this.sfx('click'); } },
      place(x, y) { this.pos.x = clamp(x, 0, W); this.pos.y = clamp(y - (this.touch ? 44 : 0), 0, H - 12); },
      hover(x, y) { if (!this.finished) this.place(x, y); },
      down(x, y) {
        if (y >= BAR_Y - 2) { if (x >= DONE.x) return this.end(true); return this.pick(tools[Math.floor((x - 4) / slot)]); }
        const list = sw[this.tool];
        if (list?.length && y > BAR_Y - 44) { const k = Math.floor((x - 8) / 40); if (list[k]) { this.pick2[this.tool] = list[k]; this.sfx('click'); } return; }
        this.using = true; this.place(x, y); this.last = { ...this.pos }; this.stroke(this.pos.x, this.pos.y, 0, true);
      },
      move(x, y) {
        if (!this.using) return this.place(x, y);
        this.place(x, y); const a = this.last, b = this.pos, d = Math.hypot(b.x - a.x, b.y - a.y), m = Math.max(1, Math.ceil(d / 3));
        for (let k = 1; k <= m; k++) this.stroke(a.x + (b.x - a.x) * k / m, a.y + (b.y - a.y) * k / m, d / m, false);
        this.last = { ...b };
      },
      up() { this.using = false; },
      key(code, on) { if (!on) return; if (code === 'Enter') return this.end(true); const m = /^Digit(\d)$/.exec(code); if (m) this.pick(tools[m[1] - 1]); },
      say2(t) { if (this.now - this.hintAt > 2) { this.hintAt = this.now; this.hint = t; } },
      stroke(px, py, moved, fresh) {
        const tool = this.tool, R = RADIUS[tool], quiet = this.now - this.soundAt > 0.12;
        if (tool === 'batter') {
          for (let i = 0; i < n; i++) { const c = geo[i]; if (Math.abs(px - c.x) < c.hw + 4 && py > c.top - 40 * c.s && py < c.top + 40 * c.s) {
            const col = this.pick2.batter; if (cake[i].col !== col) { cake[i].col = col; cake[i].fill = 0; }
            if (fresh) cake[i].fill = Math.min(1, cake[i].fill + 0.05); } }
        } else if (tool === 'frost') {
          const col = this.pick2.frost; let near = false, on = false, painted = 0;
          for (let i = 0; i < n; i++) {
            const c = geo[i];
            if (Math.abs(px - c.x) < c.hw + R + 8 && py > domeCy(c) - domeRy(c) - R - 8 && py < c.top + R) near = true;
            if (inDome(c, px, py)) on = true;
            for (const k of live[i]) { const [cx, cy] = cellPos(i, k); if (Math.hypot(cx - px, cy - py) < R) { if (cells[i][k] !== col) painted++; cells[i][k] = col; } }
          }
          if (!on && near && this.now - this.splatAt > 0.35) { this.splatAt = this.now; this.splatN++; this.splats.push({ x: px, y: py, col, r: 5 + rand() * 3 }); this.say('Splat!', BAD); this.sfx('hit'); }
          if (painted && quiet) { this.soundAt = this.now; this.sfx('spray'); }
        } else if (tool === 'sprinkle') {
          this.dropAcc += moved + (fresh ? 8 : 0);
          while (this.dropAcc >= 8) { this.dropAcc -= 8;
            for (let i = 0; i < n; i++) { const c = geo[i]; if (inDome(c, px + (rand() - 0.5) * 14, py - 8) && sprinkles[i].length < 14) { const sx = px + (rand() - 0.5) * 16, sy = py - 4 - rand() * 12; if (inDome(c, sx, sy)) { sprinkles[i].push({ x: sx, y: sy, a: rand() * 3, col: SPR[Math.floor(rand() * SPR.length)] }); if (quiet) { this.soundAt = this.now; this.sfx('click'); } } } }
          }
        } else if (tool === 'topper' && fresh) {
          for (let i = 0; i < n; i++) if (!toppers[i] && inDome(geo[i], px, py + 10)) { toppers[i] = true; this.sfx('ding'); this.fx.burst(this.now, geo[i].x, geo[i].top - 52 * geo[i].s, ['#ffffff', '#ffe06a'], { n: 6, speed: 90 }); return; }
          this.say2('Tap on a cupcake');
        }
      },
      update(dt) {
        this.tick++;
        if (this.using && !this.final && this.tool === 'batter') for (let i = 0; i < n; i++) { const c = geo[i]; if (Math.abs(this.pos.x - c.x) < c.hw + 4 && this.pos.y > c.top - 40 * c.s && this.pos.y < c.top + 40 * c.s && cake[i].col) { cake[i].fill = Math.min(1, cake[i].fill + dt * 0.9); if (this.now - this.soundAt > 0.15) { this.soundAt = this.now; this.sfx('dye'); } } }
        if (!this.final && this.tick % 6 === 0) {
          this.score = this.calc();
          for (const j of jobs) if (!this.done[j] && this.measure(j) >= (j === 'frost' ? 0.85 : 0.95)) { this.done[j] = true; this.say(`${JOBS[j][0]} done!`); this.sfx('ding'); }
        }
      },
      draw(c) { scene(c, this, level); },
    });
  },
};

function star4(c, x, y, r) { poly(c, '#ffffff', [[x, y - r], [x + r * 0.3, y - r * 0.3], [x + r, y], [x + r * 0.3, y + r * 0.3], [x, y + r], [x - r * 0.3, y + r * 0.3], [x - r, y], [x - r * 0.3, y - r * 0.3]]); }

function drawTool(c, tool, t, on, color) {
  const OUT = '#1d1b16', out = (col, pts) => { c.lineJoin = 'round'; c.fillStyle = col; c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke(); };
  switch (tool) {
    case 'batter': // a mixing bowl pouring
      out('#cfd5df', [[-26, -62], [26, -62], [18, -92], [-18, -92]]); out(color, [[-20, -62], [20, -62], [16, -70], [-16, -70]]);
      out('#e8a02c', [[-26, -62], [26, -62], [22, -66], [-22, -66]]); if (on) out(color, [[-3, -62], [3, -62], [3, 0], [-3, 0]]); break;
    case 'frost': // a piping bag with a star tip
      out('#fffaf0', [[-22, -96], [22, -96], [5, -22], [-5, -22]]); poly(c, '#e8dcc6', [[0, -96], [22, -96], [5, -22], [0, -22]]);
      out('#cfd5df', [[-5, -22], [5, -22], [3, -8], [-3, -8]]); out(color, [[-3, -8], [3, -8], [5, 0], [-5, 0]]);
      c.fillStyle = color; c.beginPath(); c.arc(0, -74, 7, 0, 7); c.fill(); break;
    case 'sprinkle': // a shaker jar
      out('#e8f5ff', [[-14, -50], [14, -50], [16, -2], [-16, -2]]); out('#e0508a', [[-15, -50], [15, -50], [15, -62], [-15, -62]]);
      SPR.forEach((col, k) => { c.fillStyle = col; c.fillRect(-10 + (k * 7) % 18, -40 + (k * 11) % 30, 6, 2.4); }); if (on) for (let k = 0; k < 5; k++) { c.fillStyle = SPR[k]; c.fillRect(-12 + k * 6, 4 + ((t * 40 + k * 9) % 26), 5, 2); } break;
    case 'topper': // a cherry
      c.strokeStyle = '#3b6b3a'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -42); c.quadraticCurveTo(10, -66, 22, -72); c.stroke();
      gem(c, '#d32f4a', 0, -26, 17, 17, { sides: 9, depth: 0.4 }); star4(c, -6, -33, 4); break;
  }
}

function cupcake(c, g, i, level, t) {
  const geo = g.geo[i], { x, top, hw, s } = geo, ck = g.cake[i], liner = LINERS[i % LINERS.length];
  // liner
  poly(c, liner, [[x - hw, top], [x + hw, top], [x + hw * 0.72, top + 56 * s], [x - hw * 0.72, top + 56 * s]]);
  for (let k = 0; k < 5; k++) poly(c, shade(liner, k % 2 ? 0.18 : -0.18), [[x - hw + k * hw * 0.4, top], [x - hw + (k + 1) * hw * 0.4, top], [x - hw * 0.72 + (k + 1) * hw * 0.288, top + 56 * s], [x - hw * 0.72 + k * hw * 0.288, top + 56 * s]]);
  // cake dome (fills as batter is poured)
  const col = ck.col ?? '#e9e3d6', fill = ck.col ? ck.fill : 0;
  poly(c, '#d9d2c4', [[x - hw * 0.96, top], [x + hw * 0.96, top], [x + hw * 0.9, top - 4], [x - hw * 0.9, top - 4]]);
  if (fill > 0) { const hgt = 30 * s * fill; poly(c, col, [[x - hw * 0.94, top], [x - hw * 0.8, top - hgt * 0.8], [x - hw * 0.4, top - hgt], [x + hw * 0.4, top - hgt], [x + hw * 0.8, top - hgt * 0.8], [x + hw * 0.94, top]]); poly(c, shade(col, 0.18), [[x - hw * 0.94, top], [x - hw * 0.8, top - hgt * 0.8], [x - hw * 0.5, top - hgt * 0.95], [x - hw * 0.5, top]]); }
  // frosting
  c.save(); c.beginPath(); c.ellipse(x, domeCy(geo), domeRx(geo), domeRy(geo), 0, 0, 7); c.clip();
  for (const k of g.live[i]) { const f = g.cells[i][k]; if (!f) continue; const [cx, cy] = g.cellPos(i, k); c.fillStyle = (Math.floor(cx / 5) + Math.floor(cy / 5)) % 2 ? f : shade(f, 0.1); c.fillRect(cx - domeRx(geo) / GX - 0.6, cy - domeRy(geo) * 0.7 / GY - 0.6, 2 * domeRx(geo) / GX + 1.2, domeRy(geo) * 1.4 / GY + 1.2); }
  c.restore();
  if (!g.cells[i].some(v => v)) { c.setLineDash([3, 4]); c.strokeStyle = 'rgba(80,40,60,.35)'; c.lineWidth = 1.4; c.beginPath(); c.ellipse(x, domeCy(geo), domeRx(geo), domeRy(geo), 0, Math.PI, 0); c.stroke(); c.setLineDash([]); }
  for (const p of g.sprinkles[i]) { c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.fillStyle = p.col; c.fillRect(-3, -1, 6, 2.4); c.restore(); }
  if (g.toppers[i]) { const ty = domeCy(geo) - domeRy(geo) * 0.7; gem(c, '#d32f4a', x, ty, 8 * s + 2, 8 * s + 2, { sides: 9, depth: 0.4 }); star4(c, x - 3, ty - 3, 2.4); c.strokeStyle = '#3b6b3a'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, ty - 8); c.quadraticCurveTo(x + 5, ty - 18, x + 10, ty - 20); c.stroke(); }
}

function scene(c, g, level) {
  const t = g.now;
  c.fillStyle = gradient(c, 0, 420, '#fde3ec', '#f9c4d6'); c.fillRect(0, 0, W, H);
  for (let i = 0; i < 7; i++) poly(c, i % 2 ? 'rgba(255,255,255,.14)' : 'rgba(255,255,255,.04)', [[i * 60 - 20, 0], [i * 60 + 24, 0], [i * 60 - 6, 330]]);
  // shelf with jars
  poly(c, '#8a5a3a', [[14, 136], [150, 136], [154, 146], [10, 146]]);
  [['#f7a8c4', 0], ['#7a4a30', 1], ['#8fd6b0', 2], ['#ffe27a', 3]].forEach(([col, k]) => { poly(c, 'rgba(255,255,255,.8)', [[22 + k * 32, 134], [46 + k * 32, 134], [46 + k * 32, 108], [22 + k * 32, 108]]); poly(c, col, [[24 + k * 32, 134], [44 + k * 32, 134], [44 + k * 32, 116], [24 + k * 32, 116]]); poly(c, '#e0508a', [[22 + k * 32, 108], [46 + k * 32, 108], [44 + k * 32, 100], [24 + k * 32, 100]]); });
  // counter and tray
  poly(c, '#fff7ee', [[0, 398], [W, 398], [W, H], [0, H]]); poly(c, '#f3d5bf', [[0, 398], [W, 398], [W, 406], [0, 406]]);
  poly(c, '#cfd5df', [[10, 388], [350, 388], [356, 406], [4, 406]]); poly(c, '#eef2f7', [[10, 388], [350, 388], [352, 394], [8, 394]]);
  for (let i = 0; i < g.geo.length; i++) cupcake(c, g, i, level, t);
  for (const s of g.splats) { c.globalAlpha = 0.85; gem(c, s.col, s.x, s.y, s.r, s.r * 0.8, { sides: 7, depth: 0 }); } c.globalAlpha = 1;
  words(c, `${level.who}: ${level.name}`, 180, 24, 17, '#fffaf0', '#8a2f5a');
  const jobs = g.jobs, cw = Math.min(64, (W - 16) / jobs.length - 4), x0 = 180 - (jobs.length * (cw + 4) - 4) / 2;
  jobs.forEach((j, k) => {
    const x = x0 + k * (cw + 4), done = g.done[j], tool = JOBS[j][1], list = level.jobs[j], first = Array.isArray(list) ? list[0] : '#d32f4a';
    poly(c, done ? '#1f7a4a' : 'rgba(80,30,60,.82)', [[x, 32], [x + cw, 32], [x + cw, 94], [x, 94]]);
    c.save(); c.translate(x + cw / 2, 78); c.scale(0.4, 0.4); drawTool(c, tool, 0, false, first); c.restore();
    if (Array.isArray(list)) list.forEach((cc, q) => { c.fillStyle = cc; c.beginPath(); c.arc(x + 8 + q * (cw - 14) / Math.max(1, list.length - 1 || 1) * (list.length > 1 ? 1 : 0), 40, 4.4, 0, 7); c.fill(); c.strokeStyle = '#fffaf0'; c.lineWidth = 1; c.stroke(); });
    if (j === 'sprinkles') words(c, `x${list}`, x + cw - 11, 44, 11, '#ffe06a');
    words(c, JOBS[j][0], x + cw / 2, 89, 9.5, '#fffaf0');
    c.fillStyle = done ? '#7ae0a4' : '#ffd45c'; c.fillRect(x + 2, 91, (cw - 4) * g.measure(j), 2.5);
    if (done) { c.strokeStyle = '#ffffff'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + cw - 18, 56); c.lineTo(x + cw - 12, 62); c.lineTo(x + cw - 3, 48); c.stroke(); }
  });
  if (g.final) return;
  const { x, y } = g.pos, on = g.using;
  c.save(); c.translate(x, y); drawTool(c, g.tool, t, on, g.pick2[g.tool] ?? '#d32f4a'); c.restore();
  c.lineWidth = 1.6; c.strokeStyle = on ? '#ffd45c' : 'rgba(255,255,255,.8)'; c.setLineDash([4, 4]); c.beginPath(); c.arc(x, y, RADIUS[g.tool], 0, 7); c.stroke(); c.setLineDash([]);
  const list = g.sw[g.tool];
  if (list?.length) list.forEach((col, k) => {
    const sx = 8 + k * 40, sel = col === g.pick2[g.tool], name = (g.tool === 'batter' ? BATTER : FROST)[col];
    poly(c, sel ? '#ffffff' : '#1d1b16', [[sx - 3, BAR_Y - 44], [sx + 35, BAR_Y - 44], [sx + 35, BAR_Y - 10], [sx - 3, BAR_Y - 10]]); poly(c, col, [[sx, BAR_Y - 41], [sx + 32, BAR_Y - 41], [sx + 32, BAR_Y - 13], [sx, BAR_Y - 13]]);
    words(c, name, sx + 16, BAR_Y - 22, 8.5, ['#fffaf0', '#ffe27a', '#f1d9a0', '#a9dcc0', '#8fd6b0', '#f7a8c4', '#f2a0b8'].includes(col) ? '#1d1b16' : '#ffffff');
  });
  poly(c, 'rgba(60,20,45,.9)', [[0, BAR_Y - 2], [W, BAR_Y - 2], [W, H], [0, H]]);
  g.tools.forEach((tool, k) => {
    const sx = 4 + k * g.slot, sel = tool === g.tool; poly(c, sel ? '#ffd45c' : '#5a2c4a', [[sx, BAR_Y + 2], [sx + g.slot - 3, BAR_Y + 2], [sx + g.slot - 3, H - 4], [sx, H - 4]]);
    words(c, WORD[tool], sx + (g.slot - 3) / 2, H - 10, 10, sel ? '#1d1b16' : '#f6dce8');
    c.save(); c.translate(sx + (g.slot - 3) / 2, H - 20); c.scale(0.27, 0.27); drawTool(c, tool, 0, false, g.pick2[tool] ?? '#d32f4a'); c.restore();
  });
  const ready = g.jobs.every(j => g.done[j]);
  poly(c, ready ? '#1f7a4a' : '#e8604c', [[DONE.x, BAR_Y + 2], [DONE.x + DONE.w, BAR_Y + 2], [DONE.x + DONE.w, H - 4], [DONE.x, H - 4]]);
  c.strokeStyle = '#fffaf0'; c.lineWidth = 7; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(DONE.x + 12, BAR_Y + 22); c.lineTo(DONE.x + 23, BAR_Y + 33); c.lineTo(DONE.x + 41, BAR_Y + 12); c.stroke(); words(c, 'DONE', DONE.x + DONE.w / 2, BAR_Y + 46, 11, '#fffaf0');
  if (t - g.hintAt < 2) words(c, g.hint, 180, 172, 15, '#fffaf0', '#8a2f5a');
  else if (t < 6) { c.globalAlpha = clamp(6 - t, 0, 1); words(c, 'Pick a tool, then work on the cupcakes', 180, 172, 14, '#fffaf0', '#8a2f5a'); c.globalAlpha = 1; }
}
