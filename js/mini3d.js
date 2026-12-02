// A tiny low-poly 3D renderer for the 2D canvas: a camera, convex solids with flat shading, a height-field terrain,
// distance fog and near-plane clipping. No libraries. y is up, z is forward at yaw 0, x is right.
import { W, H } from './kit.js';
export const F = 330, NEAR = 2;
export let CY = 232; // where the horizon sits: set each frame from the board height
export const setCY = v => { CY = v; };
export const LIGHT = (() => { const l = [0.45, 0.8, 0.35], n = Math.hypot(...l); return l.map(v => v / n); })();
export const cam = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, rx: 1, ry: 0, rz: 0, ux: 0, uy: 1, uz: 0, fx: 0, fy: 0, fz: 1, fog: [200, 220, 240], near: 700, far: 3000 };

export function setCam(x, y, z, yaw, pitch) {
  const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
  Object.assign(cam, { x, y, z, yaw, pitch, rx: cy, ry: 0, rz: -sy, ux: -sy * sp, uy: cp, uz: -cy * sp, fx: sy * cp, fy: sp, fz: cy * cp });
}
const tmp = [0, 0, 0];
export function toView(x, y, z, o = tmp) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  o[0] = dx * cam.rx + dy * cam.ry + dz * cam.rz; o[1] = dx * cam.ux + dy * cam.uy + dz * cam.uz; o[2] = dx * cam.fx + dy * cam.fy + dz * cam.fz; return o;
}
export const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const fogT = d => d <= cam.near ? 0 : Math.min(1, (d - cam.near) / (cam.far - cam.near)) ** 1.3;
export function fogged(rgb, d) { const t = fogT(d), f = cam.fog; return `rgb(${(rgb[0] + (f[0] - rgb[0]) * t) | 0},${(rgb[1] + (f[1] - rgb[1]) * t) | 0},${(rgb[2] + (f[2] - rgb[2]) * t) | 0})`; }

// Fill a polygon given in view space, clipped to the near plane. `seam` strokes the edge in the same colour to hide cracks.
export function fillView(c, vs, style, seam = false) {
  let pts = vs, any = false;
  for (const v of vs) if (v[2] < NEAR) { any = true; break; }
  if (any) {
    const out = [];
    for (let i = 0; i < vs.length; i++) {
      const a = vs[i], b = vs[(i + 1) % vs.length], ain = a[2] >= NEAR, bin = b[2] >= NEAR;
      if (ain) out.push(a);
      if (ain !== bin) { const t = (NEAR - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, NEAR]); }
    }
    if (out.length < 3) return; pts = out;
  }
  let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9;
  c.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], x = W / 2 + F * p[0] / p[2], y = CY - F * p[1] / p[2];
    if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y;
    i ? c.lineTo(x, y) : c.moveTo(x, y);
  }
  if (maxx < -90 || minx > W + 90 || maxy < -90 || miny > H + 100) return;
  if (maxx - minx > 9000 || maxy - miny > 9000) return;
  c.fillStyle = style; c.fill(); if (seam) { c.strokeStyle = style; c.lineWidth = 1; c.stroke(); }
}
// The screen outline of a view-space polygon, clipped to the near plane (null if nothing is in front of the camera).
export function screenPoly(vs) {
  let pts = vs;
  if (vs.some(v => v[2] < NEAR)) {
    const out = [];
    for (let i = 0; i < vs.length; i++) { const a = vs[i], b = vs[(i + 1) % vs.length], ain = a[2] >= NEAR, bin = b[2] >= NEAR; if (ain) out.push(a); if (ain !== bin) { const t = (NEAR - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, NEAR]); } }
    if (out.length < 3) return null; pts = out;
  }
  return pts.map(p => [W / 2 + F * p[0] / p[2], CY - F * p[1] / p[2]]);
}
export const project = (x, y, z) => { toView(x, y, z); return tmp[2] < NEAR ? null : [W / 2 + F * tmp[0] / tmp[2], CY - F * tmp[1] / tmp[2], tmp[2]]; };

// ---- Solids: each is a convex set of faces, lit once when built.
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export function solid(faces, color, tint = 0) {
  let cx = 0, cy = 0, cz = 0, n = 0; for (const f of faces) for (const v of f) { cx += v[0]; cy += v[1]; cz += v[2]; n++; } cx /= n; cy /= n; cz /= n;
  const base = typeof color === 'string' ? hex(color) : color, out = [];
  let r = 0;
  for (const f of faces) {
    let nm = cross(sub(f[1], f[0]), sub(f[2], f[0])); const l = Math.hypot(...nm) || 1; nm = nm.map(v => v / l);
    const fc = f.reduce((s, v) => [s[0] + v[0] / f.length, s[1] + v[1] / f.length, s[2] + v[2] / f.length], [0, 0, 0]);
    if (nm[0] * (fc[0] - cx) + nm[1] * (fc[1] - cy) + nm[2] * (fc[2] - cz) < 0) nm = nm.map(v => -v);
    const lit = 0.52 + 0.5 * Math.max(0, nm[0] * LIGHT[0] + nm[1] * LIGHT[1] + nm[2] * LIGHT[2]) + tint;
    out.push({ v: f, n: nm, c: fc, base, rgb: base.map(ch => Math.min(255, ch * lit)) });
    for (const v of f) r = Math.max(r, Math.hypot(v[0] - cx, v[1] - cy, v[2] - cz));
  }
  return { kind: 'solid', x: cx, y: cy, z: cz, faces: out, r };
}
const rot = (x, z, a) => [x * Math.cos(a) - z * Math.sin(a), x * Math.sin(a) + z * Math.cos(a)];
export function box(x, y0, z, w, h, d, color, a = 0) {
  const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => { const [rx, rz] = rot(sx * w / 2, sz * d / 2, a); return [x + rx, z + rz]; });
  const lo = c.map(p => [p[0], y0, p[1]]), hi = c.map(p => [p[0], y0 + h, p[1]]);
  return solid([[hi[0], hi[1], hi[2], hi[3]], [lo[0], lo[1], hi[1], hi[0]], [lo[1], lo[2], hi[2], hi[1]], [lo[2], lo[3], hi[3], hi[2]], [lo[3], lo[0], hi[0], hi[3]]], color);
}
// A cylinder, cone or pyramid: radius r0 at the bottom, r1 at the top.
export function cyl(x, y0, z, r0, r1, h, sides, color, a = 0) {
  const ring = (r, y) => Array.from({ length: sides }, (_, i) => { const t = a + i * 2 * Math.PI / sides; return [x + r * Math.cos(t), y, z + r * Math.sin(t)]; });
  const lo = ring(r0, y0), hi = ring(Math.max(r1, 0.01), y0 + h), f = [];
  for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; f.push([lo[i], lo[j], hi[j], hi[i]]); }
  if (r1 > 0.05) f.push(hi.slice().reverse());
  return solid(f, color);
}
// A square-section bar from point a to point b.
export function strut(a, b, w, color) {
  const d = sub(b, a), l = Math.hypot(...d) || 1, u = d.map(v => v / l);
  let p = Math.abs(u[1]) > 0.9 ? cross(u, [1, 0, 0]) : cross(u, [0, 1, 0]); const pl = Math.hypot(...p); p = p.map(v => v / pl * w / 2);
  const q = cross(u, p).map(v => v / (Math.hypot(...cross(u, p)) || 1) * w / 2);
  const cs = [[1, 1], [-1, 1], [-1, -1], [1, -1]], at = o => cs.map(([s, t]) => [o[0] + p[0] * s + q[0] * t, o[1] + p[1] * s + q[1] * t, o[2] + p[2] * s + q[2] * t]);
  const A = at(a), B = at(b);
  return solid([[A[0], A[1], B[1], B[0]], [A[1], A[2], B[2], B[1]], [A[2], A[3], B[3], B[2]], [A[3], A[0], B[0], B[3]]], color);
}
// A square pyramid as ONE convex solid, its sides cut into stone courses of alternating colour (and a pale capstone).
// Being a single solid there is nothing to sort or overlap, so it never flickers or tears when seen from a plane.
export function pyramid(x, y0, z, half, hgt, a, c1, c2, cap, courses = 14) {
  const R = half * Math.SQRT2, corner = (i, t) => { const ang = a + Math.PI / 4 + i * Math.PI / 2; return [x + Math.cos(ang) * R * (1 - t), y0 + hgt * t, z + Math.sin(ang) * R * (1 - t)]; };
  const faces = [], tags = [];
  for (let i = 0; i < 4; i++) for (let k = 0; k < courses; k++) { const t0 = k / courses, t1 = (k + 1) / courses; faces.push([corner(i, t0), corner(i + 1, t0), corner(i + 1, t1), corner(i, t1)]); tags.push(k >= courses - 2 ? cap : k & 1 ? c2 : c1); }
  const sol = solid(faces, c1);
  sol.faces.forEach((f, n) => { const nb = hex(tags[n]), r = f.rgb[0] / (f.base[0] || 1); f.base = nb; f.rgb = nb.map(ch => Math.min(255, ch * r)); });
  return sol;
}
export function drawSolid(c, s) {
  const dx = s.x - cam.x, dy = s.y - cam.y, dz = s.z - cam.z, dist = Math.hypot(dx, dy, dz);
  for (const f of s.faces) {
    if (f.n[0] * (cam.x - f.c[0]) + f.n[1] * (cam.y - f.c[1]) + f.n[2] * (cam.z - f.c[2]) <= 0) continue;
    fillView(c, f.v.map(v => toView(v[0], v[1], v[2], [0, 0, 0]).slice()), fogged(f.rgb, dist), true);
  }
}
