import type { Pair } from '../../music/rig-player';
import { compare } from '../../music/rig-signal';
import { pcmWav } from '../practice/recording';

export const bands = [180, 450, 1100, 2400, 5000, Infinity];
export const ranges = ['до 180 Гц', '180–450 Гц', '450–1100 Гц', '1,1–2,4 кГц', '2,4–5 кГц', 'от 5 кГц'];
// Average the power spectrum of the actual render. Hann windows at 50% overlap.
// This describes the whole phrase, not an EQ curve for the equipment.
export function spectrum(samples: Float32Array, rate: number) {
  const size = 2048,
    real = new Float64Array(size),
    imag = new Float64Array(size);
  const power = bands.map(() => 0);
  const weight = Float64Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
  const band = Array.from({ length: size / 2 + 1 }, (_, i) =>
    bands.findIndex((end) => (i * rate) / size < end),
  );
  for (let start = -size / 2; start < samples.length; start += size / 2) {
    imag.fill(0);
    for (let i = 0, j = 0; i < size; i++) {
      real[j] = (samples[start + i] || 0) * weight[i];
      let bit = size >> 1;
      for (; bit && bit & j; bit >>= 1) j ^= bit;
      j |= bit;
    }
    for (let width = 2; width <= size; width *= 2) {
      const angle = (-2 * Math.PI) / width,
        c = Math.cos(angle),
        s = Math.sin(angle);
      for (let base = 0; base < size; base += width) {
        let u = 1,
          v = 0;
        for (let i = base; i < base + width / 2; i++) {
          const j = i + width / 2;
          const x = real[j] * u - imag[j] * v,
            y = imag[j] * u + real[j] * v;
          real[j] = real[i] - x;
          imag[j] = imag[i] - y;
          real[i] += x;
          imag[i] += y;
          const next = u * c - v * s;
          v = u * s + v * c;
          u = next;
        }
      }
    }
    for (let i = 1; i <= size / 2; i++)
      power[band[i]] += (real[i] ** 2 + imag[i] ** 2) * (i === size / 2 ? 0.5 : 1);
  }
  const total = power.reduce((a, b) => a + b, 0);
  return power.map((x) => (total ? (100 * x) / total : 0));
}
export function exportPair(pair: Pair, matched: boolean) {
  const adjust = compare(pair.A.level, pair.B.level, matched);
  const rate = pair.A.buffer.sampleRate;
  const space = Math.round(rate * 0.6);
  const samples = new Float32Array(pair.A.buffer.length + space + pair.B.buffer.length);
  samples.set(pair.A.buffer.getChannelData(0).map((x) => x * adjust.A));
  samples.set(
    pair.B.buffer.getChannelData(0).map((x) => x * adjust.B),
    pair.A.buffer.length + space,
  );
  return pcmWav({ samples, rate });
}
