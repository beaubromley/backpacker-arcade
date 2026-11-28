// The little low-poly mountain and sun for the page header.
import { poly, gem } from './lowpoly.js';
export function drawLogo(canvas) {
  const c = canvas.getContext('2d'), s = canvas.width / 64;
  c.scale(s, s);
  c.fillStyle = '#f2c14e'; c.fillRect(0, 0, 64, 64);
  gem(c, '#ffd77a', 44, 20, 9, 9, { sides: 9, depth: 0.12 });
  poly(c, '#5b86a8', [[0, 52], [20, 20], [34, 52]]);
  poly(c, '#3f6a8c', [[20, 20], [34, 52], [26, 52]]);
  poly(c, '#ffffff', [[20, 20], [14.6, 29], [20, 27], [24.5, 30]]);
  poly(c, '#2f6b43', [[22, 56], [44, 26], [64, 56]]);
  poly(c, '#245536', [[44, 26], [64, 56], [50, 56]]);
  poly(c, '#ffffff', [[44, 26], [39, 34], [44, 32], [48, 35]]);
  // A grassy foreground with a trail winding up into the mountains.
  poly(c, '#3f8a55', [[0, 54], [18, 49], [40, 55], [64, 49], [64, 64], [0, 64]]);
  poly(c, '#2f6b43', [[18, 49], [40, 55], [64, 49], [64, 56], [40, 60], [20, 56]]);
  poly(c, '#4fa365', [[0, 54], [18, 49], [14, 58], [0, 60]]);
  poly(c, '#e9d9a6', [[27, 64], [38, 64], [35, 56], [33, 52], [31, 56]]); poly(c, '#cdb878', [[33, 52], [35, 56], [38, 64], [34, 64]]);
}
