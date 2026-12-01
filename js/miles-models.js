// The things you ride in Miles, and Miles himself. Each model is a list of convex parts in local coordinates
// (x right, y up, z forward), flat-shaded and moved into the world each frame. Parts are drawn far to near.
import { cam, solid, drawSolid, strut, hex, LIGHT, fillView, toView } from './mini3d.js';
import { xform } from './mesh.js';

const boxF = (x0, y0, z0, x1, y1, z1) => {
  const v = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]];
  return [[v[0], v[1], v[2], v[3]], [v[4], v[5], v[6], v[7]], [v[0], v[1], v[5], v[4]], [v[1], v[2], v[6], v[5]], [v[2], v[3], v[7], v[6]], [v[3], v[0], v[4], v[7]]];
};
const B = (cx, y0, cz, w, h, d, color) => ({ color, f: boxF(cx - w / 2, y0, cz - d / 2, cx + w / 2, y0 + h, cz + d / 2) });
// A frustum standing on its base: bottom w0 x d0, top w1 x d1 shifted forward by tz.
const L = (cx, y0, cz, w0, d0, w1, d1, h, color, tz = 0) => {
  const v = [[cx - w0 / 2, y0, cz - d0 / 2], [cx + w0 / 2, y0, cz - d0 / 2], [cx + w0 / 2, y0, cz + d0 / 2], [cx - w0 / 2, y0, cz + d0 / 2],
    [cx - w1 / 2, y0 + h, cz + tz - d1 / 2], [cx + w1 / 2, y0 + h, cz + tz - d1 / 2], [cx + w1 / 2, y0 + h, cz + tz + d1 / 2], [cx - w1 / 2, y0 + h, cz + tz + d1 / 2]];
  return { color, f: [[v[0], v[1], v[2], v[3]], [v[4], v[5], v[6], v[7]], [v[0], v[1], v[5], v[4]], [v[1], v[2], v[6], v[5]], [v[2], v[3], v[7], v[6]], [v[3], v[0], v[4], v[7]]] };
};
// A frustum lying along z: cross-section w0 x h0 at z0 growing to w1 x h1 at z1, centred at (cx, cy).
const ZL = (cx, cy, z0, w0, h0, z1, w1, h1, color) => {
  const v = [[cx - w0 / 2, cy - h0 / 2, z0], [cx + w0 / 2, cy - h0 / 2, z0], [cx + w0 / 2, cy + h0 / 2, z0], [cx - w0 / 2, cy + h0 / 2, z0],
    [cx - w1 / 2, cy - h1 / 2, z1], [cx + w1 / 2, cy - h1 / 2, z1], [cx + w1 / 2, cy + h1 / 2, z1], [cx - w1 / 2, cy + h1 / 2, z1]];
  return { color, f: [[v[0], v[1], v[2], v[3]], [v[4], v[5], v[6], v[7]], [v[0], v[1], v[5], v[4]], [v[1], v[2], v[6], v[5]], [v[2], v[3], v[7], v[6]], [v[3], v[0], v[4], v[7]]] };
};
// A cylinder (or cone) along an axis, from -len/2 to +len/2, with radius r at the start and r2 at the end.
const C = (axis, cx, cy, cz, r, len, sides, color, a0 = 0, r2 = r) => {
  const A = [], Bq = [];
  for (let i = 0; i < sides; i++) {
    const a = a0 + i * 2 * Math.PI / sides, co = Math.cos(a), si = Math.sin(a);
    const mk = (rad, off) => axis === 'y' ? [cx + co * rad, cy + off, cz + si * rad] : axis === 'x' ? [cx + off, cy + co * rad, cz + si * rad] : [cx + co * rad, cy + si * rad, cz + off];
    A.push(mk(r, -len / 2)); Bq.push(mk(r2, len / 2));
  }
  const f = []; for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; f.push([A[i], A[j], Bq[j], Bq[i]]); }
  f.push(A.slice()); f.push(Bq.slice()); return { color, f };
};
// A vertical prism over a convex outline (x, z pairs).
const X = (pts, y0, y1, color) => {
  const lo = pts.map(([x, z]) => [x, y0, z]), hi = pts.map(([x, z]) => [x, y1, z]), f = [];
  for (let i = 0; i < pts.length; i++) { const j = (i + 1) % pts.length; f.push([lo[i], lo[j], hi[j], hi[i]]); }
  f.push(lo, hi); return { color, f };
};
const S = (a, b, w, color) => ({ color, f: strut(a, b, w, '#000000').faces.map(q => q.v) });
// Turn a part about a vertical axis through (cx, cz), about x through (cy, cz), or about z through (cx, cy).
const mapP = (p, fn) => ({ color: p.color, bias: p.bias, f: p.f.map(face => face.map(fn)) });
const rotY = (p, cx, cz, a) => { if (!a) return p; const c = Math.cos(a), s = Math.sin(a); return mapP(p, ([x, y, z]) => [cx + (x - cx) * c + (z - cz) * s, y, cz - (x - cx) * s + (z - cz) * c]); };
const rotX = (p, cy, cz, a) => { if (!a) return p; const c = Math.cos(a), s = Math.sin(a); return mapP(p, ([x, y, z]) => [x, cy + (y - cy) * c - (z - cz) * s, cz + (y - cy) * s + (z - cz) * c]); };
const rotZ = (p, cx, cy, a) => { if (!a) return p; const c = Math.cos(a), s = Math.sin(a); return mapP(p, ([x, y, z]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c, z]); };
const shift = (ps, dx, dy, dz) => ps.map(p => mapP(p, ([x, y, z]) => [x + dx, y + dy, z + dz]));

const SKIN = '#f0c09a', SHIRT = '#2f7fd6', PANTS = '#3b4a6b', HAIR = '#5a3a22', CAP = '#d0432b', PACK = '#e0a526', SHOE = '#2a2f3d', GLASS = '#9fd0ee', DARK = '#2b2f38', TIRE = '#1f2227', RIM = '#c9d1dd';

const SK2 = '#c98d62', TAN = '#e8b088';
const HOOD = '#2a6f86', HOOD2 = '#1f5568', HOODL = '#3f8aa3', DRAW = '#eef0f2', JEAN = '#4f7fb0', JEAN2 = '#3f6a98', FRAY = '#a9c4e0', STITCH = '#c9d9ec', BLOND = '#e6bf5e', BLOND2 = '#f6dc8c', BLOND3 = '#c99f45', CANVAS = '#d0262c', CANVAS2 = '#a81c22', RUBBER = '#f4f1e6', BLACKSTRIPE = '#22262e', LACE = '#ffffff', BRACE = '#e8a02c', BRACE2 = '#35a7b5';

// Rounded shapes, so Miles is not a stack of boxes. An ellipsoid (centre, three radii) and a frustum with an oval cross-section.
export const DETAIL = { v: 1.5 };
export const SP = (cx, cy, cz, rx, ry, rz, color, seg = 8, ring = 5) => {
  seg = Math.max(5, Math.round(seg * DETAIL.v)); ring = Math.max(3, Math.round(ring * DETAIL.v));
  const P = [], f = [];
  for (let j = 0; j <= ring; j++) { const v = Math.PI * j / ring, y = Math.cos(v), r = Math.sin(v), row = []; for (let i = 0; i < seg; i++) { const u = 2 * Math.PI * i / seg; row.push([cx + Math.cos(u) * r * rx, cy + y * ry, cz + Math.sin(u) * r * rz]); } P.push(row); }
  for (let i = 0; i < seg; i++) { const k = (i + 1) % seg; f.push([P[0][0], P[1][k], P[1][i]]); f.push([P[ring - 1][i], P[ring - 1][k], P[ring][0]]); }
  for (let j = 1; j < ring - 1; j++) for (let i = 0; i < seg; i++) { const k = (i + 1) % seg; f.push([P[j][i], P[j][k], P[j + 1][k], P[j + 1][i]]); }
  return { color, f };
};
export const CF = (cx, y0, cz, rx0, rz0, rx1, rz1, h, sides, color, a0 = 0) => {
  sides = Math.max(6, Math.round(sides * DETAIL.v));
  const lo = [], hi = [], f = [];
  for (let i = 0; i < sides; i++) { const a = a0 + i * 2 * Math.PI / sides, c = Math.cos(a), s = Math.sin(a); lo.push([cx + c * rx0, y0, cz + s * rz0]); hi.push([cx + c * rx1, y0 + h, cz + s * rz1]); }
  for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; f.push([lo[i], lo[j], hi[j], hi[i]]); }
  f.push(lo.slice(), hi.slice()); return { color, f };
};
// Apply a chain of rotations ('x' about a (y, z) pivot, 'y' about an (x, z) pivot) and then a scale and lift to every vertex in one pass.
export const chain = (parts, ops, k, dy) => {
  const o = ops.filter(q => q[3]).map(q => [q[0], q[1], q[2], Math.cos(q[3]), Math.sin(q[3])]);
  return parts.map(p => ({ color: p.color, bias: p.bias, f: p.f.map(face => face.map(v => {
    let x = v[0], y = v[1], z = v[2];
    for (const [ax, p1, p2, c, s] of o) {
      if (ax === 'x') { const yy = y - p1, zz = z - p2; y = p1 + yy * c - zz * s; z = p2 + yy * s + zz * c; }
      else if (ax === 'z') { const xx = x - p1, yy = y - p2; x = p1 + xx * c - yy * s; y = p2 + xx * s + yy * c; }
      else { const xx = x - p1, zz = z - p2; x = p1 + xx * c + zz * s; z = p2 - xx * s + zz * c; }
    }
    return [x * k, y * k + dy, z * k];
  })) }));
};

const H = 3.6, KN = 2.05, hy = H + 3.0;
// Everything that does not change from pose to pose is built once. Short blond hair, a short-sleeve hoodie, jean shorts, red high-tops.
const TPL = {};
// A space suit: the same Miles, recoloured white, with a round helmet, a gold visor and a life-support backpack.
let SUIT = false; export const setSuit = on => { SUIT = !!on; };
const SUITMAP = { '#2a6f86': '#eceff4', '#1f5568': '#cfd5de', '#3f8aa3': '#f6f8fb', '#4f7fb0': '#dde2ea', '#3f6a98': '#c9d0da', '#a9c4e0': '#aab2bf', '#c9d9ec': '#c9d0da', '#e8b088': '#eceff4', '#c98d62': '#eceff4', '#eef0f2': '#aab2bf', '#d0262c': '#8a909c', '#a81c22': '#7a808c' };
function suited(T) {
  const rc = ps => ps.map(p => ({ ...p, color: SUITMAP[p.color] ?? p.color }));
  const hy2 = 6.6, helmet = [SP(0, hy2 + 0.12, 0.05, 1.32, 1.34, 1.3, '#eef1f6', 12, 6), SP(0, hy2 + 0.05, 0.78, 0.98, 0.8, 0.7, '#d9b24c', 10, 5), SP(0.34, hy2 + 0.3, 1.34, 0.2, 0.12, 0.06, '#fff3c4', 5, 3), CF(0, hy2 - 0.9, 0, 1.2, 1.2, 1.2, 1.2, 0.5, 12, '#cfd5de')];
  const pack = [SP(0, 4.7, -1.12, 0.98, 1.25, 0.55, '#e4e8ee', 8, 4), CF(-0.5, 3.0, -1.15, 0.26, 0.26, 0.26, 0.26, 1.3, 8, '#9aa3b2'), CF(0.5, 3.0, -1.15, 0.26, 0.26, 0.26, 0.26, 1.3, 8, '#9aa3b2'), SP(0, 4.5, 0.86, 0.5, 0.3, 0.12, '#7a8494', 6, 3)];
  return { tors: [...rc(T.tors), ...pack], head: [...rc(T.head), ...helmet], arms: T.arms.map(a => ({ shoulder: rc(a.shoulder), upper: rc(a.upper), lower: rc(a.lower) })), legs: T.legs.map(l => ({ thigh: rc(l.thigh), shin: rc(l.shin) })) };
}
function template(smirk, suit = false) {
  if (suit) return (TPL[smirk + 's'] ??= suited(template(smirk)));
  if (TPL[smirk]) return TPL[smirk];
  const tors = [
    CF(0, H - 0.45, 0, 1.0, 0.64, 1.02, 0.66, 0.62, 10, JEAN),
    CF(0, H + 0.0, 0, 1.12, 0.72, 1.16, 0.74, 0.34, 10, HOOD2), CF(0, H + 0.3, 0, 1.12, 0.72, 1.34, 0.8, 1.4, 10, HOOD), CF(0, H + 1.7, 0, 1.34, 0.8, 1.04, 0.66, 0.46, 10, HOOD), SP(0, H + 1.98, 0, 1.0, 0.26, 0.6, HOOD, 10, 4), SP(-0.78, H + 1.9, 0, 0.78, 0.3, 0.6, HOOD, 8, 3), SP(0.78, H + 1.9, 0, 0.78, 0.3, 0.6, HOOD, 8, 3),
    SP(0, H + 0.5, 0.78, 0.82, 0.34, 0.14, HOOD2, 8, 3),
    CF(0, H + 2.15, 0.04, 0.38, 0.38, 0.34, 0.34, 0.5, 8, TAN),
    SP(0, H + 2.1, -0.5, 1.0, 0.56, 0.6, HOOD, 10, 5), SP(0, H + 2.12, -0.16, 0.86, 0.32, 0.34, HOODL, 8, 4),
    CF(-0.3, H + 0.55, 0.84, 0.045, 0.045, 0.04, 0.04, 1.3, 5, DRAW), CF(0.3, H + 0.5, 0.84, 0.045, 0.045, 0.04, 0.04, 1.3, 5, DRAW), SP(-0.3, H + 0.55, 0.84, 0.07, 0.08, 0.06, DRAW, 5, 3), SP(0.3, H + 0.5, 0.84, 0.07, 0.08, 0.06, DRAW, 5, 3),
  ];
  // The head. The hair is short: about two or three inches, swept to one side, with a few tousled tufts.
  const tuft = (x, y, z, tx, tz, r, len, col) => rotX(rotZ(SP(x, y + len * 0.5, z, r, len * 0.5, r * 0.9, col, 5, 3), x, y, tz), y, z, tx);
  const head = [
    SP(0, hy, 0.05, 0.84, 0.9, 0.86, TAN, 11, 6), SP(0, hy - 0.46, 0.25, 0.58, 0.52, 0.58, TAN, 9, 4),
    SP(-0.3, hy - 0.04, 0.8, 0.18, 0.19, 0.06, '#fbfbf8', 7, 4), SP(-0.3, hy - 0.05, 0.855, 0.11, 0.13, 0.03, '#3a7bb0', 7, 3), SP(-0.3, hy - 0.05, 0.875, 0.06, 0.07, 0.02, '#10151c', 5, 3), SP(-0.27, hy + 0.0, 0.89, 0.022, 0.022, 0.012, '#ffffff', 4, 2), SP(-0.3, hy + 0.1, 0.835, 0.16, 0.035, 0.05, '#a8683f', 6, 3), SP(-0.3, hy + 0.27, 0.8, 0.2, 0.045, 0.07, '#b48a3c', 6, 3), SP(0.3, hy - 0.04, 0.8, 0.18, 0.19, 0.06, '#fbfbf8', 7, 4), SP(0.3, hy - 0.05, 0.855, 0.11, 0.13, 0.03, '#3a7bb0', 7, 3), SP(0.3, hy - 0.05, 0.875, 0.06, 0.07, 0.02, '#10151c', 5, 3), SP(0.32999999999999996, hy + 0.0, 0.89, 0.022, 0.022, 0.012, '#ffffff', 4, 2), SP(0.3, hy + 0.1, 0.835, 0.16, 0.035, 0.05, '#a8683f', 6, 3), SP(0.3, hy + 0.27, 0.8, 0.2, 0.045, 0.07, '#b48a3c', 6, 3),

    SP(0, hy - 0.18, 0.86, 0.09, 0.11, 0.1, SK2, 6, 4), SP(0, hy - 0.52, 0.8, smirk ? 0.3 : 0.22, smirk ? 0.1 : 0.05, 0.09, smirk ? '#6e211c' : '#9a4036', 7, 4), ...(smirk ? [SP(0, hy - 0.47, 0.86, 0.2, 0.03, 0.04, '#ffffff', 6, 3)] : []), SP(-0.5, hy - 0.2, 0.68, 0.16, 0.1, 0.08, '#e0907a', 5, 3), SP(0.52, hy - 0.22, 0.68, 0.16, 0.1, 0.08, '#e0907a', 5, 3),
    SP(-0.84, hy - 0.04, 0, 0.12, 0.26, 0.2, SK2, 5, 4), SP(0.84, hy - 0.04, 0, 0.12, 0.26, 0.2, SK2, 5, 4),
    // short hair: a snug crown, a swept fringe, short sideburns and a little flick at the nape
    SP(0, hy + 0.2, -0.1, 0.93, 0.76, 0.9, BLOND, 11, 6), SP(0, hy + 0.46, 0.2, 0.86, 0.42, 0.8, BLOND2, 9, 4),
    rotZ(SP(0.2, hy + 0.54, 0.62, 0.68, 0.2, 0.4, BLOND, 7, 3), 0.2, hy + 0.54, -0.26), SP(-0.5, hy + 0.46, 0.55, 0.34, 0.17, 0.28, BLOND2, 5, 3), SP(0.64, hy + 0.3, 0.58, 0.28, 0.17, 0.24, BLOND3, 5, 3),
    SP(-0.8, hy + 0.0, 0.16, 0.1, 0.26, 0.3, BLOND, 5, 3), SP(0.8, hy + 0.0, 0.16, 0.1, 0.26, 0.3, BLOND2, 5, 3), SP(0, hy - 0.1, -0.8, 0.7, 0.2, 0.2, BLOND3, 7, 3),
    tuft(0, hy + 0.68, -0.1, -0.5, 0.05, 0.22, 0.42, BLOND2), tuft(0.4, hy + 0.6, 0.05, -0.35, -0.4, 0.2, 0.36, BLOND), tuft(-0.4, hy + 0.6, 0.0, -0.4, 0.42, 0.2, 0.38, BLOND2), tuft(0.1, hy + 0.7, 0.4, 0.1, -0.3, 0.2, 0.34, BLOND), tuft(-0.62, hy + 0.3, -0.2, -0.3, 0.65, 0.16, 0.3, BLOND3),
  ];
  // A slightly bigger head reads friendlier and more cartoon than a tiny one.
  const HS = 1.16, nk = hy - 0.8; for (const p of head) p.f = p.f.map(face => face.map(v => [v[0] * HS, nk + (v[1] - nk) * HS, v[2] * HS]));
  const arm = (sd) => {
    const sx = sd * 1.48, sy = H + 1.7, ey = sy - 1.9;
    return {
      shoulder: [SP(sx, sy - 0.05, 0, 0.46, 0.44, 0.44, HOOD, 8, 4)],
      upper: [CF(sx, sy - 1.0, 0, 0.42, 0.42, 0.48, 0.46, 1.0, 8, HOOD), CF(sx, sy - 1.08, 0, 0.54, 0.54, 0.54, 0.54, 0.14, 8, HOOD2), CF(sx, sy - 1.8, 0, 0.37, 0.37, 0.42, 0.42, 0.8, 8, TAN), SP(sx, ey, 0, 0.37, 0.35, 0.37, TAN, 7, 4)],
      lower: [CF(sx, ey - 1.15, 0, 0.26, 0.26, 0.36, 0.36, 1.2, 8, TAN), CF(sx, ey - 1.18, 0, 0.33, 0.33, 0.33, 0.33, 0.1, 8, sd > 0 ? BRACE : BRACE2), CF(sx, ey - 1.3, 0, 0.32, 0.32, 0.32, 0.32, 0.09, 8, sd > 0 ? BRACE2 : BRACE), SP(sx, ey - 1.52, 0.05, 0.32, 0.4, 0.3, TAN, 7, 4), SP(sx - sd * 0.17, ey - 1.38, 0.28, 0.12, 0.19, 0.12, TAN, 5, 3)],
    };
  };
  const leg = (sd) => {
    const x = sd * 0.72;
    return {
      thigh: [SP(x, H - 0.2, 0, 0.66, 0.6, 0.66, JEAN, 8, 4), CF(x, H - 1.65, 0, 0.62, 0.62, 0.7, 0.7, 1.6, 10, JEAN), CF(x, H - 1.72, 0, 0.67, 0.67, 0.67, 0.67, 0.18, 10, FRAY), CF(x, KN + 0.05, 0, 0.45, 0.45, 0.56, 0.56, 0.35, 8, TAN), SP(x, KN, 0, 0.44, 0.44, 0.44, TAN, 7, 4)],
      shin: [CF(x, 1.35, 0, 0.35, 0.35, 0.44, 0.44, 0.7, 8, TAN), CF(x, 1.22, 0, 0.4, 0.4, 0.4, 0.4, 0.28, 8, '#ffffff'),
        CF(x, 0.4, 0, 0.42, 0.42, 0.46, 0.46, 0.85, 9, CANVAS), CF(x, 1.12, 0, 0.5, 0.5, 0.5, 0.5, 0.12, 9, RUBBER), SP(x, 1.0, 0.0, 0.14, 0.14, 0.04, BLACKSTRIPE, 5, 3),
        SP(x, 0.42, 0.54, 0.54, 0.38, 1.0, CANVAS, 9, 4), SP(x, 0.36, 1.28, 0.5, 0.3, 0.4, RUBBER, 7, 4), SP(x, 0.42, -0.06, 0.5, 0.4, 0.5, CANVAS2, 7, 4), SP(x, 0.1, 0.38, 0.62, 0.16, 1.32, RUBBER, 9, 3), SP(x, 0.22, 0.38, 0.63, 0.04, 1.3, BLACKSTRIPE, 9, 3),
        SP(x, 0.72, 0.52, 0.22, 0.12, 0.5, LACE, 5, 3), SP(x, 0.96, 0.38, 0.2, 0.1, 0.1, LACE, 5, 3), SP(x, 0.78, 0.38, 0.2, 0.1, 0.1, LACE, 5, 3)],
    };
  };
  return (TPL[smirk] = { tors, head, arms: [arm(-1), arm(1)], legs: [leg(-1), leg(1)] });
}

// Miles: a cool, adventurous kid. Articulated (hip, knee, shoulder, elbow) so a run looks like a run.
// a: { ph: stride phase, sp: 0..1.3 how fast he moves, sprint: 0..1, sit, pedal, reach (hands forward), wave, lean, nolegs, swim, air, crouch, t: time }
export function boyParts(a = {}) {
  const t = a.t ?? 0, sp = a.sp ?? 0, spr = a.sprint ?? 0, ph = a.ph ?? 0, sit = a.sit, ps = [];
  const bl = !!a.belly, sk = !!a.skate, pu = a.push ?? 0, still = sp < 0.08 && !sit && !a.air && !a.swim && !a.crouch && !sk && !bl;
  const bob = still ? Math.sin(t * 2.2) * 0.04 : sit ? 0 : Math.abs(Math.sin(ph)) * (0.1 + 0.28 * sp) - 0.08 * sp, lean = a.lean ?? (a.crouch ? 0.32 : sit ? 0.1 : (still ? 0 : 0.05 + sp * 0.2 + spr * 0.24)), twist = sk ? -0.5 : still ? 0 : Math.sin(ph) * 0.15 * Math.min(1, sp);
  const smirk = !!(a.air || spr > 0.4), T = template(smirk, a.suit ?? SUIT), lookY = sk ? -0.55 : still ? Math.sin(t * 0.7) * 0.5 : 0;
  const k = 0.78, dy = (sit ? 2.6 - H * k : 0) + bob * k - (a.crouch ? 0.45 * k : 0) - (sk ? (0.95 + 0.14 * pu) * k : 0);
  const body = [['x', H, 0, lean], ['y', 0, 0, twist]];
  ps.push(...chain(T.tors, body, k, dy), ...chain(T.head, [['x', hy, 0, -lean * 0.8 + (a.air ? -0.25 : 0) + (bl ? -1.0 : 0)], ['y', 0, 0, lookY], ...body], k, dy));
  for (const sd of [-1, 1]) {
    const phi = ph + (sd > 0 ? 0 : Math.PI), swing = Math.sin(phi), A = T.arms[sd > 0 ? 1 : 0], L = T.legs[sd > 0 ? 1 : 0];
    // arms
    let b1 = still ? -0.06 + Math.sin(t * 2.2 + sd) * 0.04 : swing * (0.35 + 0.95 * sp + 0.3 * spr), b2 = -(0.18 + 0.5 * sp + 0.85 * Math.min(1, sp) * (0.6 + 0.4 * spr));
    if (a.reach) { b1 = -1.1; b2 = a.crouch ? -0.1 : -0.25; } else if (sit) { b1 = -0.9; b2 = -0.5; }
    if (a.air) { b1 = -2.5 + sd * 0.3; b2 = -0.3; }
    if (a.swim) { b1 = -1.6 + Math.sin(ph + (sd > 0 ? 0 : Math.PI)) * 1.5; b2 = -0.5; }
    if (a.wave && sd > 0) { b1 = -2.7; b2 = -0.5 + Math.sin(t * 9) * 0.5; }
    if (sk) { b1 = -0.25 + sd * 0.3 * pu; b2 = -0.55; }
    if (bl) { b1 = -0.45 + Math.sin(t * 7 + sd) * 0.08; b2 = -0.7; }
    const sy = H + 1.7, ey = sy - 1.9, sx = sd * 1.48;
    // Relaxed arms hang a little away from the body with a soft bend at the elbow; the swing takes over as he speeds up.
    const free = !(a.reach || sit || a.air || a.swim || a.wave), abd = bl ? sd * (1.25 + Math.sin(t * 6 + sd) * 0.05) : sk ? sd * (sd > 0 ? 0.95 - 0.3 * pu : 0.95) : free ? sd * (0.13 + 0.04 * Math.min(1, sp)) : 0;
    if (free && sp < 0.5) b2 = Math.min(b2, -0.34 + sp * 0.3);
    ps.push(...chain(A.shoulder, body, k, dy), ...chain(A.upper, [['x', sy, 0, b1], ['z', sx, sy, abd], ...body], k, dy), ...chain(A.lower, [['x', ey, 0, b2], ['x', sy, 0, b1], ['z', sx, sy, abd], ...body], k, dy));
    // legs
    if (!a.nolegs && !a.swim) {
      let a1 = -Math.sin(phi) * (0.2 + 0.85 * Math.min(1.2, sp) + 0.3 * spr), a2 = (0.12 + 0.95 * Math.min(1.2, sp)) * (0.5 - 0.5 * Math.sin(phi + 0.6)) * 1.5;
      if (still) { a1 = 0; a2 = 0; }
      if (sit) { a1 = -1.5 + (a.pedal ? Math.sin(phi) * 0.45 : 0); a2 = 1.5 - (a.pedal ? Math.sin(phi) * 0.3 : 0); }
      if (a.air) { a1 = sd > 0 ? -1.0 : -0.4; a2 = sd > 0 ? 1.3 : 0.6; }
      if (a.crouch) { a1 = -0.62 - sd * 0.06; a2 = 1.18; }
      // Standing sideways on a skateboard: feet apart along the board, knees bent; now and then the back foot kicks off the ground.
      const back = sd > 0; let abl = 0;
      if (sk) { a1 = -0.5 + (back ? 0.6 * pu : 0); a2 = 1.0 - (back ? 0.85 * pu : 0); abl = sd * ((back ? 0.62 + 0.55 * pu : 0.5)); }
      if (bl) { a1 = 0.3 + Math.sin(t * 8 + sd) * 0.06; a2 = 0.55; abl = sd * 0.42; }
      const hx = sd * 0.72, z = sk || bl ? [['z', hx, H, abl]] : [];
      ps.push(...chain(L.thigh, [['x', H, 0, a1], ...z], k, dy), ...chain(L.shin, [['x', KN, 0, a2], ['x', H, 0, a1], ...z], k, dy));
    }
  }
  return ps;
}

const wheel = (axis, x, y, z, r, len, spin, steer = 0, tire = TIRE) => {
  const hub = (off) => { const p = C(axis, x + (axis === 'x' ? off : 0), y, z + (axis === 'z' ? off : 0), r * 0.58, 0.07, 8, RIM, spin); p.bias = -40; return p; };
  const w = [C(axis, x, y, z, r, len, 10, tire, spin), hub(len / 2 + 0.05), hub(-len / 2 - 0.05)];
  return steer ? w.map(p => { const q = rotY(p, x, z, steer); q.bias = p.bias; return q; }) : w;
};

// a: { spin, steer, ph, rider, color, t }
export function vehicleParts(type, a = {}) {
  if (SPACE_TYPES.has(type)) return spaceParts(type, a);
  const col = a.color ?? '#d0432b', steer = a.steer ?? 0, spin = a.spin ?? 0, rider = a.rider;
  const ps = [];
  if (type === 'bike') {
    const head = [0, 3.5, 1.5];
    const front = [...wheel('x', 0, 1.7, 2.5, 1.7, 0.4, spin), S([0, 3.6, 1.5], [0, 1.7, 2.5], 0.28, '#9aa4b2'), B(0, 3.8, 1.5, 2.3, 0.22, 0.3, DARK), B(-1.1, 3.6, 1.5, 0.3, 0.7, 0.35, '#e0a526'), B(1.1, 3.6, 1.5, 0.3, 0.7, 0.35, '#e0a526')].map(p => rotY(p, 0, 1.5, steer * 0.5));
    ps.push(...front, ...wheel('x', 0, 1.7, -2.4, 1.7, 0.4, spin));
    ps.push(S([0, 1.8, -2.4], [0, 3.4, -1.0], 0.3, col), S([0, 3.4, -1.0], head, 0.3, col), S([0, 1.9, -0.2], head, 0.3, col), S([0, 1.9, -0.2], [0, 1.8, -2.4], 0.26, col), S([0, 1.9, -0.2], [0, 3.4, -1.0], 0.26, col), B(0, 3.5, -1.4, 0.7, 0.3, 1.3, DARK));
    ps.push(B(-0.6, 1.5, -0.2, 0.18, 0.18, 1.0, DARK), B(0.6, 1.5, -0.2, 0.18, 0.18, 1.0, DARK));
    if (rider) ps.push(...shift(boyParts({ sit: true, pedal: true, ph: a.ph ?? 0, lean: 0.5 }), 0, 0.85, -1.0));
  } else if (type === 'jeep') {
    // A lifted jeep: big tyres, a body raised on springs and shocks, flared arches and a spare mounted on the back.
    const lift = 2.0, body = [];
    body.push(B(0, 1.2, 0, 5.6, 0.9, 13.5, DARK), L(0, 2.0, -0.6, 6.4, 11.6, 6.2, 11.2, 1.7, col), L(0, 2.9, 4.9, 6.0, 5.2, 5.6, 4.8, 0.9, col), B(0, 2.0, 7.35, 5.0, 1.6, 0.4, DARK), B(-2.0, 2.7, 7.4, 1.1, 1.0, 0.35, '#fff2a0'), B(2.0, 2.7, 7.4, 1.1, 1.0, 0.35, '#fff2a0'));
    body.push(B(0, 1.5, 7.6, 6.4, 0.6, 0.8, '#9aa4b2'), B(0, 1.6, -7.1, 6.4, 0.6, 0.8, '#9aa4b2'), B(0, 2.8, -6.6, 6.2, 1.6, 0.4, col), B(-1.4, 3.6, -0.2, 1.8, 0.5, 2.0, '#3a3f4a'), B(1.4, 3.6, -0.2, 1.8, 0.5, 2.0, '#3a3f4a'), B(0, 4.0, -2.4, 4.4, 0.9, 1.2, '#3a3f4a'));
    body.push(L(0, 3.6, 2.4, 5.8, 0.35, 5.8, 0.35, 1.9, GLASS, -0.8));
    for (const sd of [-1, 1]) body.push(B(sd * 2.8, 3.6, -2.6, 0.35, 3.0, 0.35, '#3a3f4a'));
    body.push(B(0, 6.5, -2.6, 5.9, 0.35, 0.35, '#3a3f4a'));
    ps.push(...shift(body, 0, lift, 0));
    // axles, springs and shocks that hold the body up
    for (const sz of [-4.7, 4.7]) { ps.push(B(0, 2.0, sz, 6.6, 0.55, 0.7, DARK)); for (const sx of [-1, 1]) ps.push(S([sx * 2.3, 2.3, sz], [sx * 2.3, 3.4 + lift, sz], 0.45, '#e0a526'), S([sx * 3.0, 2.2, sz + 0.5], [sx * 2.6, 3.6 + lift, sz + 0.5], 0.28, '#c9ced6')); }
    // the spare, on a bracket at the back
    ps.push(B(0, 3.0, -7.6, 1.0, 3.2, 0.9, DARK), C('z', 0, 6.2, -8.6, 2.9, 1.5, 14, TIRE), C('z', 0, 6.2, -9.4, 1.6, 0.2, 10, RIM), B(0, 3.2, -8.0, 2.4, 0.5, 1.4, DARK));
    for (const [sx, sz, st] of [[-1, 4.7, 1], [1, 4.7, 1], [-1, -4.7, 0], [1, -4.7, 0]]) {
      ps.push(...wheel('x', sx * 4.35, 2.95, sz, 2.95, 1.7, spin * sx, st ? steer * 0.45 : 0));
      ps.push(rotY(B(sx * 4.35, 5.7, sz, 2.2, 0.45, 6.8, DARK), sx * 4.35, sz, st ? steer * 0.0 : 0));
    }
    if (rider) ps.push(...shift(boyParts({ sit: true, nolegs: true }), -1.4, 1.5 + lift, -0.4));
  } else if (type === 'snow') {
    for (const sd of [-1, 1]) ps.push(B(sd * 1.9, 0.2, 3.0, 0.8, 0.35, 6.4, '#cfd5df'), L(sd * 1.9, 0.4, 6.4, 0.8, 0.5, 0.8, 0.3, 0.9, '#cfd5df', 0.7));
    ps.push(B(0, 0.7, -2.2, 2.6, 1.5, 5.6, '#2b2f38'), L(0, 1.9, 0.6, 3.4, 6.4, 2.6, 4.2, 1.9, col, 0.8), L(0, 2.6, 3.7, 3.0, 3.0, 2.4, 2.2, 1.0, col, 0.2), B(0, 3.6, -1.7, 2.0, 0.7, 3.4, '#2b2f38'));
    ps.push(B(-1.0, 2.7, 4.9, 0.8, 0.8, 0.3, '#fff2a0'), B(1.0, 2.7, 4.9, 0.8, 0.8, 0.3, '#fff2a0'), L(0, 3.9, 2.5, 2.8, 0.25, 2.6, 0.25, 1.4, GLASS, -0.4));
    ps.push(...[B(0, 4.2, 1.3, 3.0, 0.3, 0.4, '#2b2f38')].map(p => rotY(p, 0, 1.3, steer * 0.5)));
    if (rider) ps.push(...shift(boyParts({ sit: true, lean: 0.35 }), 0, 1.1, -1.4));
  } else if (type === 'boat') {
    ps.push(X([[-2.6, -7], [2.6, -7], [3.1, 2.5], [0, 8.6], [-3.1, 2.5]], 0, 1.7, '#f4f1e6'), X([[-2.4, -6.6], [2.4, -6.6], [2.9, 2.4], [0, 8.1], [-2.9, 2.4]], 1.7, 2.0, '#c9a06a'));
    ps.push(X([[-2.65, -7.05], [2.65, -7.05], [2.7, -6.2], [-2.7, -6.2]], 0.5, 1.5, col), B(0, 2.0, 0.2, 3.6, 1.4, 3.2, col), L(0, 3.4, 1.6, 3.4, 0.3, 3.0, 0.3, 1.2, GLASS, 0.5), B(0, 2.0, -4.6, 3.2, 0.5, 1.6, '#3a3f4a'));
    ps.push(B(0, 0.8, -7.7, 1.1, 2.6, 1.3, '#2b2f38'), B(0, -0.5, -8.0, 0.35, 1.6, 0.8, '#9aa4b2'));
    if (rider) ps.push(...shift(boyParts({ sit: true, nolegs: true, lean: 0.1 }), 0, 1.4, -2.7));
  } else if (type === 'plane') {
    const pr = (a.prop ?? 0);
    ps.push(ZL(0, 2.8, -9, 0.5, 0.7, -3, 2.0, 2.4, col), ZL(0, 2.8, -3, 2.0, 2.4, 3.4, 2.5, 2.9, '#f2efe6'), ZL(0, 2.75, 3.4, 2.5, 2.9, 6.0, 1.7, 1.9, col), C('z', 0, 2.7, 6.5, 1.15, 1.2, 8, '#2b2f38', 0, 0.9), C('z', 0, 2.7, 7.2, 0.7, 0.9, 8, '#d0432b', 0, 0.1));
    ps.push(B(0, 1.65, 0.6, 26, 0.5, 4.4, '#f2efe6'), B(-12.8, 1.65, 0.6, 0.5, 0.5, 4.4, col), B(12.8, 1.65, 0.6, 0.5, 0.5, 4.4, col), B(0, 2.9, -8, 8.4, 0.3, 2.6, '#f2efe6'), L(0, 2.9, -7.6, 0.4, 2.6, 0.3, 1.2, 3.4, col, -0.8));
    ps.push(...[0, 1].map(k => { const blade = k ? B(0, 2.7 - 2.6, 7.7, 0.4, 5.2, 0.14, '#3a3f4a') : B(0, 2.7 - 0.2, 7.7, 5.2, 0.4, 0.14, '#3a3f4a'); return rotZ(blade, 0, 2.7, pr); }));
    ps.push(L(0, 3.4, 2.4, 2.2, 0.2, 2.0, 0.2, 1.2, GLASS, 0.5));
    for (const sd of [-1, 1]) ps.push(...wheel('x', sd * 2.6, 0.95, 1.4, 1.0, 0.55, spin), S([sd * 1.1, 2.0, 1.4], [sd * 2.6, 1.0, 1.4], 0.3, '#3a3f4a'), B(sd * 1.12, 2.1, -1, 0.1, 0.7, 4.4, '#d0432b'));
    ps.push(...wheel('x', 0, 0.55, -7.4, 0.55, 0.3, spin), S([0, 2.4, -7.4], [0, 0.6, -7.4], 0.2, '#3a3f4a'));
    if (rider) ps.push(...shift(boyParts({ sit: true, nolegs: true, lean: 0.12 }), 0, 1.7, -1.0));
  } else if (type === 'skate') {
    ps.push(B(0, 0.95, 0, 2.0, 0.3, 6.2, col), B(0, 1.05, 3.4, 1.8, 0.28, 0.7, col), B(0, 1.05, -3.4, 1.8, 0.28, 0.7, col));
    for (const z of [-2.2, 2.2]) for (const sd of [-1, 1]) ps.push(C('x', sd * 0.85, 0.6, z, 0.6, 0.45, 8, '#e8e8ee', spin), B(sd * 0.55, 0.7, z, 0.1, 0.25, 0.1, '#6a7280'));
    if (rider) ps.push(...shift(boyParts({ skate: true, push: a.push ?? 0, lean: 0.1 + 0.2 * (a.push ?? 0), t: a.t }).map(p => rotY(p, 0, 0, Math.PI / 2)), 0, 1.15, 0));
  } else if (type === 'scooter') {
    const fr = [...wheel('x', 0, 0.9, 2.5, 0.9, 0.3, spin, 0, TIRE), S([0, 5.0, 1.9], [0, 0.9, 2.5], 0.3, '#9aa4b2'), B(0, 5.1, 1.9, 2.4, 0.26, 0.3, DARK)].map(p => rotY(p, 0, 1.9, steer * 0.5));
    ps.push(...fr, B(0, 0.8, -0.4, 1.5, 0.3, 4.2, col), ...wheel('x', 0, 0.9, -2.7, 0.9, 0.3, spin, 0, TIRE), B(0, 1.2, -2.5, 1.5, 0.12, 1.2, '#2b2f38'));
    if (rider) ps.push(...shift(boyParts({ sp: 0, reach: true, t: a.t }), 0, 1.1, -0.9));
  } else if (type === 'moto') {
    const fr = [...wheel('x', 0, 1.9, 3.2, 1.9, 0.6, spin), S([0, 4.2, 1.8], [0, 1.9, 3.2], 0.4, '#9aa4b2'), B(0, 4.3, 1.8, 2.8, 0.25, 0.35, DARK), B(0, 3.8, 2.4, 1.2, 1.0, 0.4, '#fff2a0')].map(p => rotY(p, 0, 1.8, steer * 0.5));
    ps.push(...fr, ...wheel('x', 0, 1.9, -3.1, 1.9, 0.7, spin), B(0, 1.6, -0.2, 1.4, 1.8, 2.8, '#2b2f38'), L(0, 3.0, 1.0, 1.4, 2.8, 1.1, 2.2, 1.0, col), B(0, 3.2, -1.9, 1.1, 0.45, 2.8, '#2b2f38'), B(0.9, 1.4, -2.2, 0.4, 0.4, 3.2, '#9aa4b2'), B(0, 2.8, -4.0, 1.3, 0.7, 1.2, col));
    if (rider) ps.push(...shift(boyParts({ sit: true, reach: true, lean: 0.45 }), 0, 1.0, -1.9));
  } else if (type === 'sedan' || type === 'sports' || type === 'van' || type === 'pickup' || type === 'bus') {
    const wr = type === 'pickup' ? 2.0 : type === 'van' || type === 'bus' ? 1.8 : type === 'sports' ? 1.55 : 1.6, wx = type === 'bus' ? 3.2 : 3.0, zf = type === 'bus' ? 7.6 : type === 'van' ? 4.7 : 4.8, zr = type === 'bus' ? -7.0 : -zf;
    ps.push(B(0, 1.1, 0, 5.6, 0.8, type === 'bus' ? 26 : 13.6, DARK));
    if (type === 'sedan') ps.push(L(0, 1.5, 0, 6.2, 14.4, 6.0, 13.8, 2.0, col), L(0, 3.5, -1.0, 5.4, 7.4, 4.6, 5.4, 1.7, GLASS, -0.4), B(0, 5.15, -1.4, 4.6, 0.3, 5.0, col), B(0, 1.5, 7.3, 5.6, 1.4, 0.3, DARK), B(-2.1, 2.5, 7.25, 1.0, 0.6, 0.3, '#fff2a0'), B(2.1, 2.5, 7.25, 1.0, 0.6, 0.3, '#fff2a0'), B(-2.2, 2.4, -7.1, 1.0, 0.6, 0.3, '#e0402a'), B(2.2, 2.4, -7.1, 1.0, 0.6, 0.3, '#e0402a'));
    if (type === 'sports') ps.push(L(0, 1.0, 0, 6.6, 14.8, 6.0, 13.6, 1.6, col), L(0, 2.6, -1.2, 5.0, 4.6, 3.8, 3.0, 1.3, GLASS, -0.6), B(0, 1.2, 7.4, 6.0, 1.0, 0.3, DARK), B(-2.1, 2.0, 7.3, 1.2, 0.5, 0.3, '#fff2a0'), B(2.1, 2.0, 7.3, 1.2, 0.5, 0.3, '#fff2a0'), B(0, 3.2, -6.6, 6.0, 0.25, 1.6, DARK), B(-2.0, 2.4, -6.4, 0.25, 0.9, 0.3, DARK), B(2.0, 2.4, -6.4, 0.25, 0.9, 0.3, DARK), B(0, 2.65, 0.3, 1.1, 0.06, 11, '#f4f1e6'));
    if (type === 'van') ps.push(L(0, 1.5, 0, 6.2, 13.8, 6.0, 13.4, 4.4, col), L(0, 4.2, 5.0, 5.6, 0.3, 5.6, 0.3, 1.8, GLASS, -1.0), B(-3.06, 4.0, -0.5, 0.06, 1.6, 7.5, GLASS), B(3.06, 4.0, -0.5, 0.06, 1.6, 7.5, GLASS), B(0, 1.5, 7.0, 5.6, 1.4, 0.3, DARK), B(-2.1, 2.7, 6.95, 1.0, 0.6, 0.3, '#fff2a0'), B(2.1, 2.7, 6.95, 1.0, 0.6, 0.3, '#fff2a0'));
    if (type === 'pickup') ps.push(B(0, 1.6, 5.3, 6.2, 1.7, 3.8, col), L(0, 1.6, 1.8, 6.2, 5.2, 6.0, 4.6, 2.2, col, -0.3), L(0, 3.8, 1.6, 5.8, 4.6, 5.2, 3.2, 1.9, GLASS, -0.4), B(0, 1.9, -3.6, 6.0, 0.4, 7.4, DARK), B(-2.9, 2.2, -3.6, 0.3, 1.8, 7.4, col), B(2.9, 2.2, -3.6, 0.3, 1.8, 7.4, col), B(0, 2.2, -7.2, 6.0, 1.8, 0.3, col), B(0, 2.2, -0.2, 6.0, 1.8, 0.3, col), B(0, 1.5, 7.4, 6.2, 1.2, 0.3, DARK), B(-2.1, 2.4, 7.35, 1.0, 0.6, 0.3, '#fff2a0'), B(2.1, 2.4, 7.35, 1.0, 0.6, 0.3, '#fff2a0'));
    if (type === 'bus') { ps.push(L(0, 1.6, 0, 6.8, 26, 6.6, 25.6, 5.6, col), B(0, 3.0, 0, 6.9, 0.5, 26.1, '#2b2f38'), B(0, 6.8, -0.2, 6.2, 0.25, 25, '#f4f1e6'), L(0, 3.6, 12.6, 6.0, 0.3, 6.0, 0.3, 2.6, GLASS, -0.8)); for (let k = 0; k < 7; k++) for (const sd of [-1, 1]) ps.push(B(sd * 3.4, 4.5, -9.5 + k * 3.2, 0.06, 1.7, 2.4, GLASS)); ps.push(B(-2.2, 2.6, 13.1, 1.0, 0.7, 0.3, '#fff2a0'), B(2.2, 2.6, 13.1, 1.0, 0.7, 0.3, '#fff2a0')); }
    for (const [sx, sz, st] of [[-1, zf, 1], [1, zf, 1], [-1, zr, 0], [1, zr, 0]]) ps.push(...wheel('x', sx * wx, wr, sz, wr, type === 'bus' ? 1.3 : 1.15, spin * sx, st ? steer * 0.45 : 0));
    if (rider) ps.push(...shift(boyParts({ sit: true, nolegs: true, reach: true }), -1.35, type === 'van' ? 1.6 : type === 'sports' ? 0.2 : type === 'bus' ? 1.8 : 1.2, type === 'pickup' ? 0.6 : type === 'bus' ? 9.5 : 0.2));
  } else if (type === 'monster') {
    ps.push(B(0, 5.0, 0, 5.4, 1.0, 13, DARK), B(0, 4.6, 5.2, 12.6, 0.7, 0.9, '#9aa4b2'), B(0, 4.6, -5.2, 12.6, 0.7, 0.9, '#9aa4b2'));
    ps.push(L(0, 6.0, -0.4, 7.4, 12.6, 7.0, 12.0, 2.6, col), L(0, 6.2, 4.8, 7.0, 4.0, 6.6, 3.6, 1.4, col), L(0, 8.6, -1.6, 6.2, 5.6, 5.2, 4.2, 2.3, GLASS, -0.3), B(0, 10.9, -1.8, 5.6, 0.4, 4.8, col), B(0, 6.0, 6.9, 5.6, 2.0, 0.4, DARK));
    ps.push(B(-2.4, 6.6, 7.0, 1.2, 1.0, 0.4, '#fff2a0'), B(2.4, 6.6, 7.0, 1.2, 1.0, 0.4, '#fff2a0'), B(-1.6, 10.6, 0.8, 0.7, 0.7, 0.7, '#fff2a0'), B(1.6, 10.6, 0.8, 0.7, 0.7, 0.7, '#fff2a0'));
    for (const [sx, sz, st] of [[-1, 5.2, 1], [1, 5.2, 1], [-1, -5.2, 0], [1, -5.2, 0]]) { ps.push(...wheel('x', sx * 5.6, 4.4, sz, 4.4, 2.8, spin * sx, st ? steer * 0.4 : 0)); ps.push(B(sx * 4.2, 3.6, sz, 2.0, 0.6, 0.6, '#9aa4b2')); }
    if (rider) ps.push(...shift(boyParts({ sit: true, nolegs: true, reach: true }), -1.2, 8.1, -0.8));
  } else if (type === 'tractor') {
    ps.push(B(0, 2.2, 3.4, 3.4, 2.8, 6.0, col), B(0, 5.0, 4.6, 3.0, 0.3, 4.0, '#2b2f38'), B(0, 3.4, 6.5, 3.0, 1.8, 0.3, '#2b2f38'), C('y', -1.0, 6.0, 5.4, 0.35, 3.0, 6, '#2b2f38'), B(0, 3.3, -2.4, 3.6, 0.5, 5.2, col), B(0, 3.0, -3.5, 3.2, 2.6, 3.0, '#2b2f38'));
    for (const [sx, sz, r, len, st] of [[-1, -3.2, 3.4, 1.8, 0], [1, -3.2, 3.4, 1.8, 0], [-1, 4.4, 1.9, 1.1, 1], [1, 4.4, 1.9, 1.1, 1]]) ps.push(...wheel('x', sx * (st ? 2.5 : 3.1), r, sz, r, len, spin * sx * (st ? 1.8 : 1), st ? steer * 0.5 : 0));
    for (const sd of [-1, 1]) ps.push(B(sd * 2.7, 5.4, -1.6, 0.3, 4.2, 0.3, '#2b2f38'));
    ps.push(B(0, 9.4, -1.6, 5.8, 0.4, 4.4, col), B(0, 5.2, -2.2, 3.2, 0.7, 2.0, '#3a3f4a'));
    if (rider) ps.push(...shift(boyParts({ sit: true, nolegs: true, reach: true }), 0, 3.5, -2.2));
  } else if (type === 'jetski') {
    ps.push(X([[-1.7, -4.2], [1.7, -4.2], [2.0, 1.2], [0, 4.6], [-2.0, 1.2]], 0, 1.0, '#f4f1e6'), L(0, 1.0, -0.4, 3.4, 6.4, 2.6, 5.4, 1.3, col, 0.5), B(0, 2.3, -2.1, 1.5, 0.5, 3.2, '#2b2f38'), L(0, 2.3, 2.6, 2.2, 0.25, 1.8, 0.25, 1.2, GLASS, 0.4), B(0, 0.4, -4.5, 1.8, 0.8, 0.8, '#2b2f38'));
    ps.push(...[B(0, 3.5, 1.5, 2.2, 0.25, 0.3, '#2b2f38')].map(p => rotY(p, 0, 1.5, steer * 0.5)));
    if (rider) ps.push(...shift(boyParts({ crouch: true, reach: true, t: a.t }), 0, 1.15, -1.5));
  } else if (type === 'biplane') {
    const pr = a.prop ?? 0, c2 = '#f2efe6';
    ps.push(ZL(0, 2.7, -8, 0.5, 0.6, -2, 1.7, 2.0, col), ZL(0, 2.7, -2, 1.7, 2.0, 3.0, 2.2, 2.4, col), C('z', 0, 2.6, 4.2, 1.5, 2.6, 10, '#2b2f38'), C('z', 0, 2.6, 5.7, 0.6, 0.6, 8, '#d0432b', 0, 0.2));
    ps.push(B(0, 1.2, 0.8, 22, 0.4, 3.8, c2), B(0, 5.5, 0.8, 22, 0.4, 3.8, c2), B(0, 2.4, -7.6, 7, 0.3, 2.4, c2), L(0, 2.4, -7.2, 0.4, 2.4, 0.3, 1.2, 3.0, col, -0.7));
    for (const sd of [-1, 1]) ps.push(S([sd * 5.5, 1.4, 0.8], [sd * 5.5, 5.6, 0.8], 0.3, '#3a3f4a'), S([sd * 9.5, 1.4, 0.8], [sd * 9.5, 5.6, 0.8], 0.3, '#3a3f4a'), S([sd * 1.0, 3.4, 1.8], [sd * 5.5, 5.4, 0.8], 0.25, '#3a3f4a'), ...wheel('x', sd * 2.2, 0.9, 1.6, 0.9, 0.5, spin), S([sd * 1.0, 1.8, 1.6], [sd * 2.2, 1.0, 1.6], 0.28, '#3a3f4a'));
    ps.push(...wheel('x', 0, 0.5, -7.4, 0.5, 0.3, spin));
    ps.push(...[0, 1].map(k => rotZ(k ? B(0, 2.6 - 2.7, 6.1, 0.4, 5.4, 0.14, '#8a6a46') : B(0, 2.6 - 0.2, 6.1, 5.4, 0.4, 0.14, '#8a6a46'), 0, 2.6, pr)));
    if (rider) ps.push(...shift(boyParts({ sit: true, nolegs: true, lean: 0.1 }), 0, 1.8, -0.4));
  } else if (type === 'airliner') {
    const wh = '#f2efe6', stripe = col;
    ps.push(C('z', 0, 5.2, 0, 3.4, 56, 10, wh), C('z', 0, 5.2, 31.5, 3.4, 7, 10, wh, 0, 1.3), C('z', 0, 5.6, -33, 0.9, 11, 10, wh, 0, 3.3), B(-3.5, 4.6, 2, 0.12, 0.7, 46, stripe), B(3.5, 4.6, 2, 0.12, 0.7, 46, stripe));
    for (let k = 0; k < 14; k++) for (const sd of [-1, 1]) ps.push(B(sd * 3.4, 6.2, -20 + k * 3, 0.1, 0.8, 1.1, '#2b3a55'));
    ps.push(L(0, 6.6, 33.3, 3.6, 1.0, 3.2, 1.0, 1.2, '#2b3a55', -0.6));
    for (const sd of [-1, 1]) { ps.push(X([[sd * 3.0, 3.5], [sd * 30, -9], [sd * 30, -13], [sd * 3.0, -6.5]], 3.8, 4.3, '#e6eaf0'), X([[sd * 3.0, -26], [sd * 12, -36], [sd * 12, -39], [sd * 3.0, -31]], 6.6, 6.9, '#e6eaf0')); ps.push(C('z', sd * 11, 2.6, -1.8, 2.0, 8, 10, '#9aa4b2', 0, 1.7), C('z', sd * 11, 2.6, 2.2, 1.7, 0.6, 10, '#2b2f38'), B(sd * 11, 3.6, -1.8, 0.8, 1.2, 4.0, '#9aa4b2')); }
    ps.push(L(0, 7.4, -30, 0.8, 8, 0.5, 3.0, 12, col, -5));
    for (const sd of [-1, 1]) ps.push(...wheel('x', sd * 2.6, 1.5, -1.2, 1.5, 0.9, spin), ...wheel('x', sd * 3.5, 1.5, -1.2, 1.5, 0.9, spin), S([sd * 3.0, 3.5, -1.2], [sd * 3.0, 1.6, -1.2], 0.5, '#7a828e'));
    ps.push(...wheel('x', 0, 1.2, 23, 1.2, 0.8, spin), S([0, 3.4, 23], [0, 1.3, 23], 0.45, '#7a828e'));
  }
  return ps;
}

// Move a model's parts into the world and draw them. `shadow` is drawn by the caller.
const RGB = new Map(), L3 = LIGHT;
export function drawParts(c, parts, pose) {
  const out = [], v0 = [0, 0, 0];
  for (const p of parts) {
    const faces = p.f.map(face => face.map(v => xform(v, pose)));
    let cx = 0, cy = 0, cz = 0, n = 0; for (const f of faces) for (const v of f) { cx += v[0]; cy += v[1]; cz += v[2]; n++; } cx /= n; cy /= n; cz /= n;
    out.push({ faces, cx, cy, cz, rgb: RGB.get(p.color) ?? (RGB.set(p.color, hex(p.color)), RGB.get(p.color)), d: (cx - cam.x) ** 2 + (cy - cam.y) ** 2 + (cz - cam.z) ** 2 + (p.bias ?? 0) });
  }
  out.sort((a, b) => b.d - a.d);
  for (const o of out) {
    const dist = Math.sqrt(o.d), base = o.rgb;
    for (const f of o.faces) {
      const a = f[0], b = f[1], d = f[2], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2];
      let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      if (nx * (a[0] - o.cx) + ny * (a[1] - o.cy) + nz * (a[2] - o.cz) < 0) { nx = -nx; ny = -ny; nz = -nz; }
      if (nx * (cam.x - a[0]) + ny * (cam.y - a[1]) + nz * (cam.z - a[2]) <= 0) continue;
      const lit = 0.72 + 0.5 * Math.max(0, nx * L3[0] + ny * L3[1] + nz * L3[2]);
      fillView(c, f.map(v => toView(v[0], v[1], v[2], [0, 0, 0])), `rgb(${Math.min(255, base[0] * lit) | 0},${Math.min(255, base[1] * lit) | 0},${Math.min(255, base[2] * lit) | 0})`, true);
    }
  }
  void v0;
}

// A parachute, hung over Miles's head. k is how far it has opened, from a small bundle (0) to the full canopy (1).
export function chuteParts(k = 1, t = 0) {
  const ps = [], R = 3.5 + 5.5 * k, top = 8.2 + 5 * k, sway = Math.sin(t * 1.6) * 0.5 * k, cols = ['#d0432b', '#f4f1e6'];
  const low = fn => { const o = DETAIL.v; DETAIL.v = 0.9; try { return fn(); } finally { DETAIL.v = o; } };
  low(() => { ps.push(SP(sway, top, 0, R, 3.6 + 3 * k, R, cols[0], 10, 4), SP(sway, top + 0.5, 0, R * 0.6, 3.2 + 2.8 * k, R * 0.6, cols[1], 8, 4), SP(sway, top - 0.9, 0, R * 0.98, 1.0, R * 0.98, '#a8321f', 10, 3)); });
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.3; ps.push(S([Math.cos(a) * R * 0.92 + sway, top - 1.2, Math.sin(a) * R * 0.92], [Math.cos(a) * 0.9, 5.6, Math.sin(a) * 0.6], 0.14, '#efe6d0')); }
  return ps;
}

// Falling on his belly, arms and legs spread: the same Miles, centred on his middle so the game can lay him flat (pitch -90 degrees).
export function skydiverParts(t = 0) { return boyParts({ belly: true, lean: 0, t }).map(p => mapP(p, ([x, y, z]) => [x, y - 4.4, z])); }

// ---- Rocket ship and the rovers. The rocket stands on its tail (y is up); the rovers face +z like the other vehicles.
const SPACE_TYPES = new Set(['rocket', 'lunar', 'curiosity', 'perseverance']);
function spaceParts(type, a) {
  const spin = a.spin ?? 0, steer = a.steer ?? 0, ps = [];
  if (type === 'rocket') {
    const W = '#f2f3f6', R = '#d0432b', DK = '#3a3f4a';
    ps.push(CF(0, 5, 0, 4.2, 4.2, 4, 4, 22, 14, W), CF(0, 5, 0, 4.26, 4.26, 4.26, 4.26, 3, 14, R), CF(0, 17, 0, 4.1, 4.1, 4.1, 4.1, 2, 14, R), CF(0, 27, 0, 4, 4, 0.3, 0.3, 10, 14, R), CF(0, 1.4, 0, 2.2, 2.2, 3.1, 3.1, 3.8, 10, DK));
    ps.push(SP(0, 21, 3.5, 1.7, 1.7, 0.7, '#2f5f8f', 8, 4), SP(0.5, 21.6, 4.1, 0.5, 0.4, 0.15, '#cfe7ff', 5, 3));
    for (let k = 0; k < 3; k++) ps.push(rotY(B(5.4, 3, 0, 4.6, 10, 0.7, R), 0, 0, k * Math.PI * 2 / 3), rotY(B(4.6, 3, 0, 3.4, 12, 0.5, '#f2f3f6'), 0, 0, k * Math.PI * 2 / 3 + Math.PI / 3));
    if (a.flame) { const f = a.flame; ps.push(CF(0, 1.6 - 11 * f, 0, 0.3, 0.3, 2.8, 2.8, 11 * f, 10, '#ff9a3a'), CF(0, 1.6 - 6 * f, 0, 0.2, 0.2, 1.7, 1.7, 6 * f, 8, '#fff2a0')); }
    return ps;
  }
  const luna = type === 'lunar', white = type === 'perseverance' ? '#f1efe9' : '#e8e4dc', gold = '#c9a45a', ST = '#aab2bf', WH = luna ? '#8c909a' : '#7d828c';
  if (luna) {
    ps.push(B(0, 2.4, 0, 4.4, 0.5, 8.6, '#cfd4dc'), B(-2.3, 2.6, 0, 0.35, 0.5, 8.6, ST), B(2.3, 2.6, 0, 0.35, 0.5, 8.6, ST));
    for (const sx of [-1, 1]) ps.push(B(sx * 1.05, 2.9, -0.6, 1.5, 0.3, 1.6, '#e8e0c8'), B(sx * 1.05, 3.1, -1.5, 1.5, 2.2, 0.3, '#e8e0c8'), S([sx * 2.2, 2.9, 3.2], [sx * 2.2, 2.9, -3.2], 0.22, ST));
    ps.push(B(0, 2.9, 2.7, 3.4, 1.4, 2.0, '#f0f0f2'), B(0, 2.9, -3.4, 3, 1.2, 1.6, '#e0e2e8'), S([0, 4.2, 3.2], [0, 8.2, 3.4], 0.2, ST), rotX(SP(0, 8.7, 3.55, 2.0, 2.0, 0.3, '#eceff4', 10, 4), 8.7, 3.55, -0.5), B(1.0, 6.2, 3.3, 0.8, 0.6, 0.6, DARK), S([-1.4, 3.2, -3.6], [-1.4, 8.6, -3.6], 0.1, ST));
    for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { ps.push(...[C('x', sx * 2.9, 1.5, sz * 2.9, 1.5, 0.9, 12, WH, spin), C('x', sx * 2.9, 1.5, sz * 2.9, 0.95, 1.0, 10, RIM, spin)].map(p => sz > 0 && steer ? rotY(p, sx * 2.9, sz * 2.9, steer * 0.45) : p), B(sx * 2.9, 3.0, sz * 2.9, 1.8, 0.3, 3.3, '#e8e8ee')); }
    if (a.rider) ps.push(...shift(boyParts({ sit: true, nolegs: true, reach: true, suit: true }), -1.05, 1.5, -0.6));
    return ps;
  }
  // Curiosity and Perseverance: a boxy body on six wheels, a tall mast with a camera head, an arm folded in front and a power unit at the back.
  ps.push(B(0, 3.7, 0, 4.6, 2.6, 6.6, white), B(0, 6.3, 0, 5.0, 0.4, 7.0, gold), C('z', 0, 5.4, -4.2, 0.95, 2.4, 8, '#7a808c'), B(0, 6.7, -3.4, 1.6, 0.3, 0.9, '#2b2f38'));
  ps.push(S([1.5, 6.6, 2.0], [1.5, 11.2, 2.0], 0.32, ST), B(1.5, 11.0, 2.0, 1.9, 0.9, 1.0, '#2b2f38'), B(0.9, 11.1, 2.55, 0.5, 0.5, 0.3, '#9fd0ee'), B(2.1, 11.1, 2.55, 0.5, 0.5, 0.3, '#9fd0ee'));
  ps.push(S([-1.5, 5.4, 3.3], [-1.4, 4.4, 5.3], 0.38, ST), S([-1.4, 4.4, 5.3], [-0.6, 5.2, 6.2], 0.34, ST), SP(-0.5, 5.2, 6.4, 0.7, 0.6, 0.6, '#5a606c', 6, 3), rotX(SP(-1.8, 7.4, -1.4, 1.1, 1.1, 0.25, '#eceff4', 10, 4), 7.4, -1.4, -0.7), S([-1.8, 6.6, -1.4], [-1.8, 7.2, -1.4], 0.2, ST));
  for (const sx of [-1, 1]) {
    ps.push(S([sx * 2.5, 4.4, 3.0], [sx * 3.2, 2.2, 3.8], 0.3, ST), S([sx * 2.5, 4.4, 3.0], [sx * 3.2, 2.4, -0.4], 0.3, ST), S([sx * 3.2, 2.4, -0.4], [sx * 3.2, 2.2, -3.8], 0.3, ST));
    for (const z of [-3.8, 0, 3.8]) ps.push(C('x', sx * 3.35, 1.45, z, 1.45, 1.1, 12, WH, spin), C('x', sx * 3.35, 1.45, z, 0.9, 1.2, 8, '#c9ced6', spin));
  }
  if (a.rider) ps.push(...shift(boyParts({ sit: true, nolegs: true, reach: true, suit: true }), -0.2, 6.2, -0.9));
  return ps;
}
