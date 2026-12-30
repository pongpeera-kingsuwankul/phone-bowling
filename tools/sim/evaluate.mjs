// Plays full games with each bot level in the simulator and reports how well it does.
//   node --no-warnings --import ./tools/sim/loader.mjs tools/sim/evaluate.mjs <level> <games> <seed>
import fs from 'node:fs';
import { LaneSim, playGame, rng } from './sim.mjs';
import { botDecide, underPressure } from '../../public/bots.js';

const [level, games = '50', seed = '1'] = process.argv.slice(2);
const sim = new LaneSim(), r = rng(+seed);
const scores = []; let strikes = 0, firstBalls = 0, spares = 0, spareChances = 0, gutters = 0, balls = 0;
const t0 = Date.now();
for (let g = 0; g < +games; g++) {
  const res = playGame(sim, (s, rnd) => botDecide(level, { ...s, pressure: underPressure(s.frame, 0, 0) }, rnd), r);
  scores.push(res.score);
  res.log.forEach((b, i) => {
    balls++; if (b.gutter) gutters++;
    if (b.fresh) { firstBalls++; if (b.down === 10) strikes++; else if (res.log[i + 1] && !res.log[i + 1].fresh) { spareChances++; if (res.log[i + 1].down === 10 - b.down) spares++; } }
  });
}
const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
const sd = Math.sqrt(scores.reduce((a, b) => a + (b - mean) ** 2, 0) / scores.length);
const out = { level, games: +games, seed: +seed, avgScore: +mean.toFixed(1), sdScore: +sd.toFixed(1), minScore: Math.min(...scores), maxScore: Math.max(...scores),
  strikeRate: +(strikes / firstBalls).toFixed(3), spareRate: +(spares / spareChances).toFixed(3), gutterRate: +(gutters / balls).toFixed(3), scores, seconds: Math.round((Date.now() - t0) / 1000) };
fs.mkdirSync(new URL('./out/', import.meta.url), { recursive: true });
fs.writeFileSync(new URL(`./out/eval-${level}-${seed}.json`, import.meta.url), JSON.stringify(out));
console.log(`${level}: ${games} games, average ${out.avgScore} (sd ${out.sdScore}, ${out.minScore}–${out.maxScore}), strikes ${(out.strikeRate * 100).toFixed(1)}%, spares ${(out.spareRate * 100).toFixed(1)}%, gutters ${(out.gutterRate * 100).toFixed(1)}%  [${out.seconds}s]`);
