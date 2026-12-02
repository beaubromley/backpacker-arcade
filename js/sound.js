// Short synthesized effects, so there are no audio files to download. Browsers only allow audio after a tap or key press.
import { soundSetting, setSoundSetting } from './store.js';
let ctx, noiseBuf, keep;
export const soundOn = () => soundSetting();
export function setSound(on) { setSoundSetting(on); if (on) unlock(); else keep?.pause(); }

// A second of silence as a WAV, built here so there is no file to load.
function silence() {
  const n = 8000, bytes = new Uint8Array(44 + n), dv = new DataView(bytes.buffer), txt = (o, t) => [...t].forEach((ch, i) => bytes[o + i] = ch.charCodeAt(0));
  txt(0, 'RIFF'); dv.setUint32(4, 36 + n, true); txt(8, 'WAVEfmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
  dv.setUint32(24, 8000, true); dv.setUint32(28, 8000, true); dv.setUint16(32, 1, true); dv.setUint16(34, 8, true); txt(36, 'data'); dv.setUint32(40, n, true);
  bytes.fill(128, 44);
  let bin = ''; bytes.forEach(v => bin += String.fromCharCode(v));
  return `data:audio/wav;base64,${btoa(bin)}`;
}
// An iPhone's silent (ringer) switch mutes web audio, but not audio that counts as playback. So the page says it is playing
// audio, and keeps a silent clip looping, and then only the volume buttons decide what you hear.
function playback() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
  try {
    if (!keep) { keep = new Audio(silence()); keep.loop = true; keep.preload = 'auto'; keep.setAttribute('playsinline', ''); keep.volume = 0.01; }
    if (soundOn() && keep.paused) keep.play().catch(() => {});
  } catch {}
}
function unlock() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  playback();
  ctx ??= new Ctx();
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
// iPhones only count some gestures as permission to play, so listen for all of them.
for (const e of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, unlock, { passive: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden) unlock(); });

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
// Thunder: a sharp crack, then a long low rumble that rolls away.
let rumbleBuf;
function thunder(at) {
  rumbleBuf ??= (() => { const b = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * 0.985 + (Math.random() * 2 - 1) * 0.12; d[i] = l; } return b; })();
  const s = ctx.currentTime + at, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = rumbleBuf; f.type = 'lowpass'; f.frequency.setValueAtTime(420, s); f.frequency.exponentialRampToValueAtTime(70, s + 3.4);
  g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(1.4, s + 0.08); g.gain.exponentialRampToValueAtTime(0.5, s + 0.9); g.gain.exponentialRampToValueAtTime(0.001, s + 3.8);
  src.connect(f).connect(g).connect(ctx.destination); src.start(s); src.stop(s + 4);
  noise(at, 0.14, 0.22, 1800, 0.4); tone(70, at, 0.5, 'sine', 0.25, -30);
}
const FX = {
  thunder,
  chirp: a => { tone(2700, a, 0.05, 'sine', 0.035, 700); tone(3100, a + 0.09, 0.06, 'sine', 0.035, -600); tone(2500, a + 0.18, 0.05, 'sine', 0.03, 500); },
  drip: a => { tone(1700, a, 0.09, 'sine', 0.05, -1000); tone(1300, a + 0.16, 0.12, 'sine', 0.02, -700); },
  growl: a => { tone(80, a, 0.5, 'sawtooth', 0.07, -25); noise(a, 0.4, 0.05, 220, 0.8); },
  enter: a => { tone(300, a, 0.5, 'sine', 0.1, -200); noise(a, 0.4, 0.08, 500, 0.6); },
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
// The audio clock in seconds, or 0 when sound is off or not unlocked yet. Songs use it to stay exactly on the beat.
// Weather beds: looping noise through filters, turned up and down smoothly. levels = { rain, wind, storm } from 0 to 1.
let amb;
function ambBed() {
  const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const mk = (type, freq, q) => { const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); src.buffer = buf; src.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0; src.connect(f).connect(g).connect(ctx.destination); src.start(); return { f, g }; };
  const wind = mk('lowpass', 520, 0.8), lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.17; lg.gain.value = 260; lfo.connect(lg).connect(wind.f.frequency); lfo.start();
  return { rain: mk('bandpass', 3400, 0.35), patter: mk('bandpass', 1100, 0.6), wind, rumble: mk('lowpass', 110, 0.7) };
}
export function ambience(l) {
  if (!ctx || ctx.state !== 'running' || !soundOn()) { if (amb) for (const k in amb) amb[k].g.gain.setTargetAtTime(0, ctx.currentTime, 0.2); return; }
  if (!l && !amb) return;
  amb ??= ambBed(); const t = ctx.currentTime, set = (n, v) => n.g.gain.setTargetAtTime(v, t, 0.5);
  set(amb.rain, (l?.rain ?? 0) * 0.15); set(amb.patter, (l?.rain ?? 0) * 0.12); set(amb.wind, (l?.wind ?? 0) * 0.2); set(amb.rumble, (l?.storm ?? 0) * 0.3);
}
export const clock = () => (ctx?.state === 'running' ? ctx.currentTime : 0);
// How long the device says it takes sound to come out (about 0.02 s on the built-in speakers, a lot more on Bluetooth).
export const outputLatency = () => (ctx ? (ctx.outputLatency || ctx.baseLatency || 0) : 0);
export function play(name, delay = 0) { if (ctx?.state === 'running' && soundOn()) FX[name]?.(delay); }

// ---- Instruments for the band game. Notes can be scheduled a little ahead with `delay` (seconds).
function curve(k) { const n = 256, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i * 2 / n - 1; c[i] = (1 + k) * x / (1 + k * Math.abs(x)); } return c; }
let driveCurve;
// One note: a stack of oscillators through a low-pass (or formant filters), an optional drive, and a plucked envelope.
function synth(freq, at, len, o = {}) {
  const t0 = ctx.currentTime + at, vol = o.vol ?? 0.15, out = ctx.createGain(), mix = ctx.createGain();
  mix.gain.value = 1 / (o.stack?.length ?? 1);
  for (const [cents, mult] of o.stack ?? [[0, 1]]) { const os = ctx.createOscillator(); os.type = o.type ?? 'sawtooth'; os.frequency.value = freq * mult; os.detune.value = cents; if (o.vib) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 5.5; lg.gain.value = o.vib; l.connect(lg).connect(os.detune); l.start(t0); l.stop(t0 + len + 0.1); } os.connect(mix); os.start(t0); os.stop(t0 + len + 0.12); }
  let node = mix;
  if (o.formants) { const sum = ctx.createGain(); for (const [f, q, gain] of o.formants) { const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; const gg = ctx.createGain(); gg.gain.value = gain; mix.connect(b).connect(gg).connect(sum); } node = sum; }
  else { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(o.lp ?? 2000, t0); if (o.lpEnd) f.frequency.exponentialRampToValueAtTime(o.lpEnd, t0 + len); f.Q.value = o.q ?? 1; node.connect(f); node = f; }
  if (o.drive) { driveCurve ??= curve(30); const sh = ctx.createWaveShaper(); sh.curve = driveCurve; node.connect(sh); node = sh; }
  node.connect(out); out.connect(ctx.destination);
  out.gain.setValueAtTime(0.0001, t0); out.gain.exponentialRampToValueAtTime(vol, t0 + (o.attack ?? 0.008)); out.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
}
const VOICES = {
  kick: (f, a, l, v) => { tone(150, a, 0.3, 'sine', 0.42 * v, -112); noise(a, 0.03, 0.14 * v, 2500, 1); },
  snare: (f, a, l, v) => { noise(a, 0.17, 0.2 * v, 1900, 0.6); tone(210, a, 0.11, 'triangle', 0.16 * v, -70); },
  hat: (f, a, l, v) => noise(a, 0.045, 0.075 * v, 8500, 1.2),
  crash: (f, a, l, v) => { noise(a, 1.1, 0.14 * v, 5200, 0.5); noise(a, 0.3, 0.1 * v, 9000, 0.8); },
  tom: (f, a, l, v) => tone(f || 120, a, 0.28, 'sine', 0.3 * v, -60),
  bass: (f, a, l, v) => { synth(f, a, l, { type: 'sawtooth', vol: 0.2 * v, lp: 900, lpEnd: 260, q: 2, stack: [[0, 1], [-6, 1]] }); synth(f, a, l, { type: 'sine', vol: 0.22 * v, lp: 400 }); },
  guitar: (f, a, l, v) => synth(f, a, l, { type: 'sawtooth', vol: 0.12 * v, lp: 3200, lpEnd: 1200, drive: true, stack: [[-8, 1], [8, 1], [0, 1.5], [4, 2]], attack: 0.004 }),
  vox: (f, a, l, v) => synth(f, a, l, { type: 'sawtooth', vol: 0.2 * v, vib: 14, attack: 0.04, stack: [[-6, 1], [6, 1], [0, 2]], formants: [[760, 7, 1], [1320, 9, 0.8], [2600, 10, 0.35]] }),
  pad: (f, a, l, v) => synth(f, a, l, { type: 'triangle', vol: 0.06 * v, lp: 1800, attack: 0.2, stack: [[-5, 1], [5, 1]] }),
  arp: (f, a, l, v) => synth(f, a, l, { type: 'square', vol: 0.045 * v, lp: 2600, lpEnd: 900, attack: 0.004 }),
  flub: (f, a, l, v) => { tone(90, a, 0.14, 'sawtooth', 0.08 * v, -30); noise(a, 0.1, 0.07 * v, 400, 1); },
};
export function voice(kind, freq = 0, delay = 0, len = 0.3, vol = 1) { if (ctx?.state === 'running' && soundOn()) VOICES[kind]?.(freq, delay, len, vol); }
