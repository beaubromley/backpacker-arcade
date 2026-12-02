// Miles: an endless, procedural world. Everything is a pure function of a seed and a position, so the land is never stored:
// it is generated around you as you travel. Terrain is drawn as a "clipmap" (fine cells near you, coarse cells far away), and
// scenery (trees, rocks, buildings) is grown per 48 foot cell and cached. One world unit is one foot.
import { getWonders } from './miles-wonders.js';
import { W } from './kit.js';
import { cam, toView, fillView, fogged, hex, mix, drawSolid, solid, box, cyl, strut, project, screenPoly, pyramid, NEAR } from './mini3d.js';

export const SEA = 0, CELL = 48, VC = 700;
// Three crossing swells; the game scales them by depth and by the storm.
export const waveH = (x, z, t) => 0.55 * Math.sin(0.045 * x + 0.032 * z + 1.4 * t) + 0.35 * Math.sin(-0.03 * x + 0.06 * z + 1.9 * t + 1.3) + 0.2 * Math.sin(0.11 * x - 0.09 * z + 2.7 * t);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const ih = (i, j, s) => { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s | 0, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
const sstep = t => t * t * (3 - 2 * t);
const vn = (x, z, s) => { const i = Math.floor(x), j = Math.floor(z), u = sstep(x - i), v = sstep(z - j), a = ih(i, j, s), b = ih(i + 1, j, s), c = ih(i, j + 1, s), d = ih(i + 1, j + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
const fbm = (x, z, s, o = 3) => { let sum = 0, amp = 0.5, f = 1, n = 0; for (let k = 0; k < o; k++) { sum += amp * vn(x * f, z * f, s + k * 31); n += amp; amp *= 0.5; f *= 2.07; } return sum / n; };

export const BIOME_NAME = { moon: 'The Moon', mars: 'Mars', station: 'Space Station', ocean: 'Ocean', lake: 'Lake', beach: 'Beach', meadow: 'Meadow', plains: 'Plains', forest: 'Forest', jungle: 'Jungle', savanna: 'Savanna', desert: 'Desert', tundra: 'Tundra', mountains: 'Mountains' };

// Ground colours by temperature (rows: cold, mild, hot) and moisture (columns: dry, middling, wet).
const GCOL = [
  [hex('#dde7ee'), hex('#f2f7fa'), hex('#cfdde6')],
  [hex('#bdb46c'), hex('#7ab650'), hex('#3a8548')],
  [hex('#e6c880'), hex('#cdb55c'), hex('#2f9a45')],
];
const SAND = hex('#ead9a6'), ROCK = hex('#8f8b86'), REDROCK = hex('#b98c64'), SNOW = hex('#f6fafc');
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// What grows where: [type, chance per attempt]. Four attempts are made in every cell.
const GROW = {
  forest: [['pine', 0.26], ['oak', 0.26], ['bush', 0.1], ['rock', 0.03], ['flower', 0.04]],
  jungle: [['jtree', 0.34], ['palm', 0.12], ['bush', 0.2], ['rock', 0.02]],
  meadow: [['oak', 0.04], ['flower', 0.3], ['bush', 0.05], ['tuft', 0.22], ['rock', 0.02]],
  plains: [['tuft', 0.34], ['oak', 0.012], ['rock', 0.03], ['flower', 0.08]],
  savanna: [['acacia', 0.05], ['tuft', 0.34], ['rock', 0.04], ['bush', 0.04]],
  desert: [['cactus', 0.08], ['rock', 0.09], ['dead', 0.012]],
  tundra: [['spine', 0.2], ['rock', 0.07], ['bush', 0.03]],
  beach: [['palm', 0.07], ['rock', 0.04]],
  mountains: [['rock', 0.1], ['pine', 0.05]],
};
const LM_FOR = { meadow: ['farm', 'windmill', 'tent'], plains: ['farm', 'windmill', 'tent'], forest: ['tent', 'tower'], jungle: ['hut', 'ruin'], desert: ['pyramid', 'ruin'], tundra: ['igloo', 'tower'], savanna: ['hut', 'tower'], beach: ['lighthouse'], mountains: ['tower'] };
export const LM_NAME = { farm: 'a farm', windmill: 'a windmill', tent: 'a campsite', tower: 'a lookout tower', hut: 'a village hut', ruin: 'ancient ruins', pyramid: 'a pyramid', igloo: 'an igloo', lighthouse: 'a lighthouse', cabin: 'home' };
const LM = 640;

// The parking lot at home: one bay for every vehicle in the game. Ground vehicles in two rows south of the cabin, boats at the dock,
// aircraft beside the runway. Each bay is labelled with a ? until Miles has driven that vehicle.
export const LAUNCH = { x: -60, z: -330 };
export const BAY_ORDER = ['skate', 'scooter', 'bike', 'moto', 'sedan', 'sports', 'van', 'pickup', 'jeep', 'monster', 'tractor', 'bus', 'snow', 'boat', 'jetski', 'biplane', 'plane', 'airliner', 'rocket', 'lunar', 'curiosity', 'perseverance'];
export const BAYS = BAY_ORDER.map((type, k) => {
  if (k < 7) return { type, kind: 'ground', x: -72 + 24 * k, z: 92, yaw: 0 };
  if (k < 13) return { type, kind: 'ground', x: -60 + 24 * (k - 7), z: 126, yaw: 0 };
  if (type === 'rocket') return { type, kind: 'rocket', x: LAUNCH.x, z: LAUNCH.z, yaw: 0 };
  if (k >= 19) return { type, kind: 'ground', x: -48 + 24 * (k - 19), z: 160, yaw: 0 };
  if (type === 'boat') return { type, kind: 'water', x: -170, z: 112, yaw: -Math.PI / 2 };
  if (type === 'jetski') return { type, kind: 'water', x: -170, z: 148, yaw: -Math.PI / 2 };
  return { type, kind: 'air', x: type === 'biplane' ? 190 : type === 'plane' ? 232 : 210, z: type === 'airliner' ? -250 : -30, yaw: 0 };
});

// ---- Other worlds: the Moon, Mars and a space station. Flat landing spot at the middle, craters and hills around it.
const craterSum = (x, z, S, cell, rmin, rmax, depth, chance) => {
  const ci = Math.floor(x / cell), cj = Math.floor(z / cell); let h = 0;
  for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
    const I = ci + di, J = cj + dj; if (ih(I, J, S + 5) > chance) continue;
    const cx = (I + ih(I, J, S + 6)) * cell, cz = (J + ih(I, J, S + 7)) * cell, R = rmin + ih(I, J, S + 8) * (rmax - rmin), d = Math.hypot(x - cx, z - cz) / R;
    if (d < 1.4) h += (d < 1 ? -depth * (1 - d * d) : 0) + depth * 0.3 * Math.exp(-(((d - 1.05) * 4) ** 2));
  }
  return h;
};
function planetHeight(PL, x, z, S) {
  if (PL === 'station') return 6;
  let h = PL === 'moon' ? 34 + (fbm(x / 1100, z / 1100, S + 11, 3) - 0.5) * 46 + (fbm(x / 260, z / 260, S + 12, 2) - 0.5) * 8 + craterSum(x, z, S, 340, 40, 130, 26, 0.55)
    : 46 + (fbm(x / 1500, z / 1500, S + 21, 3) - 0.5) * 120 + (fbm(x / 300, z / 300, S + 22, 2) - 0.5) * 14 + craterSum(x, z, S, 520, 60, 190, 34, 0.35);
  h = Math.max(3, h); const q = 1 - sm(60, 140, Math.hypot(x, z)); return h * (1 - q) + 40 * q;
}
function planetColor(PL, x, z, h, slope, S) {
  const n = ih(Math.floor(x / 24), Math.floor(z / 24), S + 3), n2 = ih(Math.floor(x / 96), Math.floor(z / 96), S + 4);
  if (PL === 'station') {
    if (Math.hypot(x, z) > 352) return [5, 7, 13];
    const tx = Math.floor(x / 48), tz = Math.floor(z / 48), v = ih(tx, tz, S + 9) * 7;
    return (tx + tz) & 1 ? [108 + v, 116 + v, 130 + v] : [128 + v, 136 + v, 150 + v];
  }
  const k = 0.88 + n * 0.2, dark = 1 - Math.min(0.35, slope * 0.4), blot = 0.9 + n2 * 0.18, low = 1 - sm(44, 22, h) * 0.18; // craters and low ground are a little darker
  if (PL === 'moon') { const q = k * dark * blot * (h < 26 ? 0.9 : 1); return [150 * q, 148 * q, 143 * q + 2]; }
  const q = k * dark * low, rust = n2 > 0.72 ? 0.8 : 1, pale = sm(70, 120, h) * 0.18;
  return [(184 + 40 * pale) * q * rust, (102 + 28 * pale) * q * (n2 > 0.72 ? 0.9 : 1), (64 + 20 * pale) * q * (n2 > 0.72 ? 0.95 : 1)];
}

export function createWorld(seed, start = { t: 0.5, w: 0.5 }, opts = {}) {
  const S = seed * 131 + 17, PL = opts.planet ?? null;
  const home = { x: 0, z: 0 }, POND = { x: -250, z: 130, r: 95 }, RUN = { x: 210, z0: -520, z1: 520, w: 40 };
  const homeB = (x, z) => sm(480, 1250, Math.hypot(x - home.x, z - home.z));
  const clim = (x, z) => {
    if (PL) return [0.5, 0.5];
    let t = fbm(x / 8200 + 3.1, z / 8200 - 1.7, S + 2, 2), w = fbm(x / 6600 - 5.3, z / 6600 + 2.2, S + 3, 2);
    t = clamp((t - 0.5) * 2.7 + 0.5, 0, 1); w = clamp((w - 0.5) * 2.7 + 0.5, 0, 1);
    const hb = homeB(x, z); return [start.t + (t - start.t) * hb, start.w + (w - start.w) * hb];
  };
  const lmCache = new Map();
  const height0 = (x, z) => {
    if (PL) return planetHeight(PL, x, z, S);
    const hb = homeB(x, z);
    const ec = fbm(x / 7000, z / 7000, S + 1, 3);
    let h = (ec - 0.41) * 560;
    const hills = fbm(x / 800, z / 800, S + 5, 3) - 0.5;
    h += hills * 110 * (0.35 + Math.max(0, ec - 0.3));
    const m = fbm(x / 4600 + 9, z / 4600, S + 4, 2), mt = sm(0.56, 0.72, m);
    if (mt > 0) { const rg = 1 - Math.abs(2 * fbm(x / 1700, z / 1700, S + 6, 3) - 1); h += mt * (rg * rg * 1000 + 160); }
    const [t, wt] = clim(x, z), wd = sm(0.7, 0.88, t) * (1 - sm(0.22, 0.4, wt));
    if (wd > 0.01) h += wd * 26 * (0.5 + 0.5 * Math.sin((x * 0.8 + z * 0.35) / 85 + 6 * fbm(x / 400, z / 400, S + 9, 2)));
    const flat = 4 + hills * 14; h = flat + (h - flat) * hb;
    const pd = Math.hypot(x - POND.x, z - POND.z) / POND.r; if (pd < 1.25) h += (-14 - h) * (1 - sm(0.7, 1.25, pd));
    { const q = (1 - sm(104, 128, Math.abs(x))) * (1 - sm(52, 70, Math.abs(z - 112))); h += (4.5 - h) * q; }
    { const q = 1 - sm(40, 74, Math.hypot(x - LAUNCH.x, z - LAUNCH.z)); h += (5 - h) * q; } // the launch pad
    if (opts.runway) { const q = (1 - sm(RUN.w, RUN.w + 70, Math.abs(x - RUN.x))) * (1 - sm(RUN.z1, RUN.z1 + 80, Math.abs(z))); h += (6 - h) * q; }
    return h;
  };
  // The land as drawn (with the canyon, the mounds and the flattened ground at the wonders), and the land as walked on, which also has
  // the climbable pyramids in it. Keeping them apart lets the pyramids be drawn as proper solids that Miles walks up the sides of.
  const slope0 = (x, z) => { const e = 6; return Math.hypot(height0(x + e, z) - height0(x - e, z), height0(x, z + e) - height0(x, z - e)) / (2 * e); };
  const WON = PL ? [] : getWonders(S, height0, slope0);
  const heightR = (x, z) => { let h = height0(x, z); for (const wd of WON) { if (!wd.shape) continue; const dx = x - wd.x, dz = z - wd.z; if (dx * dx + dz * dz < wd.R2) h = wd.shape(x, z, h, dx, dz); } return h; };
  const PH = 95, PT = 88;
  const climbAt = (x, z) => {
    let top = -1e9;
    for (const wd of WON) for (const p of wd.climb) { const d = Math.max(Math.abs(x - p.x), Math.abs(z - p.z)); if (d < p.half) top = Math.max(top, p.y + p.hgt * (1 - d / p.half)); }
    const lm = lmCache.get(Math.floor(x / LM) * 7919 + Math.floor(z / LM)); if (lm && lm.type === 'pyramid') { const d = Math.max(Math.abs(x - lm.x), Math.abs(z - lm.z)); if (d < PH) top = Math.max(top, lm.y + PT * (1 - d / PH)); }
    return top;
  };
  const height = (x, z) => { const h = heightR(x, z), c = climbAt(x, z); return c > h ? c : h; };
  const slopeAt = (x, z) => { const e = 6; return Math.hypot(height(x + e, z) - height(x - e, z), height(x, z + e) - height(x, z - e)) / (2 * e); };
  const biomeAt = (x, z, h = height(x, z)) => {
    if (PL) return PL;
    if (h < -0.5) return h < -26 ? 'ocean' : 'lake';
    const [t, w] = clim(x, z);
    if (h > 330) return 'mountains';
    if (h < 5.2) return 'beach';
    if (t < 0.3) return 'tundra';
    if (t > 0.68 && w > 0.55) return 'jungle';
    if (t > 0.62) return w > 0.3 ? 'savanna' : 'desert';
    if (w > 0.58) return 'forest';
    return w > 0.38 ? 'meadow' : 'plains';
  };
  const groundColor = (x, z, h, slope) => {
    if (PL) return planetColor(PL, x, z, h, slope, S);
    for (const wd of WON) { if (!wd.tint) continue; const dx = x - wd.x, dz = z - wd.z; if (dx * dx + dz * dz < wd.R2) { const c = wd.tint(x, z, h, slope); if (c) return hex(c); } }
    const [t, w] = clim(x, z), tt = clamp(sm(0.22, 0.42, t) + sm(0.56, 0.74, t), 0, 1.999), ti = Math.floor(tt), tf = tt - ti, ww = clamp(sm(0.12, 0.36, w) + sm(0.46, 0.7, w), 0, 1.999), wi = Math.floor(ww), wf = ww - wi;
    const row = (r) => mixc(GCOL[r][wi], GCOL[r][wi + 1], wf);
    let col = mixc(row(ti), row(ti + 1), tf);
    if (h < 6) col = mixc(col, mixc(SAND, hex('#f4ecd0'), t < 0.3 ? 0.6 : 0), sm(6, 1.5, h));
    const rock = t > 0.66 ? REDROCK : ROCK;
    col = mixc(col, rock, Math.max(sm(0.6, 1.0, slope), sm(250, 420, h) * 0.85));
    const line = 600 + t * 520;
    col = mixc(col, SNOW, sm(line - 80, line + 140, h) * (1 - sm(1.1, 1.7, slope) * 0.55));
    const n = 0.9 + 0.2 * vn(x / 70, z / 70, S + 11) + 0.06 * (ih(Math.floor(x / 12), Math.floor(z / 12), S + 12) - 0.5);
    return [col[0] * n, col[1] * n, col[2] * n];
  };

  // ---- Landmarks: a few special places, at most one in every 640 foot square.
  const landmarkIn = (I, J) => {
    if (PL) return null;
    const key = I * 7919 + J; if (lmCache.has(key)) return lmCache.get(key);
    let out = null;
    const r = k => ih(I, J, S + 900 + k * 17);
    if (r(0) < 0.4) {
      const x = I * LM + 90 + r(1) * (LM - 180), z = J * LM + 90 + r(2) * (LM - 180);
      if (Math.hypot(x, z) > 220) {
        const h = heightR(x, z), b = biomeAt(x, z, h), sl = (() => { const e = 6; return Math.hypot(heightR(x + e, z) - heightR(x - e, z), heightR(x, z + e) - heightR(x, z - e)) / (2 * e); })();
        if (h > 4 && LM_FOR[b] && sl < 0.22) { const list = LM_FOR[b]; out = { type: list[Math.floor(r(3) * list.length)], x, z, y: h, yaw: Math.floor(r(4) * 4) * Math.PI / 2, key, found: false }; }
      }
    }
    lmCache.set(key, out); return out;
  };
  const landmarksNear = (x, z, rad = 700) => { const out = [], I0 = Math.floor((x - rad) / LM), I1 = Math.floor((x + rad) / LM), J0 = Math.floor((z - rad) / LM), J1 = Math.floor((z + rad) / LM); for (let I = I0; I <= I1; I++) for (let J = J0; J <= J1; J++) { const l = landmarkIn(I, J); if (l) out.push(l); } return out; };
  const nearLandmark = (x, z, r) => { const l = landmarkIn(Math.floor(x / LM), Math.floor(z / LM)); return l && Math.hypot(l.x - x, l.z - z) < r ? l : null; };

  // ---- Caves: a rocky mouth in a hillside, sometimes one in a 1,100 foot square. Walk in to explore inside (see miles-cave.js).
  const CV = 1100, caveMemo = new Map();
  // Caves come in linked pairs: the mouth in one cell leads through the hill to the mouth of its partner cell, miles away.
  const mod = (a, m) => ((a % m) + m) % m, partnerCell = (I, J) => [mod(I, 10) < 5 ? I + 5 : I - 5, mod(J, 6) < 3 ? J + 3 : J - 3];
  const rawCave = (I, J) => {
    const key = `c${I}_${J}`; if (caveMemo.has(key)) return caveMemo.get(key);
    const r = k => ih(I, J, S + 700 + k * 11); let out = null;
    for (let k = 0; k < 24 && !out; k++) {
      const x = I * CV + 100 + r(10 + k) * (CV - 200), z = J * CV + 100 + r(30 + k) * (CV - 200), h = height(x, z);
      if (h < 12 || h > 900 || Math.hypot(x, z) < 380) continue;
      const gx = (height(x + 6, z) - height(x - 6, z)) / 12, gz = (height(x, z + 6) - height(x, z - 6)) / 12, sl = Math.hypot(gx, gz);
      if (sl < 0.14 || sl > 0.7) continue;
      const yaw = Math.atan2(-gx, -gz), mx = x + Math.sin(yaw) * 12, mz = z + Math.cos(yaw) * 12;
      if (height(mx, mz) < 3 || nearLandmark(x, z, 60)) continue;
      out = { key, x, z, y: h, yaw, mx, mz, my: height(mx, mz) };
    }
    caveMemo.set(key, out); return out;
  };
  const caveIn = (I, J) => {
    if (PL) return null;
    const key = `p${I}_${J}`; if (caveMemo.has(key)) return caveMemo.get(key);
    const [PI, PJ] = partnerCell(I, J), canon = I < PI || (I === PI && J < PJ) ? [I, J] : [PI, PJ];
    let out = null; const a = rawCave(I, J), b = rawCave(PI, PJ);
    if (a && b && ih(canon[0], canon[1], S + 700) < 0.62) { const pk = [a.key, b.key].sort().join('|'); out = { ...a, pairKey: pk, other: { key: b.key, x: b.x, z: b.z, mx: b.mx, mz: b.mz, yaw: b.yaw, my: b.my, I: PI, J: PJ }, first: a.key < b.key }; }
    caveMemo.set(key, out); return out;
  };
  const caveNear = (x, z, r) => { const I0 = Math.floor((x - r) / CV), I1 = Math.floor((x + r) / CV), J0 = Math.floor((z - r) / CV), J1 = Math.floor((z + r) / CV); for (let I = I0; I <= I1; I++) for (let J = J0; J <= J1; J++) { const c = caveIn(I, J); if (c && Math.hypot(c.mx - x, c.mz - z) < r) return c; } return null; };

  // Flat paint on the ground (pads, lines, footprints). It is painted cell by cell as the ground is, so it always sits under what stands on it.
  const DK = 96, decalIdx = new Map(); let decalStamp = 0; const decalOut = [];
  const addDecal = (pts, y, col) => {
    const sh = { pts, y, col, st: 0 }; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const q of pts) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
    for (let i = Math.floor(x0 / DK); i <= Math.floor(x1 / DK); i++) for (let j = Math.floor(z0 / DK); j <= Math.floor(z1 / DK); j++) { const k = i * 100003 + j; (decalIdx.get(k) ?? decalIdx.set(k, []).get(k)).push(sh); }
  };
  const dDisc = (x, z, r, y, col, n = 40) => addDecal(Array.from({ length: n }, (_, i) => [x + Math.cos(i * 2 * Math.PI / n) * r, z + Math.sin(i * 2 * Math.PI / n) * r]), y, col);
  const dRing = (x, z, r0, r1, y, col, n = 48) => { for (let i = 0; i < n; i++) { const a = i * 2 * Math.PI / n, b = (i + 1.04) * 2 * Math.PI / n; addDecal([[x + Math.cos(a) * r0, z + Math.sin(a) * r0], [x + Math.cos(a) * r1, z + Math.sin(a) * r1], [x + Math.cos(b) * r1, z + Math.sin(b) * r1], [x + Math.cos(b) * r0, z + Math.sin(b) * r0]], y, col); } };
  const dRect = (x, z, w2, d2, yaw, y, col) => { const c0 = Math.cos(yaw), s0 = Math.sin(yaw); addDecal([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => { const px = sx * w2 / 2, pz = sz * d2 / 2; return [x + px * c0 - pz * s0, z + px * s0 + pz * c0]; }), y, col); };
  const dPad = (x, z, y, base, mark) => {
    dDisc(x, z, 40, y, [58, 62, 70]); dDisc(x, z, 37, y + 0.02, base); dRing(x, z, 33, 35.4, y + 0.04, mark); dRing(x, z, 25, 26, y + 0.04, [235, 235, 235], 36);
    dDisc(x, z, 7, y + 0.05, [52, 54, 60], 24); dRect(x, z, 1.8, 40, 0, y + 0.06, mark); dRect(x, z, 40, 1.8, 0, y + 0.06, mark);
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.PI / 8; dRect(x + Math.cos(a) * 30, z + Math.sin(a) * 30, 3.4, 1.2, a, y + 0.06, [255, 255, 255]); }
  };
  const decalsIn = (x0, z0, x1, z1) => {
    decalOut.length = 0; if (!decalIdx.size) return decalOut; const st = ++decalStamp;
    for (let i = Math.floor(x0 / DK); i <= Math.floor((x1 - 0.01) / DK); i++) for (let j = Math.floor(z0 / DK); j <= Math.floor((z1 - 0.01) / DK); j++) { const l = decalIdx.get(i * 100003 + j); if (l) for (const sh of l) if (sh.st !== st) { sh.st = st; decalOut.push(sh); } }
    return decalOut;
  };
  // The launch pad: a round concrete pad with a gantry tower beside it.
  const padCells = new Map(), planetObjs = new Map();
  const addTo = (map, o) => { const k = Math.floor(o.x / CELL) * 100003 + Math.floor(o.z / CELL); (map.get(k) ?? map.set(k, []).get(k)).push(o); };
  if (!PL) {
    const gy = 5, px = LAUNCH.x, pz = LAUNCH.z;
    dPad(px, pz, gy + 0.05, [138, 144, 156], [236, 200, 60]);
    addTo(padCells, { t: 'prebuilt', x: px + 34, z: pz, y: gy, s: 1, v: 0, cr: 0, ch: 0, H: 70, sol: [box(px + 34, gy - 1, pz, 5, 62, 5, '#c43d2b'), box(px + 22, gy + 44, pz, 24, 2.6, 2.6, '#c43d2b'), box(px + 34, gy + 60, pz, 9, 3, 9, '#9aa3b2')] });
  }
  if (PL === 'moon' || PL === 'mars') {
    const fx = 14, fz = 8, g = height(fx, fz), pre = (x, z, sol, H = 20, cr = 0) => addTo(planetObjs, { t: 'prebuilt', x, z, y: height(x, z), s: 1, v: 0, cr, ch: cr ? 20 : 0, H, sol });
    { // The Stars and Stripes on a pole with a cross-bar, like the real ones: thirteen stripes, a blue canton and rows of white stars.
      const FW = 8, FH = 4.8, fy = g + 13.2, sol = [box(fx, g - 1, fz, 0.6, 15, 0.6, '#cfd4dc'), box(fx + FW / 2, g + 13.6, fz, FW + 0.6, 0.35, 0.35, '#cfd4dc')];
      for (let k = 0; k < 13; k++) sol.push(box(fx + FW / 2 + 0.3, fy - (k + 1) * FH / 13, fz, FW, FH / 13 + 0.02, 0.25, k % 2 ? '#f6f6f6' : '#c8312b'));
      const cw = FW * 0.4, ch = FH * 7 / 13; sol.push(box(fx + 0.3 + cw / 2, fy - ch, fz, cw, ch, 0.32, '#23418f'));
      for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) sol.push(box(fx + 0.3 + cw * (q + 0.5) / 4, fy - ch + ch * (r + 0.5) / 4 - 0.12, fz, 0.32, 0.32, 0.36, '#ffffff'));
      pre(fx, fz, sol, 20);
    }
    dPad(0, 0, height(0, 0) + 0.05, PL === 'moon' ? [118, 118, 114] : [150, 96, 70], [236, 236, 236]);
    // The explorers' footprints, from the pad toward the flag and out toward the site.
    for (let k = 0; k < 26; k++) { const t0 = k / 26, x = 40 - t0 * 30 + Math.sin(k) * 0.4, z = 36 - t0 * 28 + (k % 2 ? 0.9 : -0.9); dRect(x, z, 1.1, 2.2, 0.8, height(x, z) + 0.06, PL === 'moon' ? [96, 96, 92] : [128, 78, 52]); }
    if (PL === 'moon') {
      // An Apollo-style lander: gold descent stage on four legs and a grey crew cabin on top.
      const lx = -52, lz = -30, ly = height(lx, lz), legs = [];
      for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { legs.push(strut([lx + sx * 3, ly + 5, lz + sz * 3], [lx + sx * 9, ly + 0.3, lz + sz * 9], 0.9, '#d9d4c8'), cyl(lx + sx * 9, ly - 0.2, lz + sz * 9, 2, 2, 0.5, 8, '#e9e4d8')); }
      pre(lx, lz, [cyl(lx, ly + 3, lz, 6.4, 6.4, 5, 8, '#d9b54a', 0.3), cyl(lx, ly + 8, lz, 4.6, 4.2, 5, 8, '#c9c9c2', 0.3), box(lx, ly + 13, lz, 2.4, 1.8, 2.4, '#d9d4c8'), cyl(lx + 7.5, ly + 9.5, lz, 0.2, 0.2, 5, 5, '#d9d4c8'), ...legs, box(lx + 8.5, ly + 1.2, lz, 3, 0.3, 1.4, '#cfcab8'), box(lx - 7, ly + 7.5, lz, 0.4, 0.4, 7, '#d9d4c8')], 22, 8);
      dRect(lx, lz, 26, 26, 0.3, ly + 0.05, [128, 126, 120]); // blast scorch under it
      pre(46, -46, [box(46, height(46, -46) - 0.5, -46, 9, 0.8, 5, '#2a3f7a'), box(46, height(46, -46) + 3.6, -46, 9, 0.5, 5, '#2a3f7a'), cyl(46 - 6, height(46, -46) - 0.3, -46 + 6, 0.5, 0.5, 6, 5, '#cfd4dc'), box(46 + 6, height(46, -46) - 0.3, -46, 0.5, 7, 0.5, '#cfd4dc')], 12, 0); // a small science station
    } else {
      // A Mars habitat: white dome, solar panels, a comms dish and a mast with a red light.
      const hx = -58, hz = -34, hy = height(hx, hz);
      pre(hx, hz, [cyl(hx, hy - 0.5, hz, 12, 12, 3.6, 14, '#dcd8d0', 0.1), cyl(hx, hy + 3, hz, 12, 7, 5, 14, '#f2efe8'), cyl(hx, hy + 8, hz, 7, 0.8, 3.4, 14, '#f7f5ef'), box(hx + 12.4, hy, hz, 2.6, 4.4, 4.4, '#9aa3b2'),
        box(hx - 22, hy + 3.2, hz + 4, 14, 0.5, 8, '#1d3a82'), box(hx - 22, hy + 3.2, hz - 6, 14, 0.5, 8, '#1d3a82'), box(hx - 22, hy - 0.4, hz - 1, 0.7, 3.6, 0.7, '#9aa3b2'),
        cyl(hx + 2, hy + 11, hz - 5, 3.4, 0.6, 1.2, 10, '#e8eef6'), cyl(hx + 2, hy + 8.4, hz - 5, 0.4, 0.4, 3, 5, '#9aa3b2'), cyl(hx - 6, hy + 4, hz + 8, 0.35, 0.35, 12, 5, '#9aa3b2'), cyl(hx - 6, hy + 15.5, hz + 8, 0.9, 0.9, 1, 6, '#e0402c')], 24, 13);
      for (const [rx, rz] of [[-30, 60], [70, -70], [96, 26]]) pre(rx, rz, [box(rx, height(rx, rz) - 0.3, rz, 5, 3.2, 2.6, '#c8c2b6'), cyl(rx + 3, height(rx, rz), rz, 0.6, 0.6, 3.8, 5, '#9aa3b2')], 10, 3);
    }
  }
  if (PL === 'station') {
    const y = 6, add = (x, z, sol, H = 30, cr = 0) => addTo(planetObjs, { t: 'prebuilt', x, z, y, s: 1, v: 0, cr, ch: cr ? 30 : 0, H, sol });
    add(0, 0, [cyl(0, y - 1, 0, 46, 46, 28, 18, '#cfd5de'), cyl(0, y + 27, 0, 46, 22, 9, 18, '#e8ecf2'), cyl(0, y + 36, 0, 3, 1, 22, 8, '#9aa3b2'), cyl(0, y + 4, 0, 47, 47, 4, 18, '#3a6fb0')], 60, 44);
    for (const [dx, dz, c1] of [[150, 0, '#e8ecf2'], [-150, 0, '#e8ecf2'], [0, -150, '#dfe6f0']]) {
      add(dx, dz, [box(dx, y - 1, dz, 56, 30, 56, c1), box(dx, y + 8, dz, 57, 5, 57, '#3a6fb0'), cyl(dx, y + 29, dz, 14, 8, 10, 10, '#cfd5de')], 40, 30);
      const mx = dx / 2, mz = dz / 2; add(mx, mz, [box(mx, y - 1, mz, dx ? 106 : 20, 14, dx ? 20 : 106, '#b8c0cc')], 20, 0);
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const px = sx * 250, pz = sz * 105; add(px, pz, [box(px, y + 4, pz, 2, 50, 96, '#1d3a82'), box(px, y + 4, pz, 2.6, 52, 2.4, '#9aa3b2'), box(px - sx * 14, y - 1, pz, 3, 16, 3, '#9aa3b2')], 50, 0); }
    dPad(0, 220, y + 0.05, [74, 82, 98], [242, 194, 48]);
    for (let k = 0; k < 6; k++) { dRect(0, 60 + k * 26, 3, 12, 0, y + 0.05, [242, 194, 48]); } // the yellow line from the hub to the pad
    for (const [dx, dz] of [[150, 0], [-150, 0], [0, -150]]) { dRect(dx / 2, dz / 2, dx ? 96 : 3, dx ? 3 : 96, 0, y + 0.05, [242, 194, 48]); dRing(dx, dz, 38, 42, y + 0.04, [236, 236, 236], 24); }
    dRing(0, 0, 58, 62, y + 0.04, [242, 194, 48], 40); dRing(0, 0, 120, 121.4, y + 0.04, [150, 160, 176], 60); dRing(0, 0, 240, 241.4, y + 0.04, [150, 160, 176], 80);
    dRing(0, 0, 332, 348, y + 0.04, [40, 46, 60], 90); dRing(0, 0, 336, 338, y + 0.06, [242, 194, 48], 90);
    for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8; add(Math.cos(a) * 38, 220 + Math.sin(a) * 38, [box(Math.cos(a) * 38, y, 220 + Math.sin(a) * 38, 1.4, 1.2, 1.4, k % 2 ? '#ff7a2f' : '#fff2b0')], 2, 0); }
    // The hub: a ring of windows, a docking ring on top and antennas.
    add(0, 0, [...Array.from({ length: 16 }, (_, k) => { const a = k * Math.PI / 8; return box(Math.cos(a) * 46.5, y + 14, Math.sin(a) * 46.5, 1.2, 5, 6, '#1b3358', a); }), cyl(0, y + 30, 0, 9, 9, 3, 12, '#9aa3b2'), cyl(0, y + 33, 0, 6, 6, 1.2, 12, '#e0402c'), box(0, y + 58, 0, 18, 0.8, 0.8, '#cfd5de'), box(0, y + 58, 0, 0.8, 0.8, 18, '#cfd5de'), cyl(14, y + 36, 0, 0.4, 0.4, 14, 5, '#cfd5de'), cyl(-14, y + 36, 0, 0.4, 0.4, 20, 5, '#cfd5de')], 4, 0);
    for (const [dx, dz] of [[150, 0], [-150, 0], [0, -150]]) { const ws = []; for (let k = -2; k <= 2; k++) { ws.push(box(dx + k * 10, y + 18, dz + 28.2, 6, 4, 0.6, '#1b3358'), box(dx + k * 10, y + 18, dz - 28.2, 6, 4, 0.6, '#1b3358')); } ws.push(cyl(dx + 14, y + 38, dz, 0.5, 0.5, 14, 5, '#cfd5de'), cyl(dx + 14, y + 52, dz, 5, 0.5, 1.4, 10, '#e8eef6'), box(dx, y + 12, dz + 28.4, 40, 1.4, 0.4, '#e0402c')); add(dx, dz, ws, 4, 0); }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const px = sx * 250, pz = sz * 105, bars = []; for (let k = -3; k <= 3; k++) bars.push(box(px + sx * 1.6, y + 4, pz + k * 14, 0.6, 50, 0.8, '#8fa3d6')); for (let k = 1; k < 4; k++) bars.push(box(px + sx * 1.6, y + 4 + k * 12.5, pz, 0.6, 0.8, 96, '#8fa3d6')); add(px, pz, bars, 4, 0); }
    for (let k = 0; k < 240; k++) { const a = k * Math.PI * 2 / 240, px = Math.cos(a) * 346, pz = Math.sin(a) * 346; add(px, pz, [cyl(px, y - 1, pz, 1.8, 1.8, 16, 6, k % 8 === 0 ? '#f2c230' : '#9aa3b2')], 16, 5.5); }
  }
  const planetGen = (i, j) => {
    const out = [...(planetObjs.get(i * 100003 + j) ?? [])]; if (PL === 'station') return out;
    const x0 = i * CELL, z0 = j * CELL, r = k => ih(i, j, S + 500 + k * 7);
    // Pebbles and small stones scattered about, in little clusters.
    if (r(20) < 0.55) { const cx = x0 + r(21) * CELL, cz = z0 + r(22) * CELL; for (let k = 0; k < 3 + Math.floor(r(23) * 4); k++) { const x = cx + (r(30 + k) - 0.5) * 16, z = cz + (r(40 + k) - 0.5) * 16; if (Math.hypot(x, z) < 44) continue; const s2 = 0.18 + r(50 + k) * 0.4; out.push({ t: 'rock', x, z, y: height(x, z), s: s2, v: r(60 + k), snow: false, red: PL === 'mars', cr: 0, ch: 0, H: 2 }); } }
    if (r(1) < 0.22) for (let k = 0; k < (r(2) < 0.3 ? 2 : 1); k++) { const x = x0 + r(3 + k) * CELL, z = z0 + r(6 + k) * CELL; if (Math.hypot(x, z) < 70) continue; const s2 = (0.6 + r(9 + k) * 1.8) * 1.1; out.push({ t: 'rock', x, z, y: height(x, z), s: s2, v: r(12 + k), snow: false, red: PL === 'mars', cr: 3 * s2, ch: 5 * s2, H: 5 * s2 }); }
    return out;
  };
  const wonCells = new Map(); for (const wd of WON) for (const o of wd.objs) { const k = Math.floor(o.x / CELL) * 100003 + Math.floor(o.z / CELL); (wonCells.get(k) ?? wonCells.set(k, []).get(k)).push(o); }
  const summitNear = (x, z, y) => { for (const wd of WON) for (const p of wd.summits) if (Math.hypot(x - p.x, z - p.z) < 26 && y > p.y - 12) return { key: `${wd.id}:${p.name}`, name: p.name }; const lm = lmCache.get(Math.floor(x / LM) * 7919 + Math.floor(z / LM)); if (lm && lm.type === 'pyramid' && Math.hypot(x - lm.x, z - lm.z) < 26 && y > lm.y + PT - 12) return { key: `p${lm.key}`, name: 'a pyramid' }; return null; };
  // ---- Scenery.
  const cells = new Map();
  const homeSpot = (x, z) => Math.hypot(x - home.x, z - home.z) < 70 || Math.hypot(x - LAUNCH.x, z - LAUNCH.z) < 100 || WON.some(wd => wd.flat && Math.hypot(x - wd.x, z - wd.z) < wd.flat + 30) || (Math.abs(x) < 118 && z > 60 && z < 168) || (opts.runway && Math.abs(x - RUN.x) < RUN.w + 25 && Math.abs(z) < RUN.z1 + 40) || Math.hypot(x - POND.x, z - POND.z) < POND.r + 25 || (opts.hangar && Math.hypot(x - (RUN.x - 70), z + 470) < 50);
  function gen(i, j) {
    if (PL) return planetGen(i, j);
    const out = [], x0 = i * CELL, z0 = j * CELL, cx = x0 + CELL / 2, cz = z0 + CELL / 2;
    const r = k => ih(i, j, S + 100 + k * 7);
    // The cabin at home.
    if (Math.floor(home.x / CELL) === i && Math.floor(home.z / CELL) === j) {
      const g = height(home.x, home.z);
      out.push({ t: 'cabin', x: 0, z: 0, y: g, s: 1, v: 0, cr: 17, ch: 14, H: 22, lm: 'cabin' });
      out.push({ t: 'mailbox', x: 20, z: 34, y: height(20, 34), s: 1, v: 0, cr: 1, ch: 0, H: 5 });
      out.push({ t: 'oak', x: -34, z: 18, y: height(-34, 18), s: 1.15, v: 0.3, cr: 2.6, ch: 30, H: 36 });
      out.push({ t: 'oak', x: 38, z: -22, y: height(38, -22), s: 0.9, v: 0.7, cr: 2.2, ch: 30, H: 30 });
    }
    if (opts.hangar && Math.floor((RUN.x - 70) / CELL) === i && Math.floor(-470 / CELL) === j) out.push({ t: 'hangar', x: RUN.x - 70, z: -470, y: height(RUN.x - 70, -470), s: 1, v: 0, cr: 20, ch: 16, H: 18 });
    if (opts.runway && Math.floor(RUN.x / CELL) === i) { // runway markings: a dashed centre line and the thresholds
      for (let z = Math.max(z0, -480); z < z0 + CELL && z < 480; z += CELL / 2) if (Math.abs(((z % 80) + 80) % 80 - 20) < 24) out.push({ t: 'decal', x: RUN.x, z: z + 6, y: 6.3, pts: [[-1.2, -6], [1.2, -6], [1.2, 6], [-1.2, 6]], col: '#f4f1e6', cr: 0, ch: 0, H: 0 });
    }
    if (opts.runway && Math.floor(RUN.x / CELL) === i && (j === Math.floor(-505 / CELL) || j === Math.floor(505 / CELL))) for (let k = -3; k <= 3; k++) out.push({ t: 'decal', x: RUN.x + k * 5, z: j === Math.floor(-505 / CELL) ? -503 : 503, y: 6.3, pts: [[-1, -7], [1, -7], [1, 7], [-1, 7]], col: '#f4f1e6', cr: 0, ch: 0, H: 0 });
    for (const b of BAYS) {
      if (Math.floor(b.x / CELL) !== i || Math.floor(b.z / CELL) !== j || b.kind === 'water' || b.kind === 'rocket') continue;
      const y = height(b.x, b.z) + 0.3, d = (pts, col) => out.push({ t: 'decal', x: b.x, z: b.z, y, pts, col, cr: 0, fr: 15, ch: 0, H: 0 }), air = b.kind === 'air', hw = air ? 14 : 10.5, hl = air ? 16 : 13;
      if (!air) d([[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]], '#5d636d');
      const line = [['#f4f1e6', [[-hw, -hl], [-hw + 0.7, -hl], [-hw + 0.7, hl], [-hw, hl]]], ['#f4f1e6', [[hw - 0.7, -hl], [hw, -hl], [hw, hl], [hw - 0.7, hl]]], ['#f4f1e6', [[-hw, -hl], [hw, -hl], [hw, -hl + 0.7], [-hw, -hl + 0.7]]]];
      for (const [col, pts] of line) d(pts, air ? '#f2c230' : col);
    }
    if (opts.dock && Math.floor((POND.x + POND.r - 8) / CELL) === i && Math.floor(POND.z / CELL) === j) out.push({ t: 'dock', x: POND.x + POND.r - 6, z: POND.z, y: 0.6, s: 1, v: 0, cr: 0, ch: 0, H: 2 });
    { const cv = caveIn(Math.floor(cx / CV), Math.floor(cz / CV)); if (cv && Math.floor(cv.x / CELL) === i && Math.floor(cv.z / CELL) === j) out.push({ t: 'cave', x: cv.x, z: cv.z, y: cv.y, s: 1, v: 0, yaw: cv.yaw, cr: 0, ch: 0, H: 40 }); }
    { const wl = wonCells.get(i * 100003 + j); if (wl) out.push(...wl); }
    { const pl = padCells.get(i * 100003 + j); if (pl) out.push(...pl); }
    const lm = landmarkIn(Math.floor(cx / LM), Math.floor(cz / LM));
    if (lm && Math.floor(lm.x / CELL) === i && Math.floor(lm.z / CELL) === j) out.push({ t: lm.type, x: lm.x, z: lm.z, y: lm.y, s: 1, v: ih(i, j, S + 5), yaw: lm.yaw, cr: lm.type === 'pyramid' ? 0 : lm.type === 'lighthouse' ? 8 : 18, ch: lm.type === 'tent' ? 6 : 20, H: lm.type === 'pyramid' ? 90 : 40, lm: lm.type });
    const hc = height(cx, cz); if (hc < 1 || homeSpot(cx, cz)) return out;
    const b = biomeAt(cx, cz, hc), table = GROW[b]; if (!table) return out;
    for (let a = 0; a < 4; a++) {
      const x = x0 + r(a * 3 + 1) * CELL, z = z0 + r(a * 3 + 2) * CELL, roll = r(a * 3 + 3);
      let acc = 0, type = null; for (const [ty, p] of table) { acc += p; if (roll < acc) { type = ty; break; } } if (!type) continue;
      if (homeSpot(x, z) || nearLandmark(x, z, 60)) continue;
      const g = height(x, z); if (g < 1.2) continue;
      if (b === 'mountains' && g > 560) continue;
      const slope = slopeAt(x, z); if (slope > (type === 'rock' ? 1.6 : 0.8)) continue;
      const [t] = clim(x, z), v = r(a + 20), s = 0.75 + r(a + 30) * 0.7;
      const o = { t: type, x, z, y: g, s, v, snow: t < 0.3 || g > 560, red: t > 0.66, cr: 0, ch: 0, H: 8 };
      switch (type) {
        case 'pine': case 'spine': o.cr = 1.8 * s; o.ch = 40; o.H = 30 * s; break;
        case 'oak': o.cr = 2.2 * s; o.ch = 28; o.H = 28 * s; break;
        case 'jtree': o.s = s * 1.25; o.cr = 3 * o.s; o.ch = 40; o.H = 46 * o.s; break;
        case 'palm': o.cr = 1.4 * s; o.ch = 30; o.H = 30 * s; break;
        case 'acacia': o.cr = 1.6 * s; o.ch = 24; o.H = 22 * s; break;
        case 'cactus': o.cr = 1.9 * s; o.ch = 14; o.H = 14 * s; break;
        case 'dead': o.cr = 1.2 * s; o.ch = 14; o.H = 14 * s; break;
        case 'rock': o.s = s * (b === 'mountains' ? 2.6 : 1.1); o.cr = 3 * o.s; o.ch = 5 * o.s; o.H = 5 * o.s; break;
        case 'bush': o.cr = 0; o.H = 4 * s; break;
        case 'flower': o.H = 2; break;
        case 'tuft': o.H = 3 * s; break;
      }
      out.push(o);
    }
    return out;
  }
  const cell = (i, j) => {
    const key = i * 100003 + j; let a = cells.get(key);
    if (!a) { a = gen(i, j); cells.set(key, a); if (cells.size > 11000) { let n = 0; for (const k of cells.keys()) { cells.delete(k); if (++n > 4000) break; } } }
    return a;
  };
  // Everything solid near a point, for bumping into.
  const solidsNear = (x, z, r, out = []) => { out.length = 0; const i0 = Math.floor((x - r) / CELL), i1 = Math.floor((x + r) / CELL), j0 = Math.floor((z - r) / CELL), j1 = Math.floor((z + r) / CELL); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const o of cell(i, j)) if (o.cr > 0) out.push(o); return out; };

  // ---- Vehicles lying around the world. Each 700 foot square may hold one; they are found, not placed by hand.
  // Weights by biome: the common ones (bikes, scooters, cars) turn up everywhere, the big or fast ones are rare.
  const SPAWN = {
    meadow: { bike: 3, scooter: 2, skate: 2, sedan: 3, pickup: 2, jeep: 1.5, van: 1.5, tractor: 2, moto: 1, sports: 0.7, monster: 0.5, plane: 1.8, biplane: 1.5, airliner: 0.25, bus: 0.6 },
    plains: { bike: 2, scooter: 1, sedan: 2, pickup: 3, jeep: 2, tractor: 2.5, moto: 1.5, van: 1, monster: 0.6, plane: 2.2, biplane: 1.8, airliner: 0.3, bus: 0.8 },
    forest: { bike: 3, scooter: 1, skate: 1, jeep: 3, pickup: 2.5, sedan: 1.5, moto: 1.5, van: 0.8, monster: 0.5, plane: 0.8, biplane: 0.6 },
    jungle: { jeep: 3, bike: 2, moto: 2, monster: 0.8, pickup: 1 },
    savanna: { jeep: 3, pickup: 2.5, moto: 2, bus: 1, plane: 2, biplane: 1.2, monster: 0.7, sedan: 1 },
    desert: { jeep: 3, monster: 1.2, sports: 1.3, moto: 2, plane: 1.6, biplane: 1.4, airliner: 0.3, pickup: 1.5, sedan: 1 },
    beach: { bike: 3, scooter: 2.5, skate: 2.5, sedan: 1.5, jeep: 1.5, moto: 1, van: 1, plane: 1, biplane: 1 },
    tundra: { snow: 5, jeep: 1.5, pickup: 1.5, moto: 0.5, plane: 0.4 },
    mountains: { jeep: 2, moto: 1, pickup: 1 },
  };
  const WATER = { boat: 3, jetski: 3 };
  const COLS = ['#d0432b', '#2f7fd6', '#e0a526', '#3f9a5a', '#8a4fc0', '#f2efe6', '#2b2f38', '#e8604c', '#35a7b5'];
  const choose = (table, roll) => { let tot = 0; for (const k in table) tot += table[k]; let acc = 0; for (const k in table) { acc += table[k] / tot; if (roll < acc) return k; } return null; };
  const flat = (x, z, r, tol) => { const hs = [height(x, z), height(x + r, z), height(x - r, z), height(x, z + r), height(x, z - r), height(x + r * 0.7, z + r * 0.7), height(x - r * 0.7, z - r * 0.7)]; return Math.max(...hs) - Math.min(...hs) < tol; };
  const spawnsIn = (I, J) => {
    if (PL) return [];
    const r = k => ih(I, J, S + 400 + k * 13), x = I * VC + 80 + r(1) * (VC - 160), z = J * VC + 80 + r(2) * (VC - 160), out = [];
    if (Math.hypot(x, z) < 420 || r(0) > 0.85) return out;
    const h = height(x, z), id = `v${I}_${J}`, color = COLS[Math.floor(r(9) * COLS.length)];
    if (h < -0.5) { // a boat or jet ski tied up where the water meets the shore
      const a = r(5) * Math.PI * 2, type = choose(WATER, r(4));
      for (let d = 30; d < 420; d += 30) { const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (height(px, pz) > 1) { const bx = x + Math.cos(a) * (d - 70), bz = z + Math.sin(a) * (d - 70); if (height(bx, bz) < -3) out.push({ id, type, x: bx, z: bz, yaw: a + Math.PI / 2 + (r(6) - 0.5), color }); break; } }
      return out;
    }
    if (h < 3 || slopeAt(x, z) > 0.3) return out;
    const table = SPAWN[biomeAt(x, z, h)]; if (!table) return out;
    let type = choose(table, r(4)); if (!type) return out;
    // Aircraft need level ground. Look around the spot for a flat one before giving up and leaving a jeep there instead.
    let px = x, pz = z;
    if (type === 'plane' || type === 'biplane' || type === 'airliner') {
      const rad = type === 'airliner' ? 110 : 30, tol = type === 'airliner' ? 8 : 8; let ok = false;
      for (let k = 0; k < 14 && !ok; k++) { const a2 = r(20 + k) * 6.283, d = k === 0 ? 0 : 60 + r(40 + k) * 260; px = x + Math.cos(a2) * d; pz = z + Math.sin(a2) * d; ok = height(px, pz) > 3 && flat(px, pz, rad, tol); }
      if (!ok) { type = type === 'airliner' ? 'bus' : 'jeep'; px = x; pz = z; }
    }
    out.push({ id, type, x: px, z: pz, yaw: r(8) * Math.PI * 2, color });
    return out;
  };

  // A common ride for a spot on foot: used when Miles has been walking a while with nothing to ride nearby.
  const helpType = (x, z, roll) => { if (PL) return null; const h = height(x, z); if (h < 3 || slopeAt(x, z) > 0.32) return null; const t = SPAWN[biomeAt(x, z, h)]; if (!t) return null; const easy = {}; for (const k in t) if (!['plane', 'biplane', 'airliner', 'bus', 'monster'].includes(k)) easy[k] = t[k]; return choose(easy, roll); };
  const w = { decalsIn, caveIn, wonders: WON, summitNear, heightR, climbAt, caveNear, helpType, seed, S, home, POND, RUN, height, slopeAt, biomeAt, clim, groundColor, cell, solidsNear, landmarkIn, landmarksNear, nearLandmark, spawnsIn, opts, frame: 0 };
  w.groundAt = (x, z) => Math.max(0, height(x, z));
  w.storm = 0;
  // How high the water stands at a point (relative to the calm surface). Shallow water and lakes are calmer than the open ocean.
  w.waveAt = (x, z, t) => { const h = height(x, z); if (h >= 0) return 0; const d = -h; return waveH(x, z, t) * (0.55 + 0.45 * sm(8, 40, d)) * (0.7 + 2.4 * w.storm) * sm(0, 5, d); };
  // The nearest bit of shoreline around a point: a spot in the water just off the beach, and the way out to sea.
  w.shoreSpot = (x, z, reach = 320) => {
    let best = null;
    for (let k = 0; k < 16; k++) {
      const a = k * Math.PI / 8 + 0.2, dx = Math.cos(a), dz = Math.sin(a); let prev = height(x, z);
      for (let d = 24; d <= reach; d += 24) {
        const h = height(x + dx * d, z + dz * d);
        if (prev >= 0 && h < -2.5) { for (let e = 0; e < 5; e++) { const px = x + dx * (d + 24 * e), pz = z + dz * (d + 24 * e); if (height(px, pz) < -4 && (!best || d < best.d)) { best = { d, x: px, z: pz, yaw: Math.atan2(dx, dz) }; break; } } break; }
        prev = h;
      }
    }
    return best;
  };
  return w;
}

// ---------------------------------------------------------------- Scenery models. Built in world coordinates once and kept.
const P = {
  pine: ['#2c6a43', '#32744a', '#27603d', '#3a7d4d'], oak: ['#4f9a47', '#5aa84e', '#468c43', '#6ab356'], jtree: ['#2a8a3a', '#34a044', '#237a34'], bush: ['#4a8f46', '#5aa04e', '#3f8040'],
  acacia: ['#a9b04a', '#9aa543', '#b8b955'], flower: ['#f26d8d', '#ffd23c', '#ffffff', '#9a7bff', '#ff8a3c'], tuft: ['#9bbf5a', '#b0c565', '#8fb356'], dtuft: ['#c8b560', '#b8a550'],
};
const pk = (arr, v) => arr[Math.floor(v * 0.999 * arr.length)];
const dk = (h, a) => { const c = hex(h); return [c[0] * a, c[1] * a, c[2] * a]; };
function gable(x, y, z, w, d, h, color, yaw = 0, over = 3) { // a gable roof running along x
  const hw = w / 2 + over, hd = d / 2 + over, c = Math.cos(yaw), s = Math.sin(yaw), T = (px, py, pz) => [x + px * c - pz * s, y + py, z + px * s + pz * c];
  const A = T(-hw, 0, -hd), B = T(hw, 0, -hd), C = T(hw, 0, hd), D = T(-hw, 0, hd), E = T(-hw, h, 0), F = T(hw, h, 0);
  return solid([[A, B, F, E], [D, C, F, E], [A, D, E], [B, C, F], [A, B, C, D]], color);
}
function build(o) {
  const { x, y, z, s } = o, v = o.v, yaw = o.yaw ?? 0, out = [];
  const trunk = (h, r0, r1, col = '#6b4a32') => out.push(cyl(x, y - 1, z, r0 * s, r1 * s, h * s + 1, 5, col));
  switch (o.t) {
    case 'pine': case 'spine': {
      const gc = o.snow || o.t === 'spine' ? ['#2a5a46', '#e8f1f6'] : [pk(P.pine, v), pk(P.pine, (v * 3) % 1)];
      trunk(8, 1.5, 1.1);
      out.push(cyl(x, y + 5 * s, z, 9 * s, 0.4, 15 * s, 7, gc[0], v * 3)); out.push(cyl(x, y + 12 * s, z, 7 * s, 0.4, 13 * s, 7, gc[1] ?? gc[0], v * 2)); out.push(cyl(x, y + 19 * s, z, 5 * s, 0.3, 11 * s, 7, gc[0], v));
      if (o.snow && o.t === 'pine') out.push(cyl(x, y + 27 * s, z, 1.6 * s, 0.2, 3 * s, 6, '#f6fafc'));
      break;
    }
    case 'oak': trunk(11, 2.1, 1.5); out.push(cyl(x, y + 9 * s, z, 12 * s, 7 * s, 8 * s, 7, pk(P.oak, v), v * 6)); out.push(cyl(x + 1.5 * s, y + 16 * s, z - 1 * s, 8 * s, 3 * s, 7 * s, 7, dk(pk(P.oak, (v * 5) % 1), 1.08), v * 3)); break;
    case 'jtree': trunk(26, 2.6, 1.8, '#5b4030'); out.push(cyl(x, y + 22 * s, z, 20 * s, 9 * s, 10 * s, 8, pk(P.jtree, v), v * 4)); out.push(cyl(x + 3 * s, y + 29 * s, z, 12 * s, 3 * s, 8 * s, 7, dk(pk(P.jtree, (v * 5) % 1), 1.1), v * 2)); break;
    case 'palm': {
      out.push(cyl(x, y - 1, z, 1.7 * s, 1.1 * s, 25 * s, 6, '#9a7a52'));
      for (let k = 0; k < 7; k++) { const a = k * 0.9 + v * 6, tip = [x + Math.cos(a) * 15 * s, y + 21 * s, z + Math.sin(a) * 15 * s]; out.push(strut([x, y + 25 * s, z], tip, 1.8 * s, k % 2 ? '#3f9a45' : '#4aaa4a')); }
      break;
    }
    case 'acacia': trunk(13, 1.5, 1, '#6a4a30'); out.push(cyl(x, y + 12 * s, z, 17 * s, 13 * s, 4 * s, 8, pk(P.acacia, v), v * 4)); break;
    case 'cactus': out.push(cyl(x, y - 1, z, 1.9 * s, 1.7 * s, 14 * s + 1, 6, '#4a8f4a')); out.push(cyl(x + 3.2 * s, y + 6 * s, z, 1.1 * s, 1 * s, 6 * s, 5, '#4f9650')); out.push(box(x + 1.6 * s, y + 6 * s, z, 3.2 * s, 1.4 * s, 1.4 * s, '#4a8f4a')); if (v > 0.5) { out.push(cyl(x - 3 * s, y + 4 * s, z, 1.0 * s, 0.9 * s, 5 * s, 5, '#4f9650')); out.push(box(x - 1.5 * s, y + 4 * s, z, 3 * s, 1.3 * s, 1.3 * s, '#4a8f4a')); } break;
    case 'dead': out.push(cyl(x, y - 1, z, 1.3 * s, 0.7 * s, 13 * s, 5, '#7a6a58')); out.push(strut([x, y + 8 * s, z], [x + 5 * s, y + 13 * s, z + 1 * s], 1 * s, '#7a6a58')); out.push(strut([x, y + 6 * s, z], [x - 4 * s, y + 10 * s, z - 2 * s], 0.9 * s, '#7a6a58')); break;
    case 'rock': {
      const base = o.snow ? '#a8aeb6' : o.red ? '#b07a54' : pk(['#8d8a84', '#7f7c77', '#97948d'], v), a0 = v * 6;
      out.push(cyl(x, y - 0.8 * s, z, 3.4 * s, 2.0 * s, 4.2 * s, 5, base, a0)); out.push(cyl(x + 2.4 * s, y - 0.8 * s, z + 1.2 * s, 2.0 * s, 1.1 * s, 2.6 * s, 5, dk(base.length === 7 ? base : '#8d8a84', 1.1), a0 + 1));
      if (o.snow) out.push(cyl(x, y + 2.8 * s, z, 2.1 * s, 0.9 * s, 1.0 * s, 5, '#f6fafc', a0));
      break;
    }
    case 'bush': out.push(cyl(x, y - 0.5, z, 3.8 * s, 1.8 * s, 3.8 * s, 6, o.snow ? '#e4eef2' : pk(P.bush, v), v * 5)); if (v > 0.6 && !o.snow) out.push(cyl(x + 1, y + 2.5 * s, z, 1.4 * s, 0.4, 1.6 * s, 4, '#e8507a')); break;
    case 'flower': { const col = pk(P.flower, v); out.push(cyl(x, y, z, 0.25, 0.1, 1.6, 3, '#4f9a45')); out.push(cyl(x, y + 1.4, z, 0.9, 0.2, 0.7, 5, col)); if (v > 0.5) out.push(cyl(x + 1.6, y, z + 0.8, 0.2, 0.1, 1.2, 3, '#4f9a45')), out.push(cyl(x + 1.6, y + 1.0, z + 0.8, 0.7, 0.2, 0.6, 5, pk(P.flower, (v * 3) % 1))); break; }
    case 'tuft': { const col = pk(o.red || o.t === 'dtuft' ? P.dtuft : P.tuft, v); for (let k = 0; k < 3; k++) out.push(cyl(x + (k - 1) * 0.9, y - 0.3, z + (k % 2) * 0.8, 0.5, 0.05, 2.6 * s + k * 0.4, 3, col, k)); break; }
    case 'cabin': {
      out.push(box(0, y - 1, 0, 28, 13, 22, '#b8855c')); out.push(box(0, y + 2, 0, 28.6, 0.7, 22.6, '#9a6c46')); out.push(box(0, y + 6, 0, 28.6, 0.7, 22.6, '#9a6c46'));
      out.push(gable(0, y + 12, 0, 28, 22, 8, '#8a3b2b', 0, 2.2));
      out.push(box(9, y + 12, -4, 3.4, 12, 3.4, '#8f8680')); out.push(box(-1, y - 1, 11.4, 5.4, 10, 0.8, '#5a3a24')); out.push(box(-1, y - 1, 11.8, 3.8, 8.6, 0.5, '#6b4630'));
      out.push(box(9, y + 3, 11.2, 5, 5, 0.6, '#9fd0ee')); out.push(box(-12, y + 3, 11.2, 4, 5, 0.6, '#9fd0ee')); out.push(box(14.2, y + 3, 0, 0.6, 5, 5, '#9fd0ee'));
      out.push(box(0, y - 1, 15.5, 16, 1, 7, '#8a6a46')); out.push(box(-7.2, y, 18.5, 0.8, 7, 0.8, '#7a5a3a')); out.push(box(5.2, y, 18.5, 0.8, 7, 0.8, '#7a5a3a'));
      out.push(box(19, y - 1, -2, 6, 2, 2.4, '#7a5030')); out.push(box(19, y + 1, -2, 6, 2, 2.4, '#8a6038'));
      break;
    }
    case 'mailbox': out.push(box(x, y - 1, z, 0.5, 4.2, 0.5, '#6b4a32')); out.push(box(x, y + 3, z, 1.6, 1.4, 2.4, '#d0432b')); break;
    case 'hangar': out.push(box(x, y - 1, z, 30, 13, 34, '#cdd3dc')); out.push(gable(x, y + 12, z, 30, 34, 7, '#9aa4b2', 0, 1.2)); out.push(box(x, y - 1, z + 17.2, 24, 11, 0.6, '#3a4252')); break;
    case 'dock': for (let k = 0; k < 7; k++) { out.push(box(x - k * 3.2, 0.2, z, 3, 0.7, 7.5, '#9a7a52')); } for (let k = 0; k < 4; k++) for (const sg of [-1, 1]) out.push(box(x - k * 6.4, -4, z + sg * 3.4, 0.8, 6, 0.8, '#6b4a32')); break;
    case 'farm': {
      const c = Math.cos(yaw), si = Math.sin(yaw), T = (a, b) => [x + a * c - b * si, z + a * si + b * c];
      let p = T(0, 0); out.push(box(p[0], y - 1, p[1], 26, 16, 18, '#b83a2c', yaw)); out.push(gable(p[0], y + 15, p[1], 26, 18, 9, '#6e5648', yaw, 1.5));
      p = T(24, 2); out.push(cyl(p[0], y - 1, p[1], 6, 6, 30, 8, '#c9ced6')); out.push(cyl(p[0], y + 29, p[1], 6.6, 0.5, 6, 8, '#7a828e'));
      p = T(-30, 14); out.push(box(p[0], y - 1, p[1], 14, 8, 11, '#d9c9a8', yaw)); out.push(gable(p[0], y + 7, p[1], 14, 11, 5, '#8a3b2b', yaw, 1.2));
      for (let k = 0; k < 6; k++) { p = T(-10 + k * 8, 34); out.push(box(p[0], y - 1, p[1], 0.8, 4.4, 0.8, '#8a6a46')); }
      break;
    }
    case 'windmill': { out.push(cyl(x, y - 1, z, 9, 5, 34, 8, '#d9d2c4')); out.push(cyl(x, y + 33, z, 6.6, 0.5, 8, 8, '#8a3b2b')); const a = v * 5, cx = x + Math.sin(yaw) * 7, cz = z + Math.cos(yaw) * 7; for (let k = 0; k < 4; k++) { const t = a + k * Math.PI / 2; out.push(strut([cx, y + 30, cz], [cx + Math.cos(t) * Math.cos(yaw) * 20, y + 30 + Math.sin(t) * 20, cz - Math.cos(t) * Math.sin(yaw) * 20], 1.8, '#f2efe6')); } break; }
    case 'tent': { out.push(gable(x, y - 0.5, z, 9, 8, 7, v > 0.5 ? '#e0a526' : '#3a8a9a', yaw, 0)); out.push(cyl(x + 11, y - 1, z + 3, 2.4, 1.6, 1.4, 6, '#4a4a50')); out.push(cyl(x + 11, y + 0.4, z + 3, 1.4, 0.1, 3.2, 5, '#ff8a3c')); out.push(box(x - 8, y - 1, z + 8, 4, 1.4, 1.2, '#7a5a3a')); break; }
    case 'tower': { for (const [a, b] of [[-4, -4], [4, -4], [4, 4], [-4, 4]]) out.push(strut([x + a * 1.4, y - 1, z + b * 1.4], [x + a * 0.8, y + 36, z + b * 0.8], 1.6, '#7a5a3a')); out.push(box(x, y + 36, z, 12, 1.2, 12, '#8a6a46')); out.push(box(x, y + 37, z, 10, 6, 10, '#a07a52')); out.push(gable(x, y + 43, z, 10, 10, 5, '#8a3b2b', 0, 1.6)); break; }
    case 'hut': out.push(cyl(x, y - 1, z, 9, 8.4, 9, 8, '#c8a06a')); out.push(cyl(x, y + 8, z, 12, 0.5, 8, 8, '#a8863e')); out.push(box(x + Math.sin(yaw) * 8.4, y - 1, z + Math.cos(yaw) * 8.4, 3, 6, 1, '#5a3a24')); break;
    case 'cave': { // a big rocky mouth in the hillside, facing downhill, with a dark opening
      const cy = Math.cos(yaw), sy = Math.sin(yaw), T = (a, b) => [x + a * cy + b * sy, z - a * sy + b * cy], ang = -yaw, rk = ['#7a776f', '#6a6760', '#8a867e', '#5f5c56'];
      let p = T(0, -20); out.push(cyl(p[0], y - 8, p[1], 46, 16, 44, 9, rk[0], v));
      p = T(-34, -2); out.push(cyl(p[0], y - 6, p[1], 22, 7, 30, 7, rk[1], 0.6)); p = T(34, -2); out.push(cyl(p[0], y - 6, p[1], 24, 7, 34, 7, rk[2], 1.3));
      p = T(-16, 2); out.push(cyl(p[0], y - 3, p[1], 10, 6, 30, 7, rk[3], 0.2)); p = T(16, 2); out.push(cyl(p[0], y - 3, p[1], 10, 6, 30, 7, rk[1], 0.9));
      p = T(0, 8); out.push(box(p[0], y + 24, p[1], 40, 9, 14, rk[2], ang));
      p = T(0, 5); out.push(box(p[0], y - 1, p[1], 22, 24, 6, '#06060a', ang));
      for (let k = 0; k < 7; k++) { const a = -1.2 + k * 0.4, d = 22 + (k % 3) * 6; p = T(Math.sin(a) * d, 12 + Math.cos(a) * d * 0.7); out.push(cyl(p[0], y - 2, p[1], 3 + (k % 3) * 1.4, 1.6, 3.5 + (k % 2) * 2, 6, rk[k % 4], k)); }
      break; }
    case 'ruin': for (let k = 0; k < 6; k++) { const a = k * 1.05 + v * 4; out.push(cyl(x + Math.cos(a) * 14, y - 1, z + Math.sin(a) * 14, 2.2, 2, 8 + (k % 3) * 5, 6, '#c9bfa2')); if (k % 2) out.push(box(x + Math.cos(a) * 14, y + 8 + (k % 3) * 5, z + Math.sin(a) * 14, 7, 1.6, 3, '#bdb392')); } out.push(box(x, y - 1, z, 12, 1.4, 12, '#b9af92')); break;
    case 'pyramid': out.push(pyramid(x, y - 2, z, 95, 92, yaw, '#d9b66a', '#cfa95f', '#e8c97c')); break;
    case 'igloo': out.push(cyl(x, y - 1, z, 10, 5, 6, 10, '#eef5f9')); out.push(cyl(x, y + 5, z, 5.2, 1.6, 3.6, 10, '#f6fafc')); out.push(box(x + Math.sin(yaw) * 10, y - 1, z + Math.cos(yaw) * 10, 5, 4.6, 6, '#e4eef3', yaw)); break;
    case 'lighthouse': out.push(cyl(x, y - 2, z, 7, 4.4, 30, 8, '#f4f1e6')); out.push(cyl(x, y + 10, z, 5.8, 5.2, 7, 8, '#d0432b')); out.push(cyl(x, y + 22, z, 5.0, 4.5, 7, 8, '#d0432b')); out.push(cyl(x, y + 28, z, 6.8, 6.8, 1.2, 8, '#3a4252')); out.push(cyl(x, y + 29, z, 3.4, 3.4, 4, 8, '#ffe9a0')); out.push(cyl(x, y + 33, z, 4.6, 0.3, 4, 8, '#d0432b')); break;
  }
  return out;
}
// A cheap stand-in for things a long way off: one cone or block.
function buildLow(o) {
  const { x, y, z, s } = o, v = o.v;
  switch (o.t) {
    case 'pine': case 'spine': return [cyl(x, y - 1, z, 8 * s, 0.4, 28 * s, 5, o.snow || o.t === 'spine' ? '#cfe0e0' : pk(P.pine, v))];
    case 'oak': return [cyl(x, y - 1, z, 11 * s, 5 * s, 24 * s, 5, pk(P.oak, v))];
    case 'jtree': return [cyl(x, y - 1, z, 18 * s, 6 * s, 42 * s, 5, pk(P.jtree, v))];
    case 'palm': return [cyl(x, y - 1, z, 12 * s, 1 * s, 28 * s, 5, '#4aaa4a')];
    case 'acacia': return [cyl(x, y - 1, z, 15 * s, 9 * s, 18 * s, 5, pk(P.acacia, v))];
    case 'cactus': return [cyl(x, y - 1, z, 2.4 * s, 1.8 * s, 14 * s, 4, '#4a8f4a')];
    default: return null;
  }
}
const DEC = (c, o, w) => { c.fillStyle = o.col; c.beginPath(); let ok = true; const pts = []; for (const [px, pz] of o.pts) { const p = toView(o.x + px, o.y, o.z + pz, [0, 0, 0]); if (p[2] < NEAR) { ok = false; break; } pts.push(p); } if (!ok) return; fillView(c, pts, o.col); };
// A building is several solids (walls, roof, door, windows). Drawn in a fixed order, the door on the far side would be painted over the near wall,
// so they are drawn far to near from where the camera is now.
// Draw a group of solids back to front. Sorting by centre distance alone goes wrong for big slabs, long walls and stacked tiers,
// so first look for a face plane that separates each pair as seen from the camera, and order by that; centre distance only breaks ties.
function drawSorted(c, sols) {
  const n = sols.length, d2 = sols.map(s => (s.x - cam.x) ** 2 + (s.y - cam.y) ** 2 + (s.z - cam.z) ** 2);
  if (n < 2 || n > 140) { const k = sols.map((s, i) => ({ s, d: d2[i] })).sort((a, b) => b.d - a.d); for (const q of k) drawSolid(c, q.s); return; }
  for (const s of sols) if (!s.vts) { const set = new Map(); for (const f of s.faces) for (const v of f.v) set.set(v.join(','), v); s.vts = [...set.values()]; for (const f of s.faces) f.d = f.n[0] * f.c[0] + f.n[1] * f.c[1] + f.n[2] * f.c[2]; }
  const out = sols.map(s => s.faces.filter(f => f.n[0] * cam.x + f.n[1] * cam.y + f.n[2] * cam.z - f.d > 0.05)); // faces turned toward the camera
  const behind = (a, b) => { for (const f of out[b]) { let ok = true; for (const v of sols[a].vts) if (f.n[0] * v[0] + f.n[1] * v[1] + f.n[2] * v[2] - f.d > 0.05) { ok = false; break; } if (ok) return true; } return false; }; // is a wholly behind a face of b?
  const after = Array.from({ length: n }, () => []), need = new Array(n).fill(0);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { if (behind(i, j)) { after[i].push(j); need[j]++; } else if (behind(j, i)) { after[j].push(i); need[i]++; } }
  const done = new Array(n).fill(false); let left = n;
  while (left) {
    let best = -1; for (let i = 0; i < n; i++) if (!done[i] && need[i] === 0 && (best < 0 || d2[i] > d2[best])) best = i;
    if (best < 0) for (let i = 0; i < n; i++) if (!done[i] && (best < 0 || d2[i] > d2[best])) best = i; // a cycle: fall back to distance
    done[best] = true; left--; drawSolid(c, sols[best]); for (const j of after[best]) need[j]--;
  }
}
// How far scenery is drawn. From a plane it reaches farther the higher you are, so the land below does not look bare.
const REACH = { far: 2300, lo: 1400 };
export function drawObject(c, o, dist) {
  if (dist < 9 && !o.lm && o.t !== 'cabin' && o.t !== 'hangar' && o.t !== 'dock' && o.t !== 'cave' && o.t !== 'prebuilt' && o.t !== 'decal') return; // too close to the camera to draw sensibly
  if (o.t === 'decal') { if (dist < 520) DEC(c, o); return; }
  const big = o.lm || o.t === 'cabin' || o.t === 'hangar' || o.t === 'dock' || o.t === 'cave' || o.t === 'prebuilt';
  const full = big ? Math.max(2600, REACH.far) : o.t === 'jtree' || o.t === 'oak' || o.t === 'pine' || o.t === 'spine' || o.t === 'palm' || o.t === 'acacia' ? 520 : o.t === 'rock' || o.t === 'cactus' ? 460 : o.t === 'bush' ? 340 : o.t === 'flower' || o.t === 'tuft' ? 260 : 0;
  if (dist < full) { o.sol ??= build(o); if (big || o.sol.length > 5) drawSorted(c, o.sol); else for (const s of o.sol) drawSolid(c, s); return; }
  if (dist > REACH.far) return;
  if (big) return;
  if (dist > 2300 && o.H < 16) return; // far out, only the taller things are worth drawing
  const lo = o.lo === undefined ? (o.lo = buildLow(o)) : o.lo;
  if (lo && dist < REACH.lo) { for (const s of lo) drawSolid(c, s); return; }
  if (lo || o.H > 12) { // a flat triangle, far away
    const top = toView(o.x, o.y + o.H, o.z, [0, 0, 0]), bot = toView(o.x, o.y, o.z, [0, 0, 0]);
    if (top[2] < NEAR || bot[2] < NEAR) return;
    const hw = Math.max(1, o.H * 0.28 * (o.t === 'oak' || o.t === 'acacia' || o.t === 'jtree' ? 1.1 : 0.6));
    const col = o.t === 'pine' || o.t === 'spine' ? (o.snow ? '#cfe0e0' : '#2c6a43') : o.t === 'cactus' ? '#4a8f4a' : o.t === 'acacia' ? '#a9b04a' : o.t === 'jtree' ? '#2a8a3a' : '#4f9a47';
    fillView(c, [[bot[0] - hw, bot[1], bot[2]], [bot[0] + hw, bot[1], bot[2]], [top[0], top[1], top[2]]], fogged(hex(col), dist));
  }
}

// ---------------------------------------------------------------- The terrain: a clipmap of five rings of cells.
const STEPS = [24, 48, 96, 192, 384], NH = 12, LEVELS = STEPS.length;
const order = (c, lo, hi) => { const a = []; for (let i = lo; i < c; i++) a.push(i); for (let i = hi; i > c; i--) a.push(i); a.push(c); return a; };
const WATER_SHALLOW = hex('#5fd0d8'), WATER_MID = hex('#2f8fd0'), WATER_DEEP = hex('#173f7a'), ICE = hex('#d3ebf5');
const vcache = new Map(), ccache = new Map();
// The drawn-terrain caches belong to one world: clear them when travelling to another (the Moon, Mars or home).
export const resetTerrainCache = () => { vcache.clear(); ccache.clear(); };
const vkey = (k, i, j) => k * 4e9 + (i + 50000) * 100000 + (j + 50000);
const lightOf = (p, q, r) => {
  const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
  let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; n = n.map(t => t / l); if (n[1] < 0) n = n.map(t => -t);
  return 0.6 + 0.5 * Math.max(0, n[0] * 0.45 + n[1] * 0.8 + n[2] * 0.35);
};
export const fogLevel = () => 0;

// Draw the ground and everything standing on it. `ents` are things that move (vehicles, the boy): { x, z, draw(c) }.
export function drawLand(c, w, t, ents) {
  const alt = cam.y - Math.max(w.height(cam.x, cam.z), 0), extra = clamp(alt * 1.4, 0, 1500); REACH.far = 2300 + extra; REACH.lo = 1400 + extra * 0.6;
  const frame = ++w.frame, buckets = new Map(), rad = REACH.far;
  const ci = STEPS.map(s => Math.floor(cam.x / s)), cj = STEPS.map(s => Math.floor(cam.z / s));
  const level = (x, z) => { for (let k = 0; k < LEVELS; k++) { const s = STEPS[k]; if (x >= (ci[k] - NH) * s && x < (ci[k] + NH) * s && z >= (cj[k] - NH) * s && z < (cj[k] + NH) * s) return k; } return -1; };
  const put = (o, dist) => {
    // Ground cells nearer the camera are drawn later, so a big thing must be filed under the nearest cell it touches or they paint over it.
    const r = o.isEnt ? Math.max(o.r ?? 6, 17) : (o.fr ?? o.cr ?? 0), px = o.x + clamp(cam.x - o.x, -r, r), pz = o.z + clamp(cam.z - o.z, -r, r); // things standing on painted bays are filed at least as near as the paint, so they are drawn after it
    const k = level(px, pz); if (k < 0) return;
    const s = STEPS[k], key = vkey(k, Math.floor(px / s), Math.floor(pz / s)); let b = buckets.get(key); if (!b) buckets.set(key, b = []); o.d2 = dist * dist; o.dist = dist; b.push(o);
  };
  // How far sideways things can be and still show: the wider the screen, the wider the view.
  const HF = Math.max(1.5, W / 2 / 330 + 0.12);
  // Gather scenery in front of the camera.
  const i0 = Math.floor((cam.x - rad) / CELL), i1 = Math.floor((cam.x + rad) / CELL), j0 = Math.floor((cam.z - rad) / CELL), j1 = Math.floor((cam.z + rad) / CELL);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    const px = (i + 0.5) * CELL, pz = (j + 0.5) * CELL, dx = px - cam.x, dz = pz - cam.z, fz = dx * cam.fx + dz * cam.fz;
    if (fz < -90 || fz > rad + 60) continue;
    const lat = Math.abs(dx * cam.rx + dz * cam.rz); if (lat > fz * HF + 130) continue;
    for (const o of w.cell(i, j)) { const ox = o.x - cam.x, oz = o.z - cam.z, d = Math.hypot(ox, oz); if (d > rad) continue; put(o, d); }
  }
  for (const e of ents) { const d = Math.hypot(e.x - cam.x, e.z - cam.z); e.isEnt = true; put(e, d); }
  const getV = (k, i, j) => {
    const key = vkey(k, i, j); let v = vcache.get(key);
    if (!v) { const s = STEPS[k], x = i * s, z = j * s, h = (w.heightR ?? w.height)(x, z); v = { x, z, h, y: h < 0 ? 0 : h, vv: [0, 0, 0], f: 0 }; vcache.set(key, v); if (vcache.size > 90000) vcache.clear(); }
    if (v.f !== frame) { if (v.h < 0) { const d = -v.h; v.y = waveH(v.x, v.z, t) * (0.55 + 0.45 * sm(8, 40, d)) * (0.7 + 2.4 * w.storm) * sm(0, 5, d) * (k >= 3 ? 0.15 : k === 2 ? 0.4 : 1); } toView(v.x, v.y, v.z, v.vv); v.f = frame; }
    return v;
  };
  const wave = (x, z) => 1 + 0.05 * Math.sin(t * 1.7 + x * 0.045 + z * 0.037) + 0.03 * Math.sin(t * 2.6 - x * 0.03 + z * 0.06);
  for (let k = LEVELS - 1; k >= 0; k--) {
    const s = STEPS[k], c0 = ci[k], r0 = cj[k];
    let hx0 = 0, hx1 = 0, hz0 = 0, hz1 = 0;
    if (k) { const sp = STEPS[k - 1]; hx0 = (ci[k - 1] - NH) * sp; hx1 = (ci[k - 1] + NH) * sp; hz0 = (cj[k - 1] - NH) * sp; hz1 = (cj[k - 1] + NH) * sp; }
    for (const i of order(c0, c0 - NH, c0 + NH - 1)) for (const j of order(r0, r0 - NH, r0 + NH - 1)) {
      const x0 = i * s, z0 = j * s;
      if (k && x0 >= hx0 && x0 + s <= hx1 && z0 >= hz0 && z0 + s <= hz1) continue;
      const mx = x0 + s / 2, mz = z0 + s / 2, dx = mx - cam.x, dz = mz - cam.z, fz = dx * cam.fx + dz * cam.fz;
      if (fz < -s * 2.2 || fz > cam.far + s) continue;
      const lat = Math.abs(dx * cam.rx + dz * cam.rz); if (lat > Math.max(fz, 0) * HF + s * 2.2 + 120) continue;
      const a = getV(k, i, j), b = getV(k, i + 1, j), cc = getV(k, i, j + 1), d = getV(k, i + 1, j + 1), dist = Math.hypot(dx, dz);
      const ckey = vkey(k, i, j); let ci2 = ccache.get(ckey);
      if (!ci2) {
        const hm = (a.h + b.h + cc.h + d.h) / 4, [tt] = w.clim(mx, mz), lk = (p, q, r) => lightOf([p.x, p.y, p.z], [q.x, q.y, q.z], [r.x, r.y, r.z]);
        const sl = Math.max(Math.abs(a.h - b.h), Math.abs(a.h - cc.h), Math.abs(d.h - b.h), Math.abs(d.h - cc.h)) / s;
        const ta = (a.h + b.h + cc.h) / 3, tb = (d.h + b.h + cc.h) / 3;
        const soft = w.opts.planet ? (k >= 1 ? 0.5 : 0.75) : 1, sA = 1 + (lk(a, b, cc) - 1) * soft, sB = 1 + (lk(d, cc, b) - 1) * soft;
        ci2 = { sa: sA, sb: sB, ca: w.groundColor(x0 + s * 0.3, z0 + s * 0.3, ta, sl), cb: w.groundColor(x0 + s * 0.7, z0 + s * 0.7, tb, sl), wa: (a.h < 0) + (b.h < 0) + (cc.h < 0), wb: (d.h < 0) + (b.h < 0) + (cc.h < 0), ice: tt < 0.22, hm, mixed: Math.min(a.h, b.h, cc.h, d.h) < 0 && Math.max(a.h, b.h, cc.h, d.h) > 0 };
        ccache.set(ckey, ci2); if (ccache.size > 70000) ccache.clear();
      }
      const wvh = waveH(mx, mz, t), wv = 1 + 0.07 * wvh * (1 + w.storm * 1.5), crest = w.storm * 0.22 * sm(0.45, 1.0, wvh);
      const waterCol = depth => { let col = depth < 0 ? WATER_SHALLOW : mixc(WATER_SHALLOW, WATER_MID, sm(0, 12, depth)); col = mixc(col, WATER_DEEP, sm(14, 70, depth)); if (ci2.ice) col = mixc(col, ICE, 0.85); return col; };
      if (ci2.wa === 3 && ci2.wb === 3) { const col = waterCol(-ci2.hm); fillView(c, [a.vv, b.vv, d.vv, cc.vv], fogged([Math.min(255, col[0] * wv + crest * 255), Math.min(255, col[1] * wv + crest * 255), Math.min(255, col[2] * wv + crest * 255)], dist), true); }
      else {
        const foam = (ci2.mixed ? 0.1 : 0) + crest;
        if (ci2.wa >= 2) { const col = waterCol(2); fillView(c, [a.vv, b.vv, cc.vv], fogged([Math.min(255, col[0] * wv + foam * 255), Math.min(255, col[1] * wv + foam * 255), Math.min(255, col[2] * wv + foam * 255)], dist), true); }
        else fillView(c, [a.vv, b.vv, cc.vv], fogged([ci2.ca[0] * ci2.sa, ci2.ca[1] * ci2.sa, ci2.ca[2] * ci2.sa], dist), true);
        if (ci2.wb >= 2) { const col = waterCol(2); fillView(c, [d.vv, cc.vv, b.vv], fogged([Math.min(255, col[0] * wv + foam * 255), Math.min(255, col[1] * wv + foam * 255), Math.min(255, col[2] * wv + foam * 255)], dist), true); }
        else fillView(c, [d.vv, cc.vv, b.vv], fogged([ci2.cb[0] * ci2.sb, ci2.cb[1] * ci2.sb, ci2.cb[2] * ci2.sb], dist), true);
      }
      if (w.decalsIn && k <= 2) {
        const dl = w.decalsIn(x0, z0, x0 + s, z0 + s);
        if (dl.length) {
          const sp = screenPoly([a.vv, b.vv, d.vv, cc.vv]);
          if (sp) { let mx2 = 0, my2 = 0; for (const q of sp) { mx2 += q[0]; my2 += q[1]; } mx2 /= sp.length; my2 /= sp.length;
            c.save(); c.beginPath(); sp.forEach((q, n) => { const dx2 = q[0] - mx2, dy2 = q[1] - my2, l = Math.hypot(dx2, dy2) || 1, x = q[0] + dx2 / l * 0.8, y = q[1] + dy2 / l * 0.8; n ? c.lineTo(x, y) : c.moveTo(x, y); }); c.closePath(); c.clip();
            for (const sh of dl) fillView(c, sh.pts.map(q => toView(q[0], sh.y, q[1], [0, 0, 0])), fogged(sh.col, dist), false);
            c.restore(); }
        }
      }
      const bk = buckets.get(ckey);
      if (bk) { if (bk.length > 1) bk.sort((p, q) => (p.t === 'decal' ? 0 : 1) - (q.t === 'decal' ? 0 : 1) || q.d2 - p.d2); for (const o of bk) { if (o.isEnt) o.draw(c); else drawObject(c, o, o.dist); } }
    }
  }
}
export { project };
