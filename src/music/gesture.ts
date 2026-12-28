import type { PitchMove } from '../academy/model';
import { frequency } from './guitar';

function slope(phase: number, start: number, end: number) {
  const p = Math.max(0, Math.min(1, (phase - start) / (end - start)));
  return p * p * (3 - 2 * p);
}
// Phase is measured across a single written note, with no new attack
// at the second pitch. Frequency is integrated on the output sample clock.
export function gesturePitch(from: number, { kind, to, swing }: PitchMove, p: number, seconds: number) {
  switch (kind) {
    case 'hammer':
    case 'pull':
      return p < 0.5 ? from : to;
    case 'slide':
      return from + (to - from) * slope(p, 0.24, 0.5);
    case 'glide':
      return from + (to - from) * slope(p, 0.45, 0.99);
    case 'bend':
      return from + (to - from) * slope(p, 0.15, 0.55);
    case 'release':
      return from + (to - from) * (slope(p, 0.1, 0.36) - slope(p, 0.62, 0.88));
    case 'vibrato':
      if (swing)
        return (
          from + swing * slope(p, 0.22, 0.36) * (1 - slope(p, 0.82, 1)) * Math.sin(2 * Math.PI * 4 * seconds)
        );
      return from + (to - from) * slope(p, 0.17, 0.32) * (0.5 - 0.5 * Math.cos(2 * Math.PI * 5 * seconds));
  }
}
export function renderGesture(from: number, g: PitchMove, length: number, rate: number, travel = length) {
  const result = new Float32Array(length);
  const boundary = g.carry ? travel : length / 2;
  const base = frequency(from);
  let phase = 0;
  for (let i = 0; i < length; i++) {
    const t = i / rate,
      p = i / length;
    phase +=
      (2 *
        Math.PI *
        base *
        2 **
          ((gesturePitch(from, g, g.carry ? i / (g.kind === 'glide' ? travel : travel * 2) : p, t) - from) /
            12)) /
      rate;
    const strike = g.kind === 'hammer' || g.kind === 'pull';
    const kick = strike && i >= boundary ? 0.32 * Math.exp((-6 * (i - boundary)) / rate) : 0;
    const level = Math.min(1, t / 0.002) * (Math.exp(-1.55 * p) + kick);
    let signal = 0;
    for (let n = 1; n <= 6; n++) signal += (Math.sin(phase * n + 0.0005 * n * n) * Math.exp(-n * t * 0.45)) / n;
    result[i] = 0.245 * level * signal;
  }
  return result;
}
