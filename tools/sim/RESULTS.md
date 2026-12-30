# Bot results (measured in the simulator)

Measured on 25 December 2026 with the files in this folder. Raw numbers are in `out/`.

## How it works
- **The simulator** (`sim.mjs`) runs the game's own physics (`public/physics.js`, Rapier) and lane rules (`public/lane.js`: launch, hook, gutter, release error, when to score, what counts as standing) in Node, without graphics. A throw takes about 0.34 s of CPU time on this 2-core cloud machine (it simulates up to ~7 s of game time at 240 steps a second).
- **The bots** (`public/bots.js`) are the same code in the game and in the simulator. Every bot throws through the same release-error system as human players; its "smoothness" plays the part of swing quality (Easy 0.20, Medium 0.55, Hard 0.90), so none is perfect.
- **Training** (`train.mjs`): the cross-entropy method searches aim, power and hook. Each round samples 20 throws around the current guess, scores each over 4 rolls with the bot's own release error (pins + 3 for a strike), keeps the best 5 and moves the guess towards them; 8 rounds. Training starts from a deliberately bad guess (aimed far left, weak, no hook).
- **Spares** were trained the same way (single pins and common leaves), then checked against the plain aiming rule on 16 fresh rolls each (`build-brain.mjs`). A learned spare throw is only used if it does strictly better.

## Results

### Learning the strike line (150 fresh first balls each, the bot's own release error)
| Bot | Bad starting guess | Learned from it |
|---|---|---|
| Medium | 8% strikes, 6.1 pins | **45% strikes, 8.7 pins** |
| Hard | 2% strikes, 6.5 pins | **61% strikes, 9.4 pins** |

Average round score during training (pins + 3 per strike, 20 throws × 4 rolls per round):
- Hard: 2.8 → 7.1 → 9.0 → 10.4 → 10.3 → 10.2 → 10.2 → 11.2
- Medium: 4.6 → 5.4 → 7.2 → 9.2 → 7.1 → 11.4 → 8.8 → 9.9 (noisier: shakier bot)

Hard found a hook line on its own: start well left, throw softly, curve right into the pocket.

### Full games (100 simulated 10-frame games per level, classic mode)
| Bot | Average score | Std. dev. | Range | Strikes | Spares made | Gutter balls |
|---|---|---|---|---|---|---|
| Easy (rules) | 129.3 | 21.2 | 78–184 | 22.5% | 36.0% | 7.3% |
| Medium (learned) | 185.4 | 24.2 | 137–243 | 43.5% | 63.3% | 1.9% |
| Hard (learned) | 227.6 | 23.9 | 168–278 | 61.6% | 83.8% | 0.8% |

### Learned spares vs the aiming rule
Only 1 of 24 learned spare throws beat the rule (Medium: 1 of 10; Hard: 0 of 14), so the bots pick up spares with the aiming rules (Medium: front pin nudged to the middle; Hard: the line through the most pins), aimed with a calibration measured in the simulator (a straight ball reaches x = 0.409 × aim at the head pin).

## Honest limits
- All numbers are from the simulator, not from games against people.
- Party-mode power-ups are not simulated; the bots' power-up choices are hand-written rules.
- In evaluation games the bots play alone, so "pressure" only applies in the 10th frame.
- Runs aren't bit-for-bit repeatable: each throw starts from the physics state the previous one left, so results vary slightly between runs even with the same seed.
- Easy's rules and the smoothness values were tuned by hand (after measuring) so the three levels are spread out; that tuning is a design choice, not learning.

## Reproduce
```
npm install
npm run sim:train      # strike lines (from a bad start) and spares → tools/sim/out
npm run sim:build      # validate spares, write public/bot-brain.js
npm run sim:eval       # 100 games per level
```
