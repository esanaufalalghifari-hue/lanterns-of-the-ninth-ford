// Synthesized WebAudio sound: no audio files, everything is oscillators and
// filtered noise. Starts lazily after the first user gesture.

let audioContext = null;
let muted = false;

export function ensureAudioStarted() {
  if (audioContext) {
    if (audioContext.state === 'suspended') audioContext.resume();
    return;
  }
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (Ctor) audioContext = new Ctor();
}

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function tone(freq, durationMs, type, volume, slideTo) {
  if (!audioContext || muted) return;
  const now = audioContext.currentTime;
  const osc = audioContext.createOscillator();
  const gain = audioContext.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), now + durationMs / 1000);
  gain.gain.setValueAtTime(volume || 0.12, now);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + durationMs / 1000);
  osc.connect(gain).connect(audioContext.destination);
  osc.start(now);
  osc.stop(now + durationMs / 1000 + 0.02);
}

function noiseBurst(durationMs, volume, filterFreq) {
  if (!audioContext || muted) return;
  const now = audioContext.currentTime;
  const length = Math.max(1, Math.floor(audioContext.sampleRate * durationMs / 1000));
  const buffer = audioContext.createBuffer(1, length, audioContext.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = audioContext.createBufferSource();
  source.buffer = buffer;
  const filter = audioContext.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq || 900;
  const gain = audioContext.createGain();
  gain.gain.value = volume || 0.14;
  source.connect(filter).connect(gain).connect(audioContext.destination);
  source.start(now);
}

export const sound = {
  select() { tone(660, 70, 'triangle', 0.07); },
  step() { noiseBurst(45, 0.05, 420); },
  bow() { noiseBurst(160, 0.12, 1800); tone(320, 140, 'sawtooth', 0.03, 140); },
  ember() { noiseBurst(260, 0.13, 700); tone(210, 240, 'triangle', 0.07, 90); },
  wave() { noiseBurst(320, 0.13, 520); },
  hit() { tone(150, 150, 'square', 0.1, 70); noiseBurst(110, 0.13, 300); },
  crit() { tone(880, 180, 'square', 0.09, 1320); noiseBurst(160, 0.14, 500); },
  miss() { noiseBurst(190, 0.09, 2400); },
  heal() { tone(523, 220, 'sine', 0.09); setTimeout(() => tone(784, 300, 'sine', 0.09), 110); },
  death() { tone(300, 420, 'triangle', 0.11, 60); noiseBurst(320, 0.08, 380); },
  bell() {
    tone(196, 1500, 'sine', 0.2);
    tone(294, 1200, 'sine', 0.11);
    tone(587, 800, 'sine', 0.05);
    noiseBurst(500, 0.06, 240);
  },
  tollWarn() { tone(392, 500, 'sine', 0.1); setTimeout(() => tone(392, 500, 'sine', 0.08), 320); },
  victory() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 420, 'triangle', 0.11), i * 150)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 520, 'triangle', 0.11), i * 210)); },
  boon() { tone(659, 260, 'triangle', 0.1); setTimeout(() => tone(988, 380, 'triangle', 0.1), 130); },
};
