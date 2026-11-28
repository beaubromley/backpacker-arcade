// Short synthesized effects, so there are no audio files to download. Browsers only allow audio after a tap or key press.
import { soundSetting, setSoundSetting } from './store.js';
let ctx, noiseBuf;
export const soundOn = () => soundSetting();
export function setSound(on) { setSoundSetting(on); if (on) unlock(); }
function unlock() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  ctx ??= new Ctx();
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);

function tone(freq, at, len, type = 'triangle', vol = 0.16, slide = 0) {
  const o = ctx.createOscillator(), g = ctx.createGain(), s = ctx.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(freq, s);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), s + len);
  g.gain.setValueAtTime(vol, s); g.gain.exponentialRampToValueAtTime(0.001, s + len);
  o.connect(g).connect(ctx.destination); o.start(s); o.stop(s + len);
}
function noise(at, len, vol = 0.2, freq = 1200, q = 0.7) {
  noiseBuf ??= (() => { const b = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), s = ctx.currentTime + at;
  src.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, s); g.gain.exponentialRampToValueAtTime(0.001, s + len);
  src.connect(f).connect(g).connect(ctx.destination); src.start(s); src.stop(s + Math.min(len, 0.5));
}
const FX = {
  tick: a => tone(660, a, 0.07, 'square', 0.08),
  go: a => { tone(880, a, 0.3, 'square', 0.1); tone(1320, a + 0.05, 0.3, 'triangle', 0.1); },
  click: a => tone(520, a, 0.05, 'square', 0.06),
  ding: a => tone(988, a, 0.35, 'sine'),
  coin: a => { tone(988, a, 0.08, 'square', 0.07); tone(1319, a + 0.07, 0.2, 'square', 0.07); },
  jump: a => tone(300, a, 0.18, 'square', 0.07, 400),
  boing: a => tone(180, a, 0.35, 'sine', 0.2, 300),
  bounce: a => tone(220, a, 0.25, 'sine', 0.18, 160),
  hit: a => { tone(140, a, 0.15, 'square', 0.12, -80); noise(a, 0.1, 0.15, 800); },
  thud: a => { tone(90, a, 0.2, 'sine', 0.3, -40); noise(a, 0.12, 0.12, 300); },
  crash: a => { noise(a, 0.45, 0.35, 700, 0.4); tone(110, a, 0.4, 'sawtooth', 0.12, -60); },
  whoosh: a => noise(a, 0.3, 0.12, 1800, 0.5),
  snip: a => { noise(a, 0.05, 0.12, 5000, 2); noise(a + 0.07, 0.05, 0.1, 6000, 2); },
  pop: a => { tone(500, a, 0.08, 'sine', 0.14, 500); noise(a, 0.05, 0.08, 3000); },
  swish: a => noise(a, 0.25, 0.1, 3500, 1),
  kick: a => { tone(120, a, 0.14, 'sine', 0.3, -60); noise(a, 0.06, 0.1, 500); },
  buzz: a => tone(150, a, 0.5, 'sawtooth', 0.13),
  engine: a => tone(70, a, 0.12, 'sawtooth', 0.04, 30),
  win: a => [523, 659, 784, 1047].forEach((f, i) => tone(f, a + i * 0.11, 0.3, 'triangle', 0.12)),
  lose: a => [392, 330, 262].forEach((f, i) => tone(f, a + i * 0.16, 0.3, 'triangle', 0.12)),
  spray: a => noise(a, 0.16, 0.07, 6500, 0.6),
  dryer: a => noise(a, 0.2, 0.09, 700, 0.5),
  brush: a => noise(a, 0.07, 0.07, 2600, 1.5),
  clip: a => { tone(180, a, 0.08, 'sawtooth', 0.05); noise(a, 0.08, 0.06, 4000, 1.5); },
  curl: a => tone(420, a, 0.12, 'sine', 0.08, 260),
  dye: a => tone(320, a, 0.14, 'sine', 0.08, -140),
  n0: a => tone(523, a, 0.16, 'triangle', 0.12), n1: a => tone(587, a, 0.16, 'triangle', 0.12), n2: a => tone(659, a, 0.16, 'triangle', 0.12), n3: a => tone(784, a, 0.16, 'triangle', 0.12),
  beat: a => { tone(110, a, 0.12, 'sine', 0.22, -50); }, hat: a => noise(a, 0.04, 0.05, 7000, 1.5),
  note: a => tone(880, a, 0.12, 'triangle', 0.1),
};
export function play(name) { if (ctx?.state === 'running' && soundOn()) FX[name]?.(0); }
