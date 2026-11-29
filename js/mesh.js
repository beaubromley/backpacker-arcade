// A tiny software 3D renderer for the 2D canvas: flat-shaded polygons, a chase camera, near-plane clipping and
// painter's-algorithm depth sorting. World axes: x right, y up, z forward. Yaw turns toward +x.
import { poly, shade } from './lowpoly.js';
import { W } from './kit.js';

const NEAR = 3;
const LIGHT = (() => { const v = [-0.4, 0.85, -0.35], m = Math.hypot(...v); return v.map(a => a / m); })();

export const makeCamera = () => ({ x: 0, y: 20, z: -50, yaw: 0, pitch: 0.3, f: 300, cx: W / 2, cy: 215 });
export function toCam(cam, x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z, sy = Math.sin(cam.yaw), cyw = Math.cos(cam.yaw);
  const xc = dx * cyw - dz * sy, z0 = dx * sy + dz * cyw, cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  return [xc, dy * cp + z0 * sp, z0 * cp - dy * sp];
}
// A world point on the screen, with its depth. Null if it is behind the camera.
export function project(cam, x, y, z) {
  const [xc, yc, zc] = toCam(cam, x, y, z);
  return zc < NEAR ? null : { x: cam.cx + cam.f * xc / zc, y: cam.cy - cam.f * yc / zc, z: zc, s: cam.f / zc };
}
// Local model coordinates to world: roll about z, then pitch about x (positive = nose up), then yaw about y.
export function xform(p, pose) {
  let [x, y, z] = p;
  if (pose.roll) { const c = Math.cos(pose.roll), s = Math.sin(pose.roll); [x, y] = [x * c - y * s, x * s + y * c]; }
  if (pose.pitch) { const a = -pose.pitch, c = Math.cos(a), s = Math.sin(a); [y, z] = [y * c - z * s, y * s + z * c]; }
  if (pose.yaw) { const c = Math.cos(pose.yaw), s = Math.sin(pose.yaw); [x, z] = [x * c + z * s, -x * s + z * c]; }
  return [x + (pose.x ?? 0), y + (pose.y ?? 0), z + (pose.z ?? 0)];
}

export class Scene3D {
  constructor(cam) { this.cam = cam; this.items = []; }
  // Faces are { pts: [[x,y,z]...], color, glow? } in model space.
  // A face may carry `core` (a point inside its solid: faces turned away from the camera are skipped) and `bias` (added to its depth when sorting).
  add(faces, pose = {}) { for (const f of faces) this.face(f.pts.map(p => xform(p, pose)), f.color, f.glow, f.core && xform(f.core, pose), f.bias); }
  face(world, color, glow, core, bias = 0) {
    const cam = this.cam;
    let cs = world.map(p => toCam(cam, p[0], p[1], p[2]));
    if (cs.every(p => p[2] < NEAR)) return;
    if (cs.some(p => p[2] < NEAR)) { cs = clipNear(cs); if (cs.length < 3) return; }
    const pts = cs.map(p => [cam.cx + cam.f * p[0] / p[2], cam.cy - cam.f * p[1] / p[2]]);
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    for (const p of pts) { if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0]; if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1]; }
    if (maxX < -20 || minX > 380 || maxY < -20 || minY > 540) return;
    if ((maxX - minX) < 0.4 && (maxY - minY) < 0.4) return;
    // Shade by which way the face points, flipped to face the camera.
    const a = world[0], b = world[1], c = world[2];
    let nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const m = Math.hypot(nx, ny, nz) || 1; nx /= m; ny /= m; nz /= m;
    const toCamDot = nx * (cam.x - a[0]) + ny * (cam.y - a[1]) + nz * (cam.z - a[2]);
    if (core && toCamDot * (nx * (core[0] - a[0]) + ny * (core[1] - a[1]) + nz * (core[2] - a[2])) > 0) return;
    if (toCamDot < 0) { nx = -nx; ny = -ny; nz = -nz; }
    const lit = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2], amount = glow ? 0.1 : clamp((lit - 0.45) * 0.62, -0.38, 0.26);
    let depth = 0; for (const p of cs) depth += p[2]; depth /= cs.length;
    this.items.push({ d: depth + bias, col: shade(color, amount), pts });
  }
  flush(c) {
    this.items.sort((p, q) => q.d - p.d);
    for (const it of this.items) poly(c, it.col, it.pts);
    this.items.length = 0;
  }
}
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
function clipNear(poly3) {
  const out = [];
  for (let i = 0; i < poly3.length; i++) {
    const p = poly3[i], q = poly3[(i + 1) % poly3.length], pin = p[2] >= NEAR, qin = q[2] >= NEAR;
    if (pin) out.push(p);
    if (pin !== qin) { const t = (NEAR - p[2]) / (q[2] - p[2]); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, NEAR]); }
  }
  return out;
}

// ---- Shapes, in model space.
export function box(cx, cy, cz, w, h, d, color, top) {
  const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy, y1 = cy + h, z0 = cz - d / 2, z1 = cz + d / 2;
  return [
    { pts: [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], color: top ?? color },
    { pts: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], color }, { pts: [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], color },
    { pts: [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], color }, { pts: [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], color },
  ];
}
// A cylinder lying along x, centered at (cx, cy, cz). Spin turns it about its axis, steer turns the whole wheel about y.
export function wheel(cx, cy, cz, r, w, sides, spin, steer, tire, rim, stripe) {
  const faces = [], cs = Math.cos(steer), sn = Math.sin(steer);
  const at = (x, y, z) => [cx + (x * cs + z * sn), cy + y, cz + (-x * sn + z * cs)];
  const ring = (rad, x) => Array.from({ length: sides }, (_, i) => { const a = spin + i / sides * Math.PI * 2; return [x, Math.sin(a) * rad, Math.cos(a) * rad]; });
  const L = ring(r, -w / 2), R = ring(r, w / 2);
  const core = at(0, 0, 0);
  for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; faces.push({ pts: [at(...L[i]), at(...L[j]), at(...R[j]), at(...R[i])], color: i % 2 ? tire : stripe, core }); }
  // Solid ends: a full tire disc, then the rim and hub drawn on top of it.
  for (const x of [-w / 2, w / 2]) {
    const rad = [[r, tire, 0], [r * 0.62, rim, -0.3], [r * 0.2, stripe, -0.6]];
    for (const [rr, col, bias] of rad) faces.push({ pts: ring(rr, x).map(p => at(...p)), color: col, core, bias });
  }
  return faces;
}
// A ramp rising along +z from the ground at z = 0 to height h at z = len, with a stripe every so often.
export function wedge(w, len, h, c1, c2) {
  const faces = [], n = 6;
  for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; faces.push({ pts: [[-w / 2, h * a, len * a], [w / 2, h * a, len * a], [w / 2, h * b, len * b], [-w / 2, h * b, len * b]], color: i % 2 ? c2 : c1 }); }
  const core = [0, h * 0.25, len * 0.75], back = len * 0.6;
  for (const f of faces) f.core = core;
  faces.push({ pts: [[-w / 2, h, len], [w / 2, h, len], [w / 2, 0, len], [-w / 2, 0, len]], color: '#6a5a4a', core });
  // The side walls sort behind the surface strips so they can never paint over the slope.
  faces.push({ pts: [[-w / 2, 0, 0], [-w / 2, h, len], [-w / 2, 0, len]], color: '#7a6a5a', core, bias: back }); faces.push({ pts: [[w / 2, 0, 0], [w / 2, h, len], [w / 2, 0, len]], color: '#7a6a5a', core, bias: back });
  return faces;
}
