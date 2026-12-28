import { renderPluck } from '../../music/strings';
import { desks, unit, seconds, type Desk, type Lines } from './parts';
/** Light additive study sounds to keep the six parts distinct, not instrument samples.
 * Time and pitch come from the same reduction as the printed and MusicXML scores. */
export const rate = 24000;
const spectra: Record<Exclude<Desk, 'guitar'>, [number, number, number, number, number[]]> = {
  flute: [0.031, 0.021, 0.0042, 0.092, [1, 0.19, 0.08, 0.035]],
  clarinet: [0.017, 0.009, 0.00095, 0.115, [1, 0.035, 0.51, 0.023, 0.18, 0.018, 0.052]],
  horn: [0.048, 0.009, 0.0016, 0.078, [1, 0.78, 0.49, 0.29, 0.12, 0.05, 0.028]],
  violin: [
    0.027,
    0.023,
    0.0075,
    0.101,
    [1, 0.67, 0.53, 0.37, 0.24, 0.18, 0.16, 0.11, 0.1, 0.06, 0.04, 0.033, 0.015],
  ],
  cello: [
    0.036,
    0.014,
    0.0043,
    0.087,
    [0.85, 0.92, 0.62, 0.45, 0.25, 0.23, 0.14, 0.09, 0.08, 0.037, 0.027, 0.018],
  ],
};
const tau = 2 * Math.PI;
function tone(id: Desk, midi: number, length: number, plucks: Map<number, Float32Array>) {
  const out = new Float32Array(length);
  if (id === 'guitar') {
    let data = plucks.get(midi);
    if (!data) plucks.set(midi, (data = renderPluck({ midi, colour: 'plain', label: 'Гитара' }, rate)));
    for (let i = 0; i < length; i++) out[i] = data[i] * 0.51 * Math.min(1, (length - 1 - i) / (rate * 0.016));
    return out;
  }
  const [attack, breath, depth, gain, weights] = spectra[id];
  const speed = id === 'violin' ? 5.65 : id === 'cello' ? 4.6 : 5;
  const f = 440 * 2 ** ((midi - 69) / 12),
    step = (tau * f) / rate;
  const bow = id === 'violin' || id === 'cello';
  // Stable source for comparisons and matching off-line exports.
  let seed = midi * 3141 + id.length,
    previous = 0,
    phase = 0;
  const norm = Math.sqrt(weights.reduce((sum, q) => sum + q * q, 0));
  const harmonics = weights.map((v) => v / norm);
  const release = Math.min(rate * 0.055, length * 0.24);
  for (let i = 0; i < length; i++) {
    const t = i / rate;
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const random = seed / 2147483648 - 1;
    const vibrato = Math.sin(tau * speed * t + 0.21 * Math.sin(t * 9)) * Math.min(1, t * 5);
    phase += step * (1 + depth * (vibrato - 2.1 * Math.exp(-t * 48)));
    let voice = 0;
    const onset = Math.min(1, t / attack),
      edge = Math.min(1, (length - 1 - i) / release);
    const env = onset * (2 - onset) * edge * (2 - edge);
    const brightness =
      (bow ? 0.76 : id === 'horn' ? 0.46 : 0.82) + (bow ? 0.24 : id === 'horn' ? 0.54 : 0.18) * onset;
    const fundamental = Math.sin(phase),
      twice = 2 * Math.cos(phase);
    const motion = Math.sin((Math.PI * i) / length);
    let s = fundamental,
      p = 0;
    for (let h = 0; h < harmonics.length; h++) {
      voice += harmonics[h] * s * (h > 1 ? brightness * (0.68 + 0.32 * motion + 0.12 * vibrato) : 1);
      const next = twice * s - p;
      p = s;
      s = next;
    }
    const air = breath * (random - previous * 0.67) * (1 + 1.4 * (1 - onset));
    previous = random;
    const swell =
      (id === 'horn' ? 0.6 + 0.4 * motion : 0.79 + 0.21 * motion + 0.061 * vibrato) * (1 - 0.18 * (i / length));
    out[i] = gain * (voice * swell + air) * env;
  }
  // Short reflections stay inside the written note, keeping rests and cues silent.
  for (let i = length - 1; i > 0; i--) {
    const early = out[i - 331] || 0,
      middle = out[i - 647] || 0,
      rear = out[i - 1103] || 0;
    out[i] += (0.12 * early - 0.091 * middle + 0.076 * rear) * Math.min(1, (length - 1 - i) / release);
  }
  return out;
}
export function chamber(voices: Lines) {
  const plucks = new Map<number, Float32Array>();
  const channels = {} as Record<Desk, Float32Array>;
  for (const desk of desks) {
    const data = (channels[desk] = new Float32Array(rate * seconds));
    voices[desk].forEach((row, b) =>
      row.forEach((n) => {
        const start = rate * unit * (16 * b + n.at),
          len = rate * unit * n.length;
        const sound = tone(desk, n.pitch, len, plucks);
        const level = (n.accent ? 1.16 : 1) * (b === 7 && desk !== 'guitar' && desk !== 'cello' ? 0.69 : 1);
        for (let i = 0; i < len; i++) data[start + i] = sound[i] * level;
      }),
    );
  }
  return channels;
}
export function mix(channels: ReturnType<typeof chamber>, chosen: readonly Desk[] = desks) {
  const samples = new Float32Array(rate * seconds);
  for (const d of chosen) {
    const x = channels[d];
    for (let j = 0; j < samples.length; j++) samples[j] += x[j];
  }
  return { samples, rate };
}
