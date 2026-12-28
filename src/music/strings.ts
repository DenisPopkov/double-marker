import { harmonic, centsOf, type PartialMark } from './partials';
import { frequency } from './guitar';

export type Colour =
  | PartialMark
  | 'plain'
  | 'tap'
  | 'quiet'
  | 'muted'
  | 'round'
  | 'bright'
  | 'attack'
  | 'overdrive'
  | 'fuzz'
  | 'distortion'
  | 'tremolo'
  | 'vibrato'
  | 'chorus'
  | 'echo'
  | 'dotted'
  | 'reverb'
  | 'stutter'
  | 'stack';
export interface SoundOption {
  label: string;
  midi: number;
  colour: Colour;
}

// One isolated note. The waveform shown with each example uses exactly the
// same buffer as playback. No microphone, samples, backing tracks or autoplay.
export function renderPluck({ midi, colour }: SoundOption, rate = 44100, ringSeconds = 0) {
  // Long notes in the study scores need the fundamental through the full
  // written value. Standalone guitar and pedal examples keep the same release.
  const flute = harmonic(colour);
  const ring = flute || colour === 'tap' || colour === 'plain' ? ringSeconds : 0;
  const tail = Math.max(2.3, ring);
  const base = frequency(midi) * (flute ? 2 ** (centsOf(colour) / 1200) : 1);
  const echo = colour === 'echo' || colour === 'dotted' || colour === 'stack' || colour === 'stutter';
  const hall = colour === 'reverb';
  const length = Math.round(rate * (echo ? 3.45 : hall ? 3.1 : tail + 0.05));
  const samples = new Float32Array(length);
  const original = new Float32Array(length);
  const gains =
    colour === 'tap'
      ? [0.86, 0.31, 0.2, 0.11, 0.047, 0.03]
      : flute
        ? [0.92, 0.135, 0.038, 0.009]
        : colour === 'bright'
          ? [1, 0.69, 0.6, 0.49, 0.31, 0.26, 0.12, 0.18, 0.09, 0.14, 0.08, 0.07]
          : colour === 'round'
            ? [1, 0.28, 0.09, 0.026, 0.009]
            : [1, 0.63, 0.22, 0.1, 0.15, 0.07, 0.024, 0.047, 0.02, 0.012];
  const tau = Math.PI * 2;
  let seed = 2219;
  let max = 0;
  function noise() {
    seed = (seed * 16807) % 2147483647;
    return seed / 1073741824 - 1;
  }
  const drive = colour === 'overdrive' ? 1.85 : colour === 'distortion' ? 5 : colour === 'fuzz' ? 21 : 0;
  const muted = colour === 'muted';
  const damping = echo ? 3.5 : ring ? Math.min(2.25, 1.7 / ring) : 2.25;
  for (let i = 0; i < Math.min(length, rate * tail); i++) {
    const t = i / rate;
    const u = colour === 'vibrato' ? t + 0.00125 * Math.sin(tau * 4.6 * t) : t;
    const attack = Math.min(1, t / (colour === 'tap' ? 0.0008 : 0.003));
    const release = muted ? Math.exp(-55 * Math.max(0, t - 0.145)) : 1;
    let v = 0;
    if (colour !== 'attack') {
      for (let k = 0; k < gains.length; k++) {
        const h = k + 1;
        const phase = tau * base * h * u * (1 + 0.000014 * k * k);
        v += Math.sin(phase + 0.15 * k) * gains[k] * Math.exp(-damping * t * (1 + k * 0.24));
      }
    }
    v +=
      noise() *
      (colour === 'attack' ? 0.32 : colour === 'tap' ? 0.18 : flute ? 0.032 : 0.13) *
      Math.exp(-91 * t);
    let y = v * attack * release * Math.min(1, (tail - t) * 20);
    if (drive) y = Math.tanh(y * drive);
    original[i] = y;
  }
  // Time-domain examples mirror the order discussed in the lessons.
  const trem = (t: number) => 0.59 + 0.41 * Math.cos(tau * 2 * t);
  const ms = colour === 'dotted' ? 450 : 600;
  const lag = Math.round((rate * ms) / 1000);
  const taps = Array.from({ length: 56 }, (_, i) => ({
    delay: Math.floor(rate * (0.019 + 0.00042 * i * i + 0.008 * noise())),
    gain: (i % 2 ? -0.28 : 0.28) * Math.exp(-i / 17),
  }));
  for (let i = 0; i < length; i++) {
    const t = i / rate;
    let y = original[i];
    if (colour === 'chorus') {
      const j = i - rate * (0.017 + 0.004 * Math.sin(t * 1.4 * tau));
      if (j > 0) {
        const k = Math.floor(j);
        y += 0.73 * (original[k] + (j - k) * (original[k + 1] - original[k]));
      }
    }
    if (colour === 'tremolo' || colour === 'stack') y *= trem(t);
    if (echo) {
      for (let repeat = 1; repeat <= 4; repeat++) {
        const j = i - lag * repeat;
        if (j >= 0) y += original[j] * Math.pow(0.59, repeat) * (colour === 'stack' ? trem(j / rate) : 1);
      }
    }
    if (colour === 'stutter') y *= trem(t);
    if (hall) for (const tap of taps) if (i >= tap.delay) y += tap.gain * original[i - tap.delay];
    y *= Math.min(1, (length - 1 - i) / (0.055 * rate));
    max = Math.max(max, Math.abs(y));
    samples[i] = y;
  }
  const level = colour === 'quiet' ? 0.068 : drive ? 0.245 : colour === 'attack' ? 0.13 : 0.4;
  for (let i = 0; i < samples.length; i++) samples[i] *= level / Math.max(max, 0.001);
  return samples;
}

export function createPluck() {
  let context: AudioContext | undefined;
  let voice: { source: AudioBufferSourceNode; volume: GainNode } | undefined;
  let epoch = 0;
  function silence() {
    epoch++;
    if (voice && context) {
      const { volume, source } = voice;
      voice = undefined;
      volume.gain.setTargetAtTime(0, context.currentTime, 0.006);
      source.stop(context.currentTime + 0.04);
    }
  }
  return {
    async play(tone: SoundOption, onFinish: () => void) {
      silence();
      const current = epoch;
      const audio = (context ??= new AudioContext());
      if (audio.state !== 'running') await audio.resume();
      if (current !== epoch) return;
      const data = renderPluck(tone);
      const buffer = audio.createBuffer(1, data.length, 44100);
      buffer.copyToChannel(data, 0);
      const source = audio.createBufferSource();
      source.buffer = buffer;
      const volume = audio.createGain();
      source.connect(volume).connect(audio.destination);
      voice = { source, volume };
      source.onended = () => {
        source.disconnect();
        volume.disconnect();
        if (current !== epoch) return;
        voice = undefined;
        onFinish();
      };
      source.start();
    },
    silence,
    release() {
      silence();
      if (context) {
        void context.close();
        context = undefined;
      }
    },
  };
}
