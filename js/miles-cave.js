// Caves for Miles: walk into a rocky hillside entrance and you are inside a dark winding cave of tunnels and glowing chambers,
// with stalactites, crystals, bats and a treasure chest at the very end. The cave is its own little place (a path of round rooms
// joined by tunnels); the world outside waits where you left it.
import { W, H } from './kit.js';
import { cam, setCam, toView, fillView, fogged, project, drawSolid, cyl, box, hex } from './mini3d.js';
import { drawParts, boyParts } from './miles-models.js';
import { birdParts } from './miles-animals.js';

const TAU = Math.PI * 2;
const ih = (a, b, s) => { let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(s, 2246822519)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const GREYS = ['#6a6762', '#5d5a56', '#77746e', '#53504c', '#69645c'], CRYS = ['#7fe0ff', '#ff8ae8', '#9dff9a', '#ffd77a'];

// Clearance: how far inside the cave a point is (negative = in the rock). The cave is a chain of round rooms and tunnels.
function clearance(nodes, x, z) {
  let best = -1e9, bi = 0;
  for (let i = 0; i < nodes.length - 1; i++) {
    const a = nodes[i], b = nodes[i + 1], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz, u = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2)), px = a.x + dx * u, pz = a.z + dz * u, r = a.r + (b.r - a.r) * u, c = r - Math.hypot(x - px, z - pz);
    if (c > best) { best = c; bi = i; }
  }
  return { c: best, seg: bi };
}
function nearestOnPath(nodes, x, z, seg) {
  const a = nodes[seg], b = nodes[seg + 1], dx = b.x - a.x, dz = b.z - a.z, u = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
  return [a.x + dx * u, a.z + dz * u, a.r + (b.r - a.r) * u];
}

// How high the floor is at a point: the cave runs downhill, so the deeper rooms are lower.
function floorAt(nodes, x, z, seg = clearance(nodes, x, z).seg) {
  const a = nodes[seg], b = nodes[seg + 1], dx = b.x - a.x, dz = b.z - a.z, u = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
  return a.y + (b.y - a.y) * u;
}
export const floorY = floorAt;

export function makeCave(key, seed = 1) {
  const sd = Math.floor(ih(key.length, key.charCodeAt(1) || 3, seed) * 9999) + [...key].reduce((n, ch) => n + ch.charCodeAt(0), 0), r = (k, j = 0) => ih(sd, k, j + 77);
  const nodes = [{ x: 0, z: -14, r: 12, y: 0 }, { x: 0, z: 28, r: 13, y: 0 }];
  let hd = 0; const count = 7 + Math.floor(r(1) * 3);
  for (let i = 2; i < count; i++) {
    const p = nodes[nodes.length - 1], room = i % 2 === 0; hd += (r(10 + i) - 0.5) * 1.5; if (Math.abs(hd) > 1.1) hd *= 0.5;
    nodes.push({ x: p.x + Math.sin(hd) * (60 + r(30 + i) * 40), z: p.z + Math.cos(hd) * (60 + r(30 + i) * 40), r: room ? 30 + r(50 + i) * 12 : 13 + r(60 + i) * 3, y: -(i - 1) * (9 + r(70 + i) * 6) });
  }
  // The way through: a last tunnel leads on from the final room to a second light, and out into the other cave mouth.
  const lastRoom = nodes[nodes.length - 1], exitHd = hd + (r(90) - 0.5) * 0.6;
  nodes.push({ x: lastRoom.x + Math.sin(exitHd) * 80, z: lastRoom.z + Math.cos(exitHd) * 80, r: 13, y: lastRoom.y });
  const rocks = [], seen = new Set();
  const addRock = (x, z, rr, big) => {
    const gk = `${Math.round(x / 8)},${Math.round(z / 8)}`; if (seen.has(gk)) return; seen.add(gk);
    const i = rocks.length, h = (big ? 36 : 16) + r(100 + i) * (big ? 22 : 14), r0 = (big ? 13 : 8) + r(200 + i) * 5, col = GREYS[Math.floor(r(300 + i) * GREYS.length)];
    rocks.push(cyl(x, floorAt(nodes, x, z) - 2, z, r0, r0 * 0.38, h, 6, col, r(400 + i) * 3));
  };
  for (let i = 0; i < nodes.length - 1; i++) {
    const a = nodes[i], b = nodes[i + 1], len = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / len, nz = (b.x - a.x) / len;
    for (let s = 0; s <= len; s += 9) { const u = s / len, px = a.x + (b.x - a.x) * u, pz = a.z + (b.z - a.z) * u, rr = a.r + (b.r - a.r) * u; for (const o of [-1, 1]) for (const [off, big] of [[5, false], [17, true]]) { const x = px + nx * o * (rr + off), z = pz + nz * o * (rr + off); if (clearance(nodes, x, z).c < -off + 2.5 - (big ? 1 : 0)) addRock(x, z, rr, big); } }
  }
  for (const n of nodes) for (let t = 0; t < TAU; t += 0.3) for (const [off, big] of [[5, false], [17, true]]) { const x = n.x + Math.cos(t) * (n.r + off), z = n.z + Math.sin(t) * (n.r + off); if (clearance(nodes, x, z).c < -off + 2.5 - (big ? 1 : 0)) addRock(x, z, n.r, big); }
  // Dead end behind the entrance and a wall of light where the way out is.
  const stal = [], crystals = [];
  for (let k = 0; k < 70; k++) { const n = nodes[1 + Math.floor(r(500 + k) * (nodes.length - 1))], a = r(600 + k) * TAU, d = r(700 + k) * n.r * 0.85, x = n.x + Math.cos(a) * d, z = n.z + Math.sin(a) * d; if (clearance(nodes, x, z).c < 4) continue;
    const h = 8 + r(800 + k) * 14, fy = floorAt(nodes, x, z); if (k % 2) stal.push(cyl(x, fy + 40 - h, z, 0.4, 3.4 + r(900 + k) * 2, h, 5, '#6f6b66')); else stal.push(cyl(x, fy - 1, z, 3.6 + r(950 + k) * 2, 0.4, h * 0.8, 5, '#6a665f')); }
  for (let i = 2; i < nodes.length; i += 1) { const n = nodes[i], m = i % 2 === 0 ? 4 : 1; for (let k = 0; k < m; k++) { const a = r(1000 + i * 9 + k) * TAU, d = n.r * (0.5 + r(1100 + i * 9 + k) * 0.4), col = CRYS[(i + k) % 4]; { const cx = n.x + Math.cos(a) * d, cz = n.z + Math.sin(a) * d; crystals.push({ x: cx, z: cz, y: floorAt(nodes, cx, cz), col, h: 5 + r(1200 + i * 9 + k) * 7 }); } } }
  const solids = [...rocks, ...stal];
  for (const q of crystals) { const h = q.h, y0 = q.y - 1; solids.push(cyl(q.x, y0, q.z, 2.2, 0.2, h, 5, q.col, 0.4), cyl(q.x + 2.4, y0, q.z + 1, 1.5, 0.2, h * 0.65, 5, q.col, 1), cyl(q.x - 2.2, y0, q.z - 1.2, 1.3, 0.2, h * 0.55, 5, q.col, 2)); }
  const last = lastRoom, exitN = nodes[nodes.length - 1], chest = { x: last.x, z: last.z, y: last.y, got: false };
  const bats = []; for (let i = 0; i < 6; i++) { const n = nodes[2 + (i % (nodes.length - 2))]; bats.push({ id: `bat${i}`, kind: 'bat', fly: true, cx: n.x, cz: n.z, cr: n.r * 0.55, alt: n.y + 18 + r(1300 + i) * 8, a: r(1400 + i) * TAU, w: (i % 2 ? 1 : -1) * (0.5 + r(1500 + i) * 0.4), ph: r(1600 + i) * 6, x: n.x, z: n.z, y: 20, yaw: 0 }); }
  const depth = -last.y;
  return { key, nodes, solids, crystals, chest, bats, depth, light: box(0, 0, -30, 26, 18, 2, '#fff1c0'), exitPos: exitN, light2: box(exitN.x + Math.sin(exitHd) * 16, exitN.y, exitN.z + Math.cos(exitHd) * 16, 26, 18, 2, '#fff1c0', -exitHd), exitHd };
}

// ---- Walking about inside.
export function caveStep(g, dt, t, inp, runMax, runSpr) {
  const C = g.cave, f = [Math.sin(g.camYaw), Math.cos(g.camYaw)], r = [Math.cos(g.camYaw), -Math.sin(g.camYaw)];
  const wx = f[0] * inp.fwd + r[0] * inp.side, wz = f[1] * inp.fwd + r[1] * inp.side, m = Math.min(1, Math.hypot(wx, wz)), want = inp.gas && !g.tired && m > 0.3;
  g.sprintK += ((want ? 1 : 0) - g.sprintK) * Math.min(1, 7 * dt);
  if (want) g.stamina = Math.max(0, g.stamina - 22 * dt); else g.stamina = Math.min(100, g.stamina + (m > 0.1 ? 10 : 24) * dt);
  if (g.stamina <= 0) g.tired = true; else if (g.tired && g.stamina > 30) g.tired = false;
  const target = (runMax + (runSpr - runMax) * g.sprintK) * 0.8 * Math.min(1, m * 1.12);
  let dx = 0, dz = 0; if (m > 0.02) { dx = wx / Math.hypot(wx, wz); dz = wz / Math.hypot(wx, wz); }
  const k = Math.min(1, 9 * dt); g.vx += (dx * target - g.vx) * k; g.vz += (dz * target - g.vz) * k;
  if (m > 0.1) { let d = Math.atan2(wx, wz) - g.yaw; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; g.yaw += d * Math.min(1, 13 * dt); }
  const ox = g.x, oz = g.z; g.x += g.vx * dt; g.z += g.vz * dt;
  const cl = clearance(C.nodes, g.x, g.z); if (cl.c < 3.5) { const [px, pz, rr] = nearestOnPath(C.nodes, g.x, g.z, cl.seg), d = Math.hypot(g.x - px, g.z - pz) || 1, lim = Math.max(2, rr - 3.5); g.x = px + (g.x - px) / d * lim; g.z = pz + (g.z - pz) / d * lim; }
  { const fy = floorAt(C.nodes, g.x, g.z); if (g.cj) { g.cj.v -= 72 * (g.gk ?? 1) * dt; g.cj.h = Math.max(0, g.cj.h + g.cj.v * dt); if (g.cj.h <= 0 && g.cj.v < 0) g.cj = null; } g.y += (fy + (g.cj ? g.cj.h : 0) - g.y) * Math.min(1, (g.cj ? 40 : 14) * dt); } const sp = Math.hypot(g.vx, g.vz); g.speed = sp; g.ph += sp * dt * 0.62; if (sp < 0.5) g.sprintK *= 0.9; g.pitch = 0; g.roll = 0;
  const step = Math.hypot(g.x - ox, g.z - oz); if (step < 40) g.dist += step;
  // Camera: behind and a little above, pulled in if it would end up in the rock.
  g.camYaw += ((() => { let d = g.yaw - g.camYaw; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; })()) * Math.min(1, (m > 0.3 ? 1.6 : 0.3) * dt);
  let D = 30, cx = g.x - Math.sin(g.camYaw) * D, cz = g.z - Math.cos(g.camYaw) * D;
  for (let n = 0; n < 8 && clearance(C.nodes, cx, cz).c < 1; n++) { D *= 0.8; cx = g.x - Math.sin(g.camYaw) * D; cz = g.z - Math.cos(g.camYaw) * D; }
  setCam(cx, Math.max(g.y + 13 + (30 - D) * 0.1, floorAt(C.nodes, cx, cz) + 7), cz, g.camYaw, -0.17);
  cam.fog = [4, 5, 9]; cam.near = 30; cam.far = Math.max(190, 300 + g.y * 1.1);
  // The treasure chest, and the way out.
  const ch = C.chest; if (!ch.got && Math.hypot(g.x - ch.x, g.z - ch.z) < 9) { ch.got = true; g.openChest(); }
  if (g.z < -6 && Math.abs(g.x) < 14) g.leaveCave('a');
  else if (Math.hypot(g.x - C.exitPos.x, g.z - C.exitPos.z) < 8) g.leaveCave('b');
  for (const b of C.bats) { b.a += b.w * dt; b.x = b.cx + Math.cos(b.a) * b.cr; b.z = b.cz + Math.sin(b.a) * b.cr; b.y = b.alt + Math.sin(t * 2 + b.ph) * 3; b.yaw = Math.atan2(-Math.sin(b.a) * b.w, Math.cos(b.a) * b.w); b.ph += dt * 14; }
  if (C.drip === undefined || t > C.drip) { C.drip = t + 2 + Math.random() * 4; g.sfx('drip'); }
}

// ---- Drawing: black air, a dark floor, rocks that fade into the dark, glowing crystals and a small circle of torch light.
export function drawCave(c, g) {
  const C = g.cave;
  c.fillStyle = '#05060a'; c.fillRect(0, 0, W, H);
  const gr = c.createLinearGradient(0, 0, 0, 230); gr.addColorStop(0, '#0b0d14'); gr.addColorStop(1, '#05060a'); c.fillStyle = gr; c.fillRect(0, 0, W, 230);
  // Floor tiles around the camera.
  const T = 40, i0 = Math.floor(cam.x / T), j0 = Math.floor(cam.z / T);
  const tiles = []; for (let i = i0 - 8; i <= i0 + 8; i++) for (let j = j0 - 8; j <= j0 + 8; j++) { const x = (i + 0.5) * T, z = (j + 0.5) * T; if (clearance(C.nodes, x, z).c < -30) continue; const d2 = (x - cam.x) ** 2 + (z - cam.z) ** 2; if ((x - cam.x) * cam.fx + (z - cam.z) * cam.fz < -T) continue; tiles.push([i, j, x, z, d2]); }
  tiles.sort((a, b) => b[4] - a[4]);
  for (const [i, j, x, z, d2] of tiles) { const d = Math.sqrt(d2), v = (i * 7 + j * 13) & 3, col = [58, 54, 50].map(q => q * (0.85 + v * 0.07)); const fh = (px, pz) => floorAt(C.nodes, Math.max(Math.min(px, x + 200), x - 200), pz); fillView(c, [[x - T / 2, fh(x - T / 2, z - T / 2), z - T / 2], [x + T / 2, fh(x + T / 2, z - T / 2), z - T / 2], [x + T / 2, fh(x + T / 2, z + T / 2), z + T / 2], [x - T / 2, fh(x - T / 2, z + T / 2), z + T / 2]].map(p => toView(p[0], p[1], p[2], [0, 0, 0])), fogged(col, d), true); }
  // Everything else, far to near.
  const items = [];
  for (const s of C.solids) { const dx = s.x - cam.x, dz = s.z - cam.z; if (dx * cam.fx + dz * cam.fz < -30 || dx * dx + dz * dz > 330 * 330) continue; items.push({ d: dx * dx + dz * dz, draw: () => drawSolid(c, s) }); }
  items.push({ d: (C.light.x - cam.x) ** 2 + (C.light.z - cam.z) ** 2, draw: () => drawSolid(c, C.light) });
  items.push({ d: (C.light2.x - cam.x) ** 2 + (C.light2.z - cam.z) ** 2, draw: () => drawSolid(c, C.light2) });
  { const ch = C.chest, d = (ch.x - cam.x) ** 2 + (ch.z - cam.z) ** 2; items.push({ d, draw: () => { const lid = ch.got ? 5 : 0; for (const [col, y, h, w2] of [['#8a5a2a', 0, 2.6, 4.6], ['#e0b030', 2.6, 1.2, 4.9]]) drawParts(c, [{ color: col, f: boxFaces(ch.x, ch.y + y, ch.z, w2, h + lid * (y ? 0.2 : 0), 3.4) }], { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }); } }); }
  for (const b of C.bats) { const d = (b.x - cam.x) ** 2 + (b.z - cam.z) ** 2; if (d < 300 * 300) items.push({ d, draw: () => drawParts(c, birdParts('bat', b.ph), { x: b.x, y: b.y, z: b.z, yaw: b.yaw, pitch: 0 }) }); }
  items.push({ d: (g.x - cam.x) ** 2 + (g.z - cam.z) ** 2 - 4, draw: () => drawParts(c, boyParts({ ph: g.ph, sp: Math.min(1.25, g.speed / 17), sprint: g.sprintK, t: g.now }), { x: g.x, y: g.y, z: g.z, yaw: g.yaw, pitch: 0 }) });
  items.sort((a, b) => b.d - a.d); for (const it of items) it.draw();
  // Crystal glow and torch light.
  for (const q of C.crystals) { const p = project(q.x, q.y + q.h * 0.6, q.z); if (!p || p[2] > 260 || p[0] < -60 || p[0] > W + 60) continue; const rr = 36 * 330 / p[2] * 0.5, rg = c.createRadialGradient(p[0], p[1], 1, p[0], p[1], rr), [r0, g0, b0] = hex(q.col); rg.addColorStop(0, `rgba(${r0},${g0},${b0},.45)`); rg.addColorStop(1, `rgba(${r0},${g0},${b0},0)`); c.fillStyle = rg; c.fillRect(p[0] - rr, p[1] - rr, rr * 2, rr * 2); }
  const me = project(g.x, g.y + 4, g.z); if (me) { const lg = c.createRadialGradient(me[0], me[1], 20, me[0], me[1], 300); lg.addColorStop(0, 'rgba(255,200,120,0.10)'); lg.addColorStop(0.45, 'rgba(0,0,0,0.25)'); lg.addColorStop(1, 'rgba(0,0,0,0.88)'); c.fillStyle = lg; c.fillRect(0, 0, W, H); }
}
// A plain box as faces, for the chest.
function boxFaces(x, y, z, w, h, d) {
  const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, y1 = y + h;
  return [[[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [[x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1]], [[x0, y, z0], [x1, y, z0], [x1, y1, z0], [x0, y1, z0]], [[x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0]], [[x1, y, z0], [x1, y, z1], [x1, y1, z1], [x1, y1, z0]]];
}
