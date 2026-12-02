// Miles: a boy named Miles, an endless world, and nowhere he has to be. Start at home on foot, find a bike, a jeep, a boat or a plane,
// and see how far you can go. The score is how far you have travelled: feet for the first mile, then miles. There is no clock.
import { shade, poly, words } from '../lowpoly.js';
import { W, H, SAFE, base, clamp } from '../kit.js';
import { cam, setCam, project, hex, mix, CY, setCY } from '../mini3d.js';
import { createWorld, drawLand, sm, BIOME_NAME, LM_NAME, VC, BAYS, LAUNCH, resetTerrainCache } from '../miles-world.js';
import { boyParts, vehicleParts, drawParts, chuteParts, skydiverParts, setSuit } from '../miles-models.js';
import { animalParts, birdParts, animalsIn, flocksIn, stepAnimal, heightOf, NAME as ANIMAL_NAME, KINDS as ANIMAL_KINDS, AV, BV } from '../miles-animals.js';
import { makeCave, caveStep, drawCave } from '../miles-cave.js';

const STICK = 46, TAU = Math.PI * 2;
const wrapA = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
const ACT = { get x() { return W - 50 - SAFE.r; }, get y() { return H - 178; }, r: 30 };
const GAS = { get x() { return W - 58 - SAFE.r; }, get y() { return H - 80; }, r: 42 };
const BRK = { get x() { return W - 152 - SAFE.r; }, get y() { return H - 62; }, r: 31 };
const END = { get x() { return 10 + SAFE.l; }, y: 92, w: 96, h: 26 };
// Every vehicle is a row here: how it drives, how the camera sits behind it, what it costs to keep at home. To add a vehicle, add a row,
// a model in miles-models.js, and a line in the spawn table in miles-world.js.
const VEH = {
  skate: { name: 'Skateboard', kind: 'ground', miles: 0.5, maxS: 36, acc: 22, brk: 45, turn: 3.2, grip: 7, rad: 1.8, cam: [24, 9], climb: 0.6, wheel: 0.6, home: 12, desc: 'Small, quick to turn, and fun.' },
  scooter: { name: 'Scooter', kind: 'ground', miles: 1, maxS: 42, acc: 26, brk: 55, turn: 3.0, grip: 8, rad: 2, cam: [26, 9], climb: 0.65, wheel: 0.8, home: 15, desc: 'Kick off and glide.' },
  bike: { name: 'Bike', kind: 'ground', miles: 1.5, maxS: 58, acc: 34, brk: 70, turn: 2.6, grip: 9, rad: 2.6, cam: [30, 11], climb: 0.8, wheel: 1.7, home: 25, desc: 'Pedal anywhere.' },
  moto: { name: 'Motorbike', kind: 'ground', miles: 6, maxS: 150, acc: 62, brk: 100, turn: 2.8, grip: 7, rad: 2.8, cam: [34, 12], climb: 0.9, wheel: 1.9, home: 70, desc: 'Quick and nimble.' },
  sedan: { name: 'Car', kind: 'ground', miles: 3, maxS: 150, acc: 55, brk: 105, turn: 2.0, grip: 4.6, rad: 6, cam: [46, 17], climb: 0.8, wheel: 1.6, home: 55, desc: 'A regular family car.' },
  sports: { name: 'Sports car', kind: 'ground', miles: 15, maxS: 195, acc: 85, brk: 130, turn: 2.1, grip: 5.6, rad: 6, cam: [48, 16], climb: 0.65, wheel: 1.55, home: 140, desc: 'The fastest thing on the ground.' },
  van: { name: 'Van', kind: 'ground', miles: 3, maxS: 115, acc: 38, brk: 90, turn: 1.6, grip: 4.2, rad: 7, cam: [50, 20], climb: 0.75, wheel: 1.7, home: 55, desc: 'Roomy and steady.' },
  pickup: { name: 'Pickup truck', kind: 'ground', miles: 4, maxS: 130, acc: 52, brk: 105, turn: 1.85, grip: 4.4, rad: 7, cam: [48, 18], climb: 1.0, wheel: 2.0, home: 65, desc: 'Tough on rough ground.' },
  jeep: { name: 'Jeep', kind: 'ground', miles: 4, maxS: 135, acc: 58, brk: 115, turn: 2.0, grip: 4.6, rad: 6.5, cam: [50, 19], climb: 1.2, wheel: 2.95, home: 60, desc: 'Goes almost anywhere.' },
  monster: { name: 'Monster truck', kind: 'ground', miles: 12, maxS: 110, acc: 50, brk: 90, turn: 1.7, grip: 3.8, rad: 9, cam: [66, 26], climb: 1.8, wheel: 4.4, crush: true, home: 120, desc: 'Climbs steep hills and flattens bushes, rocks and cacti.' },
  tractor: { name: 'Tractor', kind: 'ground', miles: 2, maxS: 46, acc: 22, brk: 60, turn: 1.6, grip: 6, rad: 6, cam: [42, 16], climb: 1.3, wheel: 3.0, home: 30, desc: 'Slow, steady and silly.' },
  bus: { name: 'School bus', kind: 'ground', miles: 6, maxS: 95, acc: 28, brk: 70, turn: 1.15, grip: 4, rad: 9, cam: [66, 24], climb: 0.6, wheel: 1.9, home: 80, desc: 'A very long vehicle.' },
  snow: { name: 'Snowmobile', kind: 'ground', miles: 5, maxS: 150, acc: 62, brk: 75, turn: 1.9, grip: 2.2, rad: 4.4, cam: [38, 14], climb: 0.9, wheel: 2, home: 75, desc: 'Flies over snow.' },
  boat: { name: 'Boat', kind: 'water', miles: 8, maxS: 100, acc: 42, brk: 55, turn: 1.55, grip: 1.5, rad: 5.5, cam: [48, 17], climb: 0, wheel: 2, home: 85, desc: 'A speedboat for the pond.' },
  jetski: { name: 'Jet ski', kind: 'water', miles: 10, maxS: 135, acc: 72, brk: 55, turn: 2.3, grip: 1.8, rad: 3.6, cam: [34, 13], climb: 0, wheel: 2, home: 95, desc: 'Fast and splashy.' },
  plane: { name: 'Small plane', kind: 'air', miles: 20, maxS: 175, acc: 40, brk: 60, turn: 0.9, grip: 8, rad: 7, cam: [76, 24], climb: 0.7, wheel: 1, cruise: 230, rot: 96, stall: 88, atk: 1.15, pitchMax: 0.75, home: 150, desc: 'A runway and a plane, ready for take-off.' },
  biplane: { name: 'Biplane', kind: 'air', miles: 25, maxS: 120, acc: 38, brk: 55, turn: 1.1, grip: 8, rad: 6.5, cam: [66, 22], climb: 0.7, wheel: 0.9, cruise: 170, rot: 68, stall: 62, atk: 1.5, pitchMax: 0.85, home: 170, desc: 'Slow, nimble and fun to loop around in.' },
  airliner: { name: 'Airliner', kind: 'air', miles: 40, maxS: 230, acc: 34, brk: 70, turn: 0.55, grip: 8, rad: 26, cam: [150, 38], climb: 0.5, wheel: 1.5, cruise: 330, rot: 150, stall: 125, atk: 0.62, pitchMax: 0.5, home: 320, desc: 'A big jet. It needs the whole runway.' },
  rocket: { name: 'Rocket ship', kind: 'space', miles: 35, maxS: 0, acc: 0, brk: 0, turn: 0, grip: 0, rad: 5, cam: [64, 26], climb: 0, wheel: 1, home: 500, desc: 'Blast straight up from home and fly to the space station, the Moon and Mars.' },
  lunar: { name: 'Lunar rover', kind: 'ground', miles: 20, maxS: 70, acc: 30, brk: 60, turn: 2.2, grip: 5, rad: 4, cam: [38, 14], climb: 1.1, wheel: 1.5, home: 220, desc: 'The buggy from the Moon. Fun anywhere.' },
  curiosity: { name: 'Curiosity rover', kind: 'ground', miles: 25, maxS: 56, acc: 22, brk: 50, turn: 1.7, grip: 5, rad: 5, cam: [40, 15], climb: 1.6, wheel: 1.6, home: 260, desc: 'A six-wheeled Mars rover that climbs almost anything.' },
  perseverance: { name: 'Perseverance rover', kind: 'ground', miles: 30, maxS: 64, acc: 26, brk: 55, turn: 1.8, grip: 5, rad: 5, cam: [40, 15], climb: 1.7, wheel: 1.6, home: 300, desc: 'A newer, faster Mars rover.' },
};
const air = m => VEH[m]?.kind === 'air', water = m => VEH[m]?.kind === 'water', space = m => VEH[m]?.kind === 'space';
const PLACE_NAME = { station: 'the space station', moon: 'the Moon', mars: 'Mars', earth: 'Earth' };
// What the sky is like away from home: the Moon and the station have black skies, Mars a dusty orange one.
const PSKY = { moon: { e: 0.6, top: [0, 0, 4], hor: [8, 9, 14], dark: 0, stars: 1 }, station: { e: 0.6, top: [0, 0, 4], hor: [8, 9, 14], dark: 0, stars: 1 }, mars: { e: 0.7, top: [96, 58, 52], hor: [214, 160, 118], dark: 0, stars: 0.12 } };
const HOME_AIR = { plane: [180, -460], biplane: [240, -460], airliner: [210, -300] };
const DUST = { moon: '#b8b6b0', mars: '#c98a62', station: '#cfd5de', tundra: '#f2f7fa', desert: '#e6d3a0', beach: '#efe2b8', savanna: '#cdb27a', mountains: '#a8a49c' };
const fmt = ft => ft < 5280 ? `${Math.round(ft).toLocaleString('en-US')} ft` : `${(ft / 5280).toFixed(2)} mi`;
const SKY = { night: [hex('#070b24'), hex('#17224f')], twi: [hex('#3a4f92'), hex('#f4a56c')], day: [hex('#3f8fe0'), hex('#bfe3f7')] };
const TINT = { moon: '#0a0b10', mars: '#c98c62', station: '#0a0b10', desert: '#ecd6a4', beach: '#cfe6ee', tundra: '#e9f1f6', jungle: '#bfe3cc', ocean: '#bfe1ee', lake: '#c4e3ee', savanna: '#ecdca8', mountains: '#d3dde8' };
const hash = (a, b) => { let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

export default {
  id: 'miles', title: 'Miles', tag: 'Explore', fps: 60, res: 0.7, fluid: true, color: '#3f9a5a', deep: true, wide: true, tapKey: false, previewSeed: 7, previewTime: 0.12,
  blurb: 'Miles has nowhere to be. Run, skate, bike, drive, boat, jet ski and fly across an endless world of deserts, forests, jungles and snow, and see how far you get.',
  how: 'Drag the bottom half of the screen like a joystick to run, and the top half to look around. Hold SPRINT to go faster until Miles runs out of breath. Tap the round button to get on or off a vehicle (or to jump). In a vehicle, steer with the stick and hold GAS to go and BRAKE to stop. In a plane, hold THROTTLE and it takes off by itself; then the stick climbs, dives and turns, and the throttle and brake set your speed. Hold END TRIP when you are done. The score is how far you travelled.',
  keys: 'Arrow keys or WASD to run and steer. X to sprint or hold the gas, Z to brake, Space, Enter or F to get on and off (or jump).',
  // One endless level: Miles keeps a running total of miles and the vehicles he has found, saved between trips.
  single: true, animalTotal: 17,
  levels: [
    { name: 'Home Sweet Home', start: { t: 0.5, w: 0.5 }, seed: 3, stars: [5280, 21120, 52800] },
  ],
  upgrades: [
    { id: 'shoes', name: 'Running shoes', desc: 'Miles runs faster on foot.', max: 4, cost: l => [20, 40, 70, 110][l] },
    ...Object.entries(VEH).map(([id, P]) => ({ id, name: P.name, desc: P.desc, max: 1, cost: () => P.home, req: { miles: P.miles }, hidden: true })),
  ],
  make(level, rand, up = {}, extra) {
    const mem = { discovered: [], animals: [], caves: [], cavesSeen: [], through: [], wonders: [], summits: [], explored: [], places: [] }, saved = () => extra?.kv?.() ?? mem;
    const persist = patch => { const k = { ...saved(), ...patch }; Object.assign(mem, k); extra?.setKv?.(k); };
    const disc = new Set(saved().discovered ?? []), spotted = new Set(saved().animals ?? []), chests = new Set(saved().caves ?? []), places = new Set(saved().places ?? []), wonders = new Set(saved().wonders ?? []), summits = new Set(saved().summits ?? []), explored = new Set(saved().explored ?? []), cavesSeen = new Set(saved().cavesSeen ?? []);
    let w = createWorld(level.seed, level.start, { runway: true, hangar: true, dock: true });
    const shoes = up.shoes ?? 0, runMax = 17 * (1 + 0.09 * shoes), runSpr = 31 * (1 + 0.09 * shoes);
    const gnd = (x, z) => Math.max(w.height(x, z), -0.8);
    const mkVeh = (id, type, x, z, yaw, color) => ({ id, type, x, z, yaw, color, y: VEH[type].kind === 'water' ? 0 : gnd(x, z), pitch: 0, roll: 0, spin: 0 });
    const veh = [];
    // Starter finds a few hundred feet from home, and whatever has been unlocked waits at home.
    veh.push(mkVeh('s1', 'bike', 150, 300, 0.7, '#2f7fd6'), mkVeh('s2', 'jeep', -190, -430, 2.2, '#d0432b'), mkVeh('s3', 'plane', 232, 330, 0, '#e0a526'));
    if (!up.rocket) veh.push(mkVeh('s4', 'rocket', LAUNCH.x, LAUNCH.z, 0, '#f2f3f6'));
    // Whatever has been bought is parked in its own bay at home.
    const cols = ['#d0432b', '#2f7fd6', '#e0a526', '#3f9a5a', '#8a4fc0'];
    BAYS.forEach((bay, k) => { if (up[bay.type]) veh.push(mkVeh('u_' + bay.type, bay.type, bay.x, bay.z, bay.yaw, cols[k % 5])); });
    const g = base({
      skydive: false, chuteOpen: false, chuteK: 0,
      places, planet: null, gk: 1, homeP: { x: 0, z: 0 }, earth: null, pveh: {}, worlds: {}, inSpace: null, rk: null,
      wonders, summits, explored, exploredAt: 0, exploredSaved: explored.size, through: new Set(saved().through ?? []), warpAt: -9, showMap: false, mp: new Map(), pinch: null, mz: 26, mcx: 0, mcz: 0, mkey: null, pex: {}, probe: null, mapZoom: 1, mapList: null, exploreAt: 0,
      level, w, veh, disc, extra, spotted, chests, cavesSeen, animals: [], genA: new Set(), faunaAt: 0, chirpAt: 0, inCave: null, cave: null, caveCool: 0, caveHintAt: -9, helpAt: 0, fed: 0, feedAt: 0, gen: new Set(), taken: new Set(), parts: [],
      mode: 'foot', cur: null, x: 0, y: gnd(0, 34), z: 34, yaw: 0, camYaw: Math.PI - 0.5, vx: 0, vz: 0, vy: 0, along: 0, grounded: true, onGround: true, pitch: 0, roll: 0, ph: 0, spin: 0, steerVis: 0, prop: 0, speed: 0, camD: 30,
      stick: null, lookId: null, lookX: 0, lookY: 0, lookYaw: 0, lookPitch: 0, lookAt: -9, actId: null, gasId: null, brkId: null, stamina: 100, tired: false, sprintK: 0, assist: 0, wx: 0, wt: 0, wType: 'rain', stormOn: false, flash: 0, nextFlash: 0, bolt: null, solids2: [], shoreAt: -9, endId: null, endAt: 0, ending: 0, dist: 0, lx: 0, lz: 34, tod: 0.3, vis: new Set(), found: new Set(), usedV: new Set(), far: 0, curB: 'meadow', banner: null, bannerAt: -9, hintAt: -9, hint: '',
      pendB: null, pendAt: 0, announced: null, seen: 0, tick: 0, fogTint: hex('#bfe3f7'), snowAmt: 0, shakeAt: -9, thudAt: -9, swim: false, final: false,
      // The weather you hear: rain on the ground, wind in a sandstorm or blizzard, and a low rumble when the storm is big.
      ambient() { const wx = this.wx, rain = this.wType === 'rain' ? wx : 0, wind = this.wType === 'rain' ? wx * 0.35 : wx; return this.inCave ? { wind: 0.04 } : { rain: rain > 0.12 ? rain : 0, wind: wx > 0.12 ? wind : 0, storm: this.wType === 'rain' && wx > 0.6 ? (wx - 0.6) / 0.4 : 0 }; },
      owned: new Set(BAYS.filter(b => up[b.type]).map(b => b.type)),
      hud() { const tot = ((extra?.total?.() ?? 0) + (this.dist - this.fed)) / 5280; return `${this.mode === 'foot' ? 'On foot' : VEH[this.mode].name} \u00b7 ${tot < 10 ? tot.toFixed(2) : tot.toFixed(1)} mi total`; },
      lock() { if (!this.final) this.final = true; this.score = Math.floor(this.dist); this.feed(true); this.saveMap(); },
      saveMap() { if (this.explored.size !== this.exploredSaved) { this.exploredSaved = this.explored.size; persist({ explored: [...this.explored] }); } },
      // Everything travelled is added to the running total as it goes, so nothing is lost if a trip is cut short.
      feed(force) { const d = this.dist - this.fed; if (d > 0 && (force || d > 60)) { this.fed = this.dist; extra?.addFeet?.(d); } },
      discover(type) { if (this.disc.has(type)) return; this.disc.add(type); persist({ discovered: [...this.disc] }); this.toast(`New vehicle found: ${VEH[type].name}! (${this.disc.size} of ${BAYS.length})`, '#ffe9a0'); this.sfx('win'); },
      summary() { return `${this.places.size} destination${this.places.size === 1 ? '' : 's'} in space · ${this.wonders.size} wonder${this.wonders.size === 1 ? '' : 's'} · ${this.spotted.size} animal kind${this.spotted.size === 1 ? '' : 's'} spotted · ${this.cavesSeen.size} cave${this.cavesSeen.size === 1 ? '' : 's'} · ${fmt(this.dist)} travelled · ${this.vis.size} biome${this.vis.size === 1 ? '' : 's'} · ${this.found.size} discover${this.found.size === 1 ? 'y' : 'ies'} · ${this.usedV.size} vehicle type${this.usedV.size === 1 ? '' : 's'} · farthest from home ${fmt(this.far)}`; },
      toast(text, color = '#ffffff') { this.banner = { text, color }; this.bannerAt = this.now; },
      // Jump out of a plane: the plane carries on by itself and comes down somewhere; Miles falls and opens a parachute.
      bail() {
        const v = this.cur, sp = this.along ?? 100; this.veh.push({ ...v, x: this.x, y: this.y, z: this.z, yaw: this.yaw, pitch: this.pitch, roll: this.roll, fall: true, fsp: sp, spin: 0 });
        this.cur = null; this.mode = 'foot'; this.skydive = true; this.chuteOpen = false; this.chuteK = 0; this.grounded = false; this.onGround = false; this.swim = false;
        this.vx = Math.sin(this.yaw) * sp * 0.35; this.vz = Math.cos(this.yaw) * sp * 0.35; this.vy = Math.sin(this.pitch) * sp * 0.3 - 4; this.y += 3; this.yaw += 0;
        this.sfx('whoosh'); this.toast('Jump! Tap CHUTE to open or close it', '#ffe9a0');
      },
      openChute() { if (!this.skydive || this.chuteOpen) return; this.chuteOpen = true; this.sfx('whoosh'); this.sfx('click', 0.15); this.toast('Parachute open! Steer to glide', '#ffffff'); },
      dive(dt, t, inp) {
        const gy = Math.max(w.height(this.x, this.z), 0), agl = this.y - gy;
        if (!this.chuteOpen && agl < 190) { this.openChute(); this.toast('Auto parachute!', '#ffe9a0'); }
        this.chuteK += ((this.chuteOpen ? 1 : 0) - this.chuteK) * Math.min(1, 3.2 * dt);
        const vy = this.camYaw + this.lookYaw, f = [Math.sin(vy), Math.cos(vy)], r = [Math.cos(vy), -Math.sin(vy)], wx = f[0] * inp.fwd + r[0] * inp.side, wz = f[1] * inp.fwd + r[1] * inp.side, m = Math.min(1, Math.hypot(wx, wz));
        const topH = this.chuteOpen ? 30 : 38, k = Math.min(1, (this.chuteOpen ? 2.2 : 1.0) * dt);
        this.vx += (wx * topH * (m > 0.02 ? 1 : 0) - this.vx) * k * (m > 0.05 ? 1 : 0.4); this.vz += (wz * topH * (m > 0.02 ? 1 : 0) - this.vz) * k * (m > 0.05 ? 1 : 0.4);
        if (this.chuteOpen) this.vy += (-19 - this.vy) * Math.min(1, 2.6 * dt); else this.vy = Math.max(-100, this.vy - 38 * dt);
        this.x += this.vx * dt; this.z += this.vz * dt; this.y += this.vy * dt;
        if (m > 0.1) this.yaw += wrapA(Math.atan2(wx, wz) - this.yaw) * Math.min(1, 4 * dt);
        this.speed = Math.hypot(this.vx, this.vz); this.pitch = 0; this.roll = 0; this.ph += dt * 2;
        if (this.y <= gy + 0.4) {
          const hard = this.vy < -30; this.skydive = false; this.chuteOpen = false; this.grounded = true; this.onGround = true; this.vx *= 0.15; this.vz *= 0.15; this.vy = 0; this.y = gy;
          this.puff(this.x, gy + 0.5, this.z, 6, DUST[this.curB] ?? '#a89878', 4); this.sfx('thud'); this.toast(hard ? 'Hard landing!' : gy <= 0.1 ? 'Splash!' : 'Nice landing!', '#ffe9a0');
        }
      },
      // ---- The rocket: a short countdown, then it goes straight up. Past the sky the screen turns to space, where you pick where to go.
      rocketStep(dt, t, inp) {
        const rk = this.rk ??= { state: 'count', t0: t, vy: 0, flame: 0, n: 4 }, bx = this.x, bz = this.z;
        this.speed = Math.abs(rk.vy); this.vx = this.vz = 0; this.pitch = this.roll = 0;
        if (rk.state === 'count') {
          const u = t - rk.t0, n = 3 - Math.floor(u); rk.flame = clamp(u - 1.2, 0, 1) * 0.45;
          if (n !== rk.n && n > 0 && u < 3) { rk.n = n; this.toast(String(n), '#ffe9a0'); this.sfx('tick'); }
          if (u > 1.2 && this.tick % 3 === 0) this.puff(bx, this.y + 1, bz, 2, '#ece9e2', 5);
          if (u > 1) this.fx.shake(t, 1 + u);
          if (u >= 3.2) { rk.state = 'ascend'; this.toast('Lift-off!', '#ffffff'); this.sfx('crash'); this.sfx('whoosh', 0.2); }
          return;
        }
        rk.vy = Math.min(3200, rk.vy + (300 + rk.vy * 1.0) * dt); rk.flame = 1; this.y += rk.vy * dt;
        if (this.tick % 2 === 0) this.puff(bx, this.y - 9, bz, 2, '#e8e5de', -4);
        if (this.tick % 7 === 0) this.fx.shake(t, 1.5);
        const base = this.planet ? 6000 : 16000; if (this.y > base) this.enterSpace(this.planet ?? 'earth');
      },
      enterSpace(from) {
        if (from === 'earth' && !this.earth) this.earth = { w, veh: this.veh, animals: this.animals, genA: this.genA, lx: this.x, lz: this.z };
        else if (this.planet) this.pveh[this.planet] = this.veh;
        this.inSpace = { from, t0: this.now, dest: null, trip: 0 }; this.skydive = false; this.sfx('win');
        this.toast('You made it to space! Pick where to go', '#ffe9a0');
      },
      spaceOpts() { const here = this.inSpace.from; return ['earth', 'station', 'moon', 'mars'].filter(d => d !== here); },
      spaceStep(dt, t) {
        const sp = this.inSpace; this.speed = 0; this.vx = this.vz = 0;
        if (this.now - sp.t0 < 1.5 && this.rk) { this.y += this.rk.vy * dt; this.rk.vy *= 1 - 0.7 * dt; this.camera(dt); }
        if (sp.dest) { sp.trip += dt / 7; if (sp.trip >= 1) this.arrive(sp.dest); }
      },
      spaceDown(x, y) {
        const sp = this.inSpace; if (sp.dest || y < 404 || this.now - sp.t0 < 2.1) return;
        const opts = this.spaceOpts(), bw = (W - 24) / opts.length, i = Math.floor((x - 12) / bw), d = opts[i];
        if (d) { sp.dest = d; sp.trip = 0; this.sfx('whoosh'); this.toast(`Flying to ${PLACE_NAME[d]}...`, '#ffffff'); }
      },
      arrive(dest) {
        const rec = this.cur; this.inSpace = null; this.cur = null; this.mode = 'foot'; this.rk = null; this.skydive = false;
        if (dest === 'earth') {
          const E = this.earth; this.earth = null; w = E.w; this.w = w; this.veh = E.veh; this.animals = E.animals; this.genA = E.genA; this.planet = null; this.gk = 1; setSuit(false);
          rec.x = E.lx; rec.z = E.lz; rec.y = gnd(E.lx, E.lz); rec.yaw = 0; rec.pitch = rec.roll = 0; this.veh.push(rec);
          this.x = E.lx + 16; this.z = E.lz + 4; this.yaw = 0.5;
          this.toast('Welcome home!', '#ffe9a0');
        } else {
          this.planet = dest; w = this.worlds[dest] ??= createWorld(level.seed, level.start, { planet: dest }); this.w = w; this.gk = dest === 'mars' ? 0.38 : dest === 'moon' ? 0.17 : 0.1; setSuit(true);
          this.pveh[dest] ??= (() => { const a = (id, type, x, z, yaw, c) => mkVeh(id, type, x, z, yaw, c); return dest === 'moon' ? [a('lunar1', 'lunar', 70, 40, 0.6, '#e8e4dc')] : dest === 'mars' ? [a('cur1', 'curiosity', 80, 55, 0.8, '#e8e4dc'), a('per1', 'perseverance', -150, 110, 2.2, '#f1efe9'), a('cur2', 'curiosity', 260, -190, 4.0, '#e8e4dc')] : []; })();
          this.veh = this.pveh[dest]; this.animals = []; this.genA = new Set();
          const home = dest === 'station' ? { x: 0, z: 220 } : { x: 0, z: 0 }; this.homeP = home;
          rec.x = home.x; rec.z = home.z; rec.y = gnd(home.x, home.z); rec.yaw = 0; rec.pitch = rec.roll = 0; this.veh.push(rec);
          this.x = home.x + 18; this.z = home.z + 6; this.yaw = -0.6;
          if (!this.places.has(dest)) { this.places.add(dest); persist({ places: [...this.places] }); extra?.addGems?.(25); this.toast(`You landed on ${PLACE_NAME[dest]}! +25 gems`, '#ffe9a0'); } else this.toast(`Back on ${PLACE_NAME[dest]}`, '#ffffff');
        }
        resetTerrainCache(); this.y = gnd(this.x, this.z); this.vx = this.vz = this.vy = 0; this.grounded = true; this.onGround = true; this.cy = undefined; this.camYaw = this.yaw + Math.PI; this.camera(0.016, true); this.sfx('thud');
      },
      // Caves: walk in on foot. The inside is a separate place (miles-cave.js); the way out puts you back at the mouth.
      enterCave(cv) {
        const mine = { x: cv.mx + Math.sin(cv.yaw) * 12, z: cv.mz + Math.cos(cv.yaw) * 12, yaw: cv.yaw }, o = cv.other, theirs = { x: o.mx + Math.sin(o.yaw) * 12, z: o.mz + Math.cos(o.yaw) * 12, yaw: o.yaw };
        this.cave = makeCave(cv.pairKey, w.seed); this.inCave = { key: cv.pairKey, a: cv.first ? mine : theirs, b: cv.first ? theirs : mine, from: cv.key, to: o.key };
        if (cv.first) { this.x = 0; this.z = 4; this.yaw = 0; } else { const e = this.cave.exitPos, h = this.cave.exitHd; this.x = e.x - Math.sin(h) * 50; this.z = e.z - Math.cos(h) * 50; this.yaw = h + Math.PI; }
        this.y = 0; this.camYaw = this.yaw; this.vx = this.vz = 0; this.grounded = true; this.cj = null; this.sfx('enter');
        this.cavesSeen.add(cv.key); persist({ cavesSeen: [...this.cavesSeen] });
        this.toast(this.through.has(cv.pairKey) ? 'Back in the tunnel' : 'A tunnel! It leads somewhere else. Follow it through', '#ffe9a0');
      },
      leaveCave(end) {
        // End 'a' leads out of the first cave mouth (the sorted-first key), 'b' out of the second.
        const I = this.inCave;
        const firstKey = [I.from, I.to].sort()[0], r = end === 'a' ? I.a : I.b, destKey = end === 'a' ? firstKey : [I.from, I.to].sort()[1], through = destKey !== I.from;
        this.inCave = null; this.cave = null; this.x = r.x; this.z = r.z; this.y = gnd(r.x, r.z); this.yaw = r.yaw; this.camYaw = r.yaw; this.vx = this.vz = 0; this.cy = undefined; this.caveCool = this.now + 3; this.cj = null;
        this.camera(0.016, true); this.sfx('enter');
        if (through) { this.cavesSeen.add(destKey); if (!this.through.has(I.key)) { this.through.add(I.key); persist({ through: [...this.through] }); extra?.addGems?.(5); } this.warpAt = this.now; this.toast('You came out somewhere new! +5 gems the first time', '#ffffff'); this.sfx('win'); persist({ cavesSeen: [...this.cavesSeen] }); } else this.toast('Back outside', '#ffffff');
      },
      openChest() {
        const key = this.inCave.key;
        if (!this.chests.has(key)) { this.chests.add(key); persist({ caves: [...this.chests] }); extra?.addGems?.(25); this.toast('Treasure! +25 gems', '#ffe9a0'); this.sfx('win'); } else this.toast('The chest is empty. You took the treasure already', '#ffffff');
      },
      // The map fills in as you travel, wonders are found by getting close, and pyramids count once you stand on top.
      exploreStep(t) {
        if (t - this.exploreAt < 0.5) return;
        if (this.planet) { this.exploreAt = t; const S = this.pex[this.planet] ??= new Set(), ci = Math.floor(this.x / 100), cj = Math.floor(this.z / 100); for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) if (i * i + j * j <= 10) S.add((ci + i + 50000) * 100000 + (cj + j + 50000)); return; }
        this.exploreAt = t;
        const ci = Math.floor(this.x / 400), cj = Math.floor(this.z / 400);
        for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (i * i + j * j <= 5) this.explored.add((ci + i + 50000) * 100000 + (cj + j + 50000));
        if (t - this.exploredAt > 30) { this.exploredAt = t; this.saveMap(); }
        for (const wd of w.wonders) if (!this.wonders.has(wd.id) && wd.near(this.x, this.z) < 300) { this.wonders.add(wd.id); persist({ wonders: [...this.wonders] }); this.toast(`Wonder found: ${wd.name}! (${this.wonders.size} of ${w.wonders.length})`, '#ffe9a0'); this.sfx('win'); }
        if (!this.inCave && this.y > 40) { const sm2 = w.summitNear(this.x, this.z, this.y); if (sm2 && !this.summits.has(sm2.key)) { this.summits.add(sm2.key); persist({ summits: [...this.summits] }); extra?.addGems?.(10); this.toast(`You climbed ${sm2.name}! +10 gems`, '#ffe9a0'); this.sfx('win'); } }
      },
      // Animals: ground animals and bird flocks appear around you as you travel, and go back when you leave.
      faunaStep(dt, t) {
        if (this.planet) { if (this.animals.length) this.animals = []; return; }
        const me = { x: this.x, z: this.z, boost: this.mode === 'foot' ? 0 : Math.min(70, this.speed * 0.45) };
        if (t - this.faunaAt > 0.5) {
          this.faunaAt = t;
          const gone = new Set(); this.animals = this.animals.filter(a => { const d = Math.hypot(a.x - this.x, a.z - this.z); if (d > (a.fly ? 2700 : 1500)) { gone.add(a.sq); return false; } return true; }); for (const k of gone) this.genA.delete(k);
          if (this.animals.length < 170) {
            for (let I = Math.floor((this.x - 800) / AV); I <= Math.floor((this.x + 800) / AV); I++) for (let J = Math.floor((this.z - 800) / AV); J <= Math.floor((this.z + 800) / AV); J++) { const k = `${I},${J}`; if (this.genA.has(k)) continue; this.genA.add(k); this.animals.push(...animalsIn(w, I, J)); }
            for (let I = Math.floor((this.x - 1500) / BV); I <= Math.floor((this.x + 1500) / BV); I++) for (let J = Math.floor((this.z - 1500) / BV); J <= Math.floor((this.z + 1500) / BV); J++) { const k = `b${I},${J}`; if (this.genA.has(k)) continue; this.genA.add(k); this.animals.push(...flocksIn(w, I, J)); }
          }
          // The first time you see each kind, it goes in your notebook.
          for (const a of this.animals) {
            if (this.spotted.has(a.kind)) continue; const dx = a.x - this.x, dz = a.z - this.z, d = Math.hypot(dx, dz);
            if (d < (a.fly ? 190 : 95) && dx * cam.fx + dz * cam.fz > 0) { this.spotted.add(a.kind); persist({ animals: [...this.spotted] }); this.toast(`Spotted: ${ANIMAL_NAME[a.kind]}! (${this.spotted.size} of ${ANIMAL_KINDS.length})`, '#ffe9a0'); this.sfx('ding'); break; }
          }
          if (t - this.chirpAt > 5 && this.animals.some(a => (a.kind === 'songbird' || a.kind === 'parrot') && Math.hypot(a.x - this.x, a.z - this.z) < 160)) { this.chirpAt = t + Math.random() * 3; this.sfx('chirp'); this.sfx('chirp', 0.35); }
        }
        // Bump into an animal, on foot at a run or in a vehicle, and it falls asleep for a while (zZz).
        const hitR = this.mode === 'foot' ? 3 : VEH[this.mode].rad, hitV = this.mode === 'foot' ? 11 : 6;
        for (const a of this.animals) {
          const dx = a.x - this.x, dz = a.z - this.z, d2 = dx * dx + dz * dz;
          if (d2 < 1100 * 1100) stepAnimal(a, dt, t, me, w);
          if (!a.fly && a.state !== 'sleep' && this.speed > hitV && !this.skydive && d2 < (hitR + 2.6) ** 2) { a.state = 'sleep'; a.until = t + 12 + Math.random() * 5; a.slp = 0; this.sfx('thud'); this.sfx('click', 0.25); }
        }
      },
      near() { // the vehicle Miles could get on
        if (this.mode !== 'foot' || this.inCave || this.inSpace || this.skydive) return null;
        let best = null, bd = 1e9; for (const v of this.veh) { const d = Math.hypot(v.x - this.x, v.z - this.z); if (d < VEH[v.type].rad + 22 && d < bd && Math.abs(v.y - this.y) < 14) { bd = d; best = v; } }
        return best;
      },
      inputs() {
        const k = this.keys; let side = 0, fwd = 0;
        if (this.stick) { side = clamp((this.stick.x - this.stick.x0) / STICK, -1, 1); fwd = clamp((this.stick.y0 - this.stick.y) / STICK, -1, 1); if (Math.abs(side) < 0.08) side = 0; if (Math.abs(fwd) < 0.08) fwd = 0; }
        if (k.has('ArrowLeft') || k.has('KeyA')) side -= 1; if (k.has('ArrowRight') || k.has('KeyD')) side += 1; if (k.has('ArrowUp') || k.has('KeyW')) fwd += 1; if (k.has('ArrowDown') || k.has('KeyS')) fwd -= 1;
        let gas = this.gasId !== null || k.has('KeyX'), brk = this.brkId !== null || k.has('KeyZ');
        if (this.mode !== 'foot') { gas = gas || k.has('ArrowUp') || k.has('KeyW'); brk = brk || k.has('ArrowDown') || k.has('KeyS'); if (!air(this.mode) && fwd < -0.6) brk = true; }
        return { side: clamp(side, -1, 1), fwd: clamp(fwd, -1, 1), gas, brk };
      },
      down(x, y, id) {
        if (this.inSpace) { this.spaceDown(x, y); return; }
        if (this.showMap) {
          if (Math.hypot(x - (W - 30 - SAFE.r), y - 30) < 26) { this.toggleMap(); return; }
          this.mp.set(id, { x, y, sx: x, sy: y, moved: false }); if (this.mp.size === 2) { const [a, b] = [...this.mp.values()]; this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mz: this.mz }; } return;
        }
        if (Math.hypot(x - (W - 40 - SAFE.r), y - 50) < 34) { this.toggleMap(); return; }
        if (Math.hypot(x - ACT.x, y - ACT.y) < ACT.r + 14) { this.actId = id; this.act(); return; }
        if (Math.hypot(x - GAS.x, y - GAS.y) < GAS.r + 12) { this.gasId = id; return; }
        if (this.mode !== 'foot' && Math.hypot(x - BRK.x, y - BRK.y) < BRK.r + 12) { this.brkId = id; return; }
        if (x >= END.x - 6 && x <= END.x + END.w + 6 && y >= END.y - 6 && y <= END.y + END.h + 6) { this.endId = id; this.endAt = this.now; return; }
        // The bottom half of the screen is the control stick, the top half looks around.
        if (y < H * 0.5) { if (this.lookId === null) { this.lookId = id; this.lookX = x; this.lookY = y; } return; }
        if (!this.stick) this.stick = { id, x0: x, y0: y, x, y };
      },
      move(x, y, id) {
        const m = this.mp.get(id);
        if (this.showMap && m) {
          const dx = x - m.x, dy = y - m.y; m.x = x; m.y = y; if (Math.hypot(x - m.sx, y - m.sy) > 8) m.moved = true;
          if (this.mp.size >= 2 && this.pinch) { const [a, b] = [...this.mp.values()]; this.mz = clamp(this.pinch.mz * this.pinch.d / (Math.hypot(a.x - b.x, a.y - b.y) || 1), this.planet ? 3 : 6, this.planet ? 200 : 400); }
          else if (m.moved) { this.mcx -= dx * this.mz; this.mcz += dy * this.mz; }
          return;
        } if (this.stick && this.stick.id === id) { this.stick.x = x; this.stick.y = y; }
        if (this.lookId === id) { const dx = x - this.lookX, dy = y - this.lookY; this.lookX = x; this.lookY = y; if (this.inCave) this.camYaw += dx * 0.008; else if (!this.inSpace) { this.lookYaw = clamp(this.lookYaw + dx * 0.0075, -3.3, 3.3); this.lookPitch = clamp(this.lookPitch - dy * 0.004, -0.45, 0.75); } this.lookAt = this.now; } },
      up(x, y, from, id) {
        if (this.lookId === id) { this.lookId = null; this.lookAt = this.now; }
        const m = this.mp.get(id);
        if (m) { if (!m.moved && this.mp.size === 1 && Math.abs(x - 180) < 165 && Math.abs(y - 255) < 165) { const wx = this.mcx + (x - 180) * this.mz, wz = this.mcz - (y - 255) * this.mz; this.probe = { x: wx, z: wz, ft: this.w.heightR(wx, wz) }; this.sfx('click'); } this.mp.delete(id); this.pinch = null; if (this.mp.size === 1) for (const q of this.mp.values()) q.moved = true; return; } if (this.actId === id) this.actId = null; if (this.gasId === id) this.gasId = null; if (this.brkId === id) this.brkId = null; if (this.endId === id) { this.endId = null; this.ending = 0; } if (this.stick && this.stick.id === id) this.stick = null; },
      key(code, on) { if (on && code === 'KeyM') { this.toggleMap(); return; } if (on && this.showMap) { this.showMap = false; return; } if (on && (code === 'Space' || code === 'Enter' || code === 'KeyF')) this.act(); },
      toggleMap() { this.probe = null; if (this.inSpace) return; this.showMap = !this.showMap; this.mapList = null; this.mp.clear(); this.pinch = null; this.mcx = this.x; this.mcz = this.z; this.mz = this.planet ? 13 : 26; this.sfx('click'); if (this.showMap) this.saveMap(); },
      // The round button: get on a vehicle that is close, get off the one you are riding, or jump.
      act() {
        if (this.final) return;
        if (this.inCave) { if (!this.cj) { this.cj = { h: 0, v: 22 }; this.sfx('click'); } return; }
        if (this.skydive) {
          if (this.now - (this.chuteAt ?? -9) < 0.6) return; this.chuteAt = this.now;
          if (!this.chuteOpen) this.openChute();
          else if (this.y - Math.max(w.height(this.x, this.z), 0) > 300) { this.chuteOpen = false; this.sfx('whoosh'); this.toast('Freefall! Tap to open the parachute again', '#ffffff'); }
          else this.hintNow('Too low to drop the parachute');
          return;
        }
        if (this.mode === 'foot') {
          const v = this.near();
          if (v) {
            this.veh.splice(this.veh.indexOf(v), 1); this.cur = v; this.mode = v.type; this.x = v.x; this.z = v.z; this.yaw = v.yaw; this.vx = this.vz = 0; this.along = 0; this.vy = 0; this.grounded = true; this.onGround = true;
            this.y = v.y; this.spin = 0; this.sfx('click'); this.usedV.add(v.type); this.toast(v.type === 'rocket' ? 'Rocket ship! Lift-off in 3 seconds. Tap GET OFF to cancel' : `${VEH[v.type].name}! ${air(v.type) ? 'Hold THROTTLE and it takes off by itself' : 'Hold GAS to go'}`, '#ffe9a0'); this.discover(v.type); if (v.type === 'rocket') this.rk = null;
          } else if (this.grounded && !this.swim) { this.vy = 24; this.grounded = false; this.sfx('click'); }
          return;
        }
        const P = VEH[this.mode], sp = Math.hypot(this.vx, this.vz);
        if (this.mode === 'rocket' && this.rk && this.rk.state !== 'count') { this.hintNow('Hold on! You are blasting off'); return; }
        if (air(this.mode) && !this.onGround) { if (this.y - Math.max(w.height(this.x, this.z), 0) > 60) this.bail(); else this.hintNow('Too low to jump! Land first, or climb higher'); return; }
        if (sp > 34) { this.hintNow('Slow down to get out'); return; }
        const v = this.cur, a = this.yaw + Math.PI / 2;
        v.x = this.x; v.z = this.z; v.yaw = this.yaw; v.y = this.y; v.pitch = this.pitch; v.roll = this.roll; this.veh.push(v);
        this.cur = null; this.mode = 'foot'; this.x += Math.sin(a) * (P.rad + 4); this.z += Math.cos(a) * (P.rad + 4); this.vx = this.vz = 0; this.along = 0; this.y = gnd(this.x, this.z) + 0.4; this.grounded = false; this.vy = 0; this.pitch = this.roll = 0; this.sfx('click');
      },
      hintNow(t) { this.hint = t; this.hintAt = this.now; },
      // ---- Moving.
      solids: [],
      bump(vol, spd) { if (this.now - this.thudAt > 0.35 && spd > 14) { this.thudAt = this.now; this.sfx('thud'); if (spd > 40) this.fx.shake(this.now, Math.min(3.5, spd / 28)); } },
      collide(rad, top, hard) {
        for (const o of w.solidsNear(this.x, this.z, rad + 70, this.solids)) {
          if (this.y > o.y + o.ch + 2) continue;
          if (VEH[this.mode]?.crush && (o.t === 'bush' || o.t === 'rock' || o.t === 'cactus' || o.t === 'dead' || o.t === 'mailbox' || o.t === 'tent') && Math.hypot(this.x - o.x, this.z - o.z) < o.cr + rad) { if (!o.crushed) { o.crushed = true; o.sol = []; o.cr = 0; this.puff(o.x, o.y + 1, o.z, 5, '#8a7a5a', 7); this.sfx('thud'); } continue; }
          const dx = this.x - o.x, dz = this.z - o.z, d = Math.hypot(dx, dz) || 0.01, min = o.cr + rad;
          if (d < min) { const k = (min - d) / d; this.x += dx * k; this.z += dz * k; const nx = dx / d, nz = dz / d, vn = this.vx * nx + this.vz * nz; if (vn < 0) { this.bump(1, -vn); this.vx -= nx * vn * 1.3; this.vz -= nz * vn * 1.3; const f = hard ? 0.55 : 0.8; this.vx *= f; this.vz *= f; } }
        }
      },
      puff(x, y, z, n, col, up = 6) { for (let i = 0; i < n && this.parts.length < 90; i++) this.parts.push({ x: x + (rand() - 0.5) * 3, y, z: z + (rand() - 0.5) * 3, vx: (rand() - 0.5) * 8, vy: up * (0.4 + rand()), vz: (rand() - 0.5) * 8, t: this.now, life: 0.7 + rand() * 0.6, s: 2.5 + rand() * 3, col }); },
      groundMult(mode, h) {
        const b = this.curB, snowy = b === 'tundra' || h > 650, wet = h < -0.2;
        if (water(mode)) return 1;
        if (wet) return 0.5;
        if (mode === 'snow') return snowy ? 1 : 0.55;
        if (mode === 'jeep') return snowy ? 0.8 : b === 'desert' || b === 'beach' ? 0.85 : b === 'mountains' ? 0.7 : 1;
        if (mode === 'bike') return snowy ? 0.6 : b === 'desert' || b === 'beach' ? 0.62 : b === 'mountains' ? 0.5 : b === 'jungle' ? 0.8 : 1;
        return 1;
      },
      footStep(dt, t, inp) {
        const vy = this.camYaw + this.lookYaw, f = [Math.sin(vy), Math.cos(vy)], r = [Math.cos(vy), -Math.sin(vy)];
        const wx = f[0] * inp.fwd + r[0] * inp.side, wz = f[1] * inp.fwd + r[1] * inp.side, m = Math.min(1, Math.hypot(wx, wz));
        const h0 = w.height(this.x, this.z); this.swim = h0 < -1.4;
        const want = inp.gas && !this.tired && m > 0.3 && !this.swim;
        if (inp.gas && this.tired && m > 0.3) this.hintNow('Out of breath');
        this.sprintK += ((want ? 1 : 0) - this.sprintK) * Math.min(1, 7 * dt);
        if (want) this.stamina = Math.max(0, this.stamina - 22 * dt); else this.stamina = Math.min(100, this.stamina + (m > 0.1 ? 10 : 24) * dt);
        if (this.stamina <= 0) this.tired = true; else if (this.tired && this.stamina > 30) this.tired = false;
        let target = (runMax + (runSpr - runMax) * this.sprintK) * Math.min(1, m * 1.12);
        if (this.swim) target = Math.min(target, 9);
        let dirx = 0, dirz = 0; if (m > 0.02) { dirx = wx / Math.hypot(wx, wz); dirz = wz / Math.hypot(wx, wz); }
        const up = m > 0.02 ? (w.height(this.x + dirx * 4, this.z + dirz * 4) - h0) / 4 : 0;
        target *= clamp(1 - Math.max(0, up) * 0.7, 0.2, 1.1);
        const k = Math.min(1, 9 * dt); this.vx += (dirx * target - this.vx) * k; this.vz += (dirz * target - this.vz) * k;
        if (m > 0.1) this.yaw += wrapA(Math.atan2(wx, wz) - this.yaw) * Math.min(1, 13 * dt);
        let nx = this.x + this.vx * dt, nz = this.z + this.vz * dt;
        const sp = Math.hypot(this.vx, this.vz);
        if (this.grounded && sp > 0.5 && (w.height(nx, nz) - this.y) / (sp * dt) > 1.15 && w.height(nx, nz) > this.y + 1.5) { nx = this.x; nz = this.z; this.vx *= 0.3; this.vz *= 0.3; }
        this.x = nx; this.z = nz; this.collide(1.6, 6, false);
        const gy = this.swim ? -2.4 + w.waveAt(this.x, this.z, t) * 0.9 : Math.max(w.height(this.x, this.z), -0.8);
        if (!this.grounded) { this.vy -= 72 * this.gk * dt; this.y += this.vy * dt; if (this.y <= gy && this.vy <= 0) { this.y = gy; this.vy = 0; this.grounded = true; } }
        else { const dy = gy - this.y; if (dy < -2.2 && !this.swim) { this.grounded = false; this.vy = 0; } else this.y += clamp(dy, -60 * dt, 60 * dt) * (dy > 0 ? 1 : 1); if (this.swim) this.y = gy; }
        this.speed = sp; this.ph += sp * dt * 0.62; if (this.speed < 0.5) this.sprintK *= 0.9;
        if (this.swim && sp > 1 && Math.floor(t * 8) !== Math.floor((t - dt) * 8)) this.puff(this.x, 0, this.z, 1, '#ffffff', 2);
        else if (this.grounded && sp > 12 && Math.floor(t * (8 + this.sprintK * 10)) !== Math.floor((t - dt) * (8 + this.sprintK * 10))) this.puff(this.x - Math.sin(this.yaw) * 1.5, this.y + 0.3, this.z - Math.cos(this.yaw) * 1.5, 1, DUST[this.curB] ?? '#a89878', 2);
        this.pitch += (0 - this.pitch) * Math.min(1, 8 * dt); this.roll = 0;
      },
      driveStep(dt, t, inp) {
        const P = VEH[this.mode], boat = P.kind === 'water';
        let fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
        const h0 = w.height(this.x, this.z), surf = this.groundMult(this.mode, h0), top = P.maxS * surf;
        let along0 = this.vx * fx + this.vz * fz; const sp = Math.abs(along0);
        // Steering: sharper when slow, never when stopped.
        const steer = inp.side * P.turn * clamp(sp / 11, 0, 1) / (1 + sp / P.maxS * 0.9);
        if (this.grounded || boat) this.yaw += steer * (along0 < -1 ? -1 : 1) * dt;
        fx = Math.sin(this.yaw); fz = Math.cos(this.yaw);
        along0 = this.vx * fx + this.vz * fz;
        let slx = this.vx - fx * along0, slz = this.vz - fz * along0, along = along0;
        const thr = inp.gas ? 1 : 0, brk = inp.brk ? 1 : 0;
        if (this.grounded || boat) {
          if (thr > 0.05) { if (along < -1) along += P.brk * dt; else along += P.acc * thr * dt * (1 - Math.min(1, along / top)); }
          else if (brk > 0.05) { if (along > 1) along = Math.max(0, along - P.brk * brk * dt); else along = Math.max(-top * 0.3, along - P.acc * 0.6 * brk * dt); }
          else { const d = (7 + Math.abs(along) * 0.035) * dt; along = Math.abs(along) < d ? 0 : along - Math.sign(along) * d; }
          if (along > top) along += (top - along) * Math.min(1, 1.6 * dt);
          if (!boat) { const sl = (w.height(this.x + fx * 4, this.z + fz * 4) - w.height(this.x - fx * 4, this.z - fz * 4)) / 8; along -= clamp(sl, -0.8, 0.8) * 36 * dt; }
          const gp = P.grip * (this.wType === 'rain' && !boat ? 1 - 0.35 * this.wx : 1) * (brk > 0.3 && Math.abs(inp.side) > 0.3 ? 0.3 : 1), keep = Math.max(0, 1 - gp * dt); slx *= keep; slz *= keep;
        }
        this.vx = fx * along + slx; this.vz = fz * along + slz;
        let nx = this.x + this.vx * dt, nz = this.z + this.vz * dt;
        const hn = w.height(nx, nz), spd = Math.hypot(this.vx, this.vz);
        let blocked = false;
        if (boat) blocked = hn > -2.6; else if (hn < -2.6) blocked = true; else if (this.grounded && spd > 1 && (hn - this.y) / (spd * dt) > P.climb * 1.6 && hn > this.y + 1.2) blocked = true;
        if (blocked) {
          const okX = boat ? w.height(nx, this.z) <= -2.6 : w.height(nx, this.z) >= -2.6 && (w.height(nx, this.z) - this.y) < 1.2, okZ = boat ? w.height(this.x, nz) <= -2.6 : w.height(this.x, nz) >= -2.6 && (w.height(this.x, nz) - this.y) < 1.2;
          if (okX) { nz = this.z; this.vz *= -0.2; } else if (okZ) { nx = this.x; this.vx *= -0.2; } else { this.bump(1, spd); this.vx *= -0.2; this.vz *= -0.2; nx = this.x; nz = this.z; }
        }
        this.x = nx; this.z = nz; this.collide(P.rad, 8, true);
        const gy = boat ? w.waveAt(this.x, this.z, t) : Math.max(w.height(this.x, this.z), -0.8);
        if (boat) { this.y = gy; this.grounded = true; }
        else if (this.grounded) { const vyG = (gy - this.y) / dt; if (vyG < -58) { this.grounded = false; this.vy = Math.max(0, this.vyLast ?? 0); } else { this.y = gy; this.vyLast = clamp(vyG * 0.3, 0, 11); } }
        if (!this.grounded && !boat) { this.vy -= 100 * this.gk * dt; this.y += this.vy * dt; if (this.y <= gy && this.vy < 0) { if (this.vy < -26) { this.bump(1, -this.vy); this.puff(this.x, gy + 0.5, this.z, 8, DUST[this.curB] ?? '#a89878', 8); } this.y = gy; this.vy = 0; this.grounded = true; } }
        const al = this.vx * fx + this.vz * fz; this.speed = spd; this.spin += al * dt / P.wheel; this.steerVis += (inp.side * 0.7 - this.steerVis) * Math.min(1, 9 * dt); if (this.mode === 'bike' || this.mode === 'scooter' || this.mode === 'skate') this.ph += Math.max(0, al) * dt * 0.5;
        // Lean with the ground (or the waves).
        let pt = 0, rl = 0;
        if (boat) { const L = P.rad * 1.3, rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw), wa = (px, pz) => w.waveAt(px, pz, t);
          pt = Math.atan2(wa(this.x + fx * L, this.z + fz * L) - wa(this.x - fx * L, this.z - fz * L), L * 2) - al * 0.0006;
          rl = Math.atan2(wa(this.x + rx * L * 0.7, this.z + rz * L * 0.7) - wa(this.x - rx * L * 0.7, this.z - rz * L * 0.7), L * 1.4) - inp.side * clamp(spd / 100, 0, 1) * 0.12; }
        else if (this.grounded) { const L = P.rad * 1.4, rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw); pt = Math.atan2(w.height(this.x + fx * L, this.z + fz * L) - w.height(this.x - fx * L, this.z - fz * L), L * 2); rl = Math.atan2(w.height(this.x + rx * L * 0.7, this.z + rz * L * 0.7) - w.height(this.x - rx * L * 0.7, this.z - rz * L * 0.7), L * 1.4) * 0.8 - (this.mode === 'bike' || this.mode === 'moto' ? inp.side * clamp(spd / 40, 0, 1) * 0.35 : 0); }
        else { pt = clamp(this.vy * 0.0045, -0.22, 0.22); }
        this.pitch += (pt - this.pitch) * Math.min(1, (this.grounded ? 9 : 3.5) * dt); this.roll += (rl - this.roll) * Math.min(1, (this.grounded ? 9 : 3.5) * dt);
        // Spray and dust.
        if (spd > 22 && this.grounded && Math.floor(t * 18) !== Math.floor((t - dt) * 18)) {
          if (boat) this.puff(this.x - fx * 8, 0.2, this.z - fz * 8, 2, '#ffffff', 3);
          else if ((this.mode !== 'bike' && this.mode !== 'skate' && this.mode !== 'scooter') || spd > 40) this.puff(this.x - fx * 6, this.y + 0.4, this.z - fz * 6, 1, DUST[this.curB] ?? '#a89878', 3);
        }
      },
      planeStep(dt, t, inp) {
        const P = VEH[this.mode], cruise = P.cruise, fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
        const gy = Math.max(w.height(this.x, this.z), 0), onWater = w.height(this.x, this.z) < 0;
        if (this.onGround) {
          const sp = Math.hypot(this.vx, this.vz); let along = this.vx * fx + this.vz * fz;
          const thr = inp.gas ? 1 : 0, brk = inp.brk ? 1 : 0;
          this.yaw += inp.side * P.turn * clamp(sp / 18, 0, 1) / (1 + sp / 170) * (along < -1 ? -1 : 1) * dt;
          const nfx = Math.sin(this.yaw), nfz = Math.cos(this.yaw); along = this.vx * nfx + this.vz * nfz;
          const sl0x = this.vx - nfx * along, sl0z = this.vz - nfz * along;
          if (thr > 0.05) along += P.acc * thr * dt * (1 - clamp(along / (P.rot * 2), 0, 1)); else if (brk > 0.05) along = Math.max(along > 0 ? 0 : -15, along - 60 * brk * dt); else along = Math.max(0, along - (onWater ? 22 : 7) * dt);
          if (onWater) along -= along * 0.5 * dt;
          const slx = sl0x * Math.max(0, 1 - 7 * dt), slz = sl0z * Math.max(0, 1 - 7 * dt);
          this.vx = nfx * along + slx; this.vz = nfz * along + slz;
          this.x += this.vx * dt; this.z += this.vz * dt; this.collide(P.rad, 8, true);
          const ny = Math.max(w.height(this.x, this.z), 0);
          this.y += clamp(ny - this.y, -90 * dt, 90 * dt); this.speed = sp;
          const L = 7; this.pitch += (clamp(Math.atan2(w.height(this.x + nfx * L, this.z + nfz * L) - w.height(this.x - nfx * L, this.z - nfz * L), L * 2), -0.3, 0.3) - this.pitch) * Math.min(1, 6 * dt); this.roll += (0 - this.roll) * Math.min(1, 6 * dt);
          this.spin += along * dt / 1.0;
          if ((inp.gas || inp.fwd > 0.4) && along > P.rot * (onWater ? 1.15 : 1) && t - (this.landAt ?? -9) > 1.2) { this.onGround = false; this.airAt = t; this.along = along; this.pitch = 0.14; this.assist = 6; this.sfx('click'); this.toast('Take-off! Drag the stick to climb, dive and turn', '#ffe9a0'); }
          this.prop += dt * (20 + along * 0.3);
        } else {
          this.roll += Math.sin(t * 2.7) * 0.6 * this.wx * dt; this.pitch += Math.sin(t * 3.3 + 1) * 0.3 * this.wx * dt;
          this.yaw += inp.side * P.atk * dt; this.roll += (-inp.side * (P.atk > 1 ? 0.85 : 0.45) - this.roll) * Math.min(1, 4.5 * dt);
          // Just after take-off the plane climbs away by itself; push the stick down to take over sooner.
          let want = inp.fwd * P.pitchMax;
          if (this.assist > 0) { if (inp.fwd < -0.25 || this.y > gy + 150) this.assist = 0; else { want = Math.max(want, 0.26); this.assist -= dt; } }
          this.pitch += (want - this.pitch) * Math.min(1, (P.atk > 1 ? 3.4 : 1.8) * dt);
          let sp = this.along; const stall = sp < P.stall;
          if (stall) this.pitch -= (P.stall - sp) * 0.012 * dt * 60 * 0.05;
          const target = (cruise - (this.pitch > 0 ? this.pitch * cruise * 0.35 : this.pitch * cruise * 0.56)) * (inp.gas ? 1.18 : inp.brk ? 0.72 : 1);
          sp += (target - sp) * Math.min(1, 1.1 * dt); this.along = sp = clamp(sp, P.stall * 0.8, cruise * 2.1);
          const cp = Math.cos(this.pitch); this.x += Math.sin(this.yaw) * cp * sp * dt; this.z += Math.cos(this.yaw) * cp * sp * dt; this.y += Math.sin(this.pitch) * sp * dt;
          this.vx = Math.sin(this.yaw) * cp * sp; this.vz = Math.cos(this.yaw) * cp * sp; this.speed = sp;
          if (this.y > 3600) { this.y = 3600; this.pitch = Math.min(this.pitch, 0); }
          const g2 = Math.max(w.height(this.x, this.z), 0);
          for (const o of w.solidsNear(this.x, this.z, 40 + P.rad, this.solids)) { if (this.y < o.y + o.ch + 3 && Math.hypot(this.x - o.x, this.z - o.z) < o.cr + P.rad * 0.7) { this.y = o.y + o.ch + 5; this.pitch = Math.max(this.pitch, 0.25); this.bump(1, 60); } }
          // Just after take-off the wheels are still within a couple of feet of the ground: that is not a landing.
          if (this.y <= g2 + 2 && t - (this.airAt ?? -9) < 1.6 && this.pitch >= -0.02) this.y = g2 + 2.2;
          if (this.y <= g2 + 2) {
            const sink = -Math.sin(this.pitch) * sp;
            if (sink < 30 + P.rad && this.pitch > -0.3 && Math.abs(this.roll) < 0.5) { this.onGround = true; this.landAt = t; this.y = g2; this.pitch = 0; this.roll = 0; this.toast('Touchdown!', '#ffe9a0'); this.sfx('ding'); }
            else { this.y = g2 + 6; this.pitch = Math.max(this.pitch, 0.3); this.along *= 0.7; this.bump(1, 60); this.hintNow('Pull up! Come in gently'); }
          }
          this.prop += dt * 70; this.spin += sp * dt;
        }
      },
      // ---- The world around Miles.
      // Weather drifts in and out on its own. It is calm for the first minute. What falls depends on where you are.
      weather(dt, t) {
        this.wt += dt;
        const n = 0.5 + 0.5 * Math.sin(this.wt / 52 + level.seed) * Math.sin(this.wt / 33 + 1.7), calm = sm(70, 170, this.wt), target = sm(0.28, 0.78, n) * calm;
        const b = this.curB; this.wType = b === 'tundra' || (b === 'mountains' && this.y > 450) ? 'snow' : b === 'desert' ? 'sand' : 'rain';
        this.wx += (target - this.wx) * Math.min(1, dt * 0.18); w.storm = this.wx;
        if (this.wx > 0.5 && !this.stormOn) { this.stormOn = true; this.toast(this.wType === 'snow' ? 'A blizzard is rolling in' : this.wType === 'sand' ? 'A sandstorm is rolling in' : 'A storm is rolling in', '#cfe0ff'); }
        else if (this.wx < 0.2 && this.stormOn) { this.stormOn = false; this.toast('The weather is clearing', '#ffffff'); }
        if (this.wType === 'rain' && this.wx > 0.72 && t > this.nextFlash) {
          this.flash = 1; this.nextFlash = t + 3 + rand() * 8; const bx = W * (0.15 + rand() * 0.7); this.bolt = [[bx, 0]]; for (let y = 30, x = bx; y < 330; y += 36) { x += (rand() - 0.5) * 46; this.bolt.push([x, y]); }
          this.sfx('thunder', 0.4 + rand() * 2.2);
        }
        this.flash = Math.max(0, this.flash - dt * 3.2);
      },
      // At any shoreline there is always a boat or a jet ski close by.
      shoreBoats(t) {
        if (this.mode === 'plane' || air(this.mode) || t - this.shoreAt < 2) return;
        const s = w.shoreSpot(this.x, this.z); if (!s) return;
        if (this.veh.some(v => water(v.type) && Math.hypot(v.x - s.x, v.z - s.z) < 380) || (this.cur && water(this.mode) && Math.hypot(this.x - s.x, this.z - s.z) < 380)) return;
        this.shoreAt = t; const k = hash(Math.floor(s.x / 160), Math.floor(s.z / 160));
        const type = k < 0.5 ? 'boat' : 'jetski', cols = ['#f4f1e6', '#e0a526', '#d0432b', '#2f7fd6', '#35a7b5'];
        this.veh.push({ id: `sh${Math.round(s.x)}_${Math.round(s.z)}`, type, x: s.x, z: s.z, yaw: s.yaw + (k - 0.5) * 0.6, color: cols[Math.floor(k * 997) % cols.length], y: 0, pitch: 0, roll: 0, spin: 0 });
      },
      watch(dt, t) {
        this.tick++;
        this.weather(dt, t); if (this.tick % 60 === 0) this.shoreBoats(t);
        const d = Math.hypot(this.x - this.lx, this.z - this.lz); if (d < 600) this.dist += d; this.lx = this.x; this.lz = this.z;
        this.far = Math.max(this.far, Math.hypot(this.x, this.z)); this.score = Math.floor(this.dist); this.feed(false);
        this.tod += dt / 720;
        if (this.tick % 15 === 0) {
          const h = w.height(this.x, this.z), b = w.biomeAt(this.x, this.z, h); this.curB = b;
          if (b !== this.announced) { if (b !== this.pendB) { this.pendB = b; this.pendAt = t; } else if (t - this.pendAt > 1.1) { this.announced = b; if (!this.vis.has(b)) { this.vis.add(b); if (this.vis.size > 1) this.toast(`Entering: ${BIOME_NAME[b]}`, '#ffffff'); } else if (this.seen++ > 0) this.toast(BIOME_NAME[b], '#ffffff'); } } else this.pendB = null;
          for (const l of w.landmarksNear(this.x, this.z, 260)) if (!l.found && Math.hypot(l.x - this.x, l.z - this.z) < 120) { l.found = true; this.found.add(l.key); this.toast(`Discovered ${LM_NAME[l.type]}!`, '#ffe9a0'); this.sfx('ding'); }
          // On foot with nothing to ride nearby for a while: a common vehicle turns up a few hundred feet ahead.
          if (this.mode === 'foot' && !this.swim && t - this.helpAt > 14 && t > 8 && !this.veh.some(v => VEH[v.type].kind !== 'water' && Math.hypot(v.x - this.x, v.z - this.z) < 520)) {
            this.helpAt = t;
            for (let n = 0; n < 14; n++) {
              const a = this.yaw + (hash(n, Math.floor(t)) - 0.5) * 2.2, d = 240 + hash(n + 40, Math.floor(t)) * 200, x = this.x + Math.sin(a) * d, z = this.z + Math.cos(a) * d, type = w.helpType(x, z, hash(n + 80, Math.floor(t * 7)));
              if (!type || Math.hypot(x, z) < 200) continue;
              this.veh.push({ id: `help${Math.round(t)}_${n}`, type, x, z, yaw: hash(n, 5) * TAU, color: ['#d0432b', '#2f7fd6', '#e0a526', '#3f9a5a', '#8a4fc0'][n % 5], y: gnd(x, z), pitch: 0, roll: 0, spin: 0 }); break;
            }
          }
          // Vehicles lying around in new places.
          const I0 = Math.floor((this.x - 1700) / VC), I1 = Math.floor((this.x + 1700) / VC), J0 = Math.floor((this.z - 1700) / VC), J1 = Math.floor((this.z + 1700) / VC);
          for (let I = I0; I <= I1; I++) for (let J = J0; J <= J1; J++) { const key = I * 7919 + J; if (this.gen.has(key)) continue; this.gen.add(key); for (const s of w.spawnsIn(I, J)) if (!this.taken.has(s.id)) { this.taken.add(s.id); this.veh.push({ ...s, y: VEH[s.type].kind === 'water' ? 0 : gnd(s.x, s.z), pitch: 0, roll: 0, spin: 0 }); } }
        }
        this.snowAmt += ((this.wType === 'snow' ? 0.35 + 0.65 * this.wx : 0) - this.snowAmt) * Math.min(1, dt * 0.6);
        if (this.endId !== null) { this.ending = clamp((t - this.endAt) / 1.1, 0, 1); if (this.ending >= 1) { this.endId = null; this.ending = 0; this.lock(); this.end(true); this.outro = 0.9; this.toast(`${fmt(this.dist)}!`, '#ffe9a0'); } }
        for (const p of this.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy -= 10 * dt; }
        this.parts = this.parts.filter(p => t - p.t < p.life);
      },
      camera(dt, snap = false) {
        const m = this.mode, P = VEH[m] ?? { cam: [16.5, 6.6] }, plane = air(m) && !this.onGround, spd = Math.hypot(this.vx, this.vz);
        let tgt = this.yaw;
        if (m === 'foot') { const inp = this.inp ?? { fwd: 0 }; const rate = Math.abs(inp.fwd) > 0.3 && inp.fwd > 0 ? 1.8 : 0.5; this.camYaw += wrapA(tgt - this.camYaw) * Math.min(1, (snap ? 9 : rate) * dt * (this.now < 3.5 ? 1.6 : 1)); }
        else { if (spd > 6 && !plane) { const vh = Math.atan2(this.vx, this.vz); if (Math.abs(wrapA(vh - this.yaw)) < 1.2) tgt = this.yaw + wrapA(vh - this.yaw) * 0.5; } this.camYaw += wrapA(tgt - this.camYaw) * Math.min(1, (plane ? 3.2 : 4.2) * dt); }
        const K = m === 'foot' ? 1 : 0.72, dd = (P.cam[0] + clamp(spd * (plane ? 0.06 : 0.1), 0, 22) + (m === 'foot' ? this.sprintK * 4 : 0)) * K * (this.skydive ? 1.6 : 1), hh = P.cam[1] * K * (this.skydive ? 1.8 : 1) + (plane ? this.pitch * 16 : 0);
        this.camD += (dd - this.camD) * Math.min(1, 3 * dt);
        if (this.lookId === null && this.now - this.lookAt > 1.1) { const k = Math.exp(-2.6 * dt); this.lookYaw *= k; this.lookPitch *= k; if (Math.abs(this.lookYaw) < 0.002) this.lookYaw = 0; if (Math.abs(this.lookPitch) < 0.002) this.lookPitch = 0; } // after a while the view swings back behind you
        const vyaw = this.camYaw + this.lookYaw;
        let D = this.camD, cx = this.x - Math.sin(vyaw) * D, cz = this.z - Math.cos(vyaw) * D;
        let cy = this.y + hh;
        if (m === 'foot' && !this.skydive && !this.grounded && !this.swim) { const gy0 = w.height(this.x, this.z), up = this.y - gy0; if (up > 0 && up < 40) cy = gy0 + up * 0.3 + hh; } // the camera stays low on a jump so the shadow stays on the ground below you
        // If the camera would end up inside a tree or a building, pull it in closer to Miles.
        for (let n = 0; n < 6; n++) {
          let hit = false;
          for (const o of w.solidsNear(cx, cz, 30, this.solids2)) { const canopy = o.t === 'oak' || o.t === 'jtree' || o.t === 'pine' || o.t === 'spine' || o.t === 'acacia' ? o.H * 0.42 : 0; if (cy < o.y + o.H + 2 && Math.hypot(cx - o.x, cz - o.z) < Math.max(o.cr + 3, canopy)) { hit = true; break; } }
          if (!hit) break; D *= 0.78; cx = this.x - Math.sin(vyaw) * D; cz = this.z - Math.cos(vyaw) * D;
        }
        // Stay well above the ground at the camera, and above any rise between the camera and Miles, so nothing covers him or the screen.
        const look = this.y + (m === 'foot' ? 4 : plane ? 6 : m === 'rocket' ? 14 : 5);
        let floor = Math.max(w.height(cx, cz), 0) + 13;
        for (const u of [0.12, 0.28, 0.45, 0.62, 0.8]) { const hgt = Math.max(w.height(cx + (this.x - cx) * u, cz + (this.z - cz) * u), 0) + 3; floor = Math.max(floor, (hgt - look * u) / (1 - u)); }
        if (cy < floor) cy = floor;
        this.cy = this.cy === undefined || snap || m === 'rocket' ? cy : this.cy + (cy - this.cy) * Math.min(1, (m === 'foot' || plane || m === 'rocket' ? 7 : 3.2) * dt);
        const pitch = -Math.atan2(this.cy - look, this.camD) * (plane ? 0.8 : 1);
        setCam(cx, Math.max(this.cy, floor), cz, vyaw, pitch + this.lookPitch);
        cam.far = 4600 - 2300 * this.wx; cam.near = 900 - 650 * this.wx;
      },
      update(dt, t) {
        if (this.final) return;
        if (this.showMap) return;
        const inp = this.inputs(); this.inp = inp;
        if (this.planet) { this.wx = 0; this.wt = 0; }
        if (this.inSpace) { this.tick++; this.spaceStep(dt, t); return; }
        if (this.inCave) { this.tick++; caveStep(this, dt, t, inp, runMax, runSpr); this.score = Math.floor(this.dist); this.feed(false); return; }
        if (this.mode === 'foot') { if (this.skydive) this.dive(dt, t, inp); else this.footStep(dt, t, inp); } else if (this.mode === 'rocket') this.rocketStep(dt, t, inp); else if (air(this.mode)) this.planeStep(dt, t, inp); else this.driveStep(dt, t, inp);
        this.watch(dt, t); this.camera(dt); this.faunaStep(dt, t); this.exploreStep(t);
        // A plane with nobody in it glides on, noses down and crashes.
        for (const v of this.veh) if (v.fall) { v.pitch += (-0.6 - v.pitch) * Math.min(1, 0.5 * dt); v.fsp = Math.max(70, v.fsp - 6 * dt); v.x += Math.sin(v.yaw) * Math.cos(v.pitch) * v.fsp * dt; v.z += Math.cos(v.yaw) * Math.cos(v.pitch) * v.fsp * dt; v.y += Math.sin(v.pitch) * v.fsp * dt - 14 * dt; v.spin += dt * 30; const g2 = Math.max(w.height(v.x, v.z), 0); if (v.y <= g2 + 1) { v.dead = true; this.puff(v.x, g2 + 1, v.z, 16, '#4a4036', 12); this.sfx('crash'); } }
        this.veh = this.veh.filter(v => !v.dead);
        if (t > this.caveCool && this.tick % 4 === 0 && !this.skydive) { const cv = w.caveNear(this.x, this.z, this.mode === 'foot' ? 13 : 26); if (cv) { if (this.mode === 'foot' && !this.swim) this.enterCave(cv); else if (this.mode !== 'foot' && t - this.caveHintAt > 9) { this.caveHintAt = t; this.toast('A cave! Get off and walk in to explore it', '#ffe9a0'); } } }
      },
      draw(c) { scene(c, this); },
    });
    g.camera(0.016, true);
    return g;
  },
};

// ---------------------------------------------------------------- Drawing.
function skyState(tod) {
  const e = -Math.cos(tod * TAU), t1 = sm(-0.25, 0.05, e), t2 = sm(0.05, 0.4, e);
  const top = mix(mix(SKY.night[0], SKY.twi[0], t1), SKY.day[0], t2), hor = mix(mix(SKY.night[1], SKY.twi[1], t1), SKY.day[1], t2);
  return { e, top, hor, dark: (1 - (0.3 + 0.7 * sm(-0.2, 0.25, e))) * 0.62, stars: sm(-0.05, -0.35, e) };
}
const rgb = (a, k = 1) => `rgb(${Math.min(255, a[0] * k) | 0},${Math.min(255, a[1] * k) | 0},${Math.min(255, a[2] * k) | 0})`;
function horizonY() { return CY + 330 * Math.tan(cam.pitch); }

function scene(c, g) {
  sceneMain(c, g);
  const wa = g.now - g.warpAt; if (wa >= 0 && wa < 0.9) { c.globalAlpha = (1 - wa / 0.9) * 0.9; c.fillStyle = '#eaf6ff'; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
}
function sceneMain(c, g) {
  setCY(H * 0.446);
  if (g.inCave) { drawCave(c, g); hud(c, g); return; }
  if (g.inSpace) {
    // The climb carries on into space: the world fades out under the space scene while the rocket is still rising.
    const age = g.now - g.inSpace.t0;
    if (age < 1.4) { sceneWorld(c, g, false); c.globalAlpha = clamp(age / 1.4, 0, 1); drawSpace(c, g); c.globalAlpha = 1; } else drawSpace(c, g);
    hud(c, g); return;
  }
  sceneWorld(c, g, true);
}
function sceneWorld(c, g, hudOn) {
  const w = g.w, t = g.now;
  let sk = g.planet ? PSKY[g.planet] : skyState(g.tod);
  // Climbing away from Earth: the blue thins out and the stars come out.
  if (!g.planet) { const alt = clamp((cam.y - 2500) / 9000, 0, 1); if (alt > 0) sk = { ...sk, top: mix(sk.top, [0, 0, 8], alt), hor: mix(sk.hor, [22, 40, 88], alt * 0.75), dark: sk.dark * (1 - alt), stars: Math.max(sk.stars, alt) }; }
  const tint = hex(TINT[g.curB] ?? '#bfe3f7'); for (let k = 0; k < 3; k++) g.fogTint[k] += (tint[k] - g.fogTint[k]) * 0.01;
  const hor0 = mix(sk.hor, [g.fogTint[0] * (0.3 + 0.7 * (1 - sk.dark / 0.62)), g.fogTint[1] * (0.3 + 0.7 * (1 - sk.dark / 0.62)), g.fogTint[2] * (0.3 + 0.7 * (1 - sk.dark / 0.62))], sk.e > 0.1 ? 0.28 : 0);
  const gk = g.wx * (g.wType === 'sand' ? 0.55 : 0.88), lk = 1 - sk.dark / 0.62, lt = 0.3 + 0.7 * lk;
  const stormHor = g.wType === 'sand' ? [201, 165, 106] : g.wType === 'snow' ? [214, 221, 230] : [118, 126, 138], stormTop = g.wType === 'sand' ? [176, 140, 96] : g.wType === 'snow' ? [160, 172, 186] : [78, 86, 100];
  const hor = mix(hor0, stormHor.map(v => v * lt), gk), top = mix(sk.top, stormTop.map(v => v * lt), gk);
  cam.fog = hor.map(v => v | 0);
  const hy = clamp(horizonY(), -200, 700);
  const grad = c.createLinearGradient(0, 0, 0, Math.max(40, hy)); grad.addColorStop(0, rgb(top)); grad.addColorStop(1, rgb(hor)); c.fillStyle = grad; c.fillRect(0, 0, W, H);
  c.fillStyle = rgb(g.planet ? hor : mix(hor, [96, 92, 78], 0.42 * (1 - clamp((cam.y - 400) / 1500, 0, 1))), 0.96); c.fillRect(0, Math.max(0, hy), W, H); // under the land: earthy, so hairline gaps between ground tiles do not flash pale
  // Stars, the sun and the moon.
  if (sk.stars > 0.02) { c.fillStyle = '#ffffff'; for (let i = 0; i < (g.planet ? 420 : 140); i++) { const a = hash(i, 5) * TAU, el = 0.05 + hash(i, 9) * 0.95, p = project(cam.x + Math.sin(a) * 4000, cam.y + el * 4000, cam.z + Math.cos(a) * 4000); if (p) { c.globalAlpha = Math.min(1, sk.stars * (0.55 + 0.6 * hash(i, 3))); const ss = hash(i, 4) > 0.9 ? 2.6 : 1.7; c.fillRect(p[0], p[1], ss, ss); } } c.globalAlpha = 1; }
  const sunDir = e => [Math.sin(0.9) * Math.cos(e), Math.sin(e), Math.cos(0.9) * Math.cos(e)], ang = Math.asin(clamp(sk.e, -1, 1)) * (g.tod < 0.5 ? 1 : 1);
  for (const [dir, col, r, glow] of [[sunDir(ang), '#fff3c4', 22, 'rgba(255,230,160,'], [sunDir(-ang), '#e8eefc', 15, 'rgba(200,220,255,']]) {
    if (dir[1] < -0.08) continue; const p = project(cam.x + dir[0] * 4200, cam.y + dir[1] * 4200, cam.z + dir[2] * 4200); if (!p) continue;
    const gr = c.createRadialGradient(p[0], p[1], 2, p[0], p[1], r * 4); gr.addColorStop(0, glow + '0.55)'); gr.addColorStop(1, glow + '0)'); c.fillStyle = gr; c.fillRect(p[0] - r * 4, p[1] - r * 4, r * 8, r * 8);
    c.fillStyle = col; c.beginPath(); c.arc(p[0], p[1], r, 0, 7); c.fill();
  }
  if (g.planet === 'mars') { const p = project(cam.x + 2600, cam.y + 1900, cam.z + 2800); if (p) { c.fillStyle = 'rgba(150,200,255,.35)'; c.beginPath(); c.arc(p[0], p[1], 7, 0, 7); c.fill(); c.fillStyle = '#cfe6ff'; c.beginPath(); c.arc(p[0], p[1], 3, 0, 7); c.fill(); } }
  if (g.planet === 'moon' || g.planet === 'station') { const p = project(cam.x + 2300, cam.y + 1500, cam.z + 3000); if (p) { const r = g.planet === 'moon' ? 84 : 62, gr = c.createRadialGradient(p[0] - 14, p[1] - 14, 4, p[0], p[1], r); gr.addColorStop(0, '#9fd0ff'); gr.addColorStop(0.55, '#2f6fc0'); gr.addColorStop(1, '#16396e'); c.fillStyle = gr; c.beginPath(); c.arc(p[0], p[1], r, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.55)'; for (const [dx, dy, rx] of [[-18, -10, 22], [14, 6, 18], [-4, 26, 15]]) { c.beginPath(); c.ellipse(p[0] + dx, p[1] + dy, rx, 5, 0.3, 0, 7); c.fill(); } c.fillStyle = 'rgba(70,160,90,.7)'; c.beginPath(); c.ellipse(p[0] + 8, p[1] - 16, 14, 8, -0.4, 0, 7); c.fill(); } }
  // Far ridges and clouds.
  for (let layer = 0; layer < 2; layer++) {
    const col = mix(hor, [70, 90, 120], layer ? 0.32 : 0.18).map(v => v * (1 - sk.dark * 0.7)); c.fillStyle = rgb(col); c.beginPath(); c.moveTo(0, hy + 2);
    for (let x = 0; x <= W; x += 14) { const a = cam.yaw + Math.atan((x - W / 2) / 330), n = Math.sin(a * 5.3 + layer * 2 + w.seed) * 0.5 + Math.sin(a * 11.7 + layer) * 0.3 + Math.sin(a * 23 + w.seed) * 0.15; c.lineTo(x, hy - (22 + layer * 10) - n * (16 + layer * 12) * (g.curB === 'mountains' ? 2 : 1)); }
    c.lineTo(W, hy + 2); c.closePath(); c.fill();
  }
  const cs = 1100, ci = Math.floor(cam.x / cs), cj = Math.floor(cam.z / cs);
  for (let i = ci - 4; i <= ci + 4; i++) for (let j = cj - 4; j <= cj + 4; j++) {
    if (g.planet || hash(i, j) > 0.55 - 0.42 * g.wx) continue; const cx = (i + hash(j, i)) * cs + t * 8, cz = (j + hash(i + 9, j)) * cs, p = project(cx, 900 + hash(i, j + 3) * 500, cz); if (!p || p[2] > 5200) continue;
    const s = 5200 / p[2] * 0.5, a = c.globalAlpha; c.globalAlpha = 0.9 * (1 - sk.dark); const cl = (px, py, k) => poly(c, rgb(mix([255, 255, 255], [118, 124, 136], g.wx * 0.9), 1 - sk.dark * 0.8), [[px - 34 * k, py + 8 * k], [px - 22 * k, py - 5 * k], [px - 6 * k, py - 3 * k], [px + 4 * k, py - 15 * k], [px + 20 * k, py - 4 * k], [px + 36 * k, py + 8 * k]]); cl(p[0], p[1], s * (1.5 + g.wx * 1.2)); c.globalAlpha = a;
  }
  // The land, with Miles, the vehicles and the things you can get on standing in it.
  const ents = [];
  for (const v of g.veh) {
    if (Math.hypot(v.x - cam.x, v.z - cam.z) > 1500) continue;
    ents.push({ x: v.x, z: v.z, r: VEH[v.type].rad + 4, draw(cc) { drawVehicle(cc, g, v); } });
  }
  for (const a of g.animals) { const d = Math.hypot(a.x - cam.x, a.z - cam.z); if (d > (a.fly ? 1500 : 850)) continue; ents.push({ x: a.x, z: a.z, r: a.fly ? 2 : 4, draw(cc) { drawAnimal(cc, g, a); } }); }
  ents.push({ x: g.x, z: g.z, r: g.mode === 'foot' ? 4 : VEH[g.mode].rad + 4, draw(cc) { drawMiles(cc, g); } });
  drawLand(c, w, t, ents);
  baySigns(c, g, w);
  // Dust, spray and splashes.
  for (const p of g.parts) { const q = project(p.x, p.y, p.z); if (!q || q[2] > 600) continue; const u = (t - p.t) / p.life; c.globalAlpha = 0.5 * (1 - u) * clamp((q[2] - 8) / 22, 0, 1); c.fillStyle = p.col; c.beginPath(); c.arc(q[0], q[1], clamp(p.s * 0.5 * 330 / q[2] * (0.5 + u), 0.6, 9), 0, 7); c.fill(); } c.globalAlpha = 1;
  // Weather on the lens.
  if (g.wx > 0.12) {
    if (g.wType === 'rain') {
      const n = Math.round(30 + g.wx * 200), len = 14 + g.wx * 14, slant = 4 + g.wx * 8; c.strokeStyle = `rgba(205,218,238,${0.22 + 0.28 * g.wx})`; c.lineWidth = 1.2; c.beginPath();
      for (let i = 0; i < n; i++) { const x = ((hash(i, 1) * W + t * 40 * g.wx) % W + W) % W, y = ((hash(i, 2) * H + t * (520 + hash(i, 3) * 260)) % H + H) % H; c.moveTo(x, y); c.lineTo(x - slant, y + len); } c.stroke();
      c.fillStyle = `rgba(20,28,45,${0.3 * g.wx})`; c.fillRect(0, 0, W, H);
    } else if (g.wType === 'sand') {
      c.fillStyle = `rgba(214,176,110,${0.42 * g.wx})`; c.fillRect(0, 0, W, H); c.strokeStyle = `rgba(236,208,150,${0.5 * g.wx})`; c.lineWidth = 1.4; c.beginPath();
      for (let i = 0; i < 70; i++) { const x = ((hash(i, 1) * W + t * (200 + hash(i, 2) * 200)) % W + W) % W, y = hash(i, 3) * H; c.moveTo(x, y); c.lineTo(x - 22, y + 1); } c.stroke();
    } else if (g.wType === 'snow') { c.fillStyle = `rgba(225,232,240,${0.24 * g.wx})`; c.fillRect(0, 0, W, H); }
  }
  if (g.flash > 0.02) { if (g.bolt && g.flash > 0.45) { c.strokeStyle = `rgba(255,255,255,${g.flash})`; c.lineWidth = 3; c.lineJoin = 'round'; c.beginPath(); g.bolt.forEach(([x, y], k) => k ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); } c.fillStyle = `rgba(235,240,255,${0.55 * g.flash})`; c.fillRect(0, 0, W, H); }
  // Night.
  if (sk.dark > 0.01) { c.fillStyle = `rgba(6,10,40,${sk.dark})`; c.fillRect(0, 0, W, H); }
  if (g.snowAmt > 0.03) { c.fillStyle = '#ffffff'; for (let i = 0; i < 110 + Math.round(g.wx * 140); i++) { const x = ((hash(i, 1) * W + Math.sin(t * 0.8 + i) * 18 + t * (12 + g.wx * 90)) % W + W) % W, y = ((hash(i, 2) * H + t * (60 + hash(i, 3) * 60)) % H + H) % H; c.globalAlpha = g.snowAmt * 0.85; c.fillRect(x, y, 2, 2); } c.globalAlpha = 1; }
  if (hudOn) hud(c, g);
  if (hudOn && g.showMap) drawMap(c, g);
}

// The signs over the parking bays at home: a ? until that vehicle has been driven, then its name; green once it is parked there.
const SHORT = { skate: 'Skate', scooter: 'Scooter', bike: 'Bike', moto: 'Moto', sedan: 'Car', sports: 'Sports', van: 'Van', pickup: 'Pickup', jeep: 'Jeep', monster: 'Monster', tractor: 'Tractor', bus: 'Bus', snow: 'Snow', boat: 'Boat', jetski: 'Jet ski', biplane: 'Biplane', plane: 'Plane', airliner: 'Airliner', rocket: 'Rocket', lunar: 'Lunar', curiosity: 'Curiosity', perseverance: 'Persevere' };
const SANS = '"Avenir Next", "Helvetica Neue", system-ui, sans-serif';
function baySigns(c, g, w) {
  if (g.planet) return;
  BAYS.forEach((b, idx) => {
    const d = Math.hypot(b.x - cam.x, b.z - cam.z); if (d > 260 || Math.hypot(b.x - g.x, b.z - g.z) < 15) return; // no sign poking through whatever is parked or driving off from the bay
    const lift = b.kind === 'rocket' ? 44 : b.kind === 'air' ? 17 : 13 + (idx % 2) * 4.5, gy = Math.max(w.height(b.x, b.z), 0), top = project(b.x, gy + lift, b.z), foot = project(b.x, gy + 0.5, b.z); if (!top || !foot || top[2] < 6) return;
    const known = g.disc.has(b.type), own = g.owned.has(b.type), label = known ? SHORT[b.type] : '?', room = 24 * 330 / top[2] * 0.92; // how wide a sign can be before it runs into its neighbour
    let fs = Math.min(11, 7.6 * clamp(190 / top[2], 0.4, 1.5)); const need = l => l.length * fs * 0.6 + fs * 1.1;
    if (known && need(label) > room) fs = Math.max(0, (room - 4) / (label.length * 0.6 + 1.1));
    const bh = Math.max(7, fs * 1.9), bw = known ? Math.min(room, need(label)) : bh * 1.15;
    c.strokeStyle = 'rgba(60,50,40,.75)'; c.lineWidth = Math.max(1, bh / 9); c.beginPath(); c.moveTo(foot[0], foot[1]); c.lineTo(top[0], top[1] + bh / 2); c.stroke();
    poly(c, own ? '#2f7a4a' : known ? '#f2c230' : '#39414f', [[top[0] - bw / 2, top[1] - bh / 2], [top[0] + bw / 2, top[1] - bh / 2], [top[0] + bw / 2, top[1] + bh / 2], [top[0] - bw / 2, top[1] + bh / 2]]);
    c.strokeStyle = '#fffaf0'; c.lineWidth = Math.max(0.7, bh / 14); c.strokeRect(top[0] - bw / 2, top[1] - bh / 2, bw, bh);
    if (fs >= 4.5) { c.font = `700 ${fs}px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = own ? '#ffffff' : known ? '#241608' : '#ffffff'; c.fillText(label, top[0], top[1] + fs * 0.05); c.textBaseline = 'alphabetic'; }
  });
}

// A message on a rounded dark card. Long ones wrap onto a second line (or break where the text has a newline) so they never run off the screen.
function notice(c, text, y, size, color) {
  c.font = `700 ${size}px ${SANS}`; c.textAlign = 'center';
  let lines = text.split('\n');
  if (lines.length === 1 && c.measureText(text).width > 300) { const words2 = text.split(' '); let best = 1, gap = 1e9; for (let i = 1; i < words2.length; i++) { const a = words2.slice(0, i).join(' ').length, b = words2.slice(i).join(' ').length; if (Math.abs(a - b) < gap) { gap = Math.abs(a - b); best = i; } } lines = [words2.slice(0, best).join(' '), words2.slice(best).join(' ')]; }
  const lh = size * 1.3, w2 = Math.min(W - 24, Math.max(...lines.map(l => c.measureText(l).width)) + 26), h2 = lines.length * lh + 10, x0 = W / 2 - w2 / 2, y0 = y - size - 3;
  c.fillStyle = 'rgba(14,20,34,.72)'; c.beginPath(); c.roundRect ? c.roundRect(x0, y0, w2, h2, 10) : c.rect(x0, y0, w2, h2); c.fill();
  c.fillStyle = color; lines.forEach((l, i) => c.fillText(l, W / 2, y + i * lh));
}
function blob(c, x, y, z, rx, a = 0.28) { const p = project(x, y + 0.2, z); if (!p) return; c.fillStyle = `rgba(20,16,10,${a})`; c.beginPath(); c.ellipse(p[0], p[1], Math.max(1, rx * 330 / p[2]), Math.max(0.6, rx * 330 / p[2] * 0.3), 0, 0, 7); c.fill(); }

// ---- Planet sprites: each is painted once, pixel by pixel, as a lit sphere with real surface detail, then scaled wherever it is drawn.
const BODY_TEX = new Map();
const n3 = (x, y, z, sd) => { const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), fx = x - xi, fy = y - yi, fz = z - zi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w2 = fz * fz * (3 - 2 * fz);
  const h = (a, b, c2) => hash(a * 73 + c2 * 311 + sd, b * 91 + sd * 7); const l = (a, b, f) => a + (b - a) * f;
  return l(l(l(h(xi, yi, zi), h(xi + 1, yi, zi), u), l(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), u), v), l(l(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), u), l(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), u), v), w2); };
const f3 = (x, y, z, sd, o = 4) => { let a = 0, m = 0.5, f = 1; for (let i = 0; i < o; i++) { a += m * n3(x * f, y * f, z * f, sd + i * 17); m *= 0.5; f *= 2.03; } return a; };
function bodyTex(id) {
  let cv = BODY_TEX.get(id); if (cv) return cv;
  const S = 400, R = S / 2 - 3; cv = document.createElement('canvas'); cv.width = cv.height = S; const cx = cv.getContext('2d'), im = cx.createImageData(S, S), d = im.data;
  const craters = []; for (let i = 0; i < (id === 'moon' ? 46 : 14); i++) { const a = hash(i, 301) * TAU, z0 = hash(i, 302) * 2 - 1, q = Math.sqrt(1 - z0 * z0), big = hash(i, 303); craters.push([Math.cos(a) * q, z0, Math.sin(a) * q, 0.05 + big * big * (id === 'moon' ? 0.2 : 0.14)]); }
  const L = [-0.52, -0.42, 0.74], rot = id === 'earth' ? 0.5 : id === 'mars' ? 2.2 : 1.2;
  for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) {
    const sx = (px + 0.5 - S / 2) / R, sy = (py + 0.5 - S / 2) / R, rr = sx * sx + sy * sy; if (rr > 1.02) continue;
    const nz = Math.sqrt(Math.max(0, 1 - rr)), nx = sx, ny = sy, cr = Math.cos(rot), sr = Math.sin(rot), X = nx * cr + nz * sr, Y = -ny, Z = -nx * sr + nz * cr;
    let r = 0, g = 0, b = 0, haze = 0;
    if (id === 'moon') {
      const mare = f3(X * 1.7 + 4, Y * 1.7, Z * 1.7, 11, 3), isM = mare > 0.55 ? Math.min(1, (mare - 0.55) * 9) : 0, fine = f3(X * 9, Y * 9, Z * 9, 21, 3), base = 168 + (fine - 0.5) * 60 - isM * 62;
      let cr2 = 0; for (const c2 of craters) { const dd = Math.acos(Math.max(-1, Math.min(1, X * c2[0] + Y * c2[1] + Z * c2[2]))) / c2[3]; if (dd < 1) cr2 -= (1 - dd * dd) * 0.5; else if (dd < 1.3) cr2 += (1.3 - dd) * 0.9; else if (dd < 2.6 && c2[3] > 0.16) cr2 += (2.6 - dd) * 0.05; }
      const v = base * (1 + cr2 * 0.55); r = v; g = v * 0.99; b = v * 0.96;
    } else if (id === 'mars') {
      const big = f3(X * 2.2 + 7, Y * 2.2, Z * 2.2, 31, 4), mid = f3(X * 7, Y * 7, Z * 7, 41, 3), dark = Math.min(1, Math.max(0, (big - 0.5) * 5));
      r = 196 - dark * 70 + (mid - 0.5) * 50; g = 106 - dark * 40 + (mid - 0.5) * 36; b = 64 - dark * 26 + (mid - 0.5) * 24;
      const lat = Math.abs(Y), cap = (lat - 0.86 - (mid - 0.5) * 0.08) * 28; if (cap > 0) { const k2 = Math.min(1, cap); r += (246 - r) * k2; g += (240 - g) * k2; b += (236 - b) * k2; }
      const vm = Math.exp(-(((Y + 0.12) * 14) ** 2)) * Math.max(0, 1 - Math.abs(X - 0.1) * 2.2) * 0.9 * (n3(X * 14, Y * 14, Z * 14, 5) > 0.35 ? 1 : 0.4); r *= 1 - vm * 0.4; g *= 1 - vm * 0.45; b *= 1 - vm * 0.45;
      for (const c2 of craters) { const dd = Math.acos(Math.max(-1, Math.min(1, X * c2[0] + Y * c2[1] + Z * c2[2]))) / c2[3]; if (dd < 1) { r *= 0.88; g *= 0.88; b *= 0.88; } else if (dd < 1.25) { r *= 1.1; g *= 1.08; b *= 1.06; } }
      haze = 0.5;
    } else {
      const cont = f3(X * 1.9 + 2, Y * 1.9, Z * 1.9, 51, 5), land = cont > 0.53 ? Math.min(1, (cont - 0.53) * 11) : 0, det = f3(X * 8, Y * 8, Z * 8, 61, 3);
      if (land > 0) { const lat = Math.abs(Y), dry = Math.max(0, 1 - Math.abs(lat - 0.28) * 4) * (det > 0.45 ? 1 : 0.4), gr = 1 - dry; r = 60 + dry * 130 + (det - 0.5) * 40; g = 118 + gr * 16 + dry * 50 + (det - 0.5) * 36; b = 56 + dry * 40; r = r * land + 24 * (1 - land); g = g * land + 82 * (1 - land); b = b * land + 150 * (1 - land); }
      else { const sh = f3(X * 3 + 9, Y * 3, Z * 3, 71, 2); r = 18 + sh * 20; g = 70 + sh * 36; b = 148 + sh * 40; }
      const ice = (Math.abs(Y) - 0.88 - (det - 0.5) * 0.06) * 30; if (ice > 0) { const k2 = Math.min(1, ice); r += (240 - r) * k2; g += (246 - g) * k2; b += (250 - b) * k2; }
      const cl = f3(X * 3.4 + Y * 0.8 + 20, Y * 3.4 * 1.4, Z * 3.4 + 3, 81, 5), clo = Math.min(1, Math.max(0, (cl - 0.56) * 3.2)) * 0.9; r += (252 - r) * clo; g += (252 - g) * clo; b += (255 - b) * clo;
      haze = 1;
    }
    const lam = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]), lit = 0.14 + 0.92 * Math.pow(lam, 0.85) * (0.55 + 0.45 * nz), limb = 1 - Math.pow(rr, 4) * 0.35;
    r *= lit * limb; g *= lit * limb; b *= lit * limb;
    if (haze) { const rim = Math.pow(Math.max(0, rr), 6) * haze * (0.15 + 0.85 * lam), hc = id === 'earth' ? [120, 190, 255] : [255, 190, 150]; r += hc[0] * rim * 0.55; g += hc[1] * rim * 0.55; b += hc[2] * rim * 0.55; }
    const o = (py * S + px) * 4, edge = Math.min(1, (1.02 - rr) * 40); d[o] = Math.min(255, r); d[o + 1] = Math.min(255, g); d[o + 2] = Math.min(255, b); d[o + 3] = 255 * Math.max(0, edge);
  }
  cx.putImageData(im, 0, 0); BODY_TEX.set(id, cv); return cv;
}
// The space station seen from outside: a long truss with big solar wings at both ends and the white modules in the middle.
function drawStationIcon(c, x, y, r, t) {
  c.save(); c.translate(x, y); c.rotate(-0.18 + Math.sin(t * 0.5) * 0.03); const u = r / 20, box = (x0, y0, w, h, col) => { c.fillStyle = col; c.fillRect(x0 * u, y0 * u, w * u, h * u); };
  box(-52, -1.2, 104, 2.4, '#8b94a4'); // main truss
  for (const sx of [-1, 1]) for (const [off, wing] of [[34, 1], [48, 1]]) { void wing;
    for (const sy of [-1, 1]) { const px = sx * off, py = sy > 0 ? 1.5 : -25; box(px - 5.5, py, 11, 23.5, '#1f3f93'); c.strokeStyle = 'rgba(160,190,255,.55)'; c.lineWidth = Math.max(0.5, 0.5 * u); for (let k = 1; k < 4; k++) { c.beginPath(); c.moveTo((px - 5.5 + k * 2.75) * u, py * u); c.lineTo((px - 5.5 + k * 2.75) * u, (py + 23.5) * u); c.stroke(); } for (let k = 1; k < 6; k++) { c.beginPath(); c.moveTo((px - 5.5) * u, (py + k * 3.9) * u); c.lineTo((px + 5.5) * u, (py + k * 3.9) * u); c.stroke(); } box(px - 0.5, sy > 0 ? 0 : -1.4, 1, 1.4, '#cfd5de'); }
  }
  for (const sx of [-1, 1]) { box(sx * 20 - 4, -9, 8, 5, '#f4f6fa'); box(sx * 20 - 4, -8.2, 8, 0.6, '#c8d0dc'); } // radiators
  box(-16, -3.4, 32, 6.8, '#e9edf3'); box(-16, -3.4, 32, 1.2, '#cdd5e0'); box(-3, -9, 6, 18, '#f1f3f7'); box(-3, -9, 6, 1.4, '#dfe4ec'); box(-7, -2.2, 4, 4.4, '#d6a93a'); box(3, -2.2, 4, 4.4, '#d6a93a'); // modules, gold foil
  box(-22, -2.4, 6, 4.8, '#f8f9fb'); box(16, -2.4, 6, 4.8, '#f8f9fb'); box(-1, 9, 2, 6, '#f2c230'); box(-0.4, -14, 0.8, 5, '#9aa3b2'); // docking port, mast
  c.strokeStyle = '#cfd5de'; c.lineWidth = Math.max(1, 1.2 * u); c.beginPath(); c.moveTo(8 * u, -3 * u); c.lineTo(15 * u, -11 * u); c.lineTo(23 * u, -7 * u); c.stroke(); // robot arm
  c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(0, -14 * u, Math.max(0.8, 0.8 * u), 0, 7); c.fill();
  c.restore();
}
// ---- Space: stars, Earth, the Moon, Mars and the station, with the rocket in front. Pick a place and fly there.
function drawSpace(c, g) {
  const sp = g.inSpace, t = g.now, trip = sp.dest ? sp.trip : 0, ease = trip * trip * (3 - 2 * trip), from = sp.from, age = t - sp.t0, u = clamp(age / 2.8, 0, 1), k = u * u * (3 - 2 * u), streak = Math.max(sp.dest ? 0.25 + 0.75 * ease : 0, 1 - k), ui = clamp((age - 2.0) / 0.6, 0, 1);
  c.fillStyle = '#02030a'; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 220; i++) { const x = hash(i, 71) * W, y0 = hash(i, 72) * H, sz = 0.6 + hash(i, 73) * 1.6, tw = 0.6 + 0.4 * Math.sin(t * 2 + i), len = streak * 110 * (0.35 + hash(i, 74)); c.fillStyle = `rgba(255,255,255,${tw})`; if (len > 3) { const y = (y0 + t * 420 * streak * (0.4 + hash(i, 74))) % H; c.fillRect(x, y, sz, sz + len); } else c.fillRect(x, y0, sz, sz); }
  const BODY = { earth: { x: 280, y: 190, r: 34 }, station: { x: 72, y: 322, r: 15 }, moon: { x: 268, y: 214, r: 42 }, mars: { x: 82, y: 190, r: 38 } };
  const drawBody = (id, x, y, r, a) => {
    c.globalAlpha = a;
    if (id === 'station') drawStationIcon(c, x, y, r, t);
    else { const T = bodyTex(id); if (r > 16) { const gl = c.createRadialGradient(x, y, r * 0.92, x, y, r * 1.3), gc = id === 'earth' ? '110,180,255' : id === 'mars' ? '255,170,120' : '200,210,255'; gl.addColorStop(0, `rgba(${gc},${id === 'moon' ? 0.1 : 0.28})`); gl.addColorStop(1, `rgba(${gc},0)`); c.fillStyle = gl; c.beginPath(); c.arc(x, y, r * 1.3, 0, 7); c.fill(); } c.drawImage(T, x - r * 1.0094, y - r * 1.0094, r * 2.0188, r * 2.0188); }
    c.globalAlpha = 1;
  };
  // Where you came from sits big below, as a backdrop; the others are out ahead.
  if (from === 'earth') drawBody('earth', 180, 640 + (1 - k) * 420, 330 + (1 - k) * 900, 1 - ease);
  else drawBody(from, 180, 640 + (1 - k) * 420, 330 + (1 - k) * 900, 1 - ease);
  for (const id of ['earth', 'station', 'moon', 'mars']) {
    if (id === from) continue; const B = BODY[id], dest = sp.dest === id, x = dest ? B.x + (180 - B.x) * ease : B.x, y = dest ? B.y + (230 - B.y) * ease : B.y, r = dest ? B.r + (id === 'station' ? 120 : 300) * ease : B.r;
    drawBody(id, x, y, r, sp.dest && !dest ? 1 - ease : 1);
    if (!sp.dest) words(c, PLACE_NAME[id].replace('the ', '').toUpperCase(), x, y + (id === 'station' ? 28 : B.r + 16), 10, '#cfe0ff', '#02030a');
  }
  // The rocket, tilted, flying along.
  c.save(); c.beginPath(); c.rect(0, 0, W, H); c.clip();
  // The rocket starts exactly as it was in the climb (standing up, seen from behind and below) and swings over toward the stars.
  { const bob = Math.sin(t * 1.4) * 1.2 * k, lx = 26 * k, lz = -46 - 24 * k, ly = 18.7 - 0.7 * k; setCam(lx, ly, lz, Math.atan2(-lx, -lz), -0.1 - 0.05 * k); cam.fog = [2, 3, 10]; cam.near = 99999; cam.far = 99999;
    drawParts(c, vehicleParts('rocket', { flame: 1 - 0.2 * k, t }), { x: 0, y: -14 + bob, z: 0, yaw: 0.4 * k, pitch: (-Math.PI / 2 + 0.25) * k, roll: 0 }); }
  c.restore();
  // Buttons.
  if (!sp.dest && ui > 0) {
    c.globalAlpha = ui; words(c, 'IN SPACE', 180, 98, 22, '#fffaf0', '#02030a'); words(c, 'Where to?', 180, 120, 13, '#cfe0ff', '#02030a');
    const opts = g.spaceOpts(), bw = (W - 24) / opts.length;
    opts.forEach((id, i) => { const x = 12 + i * bw; c.fillStyle = 'rgba(30,50,100,.85)'; c.fillRect(x + 3, 420, bw - 6, 44); c.strokeStyle = '#fffaf0'; c.lineWidth = 2; c.strokeRect(x + 3, 420, bw - 6, 44); words(c, PLACE_NAME[id].replace('the ', '').toUpperCase(), x + bw / 2, 447, opts.length > 3 ? 11 : 13, '#fffaf0'); });
    c.globalAlpha = 1;
  } else if (sp.dest) { words(c, `Flying to ${PLACE_NAME[sp.dest]}`, 180, 70, 16, '#fffaf0', '#02030a'); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(60, 430, 240, 8); c.fillStyle = '#ffd45c'; c.fillRect(60, 430, 240 * trip, 8); }
}

// ---- The map: land you have been near, coloured by kind, with home, the wonders you have found and the caves you have explored.
const BCOL = { ocean: '#1f5f9e', lake: '#3a8fd0', beach: '#e8d9a6', meadow: '#7fbf5a', plains: '#a8c860', forest: '#2f7a45', jungle: '#1f6a3a', savanna: '#c9b560', desert: '#e0c27a', tundra: '#e6eef2', mountains: '#8d8a84' };
const FT_PX = [10, 26, 70, 190];
const shadeCol = (col, h) => { const k = 0.82 + Math.min(0.3, h / 900), v = hex(col); return `rgb(${Math.min(255, v[0] * k) | 0},${Math.min(255, v[1] * k) | 0},${Math.min(255, v[2] * k) | 0})`; };
function star(c, x, y, r) { c.fillStyle = '#ffd23c'; c.strokeStyle = '#7a5a10'; c.lineWidth = 1.2; c.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.closePath(); c.fill(); c.stroke(); }
function drawMap(c, g) {
  const w = g.w, ft = g.mz, CELL = g.planet ? 100 : 400, EX = g.planet ? (g.pex[g.planet] ??= new Set()) : g.explored, cx = 180, cy = 255, half = 165, X = wx => cx + (wx - g.mcx) / ft, Y = wz => cy - (wz - g.mcz) / ft;
  c.fillStyle = 'rgba(8,12,24,.88)'; c.fillRect(0, 0, W, H);
  words(c, 'MAP', 180, 62, 24, '#fffaf0', '#1d1b16'); words(c, g.planet ? PLACE_NAME[g.planet].replace('the ', '').toUpperCase() + ' MAP' : `${g.wonders.size} of ${w.wonders.length} wonders found`, 180, 84, 12, '#ffe9a0', '#1d1b16');
  c.save(); c.beginPath(); c.rect(cx - half, cy - half, half * 2, half * 2); c.clip(); c.fillStyle = '#0f1626'; c.fillRect(cx - half, cy - half, half * 2, half * 2);
  const mk = g.mkey; if (!g.mapList || !mk || Math.abs(mk.ft - ft) > ft * 0.12 || Math.hypot(mk.x - g.mcx, mk.z - g.mcz) > half * ft * 0.5) {
    g.mkey = { ft, x: g.mcx, z: g.mcz }; g.mapList = []; const span = half * ft * 2 + CELL;
    for (const k of EX) { const i = Math.floor(k / 100000) - 50000, j = (k % 100000) - 50000, x = (i + 0.5) * CELL, z = (j + 0.5) * CELL; if (Math.abs(x - g.mcx) > span || Math.abs(z - g.mcz) > span) continue; const h = w.heightR(x, z); if (g.planet) { const gc = w.groundColor(x, z, h, 0.1); g.mapList.push([i * CELL, j * CELL, shadeCol(`#${gc.map(v => Math.max(0, Math.min(255, v | 0)).toString(16).padStart(2, '0')).join('')}`, h * 0.4)]); continue; } const b = w.biomeAt(x, z, h); g.mapList.push([i * CELL, j * CELL, h > 0 && b !== 'ocean' && b !== 'lake' ? shadeCol(BCOL[b] ?? '#7fbf5a', h) : BCOL[b] ?? '#1f5f9e']); }
  }
  const sz = Math.max(1.5, CELL / ft) + 0.6; for (const [x, z, col] of g.mapList) { c.fillStyle = col; c.fillRect(X(x), Y(z + CELL), sz, sz); }
  if (g.planet) for (const v of g.veh) { const vx = X(v.x), vy = Y(v.z); c.fillStyle = '#ffd45c'; c.fillRect(vx - 3, vy - 3, 6, 6); }
  c.strokeStyle = 'rgba(255,255,255,.07)'; c.lineWidth = 1; for (let k = -3; k <= 3; k++) { c.beginPath(); c.moveTo(cx + k * 55, cy - half); c.lineTo(cx + k * 55, cy + half); c.moveTo(cx - half, cy + k * 55); c.lineTo(cx + half, cy + k * 55); c.stroke(); }
  { const hx = X(g.homeP.x), hy = Y(g.homeP.z); poly(c, '#fffaf0', [[hx - 6, hy + 5], [hx + 6, hy + 5], [hx + 6, hy - 1], [hx, hy - 7], [hx - 6, hy - 1]]); }
  { const done = new Set(), PAL = ['#ff8ae8', '#7fe0ff', '#9dff9a', '#ffd77a', '#ff9a6a', '#b9a0ff'];
    for (const key of g.cavesSeen) {
      const m = /^c(-?\d+)_(-?\d+)$/.exec(key), cv = m && w.caveIn(+m[1], +m[2]); if (!cv) continue;
      const known = g.through.has(cv.pairKey), pi = [...cv.pairKey].reduce((n, ch) => n + ch.charCodeAt(0), 0) % PAL.length, col = known ? PAL[pi] : '#ffe9a0';
      const ends = known ? [[cv.mx, cv.mz], [cv.other.mx, cv.other.mz]] : [[cv.mx, cv.mz]];
      if (known && !done.has(cv.pairKey)) { done.add(cv.pairKey); c.strokeStyle = col; c.globalAlpha = 0.7; c.lineWidth = 1.5; c.setLineDash([5, 5]); c.beginPath(); c.moveTo(X(ends[0][0]), Y(ends[0][1])); c.lineTo(X(ends[1][0]), Y(ends[1][1])); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; }
      if (known && done.has('d' + cv.pairKey)) continue; if (known) done.add('d' + cv.pairKey);
      for (const [ex, ez] of ends) { const sx = X(ex), sy = Y(ez); c.fillStyle = '#1d1b16'; c.beginPath(); c.arc(sx, sy, 6, 0, 7); c.fill(); c.strokeStyle = col; c.lineWidth = 2.2; c.stroke(); if (known) { c.fillStyle = col; c.beginPath(); c.arc(sx, sy, 2.4, 0, 7); c.fill(); } else words(c, '?', sx, sy + 4, 9, '#ffe9a0'); }
    } }
  for (const wd of w.wonders) { if (!g.wonders.has(wd.id)) continue; const sx = X(wd.x), sy = Y(wd.z); if (sx < cx - half - 40 || sx > cx + half + 40 || sy < cy - half - 20 || sy > cy + half + 20) continue; star(c, sx, sy, 8); words(c, wd.name, Math.min(cx + half - 40, Math.max(cx - half + 40, sx)), sy + 18, 9, '#ffe9a0', '#1d1b16'); }
  { const px = X(g.x), py = Y(g.z), a = g.yaw; poly(c, '#ff5a3c', [[px + Math.sin(a) * 9, py - Math.cos(a) * 9], [px + Math.sin(a + 2.5) * 7, py - Math.cos(a + 2.5) * 7], [px + Math.sin(a - 2.5) * 7, py - Math.cos(a - 2.5) * 7]]); }
  words(c, 'N', cx, cy - half + 14, 13, '#ff6a4a', '#0f1626');
  if (g.probe) { const px = X(g.probe.x), py = Y(g.probe.z); c.strokeStyle = '#ffffff'; c.lineWidth = 1.6; c.beginPath(); c.arc(px, py, 7, 0, 7); c.moveTo(px - 11, py); c.lineTo(px + 11, py); c.moveTo(px, py - 11); c.lineTo(px, py + 11); c.stroke(); }
  c.restore(); c.strokeStyle = '#fffaf0'; c.lineWidth = 2.5; c.strokeRect(cx - half, cy - half, half * 2, half * 2);
  { const bx = W - 30 - SAFE.r, by = 30; c.fillStyle = '#26324a'; c.beginPath(); c.arc(bx, by, 20, 0, 7); c.fill(); c.strokeStyle = '#fffaf0'; c.lineWidth = 2; c.stroke(); c.beginPath(); c.moveTo(bx - 7, by - 7); c.lineTo(bx + 7, by + 7); c.moveTo(bx + 7, by - 7); c.lineTo(bx - 7, by + 7); c.lineWidth = 3; c.stroke(); }

  words(c, `${(half * 2 * ft / 5280).toFixed(1)} mi across`, 180, 446, 11, '#cfe0ff'); words(c, g.probe ? `That spot: ${g.probe.ft < 0 ? `${Math.round(-g.probe.ft).toLocaleString('en-US')} ft under water` : `${Math.round(g.probe.ft).toLocaleString('en-US')} ft elevation`}` : `You are at ${Math.round(g.y).toLocaleString('en-US')} ft elevation`, 180, 478, 13, '#ffe9a0', '#1d1b16'); words(c, 'Drag to move \u00b7 pinch to zoom \u00b7 tap a spot', 180, 498, 11, '#fffaf0', '#1d1b16');
}
function sleepZ(c, g, a) {
  const base = a.y + heightOf(a.kind) * 0.55;
  for (let i = 0; i < 3; i++) {
    const u = (g.now * 0.55 + i / 3) % 1, p = project(a.x + Math.sin(u * 5 + i) * 1.2, base + u * 11, a.z); if (!p || p[2] > 420) continue;
    c.globalAlpha = Math.min(1, u * 5) * (1 - u) * 1.1; words(c, i % 2 ? 'Z' : 'z', p[0] + u * 6, p[1], Math.max(8, (9 + u * 10) * 130 / p[2] * 0.8), '#ffffff', 'rgba(40,50,90,.9)');
  }
  c.globalAlpha = 1;
}
function drawAnimal(c, g, a) {
  if (a.fly) { if (a.y - Math.max(g.w.height(a.x, a.z), 0) < 160) blob(c, a.x, Math.max(g.w.height(a.x, a.z), 0), a.z, 1.2, 0.12); drawParts(c, birdParts(a.kind, a.ph), { x: a.x, y: a.y, z: a.z, yaw: a.yaw, pitch: 0, roll: -a.w * 0.9 }); return; }
  blob(c, a.x, a.y, a.z, a.kind === 'giraffe' || a.kind === 'camel' ? 3 : a.kind === 'bear' || a.kind === 'polar' ? 3.2 : a.kind === 'squirrel' || a.kind === 'rabbit' ? 0.9 : 2.2, 0.22);
  drawParts(c, animalParts(a.kind, { ph: a.ph, mv: a.mv, graze: a.graze, slp: a.slp ?? 0, t: g.now, biome: a.biome }), { x: a.x, y: a.y, z: a.z, yaw: a.yaw, pitch: 0 });
  if ((a.slp ?? 0) > 0.55 && a.state === 'sleep') sleepZ(c, g, a);
}
function drawVehicle(c, g, v) {
  const P = VEH[v.type], bob = P.kind === 'water' ? g.w.waveAt(v.x, v.z, g.now) : 0;
  if (P.kind !== 'water') blob(c, v.x, v.y, v.z, P.rad * 1.4, 0.25);
  drawParts(c, vehicleParts(v.type, { color: v.color, spin: v.spin, t: g.now }), { x: v.x, y: v.y + bob, z: v.z, yaw: v.yaw, pitch: v.pitch, roll: v.roll });
}
function drawMiles(c, g) {
  const m = g.mode;
  if (m === 'foot') {
    if (!g.swim) { const gy = g.w.height(g.x, g.z), hi = g.y - gy; blob(c, g.x, hi > 1 ? gy : g.y, g.z, 3, hi > 1 ? Math.max(0.1, 0.3 - hi / 900) : 0.3); }
    const sp = clamp(g.speed / 17, 0, 1.25), air2 = !g.grounded && !g.swim;
    if (g.skydive && g.chuteK < 0.35) drawParts(c, skydiverParts(g.now), { x: g.x, y: g.y + 3.4, z: g.z, yaw: g.yaw, pitch: -Math.PI / 2 });
    else drawParts(c, boyParts({ ph: g.ph, sp, sprint: g.sprintK, air: air2 || g.skydive, swim: g.swim, t: g.now }), { x: g.x, y: g.y, z: g.z, yaw: g.yaw, pitch: 0 });
    if (g.skydive && g.chuteK > 0.04) drawParts(c, chuteParts(g.chuteK, g.now), { x: g.x, y: g.y, z: g.z, yaw: g.yaw, pitch: 0 });
    if (g.swim && g.speed > 1) { const p = project(g.x, 0.3, g.z); if (p) { c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(p[0], p[1], 40 * 330 / p[2] * 0.2 + 4, 12 * 330 / p[2] * 0.2 + 1.5, 0, 0, 7); c.stroke(); } }
    return;
  }
  const P = VEH[m], v = g.cur;
  if (!water(m) && !(P.kind === 'ground' && !['skate', 'scooter', 'bike', 'moto'].includes(m)) && (!air(m) || g.onGround || g.y < w_ground(g) + 80)) blob(c, g.x, air(m) && !g.onGround ? w_ground(g) : g.y, g.z, P.rad * 1.4, 0.25);
  // On a skateboard Miles kicks off the ground every few seconds, more often when he is slow.
  const per = g.speed < 14 ? 1.7 : 3.6, u = (g.now % per) / 0.95, push = m === 'skate' && g.speed > 1.5 && g.speed < 34 && u < 1 ? Math.sin(Math.PI * u) : 0;
  drawParts(c, vehicleParts(m, { color: v.color, spin: g.spin, steer: g.steerVis, ph: g.ph, prop: g.prop, rider: true, push, flame: m === 'rocket' ? (g.rk?.flame ?? 0) : 0, t: g.now }), { x: g.x, y: g.y + (m === 'boat' ? 0 : 0), z: g.z, yaw: g.yaw, pitch: g.pitch, roll: g.roll });
}
const w_ground = g => Math.max(g.w.height(g.x, g.z), 0);

function hud(c, g) {
  const t = g.now, ft = g.dist, soft = 'rgba(20,24,40,.55)';
  // Distance, the big number.
  c.textAlign = 'left'; c.font = '800 28px "Avenir Next", system-ui, sans-serif'; c.lineJoin = 'round'; c.strokeStyle = 'rgba(20,24,40,.7)'; c.lineWidth = 5; c.strokeText(fmt(ft), 14 + SAFE.l, 36); c.fillStyle = '#fffaf0'; c.fillText(fmt(ft), 14 + SAFE.l, 36);
  c.font = '700 12px "Avenir Next", system-ui, sans-serif'; const sub = `${g.inCave ? `Cave \u00b7 ${Math.max(0, Math.round(-g.y))} ft deep` : BIOME_NAME[g.curB]}  ·  ${g.mode === 'rocket' ? `${Math.round(g.y).toLocaleString('en-US')} ft up` : `${Math.round(g.speed * 0.682)} mph`}${g.wx > 0.3 ? (g.wType === 'snow' ? '  ·  Blizzard' : g.wType === 'sand' ? '  ·  Sandstorm' : g.wx > 0.7 ? '  ·  Thunderstorm' : '  ·  Rain') : ''}`; c.strokeText(sub, 15 + SAFE.l, 56); c.fillStyle = '#fffaf0'; c.fillText(sub, 15 + SAFE.l, 56);
  if (ft < 5280) { c.fillStyle = soft; c.fillRect(14 + SAFE.l, 64, 110, 6); c.fillStyle = '#ffd45c'; c.fillRect(14 + SAFE.l, 64, 110 * clamp(ft / 5280, 0, 1), 6); c.font = '700 10px "Avenir Next", system-ui, sans-serif'; c.fillStyle = '#fffaf0'; c.fillText('to the first mile', 14 + SAFE.l, 82); }
  // The way home.
  if (!g.inCave && !g.inSpace) {
  const hx = g.homeP.x - g.x, hz = g.homeP.z - g.z, hd = Math.hypot(hx, hz), a = Math.atan2(hx, hz) - cam.yaw, cx = W - 40 - SAFE.r, cy = 50, an = -cam.yaw; // north is straight ahead at the start (+z): up on the map
  c.fillStyle = soft; c.beginPath(); c.arc(cx, cy, 28, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1.5; c.stroke();
  for (let k = 1; k < 4; k++) { c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(cx + Math.sin(an + k * Math.PI / 2) * 22, cy - Math.cos(an + k * Math.PI / 2) * 22, 1.8, 0, 7); c.fill(); }
  poly(c, '#ffd45c', [[cx + Math.sin(a) * 14, cy - Math.cos(a) * 14], [cx + Math.sin(a + 2.5) * 8, cy - Math.cos(a + 2.5) * 8], [cx + Math.sin(a + Math.PI) * 3, cy - Math.cos(a + Math.PI) * 3], [cx + Math.sin(a - 2.5) * 8, cy - Math.cos(a - 2.5) * 8]]);
  words(c, 'N', cx + Math.sin(an) * 21, cy - Math.cos(an) * 21 + 4, 12, '#ff6a4a', 'rgba(20,24,40,.9)');
  words(c, `${g.planet ? 'rocket' : 'home'} ${fmt(hd)}`, cx, cy + 44, 10, '#fffaf0', 'rgba(20,24,40,.7)'); words(c, `${Math.round(g.y).toLocaleString('en-US')} ft elev`, cx, cy + 57, 10, '#cfe9ff', 'rgba(20,24,40,.7)'); words(c, 'tap: map', cx, cy + 69, 9, '#ffe9a0', 'rgba(20,24,40,.7)');
  } else if (g.inCave) words(c, 'Light at both ends: one way out leads somewhere new', 180, 118, 11, '#fff1c0', 'rgba(0,0,0,.8)');
  // End trip: hold to finish.
  c.fillStyle = soft; c.fillRect(END.x, END.y, END.w, END.h); c.fillStyle = '#e0604c'; c.fillRect(END.x, END.y, END.w * g.ending, END.h); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1.5; c.strokeRect(END.x, END.y, END.w, END.h); words(c, g.ending > 0 ? 'KEEP HOLDING' : 'HOLD: END TRIP', END.x + END.w / 2, END.y + 17, 10, '#fffaf0');
  if (!g.inSpace) {
  // The round button.
  const near = g.near(), foot = g.mode === 'foot', can = foot || (!air(g.mode) || g.onGround);
  const label = g.mode === 'rocket' && g.rk && g.rk.state !== 'count' ? 'HOLD ON' : g.skydive ? (g.chuteOpen ? (g.y - Math.max(g.w.height(g.x, g.z), 0) > 300 ? 'FREEFALL' : 'GLIDE') : 'CHUTE') : foot ? (near ? 'GET ON' : 'JUMP') : can ? 'GET OFF' : g.y - Math.max(g.w.height(g.x, g.z), 0) > 60 ? 'BAIL' : 'LAND';
  c.fillStyle = g.actId !== null ? 'rgba(255,212,92,.95)' : near ? 'rgba(255,212,92,.85)' : 'rgba(29,36,51,.6)'; c.beginPath(); c.arc(ACT.x, ACT.y, ACT.r, 0, 7); c.fill(); c.lineWidth = 3.5; c.strokeStyle = 'rgba(255,250,240,.9)'; c.stroke();
  words(c, label, ACT.x, ACT.y + 5, 14, g.actId !== null || near ? '#2a1a14' : '#fffaf0');
  // The pedals: GAS and BRAKE in a vehicle, SPRINT on foot (with a ring that empties as Miles tires).
  { const drv = g.mode !== 'foot', gasOn = g.gasId !== null || g.keys.has('KeyX');
    c.fillStyle = gasOn ? 'rgba(122,224,164,.96)' : drv ? 'rgba(31,122,74,.72)' : g.tired ? 'rgba(120,60,50,.7)' : 'rgba(31,95,158,.72)'; c.beginPath(); c.arc(GAS.x, GAS.y, GAS.r, 0, 7); c.fill(); c.lineWidth = 3.5; c.strokeStyle = 'rgba(255,250,240,.9)'; c.stroke();
    words(c, drv ? (air(g.mode) ? 'THROTTLE' : 'GAS') : 'SPRINT', GAS.x, GAS.y + 5, drv && air(g.mode) ? 12 : 16, gasOn ? '#12301f' : '#fffaf0');
    if (!drv) { c.lineWidth = 5; c.lineCap = 'round'; c.strokeStyle = 'rgba(20,24,40,.45)'; c.beginPath(); c.arc(GAS.x, GAS.y, GAS.r + 8, 0, 7); c.stroke(); c.strokeStyle = g.tired ? '#ff7a6a' : '#ffd45c'; c.beginPath(); c.arc(GAS.x, GAS.y, GAS.r + 8, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(g.stamina / 100, 0, 1)); c.stroke(); c.lineCap = 'butt'; }
    if (drv) { const on = g.brkId !== null || g.keys.has('KeyZ'); c.fillStyle = on ? 'rgba(255,140,120,.96)' : 'rgba(150,50,40,.72)'; c.beginPath(); c.arc(BRK.x, BRK.y, BRK.r, 0, 7); c.fill(); c.lineWidth = 3; c.strokeStyle = 'rgba(255,250,240,.9)'; c.stroke(); words(c, 'BRAKE', BRK.x, BRK.y + 4, 11, '#fffaf0'); } }
  // Take-off guide: a speed bar that fills as the plane rolls, and what to do next.
  if (air(g.mode) && g.onGround) {
    const P = VEH[g.mode], r = clamp(g.speed / P.rot, 0, 1), bx = W / 2 - 90, by = H - 150, ready = r >= 1, blink = 0.6 + 0.4 * Math.sin(t * 10);
    c.fillStyle = 'rgba(20,24,40,.6)'; c.fillRect(bx, by, 180, 12); c.fillStyle = ready ? '#7ae0a4' : '#ffd45c'; c.fillRect(bx, by, 180 * r, 12); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1.5; c.strokeRect(bx, by, 180, 12);
    c.globalAlpha = ready ? blink : 1; words(c, ready ? 'LIFT-OFF!' : g.gasId === null && g.speed < 6 ? 'HOLD THROTTLE (the big button) to take off' : 'Speeding up... keep holding THROTTLE', W / 2, by - 8, 15, ready ? '#7ae0a4' : '#fffaf0', 'rgba(20,24,40,.85)'); c.globalAlpha = 1;
    words(c, 'take-off speed', bx + 180 * 0.5, by + 26, 10, '#fffaf0', 'rgba(20,24,40,.7)');
  }
  // A marker over the nearest vehicle.
  if (foot) { let best = null, bd = 160; for (const v of g.veh) { const d = Math.hypot(v.x - g.x, v.z - g.z); if (d < bd) { bd = d; best = v; } } if (best) { const p = project(best.x, best.y + 11 + Math.sin(t * 4) * 1, best.z); if (p) { const k = clamp(1 - bd / 170, 0.3, 1); c.globalAlpha = k; poly(c, '#ffd45c', [[p[0] - 8, p[1] - 12], [p[0] + 8, p[1] - 12], [p[0], p[1]]]); words(c, VEH[best.type].name + (bd < 30 ? ': tap GET ON' : ''), p[0], p[1] - 18, 12, '#fffaf0', 'rgba(20,24,40,.75)'); c.globalAlpha = 1; } } }
  // The stick.
  if (g.stick) { const s = g.stick, k = Math.hypot(s.x - s.x0, s.y - s.y0), m = k > STICK ? STICK / k : 1; c.globalAlpha = 0.4; c.fillStyle = '#ffffff'; c.beginPath(); c.arc(s.x0, s.y0, STICK, 0, 7); c.fill(); c.globalAlpha = 0.9; c.fillStyle = '#1f5f9e'; c.beginPath(); c.arc(s.x0 + (s.x - s.x0) * m, s.y0 + (s.y - s.y0) * m, 19, 0, 7); c.fill(); c.globalAlpha = 1; }
  }
  // Messages: plain text on a soft dark card, wrapped to fit the screen.
  if (g.banner && t - g.bannerAt < 2.6) { const u = t - g.bannerAt; c.globalAlpha = clamp(Math.min(u * 4, (2.6 - u) * 2.5), 0, 1); notice(c, g.banner.text, 126 - Math.min(1, u * 3) * 6, 17, g.banner.color); c.globalAlpha = 1; }
  else if (t - g.hintAt < 1.8) { c.globalAlpha = clamp((1.8 - (t - g.hintAt)) * 2, 0, 1); notice(c, g.hint, 152, 15, '#ffd45c'); c.globalAlpha = 1; }
  else if (t < 9 && !g.stick) { c.globalAlpha = clamp(9 - t, 0, 1); notice(c, 'Drag the bottom half to run\nDrag the top half to look around\nHold SPRINT to go faster\nFind a vehicle, tap GET ON', H - 190, 14, '#ffffff'); c.globalAlpha = 1; }
  g.fx.draw(c, t);
}
