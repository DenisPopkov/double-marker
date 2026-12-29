import { expect, it, vi } from 'vitest';
import { batches, textbookIndex } from '../server/school/textbook';
import { directory, find, initial, stageRef } from '../src/school/textbook/catalog';
import {
  makeBook,
  pageOf,
  sendDraft,
  receiveDraft,
  validTextbook,
  progress,
  movePage,
  limit,
  sourceCode,
} from '../src/school/textbook/model';
import { shelf, persist, keyOf, stale } from '../src/school/textbook/storage';
import { validItem, validItems } from '../src/school/sync-schema';
import { backup, unpack, collect } from '../src/school/sync-data';
const index = textbookIndex(),
  map = directory(index),
  known = new Set(map.keys());
it('Все материалы в каталоге имеют уникальные коды и проверяемые адреса', () => {
  expect(map.size).toBe(13798);
  const files = batches(),
    items = [...map.values()];
  expect(items.filter((row) => !row.title.trim() || !row.href.startsWith('/') || !sourceCode(row.ref))).toEqual(
    [],
  );
  expect(items.filter((row) => row.batch && !files.has(row.batch))).toEqual([]);
  const chapters = items.filter((r) => r.kind === 'chapter');
  expect(chapters).toHaveLength(1858);
  expect(items.filter((r) => r.kind === 'question')).toHaveLength(3716);
  const lessons = Array.from(files.values()).flatMap((b) => b.lessons);
  expect(lessons).toHaveLength(500);
  expect(lessons.filter((l) => !l.art && !l.figures?.length)).toEqual([]);
  expect(lessons.filter((l) => l.video && l.figures?.length === 2)).toHaveLength(400);
  expect(lessons.filter((l) => l.art)).toHaveLength(84);
  expect(items.filter((r) => r.kind === 'stage')).toHaveLength(201);
  for (const p of index.programs) {
    const refs = p.stages.map((_, i) => stageRef(p.id, i));
    expect(validTextbook(makeBook(p.title, refs, p.goal))).toBe(true);
    expect(refs.every((ref) => map.get(ref)?.task && map.get(ref)?.pass)).toBe(true);
  }
});
it('Фильтры отличают материал от упоминания в заголовке и уважают избранное', () => {
  const rows = [...map.values()],
    saved = new Set(['p01.1', 'sound-01', 'word.pick']);
  expect(find(rows, { ...initial, q: 'p01.1' }, saved)[0].ref).toBe('p01.1');
  expect(find(rows, { ...initial, q: '  МЕДИАТОР ', kind: 'word' }, saved)[0].ref).toBe('word.pick');
  expect(find(rows, { ...initial, kind: 'saved', book: 'p01' }, saved).map((r) => r.ref)).toEqual(['p01.1']);
  expect(find(rows, { ...initial, kind: 'stage', program: 'odd-set' }, saved).length).toBe(
    index.programs.find((v) => v.id === 'odd-set')!.stages.length,
  );
  expect(find(rows, { ...initial, kind: 'lesson', level: '0' }, saved).every((r) => r.level === 0)).toBe(true);
});
it('Оглавление, порядок и прогресс не меняют исходные материалы', () => {
  const b = makeBook('Ритм', ['rhythm-01', 'rhythm-01']);
  b.pages.unshift(pageOf('section', 'Неделя 1'));
  b.pages[1].done = true;
  const before = b.pages.map((v) => v.id);
  expect(new Set(before).size).toBe(3);
  expect(progress(b)).toEqual({ total: 2, done: 1, next: b.pages[2].id });
  expect(movePage(b.pages, 2, 1).map((v) => v.id)).toEqual([before[0], before[2], before[1]]);
  expect(movePage(b.pages, 0, 65)).toBe(b.pages);
  expect(b.pages.map((v) => v.id)).toEqual(before);
});
it('Перенос отдельной книги создаёт копию, отметки и пометки требуют явного выбора', () => {
  const b = makeBook('Для ученика', ['p15.2.1', 'word.pick', 'practice-500']);
  b.pages[0].done = true;
  b.pages[0].note = 'Повторить в пятницу';
  const clean = receiveDraft(sendDraft(b), known);
  expect(clean.id).not.toBe(b.id);
  expect(clean.pages[0]).toMatchObject({ done: false, note: '' });
  expect(receiveDraft(sendDraft(b, true), known).pages).toEqual(b.pages);
  const items = { [keyOf(b)]: b };
  expect(validItem(keyOf(b), b)).toBe(true);
  expect(validItems(items, false)).toBe(false);
  expect(unpack(backup(items, true), true).items).toEqual(items);
  expect(unpack(backup(items, true), false).items).toEqual({});
  expect(backup(items, false)).not.toContain(b.title);
});
it('Ошибочный импорт не может загрузить произвольный URL, незнакомые главы или чужое хранилище', () => {
  const b = makeBook('Проверка', ['p01.1']);
  const encode = (book: unknown) => JSON.stringify({ format: 'double-marker/textbook-1', book });
  for (const ref of [
    'word.foo',
    'p01.99',
    'p99.99.99',
    'practice-501',
    '//example.org',
    '../file',
    'stage.odd-set.80',
    'javascript:alert(1)',
  ]) {
    expect(() => receiveDraft(encode({ ...b, pages: [pageOf(ref)] }), known)).toThrow();
  }
  expect(() => receiveDraft(encode({ ...b, pages: [b.pages[0], b.pages[0]] }), known)).toThrow();
  expect(() => receiveDraft(encode({ ...b, href: 'test' }), known)).toThrow();
  expect(() => receiveDraft('x'.repeat(524289), known)).toThrow();
  expect(validTextbook({ ...b, pages: [pageOf('section')] })).toBe(false);
  expect(validTextbook({ ...b, pages: Array.from({ length: limit + 1 }, () => pageOf('word.pick')) })).toBe(
    false,
  );
  expect(validTextbook(b, keyOf(makeBook('Другая')))).toBe(false);
  expect(validTextbook({ ...b, goal: 'token=abc' })).toBe(false);
});
it('Отдельные тома не затирают более новую запись в другой вкладке', () => {
  const db = new Map<string, string>();
  const storage = {
    get length() {
      return db.size;
    },
    key: (i: number) => [...db.keys()][i] ?? null,
    getItem: (key: string) => db.get(key) ?? null,
    setItem: (k: string, v: string) => db.set(k, v),
    removeItem: (k: string) => db.delete(k),
  };
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('localStorage', storage);
  try {
    const first = makeBook('Пьеса', ['p01.1']),
      second = makeBook('Гаммы');
    persist(first);
    persist(second);
    const current = { ...first, title: 'Новая редакция' };
    persist(current, first);
    expect(() => persist(undefined, first)).toThrow(stale);
    expect(() => persist({ ...first, color: 'ink' }, first)).toThrow(stale);
    expect(collect(storage, false).items).toEqual({});
    expect(collect(storage, true).items).toEqual({ [keyOf(first)]: current, [keyOf(second)]: second });
    db.set(keyOf(second), 'bad');
    expect(shelf()).toEqual({ books: [current], lost: 1, blocked: false });
    persist(undefined, current);
    expect(shelf().books).toEqual([]);
    expect(db.get(keyOf(second))).toBe('bad');
  } finally {
    vi.unstubAllGlobals();
  }
});
