import { expect, it } from 'vitest';
import { processStudy } from '../server/press/study-effects';
import { arrival, dipHz, excessDesk, decayFactor, monitorPass } from '../src/music/monitors';
import { spectrumAt } from '../src/music/impulse';
const rate = 24000;
it('стена даёт первый минимум при разнице хода в полволны', () => {
  const x = new Float32Array(360);
  x[0] = 1;
  for (const cm of [25, 50, 75]) {
    const y = processStudy(x, rate, ['wallReturn', cm]);
    const hz = dipHz(cm / 100);
    expect(hz * arrival((2 * cm) / 100)).toBeCloseTo(0.5, 9);
    expect(spectrumAt(y, rate, hz).level).toBeCloseTo(0.55 * (1 - 0.65), 2);
    expect(spectrumAt(y, rate, hz * 2).level).toBeCloseTo(0.55 * (1 + 0.65), 2);
    expect(y.reduce((s, v, i) => s + v * i, 0) / (0.55 * 0.65)).toBeCloseTo(rate * arrival((2 * cm) / 100), 4);
  }
});
it('изменение силы отражения не сдвигает отражённый щипок', () => {
  expect(excessDesk).toBeCloseTo(0.2806, 4);
  const x = new Float32Array(50);
  x[0] = 1;
  for (const mix of [10, 45, 80]) {
    const y = processStudy(x, rate, ['deskMix', mix]);
    expect(y[0]).toBeCloseTo(0.55);
    expect(y.reduce((s, v, i) => s + v * i, 0) / ((0.55 * mix) / 100)).toBeCloseTo(
      rate * arrival(excessDesk),
      4,
    );
    expect(y[19] + y[20]).toBeCloseTo((0.55 * mix) / 100);
  }
});
it('один резонанс теряет 60 дБ за установленное время на двух частотах дискретизации', () => {
  for (const fs of [rate, 48000])
    for (const ms of [80, 250, 600]) {
      const t = (fs * ms) / 1000;
      const x = new Float32Array(t + 1);
      x[0] = 1;
      const y = processStudy(x, fs, ['roomMode', ms]);
      const a = (1 - decayFactor(fs, ms)) * 1.3;
      expect(y[t] / a).toBeCloseTo(0.001 * Math.cos((2 * Math.PI * 110 * t) / fs), 7);
      expect(y.every(Number.isFinite)).toBe(true);
    }
});
it('отсекает невозможные параметры', () => {
  for (const v of [0, NaN, -2]) expect(() => monitorPass(Float32Array.of(1), rate, 'roomMode', v)).toThrow();
  expect(() => monitorPass(Float32Array.of(1), rate, 'deskMix', 101)).toThrow();
});
