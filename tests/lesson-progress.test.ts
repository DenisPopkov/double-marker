import { describe, it, expect } from 'vitest';
import { validReport, progressGroups, type Report } from '../src/school/tool-report';
import { defaults } from '../src/school/profile';
import { initialMap } from '../src/pathway/state';
import { validItem, withoutText } from '../src/school/sync-schema';
import {
  windowOf,
  forecast,
  findings,
  planAdvice,
  byDay,
  dayNo,
  byExercise,
  measurements,
  compareMonth,
  type Scored,
} from '../src/school/progress/model';

const attempt = (day: string, score = 80, bpm = 60): Scored => ({
  tool: 'listener',
  at: Date.parse(day + 'T12:00:00'),
  score,
  bpm,
  exercise: 'Струна',
  detail: 'Опыт',
  execution: {
    ref: 'single',
    count: 10,
    pulse: 9,
    inTune: 7,
    judged: 9,
    missed: 1,
    extra: 2,
    uncertain: false,
    tolerance: 95,
  },
});
const first = attempt('2026-12-03');
const key = 'dm.school.run.v1';
describe('Динамика занятий', () => {
  it('Старые записи сохраняются, звук и лишние ключи не попадают в перенос', () => {
    const old = { at: 123, bpm: 50, tool: 'practice', exercise: 'Ля', detail: 'План' };
    expect(validItem(key, [old, first])).toBe(true);
    expect(validReport(old)).toBe(true);
    expect(validReport(first)).toBe(true);
    expect(withoutText(key, [first])).toBe(undefined);
    for (const updates of [
      { missed: 5 },
      { count: -4 },
      { count: NaN },
      { pulse: 11 },
      { ref: '/?book=p01' },
      { tolerance: 0 },
      { judged: 3 },
      { inTune: 11 },
      { extra: -1 },
    ]) {
      const row = { ...first, execution: { ...first.execution, ...updates } };
      expect(validReport(row)).toBe(false);
      expect(validItem(key, [row])).toBe(false);
    }
    expect(validItem(key, [{ ...first, execution: { ...first.execution, samples: [0, 0.5] } }])).toBe(false);
  });
  it('Период учитывает местные дни. Нет баллов за план, будущее, помехи или несуществующую дату', () => {
    const noise = attempt('2026-12-08');
    noise.execution!.uncertain = true;
    const plan: Report = { ...first, score: undefined, execution: undefined };
    const data = windowOf(
      [attempt('2026-12-02'), plan, first, noise, attempt('2026-12-09'), attempt('2026-12-10')],
      [{ date: '2026-12-04', skill: 'ear', quality: 3, minutes: 5, source: 'listen' }],
      '2026-12-09',
      7,
    );
    expect([data.graded.length, data.days, data.minutes, data.unreliable]).toEqual([2, 3, 5, 1]);
    expect(dayNo('2026-02-29')).toBeNaN();
    expect(dayNo('2028-03-01') - dayNo('2028-02-28')).toBe(2);
  });
  it('График по дням, темп отдельно от точности и допусков', () => {
    const a = attempt('2026-12-01', 80, 60),
      b = attempt('2026-12-01', 70, 68),
      c = attempt('2026-12-02', 84, 72);
    const strict = attempt('2026-12-02');
    strict.execution!.tolerance = 35;
    expect(
      byExercise([a, b, c, strict])
        .map((x) => x.items.length)
        .sort(),
    ).toEqual([1, 3]);
    expect(byDay([a, b, c], 'score')).toEqual([
      { date: '2026-12-01', value: 75, n: 2 },
      { date: '2026-12-02', value: 84, n: 1 },
    ]);
    expect(byDay([a, b, c], 'bpm').map((x) => x.value)).toEqual([64, 72]);
    const small = attempt('2026-12-03', 100);
    Object.assign(small.execution!, { count: 2, pulse: 2, judged: 1, inTune: 0, extra: 0, missed: 0 });
    expect(measurements([a, small])).toMatchObject({
      attempts: 2,
      count: 12,
      tempo: 92,
      pitch: 70,
      missed: 1,
      extra: 2,
    });
    expect(measurements([{ ...a, execution: undefined }]).pitch).toBeUndefined();
  });
  it('Сравнение месяцев не даёт перевеса частым медленным дублям', () => {
    const items = [
      attempt('2026-11-02', 50, 80),
      attempt('2026-11-03', 100, 60),
      attempt('2026-11-05', 100, 60),
      attempt('2026-12-01', 90, 60),
      attempt('2026-12-02', 80, 80),
      attempt('2026-12-03', 70, 110),
    ];
    const change = compareMonth(items, '2026-11', '2026-12');
    expect(change.a).toMatchObject({ score: 75, count: 3, common: 3, fastest: 60 });
    expect(change.b).toMatchObject({ score: 85, common: 2, fastest: 80 });
    expect(compareMonth([items[0], items[5]], '2026-11', '2026-12').a.score).toBeUndefined();
  });
  it('Рекомендации опираются на сопоставимые подходы и темп конкретной игры', () => {
    const quick = attempt('2026-12-01', 72, 100);
    expect(findings([quick, quick, quick], defaults).needs).toBeUndefined();
    const samples = [1, 2, 3].flatMap((d) => [
      attempt('2026-12-0' + d, 95, 72),
      attempt('2026-12-0' + d, 67, 100),
    ]);
    const report = findings(samples, defaults);
    expect(report.strong.latest.bpm).toBe(72);
    expect(report.needs.latest.bpm).toBe(100);
    expect(planAdvice(report.needs.latest)).toMatchObject({
      rate: 85,
      href: '/school/listener/?exercise=single&tempo=85',
    });
    expect(planAdvice({ ...quick, tool: 'race' }).href).toContain('&level=1');
    expect(planAdvice(quick).text).toContain('спорную ноту');
    expect(planAdvice({ ...quick, bpm: 42 }).rate).toBe(42);
  });
  it('Прогноз по первой открытой ступени не обещает сдачу без данных', () => {
    const m = { ...initialMap, done: { 0: '2026-11-01', 1: '2026-11-04', 2: '2026-11-07' } };
    expect(forecast(initialMap, '2026-11-07').date).toBeUndefined();
    expect(forecast(m, '2026-11-06').date).toBeUndefined();
    expect(forecast(m, '2026-11-07')).toMatchObject({
      history: 3,
      span: 7,
      days: 10,
      date: '2026-11-17',
      href: '/academy/?level=0&branch=3',
    });
    expect(forecast(m, '2026-11-22').date).toBeUndefined();
    const all = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i, '2026-11-07']));
    expect(forecast({ ...m, done: all(7) }, '2026-11-08').href).toContain('#exam');
    expect(forecast({ ...m, done: all(7), exams: all(1) }, '2026-11-08').stage?.i).toBe(1);
    expect(forecast({ ...m, done: all(49), exams: all(7) }, '2026-11-08').stage).toBeUndefined();
  });
});

it('Кабинет и развёрнутый график одинаково фильтруют ненадёжные попытки и разные допуски', () => {
  const a = attempt('2026-04-30', 80),
    b = attempt('2026-05-04', 93),
    c = attempt('2026-05-01', 45),
    d = attempt('2026-05-02', 35);
  c.execution!.uncertain = true;
  d.execution!.tolerance = 53;
  const row = progressGroups([a, c, d, b])[0];
  expect(row.change).toBe(13);
  expect(row.points).toEqual([a, b]);
  expect(progressGroups([a, c])[0].last).toBeUndefined();
  expect(byExercise([a, d, b])).toHaveLength(2);
});
