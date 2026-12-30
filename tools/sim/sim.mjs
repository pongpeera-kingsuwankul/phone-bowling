// Headless bowling lane: the game's own physics (public/physics.js) and lane rules (public/lane.js),
// without graphics. Used to train the bots and to measure how well each level plays.
// Run scripts with: node --import ./tools/sim/loader.mjs tools/sim/<script>.mjs
import { Physics, makePin, makeBall } from '../../public/physics.js';
import * as L from '../../public/lane.js';
import { analyze, scoreCard } from '../../public/scoring.js';

// Small seeded random generator, so experiments can be repeated exactly
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const IDENT = { x: 0, y: 0, z: 0, w: 1 };
const FRAME = 1 / 60;   // the game steps physics once per rendered frame; same here

export class LaneSim {
  constructor() {
    this.phys = new Physics();
    L.buildLane(this.phys);
    this.ball = makeBall(this.phys, L.BALL_R, L.BALL_MASS);
    this.ball.setPosition(0, -5, 8); this.ball.setEnabled(false);
    this.pins = L.PIN_SPOTS.map((s) => ({ spot: s, body: makePin(this.phys, s.x, s.y, s.z), inWorld: true }));
    this.ballIn = false; this.hook = 0; this.inGutter = false;
    this.phys.beforeStep(() => { if (this.ballIn && !this.inGutter) L.applyHook(this.ball, this.hook); });
    this.phys.afterStep(() => { if (this.ballIn) this.inGutter = L.gutterStep(this.ball, this.inGutter); });
    this.timer = new L.RollTimer();
    this.rolls = 0;
  }
  // stand all ten pins back up, or only the ones listed (pin indices 0–9 = pins 1–10)
  resetRack(only = null) {
    for (let i = 0; i < 10; i++) {
      const p = this.pins[i], on = !only || only.includes(i);
      p.body.setEnabled(on); p.inWorld = on;
      if (on) { p.body.setPosition(p.spot.x, p.spot.y, p.spot.z); p.body.setQuaternion(IDENT); p.body.stop(); }
    }
  }
  standing() { return this.pins.map((p, i) => (p.inWorld ? i : -1)).filter((i) => i >= 0); }
  positions() { return this.pins.filter((p) => p.inWorld).map((p, k) => ({ i: this.pins.indexOf(p), x: p.body.position.x, z: p.body.position.z })); }
  // One throw, exactly as the game does it: release error, launch, hook and gutter, wait, count.
  // action: { aim -1..1, power 0..1, hook -1..1, angle -1..1, smooth 0..1 }
  roll(action, rnd = Math.random) {
    const power = Math.max(0, Math.min(1, action.power)), smooth = action.smooth ?? 1;
    const err = L.releaseError(power, smooth, rnd);
    this.hook = Math.max(-1, Math.min(1, (action.hook || 0) + err.hook));
    const b = this.ball;
    b.setEnabled(false); b.stop(); b.setQuaternion(IDENT);
    L.launchBall(b, L.aimToX(action.aim || 0), L.throwSpeed(power), (action.angle || 0) * L.MAX_ANGLE + err.angle);
    this.ballIn = true; this.inGutter = false; this.timer.start();
    const calm = () => this.pins.every((p) => !p.inWorld || L.pinCalm(p.body));
    for (let f = 0; f < 60 * 20; f++) { this.phys.step(FRAME); if (this.timer.tick(FRAME, b, calm)) break; }
    let down = 0;
    for (const p of this.pins) if (p.inWorld && !L.isStandingBody(p.body)) { down++; p.body.setEnabled(false); p.inWorld = false; }
    b.setEnabled(false); this.ballIn = false; this.rolls++;
    return { down, gutter: this.inGutter, standing: this.standing() };
  }
}

// Play one full 10-frame game with a decision function: decide(state) → action
export function playGame(sim, decide, rnd = Math.random, info = {}) {
  const rolls = [], log = [];
  sim.resetRack();
  for (let guard = 0; guard < 30; guard++) {
    const a = analyze(rolls);
    if (a.done) break;
    const standing = sim.standing();
    const state = { standing, positions: sim.positions(), fresh: standing.length === 10, frame: a.frame, roll: a.roll, rolls: rolls.slice(), ...info };
    const action = decide(state, rnd);
    const r = sim.roll(action, rnd);
    rolls.push(r.down);
    log.push({ frame: a.frame, fresh: state.fresh, before: standing.length, down: r.down, gutter: r.gutter });
    const n = analyze(rolls);
    if (n.done) break;
    if (n.frame !== a.frame || r.standing.length === 0) sim.resetRack();   // new frame, or everything down (10th frame bonus balls)
  }
  return { rolls, score: scoreCard(rolls).total, log };
}
