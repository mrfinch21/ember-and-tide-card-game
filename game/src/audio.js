// audio.js — tiny WebAudio synth: no files, no network. Each Current has a
// pitch family, so a play sounds like its suit before you read the card.

const SUIT_NOTES = {
  ember: [392, 494, 587],
  tide: [330, 415, 494],
  grove: [349, 440, 523],
  storm: [466, 587, 698],
};

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, start, length, type = 'triangle', gain = 0.08) {
  const ac = ensureContext();
  if (!ac || muted) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  const t = ac.currentTime + start;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(gain, t + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(amp).connect(ac.destination);
  osc.start(t);
  osc.stop(t + length + 0.05);
}

export function playCardSound(suit) {
  const notes = SUIT_NOTES[suit] ?? SUIT_NOTES.tide;
  tone(notes[0], 0, 0.16);
  tone(notes[1], 0.07, 0.2);
}

export function hitSound(big = false) {
  tone(big ? 98 : 147, 0, 0.22, 'sawtooth', big ? 0.12 : 0.06);
  tone(73, 0.02, 0.3, 'sine', 0.1);
}

export function shieldSound() {
  tone(880, 0, 0.18, 'sine', 0.06);
  tone(1175, 0.06, 0.22, 'sine', 0.05);
}

export function healSound() {
  tone(523, 0, 0.25, 'sine', 0.06);
  tone(784, 0.12, 0.35, 'sine', 0.06);
}

export function turnSound() {
  tone(262, 0, 0.14);
  tone(330, 0.09, 0.18);
}

export function winSound() {
  [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.14, 0.5, 'triangle', 0.09));
}

export function lossSound() {
  [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.18, 0.55, 'triangle', 0.08));
}
