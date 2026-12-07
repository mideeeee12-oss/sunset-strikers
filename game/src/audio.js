// Synthesised sounds, built with the Web Audio API: no audio files, no
// network. Whistle, boot on ball, and a crowd that swells after a goal.
export function makeAudio() {
  return { context: null, muted: false, cheerUntil: 0 };
}

/** Create the audio context on the first user gesture. */
export function ensureAudio(audio) {
  if (audio.context) {
    if (audio.context.state === 'suspended') void audio.context.resume();
    return;
  }
  try {
    const Context = window.AudioContext || window.webkitAudioContext;
    audio.context = new Context();
  } catch {
    audio.context = null;
  }
}

function tone(audio, frequency, duration, type, gainValue, when = 0) {
  if (!audio.context || audio.muted) return;
  const now = audio.context.currentTime + when;
  const oscillator = audio.context.createOscillator();
  const gain = audio.context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, now);
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(gainValue, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  oscillator.connect(gain).connect(audio.context.destination);
  oscillator.start(now);
  oscillator.stop(now + duration + 0.05);
}

function noise(audio, duration, gainValue, filterFrequency) {
  if (!audio.context || audio.muted) return;
  const now = audio.context.currentTime;
  const length = Math.floor(audio.context.sampleRate * duration);
  const buffer = audio.context.createBuffer(1, length, audio.context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  const source = audio.context.createBufferSource();
  source.buffer = buffer;
  const filter = audio.context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFrequency;
  const gain = audio.context.createGain();
  gain.gain.setValueAtTime(gainValue, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  source.connect(filter).connect(gain).connect(audio.context.destination);
  source.start(now);
}

/** A short thump for a kick, harder when `power` is high. */
export function playKick(audio, power = 0.5) {
  tone(audio, 150 + power * 60, 0.09, 'sine', 0.25 + power * 0.3);
  noise(audio, 0.06, 0.12 + power * 0.15, 900);
}

/** Two blasts: kick-off and full time. */
export function playWhistle(audio, long = false) {
  tone(audio, 2350, 0.28, 'square', 0.08);
  tone(audio, 2350, long ? 0.7 : 0.28, 'square', 0.08, 0.34);
}

/** The crowd rises for a few seconds after a goal. */
export function playCheer(audio) {
  if (!audio.context || audio.muted) return;
  audio.cheerUntil = performance.now() + 2600;
  noise(audio, 2.4, 0.22, 1100);
  noise(audio, 2.4, 0.1, 2400);
}

/** A soft click for menu keys. */
export function playClick(audio) {
  tone(audio, 660, 0.06, 'triangle', 0.12);
}
