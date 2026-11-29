// Ten places to fly over. Each has a height function (negative means water), landmarks built from solids,
// a start, and a chain of rings that leads you past the sights.
import { box, cyl, strut } from './mini3d.js';
import { hill, noise, dseg, carve, flat, sm, HALF } from './world.js';

const TAU = Math.PI * 2;
const land = (x, z) => 0;
// ---- Shared landmark builders.
function statue(a, x, z, s, rot = 0) {
  const y = a.g(x, z) - 3;
  a.add(box(x, y, z, 24 * s, 34 * s, 24 * s, '#c9ccc2', rot)); a.add(cyl(x, y + 34 * s, z, 9 * s, 5 * s, 64 * s, 8, '#f1f1ea'));
  a.add(box(x, y + 84 * s, z, 108 * s, 7 * s, 7 * s, '#f1f1ea', rot)); a.add(cyl(x, y + 97 * s, z, 4.5 * s, 3.5 * s, 11 * s, 8, '#e4e4da'));
  a.add(box(x, y + 80 * s, z, 22 * s, 10 * s, 12 * s, '#f1f1ea', rot));
}
function tower(a, x, z, levels, colors, w = 7, flatTop = []) {
  const g = a.g(x, z) - 2;
  for (let i = 0; i < levels.length - 1; i++) {
    const [h0, y0] = levels[i], [h1, y1] = levels[i + 1];
    for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) a.add(strut([x + sx * h0, g + y0, z + sz * h0], [x + sx * h1, g + y1, z + sz * h1], w, colors[i % colors.length]));
    const q = [[1, 1], [-1, 1], [-1, -1], [1, -1]]; for (let k = 0; k < 4; k++) { const p = q[k], r = q[(k + 1) % 4]; a.add(strut([x + p[0] * h1, g + y1, z + p[1] * h1], [x + r[0] * h1, g + y1, z + r[1] * h1], w * 0.8, colors[i % colors.length])); }
  }
  for (const [hw, y] of flatTop) a.add(box(x, g + y, z, hw * 2, 8, hw * 2, '#4a4540'));
}
function pyramid(a, x, z, base, h, color) { a.add(cyl(x, a.g(x, z) - 2, z, base * 0.7071, 0.3, h, 4, color, Math.PI / 4)); a.col(x, z, base * 0.55, h, true); }
function suspension(a, [x0, z0], [x1, z1], deckY, towerH, towerAt, color, wid = 16) {
  const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len, ang = Math.atan2(dz, dx), px = -uz, pz = ux;
  const at = s => [x0 + dx * s, z0 + dz * s];
  const [c0, c1] = [at(0.5), at(0.5)];
  a.add(box(c0[0], deckY - 4, c1[1], len, 7, wid, color, ang));
  const tops = towerAt.map(s => { const [tx, tz] = at(s); for (const o of [-1, 1]) a.add(box(tx + px * o * wid * 0.8, deckY - 8, tz + pz * o * wid * 0.8, 9, towerH, 9, color, ang)); for (const f of [0.35, 0.7, 0.97]) a.add(box(tx, deckY + towerH * f - 8, tz, 6, 7, wid * 1.8, color, ang + Math.PI / 2)); return [tx, tz]; });
  const [t0, t1] = [towerAt[0], towerAt[1]], top = deckY + towerH - 8, sag = deckY + 14;
  for (const o of [-1, 1]) {
    const pts = [];
    for (let k = 0; k <= 10; k++) { const s = t0 + (t1 - t0) * k / 10, u = (2 * k / 10 - 1) ** 2; pts.push([...at(s), sag + (top - sag) * u]); }
    for (let k = 0; k <= 5; k++) { pts.unshift([...at(t0 * (1 - k / 5) ** 1.0 * 0 + t0 - t0 * k / 5), top - (top - deckY) * (k / 5) ** 1.5]); pts.push([...at(t1 + (1 - t1) * k / 5), top - (top - deckY) * (k / 5) ** 1.5]); }
    pts.sort((p, q) => (p[0] - x0) * ux + (p[1] - z0) * uz - ((q[0] - x0) * ux + (q[1] - z0) * uz));
    for (let k = 0; k < pts.length - 1; k++) a.add(strut([pts[k][0] + px * o * wid * 0.8, pts[k][2], pts[k][1] + pz * o * wid * 0.8], [pts[k + 1][0] + px * o * wid * 0.8, pts[k + 1][2], pts[k + 1][1] + pz * o * wid * 0.8], 2.6, color));
    for (let k = 1; k < pts.length - 1; k += 2) a.add(strut([pts[k][0] + px * o * wid * 0.8, pts[k][2], pts[k][1] + pz * o * wid * 0.8], [pts[k][0] + px * o * wid * 0.8, deckY, pts[k][1] + pz * o * wid * 0.8], 1.2, color));
  }
  return tops;
}

export const PLACES = [
  { // ---- Rio de Janeiro
    id: 'rio', name: 'Rio de Janeiro', blurb: 'Fly past Christ the Redeemer, Sugarloaf and Copacabana beach.', seconds: 100,
    sky: ['#4fa9ea', '#d9f0ff'], fog: '#cfe7f5', pal: { grass: '#4c9a52', grass2: '#6fb35a', sand: '#f1dfa4', water: '#2a95c9', sandH: 9, rockAt: 650, rockSlope: 1.1 },
    height(x, z) {
      const base = 14 + noise(x, z) * 8, d = Math.min(z + 1500 - 250 * Math.sin(x * 0.002), Math.hypot(x - 1400, z + 300) - 1100);
      return carve(base, d, 0) + hill(x, z, -700, 900, 1000, 760) + hill(x, z, 1500, -1100, 420, 360) + hill(x, z, -2300, 100, 900, 330) + hill(x, z, 400, 2300, 1100, 280);
    },
    build(a) {
      statue(a, -700, 900, 3.2); a.col(-700, 900, 50, 420); a.label(-700, 900, 'Christ the Redeemer');
      a.label(1500, -1100, 'Sugarloaf Mountain'); a.label(100, -1100, 'Copacabana Beach');
      a.town(-200, -200, 1700, 330, { cols: ['#f2e6c9', '#e9a96a', '#d96b5b', '#6fb0c8', '#f0d36a', '#d9d4c8'], roof: '#c0613a', avoid: (x, z) => Math.hypot(x + 700, z - 900) < 500 || z < -1100 });
      a.town(-900, 700, 800, 110, { cols: ['#e7b36b', '#d9806a', '#9ac2d6'], h: [8, 16], w: [10, 16], roof: '#a24c2e' });
      a.trees(-700, 900, 1700, 260, { s: 1.1 }); a.trees(-2300, 100, 900, 120);
    },
    start: { x: -1500, z: -1250, yaw: Math.PI / 2, agl: 150 },
    rings: [[-900, -1000, 140], [-100, -850, 130], [600, -950, 140], [1500, -1100, 160], [1900, -300, 170], [1000, 300, 160], [200, 600, 170], [-700, 900, 190], [-1500, 1300, 220], [-2100, 300, 190], [-1300, -300, 150], [-600, -1000, 120]],
  },
  { // ---- Paris
    id: 'paris', name: 'Paris', blurb: 'Thread the Eiffel Tower, the Arc de Triomphe and Notre-Dame along the Seine.', seconds: 100,
    sky: ['#7fb6e6', '#f0f2f4'], fog: '#e0e6ec', pal: { grass: '#74b05c', grass2: '#94c26a', sand: '#d9d2bc', water: '#4f8fb8', sandH: 5 },
    river: [[-4200, 700], [-2500, 300], [-1200, -500], [-300, -400], [500, -100], [1200, 600], [2200, 900], [4200, 300]],
    height(x, z) { return carve(8 + noise(x, z, 1.5) * 4, dseg(x, z, this.river), 120) + hill(x, z, 900, 1500, 560, 190); },
    build(a) {
      tower(a, -500, -800, [[62, 0], [30, 110], [14, 200], [5, 300], [1.5, 330]], ['#6e5f50'], 8, [[34, 110], [20, 200]]);
      a.label(-500, -800, 'Eiffel Tower');
      // Arc de Triomphe.
      const ax = -1400, az = 600, g = a.g(ax, az) - 2; a.add(box(ax - 38, g, az, 16, 52, 40, '#d9cfb6')); a.add(box(ax + 38, g, az, 16, 52, 40, '#d9cfb6')); a.add(box(ax, g + 32, az, 92, 22, 40, '#d9cfb6')); a.label(ax, az, 'Arc de Triomphe');
      // Notre-Dame and Sacre-Coeur.
      const nx = 600, nz = -250, ng = a.g(nx, nz) - 2; a.add(box(nx, ng, nz, 100, 30, 36, '#cfc5ad')); a.add(box(nx - 34, ng, nz + 24, 22, 66, 22, '#cfc5ad')); a.add(box(nx + 34, ng, nz + 24, 22, 66, 22, '#cfc5ad')); a.add(cyl(nx, ng + 30, nz - 6, 5, 0.5, 52, 6, '#9fb0b8')); a.label(nx, nz, 'Notre-Dame');
      const sx = 900, sz = 1500, sg = a.g(sx, sz) - 2; a.add(cyl(sx, sg, sz, 26, 24, 26, 12, '#f4f0e6')); a.add(cyl(sx, sg + 26, sz, 22, 3, 40, 12, '#f8f6ee')); for (const [dx, dz] of [[-30, 0], [30, 0], [0, 30]]) a.add(cyl(sx + dx, sg, sz + dz, 11, 2, 36, 8, '#f4f0e6')); a.label(sx, sz, 'Sacre-Coeur');
      a.add(box(100, a.g(100, 300), 300, 220, 22, 60, '#d7cdb2')); a.add(cyl(100, a.g(100, 300), 300, 20, 0.4, 20, 4, '#9fd0e0', Math.PI / 4));
      const riverAvoid = (x, z) => dseg(x, z, this.river) < 190 || Math.hypot(x + 500, z + 800) < 170 || Math.hypot(x + 1400, z - 600) < 90;
      a.town(0, 200, 2800, 560, { cols: ['#eee3c8', '#e3d6b6', '#d8cdb0', '#f1ebdb'], roof: '#6f7f95', h: [22, 40], w: [16, 30], avoid: riverAvoid });
      a.trees(0, 0, 3200, 300, { avoid: riverAvoid });
    },
    start: { x: -2600, z: -1500, yaw: Math.PI / 2, agl: 120 },
    rings: [[-1800, -1300, 110], [-1000, -800, 100], [-500, -800, 52], [100, -800, 110], [650, -450, 110], [250, 350, 130], [-500, 700, 140], [-1400, 600, 36], [-1700, 1600, 160], [200, 1600, 190], [900, 1500, 140], [1500, 900, 150]],
  },
  { // ---- New York
    id: 'nyc', name: 'New York City', blurb: 'Skyscrapers, the Statue of Liberty and the Brooklyn Bridge.', seconds: 100,
    sky: ['#6aa8dc', '#e8eef3'], fog: '#d8e2ec', pal: { grass: '#6aa958', grass2: '#86bb62', sand: '#cfc7ae', water: '#3c7fb5', sandH: 4 },
    height(x, z) {
      const man = 430 - Math.abs(x - z * 0.07), jersey = -2000 - 300 * Math.sin(z * 0.002) - x, brook = x - 1150 - 200 * Math.sin(z * 0.002), isle = 230 - Math.hypot(x + 900, z + 2000);
      return carve(12 + noise(x, z, 2) * 2, Math.max(man, jersey, brook, isle), 0);
    },
    build(a) {
      // Liberty on her island.
      { const x = -900, z = -2000, g = a.g(x, z) - 2, s = 1.7; a.add(box(x, g, z, 46, 26, 46, '#b9b2a2')); a.add(box(x, g + 26, z, 30, 40, 30, '#cfc8b8')); a.add(cyl(x, g + 66, z, 12 * s / 1.3, 6 * s / 1.3, 44 * s / 1.3, 8, '#6bb5a0')); a.add(strut([x + 6, g + 100, z], [x + 16, g + 160, z], 6, '#6bb5a0')); a.add(cyl(x + 16, g + 158, z, 6, 0.5, 18, 6, '#f2c230')); a.add(cyl(x, g + 106, z, 8, 2, 16, 7, '#6bb5a0')); a.label(x, z, 'Statue of Liberty'); a.col(x, z, 28, 120); }
      // Midtown towers.
      const es = (x, z) => { const g = a.g(x, z) - 2; a.add(box(x, g, z, 70, 130, 54, '#c9c0ad')); a.add(box(x, g + 130, z, 44, 70, 36, '#c9c0ad')); a.add(box(x, g + 200, z, 22, 70, 20, '#c9c0ad')); a.add(cyl(x, g + 270, z, 3, 0.4, 70, 4, '#9aa0a6')); a.col(x, z, 40, 330); };
      es(0, 300); a.label(0, 300, 'Empire State Building');
      { const x = 220, z = 520, g = a.g(x, z) - 2; a.add(box(x, g, z, 40, 150, 40, '#d6d9dc')); a.add(cyl(x, g + 150, z, 22, 0.5, 70, 8, '#e8eaec')); a.col(x, z, 28, 220); a.label(x, z, 'Chrysler Building'); }
      const park = (x, z) => Math.abs(x) < 190 && z > 650 && z < 1700;
      a.add(box(0, a.g(0, 1100) + 0.6, 1100, 320, 0.8, 1060, '#5aa05a'));
      const cols = ['#9aa5b0', '#b3b9bf', '#7e8ea2', '#c9a98a', '#a78a76', '#8fb3cc', '#d2d2cc'];
      for (let z = -2900; z < 2900; z += 130) for (let x = -400; x <= 400; x += 100) {
        const px = x + z * 0.07 + (a.rnd() - 0.5) * 20, pz = z + (a.rnd() - 0.5) * 30, g = a.g(px, pz);
        if (g < 3 || park(px, pz) || Math.hypot(px, pz - 300) < 110 || Math.hypot(px - 220, pz - 520) < 80) continue;
        const dt = Math.exp(-(((pz + 1900) / 700) ** 2)), mt = Math.exp(-(((pz - 300) / 700) ** 2)), h = 28 + a.rnd() * 36 + 180 * Math.max(dt, mt) * a.rnd() ** 1.5;
        const w = 40 + a.rnd() * 30; a.add(box(px, g - 1, pz, w, h, 36 + a.rnd() * 26, cols[Math.floor(a.rnd() * cols.length)])); if (h > 100) { a.col(px, pz, w * 0.55, h); a.add(box(px, g + h - 1, pz, w * 0.5, 14, 18, '#8e959c')); }
      }
      // Brooklyn Bridge.
      suspension(a, [380, -1300], [1260, -1300], 52, 105, [0.28, 0.72], '#8a7d6a', 20); a.label(820, -1300, 'Brooklyn Bridge');
      a.town(1900, -400, 700, 160, { cols: ['#b79a82', '#c9b4a0', '#a9876e'], h: [14, 30], roof: '#7a6a5a' });
      a.trees(0, 0, 3600, 100);
    },
    start: { x: -1500, z: -3300, yaw: 0.3, agl: 150 },
    rings: [[-1200, -2700, 110], [-900, -2150, 150], [-300, -1700, 220], [500, -1500, 150], [820, -1300, 96], [1500, -1000, 140], [600, -200, 330], [20, 280, 160], [-300, 900, 220], [0, 1700, 190], [-900, 800, 190], [-800, -700, 160]],
  },
  { // ---- Cairo
    id: 'cairo', name: 'Cairo and Giza', blurb: 'Soar past the Great Pyramids and the Sphinx, then follow the Nile.', seconds: 100,
    sky: ['#f0a86a', '#fdecc8'], fog: '#f6dcb4', pal: { grass: '#d8b473', grass2: '#e6c487', sand: '#ecd596', water: '#3b8fb5', sandH: 4, rockAt: 99999 },
    river: [[1000, -4200], [1300, -2000], [1100, 0], [1400, 2000], [1100, 4200]],
    colorAt(x, z, h, s) { const d = dseg(x, z, this.river); return d < 800 && h > 5 ? (d < 520 ? '#6aa84f' : '#a0b45a') : null; },
    height(x, z) { const d = dseg(x, z, this.river), dunes = (18 + 26 * Math.sin(x * 0.0023 + z * 0.0011) * Math.cos(z * 0.0019)) * sm(500, 1100, d) + 6; return carve(dunes + hill(x, z, -1100, -500, 1300, 40), d, 170); },
    build(a) {
      pyramid(a, -1500, -300, 440, 280, '#dcc084'); pyramid(a, -1050, -650, 420, 265, '#d6b97c'); pyramid(a, -650, -1000, 220, 135, '#d1b176');
      for (const [x, z] of [[-1500, -900], [-1650, -950], [-1800, -1000]]) pyramid(a, x, z, 70, 42, '#d6b97c');
      a.label(-1500, -300, 'Great Pyramid'); a.label(-1050, -650, 'Pyramid of Khafre');
      // Sphinx.
      { const x = -1150, z = 100, g = a.g(x, z) - 2, s = 2; a.add(box(x, g, z, 30 * s, 26 * s, 90 * s, '#cdb078')); a.add(box(x, g + 26 * s, z + 38 * s, 22 * s, 30 * s, 22 * s, '#d4b883')); a.add(box(x - 10 * s, g, z + 66 * s, 8 * s, 10 * s, 40 * s, '#cdb078')); a.add(box(x + 10 * s, g, z + 66 * s, 8 * s, 10 * s, 40 * s, '#cdb078')); a.label(x, z, 'The Sphinx'); }
      // Cairo Tower on the Nile.
      { const x = 1180, z = -300, g = a.g(x, z) - 2; a.add(cyl(x, g, z, 22, 12, 80, 10, '#e6dccb')); a.add(cyl(x, g + 80, z, 12, 28, 90, 10, '#d9cdb8')); a.add(cyl(x, g + 170, z, 28, 30, 14, 10, '#c9bda8')); a.add(cyl(x, g + 184, z, 14, 0.5, 40, 8, '#e8e0d0')); a.label(x, z, 'Cairo Tower'); a.col(x, z, 26, 200); }
      const wet = (x, z) => dseg(x, z, this.river) < 230 || Math.hypot(x + 1500, z + 300) < 900 && z < 300;
      a.town(1500, 0, 1500, 420, { cols: ['#e6d5b0', '#d9c59a', '#cdb88a', '#e8dcc0'], h: [14, 40], avoid: (x, z) => wet(x, z) && dseg(x, z, this.river) < 230 });
      for (const [x, z] of [[900, 600], [1700, -800], [1400, 1500]]) { const g = a.g(x, z) - 2; a.add(box(x, g, z, 34, 24, 34, '#e8dcc0')); a.add(cyl(x, g + 24, z, 14, 1, 16, 10, '#7fa8a0')); a.add(cyl(x + 24, g, z, 4, 3, 70, 8, '#e8dcc0')); a.add(cyl(x + 24, g + 70, z, 5, 0.3, 14, 8, '#7fa8a0')); }
      a.trees(1300, 0, 2800, 320, { kind: 'palm', avoid: (x, z) => dseg(x, z, this.river) < 190 || dseg(x, z, this.river) > 760 });
    },
    start: { x: -3200, z: -2300, yaw: 1.05, agl: 160 },
    rings: [[-2400, -1500, 170], [-1500, -900, 260], [-1050, -650, 330], [-1400, -450, 160], [-1150, 100, 140], [-300, 100, 170], [800, -300, 190], [1180, -300, 230], [1300, 1000, 170], [300, 1900, 180], [-900, 1000, 150], [-1500, 0, 280]],
  },
  { // ---- London
    id: 'london', name: 'London', blurb: 'Fly through the London Eye and over Big Ben and Tower Bridge.', seconds: 100,
    sky: ['#7d97b0', '#d4dce2'], fog: '#c9d3da', pal: { grass: '#5e9a52', grass2: '#7aae5c', sand: '#bfb9a4', water: '#4d7c9a', sandH: 5 },
    river: [[-4200, -200], [-3000, 300], [-1800, -100], [-900, -600], [-200, -300], [500, -700], [1400, -300], [2400, 300], [3300, -200], [4200, 300]],
    height(x, z) { return carve(10 + noise(x, z, 1.4) * 5, dseg(x, z, this.river), 130) + hill(x, z, -2300, 1700, 800, 80); },
    build(a) {
      { const x = -260, z = -80, g = a.g(x, z) - 2, s = 1.7; a.add(box(x, g, z, 18 * s, 90 * s, 18 * s, '#c9b27c')); a.add(box(x, g + 90 * s, z, 22 * s, 36 * s, 22 * s, '#d4bf8a')); for (const [dx, dz] of [[0, 12 * s], [0, -12 * s]]) a.add(box(x + dx, g + 102 * s, z + dz, 14 * s, 14 * s, 1.5, '#f6f2e0')); for (const [dx, dz] of [[12 * s, 0], [-12 * s, 0]]) a.add(box(x + dx, g + 102 * s, z + dz, 1.5, 14 * s, 14 * s, '#f6f2e0')); a.add(cyl(x, g + 126 * s, z, 12 * s, 0.4, 44 * s, 4, '#6f8f7e', Math.PI / 4)); a.label(x, z, 'Big Ben'); a.col(x, z, 24, 220);
        a.add(box(x + 20, g, z - 150, 70, 36, 220, '#cdb68a')); for (let k = 0; k < 5; k++) a.add(cyl(x + 20, g + 36, z - 70 - k * 40, 7, 0.4, 24, 6, '#9fb0a0')); }
      { const cx = -80, cz = -640, g = a.g(cx, cz) - 2, R = 120, hub = g + R + 22, pts = Array.from({ length: 24 }, (_, k) => [cx + R * Math.cos(k * TAU / 24), hub + R * Math.sin(k * TAU / 24)]);
        pts.forEach((p, k) => { const q = pts[(k + 1) % 24]; a.add(strut([p[0], p[1], cz], [q[0], q[1], cz], 3.5, '#eef3f5')); if (k % 3 === 0) { a.add(strut([cx, hub, cz], [p[0], p[1], cz], 1.3, '#dfe6ea')); a.add(box(p[0], p[1] - 4, cz + 5, 8, 8, 8, '#f4f7f9')); } });
        a.add(strut([cx - 40, g, cz - 20], [cx, hub, cz], 6, '#dfe6ea')); a.add(strut([cx + 40, g, cz - 20], [cx, hub, cz], 6, '#dfe6ea')); a.label(cx, cz, 'London Eye'); }
      { const x = 1900, z = 0, g = a.g(x, z) - 2, ang = 0.52, ux = Math.cos(ang + Math.PI / 2), uz = Math.sin(ang + Math.PI / 2); a.add(box(x, g + 35, z, 340, 8, 18, '#5d7aa0', ang + Math.PI / 2)); a.add(box(x, g + 145, z, 250, 5, 10, '#6f8cb0', ang + Math.PI / 2));
        for (const o of [-1, 1]) { const tx = x + ux * o * 120, tz = z + uz * o * 120; a.add(box(tx, g - 2, tz, 34, 150, 34, '#6b8aae')); for (const [dx, dz] of [[-12, -12], [12, -12], [-12, 12], [12, 12]]) a.add(cyl(tx + dx, g + 148, tz + dz, 6, 0.4, 24, 4, '#8a9fb8', Math.PI / 4)); }
        a.label(x, z, 'Tower Bridge'); }
      { const x = -800, z = 400, g = a.g(x, z) - 2; a.add(box(x, g, z, 130, 44, 54, '#d9d3c6')); a.add(cyl(x, g + 44, z, 28, 26, 16, 14, '#d9d3c6')); a.add(cyl(x, g + 60, z, 26, 3, 34, 14, '#8fa0a8')); a.add(box(x - 70, g, z, 20, 60, 20, '#d9d3c6')); a.add(box(x + 70, g, z, 20, 60, 20, '#d9d3c6')); a.label(x, z, "St Paul's Cathedral"); }
      { const x = 900, z = -250, g = a.g(x, z) - 2; a.add(cyl(x, g, z, 40, 0.5, 330, 6, '#a9c9dc')); a.add(cyl(x, g, z, 30, 0.3, 320, 4, '#cfe3ee', Math.PI / 4)); a.label(x, z, 'The Shard'); a.col(x, z, 28, 300, true); }
      { const x = 650, z = 450, g = a.g(x, z) - 2; a.add(cyl(x, g, z, 20, 28, 90, 12, '#9fc8c0')); a.add(cyl(x, g + 90, z, 28, 8, 60, 12, '#9fc8c0')); a.add(cyl(x, g + 150, z, 8, 0.5, 20, 8, '#9fc8c0')); a.col(x, z, 28, 160); }
      const avoid = (x, z) => dseg(x, z, this.river) < 200 || Math.hypot(x + 260, z + 80) < 200 || Math.hypot(x + 80, z + 640) < 160 || Math.hypot(x - 900, z + 250) < 90 || Math.hypot(x + 800, z - 400) < 110 || Math.hypot(x - 1900, z) < 200;
      a.town(0, 200, 3000, 620, { cols: ['#a65a45', '#b8664e', '#8f5242', '#c27a5a', '#d6cdb8'], roof: '#5d6672', h: [14, 34], w: [12, 24], avoid });
      a.trees(0, 0, 3400, 260, { avoid });
    },
    start: { x: -3300, z: 300, yaw: 1.3, agl: 140 },
    rings: [[-2500, 500, 150], [-1500, 200, 120], [-800, -100, 110], [-260, -320, 200], [-80, -640, 130], [500, -800, 120], [900, -250, 330], [1400, 100, 140], [1900, 0, 90], [2600, 500, 160], [1200, 1400, 190], [-800, 700, 150]],
  },
  { // ---- Tokyo
    id: 'tokyo', name: 'Tokyo', blurb: 'Fly by Tokyo Tower and the Skytree, with snowy Mount Fuji behind.', seconds: 100,
    sky: ['#5aa0de', '#ece6e8'], fog: '#dde2ea', pal: { grass: '#6fae60', grass2: '#8bc06a', sand: '#d9d2b8', water: '#3b84bd', sandH: 5, rockAt: 600, rockSlope: 1.2, snowAt: 760 },
    height(x, z) { const inland = 2500 + 300 * Math.sin(z * 0.0015) - x; return carve(14 + noise(x, z, 1.6) * 6, inland, 0) + (inland > 0 ? hill(x, z, -2600, 2400, 2800, 1050) : 0); },
    build(a) {
      tower(a, -200, 0, [[52, 0], [36, 60], [20, 130], [11, 200], [5, 270], [2, 333]], ['#e8452c', '#f5f1e8'], 6, [[28, 80], [14, 205]]); a.label(-200, 0, 'Tokyo Tower');
      { const x = 1500, z = 1000, g = a.g(x, z) - 2; a.add(cyl(x, g, z, 26, 10, 300, 10, '#e9edf0')); a.add(cyl(x, g + 300, z, 10, 6, 140, 10, '#dfe5ea')); a.add(cyl(x, g + 300, z, 30, 30, 10, 12, '#b8c4cc')); a.add(cyl(x, g + 400, z, 24, 24, 9, 12, '#b8c4cc')); a.add(cyl(x, g + 440, z, 5, 0.4, 70, 6, '#e9edf0')); a.label(x, z, 'Tokyo Skytree'); a.col(x, z, 30, 400); }
      { const x = -1000, z = -600, g = a.g(x, z) - 2; for (let k = 0; k < 5; k++) { const w = 44 - k * 7; a.add(box(x, g + k * 30, z, w, 18, w, '#b5472f')); a.add(cyl(x, g + k * 30 + 18, z, w * 0.95, 0.5, 12, 4, '#4f6b52', Math.PI / 4)); } a.add(cyl(x, g + 150, z, 3, 0.3, 40, 4, '#c9a24a')); a.label(x, z, 'Senso-ji Pagoda'); a.col(x, z, 30, 150); }
      suspension(a, [2050, -500], [3250, -1100], 58, 95, [0.3, 0.7], '#d9d9dc', 18); a.label(2650, -800, 'Rainbow Bridge');
      a.label(-2600, 2400, 'Mount Fuji');
      const avoid = (x, z) => Math.hypot(x + 200, z) < 160 || Math.hypot(x - 1500, z - 1000) < 90 || Math.hypot(x + 1000, z + 600) < 90 || x > 2300 + 300 * Math.sin(z * 0.0015) - 100;
      a.town(0, 0, 2700, 480, { cols: ['#d9dde0', '#c3c9ce', '#e6e2d8', '#b6c2cf', '#cdbfa8'], h: [20, 70], w: [18, 34], avoid });
      a.trees(0, 0, 3200, 220, { kind: 'blossom', avoid }); a.trees(-2300, 2000, 1500, 200, { kind: 'pine' });
    },
    start: { x: 400, z: -3200, yaw: -0.15, agl: 150 },
    rings: [[300, -2300, 130], [-100, -1500, 130], [-1000, -600, 190], [-200, 20, 250], [-400, 700, 140], [600, 1000, 180], [1500, 1000, 420], [2100, 300, 180], [2650, -800, 100], [1400, -1500, 150], [-1800, 1500, 380], [-2600, 2300, 760]],
  },
  { // ---- Sydney
    id: 'sydney', name: 'Sydney', blurb: 'Sail over the Opera House and the Harbour Bridge.', seconds: 100,
    sky: ['#3f9be8', '#dff3ff'], fog: '#d4ebf7', pal: { grass: '#5aa85a', grass2: '#7cc062', sand: '#f4e3a8', water: '#1f95d8', sandH: 8 },
    height(x, z) {
      const ocean = 2700 + 250 * Math.sin(z * 0.002) - x, half = 420 * (1 - 0.5 * sm(-1400, -2800, x)), inlet = Math.max(Math.abs(z - 80 * Math.sin(x * 0.002)) - half, -3200 - x), d = Math.min(ocean, inlet);
      return Math.max(carve(16 + noise(x, z, 1.7) * 8, d, 0) + hill(x, z, -1500, 1400, 800, 80), Math.hypot(x - 650, z + 300) < 250 ? 12 : -9);
    },
    build(a) {
      { const x = 650, z = -330, g = 12; a.add(box(x, g - 4, z, 170, 14, 210, '#e5d6b8', 0.2)); const sails = [[-40, -50, 70, 50, 0.3], [-10, -10, 80, 55, 0.5], [30, 30, 68, 48, 0.9], [-45, -95, 52, 38, 0.2], [20, -60, 62, 44, 0.6], [55, 65, 48, 34, 1.1]]; sails.forEach(([dx, dz, h, r, t], k) => a.add(cyl(x + dx, g + 6, z + dz, r, 0.5, h, 3, k % 2 ? '#f4f1ea' : '#ebe7dc', t))); a.label(x, z, 'Sydney Opera House'); }
      suspension(a, [-100, -520], [-100, 560], 58, 128, [0.25, 0.75], '#8d9aa6', 18); a.label(-100, 20, 'Harbour Bridge');
      { const x = -1100, z = -900, g = a.g(x, z) - 2; a.add(cyl(x, g, z, 10, 8, 220, 8, '#d9d4c8')); a.add(cyl(x, g + 200, z, 26, 26, 22, 10, '#e0b94a')); a.add(cyl(x, g + 222, z, 8, 0.4, 70, 6, '#d9d4c8')); a.label(x, z, 'Sydney Tower'); a.col(x, z, 14, 260); }
      const avoid = (x, z) => Math.hypot(x - 650, z + 300) < 260 || Math.hypot(x + 1100, z + 900) < 40;
      a.town(-800, 100, 2400, 560, { cols: ['#f1e6d0', '#e6c9a2', '#c97a58', '#d9d4c8', '#9fc3d0'], roof: '#b5563a', h: [10, 26], avoid });
      a.town(-1000, -1000, 400, 70, { cols: ['#c8d0d6', '#9fb4c4', '#d9d9d4'], h: [60, 150], w: [24, 40], avoid });
      for (let k = 0; k < 40; k++) { const x = -200 + a.rnd() * 2400, z = -380 + a.rnd() * 700; if (a.g(x, z) > 0.5 || x > 2600) continue; a.add(cyl(x, 0, z, 6, 0.4, 20, 3, '#ffffff', a.rnd() * 3)); a.add(box(x, 0, z, 4, 3, 12, '#4a5b6a', a.rnd() * 3)); }
      a.trees(0, 0, 3300, 220, { avoid, kind: 'palm' });
    },
    start: { x: 2400, z: 700, yaw: -1.7, agl: 130 },
    rings: [[1700, 500, 110], [1100, 100, 110], [650, -330, 120], [200, 150, 70], [-100, 20, 60], [-700, 200, 140], [-1100, -900, 270], [-300, -1700, 180], [900, -1500, 150], [1800, -900, 150], [2000, 100, 160], [1000, 700, 160]],
  },
  { // ---- Rome
    id: 'rome', name: 'Rome', blurb: 'Circle the Colosseum, then fly past the Pantheon and St Peter’s.', seconds: 100,
    sky: ['#5aa6e0', '#f0eadc'], fog: '#e8e2d2', pal: { grass: '#8aa856', grass2: '#a4b960', sand: '#d9c9a0', water: '#4a86a8', sandH: 5 },
    river: [[-3500, 1500], [-2600, 700], [-2200, -400], [-1500, -900], [-1000, -1800], [-900, -3200]],
    height(x, z) { return carve(20 + noise(x, z, 1.5) * 8, dseg(x, z, this.river), 120) + hill(x, z, -300, -900, 600, 70) + hill(x, z, 1100, -600, 500, 60) + hill(x, z, 1200, 700, 500, 50) + hill(x, z, -1400, 1500, 600, 60); },
    build(a) {
      { const cx = 400, cz = -250, g = a.g(cx, cz) - 2; for (let k = 0; k < 40; k++) { const t = k * TAU / 40, h = k % 7 === 3 ? 34 : 58; a.add(box(cx + 105 * Math.cos(t), g, cz + 105 * Math.sin(t), 17, h, 12, '#d9c6a0', t + Math.PI / 2)); a.add(box(cx + 85 * Math.cos(t), g, cz + 85 * Math.sin(t), 14, 38, 12, '#cbb88f', t + Math.PI / 2)); } a.add(cyl(cx, g, cz, 70, 70, 3, 16, '#c8a96a')); a.label(cx, cz, 'The Colosseum'); }
      { const x = -300, z = 400, g = a.g(x, z) - 2; a.add(cyl(x, g, z, 42, 42, 44, 16, '#d6cdb8')); a.add(cyl(x, g + 44, z, 42, 6, 32, 16, '#9eaab0')); a.add(box(x, g, z - 52, 60, 30, 22, '#e0d8c4')); a.label(x, z, 'The Pantheon'); a.col(x, z, 44, 70); }
      { const x = -2650, z = -50, g = a.g(x, z) - 2; a.add(box(x, g, z + 50, 90, 38, 150, '#e0d8c6')); a.add(cyl(x, g, z - 20, 32, 30, 50, 14, '#e6dfcd')); a.add(cyl(x, g + 50, z - 20, 30, 3, 40, 14, '#aebabf')); a.label(x, z, "St Peter's Basilica"); a.col(x, z, 36, 90); }
      { const x = -100, z = 800, g = a.g(x, z) - 2; a.add(box(x, g, z, 200, 26, 60, '#f1ede2')); a.add(box(x, g + 26, z, 160, 40, 30, '#f4f0e6')); for (let k = -3; k <= 3; k++) a.add(cyl(x + k * 24, g + 26, z - 36, 5, 5, 44, 8, '#faf7ee')); a.label(x, z, 'Vittorio Emanuele II'); }
      for (let r = 0; r < 2; r++) for (let k = 0; k < 8; k++) a.add(cyl(780 + k * 22, a.g(780, -400) - 1, -400 + r * 40, 4, 4, 34, 8, '#e5dcc4'));
      const avoid = (x, z) => dseg(x, z, this.river) < 180 || Math.hypot(x - 400, z + 250) < 150 || Math.hypot(x + 300, z - 400) < 110 || Math.hypot(x + 2650, z + 50) < 130 || Math.hypot(x + 100, z - 800) < 130;
      a.town(0, 0, 2800, 640, { cols: ['#e4a06a', '#d98d5c', '#e9c28f', '#d8b48a', '#e8d8b8'], roof: '#b55a3a', h: [16, 32], w: [14, 26], avoid });
      a.trees(0, 0, 3300, 280, { kind: 'pine', avoid });
    },
    start: { x: 2200, z: -2100, yaw: -2.4, agl: 150 },
    rings: [[1500, -1600, 130], [900, -1000, 140], [400, -250, 140], [900, 300, 140], [100, 600, 150], [-300, 400, 110], [-1200, 100, 130], [-2200, -300, 130], [-2650, -50, 150], [-1700, -1400, 160], [-300, -1700, 160], [700, -1300, 130]],
  },
  { // ---- Agra
    id: 'agra', name: 'Agra', blurb: 'Glide around the Taj Mahal and the great red fort.', seconds: 100,
    sky: ['#e8a870', '#fbe4c0'], fog: '#f2d9b4', pal: { grass: '#a9b05a', grass2: '#bcc062', sand: '#e6d29a', water: '#5a8fa0', sandH: 4 },
    river: [[-4200, 1400], [-2200, 1000], [-800, 1300], [800, 1100], [2200, 1500], [4200, 1000]],
    height(x, z) { return carve(20 + noise(x, z, 1.2) * 3, dseg(x, z, this.river), 170); },
    build(a) {
      { const x = 0, z = 840, g = a.g(x, z) - 2, s = 1.3, white = '#f6f1e6';
        a.add(box(x, g, z, 190 * s, 14, 190 * s, white)); const y = g + 14;
        a.add(box(x, y, z, 100 * s, 64 * s, 100 * s, white)); a.add(box(x, y, z, 100 * s, 64 * s, 100 * s, '#f1ece0', Math.PI / 4));
        for (const [dx, dz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) a.add(box(x + dx * 51 * s, y + 8, z + dz * 51 * s, dx ? 3 : 26 * s, 46 * s, dz ? 3 : 26 * s, '#a89f8a'));
        a.add(cyl(x, y + 64 * s, z, 28 * s, 26 * s, 22 * s, 16, white)); a.add(cyl(x, y + 86 * s, z, 26 * s, 32 * s, 14 * s, 16, white)); a.add(cyl(x, y + 100 * s, z, 32 * s, 3, 40 * s, 16, white)); a.add(cyl(x, y + 100 * s + 38 * s, z, 2.5, 0.3, 24, 6, '#d4b24a'));
        for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { a.add(cyl(x + dx * 36 * s, y + 64 * s, z + dz * 36 * s, 8 * s, 7 * s, 14 * s, 8, white)); a.add(cyl(x + dx * 36 * s, y + 78 * s, z + dz * 36 * s, 8 * s, 1, 16 * s, 8, white)); a.add(cyl(x + dx * 105 * s, y, z + dz * 105 * s, 8 * s, 7 * s, 108 * s, 10, white)); a.add(cyl(x + dx * 105 * s, y + 108 * s, z + dz * 105 * s, 9 * s, 6 * s, 6 * s, 10, '#e9e4d8')); a.add(cyl(x + dx * 105 * s, y + 114 * s, z + dz * 105 * s, 6 * s, 0.5, 14 * s, 8, white)); }
        for (const o of [-1, 1]) a.add(box(x + o * 190 * s, g, z, 90, 50, 150, '#b0482f')); a.col(x, z, 90, 120); a.label(x, z, 'Taj Mahal');
        a.add(box(x, a.g(x, 200) + 0.8, 360, 36, 1.2, 760, '#6fb3c8')); for (const o of [-1, 1]) { a.add(box(x + o * 200, a.g(x, 200) + 0.5, 360, 300, 0.8, 760, '#5fa050')); for (let k = 0; k < 12; k++) a.add(cyl(x + o * 56, a.g(x, 200) - 1, 0 + k * 64, 6, 0.5, 38, 5, '#2f6b3a')); } }
      { const x = -1900, z = 600, g = a.g(x, z) - 2; for (const [dx, dz, w, d] of [[0, -230, 460, 24], [0, 230, 460, 24], [-230, 0, 24, 460], [230, 0, 24, 460]]) a.add(box(x + dx, g, z + dz, w, 46, d, '#b0482f')); for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { a.add(cyl(x + dx * 230, g, z + dz * 230, 22, 20, 64, 8, '#a63f2a')); a.add(cyl(x + dx * 230, g + 64, z + dz * 230, 22, 2, 18, 8, '#e8dcc0')); } a.add(box(x, g, z, 140, 40, 100, '#c4553a')); a.add(cyl(x, g + 40, z, 30, 2, 34, 10, '#f1e8d2')); a.label(x, z, 'Agra Fort'); a.col(x, z, 280, 50); }
      const avoid = (x, z) => dseg(x, z, this.river) < 230 || (Math.abs(x) < 450 && z > -400 && z < 1050) || Math.hypot(x + 1900, z - 600) < 340;
      a.town(500, -300, 2800, 520, { cols: ['#e9d3a8', '#dcb98a', '#c98d6a', '#e8dcc0', '#d9a07a'], roof: null, h: [10, 24], w: [12, 24], avoid });
      a.trees(0, 0, 3500, 300, { kind: 'palm', avoid });
    },
    start: { x: -3000, z: -900, yaw: 1.2, agl: 130 },
    rings: [[-2300, -300, 120], [-1900, 600, 130], [-1500, 300, 110], [-800, 500, 130], [-300, 100, 90], [0, 600, 80], [0, 960, 210], [500, 1000, 170], [1300, 500, 150], [900, -700, 140], [-600, -900, 140], [-1700, -1100, 130]],
  },
  { // ---- San Francisco
    id: 'sf', name: 'San Francisco', blurb: 'Fly under the fog and through the Golden Gate Bridge.', seconds: 100,
    sky: ['#8aa6c4', '#e4e8ea'], fog: '#d9dde0', pal: { grass: '#6fa05a', grass2: '#98ae5e', sand: '#e0d3a8', water: '#2f78a8', sandH: 6 },
    height(x, z) {
      const ocean = x - (-2700 + 300 * Math.sin(z * 0.002)), strait = Math.abs(z - 40 * Math.sin(x * 0.003)) - 280, stX = x < 1500 ? strait : 1e9, bay = Math.hypot((x - 2700) * 0.75, z) - 1700;
      const d = Math.min(ocean, stX, bay), hills = hill(x, z, 300, -1100, 600, 190) + hill(x, z, 1000, -1800, 500, 210) + hill(x, z, -900, -1400, 700, 150) + hill(x, z, -200, 1300, 950, 300) + hill(x, z, 1400, 1600, 700, 220);
      return Math.max(carve(14 + noise(x, z, 1.6) * 6, d, 0) + hills * (d < 0 ? 0 : 1), Math.hypot(x - 1900, z - 80) < 170 ? 38 : -9);
    },
    build(a) {
      suspension(a, [-500, -760], [-500, 780], 72, 230, [0.3, 0.7], '#c0392b', 20); a.label(-500, 10, 'Golden Gate Bridge');
      { const x = 1900, z = 80, g = a.g(x, z) - 2; a.add(box(x, g, z, 100, 20, 46, '#c9c2b2')); a.add(box(x + 30, g + 20, z, 24, 30, 24, '#b8b0a0')); a.label(x, z, 'Alcatraz'); }
      { const x = 1700, z = -1500, g = a.g(x, z) - 2; a.add(cyl(x, g, z, 32, 1.5, 270, 4, '#e6e6e0', Math.PI / 4)); a.label(x, z, 'Transamerica Pyramid'); a.col(x, z, 24, 220, true); }
      const dt = (x, z) => Math.hypot(x - 1700, z + 1500) < 450;
      a.town(1500, -1500, 450, 70, { cols: ['#c9ccd0', '#aeb4ba', '#dcd8cc', '#9aa8b4'], h: [60, 150], w: [26, 40], avoid: (x, z) => Math.hypot(x - 1700, z + 1500) < 60 });
      const avoid = (x, z) => dt(x, z);
      a.town(500, -1300, 1500, 480, { cols: ['#f2d6a2', '#e9a8a0', '#a8c8d9', '#cfe0a8', '#f4efe0', '#d9b6d4'], roof: '#6a6a72', h: [14, 26], w: [10, 18], avoid });
      a.town(-200, 1400, 1700, 220, { cols: ['#e4d4b8', '#d9c8a8', '#c8b498'], roof: '#8a5a44', h: [10, 20], w: [10, 18] });
      a.trees(-200, 1300, 2300, 280, { kind: 'pine' }); a.trees(500, -1500, 1500, 120);
    },
    start: { x: -2300, z: -1400, yaw: 0.5, agl: 160 },
    rings: [[-1900, -800, 150], [-1400, -350, 100], [-900, -150, 90], [-500, 20, 90], [-500, 600, 160], [0, 900, 240], [600, 500, 190], [1400, 300, 150], [1900, 80, 120], [1700, -1500, 190], [900, -1700, 270], [-700, -1100, 170]],
  },
];
