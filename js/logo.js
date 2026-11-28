// The little low-poly mountain and sun for the page header.
import { poly, gem } from './lowpoly.js';
export function drawLogo(canvas) {
  const c = canvas.getContext('2d'), s = canvas.width / 64;
  c.scale(s, s);
  c.fillStyle = '#f2c14e'; c.beginPath(); c.arc(32, 32, 31, 0, 7); c.fill();
  gem(c, '#ffd77a', 44, 20, 9, 9, { sides: 9, depth: 0.12 });
  poly(c, '#5b86a8', [[0, 52], [20, 20], [34, 52]]);
  poly(c, '#3f6a8c', [[20, 20], [34, 52], [26, 52]]);
  poly(c, '#2f6b43', [[22, 56], [44, 26], [64, 56]]);
  poly(c, '#245536', [[44, 26], [64, 56], [50, 56]]);
  poly(c, '#ffffff', [[44, 26], [39, 34], [44, 32], [48, 35]]);
  poly(c, '#1d1b16', [[0, 56], [64, 56], [64, 64], [0, 64]]);
}
