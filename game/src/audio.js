// audio.js — tiny WebAudio bleeps, synthesised, no sound files.
// One job: feedback sounds for moves, shots, hits, misses and the tide.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.08, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, gain = 0.05, delay = 0) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const buffer = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const amp = ac.createGain();
  amp.gain.value = gain;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.05); },
  step() { noiseBurst(0.08, 0.02); },
  move() { tone(330, 0.12, 'triangle', 0.05, 440); },
  shoot() { tone(900, 0.16, 'sawtooth', 0.035, 300); noiseBurst(0.1, 0.03); },
  melee() { noiseBurst(0.14, 0.07); tone(180, 0.14, 'square', 0.04, 90); },
  hit() { tone(220, 0.18, 'square', 0.06, 110); noiseBurst(0.16, 0.06); },
  miss() { tone(520, 0.2, 'sine', 0.045, 240); },
  heal() { tone(523, 0.16, 'sine', 0.05); tone(784, 0.22, 'sine', 0.05, null, 0.1); },
  ability() { tone(440, 0.14, 'triangle', 0.06, 880); },
  death() { tone(320, 0.4, 'triangle', 0.07, 70); },
  tide() { noiseBurst(0.7, 0.035); tone(196, 0.6, 'sine', 0.04, 147); },
  turn() { tone(587, 0.1, 'triangle', 0.045); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, 'triangle', 0.06, null, i * 0.14)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.34, 'triangle', 0.06, null, i * 0.16)); },
  denied() { tone(160, 0.12, 'square', 0.04, 120); },
};
