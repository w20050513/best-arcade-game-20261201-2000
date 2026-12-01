// Synthesised sound effects: every sound is an oscillator or a burst of
// filtered noise made in code, so the game ships no audio files and makes
// no network request. The context starts on the first user gesture.
let ctx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function ensureContext() {
  if (ctx !== null) return ctx;
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return null;
  ctx = new AudioContext();
  return ctx;
}

/** Unlock audio from a user gesture (click or key press). */
export function unlockAudio() {
  const audio = ensureContext();
  if (audio && audio.state === 'suspended') void audio.resume();
}

function tone(freq, dur, type, gain, slideTo) {
  if (muted) return;
  const audio = ensureContext();
  if (!audio) return;
  const now = audio.currentTime;
  const osc = audio.createOscillator();
  const amp = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
  amp.gain.setValueAtTime(gain, now);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(amp).connect(audio.destination);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

function noise(dur, gain, freq) {
  if (muted) return;
  const audio = ensureContext();
  if (!audio) return;
  const now = audio.currentTime;
  const length = Math.max(1, Math.floor(audio.sampleRate * dur));
  const buffer = audio.createBuffer(1, length, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const src = audio.createBufferSource();
  src.buffer = buffer;
  const filter = audio.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = freq;
  const amp = audio.createGain();
  amp.gain.setValueAtTime(gain, now);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  src.connect(filter).connect(amp).connect(audio.destination);
  src.start(now);
}

export const sfx = {
  shoot() { tone(880, 0.07, 'square', 0.05, 440); },
  scatter() { noise(0.08, 0.06, 2400); },
  lance() { tone(220, 0.18, 'sawtooth', 0.06, 1100); },
  hit() { tone(320, 0.05, 'triangle', 0.07, 180); },
  explode() { noise(0.22, 0.12, 900); tone(140, 0.2, 'sine', 0.1, 50); },
  breach() { tone(110, 0.5, 'sawtooth', 0.16, 55); noise(0.3, 0.1, 500); },
  flare() { tone(520, 0.35, 'sine', 0.1, 1560); },
  ember() { tone(1320, 0.12, 'sine', 0.08, 1760); tone(1760, 0.16, 'sine', 0.06, 2340); },
  waveClear() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.14, 'triangle', 0.09), i * 90)); },
  gameOver() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'sawtooth', 0.08), i * 160)); },
};
