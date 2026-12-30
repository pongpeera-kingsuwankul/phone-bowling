// Strike rate of the bad starting guess vs the line the training learned from it (the one in the game's
// brain), over the same number of fresh first balls with the bot's own release error.
//   node --no-warnings --import ./tools/sim/loader.mjs tools/sim/before-after.mjs <level> <n>
import fs from 'node:fs';
import { LaneSim, rng } from './sim.mjs';
import { BOT_LEVELS } from '../../public/bots.js';
import { BRAIN } from '../../public/bot-brain.js';
const [level, n = '150'] = process.argv.slice(2), smooth = BOT_LEVELS[level].smooth, sim = new LaneSim();
const test = (action, seed) => { const r = rng(seed); let s = 0, p = 0; for (let i = 0; i < +n; i++) { sim.resetRack(); const d = sim.roll({ ...action, smooth }, r).down; p += d; if (d === 10) s++; } return { action, strikeRate: +(s / +n).toFixed(3), avgPins: +(p / +n).toFixed(2) }; };
const out = { level, n: +n, badStart: test({ aim: -0.6, power: 0.45, hook: 0 }, 4242), learned: test(BRAIN[level].strike, 4242) };
fs.writeFileSync(new URL(`./out/before-after-${level}.json`, import.meta.url), JSON.stringify(out));
const f = (o) => `${(o.strikeRate * 100).toFixed(0)}% strikes, ${o.avgPins} pins`;
console.log(`${level} (${n} first balls each): bad start ${f(out.badStart)} → learned ${f(out.learned)}`);
