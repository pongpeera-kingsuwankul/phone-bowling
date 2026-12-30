// Trains the Medium and Hard bots in the simulator with the cross-entropy method (CEM):
// sample throws around a guess, keep the best few, move the guess towards them, repeat.
// Each throw is scored over several rolls with the bot's own release error, so it learns lines
// that work for its own accuracy, not perfect ones.
//   node --no-warnings --import ./tools/sim/loader.mjs tools/sim/train.mjs <job> [args]
// Jobs: calib | strike <level> [warm] | spares <level> <leave…> | collect <level> <n>
import fs from 'node:fs';
import { LaneSim, rng } from './sim.mjs';
import { BOT_LEVELS } from '../../public/bots.js';

const OUT = new URL('./out/', import.meta.url); fs.mkdirSync(OUT, { recursive: true });
const save = (name, data) => fs.writeFileSync(new URL(name + '.json', OUT), JSON.stringify(data, null, 1));
const load = (name) => JSON.parse(fs.readFileSync(new URL(name + '.json', OUT)));
const sim = new LaneSim();
const [job, ...args] = process.argv.slice(2);
const clampTo = (v, [a, b]) => Math.max(a, Math.min(b, v));
const BOUNDS = [[-1, 1], [0.2, 1], [-1, 1]];   // aim, power, hook

function cem({ mean, std, iters, pop, elites, K, evaluate, seed }) {
  const r = rng(seed), gauss = () => { let u = 0; for (let i = 0; i < 6; i++) u += r(); return (u - 3) / Math.sqrt(0.5); };
  const curve = [];
  for (let it = 0; it < iters; it++) {
    const scored = [];
    for (let p = 0; p < pop; p++) {
      const x = (it === 0 && p === 0) ? mean.slice() : mean.map((m, d) => clampTo(m + gauss() * std[d], BOUNDS[d]));
      let total = 0;
      for (let k = 0; k < K; k++) total += evaluate({ aim: x[0], power: x[1], hook: x[2] }, rng(seed * 1000 + it * 50 + k));   // same luck for every candidate in a round
      scored.push({ x, v: total / K });
    }
    scored.sort((a, b) => b.v - a.v);
    const el = scored.slice(0, elites);
    mean = mean.map((_, d) => el.reduce((a, e) => a + e.x[d], 0) / elites);
    std = std.map((s, d) => Math.max(0.02, Math.sqrt(el.reduce((a, e) => a + (e.x[d] - mean[d]) ** 2, 0) / elites) * 0.9 + s * 0.1));
    curve.push({ iter: it + 1, avg: +(scored.reduce((a, e) => a + e.v, 0) / pop).toFixed(3), best: +scored[0].v.toFixed(3), mean: mean.map((v) => +v.toFixed(3)) });
    console.log(`[${job} ${args.join(' ')}] round ${it + 1}: average ${curve.at(-1).avg}, best ${curve.at(-1).best}, now at aim ${mean[0].toFixed(2)} power ${mean[1].toFixed(2)} hook ${mean[2].toFixed(2)}`);
  }
  return { action: { aim: +mean[0].toFixed(3), power: +mean[1].toFixed(3), hook: +mean[2].toFixed(3) }, curve };
}

if (job === 'calib') {
  // where does a straight ball (power 0.7, no release error) cross the front pin's line, for each aim?
  sim.resetRack([]);
  const pts = [];
  for (let aim = -0.9; aim <= 0.91; aim += 0.15) {
    const b = sim.ball; let xAt = null;
    // roll without pins and read the ball's x as it passes the head pin
    sim.resetRack([]);
    const probe = () => { if (xAt === null && sim.ballIn && b.position.z <= -18.29) xAt = b.position.x; };
    sim.phys.after.push(probe);
    sim.roll({ aim, power: 0.7, hook: 0, smooth: 1 }, () => 0.5);
    sim.phys.after.splice(sim.phys.after.indexOf(probe), 1);
    if (xAt !== null) pts.push([aim, xAt]);
  }
  const n = pts.length, sx = pts.reduce((a, p) => a + p[0], 0), sy = pts.reduce((a, p) => a + p[1], 0);
  const sxx = pts.reduce((a, p) => a + p[0] * p[0], 0), sxy = pts.reduce((a, p) => a + p[0] * p[1], 0);
  const a = (n * sxy - sx * sy) / (n * sxx - sx * sx), b = (sy - a * sx) / n;
  console.log('calibration points', pts.map((p) => p.map((v) => +v.toFixed(3))), '→ x =', a.toFixed(4), '* aim +', b.toFixed(4));
  save('calib', { a: +a.toFixed(5), b: +b.toFixed(5), points: pts });
}

if (job === 'strike') {
  const level = args[0], smooth = BOT_LEVELS[level].smooth;
  // starts from a deliberately bad guess (far left, weak, no hook) so the line is found by the search itself;
  // "strike <level> warm" starts near the pocket instead
  const cold = args[1] !== 'warm';
  const res = cem({ mean: cold ? [-0.6, 0.45, 0] : [0.1, 0.7, 0], std: cold ? [0.5, 0.25, 0.5] : [0.3, 0.2, 0.4], iters: 8, pop: 20, elites: 5, K: 4, seed: level === 'hard' ? 11 : 7,
    evaluate: (a, r) => { sim.resetRack(); const d = sim.roll({ ...a, smooth }, r).down; return d + (d === 10 ? 3 : 0); } });
  save(cold ? `strike-${level}` : `strike-${level}-warm`, res);
}

// learn the throw for a given leave (pins still standing), e.g. "spares medium 6" = the 7 pin alone
function trainLeave(level, leave, seed) {
  const smooth = BOT_LEVELS[level].smooth;
  const res = cem({ mean: [0, 0.7, 0], std: [0.4, 0.15, 0.3], iters: 4, pop: 10, elites: 3, K: 3, seed,
    evaluate: (a, r) => { sim.resetRack(leave); const d = sim.roll({ ...a, smooth }, r).down; return d / leave.length + (d === leave.length ? 1 : 0); } });
  return res;
}
if (job === 'spares') {
  const level = args[0], out = {};
  // each argument is a leave: a pin index ("6") or several ("3,6")
  args.slice(1).forEach((key, k) => { out[key] = trainLeave(level, key.split(',').map(Number), 100 + k + key.length * 7); });
  save(`spares-${level}-${args.slice(1).join('_').replace(/,/g, '-')}`, out);
}

// which leaves does this bot's own strike line leave behind, and how often?
if (job === 'collect') {
  const level = args[0], n = +args[1], smooth = BOT_LEVELS[level].smooth, line = load(`strike-${level}`).action;
  const counts = {}, r = rng(99); let strikes = 0, pins = 0;
  for (let i = 0; i < n; i++) {
    sim.resetRack(); const res = sim.roll({ ...line, smooth }, r);
    pins += res.down; if (res.down === 10) strikes++; else { const k = res.standing.join(','); counts[k] = (counts[k] || 0) + 1; }
  }
  const leaves = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  console.log(`${level}: ${n} first balls, ${strikes} strikes, average ${(pins / n).toFixed(2)} pins; most common leaves:`, leaves.slice(0, 15));
  save(`leaves-${level}`, { n, strikes, avgPins: pins / n, leaves });
}
