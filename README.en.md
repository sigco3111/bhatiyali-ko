# Bhatiyali (ভাটিয়ালি)

You are the river. Drag across the water to bend the current, bring lantern boats to the right ghat, and stitch a kantha quilt from the paths they take.

**Play it now: https://bhatiyali.pplx.app**

![Bhatiyali cover](docs/cover.png)

Built for the Ultimate AI Game Hackathon by Starfield Labs. It runs in any modern browser, on phone or desktop, with no install, no account and no build step.

## Run it

You need any static file server. With Python installed:

```sh
git clone https://github.com/mdsakib0090/bhatiyali.git
cd bhatiyali
python3 -m http.server 8080
```

Open http://localhost:8080. Opening `index.html` straight from disk will not work, because browsers block ES modules on `file://`.

```sh
npm test          # game rules, needs Node 18 or newer, no packages to install
npm run balance   # plays every level with no input and with the bot (a few minutes)
```

## Play it

| Action | Touch or mouse | Keyboard |
| --- | --- | --- |
| Bend the current | Drag on the water | Arrows or WASD, holding Space |
| Make an eddy | Draw a closed circle | Same |
| Pause, restart, mute | Pause button | P, R, M |

- Bring each boat to the ghat with the same sign. Losing three boats ends the level.
- Drawing uses the tide. Lift your finger and it returns.
- A boat that travels a full loop blooms a lotus, worth 150 extra on arrival.
- Quick deliveries in a row multiply the score, up to x5.
- After each level your boats' real paths are sewn into a kantha that you can save as an image.

There are seven rivers and an endless mode. All of them are open from the start.

## How AI was used

| Tool | Model | What it did |
| --- | --- | --- |
| Perplexity Computer | Claude Opus 5.6 | Proposed the concept, wrote all the code, tests and level data, designed the interface, ran the browser tests, and wrote this README and the presentation |

The entrant asked for an original game, and the AI agent planned and built it. No image, music or voice generator was used: every picture is drawn by code in `src/stitch.js`, `src/render.js` and `src/quilt.js`, and every sound is synthesised by `src/audio.js`.

Steps where testing changed the design:

- The first version asked players to steer a boat round by hand to bloom a lotus. Simulated finger circles mostly failed, so drawing a closed circle now makes an eddy that spins the boat. A test covers twelve sizes, speeds and directions.
- A bot (`src/bot.js`) that can only draw strokes, like a player, plays every level. It showed that each of the seven rivers can be won and that doing nothing loses all of them.

The gameplay video is played by that bot.

## How it works

```
index.html, style.css   screens and layout
src/config.js           every tuning number
src/levels.js           levels as plain data
src/fluid.js            the water: advection and pressure projection on a 128 x 72 grid
src/terrain.js          banks and islands as distance fields
src/sim.js              rules: boats, loops, eddies, ferry, storm, scoring
src/bot.js              the river spirit that plays by itself
src/render.js           draws the game as embroidery
src/stitch.js           stitches, signs and motifs
src/quilt.js            turns a finished run into a kantha
src/audio.js            plucked string, drone, drum, flute and effects
src/main.js             input, screens and the fixed 60 Hz loop
tests/, tools/          rule tests, balance runs, video recorder
```

- The rules never touch the canvas, page or audio, so the same code runs in Node for tests. A seed and the same strokes always give the same run.
- The river is split into a fixed current solved once around the islands and a live layer that holds only what the player drew. That keeps the solver light enough for phones.
- The dashes on the water are not decoration. Each one is carried by the simulated velocity, so what you see is what pushes the boats.
- The world is always 1600 x 900. Portrait screens swap the axes, so the river runs down the phone with the same rules.
- On slow devices the renderer lowers stitch count and resolution by itself.

## Credits and earlier work

- Fonts: Atma and Hind Siliguri, both under the SIL Open Font License (see `fonts/`). No other third-party code or assets are used.
- Nakshi kantha is the stitched quilt tradition of Bangladesh and wider Bengal ([UNESCO archive video](https://ich.unesco.org/en/video/53342)). Bhatiyali is a boatmen's song tradition. The tune in the game is generated live and quotes no existing song.
- Moving boats with drawn currents has been done before, notably in [Push Back](https://playwanderer.online/game-reviews/push-back) (js13kGames 2019), where one stranded boat is guided home. Bhatiyali was made independently and adds sorting several boats at once, drawn eddies, loop scoring, ferries and storms, and the quilt.

## Licence

Code is under the MIT licence.
