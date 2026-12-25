// Party mode: item boxes on the lane and Mario Kart-style power-ups.
//
//  - Roll the ball through the "?" box to get an item (one at a time).
//  - Use it from the phone (or U on the keyboard) while it's your turn.
//  - Self items power up your next throw; attack items hit the next player's next throw.
//  - Catch-up luck: players who are behind get stronger items.
import * as THREE from 'three';
import { setPinMass, PIN_MASS } from './physics.js';

export const ITEMS = {
  fireball: { emoji: '🔥', name: 'Fireball', desc: 'A super-heavy flaming ball that blasts through the pins.', kind: 'self', tier: 2 },
  giant:    { emoji: '🎳', name: 'Giant Ball', desc: 'Your ball is twice as big for this throw.', kind: 'self', tier: 3 },
  bomb:     { emoji: '💣', name: 'Bomb', desc: 'Your ball explodes when it reaches the pins.', kind: 'self', tier: 3 },
  bumpers:  { emoji: '🛡️', name: 'Bumpers', desc: 'Gutter guards for this throw. No gutter balls!', kind: 'self', tier: 1 },
  magnet:   { emoji: '🧲', name: 'Magnet', desc: 'Your ball is pulled toward the strike pocket.', kind: 'self', tier: 1 },
  oil:      { emoji: '🛢️', name: 'Oil Slick', desc: "Spills oil on the next player's lane. Their ball skids sideways.", kind: 'attack', tier: 2 },
  fog:      { emoji: '🌫️', name: 'Fog', desc: 'The next player can barely see the pins.', kind: 'attack', tier: 2 },
  heavy:    { emoji: '🐢', name: 'Heavy Pins', desc: "The next player's pins become very hard to knock over.", kind: 'attack', tier: 3 },
};
export const itemInfo = (id) => (id && ITEMS[id] ? { id, ...ITEMS[id] } : null);

const flat = (m) => { m.userData.outlineParameters = { visible: false }; return m; };
const rnd = (a, b) => a + Math.random() * (b - a);

export function createPowerups(g) {
  // g: { scene, world, ballBody, ballMesh, pins, players, curPlayer, scoreOf, showBanner, onChange,
  //      LANE_W, BALL_R, BALL_MASS, HEAD_Z, START_Z, fog: {near, far} }   (g.phys: physics.js world)
  const P = { mode: 'party', active: null, curses: [], box: null };

  // ---------------------------------------------------------------- item box
  const boxTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 16;
    const x = c.getContext('2d');
    const cols = ['#e0569c', '#f2c14e', '#5ad1c9', '#8f6ae0'];
    for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) { x.fillStyle = cols[((i >> 2) + (j >> 2)) % 4]; x.fillRect(i, j, 1, 1); }
    x.fillStyle = '#1a0f2e'; x.fillRect(0, 0, 16, 1); x.fillRect(0, 15, 16, 1); x.fillRect(0, 0, 1, 16); x.fillRect(15, 0, 1, 16);
    x.fillStyle = '#ffffff'; x.font = 'bold 13px monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('?', 8, 9);
    const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const boxMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.32),
    new THREE.MeshLambertMaterial({ map: boxTex, emissive: 0x553366, transparent: true, opacity: 0.92 }));
  boxMesh.visible = false; g.scene.add(boxMesh);
  const boxGlow = new THREE.PointLight(0xffd0ff, 0, 2.5, 2); g.scene.add(boxGlow);

  function spawnBox() {
    P.box = { x: rnd(-0.32, 0.32), z: rnd(-12, -6), t: 0, taken: false };
    boxMesh.position.set(P.box.x, 0.26, P.box.z); boxMesh.visible = true; boxMesh.scale.setScalar(1);
  }
  function hideBox() { P.box = null; boxMesh.visible = false; boxGlow.intensity = 0; }

  // catch-up luck: the leader mostly gets weak items, last place gets strong ones
  function rollItem(pl) {
    const ps = g.players.filter((p) => p.connected !== false);
    const scores = ps.map((p) => g.scoreOf(p)).sort((a, b) => b - a);
    const rank = scores.indexOf(g.scoreOf(pl));
    const f = ps.length > 1 ? rank / (ps.length - 1) : 0.5;
    const tierW = { 1: 0.6 - 0.45 * f, 2: 0.35, 3: 0.05 + 0.45 * f };
    const pool = Object.entries(ITEMS).filter(([, it]) => ps.length > 1 || it.kind !== 'attack');
    const total = pool.reduce((a, [, it]) => a + tierW[it.tier], 0);
    let r = Math.random() * total;
    for (const [id, it] of pool) { r -= tierW[it.tier]; if (r <= 0) return id; }
    return pool[0][0];
  }
  function give(pl, id) {
    pl.item = id || rollItem(pl);
    const it = ITEMS[pl.item];
    g.showBanner(`${it.emoji} ${it.name.toUpperCase()}!`, 1600);
    g.sfx.pickup();
    g.onChange();
  }

  // ---------------------------------------------------------------- using items
  function nextOtherPlayer(pl) {
    const n = g.players.length, i = g.players.indexOf(pl);
    for (let k = 1; k < n; k++) { const q = g.players[(i + k) % n]; if (q.connected !== false) return q; }
    return null;
  }
  P.canUse = (pl) => P.mode === 'party' && !!pl.item && pl === g.curPlayer() && g.phase() === 'ready' && !pl.armed;
  P.use = (pl) => {
    if (!P.canUse(pl)) return false;
    const id = pl.item, it = ITEMS[id];
    if (it.kind === 'self') {
      pl.armed = id; pl.item = null;
      g.showBanner(`${it.emoji} ${it.name.toUpperCase()} READY!`, 1500); g.sfx.useItem();
      armVisual(id);
    } else {
      const target = nextOtherPlayer(pl);
      if (!target) return false;
      target.curses = [...(target.curses || []), id]; pl.item = null;
      g.showBanner(`${it.emoji} ${it.name.toUpperCase()} → ${target.name.toUpperCase()}`, 2000); g.sfx.useItem();
    }
    g.onChange();
    return true;
  };

  // ---------------------------------------------------------------- effects
  const baseBallMat = g.ballMesh.material;
  const fireMat = new THREE.MeshLambertMaterial({ color: 0xff7a1a, emissive: 0xff4400, emissiveIntensity: 0.9 });
  const bombMat = new THREE.MeshLambertMaterial({ color: 0x2a2a33, emissive: 0xff0000, emissiveIntensity: 0 });
  const ghostlyGlow = new THREE.PointLight(0xff8a30, 0, 3, 2); g.scene.add(ghostlyGlow);
  function armVisual(id) {
    if (id === 'fireball') g.ballMesh.material = fireMat;
    else if (id === 'bomb') g.ballMesh.material = bombMat;
    else if (id === 'giant') g.ballMesh.scale.multiplyScalar(GIANT_R / g.BALL_R);
  }
  const GIANT_R = 0.2;

  // bumpers: two rails along the gutters
  const bumperParts = [];
  const railTex = (() => {
    const c = document.createElement('canvas'); c.width = 16; c.height = 4; const x = c.getContext('2d');
    for (let i = 0; i < 16; i++) { x.fillStyle = (i >> 1) % 2 ? '#f2c14e' : '#1a0f2e'; x.fillRect(i, 0, 1, 4); }
    const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set(60, 1);
    t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  function addBumpers() {
    const len = -g.HEAD_Z + 0.4, zc = g.HEAD_Z / 2 + 0.2;
    for (const s of [-1, 1]) {
      const x = s * (g.LANE_W / 2 + 0.04);
      const body = g.phys.box(0.04, 0.12, len / 2, x, 0.08, zc, { restitution: 0.5 });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, len), new THREE.MeshLambertMaterial({ map: railTex, emissive: 0x332200 }));
      mesh.position.set(x, 0.08, zc); g.scene.add(mesh);
      bumperParts.push({ body, mesh });
    }
  }
  function removeBumpers() { for (const b of bumperParts) { g.phys.removeCollider(b.body); g.scene.remove(b.mesh); } bumperParts.length = 0; }

  // oil slick
  const slickMesh = flat(new THREE.Mesh(new THREE.CircleGeometry(0.5, 20), new THREE.MeshBasicMaterial({
    map: (() => {
      const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d');
      x.fillStyle = '#1b2a14'; x.fillRect(0, 0, 16, 16);
      const cols = ['#3d6b2a', '#6a3fa0', '#2c4a78', '#c8e060'];
      for (let k = 0; k < 30; k++) { x.fillStyle = cols[k % 4]; x.fillRect((k * 7) % 16, (k * 5) % 16, 2, 1); }
      const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; return t;
    })(), transparent: true, opacity: 0.9 })));
  slickMesh.rotation.x = -Math.PI / 2; slickMesh.scale.set(0.9, 1.7, 1); slickMesh.visible = false; g.scene.add(slickMesh);
  let slick = null;

  // explosion + fire trail
  const boom = flat(new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffa030, transparent: true, opacity: 0 })));
  boom.visible = false; g.scene.add(boom);
  const boomLight = new THREE.PointLight(0xffa040, 0, 8, 2); g.scene.add(boomLight);
  let boomT = -1;
  const trail = Array.from({ length: 40 }, () => {
    const m = flat(new THREE.Mesh(new THREE.IcosahedronGeometry(0.05, 0), new THREE.MeshBasicMaterial({ color: 0xffa020, transparent: true, opacity: 0 })));
    m.visible = false; g.scene.add(m); return { m, life: 0 };
  });
  let trailI = 0, trailAcc = 0;

  function explode() {
    const c = g.ballBody.position;
    for (const p of g.pins) {
      if (!p.inWorld) continue;
      const d = new THREE.Vector3(p.body.position.x - c.x, 0, p.body.position.z - c.z);
      const dist = Math.max(0.05, d.length());
      if (dist > 1.1) continue;
      d.normalize();
      const k = 9 * (1 - dist / 1.1) + 2;
      p.body.wakeUp();
      p.body.applyImpulse({ x: d.x * k, y: 3 + k * 0.4, z: d.z * k }, { x: 0, y: 0.12, z: 0 });
    }
    boom.position.set(c.x, 0.2, c.z); boom.visible = true; boomT = 0;
    boomLight.position.set(c.x, 0.6, c.z);
    g.showBanner('💥 BOOM!', 1300); g.sfx.boom();
  }

  // ---------------------------------------------------------------- hooks used by the game
  // the current player is ready to throw: set out a box and apply curses aimed at them
  P.onReady = (pl) => {
    P.endThrow();
    if (P.mode !== 'party' || !pl) return;
    if (!pl.item && !pl.armed && Math.random() < 0.8) spawnBox(); else hideBox();
    P.curses = pl.curses || []; pl.curses = [];
    if (P.curses.length) {
      g.showBanner(P.curses.map((c) => ITEMS[c].emoji).join(' ') + ` ON ${pl.name.toUpperCase()}!`, 2000); g.sfx.curse();
      for (const c of P.curses) {
        if (c === 'fog') { g.scene.fog.near = 1.0; g.scene.fog.far = 6.5; }
        if (c === 'heavy') for (const p of g.pins) setPinMass(p.body, 9);
        if (c === 'oil') { slick = { x: rnd(-0.3, 0.3), z: rnd(-11, -7), hit: false }; slickMesh.position.set(slick.x, 0.004, slick.z); slickMesh.visible = true; }
      }
    }
    if (pl.armed) armVisual(pl.armed);
  };
  P.ballRadius = (pl) => (pl && pl.armed === 'giant' ? GIANT_R : g.BALL_R);
  // the ball leaves the hand
  P.onLaunch = (pl) => {
    P.active = pl.armed || null; pl.armed = null;
    const b = g.ballBody;
    if (P.active === 'giant') b.setRadius(GIANT_R);
    if (P.active === 'fireball') { b.setMass(g.BALL_MASS * 4); ghostlyGlow.intensity = 3; }
    if (P.active === 'bumpers') addBumpers();
    if (P.active === 'bomb') P.bombArmed = true;
    g.onChange();
  };
  // every physics sub-step while the ball rolls
  P.preStep = () => {
    const b = g.ballBody, z = b.position.z;
    if (P.active === 'magnet' && z < -3 && z > g.HEAD_Z + 0.3) {
      const target = 0.07;   // the 1-3 pocket
      b.applyForce({ x: (target - b.position.x) * 9 * b.mass - b.velocity.x * 3 * b.mass, y: 0, z: 0 });
    }
    if (slick && !slick.hit && Math.abs(z - slick.z) < 0.75 && Math.abs(b.position.x - slick.x) < 0.45) {
      slick.hit = true;
      b.setVelocity(b.velocity.x + (Math.random() < 0.5 ? -1 : 1) * rnd(0.55, 0.9), b.velocity.y, b.velocity.z);
      g.showBanner('🛢️ SLIP!', 900); g.sfx.slip();
    }
  };
  // every frame
  P.onFrame = (dt, rolling) => {
    const t = performance.now() / 1000;
    if (P.box && boxMesh.visible) {
      boxMesh.rotation.set(t * 0.7, t * 1.3, 0);
      boxMesh.position.y = 0.26 + Math.sin(t * 3) * 0.05;
      boxGlow.position.copy(boxMesh.position); boxGlow.intensity = 1.5;
      if (P.box.taken) { P.box.t += dt; boxMesh.scale.setScalar(1 + P.box.t * 6); boxMesh.material.opacity = Math.max(0, 0.92 - P.box.t * 3); if (P.box.t > 0.3) hideBox(); }
      else if (rolling) {
        const b = g.ballBody.position, r = g.ballBody.radius;
        if (Math.hypot(b.x - P.box.x, b.z - P.box.z) < r + 0.2) { P.box.taken = true; P.box.t = 0; give(g.curPlayer()); }
      }
    } else boxMesh.material.opacity = 0.92;
    if (P.bombArmed && rolling) {
      bombMat.emissiveIntensity = (Math.sin(t * 20) + 1) * 0.5;
      if (g.ballBody.position.z < g.HEAD_Z + 0.25) { P.bombArmed = false; explode(); }
    }
    if (boomT >= 0) {
      boomT += dt; const k = boomT / 0.45;
      boom.scale.setScalar(0.2 + k * 1.3); boom.material.opacity = Math.max(0, 0.9 * (1 - k)); boomLight.intensity = Math.max(0, 25 * (1 - k));
      if (k >= 1) { boom.visible = false; boomT = -1; boomLight.intensity = 0; }
    }
    // fire trail
    if (P.active === 'fireball' && rolling) {
      ghostlyGlow.position.copy(g.ballMesh.position);
      trailAcc += dt;
      while (trailAcc > 0.016) {
        trailAcc -= 0.016;
        const s = trail[trailI++ % trail.length], bp = g.ballBody.position;
        s.m.position.set(bp.x + rnd(-0.06, 0.06), bp.y + rnd(-0.02, 0.1), bp.z + rnd(0, 0.1)); s.life = 0.45; s.m.visible = true;
        s.m.material.color.setHSL(rnd(0.02, 0.12), 1, 0.55);
      }
    }
    for (const s of trail) if (s.life > 0) {
      s.life -= dt; s.m.material.opacity = Math.max(0, s.life / 0.45); s.m.scale.setScalar(0.4 + s.life * 2); s.m.position.y += dt * 0.4;
      if (s.life <= 0) s.m.visible = false;
    }
  };
  // the roll is over: undo everything that was only for this throw
  P.endThrow = () => {
    const b = g.ballBody;
    if (b.radius !== g.BALL_R) b.setRadius(g.BALL_R);
    if (b.ballMass !== g.BALL_MASS) b.setMass(g.BALL_MASS);
    g.ballMesh.material = baseBallMat; bombMat.emissiveIntensity = 0; ghostlyGlow.intensity = 0;
    if (g.ballMesh.parent && g.ballMesh.parent.isScene) g.ballMesh.scale.setScalar(1);
    removeBumpers();
    for (const p of g.pins) if (p.body.pinMass !== PIN_MASS) setPinMass(p.body, PIN_MASS);
    g.scene.fog.near = g.fog.near; g.scene.fog.far = g.fog.far;
    slick = null; slickMesh.visible = false;
    P.active = null; P.bombArmed = false; P.curses = [];
    hideBox();
  };
  P.setMode = (m) => { P.mode = m; if (m !== 'party') { for (const p of g.players) { p.item = null; p.armed = null; p.curses = []; } P.endThrow(); } g.onChange(); };
  P.give = give;
  P.describe = (pl) => ({
    item: itemInfo(pl.item), armed: itemInfo(pl.armed),
    incoming: (pl.curses || []).map((c) => ITEMS[c].emoji + ' ' + ITEMS[c].name),
  });
  return P;
}
