// Wonders of the world for Miles, scattered a few miles from home: found by exploring, drawn on the map once found.
// Each is a spot picked on flat land (so it is different in every world), reshaped terrain (the canyon, the mounds) and
// buildings made from the same solids as everything else. The pyramids can be climbed: see `climb`.
import { box, cyl } from './mini3d.js';

const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const dseg = (px, pz, pts) => { let best = 1e9; for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz))); best = Math.min(best, Math.hypot(px - ax - dx * t, pz - az - dz * t)); } return best; };
const obj = (x, z, y, sol) => ({ t: 'prebuilt', x, z, y, s: 1, v: 0, cr: 0, ch: 0, H: 40, sol });
const STONE = ['#c9bfa2', '#bdb392', '#d4caad'];
const DEFS = [
  { id: 'giza', name: 'Great Pyramid of Giza', ang: 3.4, dist: 4600, R: 560, flat: 380, find: 'flat' },
  { id: 'colosseum', name: 'The Colosseum', ang: 5.5, dist: 4000, R: 240, flat: 200, find: 'flat' },
  { id: 'taj', name: 'Taj Mahal', ang: 1.0, dist: 5400, R: 260, flat: 230, find: 'flat' },
  { id: 'christ', name: 'Christ the Redeemer', ang: 2.6, dist: 7000, R: 260, flat: 120, find: 'flat' },
  { id: 'chichen', name: 'Chichen Itza', ang: 4.5, dist: 6400, R: 300, flat: 240, find: 'flat' },
  { id: 'petra', name: 'Petra', ang: 0.3, dist: 6200, R: 280, flat: 240, find: 'flat' },
  { id: 'machu', name: 'Machu Picchu', ang: 3.9, dist: 8200, R: 280, flat: 200, find: 'flat' },
  { id: 'wall', name: 'Great Wall of China', ang: 1.9, dist: 7600, R: 0, flat: 0, find: 'land', len: 3800 },
  { id: 'canyon', name: 'Grand Canyon', ang: 5.0, dist: 9500, R: 2300, flat: 0, find: 'land' },
];
const CACHE = new Map();
export function getWonders(seed, h0, slope0) {
  if (CACHE.has(seed)) return CACHE.get(seed);
  const out = [];
  for (const d of DEFS) {
    let spot = null;
    const want = (x, z) => { const h = h0(x, z); if (h < 8) return false; if (d.find === 'land') return slope0(x, z) < 0.3 && h < 120; for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const hh = h0(x + dx * d.flat * 0.5, z + dz * d.flat * 0.5); if (hh < 6 || Math.abs(hh - h) > 14) return false; } return true; };
    const bx = Math.cos(d.ang) * d.dist, bz = Math.sin(d.ang) * d.dist;
    for (let rr = 0; rr < 3400 && !spot; rr += 100) for (let a = 0; a < 6.283 && !spot; a += 0.45) { const x = bx + Math.cos(a) * rr, z = bz + Math.sin(a) * rr; if (want(x, z)) spot = [x, z]; }
    spot ??= [bx, bz];
    const [x, z] = spot, y = Math.max(h0(x, z), 3), W = { ...d, x, z, y, R2: d.R * d.R, objs: [], climb: [], summits: [], shape: null, tint: null, near: (px, pz) => Math.hypot(px - x, pz - z) };
    BUILD[d.id](W, h0);
    out.push(W);
  }
  CACHE.set(seed, out); return out;
}
const flatten = (W, h, dx, dz) => { const t = 1 - sm(W.flat * 0.7, W.flat, Math.hypot(dx, dz)); return h * (1 - t) + W.y * t; };
// A pyramid you can walk up: slope below 1, so Miles can climb it (slowly).
const pyr = (W, ox, oz, half, hgt, name) => { W.climb.push({ x: W.x + ox, z: W.z + oz, half, hgt, y: W.y }); W.summits.push({ x: W.x + ox, z: W.z + oz, y: W.y + hgt, name }); };
const BUILD = {
  giza(W) {
    const P = [[0, 0, 120, 112, 'the Great Pyramid'], [-290, -190, 105, 98, 'a great pyramid'], [250, -250, 66, 60, 'a small pyramid']];
    for (const [ox, oz, half, hgt, name] of P) { pyr(W, ox, oz, half, hgt, name); W.objs.push(obj(W.x + ox, W.z + oz, W.y, [cyl(W.x + ox, W.y - 2, W.z + oz, half * 1.4142, 0.4, hgt + 2, 4, '#dcc084', Math.PI / 4), cyl(W.x + ox, W.y + hgt * 0.62, W.z + oz, half * 1.4142 * 0.38, 0.4, hgt * 0.4, 4, '#ecd49a', Math.PI / 4)])); }
    const sx = W.x - 380, sz = W.z + 130; W.objs.push(obj(sx, sz, W.y, [box(sx, W.y - 1, sz, 30, 24, 90, '#cdb078'), box(sx, W.y + 24, sz + 36, 20, 30, 22, '#d4b883'), box(sx - 9, W.y - 1, sz + 62, 8, 9, 40, '#cdb078'), box(sx + 9, W.y - 1, sz + 62, 8, 9, 40, '#cdb078')]));
    W.shape = (x, z, h, dx, dz) => flatten(W, h, dx, dz); W.tint = (x, z, h, sl) => (Math.hypot(x - W.x, z - W.z) < W.flat ? ((Math.floor((h - W.y) / 5) & 1) ? '#d9bd7e' : '#e3ca8f') : null);
  },
  chichen(W) {
    pyr(W, 0, 0, 110, 92, 'El Castillo');
    const sol = []; for (let i = 0; i < 9; i++) { const half = 110 * (1 - i / 9.6); sol.push(box(W.x, W.y - 1 + i * 10.2, W.z, half * 2, 10.4, half * 2, i & 1 ? '#c9c0a6' : '#d6cdb2')); }
    sol.push(box(W.x, W.y + 91, W.z, 36, 17, 36, '#cfc7b0'), box(W.x, W.y + 108, W.z, 40, 3, 40, '#b9b098'), box(W.x, W.y + 91, W.z + 18.3, 14, 12, 1, '#2a2622'));
    W.objs.push(obj(W.x, W.z, W.y, sol));
    W.shape = (x, z, h, dx, dz) => flatten(W, h, dx, dz); W.tint = (x, z, h, sl) => (Math.hypot(x - W.x, z - W.z) < W.flat ? '#bfc59a' : null);
  },
  colosseum(W) {
    const sol = [];
    for (let k = 0; k < 40; k++) { const t = k * Math.PI * 2 / 40, h = k % 7 === 3 ? 28 : 46; for (const [r, hh, col] of [[95, h, '#d9c6a0'], [76, 31, '#cbb88f']]) { const x = W.x + r * Math.cos(t), z = W.z + r * Math.sin(t); W.objs.push(obj(x, z, W.y, [box(x, W.y - 1, z, 15.5, hh, 11, col, t + Math.PI / 2)])); } }
    W.objs.push(obj(W.x, W.z, W.y, [cyl(W.x, W.y - 0.5, W.z, 60, 60, 1.6, 16, '#c8a96a')]));
    W.shape = (x, z, h, dx, dz) => flatten(W, h, dx, dz);
  },
  taj(W) {
    const s = 1.1, white = '#f6f1e6', sol = [], x = W.x, z = W.z, y = W.y;
    sol.push(box(x, y - 1, z, 150 * s, 10, 150 * s, white), box(x, y + 9, z, 76 * s, 52 * s, 76 * s, white), box(x, y + 9, z, 76 * s, 52 * s, 76 * s, '#f1ece0', Math.PI / 4));
    sol.push(cyl(x, y + 9 + 52 * s, z, 22 * s, 20 * s, 18 * s, 14, white), cyl(x, y + 9 + 70 * s, z, 20 * s, 24 * s, 12 * s, 14, white), cyl(x, y + 9 + 82 * s, z, 24 * s, 3, 36 * s, 14, white), cyl(x, y + 9 + 118 * s, z, 2, 0.3, 20, 6, '#d4b24a'));
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { sol.push(cyl(x + dx * 80 * s, y + 9, z + dz * 80 * s, 6 * s, 5.5 * s, 78 * s, 10, white), cyl(x + dx * 80 * s, y + 9 + 78 * s, z + dz * 80 * s, 7 * s, 0.5, 10 * s, 10, white), cyl(x + dx * 27 * s, y + 9 + 52 * s, z + dz * 27 * s, 6 * s, 1, 12 * s, 8, white)); }
    sol.push(box(x, y + 0.2, z - 150, 22, 0.8, 190, '#6fb3c8'));
    W.objs.push(obj(x, z, y, sol)); W.shape = (px, pz, h, dx, dz) => flatten(W, h, dx, dz);
  },
  christ(W) {
    // a mound with the statue on top
    W.top = W.y + 80;
    W.shape = (x, z, h, dx, dz) => { const d = Math.hypot(dx, dz), t = 1 - sm(30, 190, d); return h * (1 - t) + (W.y + 80) * t; };
    W.tint = (x, z, h, sl) => (Math.hypot(x - W.x, z - W.z) < 200 ? (sl > 0.5 ? '#8d8a82' : '#5aa05a') : null);
    const x = W.x, z = W.z, y = W.y + 80, s = 2.6, sol = [];
    sol.push(box(x, y - 3, z, 24 * s, 34 * s, 24 * s, '#c9ccc2'), cyl(x, y + 31 * s, z, 9 * s, 5 * s, 64 * s, 8, '#f1f1ea'), box(x, y + 81 * s, z, 108 * s, 7 * s, 7 * s, '#f1f1ea'), cyl(x, y + 94 * s, z, 4.5 * s, 3.5 * s, 11 * s, 8, '#e4e4da'), box(x, y + 77 * s, z, 22 * s, 10 * s, 12 * s, '#f1f1ea'));
    W.objs.push(obj(x, z, y, sol));
  },
  petra(W) {
    const x = W.x, z = W.z, y = W.y, rose = ['#c4725a', '#b8654c', '#d08462'], sol = [];
    for (const sd of [-1, 1]) sol.push(box(x + sd * 62, y - 1, z, 54, 92, 240, rose[sd > 0 ? 0 : 1]), box(x + sd * 40, y - 1, z - 70, 30, 70, 90, rose[2]));
    sol.push(box(x, y - 1, z + 120, 90, 100, 36, rose[0]), box(x, y - 1, z + 102, 58, 74, 4, '#d6906e'));
    for (let k = -2; k <= 2; k++) sol.push(cyl(x + k * 11, y - 1, z + 99, 3, 3, 50, 8, '#d9a07c'));
    sol.push(box(x, y - 1, z + 98, 12, 30, 3, '#241a16'), cyl(x, y + 74, z + 100, 12, 12, 14, 10, '#c8785a'));
    W.objs.push(obj(x, z, y, sol)); W.shape = (px, pz, h, dx, dz) => flatten(W, h, dx, dz); W.tint = (px, pz, h, sl) => (Math.hypot(px - x, pz - z) < W.flat ? '#d9a58a' : null);
  },
  machu(W) {
    // terraces climbing a green mound, with stone houses on top
    W.shape = (x, z, h, dx, dz) => { const d = Math.hypot(dx, dz), t = 1 - sm(40, 210, d), step = 12, raw = W.y + 120 * t, q = Math.round(raw / step) * step * 0.65 + raw * 0.35; return h * (1 - t) + q * t; };
    W.tint = (x, z, h, sl) => (Math.hypot(x - W.x, z - W.z) < 230 ? ((Math.floor((h - W.y) / 12) & 1) ? '#79a850' : '#5f9540') : null);
    const sol = [], top = W.y + 118;
    for (let k = 0; k < 14; k++) { const a = k * 0.9, d = 8 + (k % 5) * 9, px = W.x + Math.cos(a) * d, pz = W.z + Math.sin(a) * d; sol.push(box(px, top - 1, pz, 12, 8, 9, STONE[k % 3], a), cyl(px, top + 7, pz, 9.5, 0.4, 7, 4, '#a8863e', a + Math.PI / 4)); }
    W.objs.push(obj(W.x, W.z, top, sol));
  },
  wall(W, h0) {
    const a = W.ang, dx = Math.cos(a), dz = Math.sin(a), pts = [], N = Math.floor(W.len / 55);
    for (let k = 0; k <= N; k++) { const lat = Math.sin(k * 0.17) * 90 + Math.sin(k * 0.05 + 1) * 140, px = W.x - dx * W.len / 2 - dz * lat + dx * k * 55, pz = W.z - dz * W.len / 2 + dx * lat + dz * k * 55; pts.push([px, pz, Math.max(h0(px, pz), 0)]); }
    W.path = pts.map(p => [p[0], p[1]]);
    W.near = (px, pz) => dseg(px, pz, W.path);
    for (let k = 0; k < pts.length - 1; k++) {
      const [ax, az, ah] = pts[k], [bx, bz, bh] = pts[k + 1], mx = (ax + bx) / 2, mz = (az + bz) / 2, ang = Math.atan2(bz - az, bx - ax), base = Math.min(ah, bh) - 1.5, hh = 11 + Math.abs(ah - bh) + 1.5, len = Math.hypot(bx - ax, bz - az) + 1;
      const sol = [box(mx, base, mz, len, hh, 7.5, '#a9a291', ang), box(mx, base + hh, mz, len, 1.6, 9, '#8f8878', ang)];
      if (k % 7 === 0) sol.push(box(ax, Math.min(ah, bh) - 1.5, az, 13, 24, 13, '#9d9686'), box(ax, Math.min(ah, bh) + 22, az, 16, 3, 16, '#8a4f3a'), box(ax, Math.min(ah, bh) + 5, az, 5, 6, 13.5, '#2a2622'));
      W.objs.push(obj(mx, mz, base, sol));
    }
    W.R = 0; W.R2 = 0;
  },
  canyon(W) {
    const a = W.ang + 1.2, L = 2600, pts = []; for (let k = 0; k <= 14; k++) { const u = k / 14 - 0.5; pts.push([W.x + Math.cos(a) * u * L - Math.sin(a) * Math.sin(u * 9) * 360, W.z + Math.sin(a) * u * L + Math.cos(a) * Math.sin(u * 9) * 360]); }
    W.pts = pts; const D = 340;
    W.shape = (x, z, h, dx, dz) => {
      const d = dseg(x, z, pts), up = 360 * (1 - sm(1000, 1700, d)); let cut = D * (1 - sm(70, 520, d));
      cut = cut * 0.45 + Math.round(cut / 48) * 48 * 0.55; // strata
      cut += 46 * (1 - sm(0, 64, d)); // the river at the bottom
      return h + up - cut;
    };
    W.tint = (x, z, h, sl) => { const d = dseg(x, z, pts); if (d > 1700) return null; if (d > 560) return h > W.y + 300 ? '#d9a672' : null; const bands = ['#b5532f', '#c9693a', '#d98a52', '#a4452a', '#e0a56a', '#c2784a']; return sl > 0.25 || true ? bands[Math.abs(Math.floor(h / 24)) % 6] : null; };
    W.near = (px, pz) => dseg(px, pz, pts) - 400; W.R = 2300; W.R2 = W.R * W.R;
  },
};
