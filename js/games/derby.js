// Home Run Derby: a batter at the plate and a pitcher who mixes fastballs, changeups, curveballs and slow lobs.
// Tap as the ball reaches the plate. A perfectly timed swing is a home run.
import { shade, poly, gem, block, beam, gradient, sky, cloud, shadow, words, ease } from '../lowpoly.js';
import { W, H, base, clamp, lerp, wrap, GOOD, BAD, GREAT } from '../kit.js';

const FROM = 150, PLATE = 420;
// How each pitch travels: u is how far along it is (0 to 1 at the plate), x its sideways break, y its loft.
const KINDS = {
  fastball: { name: 'Fastball', time: p => 0.9 - 0.42 * p, u: s => s, x: () => 0, y: s => 14 * Math.sin(Math.PI * s) },
  // The changeup eases off but is still moving as it crosses the plate (it used to creep up and sit there before the timing window).
  changeup: { name: 'Changeup', time: p => 1.35 - 0.45 * p, u: s => s < 1 ? 0.75 * s + 0.25 * (1 - (1 - s) ** 2) : 1 + (s - 1) * 0.75, x: () => 0, y: s => 22 * Math.sin(Math.PI * s) },
  curve: { name: 'Curveball', time: p => 1.25 - 0.45 * p, u: s => 0.45 * s + 0.55 * s ** 3, x: (s, side) => side * 95 * Math.sin(Math.PI * Math.min(1, s) ** 1.6), y: s => 30 * Math.sin(Math.PI * s) },
  slow: { name: 'Slow lob', time: p => 1.9 - 0.45 * p, u: s => s, x: () => 0, y: s => 150 * Math.sin(Math.PI * s) },
};

export default {
  id: 'derby', title: 'Home Run Derby', tag: 'Sports', color: '#e8a02c', wide: true, tapKey: true,
  blurb: 'Step up to the plate. Read the pitch, swing as it arrives and send it over the fence.',
  how: 'Tap (or press Space) as the ball reaches the plate. Fastballs are quick, curves bend, changeups float. A perfect swing is a home run; home runs in a row pay extra.',
  keys: 'Space or Enter to swing, or click.',
  levels: [
    { name: 'Backyard Batting', perfect: 0.042, good: 0.08, ok: 0.125, p0: 0, p1: 0.5, mix: [0.1, 0.3], seconds: 50, stars: [200, 450, 700] },
    { name: 'Little League', perfect: 0.037, good: 0.072, ok: 0.115, p0: 0.1, p1: 0.65, mix: [0.2, 0.4], seconds: 55, stars: [200, 430, 750] },
    { name: 'High School', perfect: 0.033, good: 0.067, ok: 0.108, p0: 0.25, p1: 0.8, mix: [0.3, 0.5], seconds: 55, stars: [200, 420, 780] },
    { name: 'College Ball', perfect: 0.029, good: 0.062, ok: 0.1, p0: 0.4, p1: 0.95, mix: [0.4, 0.62], seconds: 60, stars: [210, 430, 820] },
    { name: 'The Big Leagues', perfect: 0.025, good: 0.056, ok: 0.092, p0: 0.55, p1: 1, mix: [0.5, 0.75], seconds: 60, stars: [200, 420, 780] },
  ],
  make(level, rand) {
    const pitches = [], hardAt = t => lerp(level.p0, level.p1, clamp(t / level.seconds, 0, 1));
    for (let at = 0.9; at < level.seconds - 0.5;) {
      const p = hardAt(at), roll = rand(), mix = pitches.length < 2 ? 0 : lerp(level.mix[0], level.mix[1], clamp(at / level.seconds, 0, 1));
      const kind = roll >= mix ? 'fastball' : roll < mix * 0.42 ? 'curve' : roll < mix * 0.76 ? 'changeup' : 'slow';
      const flight = KINDS[kind].time(p) * (0.94 + rand() * 0.12);
      pitches.push({ at, flight, kind, side: rand() < 0.5 ? -1 : 1 });
      at += flight + 0.55 - 0.28 * p;
    }
    // Where the ball is, s being the share of the flight gone by.
    const spot = (q, s) => { const k = KINDS[q.kind], u = k.u(s); return { x: W / 2 + k.x(s, q.side), y: lerp(FROM, PLATE, u) - (s < 1 ? k.y(s) : 0), u }; };
    return base({
      level, pitches, spot, swung: -1, hit: null, homers: 0, streak: 0, best: 0, doubles: 0, singles: 0, whiffs: 0,
      hud() { return `Home runs ${this.homers}`; },
      lock() { this.gems = 0; },
      current(t) { return pitches.find(q => t >= q.at && t < q.at + q.flight + 0.3); },
      update() {},
      down() { this.swing(); },
      key(code, on) { if (on && (code === 'Space' || code === 'Enter')) this.swing(); },
      swing() {
        if (this.finished || this.now < this.swung + 0.35) return;
        this.swung = this.now;
        const q = this.current(this.now);
        if (!q || q.swung) return;
        q.swung = true;
        const early = q.at + q.flight - this.now, off = Math.abs(early), t = this.now, side = clamp(-early * 2200, -110, 110);
        if (off < level.perfect) {
          this.homers++; this.streak++; this.best = Math.max(this.best, this.streak);
          const pts = 15 + Math.min(20, (this.streak - 1) * 5), dist = Math.round(380 + (1 - off / level.perfect) * 100 + this.streak * 4);
          this.fx.shake(t, 7); this.fx.burst(t, W / 2, PLATE, ['#ffffff', '#ffd45c', '#ff8a3c'], { n: 24, speed: 260 });
          this.gain(pts, this.streak > 1 ? `HOME RUN x${this.streak}! +${pts}` : `HOME RUN! +${pts}`, GREAT); this.sfx('win');
          this.hit = { at: t, kind: 'hr', side, dist, dur: 1.5 }; q.gone = true;
        } else if (off < level.good) {
          this.streak = 0; this.doubles++; this.fx.burst(t, W / 2, PLATE, ['#ffffff', '#ffd45c'], { n: 12 }); this.gain(8, 'Double! +8'); this.sfx('coin');
          this.hit = { at: t, kind: 'double', side, dur: 1.0 }; q.gone = true;
        } else if (off < level.ok) {
          this.streak = 0; this.singles++; this.fx.burst(t, W / 2, PLATE, ['#ffffff'], { n: 7 }); this.gain(3, 'Single +3'); this.sfx('thud');
          this.hit = { at: t, kind: 'single', side, dur: 0.9 }; q.gone = true;
        } else { this.streak = 0; this.whiffs++; this.gain(-3, `${KINDS[q.kind].name}: ${early > 0 ? 'too early' : 'too late'}`, BAD); this.sfx('buzz'); }
      },
    draw(c) {
      sky(c, '#7ab8e6', '#d9eef8', 130);
      cloud(c, wrap(this.now * 6 + 40, W + 100) - 50, 40, 0.7); cloud(c, wrap(this.now * 4 + 270, W + 100) - 50, 62, 0.5);
      // Stands with a crowd that jumps for a home run.
      const cheer = this.hit?.up > 500 && this.now - this.hit.at < 1.2;
      poly(c, '#46587c', [[0, 78], [W / 2, 60], [W, 78], [W, 138], [0, 138]]);
      for (let row = 0; row < 3; row++) for (let i = 0, nc = Math.ceil(W / 12.5) + 1; i < nc; i++) {
        const x = i * 12.5 + (row % 2) * 6, y = 84 + row * 14 - Math.sin(x / W * Math.PI) * 14 - (cheer ? Math.abs(Math.sin(this.now * 14 + i + row)) * 5 : 0);
        gem(c, ['#e4572e', '#f2c14e', '#ffffff', '#6fb7e0', '#c4609a'][(i * 7 + row * 3) % 5], x, y, 4, 4.5, { sides: 6 });
      }
      block(c, '#2f6a52', -8, 126, W + 12, 20, 7);
      c.fillStyle = gradient(c, 144, H, '#6fae55', '#4f9040'); c.fillRect(0, 144, W, H - 144);
      for (let i = -4 - 2 * Math.ceil(W / 360); i < 5 + 2 * Math.ceil(W / 360); i += 2) poly(c, 'rgba(255,255,255,.07)', [[W / 2 + i * 22, 144], [W / 2 + (i + 1) * 22, 144], [W / 2 + (i + 1) * 100, H], [W / 2 + i * 100, H]]);
      poly(c, '#dba96e', [[W / 2, 146], [W / 2 + 126, 258], [W / 2, 400], [W / 2 - 126, 258]]); poly(c, '#74b35a', [[W / 2, 180], [W / 2 + 84, 256], [W / 2, 350], [W / 2 - 84, 256]]);
      gem(c, '#d29a5f', W / 2, FROM + 38, 30, 10, { sides: 10 }); gem(c, '#dba96e', W / 2, 452, 118, 56, { sides: 14, depth: 0.12 });
      for (const k of [-1, 1]) { c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 2.5; c.strokeRect(W / 2 + k * 54 - 20, PLATE - 8, 40, 58); }
      poly(c, '#ffffff', [[W / 2 - 20, PLATE + 10], [W / 2 + 20, PLATE + 10], [W / 2 + 20, PLATE + 20], [W / 2, PLATE + 32], [W / 2 - 20, PLATE + 20]]);
      c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2; c.setLineDash([5, 6]); c.beginPath(); c.ellipse(W / 2, PLATE, 22, 13, 0, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
      // Pitcher winds up before each throw.
      const next = pitches.find(q => q.at > this.now), wind = next && next.at - this.now < 0.4 ? 1 - (next.at - this.now) / 0.4 : 0;
      const q = this.current(this.now), thrown = q ? clamp((this.now - q.at) / 0.18, 0, 1) : 1;
      c.save(); c.translate(W / 2, FROM + 38); c.scale(1.35, 1.35); c.translate(-W / 2, -FROM - 38);
      shadow(c, W / 2, FROM + 38, 16, 5);
      beam(c, '#e9edf3', W / 2 - 5, FROM + 36, W / 2 - 3, FROM + 18, 6); beam(c, '#e9edf3', W / 2 + 6, FROM + 36 - wind * 12, W / 2 + 3, FROM + 18, 6);
      gem(c, '#c43d4b', W / 2, FROM + 9, 10, 13, { sides: 8 });
      const arm = wind ? lerp(0.6, -2.4, ease(wind)) : lerp(-2.4, 0.9, ease(thrown));
      beam(c, '#c43d4b', W / 2 + 7, FROM + 3, W / 2 + 7 + Math.cos(arm) * 15, FROM + 3 + Math.sin(arm) * 15, 5, 4);
      gem(c, '#e8b58e', W / 2, FROM - 8, 7, 7.5); gem(c, '#2b3550', W / 2, FROM - 13, 7.5, 4.5, { sides: 8 });
      c.restore();
      if (q && !q.gone) {
        const s = (this.now - q.at) / q.flight, at = spot(q, s), r = 4 + 9 * clamp(at.u, 0, 1.15);
        shadow(c, at.x, lerp(FROM + 38, PLATE + 22, at.u), r, r / 3, 0.18);
        c.save(); c.translate(at.x, at.y); gem(c, '#ffffff', 0, 0, r, r, { sides: 11, depth: 0.2 });
        // The seams spin: fast and sideways on a curve.
        c.rotate(this.now * (q.kind === 'curve' ? 22 * q.side : q.kind === 'fastball' ? 9 : 2.5));
        c.strokeStyle = '#d6453a'; c.lineWidth = r / 6;
        for (const k of [-1, 1]) { c.beginPath(); c.arc(k * r * 1.25, 0, r * 0.8, k > 0 ? 2.4 : -0.75, k > 0 ? 3.9 : 0.75); c.stroke(); }
        c.restore();
      }
      // Batter and bat. From a stance with the bat up behind him, it drops back, cuts across the plate
      // (about 0.07s after the tap) and finishes up toward the pitcher.
      const since = this.swung >= 0 ? this.now - this.swung : 1;
      const REST = -1.15, CONTACT = Math.PI, END = 4.45;
      const angle = since < 0.07 ? lerp(REST, CONTACT, since / 0.07) : since < 0.17 ? lerp(CONTACT, END, ease((since - 0.07) / 0.1))
        : since < 0.34 ? END : since < 0.5 ? lerp(END, REST + Math.PI * 2, ease((since - 0.34) / 0.16)) : REST;
      const turn = since < 0.12 ? ease(since / 0.12) : since < 0.34 ? 1 : since < 0.5 ? 1 - ease((since - 0.34) / 0.16) : 0;
      const bx = W / 2 + 88, hand = [lerp(bx + 2, bx - 28, turn), lerp(PLATE - 26, PLATE - 6, Math.min(1, since < 0.34 ? since / 0.07 : turn))];
      const tipAt = a => [hand[0] + Math.cos(a) * 82, hand[1] + Math.sin(a) * (Math.sin(a) < 0 ? 72 : 42)];
      const bat = () => {
        const tip = tipAt(angle);
        beam(c, '#c98a4b', hand[0], hand[1], tip[0], tip[1], 5, 13); gem(c, '#c98a4b', tip[0], tip[1], 6.5, 6.5, { sides: 8 });
      };
      shadow(c, bx, PLATE + 52, 30, 8);
      // The stretch of the swing behind him is drawn before the body.
      const behind = since >= 0.5 || since < 0.02;
      if (behind) bat();
      beam(c, '#e9edf3', bx - 14 - turn * 5, PLATE + 50, bx - 4, PLATE + 20, 12, 13); beam(c, '#e9edf3', bx + 16, PLATE + 48, bx + 6, PLATE + 20, 12, 13);
      gem(c, '#3b6fb8', bx - turn * 4, PLATE - 2, 20 - turn * 3, 28, { sides: 9 });
      const hx = bx - 4 - turn * 5;
      gem(c, '#e8b58e', hx, PLATE - 38, 13, 14); gem(c, '#2b4f8c', hx + 1, PLATE - 45, 15, 10, { sides: 9 });
      poly(c, '#2b4f8c', [[hx - 10, PLATE - 44], [hx - 25, PLATE - 39], [hx - 9, PLATE - 38]]);
      // A white streak follows the barrel through the zone.
      if (since > 0.02 && since < 0.24) {
        const tail = Math.max(REST + 0.8, angle - 1.9);
        c.globalAlpha = 0.45 * (since < 0.1 ? 1 : (0.24 - since) / 0.14);
        poly(c, '#ffffff', [hand, ...Array.from({ length: 8 }, (_, i) => tipAt(lerp(tail, angle, i / 7)))]); c.globalAlpha = 1;
      }
      if (!behind) bat();
      beam(c, '#3b6fb8', bx - 8 - turn * 4, PLATE - 14, hand[0], hand[1], 11, 8); gem(c, '#e8b58e', hand[0], hand[1], 6.5, 6.5);
      // After contact the ball flies off: over the fence for a home run, off the wall for a double, along the grass for a single.
      const hit = this.hit;
      if (hit && this.now - hit.at < hit.dur) {
        const k = (this.now - hit.at) / hit.dur, ty = hit.kind === 'hr' ? 70 : hit.kind === 'double' ? 150 : 330, arc = hit.kind === 'hr' ? 170 : hit.kind === 'double' ? 100 : 26;
        for (let i = 3; i >= 0; i--) {
          const s = clamp(k - i * 0.03, 0, 1), x = W / 2 + hit.side * s * (hit.kind === 'single' ? 0.6 : 1), y = lerp(PLATE - 24, ty, ease(s)) - arc * Math.sin(Math.PI * s) * (hit.kind === 'single' ? 0.4 : 0.75), r = Math.max(2.5, lerp(13, 4, s));
          const a = i ? 0.28 - i * 0.06 : (hit.kind === 'hr' && s >= 1 ? 0 : 1); c.globalAlpha = a; if (a > 0) gem(c, '#ffffff', x, y + (hit.kind === 'single' ? Math.abs(Math.sin(s * 14)) * -6 : 0), r, r, { sides: 10, depth: 0.2 });
        }
        c.globalAlpha = 1;
        if (hit.kind === 'hr' && k > 0.25) { c.globalAlpha = clamp((hit.dur - (this.now - hit.at)) / 0.6, 0, 1); words(c, `${hit.dist} ft`, W / 2 + hit.side * 0.7, 108 - k * 14, 20, '#ffd45c', '#5a3d22'); c.globalAlpha = 1; }
      }
      if (this.now < 6) words(c, 'Tap as the ball reaches the plate', W / 2, 508, 14, '#ffffff', '#5a3d22');
      words(c, `HR ${this.homers}   Streak ${this.streak}`, W / 2, 26, 16, '#ffffff', '#5a3d22');
    },
    });
  },
};
