// Sound effects, all synthesised with the Web Audio API (no audio files to load or license).
// Browsers only allow sound after someone clicks or presses a key on the page, so call unlock() from input.

let ctx = null, master = null, noiseBuf = null, muted = false;
try { muted = localStorage.getItem('bowlMuted') === '1'; } catch (e) {}

function init() {
  if (ctx) return true;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
  ctx = new AC();
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(ctx.destination);
  master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(comp);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return true;
}
const ok = () => ctx && ctx.state === 'running' && !muted;
export const played = {};   // how often each sound played (handy for testing)
const count = (n) => { played[n] = (played[n] || 0) + 1; };

export function unlock() { if (init() && ctx.state === 'suspended') ctx.resume(); }
export const needsUnlock = () => !ctx || ctx.state !== 'running';
export const isMuted = () => muted;
export function setMuted(m) {
  muted = m; try { localStorage.setItem('bowlMuted', m ? '1' : '0'); } catch (e) {}
  if (master) master.gain.setTargetAtTime(m ? 0 : 0.8, ctx.currentTime, 0.02);
  if (m) roll(0);
}

// ---- building blocks ----
function tone({ type = 'sine', f = 440, f2 = null, t = 0, dur = 0.2, vol = 0.3, attack = 0.005, dest = master }) {
  const o = ctx.createOscillator(), g = ctx.createGain(), t0 = ctx.currentTime + t;
  o.type = type; o.frequency.setValueAtTime(f, t0);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(dest); o.start(t0); o.stop(t0 + dur + 0.05);
}
function noise({ t = 0, dur = 0.2, vol = 0.3, filter = 'bandpass', f = 1000, f2 = null, q = 1, attack = 0.003 }) {
  const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(), t0 = ctx.currentTime + t;
  s.buffer = noiseBuf; s.playbackRate.value = 0.8 + Math.random() * 0.4;
  fl.type = filter; fl.frequency.setValueAtTime(f, t0); fl.Q.value = q;
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(fl); fl.connect(g); g.connect(master); s.start(t0, Math.random()); s.stop(t0 + dur + 0.05);
}
const notes = (list, { type = 'square', step = 0.09, dur = 0.16, vol = 0.12, t = 0 } = {}) =>
  list.forEach((f, i) => tone({ type, f, t: t + i * step, dur, vol }));

// ---- the rolling ball: a looped rumble whose loudness and pitch follow the ball's speed ----
let rollSrc = null, rollGain = null, rollFilter = null, rumble = null, rumbleGain = null;
export function roll(speed, inGutter = false) {
  if (!ok() || speed < 0.3) {
    if (rollGain && ctx) { rollGain.gain.setTargetAtTime(0, ctx.currentTime, 0.08); rumbleGain.gain.setTargetAtTime(0, ctx.currentTime, 0.08); }
    return;
  }
  if (!rollSrc) {
    rollSrc = ctx.createBufferSource(); rollSrc.buffer = noiseBuf; rollSrc.loop = true;
    rollFilter = ctx.createBiquadFilter(); rollFilter.type = 'lowpass'; rollFilter.Q.value = 0.7;
    rollGain = ctx.createGain(); rollGain.gain.value = 0;
    rollSrc.connect(rollFilter); rollFilter.connect(rollGain); rollGain.connect(master); rollSrc.start();
    rumble = ctx.createOscillator(); rumble.type = 'sine'; rumbleGain = ctx.createGain(); rumbleGain.gain.value = 0;
    rumble.connect(rumbleGain); rumbleGain.connect(master); rumble.start();
  }
  const k = Math.min(1, speed / 9), t = ctx.currentTime;
  rollFilter.frequency.setTargetAtTime(inGutter ? 380 + 200 * k : 180 + 320 * k, t, 0.05);
  rollGain.gain.setTargetAtTime((inGutter ? 0.5 : 0.32) * (0.3 + 0.7 * k), t, 0.05);
  rumble.frequency.setTargetAtTime(38 + 30 * k, t, 0.05);
  rumbleGain.gain.setTargetAtTime(0.22 * (0.3 + 0.7 * k), t, 0.05);
}

// ---- one-shots ----
export function release() { if (!ok()) return; count('release'); tone({ f: 95, f2: 40, dur: 0.18, vol: 0.5 }); noise({ filter: 'lowpass', f: 600, dur: 0.12, vol: 0.25 }); }
// wooden pin "tok": a couple of resonant partials plus a click of noise; strength 0..1
export function pinHit(strength) {
  if (!ok()) return; count('pinHit');
  const v = 0.05 + 0.3 * Math.min(1, strength), base = 1100 + Math.random() * 900;
  tone({ type: 'triangle', f: base, f2: base * 0.92, dur: 0.07 + 0.05 * strength, vol: v });
  tone({ type: 'sine', f: base * 2.3, dur: 0.05, vol: v * 0.5 });
  noise({ f: 2500 + Math.random() * 1500, q: 2, dur: 0.035, vol: v * 0.8 });
}
// the ball crashing into the rack
export function impact(strength) {
  if (!ok()) return; count('impact');
  const v = 0.25 + 0.4 * Math.min(1, strength);
  tone({ f: 140, f2: 55, dur: 0.22, vol: v });
  noise({ filter: 'lowpass', f: 1800, f2: 400, dur: 0.25, vol: v * 0.7 });
  for (let i = 0; i < 4; i++) setTimeout(() => pinHit(0.6 + Math.random() * 0.4), i * 25);
}
export function gutter() { if (!ok()) return; count('gutter'); tone({ f: 70, f2: 45, dur: 0.25, vol: 0.35 }); noise({ filter: 'bandpass', f: 500, q: 3, dur: 0.15, vol: 0.2 }); }
function crowd(dur, vol) {
  noise({ f: 1400, f2: 1100, q: 0.6, dur, vol, attack: 0.25 });
  noise({ f: 2600, f2: 2000, q: 0.8, dur: dur * 0.8, vol: vol * 0.6, attack: 0.2 });
}
export function strike() {
  if (!ok()) return; count('strike');
  notes([523, 659, 784, 1047, 1319], { step: 0.08, dur: 0.22 });
  notes([1047, 1319], { type: 'triangle', step: 0.0, dur: 0.6, vol: 0.08, t: 0.42 });
  crowd(1.8, 0.22);
}
export function spare() { if (!ok()) return; count('spare'); notes([587, 740, 880, 1175], { step: 0.08, dur: 0.2 }); crowd(1.2, 0.15); }
export function good() { if (!ok()) return; count('good'); notes([660, 880], { type: 'triangle', step: 0.1, dur: 0.18, vol: 0.12 }); }
export function miss() {
  if (!ok()) return; count('miss');
  tone({ type: 'sawtooth', f: 330, f2: 300, dur: 0.3, vol: 0.08 });
  tone({ type: 'sawtooth', f: 262, f2: 196, t: 0.32, dur: 0.55, vol: 0.08 });
}
export function pickup() { if (!ok()) return; count('pickup'); notes([988, 1319, 1760, 2349], { type: 'triangle', step: 0.05, dur: 0.14, vol: 0.12 }); }
export function useItem() { if (!ok()) return; count('useItem'); noise({ f: 500, f2: 3000, q: 2, dur: 0.35, vol: 0.25, attack: 0.05 }); notes([784, 1175], { type: 'square', step: 0.07, dur: 0.12, vol: 0.08, t: 0.15 }); }
export function curse() { if (!ok()) return; count('curse'); notes([440, 415, 392, 370], { type: 'sawtooth', step: 0.09, dur: 0.16, vol: 0.06 }); }
export function boom() {
  if (!ok()) return; count('boom');
  tone({ f: 90, f2: 30, dur: 0.7, vol: 0.6 });
  noise({ filter: 'lowpass', f: 2500, f2: 150, dur: 0.9, vol: 0.6, attack: 0.002 });
}
export function slip() { if (!ok()) return; count('slip'); noise({ f: 2500, f2: 600, q: 4, dur: 0.3, vol: 0.2 }); tone({ type: 'sine', f: 900, f2: 300, dur: 0.3, vol: 0.1 }); }
export function click() { if (!ok()) return; count('click'); tone({ type: 'square', f: 1200, dur: 0.04, vol: 0.06 }); }
export function start() { if (!ok()) return; count('start'); notes([392, 523, 659, 784], { step: 0.1, dur: 0.18, vol: 0.1 }); }
export function fanfare() {
  if (!ok()) return; count('fanfare');
  notes([523, 523, 523, 659, 784, 659, 784], { step: 0.13, dur: 0.16, vol: 0.12 });
  notes([1047], { type: 'triangle', dur: 0.9, vol: 0.12, t: 0.95 });
  crowd(2.4, 0.2);
}
