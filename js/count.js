// The 3, 2, 1 across the whole screen before a level starts. A tap or key skips it.
import { el } from './dom.js';
import { play } from './sound.js';
const step = () => window.countStep ?? 800; // tests shorten it
let box, timer, keyHandler;

export function stopCount() {
  clearTimeout(timer); box?.remove(); box = undefined;
  if (keyHandler) removeEventListener('keydown', keyHandler); keyHandler = undefined;
}
export function count(title, sub, onGo) {
  stopCount();
  const number = el('p', { className: 'countdown' });
  const finish = () => {
    clearTimeout(timer);
    if (keyHandler) removeEventListener('keydown', keyHandler); keyHandler = undefined;
    if (!box) return;
    const mine = box;
    number.textContent = 'GO!'; number.classList.add('go'); mine.classList.add('go');
    play('go'); onGo();
    timer = setTimeout(() => { mine.remove(); if (box === mine) box = undefined; }, step() * 0.7);
  };
  box = el('div', { className: 'count3', role: 'status', onclick: () => { if (!number.classList.contains('go')) finish(); } },
    el('p', { className: 'ready' }, title), sub && el('p', { className: 'how' }, sub), number, el('p', { className: 'skip' }, 'Tap to skip'));
  document.body.append(box);
  keyHandler = e => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (!number.classList.contains('go')) finish(); } };
  addEventListener('keydown', keyHandler);
  const tick = n => {
    if (!n) return finish();
    number.textContent = n; play('tick');
    timer = setTimeout(tick, step(), n - 1);
  };
  tick(3);
}
