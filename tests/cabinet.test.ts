import { expect, it } from 'vitest';
import { cabExamples, cabLevelAtHz, foldFrequency, tapsForCabinet, type CabTrial } from '../src/music/cabinet';
import { processStudy } from '../server/press/study-effects';
const rate = 24000;
for (const key of Object.keys(cabExamples) as CabTrial[])
  it('график совпадает с действующей громкостью синуса на выходе · ' + key, () => {
    for (const v of cabExamples[key]) {
      const taps = tapsForCabinet(rate, key, v);
      for (const hz of [80, 320, 780, 2180, 5400]) {
        const input = Float32Array.from(
          { length: 4800 },
          (_, i) => 0.25 * Math.cos((2 * Math.PI * hz * i) / rate),
        );
        const level = (d: Float32Array) => Math.sqrt(d.slice(2400).reduce((s, x) => s + x * x, 0));
        const out = processStudy(input, rate, [key, v]);
        expect(level(out) / level(input)).toBeCloseTo(cabLevelAtHz(taps, rate, hz), 6);
      }
    }
  });
it('два равных пути со сдвигом на 0,5 мс дают первый ноль на 1 кГц', () => {
  const taps = tapsForCabinet(rate, 'detour', 17.15);
  expect(foldFrequency(17.15)).toBeCloseTo(1000, 7);
  expect(cabLevelAtHz(taps, rate, 1000)).toBeCloseTo(0, 7);
  expect(cabLevelAtHz(taps, rate, 2000)).toBeCloseTo(1, 7);
});
it('по оси пути равны, а равная обратная волна удаляет постоянную составляющую', () => {
  for (const hz of [0, 500, 4000])
    expect(cabLevelAtHz(tapsForCabinet(rate, 'angle', 0), rate, hz)).toBeCloseTo(1, 7);
  expect(cabLevelAtHz(tapsForCabinet(rate, 'rear', 1), rate, 0)).toBeCloseTo(0, 7);
});
