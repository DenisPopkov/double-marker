import { expect, it } from 'vitest';
import { backingKit, drumSlots } from '../src/music/drums';
import { processStudy } from '../server/press/study-effects';
it('в трёх раскладках бласт-бита видно совпадение или чередование', () => {
  const a = drumSlots('blastkit', 0, 16),
    b = drumSlots('blastkit', 1, 16),
    c = drumSlots('blastkit', 2, 16);
  expect(a.kick).toEqual(a.hat);
  expect(a.snare).toEqual(a.hat.map((i) => i + 1));
  expect(b.snare).toEqual(b.hat);
  expect(b.kick).toEqual(b.hat);
  expect(c.hat).toEqual(b.hat);
  expect(c.snare).toEqual(b.snare);
  expect(c.kick).toEqual(Array.from({ length: 16 }, (_, i) => i));
});
it('входы бочки от четвертей до шестнадцатых одинаково делят такт', () => {
  for (const [i, n] of [4, 8, 16].entries()) {
    const grid = drumSlots('kickkit', i, 16);
    expect(grid.kick).toHaveLength(n);
    expect(grid.snare).toEqual([4, 12]);
    expect(grid.hat).toHaveLength(8);
  }
});
it('плотность шага меняется независимо от скорости и совпадает с сеткой', () => {
  for (const i of [0, 1, 2]) {
    const grid = drumSlots('pulsekit', i, 16);
    expect(grid.kick).toHaveLength(2 << i);
    expect(grid.snare).toEqual(grid.kick.map((n) => n + (4 >> i)));
  }
  const sp = (24000 * 30) / 89,
    len = Math.round(8 * sp);
  const track = backingKit('pulsekit', 2, len, 24000, sp);
  const mask = processStudy(new Float32Array(len), 24000, ['pulsekit', 2], sp);
  expect(mask.length).toBe(len);
  expect(mask.every((v, i) => i < 100 || i >= len - 100 || v === track[i])).toBe(true);
  for (let i = 0; i < 16; i++) {
    const at = Math.round((sp * i) / 2);
    expect(Math.max(...mask.slice(at, at + 190).map(Math.abs))).toBeGreaterThan(0.065);
  }
  expect(mask.every(Number.isFinite)).toBe(true);
});
import { experiment } from '../server/press/series/studio/contrast';
import { score, take } from '../server/press/series/studio/score';

it('дублирует только сыгранные начала и отмеряет задержку в миллисекундах', () => {
  const dry = take(score('60:.5 -:1.5 62:2 -:4', '80'), 'Стоп');
  for (const [i, ms] of [0, 28, 74].entries()) {
    const fx = experiment('lock').colour(dry, i);
    expect(fx.process).toEqual(['unison', ms, [0, 2]]);
    const data = processStudy(new Float32Array(72000), 24000, fx.process!, 9000);
    for (const onset of [0, 18000]) {
      const n = onset + ms * 24;
      expect(data.slice(onset, n).every((x) => x === 0)).toBe(true);
      expect(data.slice(n, n + 140).some((x) => Math.abs(x) > 0.12)).toBe(true);
    }
    expect(data.slice(30000).every((x) => x === 0)).toBe(true);
  }
});
it('накладывает шаг бочки на одинаковые четверти', () => {
  for (const i of [0, 1, 2]) {
    const kit = drumSlots('stepkit', i, 16);
    expect(kit.snare).toEqual([8]);
    expect(kit.hat).toEqual([0, 4, 8, 12]);
    expect(kit.kick.every((v, j) => v === (3 + i) * j)).toBe(true);
    expect(kit.kick).toHaveLength([6, 4, 4][i]);
  }
});
