// Collects the training results (tools/sim/out) into public/bot-brain.js, which the game loads.
// Each learned spare is checked against the plain aiming rule on fresh, unseen rolls; it is only
// kept if it does strictly better (so learning can never make a bot worse than its rule).
//   node --no-warnings --import ./tools/sim/loader.mjs tools/sim/build-brain.mjs
import fs from 'node:fs';
import { LaneSim, rng } from './sim.mjs';
import { botDecide, BOT_LEVELS } from '../../public/bots.js';
import { BRAIN } from '../../public/bot-brain.js';

const OUT = new URL('./out/', import.meta.url);
const files = fs.readdirSync(OUT).filter((f) => f.endsWith('.json'));
const load = (f) => JSON.parse(fs.readFileSync(new URL(f, OUT)));
const calib = load('calib.json');
BRAIN.calib = { a: calib.a, b: calib.b };   // so the rule below uses the calibration while validating
const sim = new LaneSim(), TRIALS = 16;

function rate(level, leave, action, seed) {
  const smooth = BOT_LEVELS[level].smooth, r = rng(seed); let made = 0;
  for (let k = 0; k < TRIALS; k++) { sim.resetRack(leave); if (sim.roll({ ...action, smooth }, r).down === leave.length) made++; }
  return made / TRIALS;
}

const brain = { calib: BRAIN.calib, medium: { leaves: {} }, hard: { leaves: {} } }, report = {};
for (const level of ['medium', 'hard']) {
  const st = load(`strike-${level}.json`);
  brain[level].strike = st.action;
  report[level] = { strikeCurve: st.curve, spares: [] };
  for (const f of files.filter((f) => f.startsWith(`spares-${level}-`))) {
    for (const [key, res] of Object.entries(load(f))) {
      const leave = key.split(',').map(Number);
      const positions = leave.map((i) => ({ i, x: sim.pins[i].spot.x, z: sim.pins[i].spot.z }));
      const rule = botDecide(level, { standing: leave, positions, fresh: false, frame: 0 });   // leaves table still empty → the rule
      const seed = 5000 + leave.reduce((a, b) => a * 11 + b, 7);
      const learned = rate(level, leave, res.action, seed), ruled = rate(level, leave, rule, seed);
      const keep = learned > ruled;   // only if strictly better than the rule
      if (keep) brain[level].leaves[key] = res.action;
      report[level].spares.push({ leave: key, learned, rule: ruled, kept: keep });
      console.log(`${level} leave [${key}]: learned ${(learned * 100).toFixed(0)}% vs rule ${(ruled * 100).toFixed(0)}% → ${keep ? 'learned' : 'rule'}`);
    }
  }
}
const js = `// Written by tools/sim/build-brain.mjs from the simulator training results. Don't edit by hand.
// calib: straight-ball calibration (x at the head pin = a × aim + b)
// strike: the learned first-ball throw. leaves: learned throws for spares (pin indices 0–9 = pins 1–10).
export const BRAIN = ${JSON.stringify(brain, null, 1)};
`;
fs.writeFileSync(new URL('../../public/bot-brain.js', import.meta.url), js);
fs.writeFileSync(new URL('validation.json', OUT), JSON.stringify(report, null, 1));
console.log('wrote public/bot-brain.js');
