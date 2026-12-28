import { expect, it } from 'vitest';
import { routes, drivenVoice } from '../src/music/routing';
import { processStudy } from '../server/press/study-effects';
const fs = 24000,
  period = 5760;
it('проценты задают линейный баланс двух ветвей', () => {
  const data = new Float32Array([0.5, -0.5, 0.01]);
  for (const v of routes.driveMix)
    expect(processStudy(data, fs, ['driveMix', v])[0]).toBeCloseTo(
      0.9 * (v * drivenVoice(0.5) + (1 - v) * 0.5),
      6,
    );
});
it('у возврата неизменна первая копия, каждая последующая зависит от предыдущей', () => {
  const a = new Float32Array(fs);
  a[0] = 1;
  for (const v of routes.reserve) {
    const y = processStudy(a, fs, ['reserve', v]);
    for (let j = 1; j <= 4; j++) expect(y[period * j]).toBeCloseTo(0.2 * v ** (j - 1), 6);
  }
});
it('после смены изолирует хвост и пропускает все новые звуки прямо', () => {
  const a = new Float32Array(fs);
  a[fs / 2 - period / 2] = 1;
  a[fs / 2 + 1] = 0.6;
  for (const v of routes.exitTrail) {
    const y = processStudy(a, fs, ['exitTrail', v]);
    expect(y[fs / 2 + period / 2]).toBeCloseTo(0.2 * v, 6);
    expect(y[fs / 2 + period * 1.5]).toBeCloseTo(v === 1 ? 0.2 * 0.58 : 0, 6);
    expect(y[fs / 2 + 1]).toBeCloseTo(0.48 * 0.6, 6);
    expect(y[fs / 2 + 1 + period]).toBe(0);
  }
});
