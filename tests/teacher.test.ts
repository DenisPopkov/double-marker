import demo from '../docs/academy/examples/first-week.json' with { type: 'json' };
import { test, expect } from 'vitest';
import { editions, sku } from '../src/data/catalog';
import { readPath } from '../src/data/presentation';
import { academySets } from '../src/data/academy-sets';
import { academyPaths } from '../src/data/academy-paths';
import {
  blank,
  deskKey,
  exportPlan,
  filterRows,
  fromSample,
  fromSearch,
  homeworkTime,
  importPlan,
  move,
  parseDesk,
  recordAt,
  rows,
  step,
  urlFor,
  type Volume,
} from '../src/school/teacher/model';
import { collect } from '../src/school/sync-data';
const books: Volume[] = editions.map((b) => ({
  id: sku(b),
  title: b.title,
  url: readPath(b),
  chapters: b.contents,
  level: b.level,
  series: b.facts!.series,
  starts: b.facts!.starts!,
}));
const plan = {
  ...blank(),
  title: 'Разбор',
  group: 'Группа 2',
  steps: [
    {
      ...step({ book: 'p01', chapter: 3 }),
      note: 'Внутренний комментарий',
      done: true,
      task: 'Сыграйте версию без подсказок.',
    },
    step({ book: 'p100', chapter: 33 }),
  ],
};
test('Все главы можно найти, открыть и включить в печатный комплект', () => {
  const entries = rows(books);
  expect(entries).toHaveLength(1858);
  for (const entry of entries) {
    const s = step(entry),
      where = recordAt(books, s)!;
    expect(where.title).toBe(entry.title);
    expect(where.page).toBeGreaterThan(0);
    expect(urlFor(books, s)).toBe(
      'https://denispopkov.github.io/double-marker' +
        entry.volume.url +
        '?chapter=' +
        entry.chapter +
        '&task=1',
    );
  }
  expect(filterRows(entries, 'p24', 'акустическая руке').map((t) => t.chapter)).toContain(1);
  expect(filterRows(entries, '', 'p100')).toHaveLength(33);
  expect(recordAt(books, { book: 'p25', chapter: -2 })).toBeUndefined();
  expect(fromSearch(new URLSearchParams('book=P01&chapter=3'), books)).toEqual({ book: 'p01', chapter: 3 });
  expect(fromSearch(new URLSearchParams('book=p25&chapter=0.5'), books)).toBeUndefined();
});
test('Шаблоны сохраняют каждое из 201 заданий и его критерий', () => {
  let count = 0;
  for (const { id, title } of academySets) {
    const base = academyPaths[id];
    const choices = base.stages.map(({ id: book, chapter, task, pass, period }) => ({
      book,
      chapter,
      task,
      pass,
      period,
    }));
    const doc = fromSample({ id, title, goal: base.result, stages: choices });
    expect(importPlan(exportPlan(doc, false), books).program).toEqual(doc);
    expect(doc.steps.map((t) => t.task)).toEqual(choices.map((t) => t.task));
    expect(doc.steps.map((t) => t.pass)).toEqual(choices.map((t) => t.pass));
    count += doc.steps.length;
  }
  expect(count).toBe(201);
});
test('Копия преподавателя и выдача ученику сохраняют разные данные', () => {
  const privateCopy = exportPlan(plan, true);
  expect(importPlan(privateCopy, books).program).toEqual(plan);
  expect(homeworkTime(plan)).toBe(90);
  const learner = exportPlan(plan, false);
  expect(learner).not.toContain('Группа 2');
  expect(learner).not.toContain('Внутренний комментарий');
  expect(importPlan(learner, books).program.steps[0]).toMatchObject({
    note: '',
    done: false,
    task: plan.steps[0].task,
  });
  expect(importPlan(exportPlan(plan, false, true), books).program.group).toBe('Группа 2');
  expect(plan.steps[0].done).toBe(true);
  expect(collect({ key: () => deskKey, length: 1, getItem: () => privateCopy }, true).items).toEqual({});
  const payload = JSON.parse(privateCopy);
  payload.kind = 'student';
  expect(importPlan(JSON.stringify(payload), books).program.steps[0].note).toBe('');
});
test('Проверка переноса и перестановка без потери правок', () => {
  const desk = { active: 0, plans: [plan] };
  const changed = move(plan.steps, 1, 0);
  expect(changed[1].note).toBe(plan.steps[0].note);
  expect(plan.steps[0].chapter).toBe(3);
  expect(move(changed, 1, 2)).toBe(changed);
  expect(parseDesk(desk, books)).toEqual(desk);
  expect(parseDesk({ ...desk, active: 2 }, books)).toBeUndefined();
  for (const patch of [
    { chapter: 123 },
    { url: 'file://elsewhere' },
    { book: 'p00' },
    { due: '2027-02-29' },
    { minutes: 0 },
    { sessions: -1 },
    { task: 'А'.repeat(481) },
    { quiz: 8 },
    { note: 1 },
  ]) {
    const file = JSON.parse(exportPlan(plan, true));
    Object.assign(file.program.steps[0], patch);
    expect(() => importPlan(JSON.stringify(file), books)).toThrow();
  }
  expect(() => importPlan('[]', books)).toThrow();
  expect(() => importPlan('{oops', books)).toThrow();
});

test('Раздаваемый учебный пример открывается в текущей версии', () => {
  const item = importPlan(JSON.stringify(demo), books);
  expect(item.kind).toBe('student');
  expect(item.program.steps).toHaveLength(4);
  expect(homeworkTime(item.program)).toBe(60);
  expect(item.program.steps.map((v) => v.quiz)).toEqual([1, 2, 2, 2]);
});
