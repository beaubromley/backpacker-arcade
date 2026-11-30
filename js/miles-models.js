// The things you ride in Miles, and Miles himself. Each model is a list of convex parts in local coordinates
// (x right, y up, z forward), flat-shaded and moved into the world each frame. Parts are drawn far to near.
import { cam, solid, drawSolid, strut } from './mini3d.js';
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

const SK2 = '#dba87e', STRIPE = '#f4f1e6', SHORTS = '#34405e', SOCK = '#f4f1e6', SHOE2 = '#d0432b', SOLE = '#f4f1e6', HAIR2 = '#7a5030', CAPD = '#a8321f', PACKD = '#b9831a', STRAP = '#6a4a22';

// Miles, built from articulated parts: a hip, a knee, a shoulder and an elbow on each side, so a run really looks like a run.
// a: { ph: stride phase, sp: 0..1.3 how fast he moves, sprint: 0..1, sit, pedal, reach (hands forward), wave, lean, nolegs, swim, air, t: time }
export function boyParts(a = {}) {
  const t = a.t ?? 0, sp = a.sp ?? 0, spr = a.sprint ?? 0, ph = a.ph ?? 0, sit = a.sit, H = 3.4, ps = [];
  const still = sp < 0.08 && !sit && !a.air && !a.swim && !a.crouch;
  // Where the body is in the stride: a little bounce, a lean into the run, a twist of the shoulders.
  const bob = still ? Math.sin(t * 2.2) * 0.04 : sit ? 0 : Math.abs(Math.sin(ph)) * (0.1 + 0.28 * sp) - 0.08 * sp, lean = a.lean ?? (a.crouch ? 0.32 : sit ? 0.1 : 0.04 + sp * 0.2 + spr * 0.22), twist = still ? 0 : Math.sin(ph) * 0.14 * Math.min(1, sp);
  const body = [];
  const tors = [B(0, H, 0, 2.8, 2.1, 1.5, SHIRT), B(0, H + 0.95, 0, 2.86, 0.38, 1.56, STRIPE), B(0, H - 0.18, 0, 2.7, 0.5, 1.46, SHORTS), B(0, H + 2.05, 0.05, 0.75, 0.4, 0.75, SKIN), B(0, H + 1.9, 0.05, 1.5, 0.2, 1.1, SK2),
    B(-0.85, H + 0.4, 0.78, 0.32, 1.7, 0.1, STRAP), B(0.85, H + 0.4, 0.78, 0.32, 1.7, 0.1, STRAP),
    B(0, H + 0.1, -1.3, 2.1, 2.3, 1.1, PACK), B(0, H + 2.2, -1.3, 2.15, 0.4, 1.15, PACKD), B(0, H + 0.2, -1.95, 1.5, 1.0, 0.4, PACKD), B(-1.2, H + 0.2, -1.3, 0.3, 1.0, 0.8, PACKD), C('x', 0, H + 2.7, -1.35, 0.45, 2.3, 8, '#3f9a5a', Math.PI / 8)];
  // The head: face, ears, hair and a red cap.
  const lookY = still ? Math.sin(t * 0.7) * 0.5 : 0, hy = H + 3.05;
  const head = [C('y', 0, hy, 0.05, 0.98, 1.6, 8, SKIN, Math.PI / 8), B(-0.4, hy + 0.05, 0.88, 0.36, 0.32, 0.12, '#ffffff'), B(0.4, hy + 0.05, 0.88, 0.36, 0.32, 0.12, '#ffffff'), B(-0.4, hy + 0.05, 0.95, 0.17, 0.2, 0.1, '#2a2f3d'), B(0.4, hy + 0.05, 0.95, 0.17, 0.2, 0.1, '#2a2f3d'),
    B(-0.42, hy + 0.4, 0.92, 0.46, 0.1, 0.1, HAIR), B(0.42, hy + 0.4, 0.92, 0.46, 0.1, 0.1, HAIR), B(0, hy - 0.2, 0.98, 0.2, 0.28, 0.2, SK2), B(0, hy - 0.52, 0.92, a.air || spr > 0.4 ? 0.62 : 0.5, a.air || spr > 0.4 ? 0.22 : 0.1, 0.08, '#8a3b2b'), B(-0.4, hy - 0.2, 0.9, 0.2, 0.14, 0.08, '#e89a86'), B(0.4, hy - 0.2, 0.9, 0.2, 0.14, 0.08, '#e89a86'),
    B(-1.02, hy - 0.05, 0, 0.2, 0.5, 0.36, SK2), B(1.02, hy - 0.05, 0, 0.2, 0.5, 0.36, SK2),
    B(0, hy - 0.05, -0.9, 1.6, 1.0, 0.5, HAIR), B(-0.95, hy + 0.1, 0.1, 0.16, 0.6, 0.6, HAIR), B(0.95, hy + 0.1, 0.1, 0.16, 0.6, 0.6, HAIR), B(0.3, hy - 0.5, -1.15, 0.5, 0.6, 0.35, HAIR2),
    C('y', 0, hy + 0.85, 0, 1.08, 0.75, 8, CAP, Math.PI / 8), B(0, hy + 0.55, 1.1, 1.8, 0.2, 1.2, CAPD), C('y', 0, hy + 1.28, 0, 0.22, 0.18, 6, CAPD), B(0, hy + 0.6, -1.02, 1.0, 0.2, 0.18, CAPD)];
  const headR = head.map(p => rotY(rotX(p, hy, 0, -lean * 0.8 + (a.air ? -0.25 : 0)), 0, 0, lookY));
  body.push(...tors, ...headR);
  // Everything above the hips leans, twists and bobs together.
  const upper = body.map(p => rotY(rotX(p, H, 0, lean), 0, 0, twist));
  // Arms: shoulder, upper arm (sleeve), elbow, forearm and fist.
  const arms = [];
  for (const sd of [-1, 1]) {
    const phi = ph + (sd > 0 ? 0 : Math.PI), swing = Math.sin(phi);
    let b1 = still ? Math.sin(t * 2.2 + sd) * 0.06 : swing * (0.35 + 0.95 * sp + 0.3 * spr), b2 = -(0.18 + 0.5 * sp + 0.85 * Math.min(1, sp) * (0.6 + 0.4 * spr));
    if (a.reach) { b1 = -1.1; b2 = a.crouch ? -0.1 : -0.25; } else if (sit) { b1 = -0.9; b2 = -0.5; }
    if (a.air) { b1 = -2.5 + sd * 0.3; b2 = -0.3; }
    if (a.swim) { b1 = -1.6 + Math.sin(ph + (sd > 0 ? 0 : Math.PI)) * 1.5; b2 = -0.5; }
    if (a.wave && sd > 0) { b1 = -2.7; b2 = -0.5 + Math.sin(t * 9) * 0.5; }
    const sx = sd * 1.78, sy = H + 1.82;
    const up = [B(sx, sy - 1.3, 0, 0.95, 1.5, 0.95, SHIRT)], low = [B(sx, sy - 2.45, 0, 0.8, 1.2, 0.8, SKIN), B(sx, sy - 2.95, 0.05, 0.9, 0.55, 0.9, SKIN), B(sx, sy - 2.4, 0, 0.84, 0.28, 0.84, '#f4f1e6')];
    const top = H + 1.82 - 1.3 + 0.0, elbowY = sy - 1.8;
    arms.push(...up.map(p => rotX(p, sy, 0, b1)), ...low.map(p => rotX(rotX(p, elbowY, 0, b2), sy, 0, b1)));
  }
  const upperArms = arms.map(p => rotY(rotX(p, H, 0, lean), 0, 0, twist));
  ps.push(...upper, ...upperArms);
  // Legs: hip, thigh in shorts, knee, shin, white sock and a red shoe with a pale sole.
  if (!a.nolegs && !a.swim) for (const sd of [-1, 1]) {
    const phi = ph + (sd > 0 ? 0 : Math.PI), s = Math.sin(phi), x = sd * 0.82;
    let a1 = -s * (0.2 + 0.85 * Math.min(1.2, sp) + 0.3 * spr), a2 = (0.12 + 0.95 * Math.min(1.2, sp)) * (0.5 - 0.5 * Math.sin(phi + 0.6)) * 1.5;
    if (still) { a1 = 0; a2 = 0; }
    if (sit) { a1 = -1.5 + (a.pedal ? Math.sin(phi) * 0.45 : 0); a2 = 1.5 - (a.pedal ? Math.sin(phi) * 0.3 : 0); }
    if (a.air) { a1 = sd > 0 ? -1.0 : -0.4; a2 = sd > 0 ? 1.3 : 0.6; }
    if (a.crouch) { a1 = -0.62 - sd * 0.06; a2 = 1.18; }
    const thigh = [B(x, H - 1.0, 0, 1.3, 1.0, 1.32, SHORTS), B(x, H - 1.5, 0, 1.12, 0.52, 1.16, SKIN)];
    const shin = [B(x, 1.2, 0, 1.0, 0.7, 1.05, SKIN), B(x, 0.5, 0, 1.04, 0.72, 1.08, SOCK), B(x, 0.12, 0.3, 1.18, 0.4, 2.0, SHOE2), B(x, 0.0, 0.32, 1.24, 0.14, 2.06, SOLE), B(x, 0.5, 0.95, 0.7, 0.1, 0.7, '#f4f1e6')];
    ps.push(...thigh.map(p => rotX(p, H, 0, a1)), ...shin.map(p => rotX(rotX(p, 1.9, 0, a2), H, 0, a1)));
  }
  // Scale him to about six feet and put him on the ground (seated riders sit with their hips at the seat).
  const k = 0.83, dy = (sit ? 2.6 - H * k : 0) + bob * k - (a.crouch ? 0.45 * k : 0);
  return ps.map(p => mapP(p, ([x, y, z]) => [x * k, y * k + dy, z * k]));
}

const wheel = (axis, x, y, z, r, len, spin, steer = 0, tire = TIRE) => {
  const hub = (off) => { const p = C(axis, x + (axis === 'x' ? off : 0), y, z + (axis === 'z' ? off : 0), r * 0.58, 0.07, 8, RIM, spin); p.bias = -40; return p; };
  const w = [C(axis, x, y, z, r, len, 10, tire, spin), hub(len / 2 + 0.05), hub(-len / 2 - 0.05)];
  return steer ? w.map(p => { const q = rotY(p, x, z, steer); q.bias = p.bias; return q; }) : w;
};

// a: { spin, steer, ph, rider, color, t }
export function vehicleParts(type, a = {}) {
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
    ps.push(B(0, 1.2, 0, 5.6, 0.9, 13.5, DARK), L(0, 2.0, -0.6, 6.4, 11.6, 6.2, 11.2, 1.7, col), L(0, 2.9, 4.9, 6.0, 5.2, 5.6, 4.8, 0.9, col), B(0, 2.0, 7.35, 5.0, 1.6, 0.4, DARK), B(-2.0, 2.7, 7.4, 1.1, 1.0, 0.35, '#fff2a0'), B(2.0, 2.7, 7.4, 1.1, 1.0, 0.35, '#fff2a0'));
    ps.push(B(0, 1.5, 7.6, 6.4, 0.6, 0.8, '#9aa4b2'), B(0, 1.6, -7.1, 6.4, 0.6, 0.8, '#9aa4b2'), B(0, 2.8, -6.6, 6.2, 1.6, 0.4, col), B(-1.4, 3.6, -0.2, 1.8, 0.5, 2.0, '#3a3f4a'), B(1.4, 3.6, -0.2, 1.8, 0.5, 2.0, '#3a3f4a'), B(0, 4.0, -2.4, 4.4, 0.9, 1.2, '#3a3f4a'));
    ps.push(L(0, 3.6, 2.4, 5.8, 0.35, 5.8, 0.35, 1.9, GLASS, -0.8));
    for (const sd of [-1, 1]) ps.push(B(sd * 2.8, 3.6, -2.6, 0.35, 3.0, 0.35, '#3a3f4a'));
    ps.push(B(0, 6.5, -2.6, 5.9, 0.35, 0.35, '#3a3f4a'), C('z', 0, 3.4, -7.4, 1.5, 0.8, 10, TIRE));
    for (const [sx, sz, st] of [[-1, 4.4, 1], [1, 4.4, 1], [-1, -4.4, 0], [1, -4.4, 0]]) ps.push(...wheel('x', sx * 3.15, 1.9, sz, 1.95, 1.3, spin * sx, st ? steer * 0.45 : 0));
    if (rider) ps.push(...shift(boyParts({ sit: true, nolegs: true }), -1.4, 1.5, -0.4));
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
    if (rider) ps.push(...shift(boyParts({ sp: 0, lean: 0.12, t: a.t }), 0, 1.2, -0.2));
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
export function drawParts(c, parts, pose) {
  const out = [];
  for (const p of parts) {
    const faces = p.f.map(face => face.map(v => xform(v, pose)));
    let cx = 0, cy = 0, cz = 0, n = 0; for (const f of faces) for (const v of f) { cx += v[0]; cy += v[1]; cz += v[2]; n++; } cx /= n; cy /= n; cz /= n;
    out.push({ s: solid(faces, p.color, 0.2), d: (cx - cam.x) ** 2 + (cy - cam.y) ** 2 + (cz - cam.z) ** 2 + (p.bias ?? 0) });
  }
  out.sort((a, b) => b.d - a.d);
  for (const o of out) drawSolid(c, o.s);
}
