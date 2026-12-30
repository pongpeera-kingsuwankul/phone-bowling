// Computer players. Runs in the game and in the offline simulator (tools/sim), so the bots that were
// measured are the bots you play against.
//
// Every bot throws through the same release-error system as people (releaseError in lane.js): its
// "smooth" value plays the part of a human's swing quality, so no bot is perfect.
//   Easy   – hand-written rules and a shaky swing. Not learned.
//   Medium – strike line learned in the simulator (cross-entropy method, from a bad starting guess);
//            spares by a simple aiming rule. Medium-steady swing.
//   Hard   – strike line learned the same way; spares by a smarter rule that picks the line through
//            the most pins. Steady swing, and stays calm under pressure.
// Spare throws were trained too, but none beat the aiming rules in validation, so the rules are used
// (see tools/sim/RESULTS.md). The rules aim using a calibration measured in the simulator.
import { aimToX } from './lane.js';
import { BRAIN } from './bot-brain.js';

export const BOT_LEVELS = {
  easy:   { name: 'Easy',   smooth: 0.20, pressure: 0.12 },
  medium: { name: 'Medium', smooth: 0.55, pressure: 0.45 },
  hard:   { name: 'Hard',   smooth: 0.90, pressure: 0.88 },
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const X_PER_AIM = aimToX(1);   // metres across the lane per unit of aim
const leaveKey = (standing) => standing.slice().sort((a, b) => a - b).join(',');

// Where to aim so a straight ball reaches pin-deck position x, using the learned calibration if there is one
function aimForX(x) {
  const c = BRAIN.calib;
  return clamp(c ? (x - c.b) / c.a : x / X_PER_AIM, -1, 1);
}

// Easy: aim near the pocket (or at the middle of what's left), random power, almost never hooks
function easy(s, rnd) {
  const n = (k) => (rnd() * 2 - 1) * k;
  if (s.fresh) return { aim: 0.1 + n(0.55), power: 0.4 + rnd() * 0.45, hook: rnd() < 0.25 ? n(0.7) : 0 };
  const mx = s.positions.reduce((a, p) => a + p.x, 0) / s.positions.length;
  return { aim: mx / X_PER_AIM + n(0.35), power: 0.5 + rnd() * 0.3, hook: rnd() < 0.15 ? n(0.5) : 0 };
}

// Rule for spares the bot hasn't learned: roll straight at a chosen spot
function ruleSpare(s, smart) {
  const ps = s.positions;
  if (!smart) {   // Medium: the front pin, nudged towards the middle of the group
    const front = ps.reduce((a, p) => (p.z > a.z ? p : a));
    const mx = ps.reduce((a, p) => a + p.x, 0) / ps.length;
    return { aim: aimForX(front.x + (mx - front.x) * 0.3), power: 0.7, hook: 0 };
  }
  // Hard: try each pin and each gap between two pins as a target; pick the line that passes
  // closest to the most pins (front pins count a little more, as they knock the others on)
  const cands = [];
  for (const a of ps) { cands.push(a.x); for (const b of ps) if (b.i > a.i) cands.push((a.x + b.x) / 2); }
  let best = cands[0], bestScore = -1;
  for (const x of cands) {
    let sc = 0;
    for (const p of ps) { const d = Math.abs(p.x - x); if (d < 0.2) sc += (1 - d / 0.2) * (1 + (p.z + 18.3) * 0.3); }
    if (sc > bestScore) { bestScore = sc; best = x; }
  }
  return { aim: aimForX(best), power: 0.75, hook: 0 };
}

// state: { standing: [pin indices], positions: [{i, x, z}], fresh, frame (0–9), pressure }
export function botDecide(level, s, rnd = Math.random) {
  const L = BOT_LEVELS[level] || BOT_LEVELS.medium, B = BRAIN[level] || {};
  const smooth = s.pressure ? L.pressure : L.smooth;
  let a;
  if (level === 'easy') a = easy(s, rnd);
  else if (s.fresh && B.strike) a = { ...B.strike };
  else if (!s.fresh && B.leaves && B.leaves[leaveKey(s.standing)]) a = { ...B.leaves[leaveKey(s.standing)] };
  else if (s.fresh) a = { aim: 0.15, power: 0.7, hook: 0 };
  else a = ruleSpare(s, level === 'hard');
  return { aim: clamp(a.aim, -1, 1), power: clamp(a.power, 0, 1), hook: clamp(a.hook || 0, -1, 1), angle: 0, smooth };
}

// Is the bot under pressure? (the 10th frame, or behind the leader late in the game)
export function underPressure(frame, myScore, bestOther) { return frame === 9 || (frame >= 7 && bestOther - myScore > 20); }
