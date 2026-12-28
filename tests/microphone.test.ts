import { it, expect } from 'vitest';
import { directional } from '../src/music/microphone';
import { processStudy } from '../server/press/study-effects';
const fs = 24000,
  tone = (hz: number) =>
    Float32Array.from({ length: fs }, (_, i) => Math.cos((2 * Math.PI * hz * i) / fs) * 0.2);
const peak = (samples: Float32Array, start: number, end = fs) =>
  samples.subarray(start, end).reduce((s, x) => Math.max(Math.abs(x), s), 0);
it('идеальная диаграмма и вклад двух источников', () => {
  for (const [mode, side, back] of [
    [0, 1, 1],
    [1, 0.5, 0],
    [2, 0, -1],
  ]) {
    expect(directional(mode, 0)).toBe(1);
    expect(directional(mode, 90)).toBe(side);
    expect(directional(mode, 180)).toBe(back);
    const scene = processStudy(new Float32Array(fs), fs, ['capsule', mode]);
    const omni = processStudy(new Float32Array(fs), fs, ['capsule', 0]);
    expect(peak(omni, 0, 7500)).toBeGreaterThan(0.01);
    expect(peak(omni, 7500, 14400)).toBeGreaterThan(0.01);
    expect(scene.slice(0, 7500).every((x, i) => omni[i] * side === x)).toBe(true);
    expect(scene.slice(7500, 14400).every((x, i) => omni[i + 7500] * back === x)).toBe(true);
  }
});
it('сдвиг на полмиллисекунды обращает 1 кГц и сохраняет 2 кГц', () => {
  for (const f of [1000, 2000]) {
    const input = tone(f);
    const [minus, one, plus] = [-1, 0, 1].map((v) => peak(processStudy(input, fs, ['micSum', v]), 100));
    expect(one).toBeCloseTo(0.1, 5);
    expect(minus).toBeCloseTo(f === 1000 ? 0.2 : 0, 5);
    expect(plus).toBeCloseTo(f === 2000 ? 0.2 : 0, 5);
  }
});
it('низ поднимается на заданное число децибел относительно контрольной дорожки', () => {
  const start = tone(0);
  for (const n of [0, 4, 9]) {
    const data = processStudy(start, fs, ['near', n]);
    expect(20 * Math.log10(data[1000] / (0.31 * 0.2))).toBeCloseTo(n, 4);
  }
});
