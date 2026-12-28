import { describe, it, expect } from 'vitest';
import { convolve, shapeIR, spacedIR, edgeChoices, spectrumAt } from '../src/music/impulse';
import { processStudy } from '../server/press/study-effects';
const r = 24000,
  x = Float32Array.of(1, 2, -1),
  h = Float32Array.of(0.5, -0.25);
describe('Импульсные характеристики', () => {
  it('сдвигает, складывает и оставляет последний ненулевой отсчёт', () => {
    expect([...convolve(x, h)]).toEqual([0.5, 0.75, -1, 0.25]);
    expect(convolve(h, x)).toEqual(convolve(x, h));
    expect([...convolve(x, h, true)]).toEqual([0.5, 0.75, -1]);
    expect(convolve(Float32Array.of(1), h)).toEqual(h);
  });
  it.each([24000, 44100, 48000, 96000])('строит фильтр длиной 16 мс при %i Гц', (rate) => {
    let high = 0;
    for (const v of edgeChoices) {
      const taps = shapeIR(rate, v);
      expect(taps.length).toBe(Math.round(rate * 0.016));
      expect(spectrumAt(taps, rate, 0).level).toBeLessThan(0.000002);
      const hi = spectrumAt(taps, rate, 4100).level;
      expect(hi).toBeGreaterThan(high);
      high = hi;
      expect(taps.reduce((s, g) => s + Math.abs(g), 0)).toBeLessThan(1);
    }
  });
  it('отражения в разных временных окнах', () => {
    for (const [v, count] of [
      [2, 1],
      [12, 3],
      [48, 5],
    ]) {
      const inp = new Float32Array(r * 0.08);
      inp[0] = 1;
      const out = processStudy(inp, r, ['irSlice', v]);
      const expected = spacedIR(r, 'irSlice', v);
      expect(out.filter((t) => t !== 0).length).toBe(count);
      expect(out.slice(0, expected.length)).toEqual(expected);
    }
  });
  it('у равных долей гасит синус на 1000 Гц, сохраняет 2000', () => {
    const taps = spacedIR(r, 'irFold', 1);
    expect(spectrumAt(taps, r, 1000).level).toBeCloseTo(0);
    expect(spectrumAt(taps, r, 2000).level).toBeCloseTo(1);
    expect(spectrumAt(spacedIR(r, 'irFold', 0.5), r, 1000).level).toBeCloseTo(0.25);
  });
  it('для каскада коэффициенты перемножаются с общей поправкой каждого блока', () => {
    const data = new Float32Array(1800);
    data[0] = 1;
    const single = processStudy(data, r, ['irEdge', 1800]);
    for (const n of [1, 2, 3]) {
      const out = processStudy(data, r, ['irStack', n]);
      for (const hz of [86, 320, 1450, 4300])
        expect(spectrumAt(out, r, hz).level).toBeCloseTo((1.8 * spectrumAt(single, r, hz).level) ** n, 5);
    }
  });
});
import { demoPhrase, preset, exportIR, graph, reading, labRate } from '../src/school/impulses/bank';
import { pcmWav } from '../src/school/practice/recording';
it('выгружает девять собственных откликов, короче 200 мс, в двух размерах без сдвига', async () => {
  const keys = new Set<string>();
  for (let group = 0; group < 3; group++)
    for (let index = 0; index < 3; index++) {
      const { h, id } = preset(group, index);
      keys.add(id);
      expect(graph(h)).not.toMatch(/NaN|Infinity/);
      expect(h[0]).toBeGreaterThan(0);
      for (const ms of [200, 500]) {
        const file = pcmWav(exportIR(h, ms));
        const data = new DataView(await file.arrayBuffer());
        expect(data.getUint16(22, true)).toBe(1);
        expect(data.getUint32(24, true)).toBe(labRate);
        expect(data.getUint16(34, true)).toBe(16);
        expect(data.byteLength).toBe(44 + ms * 96);
        expect(data.getInt16(44, true) / 32767).toBeCloseTo(h[0], 4);
        expect(data.getInt16(data.byteLength - 2, true)).toBe(0);
      }
    }
  expect(keys.size).toBe(9);
  expect(reading(preset(2, 2).h, 1000)).toBe(-48);
});
it('тестовая фраза сохраняет паузы и не перегружает выход', () => {
  const a = demoPhrase();
  expect(a.length).toBe(120000);
  expect(a.slice(15000, 30000).every((v) => v === 0)).toBe(true);
  expect(a.slice(90000).every((v) => v === 0)).toBe(true);
  expect(a.some((v) => Math.abs(v) > 0.1)).toBe(true);
  expect(a.every((v) => Math.abs(v) < 0.8)).toBe(true);
});
import { colouredDemo } from '../src/school/impulses/bank';
it('быстрый расчёт проигрывателя совпадает с полной свёрткой, включая затухание', () => {
  const data = Float32Array.from({ length: 3200 }, (_, i) =>
    i < 1250 ? Math.cos(i * 0.21) + Math.sin(i * 0.54) : 0,
  );
  for (let i = 0; i < 3; i++) {
    const y = colouredDemo(data, 0, i);
    const expected = convolve(data, preset(0, i).h, true);
    expect(y.every((x, j) => Math.abs(x - expected[j]) < 0.00001)).toBe(true);
  }
});
