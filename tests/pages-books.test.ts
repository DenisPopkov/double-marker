import { bookForProduct } from '../src/data/catalog';
import { lookUp } from '../server/school/find';
import { searchTopics } from '../src/school/results';
import { chapterDetails, answer } from '../server/school/coach';
import { expect, it } from 'vitest';
import { encodePackage, decodePackage, groupFor, version } from '../scripts/pages/packages';
import { practice } from '../scripts/pages/practice';
import { works } from '../server/press';
import { prompts } from '../src/school/coach/types';

const get = (path: string, method = 'GET') => ({ url: new URL(path, 'https://school.invalid/'), method });
it('Только фиксированные адреса данных попадают в запросы браузера', () => {
  for (const book of works) {
    const id = book.id.toLowerCase();
    const path = '/api/editions/' + id + '/chapters/1';
    expect(groupFor(get(path))).toEqual({ name: id });
    expect(groupFor(get(path + '/answers/1', 'POST'))).toEqual({ name: id, action: true });
    expect(groupFor(get(path + '/audio/1.wav?click=1'))).toEqual({ name: id, action: true });
    expect(groupFor(get(path + '/practice/1'))).toEqual({ name: 'scores-' + id });
    expect(groupFor(get('/api/school/review/' + id + '_1/week/solution'))).toEqual({ name: id });
  }
  expect(groupFor(get('/api/editions/p20/lookup?query=F%23'))).toEqual({ name: 'atlas', action: true });
  for (const bad of ['p101', 'p00', 'p2', 'p01%2F..', 'x__proto__', 'other']) {
    expect(groupFor(get('/api/editions/' + bad + '/chapters/1'))).toBeUndefined();
  }
  for (const path of ['/api/school/coach', '/api/school/find'])
    expect(groupFor(get(path, 'POST'))).toBeUndefined();
});

it('После упаковки пропущенная громкость остаётся отличимой от нуля и пустой ячейки', () => {
  const blob = encodePackage({
    v: version,
    name: 'test',
    pages: { tone: [[], 1, undefined, 'muted'], table: [null, 0] },
  });
  const { tone, table } = decodePackage(blob).pages;
  const [, , volume = 1, colour] = tone as unknown[];
  expect([volume, colour, table]).toEqual([1, 'muted', [null, 0]]);
  expect(() => encodePackage({ name: 'test', v: version, pages: { length: Infinity } })).toThrow();
});

it('Ключи не выдаются по адресу другой книги, подмена вариантов и номера листа отвергается', async () => {
  const book = works[0];
  const source = { v: version, name: 'p01', chapters: [{ entry: book.units[0] }], pages: {} };
  const submit = (path: string, body: unknown) =>
    practice({ ...get('/api/editions/' + path, 'POST'), body: JSON.stringify(body) }, source);
  expect((await submit('p02/chapters/1/answers/1', { reveal: true })).status).toBe(404);
  expect((await submit('p01/chapters/1/answers/1', { choice: 'такого варианта нет' })).status).toBe(400);
  expect((await submit('p01/chapters/1/sheets/99/check', {})).status).toBe(404);
  const result = await submit('p01/chapters/1/answers/1', { choice: book.units[0].tasks[0].correct });
  expect(result.value).toMatchObject({ right: true, why: book.units[0].tasks[0].why });
});

it('Быстрые темы поиска возвращают те же главы и уроки, что и полная библиотека', async () => {
  const build = (query: unknown, context?: unknown) => ({
    ...get('/api/school/find', 'POST'),
    body: JSON.stringify({ query, context }),
  });
  const matches = Object.fromEntries(searchTopics.map((q) => [q, lookUp(q)]));
  const source = decodePackage(encodePackage({ name: 'questions', v: version, pages: {}, matches }));
  for (const q of searchTopics) {
    const request = build(' ' + q + ' ');
    expect(groupFor(request)).toEqual({ name: 'questions', action: true });
    const reply = await practice(request, source);
    expect(reply.status).toBe(200);
    expect(JSON.stringify(reply.value)).toBe(JSON.stringify(lookUp(q)));
    expect(groupFor(build(q, {}))).toBeUndefined();
  }
  for (const q of [null, 'constructor', '__proto__', 'Мой текст', 17, searchTopics])
    expect(groupFor(build(q))).toBeUndefined();
  expect((await practice(build(searchTopics[0]), { ...source, matches: {} })).status).toBe(404);
  expect((await practice(build('constructor'), source)).status).toBe(404);
  expect((await practice(build('Медиатор', {}), source)).status).toBe(400);
});

it('Частые вопросы открываются одним файлом и не заменяют ответ по выбранной главе', async () => {
  const build = (query: unknown, context?: unknown) => ({
    ...get('/api/school/coach', 'POST'),
    body: JSON.stringify({ query, context }),
  });
  const questions = Object.fromEntries(prompts.map((q) => [q, answer(q)]));
  const source = decodePackage(encodePackage({ name: 'questions', v: version, pages: {}, questions }));
  for (const q of prompts) {
    const request = build('  ' + q + '  ');
    expect(groupFor(request)).toEqual({ name: 'questions', action: true });
    const reply = await practice(request, source);
    expect(reply.status).toBe(200);
    expect(JSON.stringify(reply.value)).toBe(JSON.stringify(answer(q)));
    expect(groupFor(build(q, { book: 'p04', chapter: 1 }))).toEqual({ name: 'p04', action: true });
    expect(groupFor(build(q, null))).toBeUndefined();
  }
  expect((await practice(build(prompts[0], { book: 'p04', chapter: 1 }), source)).status).toBe(404);
  expect((await practice(build('constructor'), source)).status).toBe(404);
  expect((await practice(build(prompts[0]), { ...source, questions: {} })).status).toBe(404);
  expect((await practice(build(prompts), source)).status).toBe(400);
  for (const q of [null, {}, prompts, 'Что за звук?', 'Мой текст', '__proto__'])
    expect(groupFor(build(q))).toBeUndefined();
});

it('Явная ссылка на главу открывает нужную книгу, произвольный текст остаётся в поиске', async () => {
  const ask = (query: string, context?: unknown) => ({
    ...get('/api/school/coach', 'POST'),
    body: JSON.stringify({ query, context }),
  });
  const book = 'p100';
  const work = works.find((w) => w.id === 'P100')!;
  const source = {
    name: book,
    v: version,
    pages: {},
    chapters: work.units.map((entry, i) => ({ entry, coach: chapterDetails({ book, chapter: i + 1 }) })),
  };
  for (const query of [
    'P100 гл. 33',
    'объясни П100 главу 33',
    '  Р100, глава 03!',
    'P 100 гл. 99',
    'объясни проще P100 · гл 5',
  ]) {
    const request = ask(query);
    expect(groupFor(request)).toEqual({ name: book, action: true });
    const response = await practice(request, source);
    expect(response.status).toBe(200);
    expect(JSON.stringify(response.value)).toBe(JSON.stringify(answer(query)));
    expect(groupFor(ask(query, { book: 'p01', chapter: 2 }))).toEqual({ name: 'p01', action: true });
  }
  for (const q of [
    'P100 с. 33',
    'Расскажи про P100 гл. 33',
    'P101 глава 1',
    'P100 гл. 33/произвольный',
    'P100 гл. 0',
  ])
    expect(groupFor(ask(q))).toBeUndefined();
  expect(groupFor(ask('P1 гл. 4'))?.name).toBe('p01');
  expect(groupFor(ask('P100 гл. 33', null))).toBeUndefined();
});

it('Разбор получает только код выбранной книги и сверяет его с данными главы', async () => {
  const build = (context: unknown, query = 'О чём эта глава?') => ({
    ...get('/api/school/coach', 'POST'),
    body: JSON.stringify({ context, query }),
  });
  for (const bad of [false, 'p101', 'p0', '/p01/', 'P13', 'p20?name', '__proto__', ['p59']])
    expect(groupFor(build({ book: bad, chapter: 1 }))).toBeUndefined();
  expect(groupFor(build(undefined, 'Мой текст p04'))).toBeUndefined();
  expect(groupFor({ ...get('/api/school/coach', 'POST'), body: '{' })).toBeUndefined();
  for (const book of ['p01', 'p24', 'p48', 'p100']) {
    const work = works.find((w) => w.id.toLowerCase() === book)!;
    const source = decodePackage(
      encodePackage({
        name: book,
        v: version,
        pages: {},
        chapters: work.units.map((entry, i) => ({
          entry,
          coach: chapterDetails({ book, chapter: i + 1 }),
        })),
      }),
    );
    const context = { book, chapter: work.units.length };
    for (const q of [
      'Как выполнить упражнение?',
      'Что значит ноль?',
      'Медиатор',
      'Упражнение без ответа',
      'Составь план ужина',
    ]) {
      const request = build(context, q);
      expect(groupFor(request)).toEqual({ name: book, action: true });
      const result = await practice(request, source);
      expect(result.status).toBe(200);
      expect(JSON.stringify(result.value)).toBe(JSON.stringify(answer(q, context)));
    }
    expect((await practice(build({ ...context, chapter: 99 }), source)).value).toEqual({ also: [] });
    expect((await practice(build({ ...context, chapter: 0 }), source)).status).toBe(400);
    expect((await practice(build(context, 'x'), source)).status).toBe(400);
    expect((await practice(build({ book: 'p02', chapter: 1 }), source)).status).toBe(404);
  }
});

it('Для номера главы или страницы достаточно одного тома с проверенным адресом', async () => {
  const book = bookForProduct('p100')!.facts!;
  const data = { name: book.id, v: version, pages: { '/api/editions/p100': book } };
  const request = (query: string) => ({ ...get('/api/school/find', 'POST'), body: JSON.stringify({ query }) });
  for (const q of ['Р100 гл. 33', 'p100 глава 33', 'P100 с. 163', 'П100 200', 'П100 гл. 34', 'P100 201']) {
    expect(groupFor(request(q))).toEqual({ name: 'p100', action: true });
    const reply = await practice(request(q), data);
    expect(reply.status).toBe(200);
    expect(reply.value).toEqual(lookUp(q));
  }
  for (const q of ['Р101 гл. 33', 'P100 с. 55 ноты', 'P100/глава/2', 'constructor', 'P00 с.1'])
    expect(groupFor(request(q))).toBeUndefined();
  expect((await practice(request('P04 с. 25'), data)).status).toBe(404);
  expect((await practice(request('Р100 гл. 1'), { ...data, pages: {} })).status).toBe(404);
});
