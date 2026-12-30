import { LaneSim, playGame, rng } from './sim.mjs';
const sim = new LaneSim(), r = rng(7);
let t = performance.now(); const res = [];
for (let i = 0; i < 20; i++) { sim.resetRack(); res.push(sim.roll({ aim: 0.12, power: 0.7, hook: 0, smooth: 0.9 }, r).down); }
console.log('20 first balls:', res.join(' '), `${((performance.now() - t) / 20).toFixed(0)} ms per roll`);
t = performance.now();
const g = playGame(sim, () => ({ aim: 0.12, power: 0.7, hook: 0, smooth: 0.9 }), r);
console.log('one game:', g.rolls.join(','), 'score', g.score, `${(performance.now() - t).toFixed(0)} ms`);
