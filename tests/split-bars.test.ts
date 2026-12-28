import { it, expect } from 'vitest';
import { divisions, boundaries, experiment } from '../server/press/series/studio/contrast';
import { score, take } from '../server/press/series/studio/score';
for (const [key, variants] of Object.entries(divisions)) {
  const n = Number(key.slice(7));
  it('даёт три разных группировки для ' + n + ' восьмых', () => {
    const a = score(Array(n).fill('45').join(' '), '84');
    const clip = take(a, 'Одна струна');
    expect(new Set(variants).size).toBe(3);
    for (const [j, pattern] of variants.entries()) {
      const { starts, t } = boundaries(pattern);
      const fx = experiment(key).colour(clip, j);
      expect(t).toBe(n);
      expect(fx.events.map((e) => e[1])).toEqual(clip.events.map((e) => e[1]));
      expect(fx.events.flatMap((e, i) => (e[2]! > 1 ? [i] : []))).toEqual(starts);
      expect(fx.events.every((e) => e[0][0] === 55)).toBe(true);
    }
  });
}
it('не присваивает позиции с паузой номер щипка', () => {
  const a = score('40 42 - 45 47', '78');
  expect(() => experiment('islands5').colour(take(a, 'Паузы'), 0)).toThrow('ровные восьмые');
});
