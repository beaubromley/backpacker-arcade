// Animals for Miles: deer, bears and squirrels on the ground, birds circling in the sky. Each biome has its own. The bodies are
// built once from a few shapes and then posed every frame: legs swing, necks dip to graze, wings flap.
import { SP, CF, chain, DETAIL } from './miles-models.js';

export const NAME = { deer: 'Deer', bear: 'Bear', polar: 'Polar bear', squirrel: 'Squirrel', monkey: 'Monkey', rabbit: 'Rabbit', goat: 'Mountain goat', camel: 'Camel', zebra: 'Zebra', giraffe: 'Giraffe', fox: 'Fox',
  songbird: 'Songbird', parrot: 'Parrot', gull: 'Seagull', eagle: 'Eagle', vulture: 'Vulture', bat: 'Bat' };
export const KINDS = Object.keys(NAME);

// How they live: walking speed, how close you can get before they run (0 = never), and size.
const LIFE = { deer: { walk: 5, flee: 70, run: 26 }, bear: { walk: 4, flee: 0, run: 0 }, polar: { walk: 4, flee: 0, run: 0 }, squirrel: { walk: 4, flee: 34, run: 20 }, monkey: { walk: 4, flee: 30, run: 20 }, rabbit: { walk: 5, flee: 46, run: 28 },
  goat: { walk: 4, flee: 50, run: 22 }, camel: { walk: 4, flee: 50, run: 18 }, zebra: { walk: 5, flee: 60, run: 30 }, giraffe: { walk: 4, flee: 60, run: 22 }, fox: { walk: 5, flee: 44, run: 26 } };
export const lifeOf = k => LIFE[k];

// What lives where, with weights. Birds are separate: flocks that circle overhead.
const GROUND = {
  meadow: { deer: 2, rabbit: 3, squirrel: 2 }, plains: { deer: 3, rabbit: 2, goat: 0.5 }, forest: { deer: 3, bear: 1.6, squirrel: 3, rabbit: 1 }, jungle: { monkey: 4, deer: 0.6 },
  savanna: { zebra: 4, giraffe: 3, deer: 1 }, desert: { camel: 2.5, fox: 1.5, rabbit: 1 }, beach: { rabbit: 1, fox: 0.5 }, tundra: { polar: 2, fox: 3 }, mountains: { goat: 4, bear: 0.8 },
};
const BIRDS = { meadow: 'songbird', plains: 'eagle', forest: 'songbird', jungle: 'parrot', savanna: 'vulture', desert: 'vulture', beach: 'gull', tundra: 'gull', mountains: 'eagle' };

// ---- Shapes.
const low = fn => { const o = DETAIL.v; DETAIL.v = 0.78; try { return fn(); } finally { DETAIL.v = o; } };
const quad = s => low(() => {
  const { c, c2 = c, bx, by, bz, legH, legW, neck, nw, hr, k = 1 } = s, bodyY = legH + by * 0.78, topY = legH + by * 1.25, nz = bz * 0.74, dark = '#2a2a2e', hoof = '#2a2622';
  const body = [SP(0, bodyY, 0, bx, by, bz, c, 7, 4), SP(0, bodyY - by * 0.35, 0, bx * 0.92, by * 0.6, bz * 0.86, c2, 6, 3)];
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => ({ sx, sz, parts: [CF(sx * bx * 0.6, 0.1, sz * bz * 0.62, legW * 0.75, legW * 0.75, legW, legW, legH + by * 0.5, 5, c), SP(sx * bx * 0.6, 0.2, sz * bz * 0.62 + legW * 0.3, legW * 0.9, 0.22, legW * 1.1, hoof, 5, 3)], hy: legH + by * 0.35, hz: sz * bz * 0.62 }));
  if (s.tail) body.push(SP(0, bodyY + by * 0.3, -bz - s.tail[0] * 0.3, s.tail[1], s.tail[1] * 1.3, s.tail[0], s.tail[2] ?? c, 5, 3));
  if (s.hump) body.push(SP(0, topY + by * 0.35, -bz * 0.1, bx * 0.78, by * 0.6, bz * 0.3, c, 6, 3));
  if (s.stripes) for (let i = 0; i < 6; i++) body.push(SP(0, bodyY, (i - 2.5) * bz * 0.36, bx * 1.04, by * 1.03, bz * 0.07, dark, 6, 3));
  if (s.spots) for (let i = 0; i < 12; i++) { const side = i % 2 ? 1 : -1, z = ((i * 37) % 11 / 11 - 0.5) * bz * 1.5, y = bodyY + ((i * 53) % 7 / 7 - 0.3) * by; body.push(SP(side * bx * 0.96, y, z, 0.16 * bx, 0.5 * by * 0.5, 0.5 * by * 0.5, '#8a5a2a', 5, 3)); }
  const nz0 = nz, ny0 = topY - by * 0.25, headTop = ny0 + neck, hz = nz0;
  const head = [CF(0, ny0, nz0, nw * 1.2, nw * 1.2, nw, nw, neck, 6, c),
    SP(0, headTop + hr * 0.1, hz + hr * 0.8, hr * 0.8, hr * 0.78, hr * 1.1, c, 6, 4), SP(0, headTop - hr * 0.1, hz + hr * 1.9, hr * 0.46, hr * 0.42, hr * 0.8, s.snout ?? c2, 5, 3),
    SP(-hr * 0.55, headTop + hr * 0.3, hz + hr * 1.3, hr * 0.14, hr * 0.17, hr * 0.14, dark, 4, 3), SP(hr * 0.55, headTop + hr * 0.3, hz + hr * 1.3, hr * 0.14, hr * 0.17, hr * 0.14, dark, 4, 3), SP(0, headTop - hr * 0.1, hz + hr * 2.65, hr * 0.17, hr * 0.14, hr * 0.14, dark, 4, 3)];
  const ear = s.ears;
  if (ear) for (const sd of [-1, 1]) head.push(SP(sd * hr * 0.55, headTop + hr * (ear === 'long' ? 1.3 : 0.85), hz + hr * 0.3, hr * (ear === 'long' ? 0.18 : 0.3), hr * (ear === 'long' ? 0.95 : 0.34), hr * 0.14, ear === 'point' ? c : c2, 4, 3));
  if (s.antlers) for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) head.push(SP(sd * (hr * 0.5 + i * hr * 0.22), headTop + hr * (0.9 + i * 0.5), hz + hr * 0.2 - (i % 2) * hr * 0.3, hr * 0.1, hr * 0.42, hr * 0.1, '#d9c8a0', 4, 3));
  if (s.horns) for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) head.push(SP(sd * hr * 0.4, headTop + hr * (0.8 + i * 0.28), hz + hr * 0.2 - i * hr * 0.36, hr * 0.1, hr * 0.26, hr * 0.14, '#3a3028', 4, 3));
  if (s.mane) head.push(SP(0, ny0 + neck * 0.5, nz0 - nw * 1.1, nw * 0.35, neck * 0.55, nw * 0.4, dark, 4, 3));
  if (s.spots) for (let i = 0; i < 6; i++) head.push(SP((i % 2 ? 1 : -1) * nw * 1.05, ny0 + neck * (0.15 + i * 0.14), nz0, nw * 0.3, nw * 0.5, nw * 0.5, '#8a5a2a', 4, 3));
  return { body, legs, head, ny0, nz0, headTop, hz, k, cy: bodyY, bx, top: topY + neck + hr * 2, neckAng: s.neckAng ?? 0.55, tailUp: !!s.tailUp };
});
const SPEC = {
  deer: { c: '#a9743f', c2: '#ecd8b0', bx: 1.2, by: 1.3, bz: 2.8, legH: 3.4, legW: 0.3, neck: 2.2, nw: 0.5, hr: 0.7, ears: 'point', antlers: true, tail: [0.7, 0.35, '#f2e8d4'], neckAng: 0.6 },
  bear: { c: '#4f3524', c2: '#6a4a34', bx: 2.0, by: 2.1, bz: 3.1, legH: 1.5, legW: 0.85, neck: 0.8, nw: 1.2, hr: 1.2, ears: 'round', snout: '#8a6a4a', neckAng: 0.2, tail: [0.4, 0.5] },
  polar: { c: '#f2f5f7', c2: '#e2e8ec', bx: 2.1, by: 2.1, bz: 3.3, legH: 1.5, legW: 0.9, neck: 0.9, nw: 1.2, hr: 1.15, ears: 'round', snout: '#d6dce0', neckAng: 0.2, tail: [0.4, 0.5] },
  squirrel: { c: '#a0653a', c2: '#e8d4b0', bx: 0.42, by: 0.45, bz: 0.9, legH: 0.45, legW: 0.12, neck: 0.3, nw: 0.25, hr: 0.38, ears: 'point', neckAng: 0.5, tail: [1.6, 0.4, '#b9784a'] },
  monkey: { c: '#6b4a2a', c2: '#c9a47a', bx: 0.8, by: 0.9, bz: 1.4, legH: 1.2, legW: 0.28, neck: 0.5, nw: 0.4, hr: 0.6, ears: 'round', snout: '#d8b894', neckAng: 0.3, tail: [2.4, 0.2, '#5a3d22'] },
  rabbit: { c: '#cfc3b0', c2: '#f4efe4', bx: 0.55, by: 0.6, bz: 1.0, legH: 0.4, legW: 0.14, neck: 0.25, nw: 0.3, hr: 0.4, ears: 'long', neckAng: 0.4, tail: [0.3, 0.3, '#ffffff'] },
  goat: { c: '#efece4', c2: '#ffffff', bx: 0.9, by: 1.0, bz: 1.9, legH: 1.9, legW: 0.22, neck: 1.1, nw: 0.4, hr: 0.5, ears: 'point', horns: true, neckAng: 0.55, tail: [0.4, 0.2] },
  camel: { c: '#c9a468', c2: '#dcc18a', bx: 1.35, by: 1.5, bz: 3.0, legH: 4.2, legW: 0.38, neck: 3.2, nw: 0.55, hr: 0.8, ears: 'round', hump: true, neckAng: 0.55, tail: [0.8, 0.3] },
  zebra: { c: '#f2f2f2', c2: '#fafafa', bx: 1.15, by: 1.35, bz: 2.7, legH: 3.2, legW: 0.3, neck: 1.9, nw: 0.5, hr: 0.7, ears: 'point', stripes: true, mane: true, neckAng: 0.55, tail: [1.2, 0.2, '#2a2a2e'] },
  giraffe: { c: '#e0b050', c2: '#efd08a', bx: 1.2, by: 1.5, bz: 2.4, legH: 5.8, legW: 0.34, neck: 6.2, nw: 0.5, hr: 0.6, ears: 'point', spots: true, neckAng: 0.18, tail: [1.2, 0.18, '#8a5a2a'] },
  fox: { c: '#f1f4f6', c2: '#ffffff', bx: 0.65, by: 0.7, bz: 1.5, legH: 1.0, legW: 0.17, neck: 0.5, nw: 0.38, hr: 0.5, ears: 'point', neckAng: 0.45, tail: [2.0, 0.55, '#ffffff'] },
};
const GCOL = { fox: { desert: '#d99a52' } };
const TPL = {};
const tpl = kind => TPL[kind] ??= quad(SPEC[kind === 'monkey' ? 'monkey' : kind]);
const ang = (a, b, t) => a + (b - a) * t;

// A walking animal at one moment. o: { ph: stride, mv: 0..1 how fast, graze: 0..1, t, biome }
export const heightOf = kind => tpl(kind).top;
export function animalParts(kind, o = {}) {
  const T = tpl(kind), k = T.k, ph = o.ph ?? 0, mv = o.mv ?? 0, slp = o.slp ?? 0, bob = (mv > 0.05 ? Math.abs(Math.sin(ph)) * 0.08 * (SPEC[kind].legH + 1) * mv : 0) + slp * (T.bx - T.cy), ps = [];
  // Asleep: rolled over onto one side, legs a little folded, head resting.
  const lie = slp > 0.01 ? [['z', 0, T.cy, slp * 1.5]] : [];
  const sc = kind === 'monkey' ? 1 : 1;
  ps.push(...chain(T.body, lie, k * sc, bob));
  for (const L of T.legs) { const swing = Math.sin(ph + (L.sx * L.sz > 0 ? 0 : Math.PI)) * 0.75 * mv; ps.push(...chain(L.parts, [['x', L.hy, L.hz, swing + slp * 0.6 * L.sz], ...lie], k * sc, bob)); }
  const dip = Math.max((o.graze ?? 0) * 0.85, slp * 0.7), th = T.neckAng + dip + Math.sin((o.t ?? 0) * 1.3 + ph) * 0.03;
  ps.push(...chain(T.head, [['x', T.headTop, T.hz, -th * 0.7 - dip * 0.1], ['x', T.ny0, T.nz0, th], ...lie], k * sc, bob));
  if (o.biome && GCOL[kind]?.[o.biome]) { const col = GCOL[kind][o.biome]; for (const p of ps) if (p.color === '#f1f4f6' || p.color === '#ffffff') p.color = col; }
  return ps;
}

// ---- Birds.
const BCOL = { songbird: ['#4a7fc9', '#f2d24b', '#355f9a', '#e8a02c', 0.9], parrot: ['#d0302a', '#2f9a4a', '#2f7fd6', '#e8a02c', 1.1], gull: ['#f4f4f4', '#f4f4f4', '#cfd4da', '#e8a02c', 1.3], eagle: ['#6a4a2a', '#f4f4f4', '#4a321c', '#e8c02c', 1.9],
  vulture: ['#3a3028', '#c9867a', '#2a2018', '#d9d0b0', 1.8], bat: ['#2a2430', '#2a2430', '#1e1a24', '#2a2430', 0.9] };
const BT = {};
const birdTpl = sp => BT[sp] ??= low(() => {
  const [c, c2, wc, bc, size] = BCOL[sp], bat = sp === 'bat';
  const body = [SP(0, 0, 0, 0.6, 0.5, 1.1, c, 6, 3), SP(0, 0.3, 1.1, 0.4, 0.4, 0.4, c2, 5, 3), SP(0, 0.22, 1.6, 0.12, 0.1, 0.3, bc, 4, 3), SP(0, 0, -1.4, 0.5, 0.1, 0.9, wc, 5, 3)];
  const wing = sd => [SP(sd * (bat ? 1.1 : 1.4), 0, 0, bat ? 1.2 : 1.5, 0.1, bat ? 0.8 : 0.65, wc, 6, 3), SP(sd * 0.5, 0, 0.1, 0.6, 0.14, 0.7, c, 5, 3)];
  return { body, wl: wing(-1), wr: wing(1), size };
});
export function birdParts(sp, flap = 0) {
  const T = birdTpl(sp), k = T.size, f = Math.sin(flap) * 0.7;
  return [...chain(T.body, [], k, 0), ...chain(T.wl, [['z', 0, 0, -f]], k, 0), ...chain(T.wr, [['z', 0, 0, f]], k, 0)];
}

// ---- Where they are. Ground animals live in 420 foot squares, bird flocks in 700 foot squares.
const ih = (a, b, s) => { let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(s, 2246822519)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const AV = 420, BV = 700;
const pickW = (table, roll) => { let tot = 0; for (const k in table) tot += table[k]; let acc = 0; for (const k in table) { acc += table[k] / tot; if (roll < acc) return k; } return null; };
export function animalsIn(w, I, J) {
  const out = [], S = w.S * 53 + 9, r = k => ih(I, J, S + k * 17);
  const x = I * AV + 40 + r(1) * (AV - 80), z = J * AV + 40 + r(2) * (AV - 80), h = w.height(x, z);
  if (r(0) > 0.8 || h < 3 || w.slopeAt(x, z) > 0.55 || Math.hypot(x, z) < 90) return out;
  const biome = w.biomeAt(x, z, h), table = GROUND[biome]; if (!table) return out;
  const kind = pickW(table, r(3)); if (!kind) return out;
  const herd = ['deer', 'zebra', 'goat', 'giraffe', 'camel'].includes(kind) ? 1 + Math.floor(r(4) * 3) : 1;
  for (let n = 0; n < herd; n++) {
    const px = x + (r(10 + n) - 0.5) * 40, pz = z + (r(20 + n) - 0.5) * 40, py = w.height(px, pz); if (py < 2.5) continue;
    out.push({ id: `a${I}_${J}_${n}`, sq: `${I},${J}`, kind, biome, x: px, z: pz, y: py, yaw: r(30 + n) * 6.283, tx: px, tz: pz, state: 'idle', until: 1 + r(40 + n) * 4, ph: r(50 + n) * 6, mv: 0, graze: 0, sp: 0 });
  }
  return out;
}
export function flocksIn(w, I, J) {
  const out = [], S = w.S * 41 + 5, r = k => ih(I, J, S + k * 19);
  const cx = I * BV + r(1) * BV, cz = J * BV + r(2) * BV, h = w.height(cx, cz);
  if (r(0) > 0.62) return out;
  const biome = w.biomeAt(cx, cz, Math.max(h, 3)), sp = BIRDS[h < 0 ? 'beach' : biome] ?? 'songbird', n = 2 + Math.floor(r(3) * 4), alt = Math.max(h, 0) + 70 + r(4) * 90, cr = 70 + r(5) * 90, dir = r(6) > 0.5 ? 1 : -1;
  for (let i = 0; i < n; i++) out.push({ id: `f${I}_${J}_${i}`, sq: `b${I},${J}`, kind: sp, fly: true, cx, cz, cr: cr * (0.85 + 0.3 * r(10 + i)), alt: alt + (r(20 + i) - 0.5) * 24, a: r(30 + i) * 6.283 + i * 0.35, w: dir * (0.16 + r(7) * 0.1), ph: r(40 + i) * 6, x: cx, z: cz, y: alt, yaw: 0 });
  return out;
}

// ---- Behaviour, one animal for one frame. `me` is where Miles is (or null); `water(x, z)` says whether a spot is too wet to walk on.
export function stepAnimal(a, dt, t, me, w) {
  if (a.fly) { a.a += a.w * dt; a.x = a.cx + Math.cos(a.a) * a.cr; a.z = a.cz + Math.sin(a.a) * a.cr; a.y = a.alt + Math.sin(t * 0.5 + a.ph) * 4; a.yaw = Math.atan2(-Math.sin(a.a) * a.w, Math.cos(a.a) * a.w); a.ph += dt * (a.kind === 'eagle' || a.kind === 'vulture' ? 3 : 11); return; }
  if (a.state === 'sleep') { a.slp = Math.min(1, (a.slp ?? 0) + dt * 1.1); a.mv += (0 - a.mv) * Math.min(1, 8 * dt); a.graze = 0; if (t > a.until) { a.state = 'idle'; a.until = t + 2; } a.y = Math.max(w.height(a.x, a.z), 0); return; }
  if (a.slp > 0) a.slp = Math.max(0, a.slp - dt * 1.3);
  const L = LIFE[a.kind], dx = me ? me.x - a.x : 1e9, dz = me ? me.z - a.z : 1e9, real = Math.hypot(dx, dz) || 1, d = real - (me?.boost ?? 0);
  if (L.flee && d < L.flee && a.state !== 'flee' && a.slp <= 0.01) { a.state = 'flee'; a.until = t + 2.2 + Math.random() * 1.5; a.tx = a.x - dx / real * 160; a.tz = a.z - dz / real * 160; }
  if (a.state === 'idle') { a.mv += (0 - a.mv) * Math.min(1, 6 * dt); a.graze += ((a.until % 6 < 4 ? 1 : 0) - a.graze) * Math.min(1, 2 * dt); if (t > a.until) { a.state = 'walk'; a.until = t + 3 + Math.random() * 5; const ang = Math.random() * 6.283, dd = 20 + Math.random() * 50; a.tx = a.x + Math.cos(ang) * dd; a.tz = a.z + Math.sin(ang) * dd; } }
  else { a.graze += (0 - a.graze) * Math.min(1, 6 * dt); const run = a.state === 'flee', sp = run ? L.run : L.walk, bx = a.tx - a.x, bz = a.tz - a.z, bd = Math.hypot(bx, bz);
    if (bd < 3 || t > a.until) { a.state = 'idle'; a.until = t + 2 + Math.random() * 6; }
    else { const want = Math.atan2(bx, bz); let dy = want - a.yaw; while (dy > Math.PI) dy -= 6.283; while (dy < -Math.PI) dy += 6.283; a.yaw += dy * Math.min(1, 6 * dt);
      const nx = a.x + Math.sin(a.yaw) * sp * dt, nz = a.z + Math.cos(a.yaw) * sp * dt, nh = w.height(nx, nz);
      if (nh < 1.5 || Math.abs(nh - a.y) > 3 * sp * dt + 0.4) { a.state = 'idle'; a.until = t + 1; } else { a.x = nx; a.z = nz; }
      a.mv += ((run ? 1.25 : 0.7) - a.mv) * Math.min(1, 6 * dt); a.ph += sp * dt * (run ? 0.9 : 1.1); } }
  a.y = Math.max(w.height(a.x, a.z), 0);
}
