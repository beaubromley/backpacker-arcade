// Touchdown Drive: a retro top-down football game. Tap an open receiver to throw, then run it upfield: left and right to steer,
// spin and stiff arm to shake tacklers, burst for speed.
import { shade, poly, gem, beam, shadow, words } from '../lowpoly.js';
import { W, H, base, clamp, lerp, dist, GOOD, BAD, GREAT } from '../kit.js';

const BACK = -78, JUMP_R = 24, JUMP_GAP = 8, YD = 9, GOAL = 900, END = 990, BALL_SPEED = 470, RUN = 108, FG_MAX = 40, CATCH_R = 24;
// On-screen run controls: three action buttons on the right. Touch anywhere else for a control stick that steers.
const BTN = { get spin() { return [W - 122, 474, 30]; }, get arm() { return [W - 70, 410, 30]; }, get burst() { return [W - 48, 474, 34]; }, handoff: [58, 470, 34] };
// How much to spread formations on a wide board: the field gets wider, the players spread out, but not all the way.
const spread = () => 1 + (W / 360 - 1) * 0.9;
const ORDINAL = ['', '1st', '2nd', '3rd', '4th'];
const ROUTES = {
  go: [[0, 260]],
  slant: dir => [[0, 30], [dir * 70, 120], [dir * 100, 260]],
  out: dir => [[0, 100], [dir * 130, 110]],
  post: dir => [[0, 90], [dir * 70, 190], [dir * 110, 280]],
  curl: () => [[0, 130], [0, 108]],
  corner: dir => [[0, 95], [-dir * 110, 190], [-dir * 150, 260]],
};
const TEAMS = { you: ['#1f5f9e', '#ffffff'], them: ['#c8412b', '#f5c542'] };

export default {
  id: 'football', title: 'Touchdown Drive', tag: 'Sports', color: '#2f6b43', deep: true, wide: true,
  blurb: 'Retro football with both sides of the ball. Throw to the open receiver and run it in, kick the extra point or a field goal, then play defense when they have it.',
  how: 'Tap the field to SNAP the ball when you are ready. Pass or run: tap a receiver to throw (green ring means open), hit RUN to hand off, or drag the bottom of the screen to scramble in the pocket (drag up to run it yourself). The defense lines up for a run or a pass, so read it. On defense, pick RUN D or PASS D before the snap. After the catch, touch anywhere and drag to use the control stick (left and right steer, pull down to slow). SPIN makes a tackler whiff, ARM shoves one away, BURST is a short sprint. Defenders will run you down.',
  keys: 'Space or Enter snaps the ball. Keys 1, 2, 3 throw to a receiver, 4 hands off, left and right scramble in the pocket, up runs with the quarterback. Left and right arrows steer, X spins, Z stiff arms, space is a burst of speed.',
  levels: [
    { name: 'Pebble Creek Pups', cover: 0.8, rushes: 1, rushAt: 3.8, chase: 90, men: 3, deep: 1, seconds: 150, stars: [7, 14, 24] },
    { name: 'Maple Ridge Mustangs', cover: 0.86, rushes: 1, rushAt: 3.2, chase: 96, men: 3, deep: 1, seconds: 150, stars: [7, 14, 21] },
    { name: 'Harbor City Hawks', cover: 0.9, rushes: 2, rushAt: 2.8, chase: 102, men: 4, deep: 2, seconds: 150, stars: [7, 10, 17] },
    { name: 'Summit State Titans', cover: 0.9, rushes: 2, rushAt: 2.4, chase: 108, men: 4, deep: 2, seconds: 150, stars: [3, 7, 14] },
    { name: 'Gold Coast Grizzlies', cover: 0.95, rushes: 3, rushAt: 2.1, chase: 114, men: 5, deep: 3, seconds: 150, stars: [3, 7, 14] },
  ],
  make(level, rand) {
    const g = base({
      level, phase: 'huddle', phaseAt: 0, los: 225, gain: 225 + 90, dn: 1, drive: 0, qb: { x: W / 2, y: 207 }, rec: [], def: [], ball: null, runner: null, camY: 160,
      ptrX: W / 2, boostAt: -9, boostLeft: 0, spinAt: -9, armAt: -9, stick: null, dirOvr: null, juked: 0, shoved: 0, runs: 0, tackles: 0, mine: 0, opp: 0, oppTds: 0, fgs: 0, xps: 0, knocked: 0, myInts: 0, myKnocks: 0, sacksMade: 0, kick: null, dp: null, od: null, after: null, chosen: false, defOvr: null, defBoostAt: -9, defDiveAt: -9, boostD: 0, diveD: 0, playTime: 0, tds: 0, firsts: 0, yards: 0, banner: '', bannerAt: -9, comp: 0, picks: 0, sacks: 0,
      hud() {
        if (this.phase === 'defend' || this.phase === 'dcall' || (this.after === 'defense' || this.after === 'offense') && this.od) { const o = this.od; return o ? `D ${ORDINAL[Math.min(4, o.down)]} & ${Math.max(1, o.first - o.pos)}` : 'Defense'; }
        const togo = Math.max(1, Math.round((this.gain - this.los) / YD)); return `${ORDINAL[this.dn]} & ${this.gain >= GOAL ? 'Goal' : togo}`;
      },
      summary() {
        const r = this.mine > this.opp ? 'You win' : this.mine < this.opp ? 'You lose' : 'Tied';
        return `Final: you ${this.mine}, them ${this.opp}. ${r}. Defense: ${this.myInts} interceptions, ${this.myKnocks} knockdowns, ${this.sacksMade} sacks. Offense: ${this.picks} intercepted, ${this.knocked} knocked down.`;
      },
      lock() { this.gems = 0; this.win = this.mine > this.opp; },
      announce(text) { this.banner = text; this.bannerAt = this.now; },
      setup() {
        const los = this.los, flip = rand() < 0.5 ? 1 : -1;
        this.phase = 'huddle'; this.phaseAt = this.now; this.ball = null; this.runner = null; this.playTime = 0; this.blitzed = false; this.chosen = false; this.snapReady = false;
        this.qb = { x: W / 2, y: los - 20 };
        const names = ['go', 'slant', 'out', 'post', 'curl', 'corner'], sp = spread(), starts = [[W / 2 - 132 * sp, 0], [W / 2 + 132 * sp, 0], [W / 2 + 52 * sp, 6]];
        const routeOf = (x, i) => { const dir = x < W / 2 ? 1 : -1, r = ROUTES[names[Math.floor(rand() * names.length)]]; const rt = typeof r === 'function' ? r(dir) : r; return rt.map(([dx, dy]) => [dx * sp, dy]); };
        this.rec = starts.map(([x, off], i) => { const rt = routeOf(x, i); return { id: i, x, y: los + off, vx: 0, vy: 0, wp: rt.map(([dx, dy]) => [clamp(x + dx, 28, W - 28), Math.min(END - 16, los + off + dy)]), seg: 0, speed: 98 + i * 3, open: 0, delay: 0.25 + i * 0.05 }; });
        // The defense lines up for a run (closer to the line) or for a pass (deeper); you see which from where they stand.
        const runD = rand() < 0.5; this.call = runD ? 'run' : 'pass'; this.rb = { x: W / 2, y: los - 38, run: 0 };
        // Three linemen block at the line: on a pass they hold off the rushers, on a run they open a hole.
        this.ol = [W / 2 - 62 * sp, W / 2, W / 2 + 62 * sp].map(x => ({ x, y: los - 3, run: 0, used: false }));
        this.def = [];
        const men = level.men;
        for (let i = 0; i < Math.min(men, 3); i++) this.def.push({ k: 'cover', mark: i, x: starts[i][0], y: los + (runD ? 22 : 36) + (i === 2 ? 14 : 0), speed: 98 * level.cover });
        if (men > 3) this.def.push({ k: 'zone', x: W / 2, y: los + (runD ? 50 : 110), speed: 90 * level.cover });
        if (men > 4) this.def.push({ k: 'zone', x: 110 * sp * flip + W / 2, y: los + (runD ? 38 : 70), speed: 88 * level.cover });
        // Safeties play over the top: they stay deeper than the receiver they are watching, and run you down after the catch.
        for (let i = 0; i < level.deep; i++) this.def.push({ k: 'deep', lane: i, x: W / 2 + (i - (level.deep - 1) / 2) * 120 * sp, y: los + (runD ? 120 : 175) + (i % 2) * 25, speed: 96 * level.cover });
        const rn = level.rushes;
        for (let i = 0; i < rn; i++) this.def.push({ k: 'rush', x: W / 2 + (i - (rn - 1) / 2) * 60 * sp, y: los + 10, speed: 74 + level.chase * 0.25, at: level.rushAt + i * 0.25 });
      },
      // Snap the ball: the play starts when you say so (or when the play clock runs out).
      snap() { if (this.phase !== 'huddle' || !this.snapReady) return; this.phase = 'play'; this.phaseAt = this.now; this.sfx('tick'); },
      // Hand the ball to the running back: a run play.
      handoff() {
        if ((this.phase !== 'play' && this.phase !== 'huddle') || !this.rb) return;
        this.phase = 'play';
        this.phase = 'run'; this.phaseAt = this.now; this.runner = { x: this.rb.x, y: this.rb.y, vx: 0, boost: 0, spin: 0, arm: 0, armHit: false, react: 0.8, run: 0, safe: 0.5 };
        this.runs++; this.stick = null; this.rb = null; for (const d of this.def) d.stun = 0; this.sfx('whoosh');
      },
      // The quarterback keeps it and runs, straight from the pocket (also available before the snap).
      qbRun() {
        if ((this.phase !== 'play' && this.phase !== 'huddle') || !this.qb) return;
        this.phase = 'run'; this.phaseAt = this.now; this.runner = { x: this.qb.x, y: this.qb.y, vx: 0, boost: 0, spin: 0, arm: 0, armHit: false, react: 0.6, run: 0, safe: 0.5 };
        this.runs++; this.stick = null; this.rb = null; for (const d of this.def) d.stun = 0; this.sfx('whoosh'); this.say('Scramble!', GOOD);
      },
      // Throwing: tap a receiver (or hit RUN for a handoff). In the pocket, drag the bottom of the screen to scramble left and right, or up to take off and run.
      // Running: a control stick, with SPIN, ARM and BURST.
      down(x, y, id) {
        if (this.phase === 'choice') { if (y > 290 && y < 370) { const o = this.choiceOpts(); this.choose(o[Math.min(o.length - 1, Math.floor(x / (W / o.length)))]); } return; }
        if (this.phase === 'conv') { if (y > 290 && y < 370) this.convert(x < W / 2 ? 'kick' : 'two'); return; }
        if (this.phase === 'kick') return this.kickTap();
        if (this.phase === 'defend') {
          const hit = name => Math.hypot(x - BTN[name][0], y - BTN[name][1]) < BTN[name][2] + 8;
          if (hit('arm')) return this.dive();
          if (hit('burst')) return this.sprintD();
          if (!this.stick) this.stick = { id, x0: x, y0: y, x, y };
          return;
        }
        if (this.phase === 'dcall') { if (y > 392) this.chooseCall(x < W / 2 ? 'run' : 'pass'); return; }
        if (this.phase === 'huddle') { if (Math.hypot(x - BTN.handoff[0], y - BTN.handoff[1]) < BTN.handoff[2] + 10 || (this.rb && Math.hypot(x - this.rb.x, y - this.sy(this.rb.y)) < 26)) return this.handoff(); return this.snap(); }
        if (this.phase === 'play') {
          if (Math.hypot(x - BTN.handoff[0], y - BTN.handoff[1]) < BTN.handoff[2] + 10 || (this.rb && Math.hypot(x - this.rb.x, y - this.sy(this.rb.y)) < 26)) return this.handoff();
          if (y > 405) { if (!this.stick) this.stick = { id, x0: x, y0: y, x, y }; return; }
          let best = null, bd = 95;
          for (const r of this.rec) { const d = Math.hypot(x - r.x, y - this.sy(r.y)); if (d < bd) { bd = d; best = r; } }
          if (best) this.throwTo(best);
        } else if (this.phase === 'run') {
          const hit = name => Math.hypot(x - BTN[name][0], y - BTN[name][1]) < BTN[name][2] + 8;
          if (hit('spin')) return this.spin();
          if (hit('arm')) return this.stiffArm();
          if (hit('burst')) return this.boost();
          if (!this.stick) this.stick = { id, x0: x, y0: y, x, y };
        }
      },
      move(x, y, id) { if (this.stick && this.stick.id === id) { this.stick.x = x; this.stick.y = y; } },
      up(x, y, from, id) { if (this.stick && this.stick.id === id) this.stick = null; },
      key(code, on) {
        if (!on) return;
        const n = /^Digit(\d)$/.exec(code);
        if (this.phase === 'huddle' && (code === 'Space' || code === 'Enter')) return this.snap();
        if ((this.phase === 'play' || this.phase === 'huddle') && (code === 'ArrowUp' || code === 'KeyW')) return this.qbRun();
        if (n && (this.phase === 'play' || this.phase === 'huddle') && n[1] === '4') return this.handoff();
        if (n && this.phase === 'play' && this.rec[n[1] - 1]) this.throwTo(this.rec[n[1] - 1]);
        if (n && this.phase === 'dcall') this.chooseCall(n[1] === '2' ? 'pass' : 'run');
        if (n && this.phase === 'choice') { const o = this.choiceOpts(); if (o[n[1] - 1]) this.choose(o[n[1] - 1]); }
        if (n && this.phase === 'conv') this.convert(n[1] === '2' ? 'two' : 'kick');
        if (this.phase === 'kick' && (code === 'Space' || code === 'Enter' || n)) this.kickTap();
        if (this.phase === 'defend') { if (code === 'Space') this.sprintD(); if (code === 'KeyZ') this.dive(); }
        if (this.phase === 'run') { if (code === 'Space') this.boost(); if (code === 'KeyX') this.spin(); if (code === 'KeyZ') this.stiffArm(); }
      },
      // The stick's push, from -1 to 1 sideways, and how hard it is pulled back (0 to 1) to slow down.
      dirIn() { const k = this.keys; let d = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0); if (this.stick) { const sx = this.stick.x - this.stick.x0; d += Math.abs(sx) > 5 ? clamp(sx / 40, -1, 1) : 0; } return this.dirOvr ?? clamp(d, -1, 1); },
      slowIn() { const k = this.keys; let b = k.has('ArrowDown') || k.has('KeyS') ? 1 : 0; if (this.stick) b = Math.max(b, clamp((this.stick.y - this.stick.y0 - 10) / 40, 0, 1)); return b; },
      // Spin: for half a second a tackler who touches you just whiffs. Slows you a little and needs time to recover.
      spin() { if (this.phase === 'run' && this.runner && this.now - this.spinAt > 2.0 && this.runner.spin <= 0) { this.spinAt = this.now; this.runner.spin = 0.5; this.runner.spinHit = false; this.sfx('whoosh'); } },
      // Stiff arm: a quick shove that knocks a tackler in front of you or beside you out of the play. It does nothing to one coming from behind.
      stiffArm() { if (this.phase === 'run' && this.runner && this.now - this.armAt > 1.2) { this.armAt = this.now; this.runner.arm = 0.35; this.runner.armHit = false; this.sfx('thud'); } },
      boost() { if (this.now - this.boostAt > 1.6) { this.boostAt = this.now; this.boostLeft = 0.4; this.sfx('whoosh'); } },
      sy(wy) { return 410 - (wy - this.camY); },
      throwTo(r) {
        const B = { x: this.qb.x, y: this.qb.y };
        let t = 0.6, tx = r.x, ty = r.y;
        for (let k = 0; k < 4; k++) { const [px, py] = this.rpos(r, t); tx = px; ty = py; t = Math.hypot(tx - B.x, ty - B.y) / BALL_SPEED; }
        // A throw into tight coverage is harder to place: it drifts off the receiver, which is how a jump ball can be lost.
        let m = 1e9; for (const d of this.def) m = Math.min(m, Math.hypot(d.x - tx, d.y - ty));
        if (m < 36) { const ea = rand() * 6.283, ee = (36 - m) * 0.45; tx = clamp(tx + Math.cos(ea) * ee, 20, W - 20); ty = Math.min(END - 8, ty + Math.sin(ea) * ee); }
        this.phase = 'air'; this.phaseAt = this.now; this.ball = { x0: B.x, y0: B.y, tx, ty, t0: this.now, t1: this.now + t, r };
        this.sfx('whoosh');
      },
      // Where a receiver will be after t more seconds, if he keeps to his route.
      rpos(r, t) {
        let x = r.x, y = r.y, left = t, seg = r.seg;
        while (left > 0 && seg < r.wp.length) {
          const [wx, wy] = r.wp[seg], d = Math.hypot(wx - x, wy - y), step = r.speed * left;
          if (d <= step) { x = wx; y = wy; left -= d / r.speed; seg++; } else { x += (wx - x) / d * step; y += (wy - y) / d * step; left = 0; }
        }
        return [x, y];
      },
      endPlay(text, color, yardsTo, kind) {
        const to = yardsTo ?? this.los;
        this.phase = 'dead'; this.phaseAt = this.now; this.announce(text);
        if (this.twoPt) {
          this.twoPt = false; this.after = 'defense';
          if (to >= GOAL && kind !== 'turnover') { this.mine += 2; this.score = this.mine; this.announce('TWO POINT CONVERSION! +2'); this.sfx('win'); this.fx.burst(this.now, W / 2, 200, ['#f5c542', '#ffffff'], { n: 24, speed: 200 }); }
          else { this.announce('Two point try fails'); this.sfx('buzz'); }
          return;
        }
        const yards = Math.round((to - this.los) / YD);
        if (kind === 'turnover') { this.toDefense('Turnover!'); return; }
        if (yards > 0) this.yards += yards;
        if (to >= GOAL) { this.tds++; this.mine += 6; this.score = this.mine; this.announce('TOUCHDOWN! +6'); this.sfx('win'); this.fx.burst(this.now, W / 2, 200, ['#f5c542', '#ffffff', '#1f5f9e', '#c8412b'], { n: 40, speed: 260 }); this.after = 'xp'; return; }
        this.los = Math.max(40, to);
        if (this.los >= this.gain) { this.firsts++; this.dn = 1; this.gain = this.los + 90; this.announce('First down!'); this.sfx('coin'); }
        else { this.dn++; if (this.dn > 4) this.toDefense('Turned over on downs'); }
      },
      // After a drive ends, the other team gets the ball and you play defense. After a score, there is a kick first.
      toDefense(text) { this.announce(text); this.sfx('buzz'); this.after = 'defense'; this.phase = 'dead'; this.phaseAt = this.now; },
      resetOffense(los = 225) { this.drive++; this.los = los; this.dn = 1; this.gain = los + 90; this.setup(); },
      advance() {
        const a = this.after; this.after = null;
        if (a === 'xp') { this.phase = 'conv'; this.phaseAt = this.now; return; }
        if (a === 'defense') return this.startDefense();
        if (a === 'offense') return this.resetOffense();
        if (a === 'offense-pick') return this.resetOffense(270);
        this.setup();
      },
      // Fourth down inside field goal range: go for it, or kick.
      choiceOpts() { const o = ['go', 'punt']; if ((GOAL - this.los) / YD <= FG_MAX) o.push('fg'); return o; },
      // Punt: the ball goes 36 to 49 yards and they start from where it lands.
      punt() {
        const dist = 36 + Math.floor(rand() * 14), land = Math.round(this.los / YD) + dist;
        this.startPos = land >= 100 ? 20 : Math.max(8, 100 - land);
        this.toDefense(land >= 100 ? `Punt ${dist} yards: touchback` : `Punt ${dist} yards`);
      },
      // After a touchdown: kick the extra point, or go for two from the three yard line.
      convert(what) {
        if (this.phase !== 'conv') return;
        if (what === 'kick') return this.startKick('xp');
        this.twoPt = true; this.los = GOAL - 3 * YD; this.dn = 1; this.gain = GOAL; this.announce('Two point try'); this.sfx('tick'); this.setup();
      },
      choose(what) {
        if (this.phase !== 'choice') return;
        if (what === 'punt') return this.punt();
        if (what === 'fg') return this.startKick('fg');
        this.chosen = true; this.phase = 'huddle'; this.phaseAt = this.now - 0.9; this.sfx('tick');
      },
      // The kick is a timing bar: tap when the swinging marker is inside the green zone. Longer kicks have a smaller zone.
      startKick(kind) {
        const dist = kind === 'fg' ? Math.round((GOAL - this.los) / YD) + 17 : 33, w = kind === 'fg' ? clamp(88 - dist * 1.3, 20, 70) : 62;
        this.kick = { kind, dist, w, cz: W / 2 + (rand() - 0.5) * 100, t0: this.now, result: null, at: 0 };
        this.phase = 'kick'; this.phaseAt = this.now; this.announce(kind === 'fg' ? `${dist} yard field goal` : 'Extra point'); this.sfx('tick');
      },
      kickPos(t) { return W / 2 + 118 * Math.sin((t - this.kick.t0) * 3.2); },
      kickTap() { const k = this.kick; if (this.phase !== 'kick' || !k || k.result !== null || this.now - k.t0 < 0.25) return; k.pos = this.kickPos(this.now); k.result = Math.abs(k.pos - k.cz) < k.w / 2; k.at = this.now; this.sfx('kick'); },
      kickStep(t) {
        const k = this.kick;
        if (k.result === null && t - k.t0 > 6) { k.pos = this.kickPos(t); k.result = false; k.at = t; }
        if (k.result !== null && t - k.at > 1.2 && !k.done) {
          k.done = true;
          if (k.result) { const pts = k.kind === 'fg' ? 3 : 1; this.mine += pts; this.score = this.mine; if (k.kind === 'fg') this.fgs++; else this.xps++; this.announce(k.kind === 'fg' ? 'FIELD GOAL! +3' : 'Extra point is good! +1'); this.sfx('win'); this.fx.burst(t, W / 2, 200, ['#f5c542', '#ffffff'], { n: 24, speed: 200 }); }
          else { this.announce(k.kind === 'fg' ? 'No good!' : 'Extra point missed'); this.sfx('buzz'); }
          this.after = 'defense'; this.phase = 'dead'; this.phaseAt = t;
        }
      },
      // ---- Defense: they run a play at you, you chase the ball with a control stick.
      startDefense() {
        if (!this.od || this.od.over) { const sp = this.startPos ?? 25; this.startPos = null; this.od = { pos: sp, first: sp + 10, down: 1, over: false }; }
        const od = this.od, L = GOAL - od.pos * YD, toGo = Math.max(1, od.first - od.pos);
        // On fourth down in range they kick instead of running a play.
        if (od.down === 4 && od.pos >= 62) {
          od.over = true; this.after = 'offense'; this.phase = 'dead'; this.phaseAt = this.now; this.rec = []; this.def = []; this.runner = null; this.ball = null; this.rb = null;
          if (rand() < 0.7) { this.opp += 3; this.announce('THEIR FIELD GOAL +3'); this.sfx('buzz'); } else { this.announce('Their kick is no good!'); this.sfx('win'); }
          return;
        }
        // They tend to pass when it is a long way to go and to run when it is short, so down and distance is a clue.
        const pRun = clamp(0.62 - (toGo - 6) * 0.06, 0.2, 0.8), kind = rand() < pRun ? 'run' : 'pass';
        const mk = (x, y, extra = {}) => ({ x, y, vx: 0, vy: 0, run: 0, blocked: 0, ...extra });
        const back = mk(W / 2, L + 44), qb = mk(W / 2, L + 24);
        const dp = this.dp = { kind, L, pRun, t0: null, call: null, snapped: false, thrown: false, ball: null, result: null, endAt: 0, back, qb,
          carrier: kind === 'run' ? back : mk(W / 2, L + 44), blockers: [W / 2 - 30, W / 2 + 30].map(x => mk(x, L + 2)),
          recs: [mk(W / 2 - 116 * spread(), L + 4, { tx: W / 2 - (84 - rand() * 50) * spread() }), mk(W / 2 + 116 * spread(), L + 4, { tx: W / 2 + (34 + rand() * 50) * spread() })],
          me: mk(W / 2, L - 52, { you: true }), mates: [mk(W / 2 - 80 * spread(), L - 40), mk(W / 2 + 80 * spread(), L - 40), mk(W / 2, L - 90), mk(W / 2 - 30, L - 30)], lag: [rand() * 20, rand() * 20, rand() * 20, 0] };
        dp.carrier.has = kind === 'run';
        this.phase = 'dcall'; this.phaseAt = this.now; this.stick = null; this.boostD = 0; this.diveD = 0; this.rec = []; this.def = []; this.runner = null; this.ball = null; this.rb = null;
      },
      // Before the snap you pick the defense: lined up for a run (everybody close to the line) or for a pass (deeper, spread, one rusher).
      chooseCall(call) {
        if (this.phase !== 'dcall') return;
        const dp = this.dp, L = dp.L, run = call === 'run';
        const homes = run ? [[W / 2 - 72 * spread(), L - 24], [W / 2 + 72 * spread(), L - 24], [W / 2, L - 54], [W / 2, L - 96]] : [[W / 2 - 118 * spread(), L - 58], [W / 2 + 118 * spread(), L - 58], [W / 2, L - 128], [W / 2 - 30, L - 24]];
        dp.mates.forEach((m, i) => { m.hx = homes[i][0]; m.hy = homes[i][1]; });
        dp.me.hx = W / 2; dp.me.hy = run ? L - 38 : L - 72;
        dp.call = call; dp.t0 = this.now; this.phase = 'defend'; this.phaseAt = this.now; this.sfx('tick');
      },
      dcallStep(dt, t) {
        const dp = this.dp;
        this.camY += (clamp(dp.L - 160, 0, GOAL - 360) - this.camY) * Math.min(1, dt * 4);
        if (t - this.phaseAt > 5) this.chooseCall(dp.pRun >= 0.5 ? 'run' : 'pass');
      },
      defVec() {
        if (this.defOvr) return this.defOvr;
        const k = this.keys; let x = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0), y = (k.has('ArrowDown') || k.has('KeyS') ? 1 : 0) - (k.has('ArrowUp') || k.has('KeyW') ? 1 : 0);
        if (this.stick) { const dx = this.stick.x - this.stick.x0, dy = this.stick.y - this.stick.y0, d = Math.hypot(dx, dy); if (d > 5) { const m = Math.min(1, d / 40); x += dx / d * m; y += dy / d * m; } }
        const m = Math.hypot(x, y); return m > 1 ? { x: x / m, y: y / m } : { x, y };
      },
      sprintD() { if (this.phase === 'defend' && this.now - this.defBoostAt > 1.6) { this.defBoostAt = this.now; this.boostD = 0.45; this.sfx('whoosh'); } },
      dive() { if (this.phase === 'defend' && this.now - this.defDiveAt > 1.5) { this.defDiveAt = this.now; this.diveD = 0.3; this.sfx('thud'); } },
      defStep(dt, t) {
        const dp = this.dp, L = dp.L, me = dp.me, od = this.od;
        const focus = dp.carrier.has ? dp.carrier.y : dp.ball && dp.thrown ? dp.ball.ty : L;
        this.camY += (clamp(focus - 160, 0, GOAL - 360) - this.camY) * Math.min(1, dt * 4);
        if (dp.result) { if (t - dp.endAt > 1.4 && !dp.over) { dp.over = true; this.advance(); } return; }
        const age = t - dp.t0;
        if (age < 0.9) {
          // Your players jog to the spots the call puts them in.
          for (const d of [me, ...dp.mates]) { const dx = d.hx - d.x, dy = d.hy - d.y, dd = Math.hypot(dx, dy) || 1; if (dd > 2) { d.x += dx / dd * Math.min(dd, 190 * dt); d.y += dy / dd * Math.min(dd, 190 * dt); d.run += 190 * dt / 14; } }
          return;
        }
        if (!dp.snapped) { dp.snapped = true; dp.carrier.stumble = dp.kind === 'run' ? t + 0.45 : 0; this.sfx('tick'); }
        this.boostD = Math.max(0, this.boostD - dt); this.diveD = Math.max(0, this.diveD - dt);
        // You: a stick for sideways and up/down. Down the screen is toward your goal.
        const v = this.defVec(), sp = 120 * (this.boostD > 0 ? 1.55 : 1) * (me.blocked > t ? 0.3 : 1);
        me.x = clamp(me.x + v.x * sp * dt, 12, W - 12); me.y = clamp(me.y - v.y * sp * dt, -40, GOAL + 80); me.vx = v.x * sp; me.run += sp * dt / 14 * (v.x || v.y ? 1 : 0.1);
        const mates = dp.mates, c = dp.carrier, qb = dp.qb, defenders = [me, ...mates];
        // On a run the receivers block; on a pass they run routes. Blockers go after the nearest defender and slow him down on contact, once.
        const blockers = dp.kind === 'run' ? dp.blockers.concat(dp.recs) : dp.blockers;
        for (const b of blockers) {
          let n = null, nd = 1e9; for (const d of defenders) { const dd = Math.hypot(d.x - b.x, d.y - b.y); if (dd < nd) { nd = dd; n = d; } }
          if (n && nd < 130 && !b.used) { const k = 56 * dt / (nd || 1); b.x += (n.x - b.x) * k; b.y += (n.y - b.y) * k; b.run += 3 * dt; if (nd < 15) { n.blocked = t + 0.8; b.used = true; } }
        }
        // Your teammates: two cover the receivers, one plays deep, one rushes the passer. On a run they all pursue.
        mates.forEach((m, mi) => {
          let tx, ty, msp = 104;
          if (c.has) { const dc = Math.hypot(c.x - m.x, c.y - m.y), lead = dc < 28 ? 0 : Math.min(0.7, dc / 112 * 0.6); tx = c.x + (c.vx || 0) * lead; ty = c.y - 98 * lead; msp = 112; }
          else if (dp.thrown && dp.ball && Math.hypot(dp.ball.tx - m.x, dp.ball.ty - m.y) < 36) { tx = dp.ball.tx; ty = dp.ball.ty; msp = 30; }
          else if (dp.kind === 'pass' && mi === 3) { tx = dp.thrown ? dp.ball.tx : qb.x; ty = dp.thrown ? dp.ball.ty : qb.y; msp = 92; }
          else if (dp.kind === 'pass') { const r = dp.recs[mi === 2 ? (dp.recs[0].y < dp.recs[1].y ? 0 : 1) : mi]; tx = r.x; ty = r.y - (mi === 2 ? 34 : 14) - dp.lag[mi]; msp = 100; }
          else { tx = qb.x; ty = qb.y; }
          msp *= m.blocked > t ? 0.3 : 1;
          const dd = Math.hypot(tx - m.x, ty - m.y) || 1; if (dd > 3) { m.x += (tx - m.x) / dd * Math.min(msp * dt, dd); m.y += (ty - m.y) / dd * Math.min(msp * dt, dd); } m.run += msp * dt / 14;
        });
        const reach = this.diveD > 0 ? 28 : 18;
        if (dp.kind === 'pass' && !dp.thrown) {
          // The quarterback drops back, then throws to the most open receiver.
          qb.y = Math.min(L + 38, qb.y + 20 * dt);
          for (const r of dp.recs) { r.y = Math.max(BACK, r.y - 82 * dt); r.x += clamp(r.tx - r.x, -1, 1) * 30 * dt; r.run += 5 * dt; }
          for (const d of defenders) if (!(d.blocked > t)) if (Math.hypot(d.x - qb.x, d.y - qb.y) < 16) { dp.result = { kind: 'sack', gain: -6 }; this.sacksMade++; this.sfx('thud'); this.fx.shake(t, 6); return this.endDef(t); }
          if (age > 2.0 || (age > 1.3 && defenders.some(d => Math.hypot(d.x - qb.x, d.y - qb.y) < 48))) {
            let best = null, bd = -1; for (const r of dp.recs) { const o = Math.min(...defenders.map(d => Math.hypot(d.x - r.x, d.y - r.y))); if (o > bd) { bd = o; best = r; } }
            const tt = 0.7, ea = rand() * 6.283, ee = rand() * 14, tx = clamp(best.x + clamp(best.tx - best.x, -1, 1) * 30 * tt + Math.cos(ea) * ee, 20, W - 20), ty = Math.max(BACK + 8, best.y - 82 * tt + Math.sin(ea) * ee);
            dp.thrown = true; dp.target = best; dp.ball = { x0: qb.x, y0: qb.y, tx, ty, t0: t, t1: t + tt }; this.sfx('whoosh');
          }
        } else if (dp.kind === 'pass' && dp.thrown && !c.has) {
          const b = dp.ball; for (const r of dp.recs) { r.y = Math.max(BACK, r.y - 82 * dt); if (r === dp.target) r.x += clamp(r.tx - r.x, -1, 1) * 30 * dt; r.run += 5 * dt; }
          if (t >= b.t1) {
            const nearest = (arr, x, y) => arr.reduce((m, d) => Math.min(m, Math.hypot(d.x - x, d.y - y)), 1e9), dm = Math.hypot(me.x - b.tx, me.y - b.ty), dmates = nearest(mates, b.tx, b.ty);
            // The ball comes down inside a circle. Stand in it and be the closest to the middle and you pick it off; in it but not closest, you knock it down.
            // A jump ball: the closest to where it comes down gets it; if two are about as close, it bounces.
            const tr = dp.target, who = [{ k: 'me', dd: dm }, ...mates.map(m => ({ k: 'mate', dd: Math.hypot(m.x - b.tx, m.y - b.ty) })), { k: 'rec', dd: Math.hypot(tr.x - b.tx, tr.y - b.ty) }].filter(o => o.dd < JUMP_R).sort((p, q) => p.dd - q.dd);
            if (!who.length || (who.length > 1 && who[1].dd - who[0].dd < JUMP_GAP) || who[0].k === 'mate') { dp.result = { kind: 'knock', gain: 0 }; if (who.length) this.myKnocks++; this.sfx(who.length ? 'hit' : 'buzz'); return this.endDef(t); }
            if (who[0].k === 'me') { dp.result = { kind: 'int' }; this.myInts++; this.sfx('win'); this.fx.burst(t, W / 2, 220, ['#f5c542', '#ffffff'], { n: 24, speed: 200 }); return this.endDef(t); }
            c.has = true; c.stumble = t + 0.4; c.x = tr.x; c.y = tr.y; c.vx = 0; dp.recs = dp.recs.filter(r => r !== dp.target); this.sfx('coin');
          }
        }
        if (c.has) {
          // The ball carrier runs for the goal, weaving around anybody in front of him.
          const rs = (98 + (level.chase + 10 - 100) * 0.55) * (c.stumble > t ? 0.35 : 1) * (c.grabAt != null ? 0.5 : 1) * (c.boostUntil > t ? 1.3 : 1); let rx = clamp((W / 2 + Math.sin(age * 1.7) * 70 * spread() - c.x) * 0.05, -1, 1) * 40;
          for (const d of defenders) { const dx = c.x - d.x, dy = c.y - d.y, dd = Math.hypot(dx, dy); if (dd < 50 && dd > 22 && d.y < c.y + 8) rx += (dx >= 0 ? 1 : -1) * (50 - dd) * 0.45; }
          c.vx += (clamp(rx, -80, 80) - c.vx) * Math.min(1, dt * 5); c.x = clamp(c.x + c.vx * dt, 12, W - 12); c.y -= rs * dt * (1 - Math.min(0.3, Math.abs(c.vx) / 95 * 0.3)); c.run += rs * dt / 12;
          if (c.y <= 0) { dp.result = { kind: 'td' }; this.sfx('crash'); return this.endDef(t); }
          // A touch is a grab, not a tackle: he slows down, and two grabbers finish it faster. A strong runner can still break the first one.
          const hold = c.grabAt != null ? 8 : 0, grabbers = defenders.filter(d => Math.hypot(d.x - c.x, d.y - c.y) < (d === me ? reach : 15) + hold);
          if (grabbers.length) {
            c.loose = 0; if (c.grabAt == null) { c.grabAt = t; this.sfx('thud'); }
            if (t - c.grabAt > (grabbers.length > 1 ? 0.15 : 0.3)) {
              { dp.result = { kind: 'tackle', gain: Math.round((L - c.y) / YD) }; this.sfx('thud'); this.fx.shake(t, 4); return this.endDef(t); }
            }
          } else if (c.grabAt != null && (c.loose = (c.loose || 0) + dt) > 0.15) c.grabAt = null;
        }
      },
      // The play is over: move their drive along.
      endDef(t) {
        const dp = this.dp, od = this.od, r = dp.result; dp.endAt = t;
        if (r.kind === 'int') { od.over = true; this.after = 'offense-pick'; this.announce('INTERCEPTION! Your ball'); return; }
        if (r.kind === 'td') { const pts = 6 + (rand() < 0.85 ? 1 : 0); this.opp += pts; this.oppTds++; od.over = true; this.after = 'offense'; this.announce(`THEY SCORE! +${pts}`); return; }
        const gain = r.gain; od.pos += gain; const text = r.kind === 'sack' ? 'SACK!' : r.kind === 'knock' ? 'Knocked down!' : gain <= 0 ? 'Stuffed!' : `Tackled after ${gain}`;
        this.announce(text);
        if (od.pos >= 100) { this.opp += 7; this.oppTds++; od.over = true; this.after = 'offense'; this.announce('THEY SCORE! +7'); return; }
        if (od.pos >= od.first) { od.down = 1; od.first = od.pos + 10; } else od.down++;
        if (od.down > 4) {
          od.over = true; this.after = 'offense';
          this.announce('Stopped on downs! Your ball');
        } else this.after = 'defense';
      },
      update(dt, t) {
        if (this.phase === 'dcall') return this.dcallStep(dt, t);
        if (this.phase === 'defend') return this.defStep(dt, t);
        // A kick is taken up in the end zone, where the goalposts are, and the camera moves there.
        const kicking = this.phase === 'kick' || (this.phase === 'dead' && this.after === 'xp') || this.phase === 'conv';
        this.camY += ((kicking ? END - 255 : clamp((this.phase === 'run' && this.runner ? this.runner.y - 250 : this.phase === 'air' ? this.camY : this.los - 40), 0, GOAL - 360)) - this.camY) * Math.min(1, dt * 4);
        if (this.phase === 'kick') return this.kickStep(t);
        if (this.phase === 'choice') { if (t - this.phaseAt > 8) this.choose('go'); return; }
        if (this.phase === 'conv') { if (t - this.phaseAt > 8) this.convert('kick'); return; }
        if (this.phase === 'huddle') {
          if (!this.rec.length) this.setup();
          if (t - this.phaseAt > 0.9) {
            if (this.dn === 4 && !this.chosen) { this.phase = 'choice'; this.phaseAt = t; return; }
            if (!this.snapReady) { this.snapReady = true; this.readyAt = t; }
            if (t - this.readyAt > 12) this.snap();
          }
          return;
        }
        if (this.phase === 'dead') { if (t - this.phaseAt > 1.4) this.advance(); return; }
        this.playTime += dt;
        // In the pocket the quarterback can scramble: sideways with the stick or keys, and up to take off.
        if (this.phase === 'play') {
          const k = this.keys; let sx = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0);
          if (this.stick) { const dx = this.stick.x - this.stick.x0, dy = this.stick.y - this.stick.y0; if (Math.abs(dx) > 5) sx += clamp(dx / 40, -1, 1); if (dy < -36) return this.qbRun(); }
          if (this.scrambleOvr != null) sx = this.scrambleOvr;
          this.qb.x = clamp(this.qb.x + clamp(sx, -1, 1) * 96 * dt, 40, W - 40);
        }
        // The five second rush: hold the ball too long and everybody comes after the quarterback.
        if (this.phase === 'play' && this.playTime >= 5 && !this.blitzed) { this.blitzed = true; for (const d of this.def) if (d.k !== 'deep' && d.k !== 'rush') { d.k = 'rush'; d.at = 0; d.speed = 112; } for (const d of this.def) if (d.k === 'rush') { d.at = 0; d.speed = Math.max(d.speed, 108); } this.say('RUSH!', BAD); this.sfx('whoosh'); }
        const pass = this.phase === 'play' || this.phase === 'air';
        if (pass) {
          for (const r of this.rec) {
            if (this.ball && this.ball.r === r && this.phase === 'air') { } 
            if (this.playTime < r.delay || r.seg >= r.wp.length) { r.vx = r.vy = 0; if (r.seg >= r.wp.length) { r.y += 0; } continue; }
            const [wx, wy] = r.wp[r.seg], d = Math.hypot(wx - r.x, wy - r.y);
            if (d < 2) { r.seg++; continue; }
            r.vx = (wx - r.x) / d * r.speed; r.vy = (wy - r.y) / d * r.speed; r.x += r.vx * dt; r.y += r.vy * dt;
          }
        }
        // The linemen each take on the nearest defender once and hold him up for a moment.
        if (this.phase === 'play' || this.phase === 'run') for (const o of this.ol) {
          if (o.used) continue;
          let n = null, nd = 1e9; for (const d of this.def) { if (d.k === 'deep' || d.stun > 0 || (this.phase === 'play' && d.k !== 'rush')) continue; const dd = Math.hypot(d.x - o.x, d.y - o.y); if (dd < nd) { nd = dd; n = d; } }
          if (n && nd < 80) { const k = Math.min(1, 70 * dt / (nd || 1)); o.x += (n.x - o.x) * k; o.y += (n.y - o.y) * k; o.run += 3 * dt; if (nd < 15) { n.stun = 0.5; o.used = true; } }
        }
        // Defenders.
        for (const d of this.def) {
          let tx, ty, sp = d.speed;
          if (d.stun > 0) { d.stun -= dt; d.run = (d.run ?? 0) * 0.9; continue; }
          if (this.phase === 'run' && this.runner) {
            // Pursuit: run to where the runner will be, not where he is. Anybody he has already passed just chases him down from behind.
            const rn = this.runner, spd = level.chase * (d.k === 'zone' ? 1.0 : 0.97), reach = Math.hypot(rn.x - d.x, rn.y - d.y), lead = Math.min(0.5, reach / spd * 0.5);
            tx = clamp(rn.x + (rn.vx || 0) * lead, 10, W - 10); ty = rn.y + (rn.y > d.y ? 0 : RUN * lead); sp = spd;
            if (rn.react > 0 && d.y > rn.y + 20) { tx = d.x; ty = d.y; sp = 0; }
          }
          else if (d.k === 'deep') {
            // Over the top: watch the deepest receiver in this safety's part of the field, stay behind him and slide with him.
            const n = level.deep, inLane = r => n === 1 || (n === 2 ? (d.lane === 0) === (r.x < W / 2) : d.lane === 0 ? r.x < W / 2 - 60 * spread() : d.lane === 1 ? Math.abs(r.x - W / 2) <= 60 * spread() : r.x > W / 2 + 60 * spread());
            let w = null; for (const r of this.rec) if (inLane(r) && (!w || r.y > w.y)) w = r; if (!w) for (const r of this.rec) if (!w || r.y > w.y) w = r;
            tx = w.x * 0.85 + d.x * 0.15; ty = Math.max(this.los + 120, w.y + 34); sp = d.speed;
          }
          else if (d.k === 'rush') { if (this.playTime < d.at) { tx = d.x; ty = d.y; } else { tx = this.qb.x; ty = this.qb.y; } }
          else if (d.k === 'cover') { const r = this.rec[d.mark]; tx = r.x + r.vx * 0.12; ty = r.y + 11; }
          else { let n = null, bd = 1e9; for (const r of this.rec) { const dd = Math.hypot(r.x - d.x, r.y - d.y); if (dd < bd) { bd = dd; n = r; } } tx = n.x; ty = n.y + 22; }
          if (this.phase === 'air' && this.ball && d.k !== 'rush' && d.k !== 'cover' && (d.k !== 'deep' || this.ball.ty > this.los + 100) && Math.hypot(this.ball.tx - d.x, this.ball.ty - d.y) < 55) { tx = this.ball.tx; ty = this.ball.ty; sp *= 0.6; }
          const dd = Math.hypot(tx - d.x, ty - d.y);
          if (dd > 1) { const step = Math.min(dd, sp * dt); d.x += (tx - d.x) / dd * step; d.y += (ty - d.y) / dd * step; }
          d.face = Math.atan2(ty - d.y, tx - d.x);
          d.run = (d.run ?? 0) + sp * dt / 14;
        }
        for (const r of this.rec) {
          let m = 1e9; for (const d of this.def) m = Math.min(m, Math.hypot(d.x - r.x, d.y - r.y));
          r.open = m; r.run = (r.run ?? 0) + (r.vy ? r.speed * dt / 14 : 0);
        }
        if (this.phase === 'play') {
          for (const d of this.def) if (d.k === 'rush' && Math.hypot(d.x - this.qb.x, d.y - this.qb.y) < 13) { this.sacks++; this.endPlay('Sacked!', BAD, this.los - 54); this.sfx('thud'); this.fx.shake(t, 6); return; }
        }
        if (this.phase === 'air') {
          const b = this.ball;
          if (t >= b.t1) {
            const r = b.r, [rx, ry] = [r.x, r.y], reach = Math.hypot(rx - b.tx, ry - b.ty);
            // A jump ball: whoever is closest to where it comes down gets it. If two are about as close, it bounces away.
            const who = this.def.map(d => ({ d, dd: Math.hypot(d.x - b.tx, d.y - b.ty) })).filter(o => o.dd < JUMP_R); if (reach <= JUMP_R) who.push({ d: null, dd: reach }); who.sort((p, q) => p.dd - q.dd);
            if (!who.length) { this.endPlay('Incomplete', BAD, undefined); this.sfx('buzz'); }
            else if (who.length > 1 && who[1].dd - who[0].dd < JUMP_GAP) { this.knocked++; this.endPlay('Jump ball bounces!', BAD); this.sfx('hit'); }
            else if (who[0].d) { this.picks++; this.endPlay('Intercepted!', BAD, undefined, 'turnover'); this.sfx('crash'); this.fx.shake(t, 6); }
            else { this.comp++; this.phase = 'run'; this.phaseAt = t; this.runner = { x: rx, y: ry, vx: 0, boost: 0, spin: 0, arm: 0, armHit: false, react: 0.6, safe: 0.5 }; this.runs++; this.stick = null; for (const d of this.def) d.stun = 0; this.say('Caught it!', GOOD); this.sfx('coin'); }
          }
          return;
        }
        if (this.phase === 'run') {
          const rn = this.runner, dir = this.dirIn();
          this.boostLeft = Math.max(0, this.boostLeft - dt); rn.react = Math.max(0, rn.react - dt); rn.safe = Math.max(0, (rn.safe ?? 0) - dt); rn.spin = Math.max(0, rn.spin - dt); rn.arm = Math.max(0, rn.arm - dt);
          // Left and right set the sideways speed; it eases in and out so the runner leans into cuts.
          const spinning = rn.spin > 0, sp = RUN * (this.boostLeft > 0 ? 1.6 : 1) * (spinning ? 0.8 : 1) * (1 - 0.4 * this.slowIn()) * (rn.grabAt != null ? 0.5 : 1);
          rn.vx += (dir * 175 - rn.vx) * Math.min(1, dt * 11);
          rn.x = clamp(rn.x + rn.vx * dt, 10, W - 10); rn.y += sp * dt * (1 - Math.min(0.5, Math.abs(rn.vx) / 175 * 0.5)); rn.run = (rn.run ?? 0) + sp * dt / 12;
          if (rn.y >= GOAL) return this.endPlay('TOUCHDOWN!', GREAT, GOAL);
          // The stiff arm shoves one tackler in front of you or beside you out of the way.
          if (rn.arm > 0 && !rn.armHit) {
            for (const d of this.def) if (!(d.stun > 0) && d.y >= rn.y - 6 && Math.hypot(d.x - rn.x, d.y - rn.y) < 27) {
              rn.armHit = true; d.stun = 0.9; const dd = Math.hypot(d.x - rn.x, d.y - rn.y) || 1; d.x += (d.x - rn.x) / dd * 22; d.y += 6; this.shoved++; this.say('Stiff arm!', GREAT); this.sfx('hit'); this.fx.burst(t, rn.x, this.sy(rn.y), ['#ffffff', '#f5c542'], { n: 8, speed: 120 }); break;
            }
          }
          // A defender who touches you grabs on: you slow down, and if you cannot shake him in half a second you are down. Spin, stiff arm or burst breaks the grip.
          let touching = null;
          for (const d of this.def) {
            if (d.stun > 0 || rn.safe > 0) continue;
            if (Math.hypot(d.x - rn.x, d.y - rn.y) < (this.boostLeft > 0 ? 8 : 11)) {
              if (spinning && !rn.spinHit) { rn.spinHit = true; d.stun = 1.0; this.juked++; this.say('Juked!', GREAT); this.sfx('boing'); this.fx.burst(t, rn.x, this.sy(rn.y), ['#ffffff', '#7ae0a4'], { n: 8, speed: 120 }); continue; }
              touching = d; break;
            }
          }
          if (touching) {
            if (rn.grabAt == null) { rn.grabAt = t; this.sfx('thud'); this.fx.shake(t, 3); }
            const canSpin = rn.spin > 0 && !rn.spinHit, canArm = rn.arm > 0 && !rn.armHit;
            if (canSpin || canArm || this.boostLeft > 0.1) { if (canSpin) rn.spinHit = true; else if (canArm) rn.armHit = true; rn.grabAt = null; touching.stun = 0.9; this.juked++; this.say('Broke free!', GREAT); this.sfx('boing'); }
            else if (t - rn.grabAt > 0.9) { this.sfx('thud'); this.fx.shake(t, 4); this.tackles++; return this.endPlay('Tackled', BAD, rn.y); }
          } else if (rn.grabAt != null && !this.def.some(d => !(d.stun > 0) && Math.hypot(d.x - rn.x, d.y - rn.y) < 18)) rn.grabAt = null;
        }
      },
      draw(c) { scene(c, this, level); },
    });
    return g;
  },
};

function player(c, x, y, team, run, face = -Math.PI / 2, ball = false, s = 1, arm = null) {
  const [jersey, trim] = TEAMS[team], sw = Math.sin(run) * 4 * s;
  shadow(c, x, y + 9 * s, 9 * s, 3 * s, 0.22);
  beam(c, '#2a2f3d', x - 3 * s, y + 2 * s, x - 3 * s, y + 6 * s + sw * 0.5, 4.4 * s, 3.6 * s); beam(c, '#2a2f3d', x - 3 * s, y + 6 * s + sw * 0.5, x - 3.4 * s, y + 10 * s + sw, 3.6 * s, 3 * s);
  beam(c, '#2a2f3d', x + 3 * s, y + 2 * s, x + 3 * s, y + 6 * s - sw * 0.5, 4.4 * s, 3.6 * s); beam(c, '#2a2f3d', x + 3 * s, y + 6 * s - sw * 0.5, x + 3.4 * s, y + 10 * s - sw, 3.6 * s, 3 * s);
  gem(c, jersey, x, y - 2 * s, 8.5 * s, 8 * s, { sides: 7, depth: 0.25 });
  poly(c, trim, [[x - 7 * s, y - 2 * s], [x + 7 * s, y - 2 * s], [x + 6 * s, y + 1 * s], [x - 6 * s, y + 1 * s]]);
  // The two arms swing as he runs. In a stiff arm, one of them is the one reaching out, so he never has three.
  if (!(arm && arm.side < 0)) { beam(c, '#e0b08a', x - 8 * s, y - 4 * s, x - 10 * s, y - 1 * s - sw * 0.5, 3.2 * s, 2.8 * s); beam(c, '#e0b08a', x - 10 * s, y - 1 * s - sw * 0.5, x - 10.5 * s, y + 3 * s - sw, 2.8 * s, 2.6 * s); }
  if (!(arm && arm.side > 0)) { beam(c, '#e0b08a', x + 8 * s, y - 4 * s, x + 10 * s, y - 1 * s + sw * 0.5, 3.2 * s, 2.8 * s); beam(c, '#e0b08a', x + 10 * s, y - 1 * s + sw * 0.5, x + 10.5 * s, y + 3 * s + sw, 2.8 * s, 2.6 * s); }
  if (arm) { const ex = x + arm.side * (10 + 16 * arm.ext) * s, ey = y - (8 + 6 * arm.ext) * s; beam(c, '#e0b08a', x + arm.side * 8 * s, y - 4 * s, ex, ey, 3.4 * s, 3 * s); gem(c, '#e0b08a', ex + arm.side * s, ey, 3.2 * s, 3.2 * s, { sides: 6, depth: 0.1 }); }
  gem(c, shade(jersey, -0.15), x, y - 10 * s, 6 * s, 6 * s, { sides: 8, depth: 0.3 });
  poly(c, '#d8dde6', [[x - 4 * s, y - 9 * s], [x + 4 * s, y - 9 * s], [x + 3 * s, y - 6 * s], [x - 3 * s, y - 6 * s]]);
  if (ball) { gem(c, '#8a4f2a', x + 6 * s, y - 6 * s, 5 * s, 3.4 * s, { sides: 6, depth: 0.3 }); }
}

function scene(c, g, level) {
  const cam = g.camY, sy = wy => g.sy(wy);
  // Field: grass stripes every ten yards, yard lines, numbers, end zones.
  c.fillStyle = '#3f8f4c'; c.fillRect(0, 0, W, H);
  for (let k = -2; k < 13; k++) {
    const wy = k * 90, top = sy(wy + 90), bot = sy(wy);
    if (bot < -5 || top > H + 5) continue;
    poly(c, k % 2 ? '#3a8646' : '#449a52', [[0, top], [W, top], [W, bot], [0, bot]]);
    if (k >= 0 && k < 10) {
      poly(c, '#f3f1e6', [[0, bot - 1.5], [W, bot - 1.5], [W, bot + 1.5], [0, bot + 1.5]]);
      for (let x = 70; x < W; x += 110) poly(c, '#f3f1e6', [[x, bot - 5], [x + 2, bot - 5], [x + 2, bot + 5], [x, bot + 5]]);
      const label = k <= 5 ? k * 10 : (10 - k) * 10;
      if (k > 0) { words(c, String(label), 40, bot - 8, 20, 'rgba(243,241,230,.8)'); words(c, String(label), W - 40, bot - 8, 20, 'rgba(243,241,230,.8)'); }
    }
  }
  const gl = sy(GOAL), ge = sy(END);
  poly(c, '#c8412b', [[0, ge], [W, ge], [W, gl], [0, gl]]); words(c, 'HOME', W / 2, (gl + ge) / 2 + 10, 34, 'rgba(255,250,240,.6)');
  poly(c, '#f3f1e6', [[0, gl - 2], [W, gl - 2], [W, gl + 2], [0, gl + 2]]);
  if (!(g.phase === 'kick' || g.phase === 'conv' || (g.phase === 'dead' && g.after === 'xp'))) { poly(c, '#f5c542', [[160, ge + 12], [164, ge + 12], [164, ge - 20], [160, ge - 20]]); poly(c, '#f5c542', [[196, ge + 12], [200, ge + 12], [200, ge - 20], [196, ge - 20]]); poly(c, '#f5c542', [[160, ge + 14], [200, ge + 14], [200, ge + 10], [160, ge + 10]]); }
  poly(c, '#2a2f3d', [[0, 0], [8, 0], [8, H], [0, H]]); poly(c, '#2a2f3d', [[W - 8, 0], [W, 0], [W, H], [W - 8, H]]);
  // Line of scrimmage and the line to gain.
  const defending = (g.phase === 'defend' || g.phase === 'dcall') && g.dp, losW = defending ? g.dp.L : g.los, lineW = defending ? GOAL - g.od.first * YD : g.gain;
  poly(c, 'rgba(60,120,220,.7)', [[0, sy(losW) - 1.5], [W, sy(losW) - 1.5], [W, sy(losW) + 1.5], [0, sy(losW) + 1.5]]);
  if (defending ? lineW > 0 : g.gain < GOAL) poly(c, 'rgba(245,197,66,.9)', [[0, sy(lineW) - 2], [W, sy(lineW) - 2], [W, sy(lineW) + 2], [0, sy(lineW) + 2]]);
  if (!g.rec.length && !defending) return;
  // Routes shown as faint lines before the snap and as open rings during the play.
  if (g.phase === 'huddle') for (const r of g.rec) { c.setLineDash([5, 5]); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.moveTo(r.x, sy(r.y)); for (const [wx, wy] of r.wp) c.lineTo(wx, sy(wy)); c.stroke(); c.setLineDash([]); }
  const draws = [];
  g.def.forEach(d => draws.push([d.y, () => player(c, d.x, sy(d.y), 'them', d.run ?? 0, d.face)]));
  g.rec.forEach(r => { if (g.phase === 'run' && g.runner && g.ball?.r === r) return; draws.push([r.y, () => player(c, r.x, sy(r.y), 'you', r.run ?? 0)]); });
  if (g.runner) draws.push([g.runner.y, () => {
    const rn = g.runner, x = rn.x, y = sy(rn.y);
    if (rn.grabAt != null) { c.lineWidth = 4; c.strokeStyle = `rgba(255,70,50,${0.6 + 0.4 * Math.sin(g.now * 30)})`; c.beginPath(); c.arc(x, y - 2, 20, 0, 7); c.stroke(); }
    player(c, x, y, 'you', rn.run ?? 0, 0, true, g.boostLeft > 0 ? 1.15 : 1.05, rn.arm > 0 ? { side: rn.vx < -10 ? -1 : 1, ext: Math.sin((1 - rn.arm / 0.35) * Math.PI) } : null);
    if (rn.spin > 0) { const u = 1 - rn.spin / 0.5; c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(x, y - 2, 17, u * 12 + i * 2.1, u * 12 + i * 2.1 + 1.1); c.stroke(); } }
  }]);
  if (g.ol && (g.phase === 'huddle' || g.phase === 'play' || g.phase === 'air' || g.phase === 'run')) for (const o of g.ol) draws.push([o.y, () => player(c, o.x, sy(o.y), 'you', o.run, 0, false, 1.06)]);
  if (g.rb && (g.phase === 'huddle' || g.phase === 'play' || g.phase === 'air')) draws.push([g.rb.y, () => player(c, g.rb.x, sy(g.rb.y), 'you', 0, 0, false, 1.05)]);
  if (g.phase !== 'run' && !defending) draws.push([g.qb.y, () => player(c, g.qb.x, sy(g.qb.y), 'you', 0, 0, g.phase !== 'air' && g.phase !== 'dead', 1.1)]);
  if (defending) {
    const dp = g.dp, me = dp.me;
    for (const b of dp.blockers) draws.push([b.y, () => player(c, b.x, sy(b.y), 'them', b.run)]);
    draws.push([dp.qb.y, () => player(c, dp.qb.x, sy(dp.qb.y), 'them', 0, 0, dp.kind === 'pass' && !dp.thrown, 1.05)]);
    for (const r of dp.recs) draws.push([r.y, () => player(c, r.x, sy(r.y), 'them', r.run)]);
    draws.push([dp.back.y, () => player(c, dp.back.x, sy(dp.back.y), 'them', dp.back.run, 0, dp.carrier === dp.back && dp.carrier.has, 1.04)]);
    if (dp.carrier !== dp.back && dp.carrier.has) draws.push([dp.carrier.y, () => player(c, dp.carrier.x, sy(dp.carrier.y), 'them', dp.carrier.run, 0, true, 1.08)]);
    for (const m of dp.mates) draws.push([m.y, () => player(c, m.x, sy(m.y), 'you', m.run)]);
    draws.push([me.y, () => { const x = me.x, y = sy(me.y); c.lineWidth = 3; c.strokeStyle = g.diveD > 0 ? '#ffd45c' : 'rgba(255,255,255,.9)'; c.beginPath(); c.ellipse(x, y + 8, 17, 9, 0, 0, 7); c.stroke(); player(c, x, y, 'you', me.run, 0, false, 1.12); words(c, 'YOU', x, y - 22, 10, '#ffffff', '#1d1b16'); }]);
    if (dp.ball && dp.thrown && !dp.carrier.has && g.now < dp.ball.t1) { const b = dp.ball, u = clamp((g.now - b.t0) / (b.t1 - b.t0), 0, 1), x = b.x0 + (b.tx - b.x0) * u, y = b.y0 + (b.ty - b.y0) * u, h = Math.sin(u * Math.PI) * 38; shadow(c, x, sy(y) + 2, 6, 2.5, 0.3); gem(c, '#8a4f2a', x, sy(y) - h, 6, 4, { sides: 6, depth: 0.3 }); const dm = Math.hypot(me.x - b.tx, me.y - b.ty), dmates = Math.min(...dp.mates.map(m => Math.hypot(m.x - b.tx, m.y - b.ty)), Math.hypot(dp.target.x - b.tx, dp.target.y - b.ty)), inside = dm < JUMP_R, pick = inside && dmates - dm >= JUMP_GAP, cx = b.tx, cy = sy(b.ty), pulse = 0.5 + 0.5 * Math.sin(g.now * 14), col = pick ? '#7ae0a4' : inside ? '#ffd45c' : '#ffffff';
      c.globalAlpha = 0.22 + 0.12 * pulse; c.fillStyle = col; c.beginPath(); c.ellipse(cx, cy, CATCH_R, CATCH_R * 0.8, 0, 0, 7); c.fill(); c.globalAlpha = 1;
      c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); c.ellipse(cx, cy, CATCH_R, CATCH_R * 0.8, 0, 0, 7); c.stroke();
      c.lineWidth = 2; c.beginPath(); c.moveTo(cx - 7, cy); c.lineTo(cx + 7, cy); c.moveTo(cx, cy - 6); c.lineTo(cx, cy + 6); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 2; c.beginPath(); c.ellipse(cx, cy, CATCH_R * (1 - u) + 4, (CATCH_R * (1 - u) + 4) * 0.8, 0, 0, 7); c.stroke();
      if (inside) words(c, pick ? 'PICK!' : 'jump ball', cx, cy - CATCH_R - 6, 11, col, '#1d1b16'); }
  }
  draws.sort((a, b) => b[0] - a[0]).forEach(d => d[1]());
  if (g.phase === 'play') g.rec.forEach((r, i) => {
    const open = r.open > 30 ? '#7ae0a4' : r.open > 20 ? '#ffd45c' : '#ff7a6a', p = 0.5 + 0.5 * Math.sin(g.now * 8 + i);
    c.lineWidth = 2.5; c.strokeStyle = open; c.globalAlpha = 0.65 + 0.35 * p; c.beginPath(); c.arc(r.x, sy(r.y) + 2, 14 + p * 2, 0, 7); c.stroke(); c.globalAlpha = 1;
    words(c, String(i + 1), r.x, sy(r.y) - 18, 12, '#ffffff', '#1d1b16');
  });
  if (g.phase === 'air' && g.ball) {
    const b = g.ball, u = clamp((g.now - b.t0) / (b.t1 - b.t0), 0, 1), x = b.x0 + (b.tx - b.x0) * u, y = b.y0 + (b.ty - b.y0) * u, h = Math.sin(u * Math.PI) * 38;
    shadow(c, x, sy(y) + 2, 6, 2.5, 0.3); gem(c, '#8a4f2a', x, sy(y) - h, 6, 4, { sides: 6, depth: 0.3 });
    c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1.6; c.beginPath(); c.arc(b.tx, sy(b.ty), 12, 0, 7); c.stroke();
  }
  if (g.phase === 'run' && g.runner) {
    // Run controls: SPIN / ARM / BURST on the right, each with a ring that fills as it recharges, and the stick wherever you touch.
    footBtn(c, 'spin', 'SPIN', g.runner.spin > 0, clamp((g.now - g.spinAt) / 2.0, 0, 1)); footBtn(c, 'arm', 'ARM', g.runner.arm > 0, clamp((g.now - g.armAt) / 1.2, 0, 1)); footBtn(c, 'burst', 'BURST', g.boostLeft > 0, clamp((g.now - g.boostAt) / 1.6, 0, 1));
    footStick(c, g.stick);
    if (g.runner.grabAt != null) words(c, 'BREAK FREE!', W / 2, 190, 22, '#ff7a5a', '#1d1b16');
    if (g.runs <= 2 && g.now - g.phaseAt < 5 && !g.stick) { words(c, 'Touch anywhere and drag to steer', W / 2, 330, 15, '#fffaf0', '#1d1b16'); words(c, 'SPIN: tacklers whiff. ARM: shove them away', W / 2, 350, 12, '#fffaf0', '#1d1b16'); }
  }
  if (g.phase === 'dcall' && g.dp) {
    // Pick the defense. Down and distance is the clue to what they will do.
    const left = Math.max(0, 5 - (g.now - g.phaseAt));
    poly(c, 'rgba(29,27,22,.78)', [[0, 392], [W, 392], [W, H], [0, H]]); words(c, 'Pick your defense', W / 2, 414, 16, '#fffaf0', '#1d1b16');
    for (const [x0, label, sub, col] of [[16, 'RUN D', 'close to the line', '#2f8a4a'], [188, 'PASS D', 'deep and spread', '#2c6f8f']]) { poly(c, col, [[x0, 424], [x0 + 156, 424], [x0 + 156, 482], [x0, 482]]); words(c, label, x0 + 78, 455, 21, '#fffaf0', '#1d1b16'); words(c, sub, x0 + 78, 474, 11, '#fffaf0'); }
    c.fillStyle = '#ffd45c'; c.fillRect(16, 492, 328 * left / 5, 5);
  }
  if (g.phase === 'defend' && g.dp) {
    footBtn(c, 'arm', 'DIVE', g.diveD > 0, clamp((g.now - g.defDiveAt) / 1.5, 0, 1)); footBtn(c, 'burst', 'SPRINT', g.boostD > 0, clamp((g.now - g.defBoostAt) / 1.6, 0, 1));
    footStick(c, g.stick);
    words(c, 'DEFENSE', W / 2, 108, 14, '#ffd45c', '#1d1b16');
    if (g.now - g.dp.t0 < 5 && !g.stick && !g.dp.result) { words(c, 'Drag the stick to chase the ball carrier', W / 2, 330, 14, '#fffaf0', '#1d1b16'); words(c, 'Touch him to tackle. Pass in the air? Be the closest to the middle', W / 2, 348, 11, '#fffaf0', '#1d1b16'); words(c, 'of the circle to pick it off, or anywhere in it to swat it.', W / 2, 363, 11, '#fffaf0', '#1d1b16'); }
  }
  if (g.phase === 'choice') {
    // Fourth down: go for it, punt, or (in range) kick a field goal.
    const o = g.choiceOpts(), bw = (W - 24 - 8 * (o.length - 1)) / o.length, dist = Math.round((GOAL - g.los) / YD) + 17;
    poly(c, 'rgba(29,27,22,.72)', [[0, 280], [W, 280], [W, 380], [0, 380]]); words(c, o.includes('fg') ? `4th down, ${dist} yard kick` : '4th down', W / 2, 304, 16, '#fffaf0', '#1d1b16');
    o.forEach((k, i) => { const x0 = 12 + i * (bw + 8), col = k === 'go' ? '#e8604c' : k === 'punt' ? '#3f7fc4' : '#2f8a4a'; poly(c, col, [[x0, 316], [x0 + bw, 316], [x0 + bw, 366], [x0, 366]]); words(c, k === 'go' ? 'GO FOR IT' : k === 'punt' ? 'PUNT' : 'FIELD GOAL', x0 + bw / 2, 346, o.length > 2 ? 14 : 19, '#fffaf0', '#1d1b16'); });
  }
  if (g.phase === 'conv') {
    poly(c, 'rgba(29,27,22,.72)', [[0, 280], [W, 280], [W, 380], [0, 380]]); words(c, 'Touchdown! Kick or go for two?', W / 2, 304, 16, '#fffaf0', '#1d1b16');
    for (const [x0, label, col] of [[W / 2 - 164, 'KICK  1 PT', '#2f8a4a'], [W / 2 + 8, 'GO FOR 2', '#e8604c']]) { poly(c, col, [[x0, 316], [x0 + 156, 316], [x0 + 156, 366], [x0, 366]]); words(c, label, x0 + 78, 348, 19, '#fffaf0', '#1d1b16'); }
  }
  if (g.phase === 'kick' && g.kick) {
    const k = g.kick, t = g.now, pos = k.result === null ? g.kickPos(t) : k.pos, u = k.result === null ? 0 : clamp((t - k.at) / 0.9, 0, 1);
    // The goalposts stand on the end line, with the timing bar and the ball down below.
    const ey = sy(END); poly(c, '#f5c542', [[148, ey + 4], [153, ey + 4], [153, ey - 84], [148, ey - 84]]); poly(c, '#f5c542', [[207, ey + 4], [212, ey + 4], [212, ey - 84], [207, ey - 84]]); poly(c, '#f5c542', [[148, ey - 10], [212, ey - 10], [212, ey - 5], [148, ey - 5]]); poly(c, '#f5c542', [[177, ey - 5], [183, ey - 5], [183, ey + 22], [177, ey + 22]]);
    poly(c, 'rgba(29,27,22,.75)', [[44, 408], [316, 408], [316, 436], [44, 436]]); poly(c, '#7ae0a4', [[k.cz - k.w / 2, 410], [k.cz + k.w / 2, 410], [k.cz + k.w / 2, 434], [k.cz - k.w / 2, 434]]);
    poly(c, '#fffaf0', [[pos - 3, 404], [pos + 3, 404], [pos + 3, 440], [pos - 3, 440]]);
    const miss = k.result === false ? (pos > k.cz ? 1 : -1) * (30 + Math.abs(pos - k.cz) * 0.3) : 0, bx = lerp(W / 2, W / 2 + (k.result === false ? miss : (pos - k.cz) * 0.2), u), by = lerp(468, sy(END) - 40, u), bs = lerp(1, 0.4, u);
    gem(c, '#8a4f2a', bx, by, 9 * bs, 6 * bs, { sides: 6, depth: 0.3 });
    words(c, k.kind === 'fg' ? `${k.dist} yard field goal` : 'Extra point', W / 2, 392, 15, '#fffaf0', '#1d1b16');
    if (k.result === null) words(c, 'Tap when the marker is in the green', W / 2, 456, 13, '#fffaf0', '#1d1b16');
  }
  if (g.now - g.bannerAt < 1.4 && g.banner) { const a = clamp(1.4 - (g.now - g.bannerAt), 0, 1); c.globalAlpha = Math.min(1, a * 2); poly(c, 'rgba(29,27,22,.7)', [[0, 214], [W, 214], [W, 262], [0, 262]]); words(c, g.banner, W / 2, 250, 34, '#ffd45c', '#1d1b16'); c.globalAlpha = 1; }
  if (g.phase === 'huddle' && g.snapReady) { c.globalAlpha = 0.65 + 0.35 * Math.sin(g.now * 6); words(c, 'TAP TO SNAP', W / 2, 186, 19, '#ffe27a', '#1d1b16'); c.globalAlpha = 1; }
  if (g.phase === 'huddle' && g.now > 0.3) words(c, `${ORDINAL[g.dn]} and ${g.gain >= GOAL ? 'goal' : Math.max(1, Math.round((g.gain - g.los) / YD))}`, W / 2, 150, 26, '#fffaf0', '#1d1b16');
  // The scoreboard: both teams, then offense and defense numbers in small print.
  poly(c, 'rgba(29,27,22,.6)', [[W / 2 - 84, 30], [W / 2 + 84, 30], [W / 2 + 84, 50], [W / 2 - 84, 50]]); words(c, `YOU ${g.mine}`, W / 2 - 40, 46, 14, '#ffffff', '#1d1b16'); words(c, `THEM ${g.opp}`, W / 2 + 42, 46, 14, '#ffb4a8', '#1d1b16');
  words(c, `INT ${g.picks}  KD ${g.knocked}   def: INT ${g.myInts}  KD ${g.myKnocks}  SK ${g.sacksMade}`, W / 2, 62, 9.5, 'rgba(255,250,240,.85)', '#1d1b16');
  if (g.phase === 'play') { footBtn(c, 'handoff', 'RUN', false, 1); footStick(c, g.stick); if (g.runs <= 1 && g.playTime < 5 && !g.stick) words(c, 'Drag here to scramble. Drag up to run it.', 200, 448, 12, '#fffaf0', '#1d1b16'); }
  if (g.phase === 'play' && g.playTime > 0.4) {
    // A big countdown over the quarterback: five seconds before the whole defense comes.
    const left = Math.max(0, 5 - g.playTime), n = Math.ceil(left), qy = sy(g.qb.y), beat = 1 - (left % 1), col = left <= 0 ? '#ff3b2a' : left < 2 ? '#ff7a3a' : left < 3.5 ? '#ffd45c' : '#7ae0a4';
    if (left < 1.8) { c.globalAlpha = (0.12 + 0.12 * Math.sin(g.now * 16)) * (1.8 - left) / 1.8 + 0.06; poly(c, '#e8412b', [[0, 0], [W, 0], [W, H], [0, H]]); c.globalAlpha = 1; }
    c.lineWidth = 5; c.strokeStyle = 'rgba(29,27,22,.5)'; c.beginPath(); c.arc(g.qb.x, qy - 2, 24, 0, 7); c.stroke();
    c.strokeStyle = col; c.beginPath(); c.arc(g.qb.x, qy - 2, 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (left / 5)); c.stroke();
    words(c, left <= 0 ? 'RUSH!' : String(n), g.qb.x, qy - 34 - (left <= 0 ? 6 : 0), left <= 0 ? 34 : 38 + 10 * Math.max(0, beat - 0.7) * (left < 3 ? 1 : 0), col, '#1d1b16');
    if (left > 0) words(c, 'RUSH IN', g.qb.x, qy - 70, 11, '#fffaf0', '#1d1b16');
  }
  if (g.phase === 'play' || g.phase === 'air') {
    // The pocket clock: five seconds before the rush comes.
    const left = Math.max(0, 5 - g.playTime), danger = left < 1.5;
    poly(c, 'rgba(29,27,22,.6)', [[120, 70], [240, 70], [240, 80], [120, 80]]); poly(c, left <= 0 ? '#e8412b' : danger ? '#ff9a3c' : '#7ae0a4', [[122, 72], [122 + 116 * (left / 5), 72], [122 + 116 * (left / 5), 78], [122, 78]]);
    words(c, left <= 0 ? 'RUSH!' : `Rush in ${left.toFixed(1)}`, W / 2, 94, 12, left <= 0 || danger ? '#ffd45c' : '#fffaf0', '#1d1b16');
  }
  words(c, level.name, W / 2, 24, 13, 'rgba(255,250,240,.9)', '#1d1b16');
}

// A round on-screen button with a ring that fills as it recharges, and the control stick drawn where it was touched.
function footBtn(c, name, label, on, cool) {
  const [x, y, r] = BTN[name]; c.fillStyle = on ? 'rgba(255,212,92,.95)' : 'rgba(29,27,22,.55)'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  c.lineWidth = 4; c.strokeStyle = cool < 1 ? 'rgba(255,250,240,.3)' : 'rgba(255,250,240,.9)'; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke();
  if (cool < 1) { c.strokeStyle = '#4aa0dc'; c.beginPath(); c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * cool); c.stroke(); }
  words(c, label, x, y + 5, r > 32 ? 15 : 13, on ? '#1d1b16' : '#fffaf0', on ? '#fff2b0' : '#1d1b16');
}
function footStick(c, st) {
  if (!st) return;
  const dx = st.x - st.x0, dy = st.y - st.y0, d = Math.hypot(dx, dy) || 1, m = Math.min(d, 46), kx = st.x0 + dx / d * m, ky = st.y0 + dy / d * m;
  c.globalAlpha = 0.4; c.fillStyle = '#1d1b16'; c.beginPath(); c.arc(st.x0, st.y0, 46, 0, 7); c.fill();
  c.globalAlpha = 0.8; c.lineWidth = 4; c.strokeStyle = '#fffaf0'; c.beginPath(); c.arc(st.x0, st.y0, 46, 0, 7); c.stroke();
  c.globalAlpha = 0.95; gem(c, '#fffaf0', kx, ky, 17, 17, { sides: 12, depth: 0.2 }); c.globalAlpha = 1;
}
