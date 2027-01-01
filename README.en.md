# Clever King

[繁體中文](README.md) | **English**

![Clever King main menu](screenshot.png)

A 3D game of five in a row (Gomoku). Open `index.html` directly in a browser to play; no server is needed, and single-player works offline. When sharing or uploading the game, keep `index.html` together with `assets/`, which holds the background music.

- Rules: 15×15 board. Five or more in a row wins, with no forbidden moves.
- `src/engine.js`: AI and game review; `core.js`: camera and rendering; `world.js`: scene and characters; `stones.js`: stones and particle system; `events.js`: special effects for each stone pattern; `logo.js`: cast-gold lettering (shared by the Chinese and English logos); `cursors.js`: cursors; `i18n.js`: Chinese–English text; `post.js`: AO and cinematic post-processing; `main.js`: page flow.
- After making changes, run `npm install && npm run build` to regenerate `index.html`.
- `npm test` runs the engine tests and matches between difficulty levels; add `[games] [high-mid]` to run them separately.
- If new UI text uses characters missing from the title font, rebuild `assets/lubri-subset.woff2` (WD XL Lubrifont TC, OFL license).
- Post-processing strength: `cinema.u.ca` in `src/core.js` (chromatic aberration); `vg` (vignette), `gr` (grain) and `s/12.*12.` (AO) in `src/post.js`.

## Intro and motion

The loading screen and each transition last about 2 seconds (`until(2000)` and the `hold` inside `go()` in `src/main.js`). Tap during loading to skip. UI animations are grouped in the motion section (marked 「動態」) of `src/style.css` and turn off automatically when the system's "Reduce motion" setting is on.

## Languages

Text is keyed by the original Chinese, with English translations in `src/i18n.js`. The default follows the browser language, and you can switch at the top right of the menu.

## Tutorial

The lessons are in `src/lessons.js`. `npm test` verifies the solution to each one.

## Two players

- Choose "Two players" in the menu. One player creates a room and the other enters the 5-character room code. Onyx (black) goes first and Pearl (white) second; sides swap on a rematch.
- `src/net.js` connects through PeerJS. The official public server only handles pairing; moves are sent directly between the two devices, so each player can learn the other's IP address.
- After a disconnect or page refresh, players automatically return to the same game and resync if they are back within 60 seconds.
- When the game is hosted on a website, "Copy invite link" creates a URL ending in `#r=<room code>`.
- The background music is `assets/Cutie-Patootie.mp3` (Music by Eric Matyas, www.soundimage.org). The license requires attribution, which appears in the "About" panel; please do not remove it. To change the track, edit the filename in `src/audio.js` and rebuild; `VOL` adjusts the volume for each page.
