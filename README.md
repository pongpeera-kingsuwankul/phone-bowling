# 🎳 Phone Bowling

3D bowling in your PC browser. Your phone is the controller: swing your arm and let go to release the ball.

## What you need

- **Node.js 18 or newer**: https://nodejs.org
- **cloudflared** (free, no account needed). Phones only share motion sensors with `https://` pages, and this gives you an https link.
  - Windows: `winget install --id Cloudflare.cloudflared`
  - Mac: `brew install cloudflared`
  - Other: https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/
- Internet access (the game loads three.js and the Rapier physics engine from a CDN)

## Run it

1. Unzip the folder, open a terminal in it, and install once:
   ```
   npm install
   ```
2. Start the game server:
   ```
   npm start
   ```
3. In a **second** terminal, start the HTTPS tunnel:
   ```
   cloudflared tunnel --url http://localhost:3000
   ```
   It prints an address like `https://something-random.trycloudflare.com`.
4. Open **that https address** in the browser on your PC. This is the game screen. Press F11 for fullscreen.
5. Scan the QR code on screen with your phone, type your name, tap **Next** (and **Allow** motion access on iPhone).
6. Pick your bowler (Michelle, Vanguard, Mr. Dapper, Crash or Dot) and tap **Let's bowl!**. Tap 👤 later to switch. Several players can pick the same character; the cards show who picked whom.

Every friend who scans the QR code joins as another player and takes turns. Players waiting for their turn stand next to the lane.

## Setup screen

The game opens on a setup screen with the QR code, the list of players, and the rules for everyone:

- **Mode**: Party (power-ups) or Classic.
- **Swing check**: Easy (any swing counts), Normal (needs an arm swing) or Hard (full, smooth swings only).

Choose with the mouse on the PC, or let the **first phone that joined (the host)** pick and press **Start game**. After a game ends it returns here, so you can change the rules for the next one.

## Computer players

Add bots on the setup screen (**🤖 Easy / Medium / Hard**, on the PC or the host's phone; ✕ removes one). They take turns like anyone else: they "think", slide their aim over, grip and throw, through the same release-error system as human players, so none of them is perfect.

| Bot | How it plays | Average score* |
|---|---|---|
| 🤖 Easy | Hand-written rules, shaky swing | 129 |
| 🤖 Medium | Strike line **learned** in a simulator, simple spare rule, medium-steady swing | 185 |
| 🤖 Hard | Strike line **learned**, smart spare rule, steady swing, calm under pressure | 228 |

\*Over 100 simulated games each. The strike lines were learned with the cross-entropy method in a headless copy of the game's physics, starting from a deliberately bad guess (2–8% strikes) and reaching 45–61% strikes. Method, all numbers and their limits: `tools/sim/RESULTS.md`.

In party mode, Easy uses power-ups at random, Medium saves its own for a full rack, and Hard also only attacks when it's behind.

## Sound

Sound effects play on the game screen. Browsers only allow sound after someone clicks or presses a key on that page, so click once (or press **🔈 Click for sound** at the bottom left). The same button mutes and unmutes.

## How to throw

1. Put a wrist strap on the phone, or hold it very tight.
2. **Aim by tilting the phone** left or right (hold it roughly flat, like a TV remote). Your bowler and the yellow aim line slide across the lane. The aim locks as soon as your thumb is on the pad. If you'd rather aim by hand, touch the slider or the ◀ ▶ buttons; that switches tilt aiming off (turn it back on in Settings).
3. Put your thumb on the big **HOLD** pad and keep it there.
4. Swing your arm back and then forward like a real bowl, and **lift your thumb** at the release point.
   - **Faster swing = faster ball**, but only with a real arm swing. Power needs a backswing and a long forward swing (about 100° or more over a few tenths of a second). A quick wrist flick gives a slow, wobbly ball.
   - **Smooth swings go where you aimed.** Jerky swings, wrist flicks and flat-out power add random drift, so the most power isn't always best.
   - After each throw the phone shows a **swing grade** with a tip ("Smooth swing!", "No backswing", "Too short", "Jerky swing", "Full power").
   - **Hook (curve)**: pick how you want to control it in the phone's **Settings → Hook control**:
     - **Twist your wrist** (default): roll your wrist like turning a doorknob as you let go (the follow-through counts too). Anticlockwise curves left, clockwise curves right. Works however you hold the phone.
     - **Tilt the phone**: after putting your thumb on the pad, tilt the phone and keep it tilted through the swing.
     - **Slide your thumb**: slide your thumb left or right on the pad while holding; the pad shows which way it will curve.
   - The swing check on the setup screen also sets how much it takes: Easy needs only a small turn or slide. After each throw the phone shows how much twist (or slide) it measured.
   - If it curves the wrong way, tick **Invert hook direction** in Settings.
   - **Swinging slightly across your body** steers the ball a little to that side. It's subtle on purpose. If it steers the wrong way, tick **Invert swing steering**, or switch it off with **Swing steers the ball**.
   - If every throw is too slow or too fast, change **Swing sensitivity** in Settings. The live readout there shows what the phone is measuring.

Your bowler swings back as soon as your thumb is on the pad and releases the ball when you let go. They cheer on strikes, spares and good rolls, and hang their head after a gutter ball or a miss.

## Party mode (power-ups)

Pick **Party** or **Classic** (no items) on the setup screen.

- A spinning **?** box floats somewhere on the lane. Roll your ball through it to get a random item. You can hold one item at a time.
- Your phone shows the item. Tap **USE** (for your own throw) or **SEND** (to hit the next player) while it's your turn.
- **Catch-up luck:** players who are behind get the strong items more often; the leader mostly gets the weak ones.

| Item | What it does |
|---|---|
| 🔥 Fireball | Your ball is four times heavier and on fire. Pins go flying |
| 🎳 Giant Ball | Your ball is twice as big for this throw |
| 💣 Bomb | Your ball explodes when it reaches the pins |
| 🛡️ Bumpers | Gutter guards for this throw |
| 🧲 Magnet | Your ball is pulled toward the strike pocket |
| 🛢️ Oil Slick | Attack: an oil patch on the next player's lane makes their ball skid sideways |
| 🌫️ Fog | Attack: the next player can barely see the pins |
| 🐢 Heavy Pins | Attack: the next player's pins are very hard to knock over |

Attacks show as ⚠️ on the scoreboard, and the target's phone warns them what's coming.

## Keyboard (for testing without a phone)

| Key | Action |
|---|---|
| Hold **Space** | Charge power (the bar goes up and down), release to throw |
| **← / →** | Aim |
| **A / D** | Hook left / right |
| **U** | Use the current player's item |
| **I** | (testing) Give the current player a random item |
| **M**, **1/2/3**, **Enter** | On the setup screen: switch mode, pick the swing check, start |
| **C** | Switch the current player's character |
| **N** | Back to the setup screen |
| **Q** | Show/hide QR code |

## Project layout

```
server.js          Web server + WebSocket relay between phones and the game
public/game.html   The game: three.js graphics, turns, scoreboard
public/physics.js  Rapier physics: lane, ball, pin shapes and weights
public/lane.js     Lane rules shared with the simulator: sizes, launch, hook, gutter, scoring a roll
public/bots.js     Computer players (Easy rules; Medium/Hard use the learned values in bot-brain.js)
public/sound.js    Synthesised sound effects
public/phone.html  The phone controller: reads the gyroscope, detects the throw
public/scoring.js  Ten-pin scoring rules (strikes, spares, 10th frame)
public/characters.js  Bowler roster, pixel textures, throw and reaction animations
public/powerups.js Party mode: item boxes, power-ups, catch-up luck
public/assets/     Character models + portraits (roster/) and alley textures (textures/)
tools/sim/         Headless simulator (the game's physics in Node): bot training, evaluation, results
```

## Credits

- Michelle, Vanguard, Crash and Dot (the X Bot and Y Bot mannequins, repainted): **Adobe Mixamo** (mixamo.com), taken from the three.js examples. Mixamo characters are free to use in games, but don't share the model files on their own.
- Mr. Dapper: a **Ready Player Me** avatar from the three.js examples. Fine for a personal project; check Ready Player Me's terms before selling the game.
- Leo, Kai, Rio, Spike, Mr. Grant, Bo, The King, Cosmo, Ava, Rosa, Roxy, Ms. Vale, Jo, Hazel and Nova: **Quaternius** "Ultimate Modular Men" and "Ultimate Modular Women" (quaternius.com), CC0 licence (public domain: free to use and sell, no credit required). Licence file in `public/assets/roster/q/`.
- Wall and ceiling textures ("Retro Textures Liminal"): **Kenney** (www.kenney.nl), CC0 licence.

**Not included in this repository:** Michelle, Vanguard (Soldier), Crash (X Bot), Dot (Y Bot) and Mr. Dapper, because their model files can't be shared publicly (Mixamo / Ready Player Me terms). The game skips any character whose file is missing, so it runs with the 15 CC0 characters out of the box. If you have those `.glb` files, put them in `public/assets/roster/` (with their pictures `michelle.png`, `vanguard.png`, `crash.png`, `dot.png`, `dapper.png`) and they appear automatically.

**For a public web release** (itch.io etc.), use only the CC0 characters (Quaternius) and textures (Kenney): in a browser game anyone can download the model files, which Mixamo doesn't allow, and Mr. Dapper's terms are unclear. Remove the Mixamo and Ready Player Me lines from `ROSTER` in both `characters.js` and `phone.html`.

## Adding more characters

1. On mixamo.com, download a character as **glTF/GLB**, or as FBX and convert it to .glb (for example with Blender: File → Import FBX → Export glTF Binary).
2. Put the .glb in `public/assets/roster/`.
3. Add a line to `ROSTER` in `public/characters.js` (id, name, file, height in metres, colour) and to `ROSTER` in `public/phone.html` (id, name).
4. Add a portrait image `public/assets/roster/<id>.png` (about 300×360, transparent background).

**Quaternius characters** (CC0) from the "Ultimate Modular" packs: run `tools/convert-quaternius.mjs` on their glTF folder (it renames the main bones to the Mixamo names and keeps only the Idle and Wave animations), then add a line with `own: true` so the character uses its own Idle and Wave.

Any Mixamo character works: they all share the same skeleton, so the animations fit automatically. If a character comes out twisted or with its arms in the air, add `worldRetarget: true` to its line in `ROSTER` (the mannequins need this).

## Tuning ideas

- **Throw speed range**: `launchBall()` in `game.html` (`4 + power * 6` m/s).
- **How much hook**: `HOOK_ACC` at the top of `game.html` (how strongly the ball curves) and `HOOK` in `phone.html` (how much twist, tilt or slide gives a full hook).
- **Tilt range for aiming**: `TILT_RANGE` in `phone.html` (degrees of tilt for full left/right).
- **How much the swing direction steers**: `MAX_ANGLE` in `game.html`.
- **How the swing is measured**: `analyzeSwing()` and `release()` in `phone.html` (top speed, forward arc, swing time, backswing, smoothness).
- **How far off line bad swings go**: `releaseError()` in `game.html`.
- **Power-ups**: `ITEMS` in `powerups.js` (names, descriptions, strength tier); the catch-up odds are in `rollItem()`.
- **Pin behaviour**: the `ContactMaterial` friction/restitution values in `game.html`.
- **Throw animation poses**: `POSES` in `characters.js`.
- **Pixel size of the character textures**: `TEX_SIZE` in `characters.js` (smaller = chunkier pixels).

## Troubleshooting

- **Phone says "not on HTTPS" or nothing happens when you swing**: open the `https://...trycloudflare.com` address, not `localhost` or a `192.168...` address.
- **The QR code points to localhost**: you opened the game on `localhost`. Open the cloudflared https address on the PC instead.
- **iPhone never asked for motion permission**: close the tab completely and open the link again.
- **The tunnel address changes** every time you restart cloudflared. Just rescan the new QR code.
