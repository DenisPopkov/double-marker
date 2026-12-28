import { describe, it, expect } from 'vitest';
import { processStudy } from '../server/press/study-effects';
describe('Петля в звуковых опытах', () => {
  it('считает обороты по длине восьмой и не записывает следующую атаку', () => {
    const input = new Float32Array(24000);
    input[500] = 0.2;
    input[7100] = 0.13;
    const data = processStudy(input, 12000, ['loop', 2, 0.54], 3000);
    for (const j of [6500, 12500, 18500]) expect(data[j]).toBeCloseTo(0.2 * 0.54);
    expect(data[7100]).toBeCloseTo(0.13 * 0.69);
    expect(data[13100]).toBe(0);
    expect(processStudy(input, 12000, ['loop', 2, 0.54], 2000)[4500]).toBeCloseTo(0.2 * 0.54);
    expect(() => processStudy(input, 12000, ['loop', 0, 0.54])).toThrow();
  });
  it('накапливает коэффициент ровно для четырёх копий', () => {
    const input = new Float32Array(24000);
    input[100] = 0.1;
    const data = processStudy(input, 12000, ['taps', 375, 0.8]);
    for (let i = 0; i <= 4; i++) expect(data[100 + 4500 * i]).toBeCloseTo(0.078 * 0.8 ** i, 6);
    expect(data[100 + 4500 * 5]).toBe(0);
  });
  it.each([40, 45, 50, 55, 59, 64, 72])('хранит высоту %d в течение всей паузы', (midi) => {
    const rate = 24000,
      f = 440 * 2 ** ((midi - 69) / 12),
      x = new Float32Array(rate * 2);
    for (let i = 0; i < rate * 0.35; i++) x[i] = 0.25 * Math.sin((2 * Math.PI * f * i) / rate);
    const y = processStudy(x, rate, ['hold', 0.6, midi]);
    let err = 0;
    for (let i = rate / 2; i < rate * 2 - 100; i++) {
      const expected = 0.15 * Math.sin((2 * Math.PI * f * i) / rate);
      err = Math.max(err, Math.abs(y[i] - expected));
    }
    expect(err).toBeLessThan(0.0005);
  });
  it('удерживает ранний фрагмент, не захватывая следующий щипок', () => {
    const data = new Float32Array(11000);
    data.fill(0.12, 1280, 2800);
    data.fill(0.33, 4000, 4400);
    const result = processStudy(data, 10000, ['hold', 0.47, 45]);
    expect(result[1900]).toBeCloseTo(0.12 * 0.72, 6);
    expect(result[4200]).toBeCloseTo(0.33 * 0.72 + 0.12 * 0.47, 6);
    expect(result[8888]).toBeCloseTo(0.12 * 0.47, 6);
    expect(processStudy(data.slice(0, 2036), 10000, ['hold', 0.47, 45]).every(Number.isFinite)).toBe(true);
  });
});
