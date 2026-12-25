// Bowler characters: a roster of Mixamo characters with pixel-art textures,
// shared Mixamo animations and a procedural bowling throw.
//
// To add a character: put its .glb (Mixamo rig, T-pose) in assets/roster/,
// add a line to ROSTER below and to ROSTER in phone.html, and add a portrait
// (assets/roster/<id>.png) for the phone's character select.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const BASE = 'assets/roster/';
export const ROSTER = [
  { id: 'michelle', name: 'Michelle', file: 'Michelle.glb', height: 1.68, color: '#f2c14e' },
  { id: 'vanguard', name: 'Vanguard', file: 'Soldier.glb', height: 1.86, turn: true, color: '#6b8f4e' },
  { id: 'dapper', name: 'Mr. Dapper', file: 'Dapper.glb', height: 1.8, color: '#b0705a' },
  // faceless mannequins, painted: [colour for the body, colour for the joints]
  // (their bones are oriented differently inside, so animations are retargeted in world space)
  { id: 'crash', name: 'Crash', file: 'XBot.glb', height: 1.78, color: '#f2c14e', paint: ['#f2c14e', '#26262e'], worldRetarget: true },
  { id: 'dot', name: 'Dot', file: 'YBot.glb', height: 1.7, color: '#5ad1c9', paint: ['#5ad1c9', '#e0569c'], worldRetarget: true },
  // Quaternius "Ultimate Modular Men/Women" (CC0): flat-coloured models that bring their own Idle and Wave
  // animations. Their main bones were renamed to the Mixamo names when converted (see README).
  { id: 'leo', name: 'Leo', file: 'q/M_Casual2.glb', height: 1.78, color: '#c84a3a', own: true },
  { id: 'kai', name: 'Kai', file: 'q/M_CasualHoodie.glb', height: 1.78, color: '#6a4fa0', own: true },
  { id: 'rio', name: 'Rio', file: 'q/M_Beach.glb', height: 1.78, color: '#d0504a', own: true },
  { id: 'spike', name: 'Spike', file: 'q/M_Punk.glb', height: 1.78, color: '#d02a3a', own: true },
  { id: 'grant', name: 'Mr. Grant', file: 'q/M_Suit.glb', height: 1.78, color: '#3a3f55', own: true },
  { id: 'bo', name: 'Bo', file: 'q/M_Worker.glb', height: 1.78, color: '#e08a20', own: true },
  { id: 'king', name: 'The King', file: 'q/M_King.glb', height: 1.78, color: '#d9a520', own: true },
  { id: 'cosmo', name: 'Cosmo', file: 'q/M_Spacesuit.glb', height: 1.78, color: '#e06a2a', own: true },
  { id: 'ava', name: 'Ava', file: 'q/W_Casual.glb', height: 1.68, color: '#e07a3a', own: true },
  { id: 'rosa', name: 'Rosa', file: 'q/W_Formal.glb', height: 1.68, color: '#3e8a4a', own: true },
  { id: 'roxy', name: 'Roxy', file: 'q/W_Punk.glb', height: 1.68, color: '#c02aa0', own: true },
  { id: 'vale', name: 'Ms. Vale', file: 'q/W_Suit.glb', height: 1.68, color: '#3a3f55', own: true },
  { id: 'jo', name: 'Jo', file: 'q/W_Worker.glb', height: 1.68, color: '#e08a20', own: true },
  { id: 'hazel', name: 'Hazel', file: 'q/W_Witch.glb', height: 1.68, color: '#6a3aa0', own: true },
  { id: 'nova', name: 'Nova', file: 'q/W_SciFi.glb', height: 1.68, color: '#2a8ac0', own: true },
];
export const OUTLINE = { thickness: 0.0035, color: [0.06, 0.04, 0.09] };
const TEX_SIZE = 96;                      // smaller = chunkier pixels on the characters

export const randomCharacter = () => ROSTER[Math.floor(Math.random() * ROSTER.length)].id;
export const characterInfo = (id) => ROSTER.find((r) => r.id === id) || ROSTER[0];

// ---------------------------------------------------------------- assets
let A = null;
function pixelate(tex) {
  const c = document.createElement('canvas'); c.width = c.height = TEX_SIZE;
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(tex.image, 0, 0, TEX_SIZE, TEX_SIZE);
  const d = g.getImageData(0, 0, TEX_SIZE, TEX_SIZE);
  for (let i = 0; i < d.data.length; i += 4) for (let k = 0; k < 3; k++) d.data[i + k] = Math.min(255, Math.round(d.data[i + k] / 20) * 20 + 6);
  g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.flipY = tex.flipY; t.wrapS = tex.wrapS; t.wrapT = tex.wrapT;
  t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  return t;
}
// a flat colour with a few pixel-art speckles, for the mannequins
function paintTex(hex) {
  const c = document.createElement('canvas'); c.width = c.height = 16;
  const g = c.getContext('2d'); g.fillStyle = hex; g.fillRect(0, 0, 16, 16);
  const base = new THREE.Color(hex);
  for (let k = 0; k < 40; k++) { const d = base.clone().offsetHSL(0, 0, (Math.random() - 0.5) * 0.12); g.fillStyle = '#' + d.getHexString(); g.fillRect(Math.floor(Math.random() * 16), Math.floor(Math.random() * 16), 1 + (k % 2), 1); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4);
  t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  return t;
}
// Mixamo bones are called "mixamorigHips" etc.; Ready Player Me ones just "Hips"
const prefixOf = (root) => (root.getObjectByName('mixamorigHips') ? 'mixamorig' : '');

// Keep only rotations, so one animation fits every character's proportions. Bone names are
// renamed to the target's naming, and the hips are retargeted: each skeleton's root is oriented
// differently, so the hip rotation is corrected from the source's rest pose to the target's.
function retarget(clip, srcRoot, tgtRoot) {
  const sp = prefixOf(srcRoot), tp = prefixOf(tgtRoot);
  const c = clip.clone();
  c.tracks = c.tracks.filter((t) => t.name.endsWith('.quaternion') && tgtRoot.getObjectByName(tp + t.name.slice(sp.length).split('.')[0]));
  for (const t of c.tracks) t.name = tp + t.name.slice(sp.length);
  const hips = c.tracks.find((t) => t.name === tp + 'Hips.quaternion');
  if (hips && srcRoot !== tgtRoot) {
    const sb = srcRoot.getObjectByName(sp + 'Hips').quaternion, tb = tgtRoot.getObjectByName(tp + 'Hips').quaternion;
    const corr = tb.clone().multiply(sb.clone().invert()), q = new THREE.Quaternion();
    const v = hips.values.slice();
    for (let i = 0; i < v.length; i += 4) { q.fromArray(v, i).premultiply(corr); q.toArray(v, i); }
    hips.values = v;
  }
  return c;
}

// World-space retargeting, for skeletons whose bones are oriented differently from the source:
// both skeletons stand in the same T-pose at rest, so each bone copies the source bone's
// rotation away from its rest pose, measured in the character's own space.
function worldRetarget(clip, srcRoot, tgtRoot, srcTPose, fps = 30) {
  const sp = prefixOf(srcRoot), tp = prefixOf(tgtRoot);
  const src = SkeletonUtils.clone(srcRoot), tgt = SkeletonUtils.clone(tgtRoot);
  src.updateMatrixWorld(true); tgt.updateMatrixWorld(true);
  const rel = (root, o) => root.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(o.getWorldQuaternion(new THREE.Quaternion()));
  const tBones = []; tgt.traverse((o) => { if (o.isBone) tBones.push(o); });   // parents come before children
  const pairs = tBones.map((b) => ({ b, s: src.getObjectByName(sp + b.name.slice(tp.length)) })).filter((p) => p.s && p.s.isBone);
  if (srcTPose) { const m = new THREE.AnimationMixer(src); m.clipAction(srcTPose).play(); m.update(0); src.updateMatrixWorld(true); }
  const restS = new Map(pairs.map((p) => [p.b, rel(src, p.s)])), restT = new Map(tBones.map((b) => [b, rel(tgt, b)]));
  // the two skeletons may face different ways at rest: F turns the source's frame into the target's
  const frame = (root, pre) => {
    const pos = (n) => root.getObjectByName(pre + n).getWorldPosition(new THREE.Vector3());
    const inv = root.getWorldQuaternion(new THREE.Quaternion()).invert();
    const x = pos('LeftForeArm').sub(pos('LeftArm')).applyQuaternion(inv).normalize();
    const y = pos('Spine2').sub(pos('Hips')).applyQuaternion(inv);
    y.sub(x.clone().multiplyScalar(y.dot(x))).normalize();
    return new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y));
  };
  const F = new THREE.Quaternion().setFromRotationMatrix(frame(tgt, tp).multiply(frame(src, sp).transpose()));
  const Fi = F.clone().invert();
  const mixer = new THREE.AnimationMixer(src); mixer.clipAction(clip).play();
  const n = Math.max(2, Math.round(clip.duration * fps) + 1), times = [], vals = new Map(pairs.map((p) => [p.b, []]));
  for (let i = 0; i < n; i++) {
    const t = Math.min(clip.duration, i / fps); times.push(t);
    mixer.setTime(t); src.updateMatrixWorld(true);
    const glob = new Map();
    for (const b of tBones) {
      const p = pairs.find((x) => x.b === b);
      const parentG = glob.get(b.parent) || (b.parent && b.parent.isBone ? restT.get(b.parent) : rel(tgt, b.parent));
      let g;
      if (p) g = F.clone().multiply(rel(src, p.s).multiply(restS.get(b).clone().invert())).multiply(Fi).multiply(restT.get(b));
      else g = parentG.clone().multiply(b.quaternion);
      glob.set(b, g);
      if (p) vals.get(b).push(...parentG.clone().invert().multiply(g).toArray());
    }
  }
  const tracks = pairs.map((p) => new THREE.QuaternionKeyframeTrack(p.b.name + '.quaternion', times, vals.get(p.b)));
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}

export async function loadCharacterAssets() {
  const loader = new GLTFLoader();
  // A character whose file is missing is skipped (the public repo leaves out models that can't be shared)
  const loaded = await Promise.allSettled(ROSTER.map((r) => loader.loadAsync(BASE + r.file)));
  for (let i = ROSTER.length - 1; i >= 0; i--) if (loaded[i].status !== 'fulfilled') { console.warn('Character not found, skipped:', ROSTER[i].file); ROSTER.splice(i, 1); loaded.splice(i, 1); }
  if (!ROSTER.length) throw new Error('No character models found in assets/roster');
  const gltfs = loaded.map((l) => l.value);
  A = { models: {}, clips: {}, scale: {}, prefix: {} };
  ROSTER.forEach((r, i) => {
    let root = gltfs[i].scene;
    if (r.turn) {   // this model was made facing the other way: wrap it so it faces +Z like the rest
      const w = new THREE.Group(); root.rotation.y += Math.PI; w.add(root); w.updateMatrixWorld(true);
      gltfs[i].scene = root = w;
    }
    root.traverse((o) => {
      if (!o.isMesh) return;
      const old = o.material;
      if (r.own) {   // flat colours: give each a pixel-speckle paint of its own colour, a touch brighter
        const c = old.color.clone(); c.offsetHSL(0, 0.05, 0.06);
        o.material = new THREE.MeshLambertMaterial({ map: paintTex('#' + c.getHexString()) });
      } else if (r.paint) o.material = new THREE.MeshLambertMaterial({ map: paintTex(/joint/i.test(old.name) ? r.paint[1] : r.paint[0]) });
      else o.material = old.map ? new THREE.MeshLambertMaterial({ map: pixelate(old.map) }) : new THREE.MeshLambertMaterial({ color: old.color });
      o.material.userData.outlineParameters = OUTLINE;
      o.frustumCulled = false;
    });
    A.prefix[r.id] = prefixOf(root);
    const box = new THREE.Box3().setFromObject(root);
    A.scale[r.id] = r.height / (box.max.y - box.min.y);
    A.models[r.id] = root;
  });
  // shared animations, each taken from the character that has it, retargeted to every character
  const source = (name) => { const i = gltfs.findIndex((g, k) => !ROSTER[k].own && g.animations.some((c) => c.name === name)); return { clip: gltfs[i].animations.find((c) => c.name === name), root: gltfs[i].scene, tpose: gltfs[i].animations.find((c) => c.name === 'TPose') }; };
  // shared Idle and cheer (samba) clips for the Mixamo-style characters, if any are present
  const shared = ROSTER.some((r) => !r.own);
  const idle = shared && source('Idle'), samba = shared && source('SambaDance');
  const cheerClip = shared && THREE.AnimationUtils.subclip(samba.clip, 'cheer', 30, 150, 30);   // a 4 s bit of samba
  ROSTER.forEach((r, i) => {
    if (r.own) { const own = (n) => gltfs[i].animations.find((c) => c.name === n); A.clips[r.id] = { idle: own('Idle'), cheer: own('Wave') }; return; }
    A.clips[r.id] = r.worldRetarget
      ? { idle: worldRetarget(idle.clip, idle.root, A.models[r.id], idle.tpose), cheer: worldRetarget(cheerClip, samba.root, A.models[r.id], samba.tpose) }
      : { idle: retarget(idle.clip, idle.root, A.models[r.id]), cheer: retarget(cheerClip, samba.root, A.models[r.id]) };
  });
  return A;
}

// ---------------------------------------------------------------- poses
// Poses are lists of [bone, worldAxis, angle] applied on top of the idle pose, for a character facing +Z.
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const POSES = {
  back: [['Spine', X, 0.2], ['RightArm', X, 1.2], ['RightForeArm', X, 0.1],
    ['LeftArm', Z, 0.6], ['LeftArm', X, -0.35], ['LeftUpLeg', X, -0.35], ['LeftLeg', X, 0.5], ['RightUpLeg', X, 0.15], ['RightLeg', X, 0.35], ['Head', X, -0.2]],
  release: [['Spine', X, 0.42], ['Spine1', X, 0.1], ['Head', X, -0.42], ['RightArm', X, -1.15], ['RightForeArm', X, -0.1],
    ['LeftArm', Z, 1.15], ['LeftArm', X, 0.3], ['LeftForeArm', Z, 0.3],
    ['LeftUpLeg', X, -0.95], ['LeftLeg', X, 1.15], ['LeftFoot', X, -0.2],
    ['RightUpLeg', X, 0.7], ['RightUpLeg', Z, 0.3], ['RightLeg', X, 0.5], ['RightFoot', X, 0.6]],
  // a big stretch with arms overhead (an idle fidget)
  stretch: [['Spine', X, -0.18], ['Head', X, -0.3], ['RightArm', X, -2.6], ['LeftArm', X, -2.6], ['RightForeArm', X, -0.35], ['LeftForeArm', X, -0.35]],
  slump: [['Spine', X, 0.3], ['Spine1', X, 0.15], ['Head', X, 0.55], ['LeftArm', X, -0.25], ['RightArm', X, -0.25],
    ['LeftForeArm', X, -0.3], ['RightForeArm', X, -0.3], ['LeftUpLeg', X, -0.1], ['LeftLeg', X, 0.2], ['RightUpLeg', X, -0.1], ['RightLeg', X, 0.2]],
};
const POSE_DROP = { back: 0.06, release: 0.2, slump: 0.04, stretch: -0.02 };   // how far the hips sink in each pose
const _q = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _gq = new THREE.Quaternion();
const _hp = new THREE.Vector3(), _fw = new THREE.Vector3(), _dir = new THREE.Vector3();
function rot(bone, axis, angle) {
  bone.parent.getWorldQuaternion(_pq);
  bone.quaternion.premultiply(_q.setFromAxisAngle(axis.clone().applyQuaternion(_pq.invert()), angle));
  bone.updateMatrixWorld(true);
}
function bonesOf(root) { const m = {}; root.traverse((o) => { if (o.isBone) m[o.name] = o; }); return m; }
const poseCache = {};
function computePoses(id) {
  if (poseCache[id]) return poseCache[id];
  const B = (n) => A.prefix[id] + n;
  const tmp = SkeletonUtils.clone(A.models[id]);
  tmp.scale.setScalar(A.scale[id]);
  const mixer = new THREE.AnimationMixer(tmp); mixer.clipAction(A.clips[id].idle).play(); mixer.update(0);
  tmp.updateMatrixWorld(true);
  const bones = bonesOf(tmp), base = {};
  for (const n in bones) base[n] = bones[n].quaternion.clone();
  const out = {};
  for (const [name, ops] of Object.entries(POSES)) {
    for (const n in bones) bones[n].quaternion.copy(base[n]);
    tmp.updateMatrixWorld(true);
    for (const [b, ax, ang] of ops) if (bones[B(b)]) rot(bones[B(b)], ax, ang);
    const q = {}; for (const [b] of ops) if (bones[B(b)]) q[B(b)] = bones[B(b)].quaternion.clone();
    tmp.position.y = -POSE_DROP[name]; tmp.updateMatrixWorld(true);
    const hand = new THREE.Vector3(); bones[B('RightHand')].getWorldPosition(hand);
    tmp.position.y = 0;
    out[name] = { q, hand };
  }
  out.boneNames = [...new Set(Object.values(POSES).flat().map((o) => B(o[0])))];
  poseCache[id] = out;
  return out;
}

// ---------------------------------------------------------------- bowler
const ease = (t) => t * t * (3 - 2 * t);
const T1 = 0.24, T2 = 0.44, T3 = 1.5, T4 = 2.0;   // throw timeline: backswing, release, hold, back to idle

export class Bowler {
  constructor(charId) {
    this.group = new THREE.Group();
    this.state = 'idle'; this.t = 0; this.heldBall = null;
    this.setCharacter(charId);
  }
  setCharacter(id) {
    id = characterInfo(id).id;
    if (this.charId === id) return;
    const ball = this.heldBall; if (ball) this.dropBall();
    if (this.model) this.group.remove(this.model);
    this.charId = id;
    this.model = SkeletonUtils.clone(A.models[id]);
    this.model.scale.setScalar(A.scale[id]);
    this.model.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
    this.group.add(this.model);
    this.bones = bonesOf(this.model);
    this.hand = this.bones[A.prefix[id] + 'RightHand'];
    this.mixer = new THREE.AnimationMixer(this.model);
    this.idle = this.mixer.clipAction(A.clips[id].idle); this.idle.play();
    this.idle.time = Math.random() * A.clips[id].idle.duration;
    this.cheerAction = this.mixer.clipAction(A.clips[id].cheer);
    const cd = A.clips[id].cheer.duration;   // short cheers (a wave) repeat to fill the celebration
    if (cd < 3) this.cheerAction.setLoop(THREE.LoopRepeat, Math.ceil(3.6 / cd)); else this.cheerAction.setLoop(THREE.LoopOnce);
    this.poses = computePoses(id);
    this.state = 'idle';
    if (ball) this.holdBall(ball);
  }
  // where the right hand ends up at the release, relative to the root (character facing +Z)
  get releaseHand() { return this.poses.release.hand; }

  holdBall(mesh) {
    this.heldBall = mesh;
    const s = new THREE.Vector3(); this.model.updateMatrixWorld(true); this.hand.getWorldScale(s);
    mesh.scale.setScalar(1 / s.x); mesh.position.set(0, 0.11 / s.x, 0.03 / s.x); mesh.quaternion.identity();
    this.hand.add(mesh);
  }
  dropBall() { if (this.heldBall) { this.heldBall.parent && this.heldBall.parent.remove(this.heldBall); this.heldBall.scale.setScalar(1); this.heldBall = null; } }

  // --- animation states ---
  //  grip:    thumb is on the pad -> swing back and hold there
  //  release: forward swing; the ball leaves the hand at the bottom
  //  throw:   grip + release in one go (keyboard / no grip message)
  grip() { if (['idle', 'slump', 'cheer', 'fidget'].includes(this.state)) { this.stopCheer(); this.state = 'grip'; this.t = 0; } }
  ungrip() { if (this.state === 'grip') { this.state = 'ungrip'; this.t = 0; } }
  release(onRelease) {
    const fromGrip = this.state === 'grip' && (this.gripW || 0) > 0.5;
    this.onRelease = onRelease; this.released = false;
    this.state = 'throw'; this.t = fromGrip ? T1 : 0;
  }
  throw(onRelease) { this.stopCheer(); this.state = 'throw'; this.t = 0; this.onRelease = onRelease; this.released = false; }
  cheer() { this.state = 'cheer'; this.t = 0; this.cheerAction.reset().fadeIn(0.25).play(); this.idle.fadeOut(0.25); }
  stopCheer() { if (this.cheerAction.isRunning()) { this.cheerAction.fadeOut(0.2); this.idle.reset().fadeIn(0.2).play(); } }
  slump() { this.stopCheer(); this.state = 'slump'; this.t = 0; }
  // an idle fidget: characters with their own wave sometimes wave, otherwise a big stretch
  fidget() {
    if (this.state !== 'idle') return;
    if (A.clips[this.charId].cheer.duration < 3 && Math.random() < 0.5) { this.cheer(); this.t = 1.8; return; }   // a short wave
    this.state = 'fidget'; this.t = 0;
  }
  // turn the head towards a point in the world (or null to look ahead)
  lookAt(v) { this.lookTarget = v; }
  toIdle() { this.stopCheer(); this.state = 'idle'; this.model.position.y = 0; this.gripW = 0; }

  applyPose(to, w, from) {
    const P = this.poses, bones = this.bones;
    for (const n of P.boneNames) {
      const b = bones[n]; if (!b) continue;
      const tq = P[to].q[n] || b.quaternion;
      if (from) { const fq = P[from].q[n] || b.quaternion; b.quaternion.copy(fq).slerp(tq, w); }
      else b.quaternion.slerp(tq, w);
    }
  }

  update(dt) {
    this.mixer.update(dt);
    this.t += dt;
    const t = this.t;
    let drop = 0;
    switch (this.state) {
      case 'cheer':
        if (t > 3.6) { this.stopCheer(); this.state = 'idle'; }
        break;
      case 'grip': {
        const w = ease(Math.min(1, t / 0.35)); this.gripW = w;
        this.applyPose('back', w * (0.92 + 0.08 * Math.sin(t * 5)));
        drop = POSE_DROP.back * w; break;
      }
      case 'ungrip': {
        const w = (this.gripW || 0) * (1 - ease(Math.min(1, t / 0.3)));
        this.applyPose('back', w); drop = POSE_DROP.back * w;
        if (t >= 0.3) { this.state = 'idle'; this.gripW = 0; }
        break;
      }
      case 'fidget': {
        const w = t < 0.5 ? ease(t / 0.5) : t < 1.6 ? 1 : 1 - ease(Math.min(1, (t - 1.6) / 0.5));
        this.applyPose('stretch', w); drop = POSE_DROP.stretch * w;
        if (t > 2.1) this.state = 'idle';
        break;
      }
      case 'slump': {
        const w = t < 0.35 ? ease(t / 0.35) : t < 1.9 ? 1 : 1 - ease(Math.min(1, (t - 1.9) / 0.4));
        this.applyPose('slump', w); drop = POSE_DROP.slump * w;
        if (t > 2.3) this.state = 'idle';
        break;
      }
      case 'throw': {
        let w;
        if (t < T1) { w = ease(t / T1); this.applyPose('back', w); drop = POSE_DROP.back * w; }
        else if (t < T2) { w = ease((t - T1) / (T2 - T1)); this.applyPose('release', w, 'back'); drop = POSE_DROP.back + (POSE_DROP.release - POSE_DROP.back) * w; }
        else if (t < T3) { this.applyPose('release', 1); drop = POSE_DROP.release; }
        else if (t < T4) { w = 1 - ease((t - T3) / (T4 - T3)); this.applyPose('release', w); drop = POSE_DROP.release * w; }
        else { this.state = 'idle'; this.gripW = 0; }
        if (!this.released && t >= T2) { this.released = true; this.dropBall(); if (this.onRelease) this.onRelease(); }
        break;
      }
    }
    this.model.position.y = -drop;
    this.updateLook(dt);
  }
  // head tracking, layered on top of the animation (only while standing around)
  updateLook(dt) {
    const head = this.bones[A.prefix[this.charId] + 'Head'], neck = this.bones[A.prefix[this.charId] + 'Neck'];
    let want = 0;
    if (this.lookTarget && head && (this.state === 'idle' || this.state === 'cheer')) {
      this.group.updateMatrixWorld(true);
      head.getWorldPosition(_hp);
      _fw.set(0, 0, 1).applyQuaternion(this.group.getWorldQuaternion(_gq)); _fw.y = 0;
      _dir.copy(this.lookTarget).sub(_hp); _dir.y = 0;
      if (_dir.lengthSq() > 1e-4 && _fw.lengthSq() > 1e-4) {
        _fw.normalize(); _dir.normalize();
        want = Math.atan2(_fw.x * _dir.z - _fw.z * _dir.x, _fw.x * _dir.x + _fw.z * _dir.z) * -1;
        want = Math.max(-1.1, Math.min(1.1, want));
      }
    }
    this.lookYaw = (this.lookYaw || 0) + (want - (this.lookYaw || 0)) * Math.min(1, dt * 4);
    if (Math.abs(this.lookYaw) < 0.005 || !head) return;
    if (neck) rot(neck, Y, this.lookYaw * 0.4);
    rot(head, Y, this.lookYaw * 0.6);
  }
  dispose() { this.group.parent && this.group.parent.remove(this.group); }
}
