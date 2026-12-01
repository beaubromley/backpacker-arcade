# Backpacker Arcade

A low-poly browser arcade: **27 games** with levels, stars, saved high scores, and upgrade shops for the bigger ones.
Family friendly, made for ages 10 and up, no sign-up, no ads, no accounts. It is a plain static site (HTML, CSS and ES modules),
so it runs on a phone, a laptop, or any static host.

Everything is drawn in code with flat low-poly facets (no image files for the games) and every sound is synthesized, so there is nothing to download.

## The games

| Game | Type | What it is |
| --- | --- | --- |
| Touchdown Drive | Sports | Retro top-down football: read the defense, throw to an open receiver, steer the run |
| Flip Zone | Sports, upgrades | Trampoline: bend and release for height, tuck into backflips, stick a centred landing; spend gems on springier legs and a faster spin |
| Strike Zone | Sports | Ten-frame bowling with real scoring |
| Penalty Kicks | Sports | Flick the ball past a keeper who sometimes reads you |
| Home Run Derby | Sports | Timing baseball: read the pitch, swing as it arrives, string home runs together |
| Puck Duel | Sports | Air hockey against an AI that gets better each level |
| Putt Party | Sports | Nine mini golf holes with sand, water, bumpers and windmills |
| Monster Smash | Action, upgrades | A 3D stadium monster truck driven from behind: crush cars, hit ramps, land flips, rolls and spins |
| Rex Run | Action, upgrades | A dinosaur outruns a wall of doom: jump, duck, dodge meteors, grab eggs |
| Sky Glider | Action, upgrades | A 3D propeller plane over ten big city maps (Rio, Paris, New York, Cairo, London, Tokyo, Sydney, Rome, Agra, San Francisco): steer with a stick, fly the rings past the landmarks, grab coins |
| Dino Dinner | Action | Top-down eat-or-be-eaten: gobble smaller dinos to grow, run from bigger ones |
| Sky Hopper | Action | Bounce up a mountain of ledges, springs and cranky bats |
| Lily Leap | Action | A frog crosses traffic and a river to fill the lily pads |
| Dodge Arena | Action | Survive a ring of incoming dodgeballs |
| Snip Shop | Skill | A salon with scissors, clippers, brush, dryer, curlers, sprayer and dye |
| Polish Parlor | Skill | A nail salon, one nail at a time: file, brush on polish, hold the lamp, drag gems, buff to a shine |
| Cupcake Cafe | Skill | A cupcake line: hold the right spout as each cupcake passes under it, two thumbs at once |
| Miles | Explore, garage | One endless 3D world with nowhere to be. A running total of miles is saved between trips. Home has a parking bay for every vehicle (18): each shows a ? until Miles has driven that vehicle out in the world, then it can be bought with gems and waits in its bay. Rocky cave mouths in hillsides lead to dark caves with glowing crystals, bats and a treasure chest. Animals live in every biome (deer, bears, squirrels, zebras, camels, goats, polar bears, foxes and more, plus flocks of birds) and go in a notebook when spotted. Rain, wind and thunder have sound | Nine wonders of the world are hidden a few miles out (Great Pyramid of Giza and Chichen Itza, which can be climbed, the Colosseum, Taj Mahal, Christ the Redeemer, Petra, Machu Picchu, the Great Wall of China and the Grand Canyon). A map fills in as you travel (tap the compass or press M). Animals bumped fall asleep (zZz) and caves run deep underground. A rocket ship (on the launch pad near home, or buy it) blasts straight up to space, where you fly to the space station, the Moon or Mars in a space suit, and drive a lunar rover or Curiosity and Perseverance on the way.
| Bullseye | Skill | Archery with wind, sway and a breath meter |
| Claw Grab | Skill | A claw machine where big prizes slip |
| Deep Sea Haul | Skill | Fish from a boat, avoid jellyfish and sharks |
| Catapult Crush | Skill | Slingshot boulders into towers and pop the grumbles |
| Block Bash | Puzzle | Brick breaker with power-ups |
| Bubble Burst | Puzzle | Bubble shooter with wall bounces and dropping clusters |
| Lamp Lights | Puzzle | Lights-out boards, solved optimally by the game to score your taps |
| Circuit Jam | Rhythm | A robot band: drums, bass, guitar, vocals or the whole band, with songs written and played by synth code |
| Campfire Beats | Rhythm | Call and response: the guide drums a pattern around the fire, you drum it back in time |

Every game has several levels. Earn a star on a level to unlock the next. Scores, stars, gems and upgrades are saved in the browser (`localStorage`) on that device.
Gems earned in any game buy upgrades in Monster Smash, Rex Run and Sky Glider.

## Run it

```sh
npm start          # serves the folder at http://localhost:8080
```

There is no build step. Open `http://localhost:8080/?unlock` to open every level while testing.

## Tests

```sh
npm test               # headless: every level of every game runs with random input and scripted draws, checks nothing throws or goes NaN
npm run test:browser   # real browser (Playwright): home page, each game through the 3-2-1, play, pause, quit, results, saved scores
node tests/browser.mjs --shots   # also saves a screenshot of every game into ./shots
```

The `tests/*bot.mjs` files are autopilots for the games with real physics or search (truck, dino, plane, football, trampoline, golf and more).
They were used to check that every level can be finished and to set the star thresholds. Run one with `node tests/monsterbot.mjs`, for example.

## How it is put together

```
index.html            page shell
css/style.css         the printed-card look: cream paper, ink outlines, bold condensed headings
js/main.js            home page, game pages, level select, upgrade shops, 3-2-1, results, routing (#/g/<id>)
js/engine.js          runs one level: fixed 120 Hz steps, touch/mouse/keyboard (multi-touch), pause, end of round
js/kit.js             board size (520 tall, 360-760 wide), seeded random, small math, the common game base
js/lowpoly.js         the drawing kit: facet-lit gems, blocks, round-capped beams and limbs, skies, ridges, effects
js/mesh.js            a tiny software 3D renderer (used by Monster Smash): chase camera, clipping, depth sorting
js/count.js           the full-screen 3, 2, 1, GO
js/sound.js           synthesized effects
js/store.js           saved scores, stars, gems, upgrades, settings
js/games/*.js         one file per game; js/games/index.js lists them
```

### Adding a game

Create `js/games/mygame.js` that exports a definition, and add it to the list in `js/games/index.js`:

```js
export default {
  id: 'mygame', title: 'My Game', tag: 'Skill', color: '#c8412b',
  blurb: 'One line for the card.', how: 'How to play, for the 3-2-1 screen.', keys: 'Keyboard hint.',
  levels: [{ name: 'Level one', seconds: 45, stars: [100, 250, 400] }],   // stars: score needed for 1, 2, 3
  upgrades: [{ id: 'power', name: 'Power', desc: '...', max: 5, cost: l => 30 + l * 30 }],   // optional shop
  make(level, rand, up) {                      // rand is a seeded random(); up holds bought upgrade levels
    return base({ update(dt, t) {}, draw(c) {}, down(x, y, id) {}, move(x, y) {}, up(x, y, from, id) {}, key(code, on) {} });
  },
};
```

A game is plain logic plus a `draw(c)` on a 360 x 520 board. Set `this.finished` (via `this.end(win)`) to end early, ask for sounds with `this.sfx('name')`,
show messages with `this.say('text')` or `this.gain(points, 'text')`, and set `this.gems` in `lock()` to pay out gems. The headless test will pick the new game up automatically.

### Board width

The board is always 520 tall. Its width is 360 on a phone held upright and up to 760 on a landscape iPad (`W` in `js/kit.js` is a live binding the engine sets before each game). A game with `wide: true` lays itself out for whatever `W` is (centre things on `W / 2`, anchor controls to `W - n`, scale crowd counts by `W / 360`). A game without it stays 360 wide in the middle of the screen: the engine stretches its edges out to the sides and draws score and how-to-play cards there (`sideCards` in `js/engine.js`). Tests run every wide game at widths 360, 520 and 760.

## Deploying

It is just files. Vercel, Netlify, Cloudflare Pages and GitHub Pages all work with no configuration: point them at the repository root.
On a phone, "Add to Home Screen" installs it as a full-screen app that works offline after the first visit (`manifest.webmanifest` and `sw.js`).

## Ideas for later

Global leaderboards (needs a small backend), daily challenges using a date seed, more levels, ghost replays, and gamepad support.
