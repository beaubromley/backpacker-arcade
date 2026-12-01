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
// Everything here goes through a small "studio": a compressor to keep chords from clipping and a room reverb that glues the
// instruments together. Plucked strings (guitar, bass, arp) are physically modelled (Karplus-Strong) instead of raw oscillators,
// and the drums are built from layers (a click, a body and a tail) rather than a single blip.
function curve(k) { const n = 512, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i * 2 / n - 1; c[i] = Math.tanh(k * x) / Math.tanh(k); } return c; }
let studio, ksCache = new Map(), ampCurve, bigCurve;
function room() { // an impulse response: a short burst of decaying, softly filtered noise, different in each ear
  const len = Math.floor(ctx.sampleRate * 1.7), ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < len; i++) { const t = i / ctx.sampleRate, env = Math.exp(-t * 3.4) * (1 - Math.exp(-t * 90)); lp += (((Math.random() * 2 - 1) * env) - lp) * (0.55 - 0.4 * Math.min(1, t / 1.2)); d[i] = lp * 1.6; } }
  return ir;
}
function bus() {
  if (studio && studio.ctx === ctx) return studio;
  const input = ctx.createGain(), comp = ctx.createDynamicsCompressor(), master = ctx.createGain(), send = ctx.createGain(), verb = ctx.createConvolver(), wet = ctx.createGain(), hp = ctx.createBiquadFilter();
  comp.threshold.value = -15; comp.knee.value = 12; comp.ratio.value = 3.2; comp.attack.value = 0.004; comp.release.value = 0.16;
  hp.type = 'highpass'; hp.frequency.value = 28; master.gain.value = 0.95; wet.gain.value = 0.34; verb.buffer = room();
  input.connect(hp).connect(comp); send.connect(verb).connect(wet).connect(comp); comp.connect(master).connect(ctx.destination);
  studio = { ctx, input, send }; ksCache = new Map(); return studio;
}
// Routes a node to the studio: `dry` into the mix, `wet` into the reverb.
function tapOut(node, vol = 1, wet = 0) { const b = bus(), g = ctx.createGain(); g.gain.value = vol; node.connect(g); g.connect(b.input); if (wet > 0) { const w = ctx.createGain(); w.gain.value = wet; g.connect(w); w.connect(b.send); } return g; }
// One plucked string rendered into a buffer (Karplus-Strong): noise bursts in a looping delay with a damping filter. `bright` keeps the
// high harmonics alive longer; `t60` is how long it rings; `pick` is where along the string it is plucked (changes the tone colour).
function ksString(freq, t60, bright, pick, dur, out, gain) {
  const sr = ctx.sampleRate, D = sr / freq - 0.5, L = Math.floor(D), frac = D - L, ap = (1 - frac) / (1 + frac), buf = new Float32Array(L + 2), n = Math.floor(sr * dur), rho = Math.exp(-6.9 / (t60 * freq));
  let seed = Math.floor(freq * 97) | 1; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; return (seed >>> 8) / 8388608 - 1; };
  const noise = new Float32Array(L); let lp = 0; for (let i = 0; i < L; i++) { lp += (rnd() - lp) * 0.7; noise[i] = lp; }
  const pk = Math.max(1, Math.floor(L * pick)); for (let i = 0; i < L; i++) buf[i] = noise[i] - (i >= pk ? noise[i - pk] : 0) * 0.9;
  let idx = 0, prev = 0, apx = 0, apy = 0;
  for (let i = 0; i < n; i++) {
    const a = buf[idx], b = buf[(idx + 1) % L], f = rho * (bright * a + (1 - bright) * 0.5 * (a + b)); // damped feedback
    const y = ap * (f - apy) + apx; apx = f; apy = y; // fractional-delay all-pass keeps the pitch exact
    buf[idx] = y; idx = (idx + 1) % L; out[i] += a * gain; prev = y;
  }
  void prev;
}
function pluckBuf(key, freq, strings, t60, bright, pick, dur) {
  const hit = ksCache.get(key); if (hit) return hit;
  const n = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0), arr = new Float32Array(n);
  for (const [mult, g, t] of strings) ksString(freq * mult, t60 * (t ?? 1), bright, pick, dur, arr, g);
  let pk = 0; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(arr[i])); const k = pk > 0 ? 0.9 / pk : 1; for (let i = 0; i < n; i++) d[i] = arr[i] * k;
  const fade = Math.floor(ctx.sampleRate * 0.03); for (let i = 0; i < fade; i++) d[n - 1 - i] *= i / fade;
  if (ksCache.size > 160) ksCache.clear(); ksCache.set(key, buf); return buf;
}
function playBuf(buf, t0, len, vol, chain, rel = 0.09, wet = 0.12) {
  const src = ctx.createBufferSource(), env = ctx.createGain(); src.buffer = buf; let node = src;
  for (const mk of chain ?? []) { const nx = mk(); node.connect(nx); node = nx; }
  node.connect(env); tapOut(env, 1, wet);
  env.gain.setValueAtTime(0.0001, t0); env.gain.exponentialRampToValueAtTime(vol, t0 + 0.004); env.gain.setValueAtTime(vol, t0 + Math.max(0.01, len)); env.gain.exponentialRampToValueAtTime(0.0001, t0 + len + rel);
  src.start(t0); src.stop(t0 + len + rel + 0.05);
}
const biq = (type, f, q = 0.7, gain = 0) => () => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = gain; return b; };
const shape = k => () => { const w = ctx.createWaveShaper(); w.curve = k > 20 ? (bigCurve ??= curve(k)) : (ampCurve ??= curve(k)); w.oversample = '2x'; return w; };
// A synthesized note from detuned oscillators: still used for pads and voices.
function synth(freq, at, len, o = {}) {
  const t0 = ctx.currentTime + at, vol = o.vol ?? 0.15, out = ctx.createGain(), mix = ctx.createGain();
  mix.gain.value = 1 / (o.stack?.length ?? 1);
  for (const [cents, mult] of o.stack ?? [[0, 1]]) { const os = ctx.createOscillator(); os.type = o.type ?? 'sawtooth'; os.frequency.value = freq * mult; os.detune.value = cents; if (o.vib) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 5.2 + Math.random() * 0.6; lg.gain.setValueAtTime(0, t0); lg.gain.linearRampToValueAtTime(o.vib, t0 + 0.25); l.connect(lg).connect(os.detune); l.start(t0); l.stop(t0 + len + 0.3); } os.connect(mix); os.start(t0); os.stop(t0 + len + 0.35); }
  let node = mix;
  if (o.formants) { const sum = ctx.createGain(); for (const [f, q, gain] of o.formants) { const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; const gg = ctx.createGain(); gg.gain.value = gain; mix.connect(b).connect(gg).connect(sum); } node = sum; }
  else { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(o.lp ?? 2000, t0); if (o.lpEnd) f.frequency.exponentialRampToValueAtTime(o.lpEnd, t0 + len); f.Q.value = o.q ?? 1; node.connect(f); node = f; }
  node.connect(out); tapOut(out, 1, o.wet ?? 0.15);
  const rel = o.release ?? 0.12; out.gain.setValueAtTime(0.0001, t0); out.gain.exponentialRampToValueAtTime(vol, t0 + (o.attack ?? 0.008)); out.gain.setValueAtTime(vol, t0 + Math.max(0.02, len - 0.02)); out.gain.exponentialRampToValueAtTime(0.0001, t0 + len + rel);
}
// Studio-side tone and noise helpers for the drums.
function btone(freq, at, len, type, vol, slide = 0, wet = 0, f2 = 0) {
  const o = ctx.createOscillator(), g = ctx.createGain(), s = ctx.currentTime + at; o.type = type; o.frequency.setValueAtTime(freq, s);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(25, f2 || freq + slide), s + Math.min(len, 0.12));
  g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(vol, s + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, s + len); o.connect(g); tapOut(g, 1, wet); o.start(s); o.stop(s + len + 0.02);
}
function bnoise(at, len, vol, chain, wet = 0) {
  noiseBuf ??= (() => { const b = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();
  const src = ctx.createBufferSource(), g = ctx.createGain(), s = ctx.currentTime + at; src.buffer = noiseBuf; let node = src;
  for (const mk of chain) { const nx = mk(); node.connect(nx); node = nx; }
  g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(vol, s + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, s + len); node.connect(g); tapOut(g, 1, wet); src.start(s, Math.random() * 0.2); src.stop(s + Math.min(len + 0.02, 0.45));
}
// The metallic shimmer of cymbals: six detuned square waves, high-passed.
function metal(at, len, vol, base, hp, wet = 0) {
  const g = ctx.createGain(), s = ctx.currentTime + at, f = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; f2.type = 'bandpass'; f2.frequency.value = hp * 1.5; f2.Q.value = 0.5;
  for (const r of [2, 3, 4.16, 5.43, 6.79, 8.21]) { const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = base * r; o.connect(f2); o.start(s); o.stop(s + len + 0.02); }
  f2.connect(f).connect(g); g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(vol, s + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, s + len); tapOut(g, 1, wet);
}
const FIFTH = 1.4983, HP80 = biq('highpass', 85, 0.7), CAB = [HP80, shape(11), biq('peaking', 1700, 1.1, 4), biq('lowpass', 4600, 0.7), biq('highshelf', 3200, 0.7, -3)];
const VOICES = {
  kick: (f, a, l, v) => { btone(165, a, 0.42, 'sine', 0.6 * v, -1, 0.02, 46); btone(95, a, 0.2, 'triangle', 0.18 * v, -1, 0, 50); bnoise(a, 0.016, 0.3 * v, [biq('bandpass', 3800, 0.9)]); },
  snare: (f, a, l, v) => { bnoise(a, 0.22, 0.32 * v, [biq('highpass', 900), biq('bandpass', 2600, 0.5)], 0.35); bnoise(a, 0.08, 0.18 * v, [biq('bandpass', 6500, 0.8)]); btone(190, a, 0.13, 'triangle', 0.3 * v, -1, 0.05, 130); btone(335, a, 0.09, 'sine', 0.15 * v, -1, 0, 240); },
  hat: (f, a, l, v) => metal(a, 0.05, 0.3 * v, 40, 7200),
  crash: (f, a, l, v) => { metal(a, 1.3, 0.06 * v, 52, 4200, 0.3); bnoise(a, 1.0, 0.1 * v, [biq('highpass', 3200), biq('peaking', 7500, 0.8, 4)], 0.3); },
  tom: (f, a, l, v) => { btone((f || 120) * 1.7, a, 0.34, 'sine', 0.5 * v, -1, 0.1, f || 120); bnoise(a, 0.02, 0.12 * v, [biq('bandpass', 1800, 0.8)]); },
  bass: (f, a, l, v) => { const b = pluckBuf(`b${f.toFixed(1)}`, f, [[1, 1], [2, 0.18, 0.5]], 1.6, 0.25, 0.22, 2.4); playBuf(b, ctx.currentTime + a, l, 0.32 * v, [biq('lowpass', 1500, 0.8), shape(2.5)], 0.1, 0.03); btone(f, a, Math.max(0.12, l), 'sine', 0.16 * v, 0, 0); },
  guitar: (f, a, l, v) => { const b = pluckBuf(`g${f.toFixed(1)}`, f, [[1, 1], [FIFTH, 0.8, 0.9], [2, 0.65, 0.8], [2.9966, 0.25, 0.6]], 2.4, 0.62, 0.14, 2.6); playBuf(b, ctx.currentTime + a, l, 0.085 * v * Math.min(1, Math.sqrt(280 / f)), CAB, 0.07, 0.13); },
  vox: (f, a, l, v) => synth(f, a, l, { type: 'sawtooth', vol: 0.024 * v, vib: 16, attack: 0.05, release: 0.18, wet: 0.3, stack: [[-7, 1], [7, 1], [0, 2], [3, 0.5]], formants: [[700, 7, 1], [1220, 9, 0.8], [2560, 10, 0.4], [3300, 12, 0.18]] }),
  pad: (f, a, l, v) => synth(f, a, l, { type: 'sawtooth', vol: 0.02 * v, lp: 900, lpEnd: 1500, attack: 0.3, release: 0.5, wet: 0.6, stack: [[-11, 1], [0, 1], [11, 1], [-1200, 1]] }),
  arp: (f, a, l, v) => { const b = pluckBuf(`a${f.toFixed(1)}`, f, [[1, 1], [2, 0.5, 0.6], [3, 0.2, 0.4]], 0.9, 0.8, 0.2, 1.2); playBuf(b, ctx.currentTime + a, Math.min(l, 0.5), 0.125 * v, [biq('lowpass', 5200, 0.7)], 0.1, 0.35); },
  flub: (f, a, l, v) => { btone(90, a, 0.14, 'sawtooth', 0.08 * v, -1, 0, 60); bnoise(a, 0.1, 0.07 * v, [biq('bandpass', 400, 1)]); },
};
export function voice(kind, freq = 0, delay = 0, len = 0.3, vol = 1) { if (ctx?.state === 'running' && soundOn()) VOICES[kind]?.(freq, delay, len, vol); }
// Test hook: render one voice offline and hand back the samples (used to check levels without speakers).
export async function _renderVoice(kind, freq, len, vol, dur) {
  const saved = [ctx, noiseBuf, studio, ksCache]; const sr = 44100; ctx = new OfflineAudioContext(1, Math.floor(sr * dur), sr); noiseBuf = null; studio = null; ksCache = new Map();
  try { VOICES[kind]?.(freq, 0, len, vol); const b = await ctx.startRendering(); return b.getChannelData(0); } finally { [ctx, noiseBuf, studio, ksCache] = saved; }
}
