import { it, expect } from 'vitest';
import { academySets } from '../src/data/academy-sets';
import { academyPaths } from '../src/data/academy-paths';
import { lessons } from '../src/data/lessons';
import { skills } from '../src/pathway/course';
import { emblems, colors, humanName } from '../src/school/achievements/art';
import { challenges, programStatus, initial, applyMark, type Results } from '../src/school/achievements/model';
import { goals, marksOf, awardKey, joinMarks, type Goal } from '../src/school/achievements/marks';
import { possibleStages } from '../src/school/stages';
import { type Report } from '../src/school/tool-report';
import { backup, unpack, differences } from '../src/school/sync-data';
import { validItem } from '../src/school/sync-schema';

const take = (at: number, bpm = 60, score = 80, ref = 'single', tolerance = 95, uncertain = false): Report => ({
  tool: 'listener',
  at,
  score,
  bpm,
  exercise: 'Нота',
  detail: 'Восемь атак',
  execution: { count: 8, ref, tolerance, judged: 8, inTune: 7, pulse: 7, extra: 0, missed: 0, uncertain },
});
const record = (at: number, tool: Report['tool'], score?: number): Report => ({
  tool,
  score,
  at,
  exercise: 'Практика',
  detail: 'Подход',
});
const completed: Results = {
  ...initial,
  days: 5,
  skills: { active: 0, done: Object.fromEntries(skills.map((x) => [x.id, '2020-01-02'])), exams: {} },
  lessons: new Set(lessons.map((l) => l.id)),
  band: new Set(['a', 'b', 'c']),
  records: [
    record(1, 'ear', 80),
    record(2, 'ear', 80),
    record(3, 'ear', 80),
    record(4, 'rhythm', 75),
    record(5, 'rhythm', 75),
    take(6),
    take(7),
    take(8),
    take(9, 68),
    record(10, 'studio'),
    record(11, 'harmony'),
  ],
};
it('30 сертификатов можно получить только после выполнения всех этапов выбранной программы', () => {
  let total = 0;
  for (const plan of academySets) {
    const n = academyPaths[plan.id].stages.length;
    expect(programStatus(plan, new Set())).toMatchObject({ done: 0, n, next: 0, complete: false });
    expect(programStatus(plan, possibleStages)).toMatchObject({ done: n, n, next: -1, complete: true });
    for (let i = 0; i < n; i++) {
      total++;
      const other = new Set(possibleStages);
      other.delete(plan.id + '.' + (i + 1));
      other.add(plan.id + '.0');
      expect(programStatus(plan, other)).toMatchObject({ done: n - 1, n, next: i, complete: false });
    }
  }
  expect([total, academySets.length]).toEqual([201, 30]);
});
it('49 навыков имеют собственные названия и семь эмблем по темам, имя на листе нормализовано', () => {
  expect(new Set(skills.map((s) => s.name)).size).toBe(49);
  for (const s of skills) {
    expect(colors[s.branch]).toBeTruthy();
    expect(emblems[s.branch]).toMatch(/^M/);
  }
  expect(humanName('  Алёна   \u202eВолкова \n')).toBe('Алёна Волкова');
  expect(humanName('Я'.repeat(85))).toHaveLength(64);
});
it('Все 14 испытаний добровольны и достижимы, нельзя досрочно получить или потерять награду', () => {
  const blanks = challenges(initial),
    done = challenges(completed);
  expect(done.map((c) => c.id)).toEqual(goals);
  expect(new Set(goals).size).toBe(14);
  for (const [i, c] of done.entries()) {
    expect(blanks[i]).toMatchObject({ count: 0, active: false, ready: false, earned: undefined });
    expect(c.ready, c.id).toBe(true);
    expect(c.count).toBe(c.n);
    expect(applyMark(completed, c.id, 'claim')).toBeUndefined();
    const joined = { ...initial, marks: applyMark(initial, c.id, 'join')! };
    expect(applyMark(joined, c.id, 'claim')).toBeUndefined();
    expect(applyMark(joined, c.id, 'leave')).toEqual({});
    const earned = applyMark({ ...completed, marks: joined.marks }, c.id, 'claim', '2023-05-02')!;
    expect(earned).toEqual({ [c.id]: '2023-05-02' });
    const later = { ...initial, marks: earned };
    expect(challenges(later)[i]).toMatchObject({ earned: '2023-05-02', count: c.n });
    expect(applyMark(later, c.id, 'leave')).toBeUndefined();
    expect(applyMark(later, c.id, 'join')).toBeUndefined();
    expect(applyMark(later, c.id, 'claim')).toBeUndefined();
  }
});
it('Для повторов важны разные попытки, для ускорения разные темпы. Шум, допуск и другая фраза учитываются отдельно', () => {
  const records = [
    take(1),
    take(1),
    take(2, 64, 79),
    take(3, 62, 80, 'other'),
    take(4, 60, 83, 'single', 46),
    take(5, 60, 83, 'single', 95, true),
    take(6, 60, 83, 'mine'),
    take(7, 64, 83, 'mine'),
  ];
  const check = (id: Goal) => challenges({ ...initial, records }).find((c) => c.id === id)!;
  expect(check('repeat').count).toBe(1);
  expect(check('tempo').count).toBe(1);
  records.push(take(12, 67));
  expect(check('tempo').ready).toBe(true);
  expect(check('repeat').ready).toBe(false);
  records.push(take(15), take(22));
  expect(check('repeat').ready).toBe(true);
});
it('Переносит выбор и первую дату награды без имени и записей. При объединении награда сохраняется', () => {
  const a = { ear: 'active', sound: '2025-11-30', tour: '2020-05-13' },
    b = { ear: '2023-04-22', sound: 'active', tour: '2021-07-20', tempo: 'active' };
  const merged = { ear: '2023-04-22', sound: '2025-11-30', tempo: 'active', tour: '2020-05-13' };
  expect(joinMarks(a, b)).toEqual(merged);
  expect(joinMarks(b, a)).toEqual(merged);
  const packed = backup({ [awardKey]: b, 'dm.school.run.v1': [take(1)] }, false);
  const imported = unpack(packed, false).items;
  expect(imported).toEqual({ [awardKey]: b });
  const diff = differences({ raw: {}, blocked: [], items: { [awardKey]: a } }, imported);
  expect(diff[0].merge).toEqual(merged);
  for (const bad of [
    { sound: '2023-02-29' },
    { name: 'Тест' },
    { sound: { name: 'Анна' } },
    { sound: 'retired' },
    [],
    false,
    { '99': 'active' },
  ]) {
    expect(validItem(awardKey, bad)).toBe(false);
    expect(marksOf(bad)).toEqual({});
  }
});
