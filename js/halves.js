// The "left half, right half" control hint: a divider and a label on each half of the board.
// The half being held lights up, and the labels fade back once the player has had time to read them.
import { poly, words } from './lowpoly.js';
import { W, H } from './kit.js';

export function halves(c, now, left, right, leftOn = false, rightOn = false, caption = '') {
  const fade = now < 9 ? 1 : 0.35;
  for (const [x0, x1, label, on, dir] of [[0, W / 2, left, leftOn, -1], [W / 2, W, right, rightOn, 1]]) {
    if (on) { c.globalAlpha = 0.13; poly(c, '#ffffff', [[x0 + 2, 0], [x1 - 2, 0], [x1 - 2, H], [x0 + 2, H]]); }
    c.globalAlpha = (on ? 0.95 : 0.6) * fade;
    const cx = (x0 + x1) / 2;
    poly(c, '#fffaf0', [[cx + dir * 62, H - 31], [cx + dir * 48, H - 40], [cx + dir * 48, H - 22]]);
    words(c, label, cx, H - 24, 17, '#fffaf0', '#1d1b16');
  }
  c.globalAlpha = 0.28 * fade; c.setLineDash([6, 8]); c.strokeStyle = '#ffffff'; c.lineWidth = 2; c.beginPath(); c.moveTo(W / 2, H - 70); c.lineTo(W / 2, H - 6); c.stroke(); c.setLineDash([]);
  if (caption && now < 12) { c.globalAlpha = Math.min(1, 12 - now); words(c, caption, W / 2, H - 52, 13, '#fffaf0', '#1d1b16'); }
  c.globalAlpha = 1;
}
