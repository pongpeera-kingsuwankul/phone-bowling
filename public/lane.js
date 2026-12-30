// The lane's rules, shared by the game and the offline simulator that trains and measures the bots
// (tools/sim). Everything that decides where a throw goes and how it's scored lives here, so both
// run exactly the same physics.

// ---------- Dimensions (metres, roughly regulation) ----------
export const LANE_W = 1.054, LANE_LEN = 18.29;
export const BALL_R = 0.108, BALL_MASS = 6.5;
export const PIN_H = 0.381, PIN_SPACING = 0.3048;
export const HEAD_Z = -LANE_LEN, DECK_END = HEAD_Z - 1.1, PIT_END = DECK_END - 1.6;
export const GUTTER_W = 0.24, GUTTER_X = LANE_W / 2 + GUTTER_W / 2;
export const START_Z = 0.4, HOOK_ACC = 1.5, LANE_START = 6;
export const MAX_ANGLE = 0.03;   // radians (~1.7°) of steering from the swing direction

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Pin spots: 1 at the front, then 2–3, 4–6, 7–10 (standard numbering, left to right from the bowler)
export const PIN_SPOTS = [];
for (let row = 0; row < 4; row++) for (let i = 0; i <= row; i++)
  PIN_SPOTS.push({ x: (i - row / 2) * PIN_SPACING, y: PIN_H / 2, z: HEAD_Z - row * PIN_SPACING * Math.sqrt(3) / 2 });

// aim -1..1 → where the ball starts across the lane
export const aimToX = (a) => clamp(a, -1, 1) * (LANE_W / 2 - BALL_R - 0.01);
// power 0..1 → ball speed, m/s
export const throwSpeed = (power) => 4 + clamp(power, 0, 1) * 6;

// Release accuracy: a jerky swing or a flat-out one sends the ball slightly off line.
// rnd is a 0..1 random function (Math.random, or a seeded one in the simulator).
export function releaseError(power, smooth, rnd = Math.random) {
  const gauss = () => { let u = 0; for (let i = 0; i < 6; i++) u += rnd(); return (u - 3) / Math.sqrt(0.5); };
  const spread = 0.0025 + 0.009 * (1 - smooth) + 0.008 * clamp((power - 0.75) / 0.25, 0, 1);   // radians; 0.01 ≈ 18 cm at the pins
  return { angle: gauss() * spread, hook: gauss() * 0.12 * (1 - smooth) };
}

// Static colliders: lane, approach, gutters, dividers, pit
export function buildLane(phys) {
  const box = (hx, hy, hz, x, y, z) => phys.box(hx, hy, hz, x, y, z);
  box(LANE_W / 2, 0.05, (LANE_START - DECK_END) / 2, 0, -0.05, (LANE_START + DECK_END) / 2);        // lane (top y=0)
  box(4, 0.05, 3, 0, -0.05, 3.0);                                                                     // approach floor
  for (const s of [-1, 1]) {
    box(GUTTER_W / 2, 0.05, -DECK_END / 2, s * GUTTER_X, -0.16, DECK_END / 2);                         // gutter floor (top y=-0.11)
    box(0.04, 0.5, (0 - PIT_END) / 2, s * (LANE_W / 2 + GUTTER_W + 0.06), 0.3, PIT_END / 2);            // lane divider
  }
  box(LANE_W / 2 + GUTTER_W + 0.1, 0.05, (DECK_END - PIT_END) / 2, 0, -0.5, (DECK_END + PIT_END) / 2);  // pit floor
  box(LANE_W / 2 + GUTTER_W + 0.1, 0.7, 0.05, 0, 0.1, PIT_END);                                          // pit back wall
}

// Put the ball on the lane and send it off. ang = steering + release error, radians.
export function launchBall(ball, x, speed, ang) {
  const R = ball.radius, edge = LANE_W / 2 - R - 0.01;
  ball.setEnabled(true);
  ball.setPosition(clamp(x, -edge, edge), R + 0.002, START_Z);
  ball.setVelocity(Math.sin(ang) * speed, 0, -Math.cos(ang) * speed);
  ball.setAngularVelocity(-Math.cos(ang) * speed / R, 0, -Math.sin(ang) * speed / R);
}

// Hook: a sideways push that builds up over the back half of the lane (call before each physics step)
export function applyHook(ball, hook) {
  if (!hook) return;
  const z = ball.position.z; if (z < HEAD_Z + 0.3) return;
  const k = clamp((-z - 5) / 9, 0, 1);
  if (k > 0) ball.applyForce({ x: hook * HOOK_ACC * ball.mass * k, y: 0, z: 0 });
}
// Gutter: once the ball drops in, it stays in and rolls straight on (call after each physics step).
// Returns whether the ball is in the gutter now.
export function gutterStep(ball, inGutter) {
  const p = ball.position, v = ball.velocity;
  if (!inGutter && Math.abs(p.x) > LANE_W / 2 && p.z > HEAD_Z - 0.1 && p.z < 0) inGutter = true;
  if (inGutter && p.z > DECK_END) {
    ball.setPosition(p.x + (Math.sign(p.x) * GUTTER_X - p.x) * 0.05, p.y, p.z);
    ball.setVelocity(0, v.y, Math.min(v.z, -2.5));
  }
  return inGutter;
}

// A pin counts as standing if it's upright, at pin height, on the deck and inside the lane.
export function isStandingBody(b) {
  const q = b.quaternion, upY = 1 - 2 * (q.x * q.x + q.z * q.z);
  return upY > 0.85 && b.position.y > 0.15 && b.position.y < 0.3 && Math.abs(b.position.x) < LANE_W / 2 && b.position.z > DECK_END;
}
export const pinCalm = (b) => b.sleeping || (b.velocity.length() < 0.08 && b.angularVelocity.length() < 0.3);

// When to score a roll: give the pins time to fall once the ball reaches them (or stops / takes too long).
export class RollTimer {
  start() { this.t = 0; this.reached = false; this.settle = 0; }
  // returns true when the roll should be scored
  tick(dt, ball, calm) {
    this.t += dt;
    if (!this.reached) {
      if (ball.position.z < HEAD_Z + 0.4) { this.reached = true; this.settle = 2.6; }
      else if (this.t > 1.2 && ball.velocity.length() < 0.15) { this.reached = true; this.settle = 0.8; }
      else if (this.t > 10) { this.reached = true; this.settle = 0.5; }
      return false;
    }
    this.settle -= dt;
    return (this.settle <= 0 && calm()) || this.settle < -4;
  }
}
