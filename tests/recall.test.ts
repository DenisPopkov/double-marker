import { expect, it } from 'vitest';
import { recallCard } from '../server/school/recall';
import { studentShelf } from '../server/school/shelf';
import { validItem } from '../src/school/sync-schema';
import { differences } from '../src/school/sync-data';
import {
  plans,
  plus,
  recallKey,
  trial,
  schedule,
  validPlans,
  validPlan,
  validRef,
  mergePlans,
  type Plan,
} from '../src/school/recall/clock';
import { library, upcoming } from '../src/school/recall/queue';

const shelf = studentShelf(),
  all = library(shelf);
const a: Plan = { start: '2028-02-23' };
const miss = trial(a, 'week', '2028-03-01', false, true)!;
const week = trial(miss, 'week', '2028-03-02', true, true)!;
const finished = trial(week, 'month', '2028-03-24', true, true)!;
it('Две разные проверки для каждой завершённой темы со ссылкой на источник', () => {
  const ids = new Set(all.map((t) => t.ref));
  expect(ids.size).toBe(2645);
  let audible = 0,
    withChoices = 0;
  for (const row of all) {
    expect(validRef(row.ref), row.ref).toBe(true);
    expect(row.href).toMatch(/^\/[a-z]/);
    const week = recallCard(row.ref, 'week'),
      month = recallCard(row.ref, 'month');
    expect(week.ask).not.toEqual(month.ask);
    for (const q of [week, month]) {
      const s = q.solution;
      expect(q.ask && s.correct && s.practice.length && s.criteria.length).toBeTruthy();
      expect([...s.practice, ...s.criteria].every((v) => v.trim().length > 0)).toBe(true);
      if (q.choices) {
        withChoices++;
        expect(new Set(q.choices).size).toBe(3);
        expect(q.choices).toContain(s.correct);
      }
      if (q.audio) {
        audible++;
        expect(q.audio).toMatch(/^\/api\/editions\/p\d{2,3}\/chapters\/\d+\/audio\/q[12]\.wav$/);
      }
    }
  }
  expect([withChoices, audible]).toEqual([5032, 1631]);
  for (const ref of ['__proto__', 'p01.40', 'p101.1', 'hands-99', 'first-set.9', 'skill-49', 'practice-100'])
    expect(() => recallCard(ref, 'week')).toThrow();
});
it('Календарные сроки переживают 29 февраля, смены года и перевод часов', () => {
  expect(plus(a.start, 7)).toBe('2028-03-01');
  expect(plus('2026-12-31', 30)).toBe('2027-01-30');
  expect(plus('2027-03-27', 7)).toBe('2027-04-03');
  expect(schedule(a, '2028-02-29')).toEqual({
    date: '2028-03-01',
    round: 'week',
    status: 'next',
    retry: false,
  });
  expect(trial(a, 'week', '2028-02-29', true, true)).toBeUndefined();
  expect(trial(a, 'week', '2028-02-30', true, true)).toBeUndefined();
  expect(trial(a, 'month', '2030-04-10', true, true)).toBeUndefined();
  expect(schedule(miss, '2028-03-01')).toMatchObject({ retry: true, date: '2028-03-02', status: 'next' });
  expect(trial(miss, 'week', '2028-03-01', true, true)).toBeUndefined();
  expect(week.week?.attempts).toBe(2);
  expect(schedule(week, '2028-03-23')).toMatchObject({ round: 'month', date: '2028-03-24', status: 'next' });
  expect(schedule(finished, '2028-04-22').status).toBe('passed');
  expect(trial(finished, 'month', '2028-04-22', true, true)).toBeUndefined();
});
it('Две части обязательны, просроченные этапы не закрываются в один день', () => {
  const late = trial(a, 'week', '2028-05-01', true, true)!;
  expect(schedule(late, '2028-05-01')).toMatchObject({ status: 'next', date: '2028-05-02' });
  const next = trial(late, 'month', '2028-05-02', true, false)!;
  expect(schedule(next, '2028-05-03')).toMatchObject({
    round: 'month',
    date: '2028-05-03',
    status: 'due',
    retry: true,
  });
  expect(validPlan(next)).toBe(true);
});
it('По датам разных источников строится одна очередь. Снятая отметка не попадает в список.', () => {
  const topics = upcoming(
    shelf,
    '2028-03-01',
    { 'p01.1': a, 'sound-01': week, 'practice-500': finished },
    new Map<string, string | undefined>([
      ['p01.1', undefined],
      ['practice-500', undefined],
      ['hands-04', undefined],
      ['skill-0', '2028-01-04'],
      ['month-2', '2028-02-27'],
    ]),
  );
  expect(topics.map((t) => t.ref)).toEqual(['skill-0', 'p01.1', 'month-2', 'practice-500', 'hands-04']);
  expect(topics.at(-1)?.plan).toBeUndefined();
});
it('Перенос всего графика сохраняет зачёт и отбрасывает подменённые данные', () => {
  const data = Object.fromEntries(all.map((t) => [t.ref, finished]));
  expect(validPlans(data)).toBe(true);
  expect(validItem(recallKey, data)).toBe(true);
  expect(validItem(recallKey, { 'hands-01': { ...week, comment: 'не часть истории' } })).toBe(false);
  expect(validPlans({ 'month-1': { start: '2028-02-31' } })).toBe(false);
  expect(validPlan({ ...miss, month: finished.month })).toBe(false);
  expect(validPlan({ ...week, week: { ...week.week, attempts: 3 } })).toBe(false);
  expect(validPlan({ ...a, week: { ...week.week, date: '2028-02-28' } })).toBe(false);
  expect(validPlans(JSON.parse('{"__proto__":{"start":"2028-03-01"}}'))).toBe(false);
  expect(plans([a])).toEqual({});
  const local = { 'p01.1': week, 'practice-105': finished },
    other = { 'p01.1': finished, 'hands-01': a, 'practice-105': miss };
  const result = { 'p01.1': finished, 'hands-01': a, 'practice-105': finished };
  expect(mergePlans(local, other)).toEqual(result);
  expect(mergePlans(other, local)).toEqual(result);
  expect(
    differences({ items: { [recallKey]: local }, blocked: [], raw: {} }, { [recallKey]: other })[0].merge,
  ).toEqual(result);
});
