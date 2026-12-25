// Small wrapper around the Rapier physics engine.
// Bodies keep plain three.js copies of their position, rotation and velocities, refreshed after every
// physics step, so the game can read them like ordinary vectors; changes go through the set* methods.
import * as THREE from 'three';
import RAPIER from 'rapier';

await RAPIER.init();
export { RAPIER };

const V = (x, y, z) => ({ x, y, z });

export class Body {
  constructor(phys, rb, collider) {
    this.phys = phys; this.rb = rb; this.collider = collider; this.enabled = true;
    this.position = new THREE.Vector3(); this.quaternion = new THREE.Quaternion();
    this.velocity = new THREE.Vector3(); this.angularVelocity = new THREE.Vector3();
    this.pull();
  }
  pull() {
    const t = this.rb.translation(), r = this.rb.rotation(), v = this.rb.linvel(), w = this.rb.angvel();
    this.position.set(t.x, t.y, t.z); this.quaternion.set(r.x, r.y, r.z, r.w);
    this.velocity.set(v.x, v.y, v.z); this.angularVelocity.set(w.x, w.y, w.z);
  }
  setPosition(x, y, z) { this.rb.setTranslation(V(x, y, z), true); this.position.set(x, y, z); }
  setQuaternion(q) { this.rb.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true); this.quaternion.copy(q); }
  setVelocity(x, y, z) { this.rb.setLinvel(V(x, y, z), true); this.velocity.set(x, y, z); }
  setAngularVelocity(x, y, z) { this.rb.setAngvel(V(x, y, z), true); this.angularVelocity.set(x, y, z); }
  stop() { this.setVelocity(0, 0, 0); this.setAngularVelocity(0, 0, 0); }
  // forces are cleared before every physics step, so add them from a beforeStep handler
  applyForce(f) { this.rb.addForce(V(f.x, f.y, f.z), true); }
  // impulse at a point given relative to the body's centre, in world axes
  applyImpulse(imp, rel = { x: 0, y: 0, z: 0 }) {
    const p = this.rb.translation();
    this.rb.applyImpulseAtPoint(V(imp.x, imp.y, imp.z), V(p.x + rel.x, p.y + rel.y, p.z + rel.z), true);
  }
  get mass() { return this.rb.mass(); }
  get sleeping() { return this.rb.isSleeping(); }
  wakeUp() { this.rb.wakeUp(); }
  setEnabled(on) { if (on !== this.enabled) { this.rb.setEnabled(on); this.enabled = on; } }
}

export class Physics {
  constructor({ gravity = -9.81, dt = 1 / 240, maxSteps = 16 } = {}) {
    this.world = new RAPIER.World(V(0, gravity, 0));
    this.world.timestep = dt; this.dt = dt; this.maxSteps = maxSteps;
    this.fixed = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    this.bodies = []; this.before = []; this.after = []; this.acc = 0;
  }
  // static boxes; returns the collider (pass it to removeCollider)
  box(hx, hy, hz, x, y, z, { friction = 0.3, restitution = 0 } = {}) {
    return this.world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setFriction(friction).setRestitution(restitution), this.fixed);
  }
  removeCollider(c) { this.world.removeCollider(c, false); }
  dynamic(desc, colliders) {
    const rb = this.world.createRigidBody(desc);
    const cs = colliders.map((c) => this.world.createCollider(c, rb));
    const b = new Body(this, rb, cs[0]); this.bodies.push(b); return b;
  }
  beforeStep(fn) { this.before.push(fn); }
  afterStep(fn) { this.after.push(fn); }
  step(frameDt) {
    this.acc = Math.min(this.acc + frameDt, this.dt * this.maxSteps);
    while (this.acc >= this.dt) {
      this.acc -= this.dt;
      for (const b of this.bodies) if (b.enabled) b.rb.resetForces(false);
      for (const fn of this.before) fn();
      this.world.step();
      for (const b of this.bodies) if (b.enabled) b.pull();
      for (const fn of this.after) fn();
    }
  }
}

// ---- bowling pieces ----
export const PIN_H = 0.381, PIN_MASS = 1.5;
// pin outline: [height above the base, radius], from a regulation pin
export const PIN_PROFILE = [[0, 0.026], [0.02, 0.04], [0.06, 0.055], [0.114, 0.0605], [0.17, 0.05], [0.22, 0.033],
  [0.255, 0.023], [0.3, 0.028], [0.335, 0.032], [0.365, 0.026], [0.381, 0.012]];
function hull(y0, y1) {
  const pts = [];
  for (const [y, r] of PIN_PROFILE) if (y >= y0 - 1e-6 && y <= y1 + 1e-6)
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; pts.push(Math.cos(a) * r, y - PIN_H / 2, Math.sin(a) * r); }
  return new Float32Array(pts);
}
const PIN_HULLS = [hull(0, 0.17), hull(0.17, 0.255), hull(0.255, 0.381)];

// A pin's origin is at half its height (like its mesh); its weight sits low, 0.145 m above the base.
export function setPinMass(pin, m) {
  const k = m / PIN_MASS;
  pin.rb.setAdditionalMassProperties(m, V(0, 0.145 - PIN_H / 2, 0), V(0.0145 * k, 0.0016 * k, 0.0145 * k), { x: 0, y: 0, z: 0, w: 1 }, true);
  pin.pinMass = m;
}
export function makePin(phys, x, y, z) {
  const desc = RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z).setCcdEnabled(true).setLinearDamping(0.05).setAngularDamping(0.2);
  const cols = PIN_HULLS.map((h) => RAPIER.ColliderDesc.convexHull(h).setDensity(0).setFriction(0.4).setRestitution(0.6));
  const b = phys.dynamic(desc, cols);
  setPinMass(b, PIN_MASS);
  return b;
}
function ballCollider(r, mass) {
  return RAPIER.ColliderDesc.ball(r).setMass(mass)
    .setFriction(0.15).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Multiply)
    .setRestitution(0.9).setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Multiply);
}
// The ball's friction and bounce multiply with what it touches: slick on the lane, lively on pins.
export function makeBall(phys, r, mass) {
  const desc = RAPIER.RigidBodyDesc.dynamic().setCcdEnabled(true).setCanSleep(false).setLinearDamping(0.01).setAngularDamping(0.01);
  const b = phys.dynamic(desc, [ballCollider(r, mass)]);
  b.radius = r; b.ballMass = mass;
  b.setRadius = (nr) => { b.radius = nr; b.collider.setRadius(nr); b.collider.setMass(b.ballMass); };
  b.setMass = (m) => { b.ballMass = m; b.collider.setMass(m); };
  return b;
}
