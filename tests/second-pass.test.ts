import { expect, it } from 'vitest';
import { works, workById } from '../server/press';
import { extension, secondPasses } from '../server/press/second-pass';
import { clickPattern } from '../server/press/metre';
import { describeTrace, describeHit, spanText } from '../src/school/reader/trace';

it('Одинаковая пара звуков теперь решает две разные задачи с метрономом', () => {
  const math = workById('p75')!.units[19],
    groove = workById('p97')!.units[2];
  const one = math.tasks[1].ear!,
    two = groove.tasks[1].ear!;
  expect(one.events).toEqual(two.events);
  expect(one.bpm).toBe(84);
  expect(two.bpm).toEqual(one.bpm);
  expect(clickPattern(math, one)).toBe(1);
  expect(clickPattern(groove, two)).toBe(2);
  expect(one.events.map((e) => e[0][0])).toEqual([57, 64, 64, 64, 64]);
  expect(one.events.map((e) => e[1])).toEqual([1, 1, 1, 1, 1]);
  expect(extension({ id: 'p75', n: 20 }, 'q2').check).toContain('3 + 2');
  expect(extension({ id: 'p97', n: 3 }, 'q2').check).toContain('вторая и четвёртая');
});

it('Все 117 дополнений привязаны к реальным записям, задания и точки сверки различаются', () => {
  const items = Object.entries(secondPasses);
  expect(items.filter(([k]) => k.endsWith('.q2'))).toHaveLength(109);
  expect(items.filter(([k]) => k.endsWith('.s3'))).toHaveLength(8);
  for (const name of ['title', 'action', 'check'] as const)
    expect(new Set(items.map(([, v]) => v[name])).size).toBe(items.length);
  for (const [ref, extension] of items) {
    const [id, n, key] = ref.split('.');
    const unit = workById(id)!.units[Number(n) - 1];
    if (key === 's3') expect(unit.sheets[2].audio.length).toBe(3);
    else expect(unit.tasks[1].ear?.events.length).toBeGreaterThan(1);
    expect(extension.check.length).toBeGreaterThan(45);
    expect(extension.action.length).toBeGreaterThan(65);
  }
});

it('Полная длина, паузы и акустические ориентиры у каждого звукового вопроса', () => {
  let count = 0,
    duets = 0,
    events = 0;
  for (const book of works)
    for (const unit of book.units)
      for (const task of unit.tasks) {
        const clip = task.ear;
        if (!clip) continue;
        count++;
        if (clip.second) duets++;
        const { parts, duration } = describeTrace(clip);
        expect(duration).toBe(clip.events.reduce((sum, e) => sum + e[1], 0));
        expect(parts).toHaveLength(clip.second ? 2 : 1);
        for (const [i, line] of parts.entries()) {
          const lane = (i ? clip.second : clip.events)!;
          expect(line.at(-1)?.end).toBe(duration);
          for (const [j, item] of line.entries()) {
            events++;
            expect(item.pitch + ' ' + item.duration).not.toMatch(/NaN|undefined|Infinity/);
            expect(item.pause).toBe(!lane[j][0].length);
            expect(item.end - item.start).toBe(lane[j][1]);
            expect(item.weight).toBeGreaterThanOrEqual(0);
            expect(item.weight).toBeLessThanOrEqual(1);
          }
        }
      }
  expect([count, duets, events]).toEqual([1101, 16, 4792]);
  expect(describeHit([[59], 2, -1])).toBe('Шумовой удар');
  expect(describeHit([[64], 4, 0.78, 'plain', { kind: 'bend', to: 64.75 }])).toMatch(/75 центов вверх/);
  expect(spanText(0.75)).toBe('три тридцать вторых');
});
