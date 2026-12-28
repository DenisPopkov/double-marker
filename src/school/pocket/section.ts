import type { Tone } from '../../academy/model';
import { percussion } from '../../music/drums';
// Printed positions start at 1. Every lane uses sixteenths, including 6/8.
const eighths = [1, 3, 5, 7, 9, 11, 13, 15],
  quarters = [1, 5, 9, 13];
export const grooves: [number[], number[], number[]][] = [
  [[1, 9], [5, 13], quarters],
  [[1, 9, 11], [5, 13], eighths],
  [[1, 7, 9], [5, 13], eighths],
  [
    [1, 5, 9, 13],
    [5, 13],
    [3, 7, 11, 15],
  ],
  [[1, 7, 11], [5, 13], quarters],
  [[1, 4, 9, 12], [5, 13], eighths],
  [
    [1, 7, 9],
    [5, 13, 15, 16],
    [1, 3, 5, 7, 9, 11, 13],
  ],
  [
    [1, 9],
    [5, 13],
    [1, 3, 5, 7, 9, 11, 13],
  ],
  [[1, 4, 7, 11], [5, 13], Array.from({ length: 16 }, (_, j) => j + 1)],
  [[1, 7, 11], [9], eighths],
  [[1, 5, 9, 13], [3, 7, 11, 15], eighths],
  [[1, 7], [5], [1, 3, 5, 7]],
  [[1, 9], [7], [1, 3, 5, 7, 9, 11]],
  [[1], [5, 9], [1, 3, 5, 7, 9, 11]],
  [
    [1, 9],
    [5, 13],
    [1, 3, 5, 7, 9, 11, 13],
  ],
  [
    [1, 7, 9],
    [5, 13],
    [1, 5, 7, 9, 13, 15],
  ],
  [[1, 8, 9, 15], [5, 13], eighths],
  [[1, 7, 9], [5, 13], eighths],
  [
    [1, 9, 11],
    [5, 13, 15, 16],
    [1, 3, 5, 7, 9, 11, 13],
  ],
  [
    [1, 7, 9],
    [5, 9],
    [1, 3, 5, 7, 9],
  ],
];
export const order = [18, 18, 19, 19, 18, 19, 20, 20];
export const slotCount = (chapter: number) =>
  chapter === 13 || chapter === 14 ? 12 : chapter === 15 ? 14 : 16;
export const kit = ['kick', 'snare', 'hat'] as const;
export const kitNames = ['Бочка', 'Малый', 'Хэт'];
export function drumParts(chapter: number, quarters: number, rate: number, bars = 1) {
  const width = (15 * rate) / quarters,
    size = slotCount(chapter);
  const length = Math.round(size * bars * width);
  const map = grooves[chapter - 1];
  const gains = [0.36, 0.27, 0.115];
  return kit.map((voice, i) => {
    const bus = new Float32Array(length);
    const bank = [0, 1, 2].map((n) => percussion(voice, 3217 + 156 * n + 14 * i, rate));
    for (let bar = 0; bar < bars; bar++)
      map[i].forEach((position, k) => {
        const start = Math.round((bar * size + position - 1) * width),
          wave = bank[k % 3];
        const amp = gains[i] * (i === 2 && position % 4 !== 1 ? 0.72 : 1);
        for (let t = 0; t < Math.min(wave.length, length - start); t++)
          bus[t + start] += wave[t] * amp * Math.min(1, (length - t - start - 1) / 64);
      });
    return bus;
  });
}
export function bassPart(events: Tone[], quarters: number, rate: number) {
  const step = (30 * rate) / quarters;
  const out = new Float32Array(Math.round(events.reduce((s, x) => s + x[1], 0) * step));
  let pos = 0;
  for (const [notes, len] of events) {
    const start = Math.round(pos * step);
    pos += len;
    if (!notes.length) continue;
    const n = Math.round(pos * step) - start;
    const w = 2 * Math.PI * 440 * 2 ** ((notes[0] - 69) / 12);
    for (let j = 0; j < n; j++) {
      const t = j / rate,
        phase = w * t,
        pluck = 0.35 * Math.min(1, j / (0.004 * rate), (n - 1 - j) / (0.026 * rate)) * Math.exp(-1.7 * t);
      out[start + j] =
        pluck *
        (Math.sin(phase) +
          0.43 * Math.sin(2 * phase) +
          (0.4 * Math.sin(3 * phase) + 0.22 * Math.sin(5 * phase)) * Math.exp(-7 * t));
    }
  }
  return out;
}
