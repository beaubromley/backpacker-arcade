// The flying world: a big height-field (56 x 56 cells of 150 units), landmarks as solids, and the painter's-order draw.
import { cam, toView, fillView, fogged, hex, mix, drawSolid, project, F, CX, CY } from './mini3d.js';
import { box, cyl } from './mini3d.js';

export const N = 56, S = 150, HALF = N * S / 2, V = N + 1;
export const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const hill = (x, z, cx, cz, r, h) => { const d = Math.hypot(x - cx, z - cz) / r; return d >= 1 ? 0 : h * (1 + Math.cos(Math.PI * d)) / 2; };
export const noise = (x, z, s = 1) => Math.sin(x * 0.0021 * s + 1.3) * Math.cos(z * 0.0017 * s + 0.4) + 0.6 * Math.sin((x + z) * 0.0043 * s) * Math.cos((x - z) * 0.0031 * s);
export const dseg = (px, pz, pts) => { let best = 1e9; for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz))); best = Math.min(best, Math.hypot(px - ax - dx * t, pz - az - dz * t)); } return best; };
// Carve a river or shore into the land: d is the distance from the water's edge line, w its half width.
export const carve = (h, d, w) => d < w ? -3 : d < w + 160 ? Math.max(1, h * sm(w, w + 160, d)) : h;
export const flat = (h, x, z, cx, cz, r, y) => { const t = 1 - sm(r * 0.6, r, Math.hypot(x - cx, z - cz)); return h * (1 - t) + y * t; };

const hash = (i, j) => { let h = (i * 374761393 + j * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
const DEF = { grass: '#6fae5a', grass2: '#8bbd62', sand: '#e8d9a6', rock: '#8d8a84', snow: '#f4f8fb', water: '#2f8fd0', sandH: 7, rockAt: 99999, rockSlope: 0.9, snowAt: 99999 };

export function buildWorld(place, rand) {
  const pal = { ...DEF, ...place.pal }, P = Object.fromEntries(['grass', 'grass2', 'sand', 'rock', 'snow', 'water'].map(k => [k, hex(pal[k])]));
  const raw = new Float32Array(V * V), hv = new Float32Array(V * V);
  for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) { const r = place.height((i - N / 2) * S, (j - N / 2) * S); raw[j * V + i] = r; hv[j * V + i] = Math.max(0, r); }
  const groundAt = (x, z) => {
    const u = (x + HALF) / S, v = (z + HALF) / S; if (u < 0 || v < 0 || u > N || v > N) return 0;
    const i = Math.min(N - 1, Math.floor(u)), j = Math.min(N - 1, Math.floor(v)), fu = u - i, fv = v - j, a = hv[j * V + i], b = hv[j * V + i + 1], c = hv[(j + 1) * V + i], d = hv[(j + 1) * V + i + 1];
    return a * (1 - fu) * (1 - fv) + b * fu * (1 - fv) + c * (1 - fu) * fv + d * fu * fv;
  };
  const cellCol = new Array(N * N), cellWater = new Uint8Array(N * N * 2);
  const colorAt = (x, z, h, slope, n) => {
    if (place.colorAt) { const o = place.colorAt(x, z, h, slope, n); if (o) return hex(o); }
    let c;
    if (h > pal.snowAt) c = P.snow; else if (slope > pal.rockSlope || h > pal.rockAt) c = mix(P.rock, P.snow, sm(pal.snowAt - 200, pal.snowAt, h) * 0.6);
    else if (h < pal.sandH) c = P.sand; else c = mix(P.grass, P.grass2, n);
    const k = 0.93 + 0.14 * n; return [c[0] * k, c[1] * k, c[2] * k];
  };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = raw[j * V + i], b = raw[j * V + i + 1], c = raw[(j + 1) * V + i], d = raw[(j + 1) * V + i + 1], x = (i + 0.5 - N / 2) * S, z = (j + 0.5 - N / 2) * S;
    const wa = (a < 0.2) + (b < 0.2) + (c < 0.2), wb = (d < 0.2) + (b < 0.2) + (c < 0.2), n1 = hash(i, j), n2 = hash(j, i + 91);
    cellWater[(j * N + i) * 2] = wa >= 2 ? 1 : 0; cellWater[(j * N + i) * 2 + 1] = wb >= 2 ? 1 : 0;
    const sl = (m, n) => Math.abs(m - n) / S;
    cellCol[j * N + i] = [colorAt(x, z, (a + b + c) / 3, Math.max(sl(a, b), sl(a, c)), n1), colorAt(x, z, (d + b + c) / 3, Math.max(sl(d, b), sl(d, c)), n2)];
  }
  const lightOf = (p, q, r) => { // flat shade a triangle of the height field
    const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; n = n.map(t => t / l); if (n[1] < 0) n = n.map(t => -t);
    return 0.62 + 0.46 * Math.max(0, n[0] * 0.45 + n[1] * 0.8 + n[2] * 0.35) / 1.0;
  };
  const shadeA = new Float32Array(N * N), shadeB = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const p = (ii, jj) => [ii * S, hv[jj * V + ii], jj * S];
    shadeA[j * N + i] = lightOf(p(i, j), p(i + 1, j), p(i, j + 1)); shadeB[j * N + i] = lightOf(p(i + 1, j + 1), p(i, j + 1), p(i + 1, j));
  }
  const cells = Array.from({ length: N * N }, () => []), dyn = Array.from({ length: N * N }, () => []);
  const cellOf = (x, z) => { const i = Math.floor((x + HALF) / S), j = Math.floor((z + HALF) / S); return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i; };
  const w = { place, raw, hv, groundAt, cells, dyn, cellOf, colliders: [], labels: [], pal, P, shadeA, shadeB, cellCol, cellWater, rand, rings: [], coins: [], water: hex(pal.water) };
  w.add = o => { const k = cellOf(o.x, o.z); if (k >= 0) cells[k].push(o); return o; };
  w.addDyn = o => { const k = cellOf(o.x, o.z); o.cell = k; if (k >= 0) dyn[k].push(o); return o; };
  const api = {
    add: w.add, g: groundAt, rnd: rand, box, cyl, col: (x, z, r, h, cone = false) => w.colliders.push({ x, z, r, h, cone }), label: (x, z, name) => w.labels.push({ x, z, name }),
    town(cx, cz, r, n, o = {}) {
      const cols = o.cols ?? ['#e9dcc3', '#d9c9a8', '#cdbb98'], [wmin, wmax] = o.w ?? [14, 26], [hmin, hmax] = o.h ?? [10, 30];
      for (let k = 0; k < n; k++) {
        const a = rand() * 6.283, rr = Math.sqrt(rand()) * r, x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr, g = groundAt(x, z);
        if (g < 2.5 || (o.avoid && o.avoid(x, z)) || Math.abs(x) > HALF - 200 || Math.abs(z) > HALF - 200) continue;
        const ww = wmin + rand() * (wmax - wmin), dd = wmin + rand() * (wmax - wmin), hh = hmin + rand() * (hmax - hmin), rot = o.rot ?? 0, col = cols[Math.floor(rand() * cols.length)];
        w.add(box(x, g - 1, z, ww, hh, dd, col, rot));
        if (o.roof) w.add(cyl(x, g - 1 + hh, z, Math.max(ww, dd) * 0.72, 0.4, hh * 0.35 + 3, 4, o.roof, Math.PI / 4 + rot));
      }
    },
    trees(cx, cz, r, n, o = {}) {
      for (let k = 0; k < n; k++) {
        const a = rand() * 6.283, rr = Math.sqrt(rand()) * r, x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr, g = groundAt(x, z);
        if (g < 3 || (o.avoid && o.avoid(x, z)) || Math.abs(x) > HALF - 200 || Math.abs(z) > HALF - 200) continue;
        const s = (o.s ?? 1) * (0.8 + rand() * 0.6);
        if (o.kind === 'palm') { w.add(cyl(x, g - 1, z, 3 * s, 2 * s, 30 * s, 5, '#8a6a46')); w.add(cyl(x, g + 28 * s, z, 16 * s, 2, 6 * s, 6, '#4f9a4a')); }
        else if (o.kind === 'pine') { w.add(cyl(x, g - 1, z, 2.5 * s, 2 * s, 30 * s, 5, '#7a5a3a')); w.add(cyl(x, g + 26 * s, z, 20 * s, 2, 10 * s, 7, '#4a8a52')); }
        else if (o.kind === 'blossom') { w.add(cyl(x, g - 1, z, 2.5 * s, 2 * s, 14 * s, 5, '#6a4a3a')); w.add(cyl(x, g + 12 * s, z, 14 * s, 3, 16 * s, 6, '#f2a6c0')); }
        else { w.add(cyl(x, g - 1, z, 12 * s, 1, 34 * s, 6, o.col ?? '#3f8a4c')); }
      }
    },
  };
  place.build(api, w);
  return w;
}

// ---- Drawing. Cells are walked far to near so nearer ground covers farther things.
const order = (c, lo, hi) => { const a = []; for (let i = lo; i < c; i++) a.push(i); for (let i = hi; i > c; i--) a.push(i); a.push(c); return a; };
const tv = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
export function drawWorld(c, w, drawDyn, atCell) {
  const R = Math.ceil(cam.far / S), ci = Math.floor((cam.x + HALF) / S), cj = Math.floor((cam.z + HALF) / S);
  const i0 = Math.max(0, ci - R), i1 = Math.min(N - 1, ci + R), j0 = Math.max(0, cj - R), j1 = Math.min(N - 1, cj + R);
  const cI = Math.min(N - 1, Math.max(0, ci)), cJ = Math.min(N - 1, Math.max(0, cj));
  const stamp = new Map(), view = (ii, jj) => { const k = jj * V + ii; let o = stamp.get(k); if (!o) { o = toView(ii * S - HALF, w.hv[k], jj * S - HALF, [0, 0, 0]); stamp.set(k, o); } return o; };
  const wc = w.water;
  for (const i of order(cI, i0, i1)) for (const j of order(cJ, j0, j1)) {
    const x = (i + 0.5) * S - HALF, z = (j + 0.5) * S - HALF, vc = toView(x, 0, z, [0, 0, 0]);
    if (vc[2] < -S * 3 || vc[2] > cam.far + S) continue;
    if (Math.abs(vc[0]) > (Math.max(vc[2], 0) + S * 4) * 1.15 + 700) continue;
    const k = j * N + i, dist = Math.hypot(vc[0], vc[2]);
    const a = view(i, j), b = view(i + 1, j), cc = view(i, j + 1), d = view(i + 1, j + 1), ws = w.cellWater;
    const col = w.cellCol[k], wsA = ws[k * 2], wsB = ws[k * 2 + 1];
    if (wsA && wsB) fillView(c, [a, b, d, cc], fogged([wc[0] * (0.95 + 0.1 * ((i + j) & 1)), wc[1] * (0.95 + 0.1 * ((i + j) & 1)), wc[2]], dist), true);
    else {
      const sa = w.shadeA[k], sb = w.shadeB[k];
      fillView(c, [a, b, cc], fogged(wsA ? wc : [col[0][0] * sa, col[0][1] * sa, col[0][2] * sa], dist), true);
      fillView(c, [d, cc, b], fogged(wsB ? wc : [col[1][0] * sb, col[1][1] * sb, col[1][2] * sb], dist), true);
    }
    if (atCell && atCell(i, j, c)) { /* a hook for a shadow on this cell */ }
    const list = w.cells[k], dl = w.dyn[k];
    if (list.length || dl.length) {
      const items = dl.length ? list.concat(dl) : list.slice();
      items.sort((p, q) => ((q.x - cam.x) ** 2 + (q.z - cam.z) ** 2) - ((p.x - cam.x) ** 2 + (p.z - cam.z) ** 2));
      for (const o of items) { if (o.kind === 'solid') { const ddx = o.x - cam.x, ddz = o.z - cam.z; if (ddx * cam.fx + ddz * cam.fz < -o.r) continue; drawSolid(c, o); } else drawDyn(c, o); }
    }
  }
  void tv;
}
export { project, F, CX, CY };
