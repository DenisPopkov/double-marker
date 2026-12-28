import { expect, it } from 'vitest';
import { processStudy } from '../server/press/study-effects';
import { faderShape } from '../src/music/plugins';
import { spectrumAt } from '../src/music/impulse';
const rate = 24000;
it('оставляет 12 мс между прямой и программной дорожками', () => {
  const x = new Float32Array(1900);
  x[0] = 0.22;
  x[680] = -0.24;
  const [d, e, b] = [0, 1, 2].map((v) => processStudy(x, rate, ['monitorPath', v]));
  expect(d[0]).toBeCloseTo(0.22 * 0.52);
  expect(e.findIndex((v) => v !== 0)).toBe(288);
  expect(e[288]).toBeCloseTo(0.31 * Math.tanh(2.2));
  expect(b.every((v, i) => Math.abs(v - d[i] - e[i]) < 0.00001)).toBe(true);
});
it('траектории огибающих встречаются в середине и меняются в разных направлениях', () => {
  for (const i of [0, 1, 2]) expect(faderShape(i, 0.5)).toBeCloseTo(0.585);
  expect(faderShape(0, 0.43)).toBeCloseTo(0.17);
  const x = Float32Array.of(0.3, 0.3, 0.3, 0.3, 0.3);
  const y = processStudy(x, rate, ['rideLevel', 1]);
  expect(y).toEqual(processStudy(x, rate, ['rideLevel', 2]).reverse());
});
it('снижает нежелательную составляющую 9 кГц при перегрузе синуса 5 кГц', () => {
  const x = Float32Array.from({ length: rate }, (_, i) => 0.5 * Math.sin((2 * Math.PI * 5000 * i) / rate));
  for (const factor of [1, 2, 4]) {
    const out = processStudy(x, rate, ['extraRate', factor]);
    expect(out).toHaveLength(x.length);
    const level = (hz: number) => (spectrumAt(out, rate, hz).level * 2) / rate;
    expect(level(5000)).toBeGreaterThan(0.3);
    if (factor === 1) expect(level(9000)).toBeGreaterThan(0.09);
    else expect(level(9000)).toBeLessThan(0.04);
  }
});
