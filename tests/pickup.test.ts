import { expect, it } from 'vitest';
import { circuit, controls, network, pickupResponse, throughPickup, typical } from '../src/music/pickup';
import { processStudy } from '../server/press/study-effects';
const fs = 24000;
it('отделяет нагрузку от обмотки и не меняет постоянное напряжение сверх деления на сопротивлениях', () => {
  const c = circuit(typical, fs);
  expect(pickupResponse(c, 0)).toBeCloseTo(120000 / (6200 + 120000), 10);
  expect(pickupResponse(c, fs / 2)).toBeCloseTo(0, 10);
});
for (const variable of Object.keys(controls) as (keyof typeof controls)[])
  it('сверяет рассчитанный график с измерением синусом · ' + variable, () => {
    for (const v of controls[variable]) {
      const load = network(variable, v),
        c = circuit(load, fs);
      for (const hz of [200, 1500, 3500, 6700]) {
        const input = Float32Array.from(
          { length: fs / 5 },
          (_, n) => 0.12 * Math.sin((2 * Math.PI * hz * n) / fs),
        );
        const y = throughPickup(input, fs, load);
        const level = (q: Float32Array) => q.subarray(fs / 10).reduce((s, x) => s + x * x, 0);
        expect(Math.sqrt(level(y) / level(input))).toBeCloseTo(pickupResponse(c, hz), 5);
        const actual = processStudy(input, fs, [variable, v]);
        expect(Math.sqrt(level(actual) / level(input))).toBeCloseTo(0.78 * pickupResponse(c, hz), 5);
      }
    }
  });
it('различает три степени компенсации общей помехи', () => {
  const clean = new Float32Array(2400);
  const [zero, part, all] = [0, 25, 100].map((n) => processStudy(clean, fs, ['interfere', n]));
  expect(zero.every((x) => x === 0)).toBe(true);
  expect(part.some((x) => Math.abs(x) > 0.01)).toBe(true);
  expect(part.every((x, i) => Math.abs(x * 4 - all[i]) < 1e-6)).toBe(true);
});
