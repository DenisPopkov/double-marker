import { expect, it } from 'vitest';
import { bufferMs, foldHz, crossover } from '../src/music/converters';
import { processStudy } from '../server/press/study-effects';
it('удаляет участок около нуля без скачка амплитуды', () => {
  const a = Float32Array.from([-0.3, -0.09, 0, 0.09, 0.3]);
  const y = processStudy(a, 24000, ['crossover', 0.09]);
  expect(Math.abs(y[1])).toBeLessThan(1e-7);
  expect(y[0]).toBeCloseTo(-0.21);
  for (const i of [0, 1, 2, 3, 4]) expect(y[i]).toBeCloseTo(-y[4 - i], 6);
  expect(crossover(0.045, 0.036)).toBeCloseTo(0.009, 6);
});
it('накладывает синусы относительно половины частоты обновления', () => {
  const input = (f: number) =>
    Float32Array.from({ length: 2400 }, (_, i) => 0.5 * Math.cos((2 * Math.PI * f * i) / 24000));
  expect(foldHz(1300, 2000)).toBeCloseTo(700);
  for (const step of [2, 4, 12]) {
    const src = 7900,
      alias = foldHz(src, 24000 / step);
    const signal = processStudy(input(src), 24000, ['skip', step]);
    const shadow = processStudy(input(alias), 24000, ['skip', step]);
    expect(signal.every((x, i) => Math.abs(shadow[i] - x) < 1e-6)).toBe(true);
    expect(signal[step - 1]).toBe(signal[0]);
  }
});
it('длительность буфера не равна всем задержкам', () => {
  expect(bufferMs(128, 48000)).toBeCloseTo(2.667, 3);
  const click = Float32Array.from({ length: 5000 }, (_, i) => (i === 0 ? 0.5 : 0));
  for (const ms of [8, 65, 170]) {
    const y = processStudy(click, 24000, ['delay', ms]);
    expect(y.findIndex((x) => x === 0.5)).toBe(24 * ms);
    expect(y.length).toBe(click.length);
  }
});
