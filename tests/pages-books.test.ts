import { expect, it } from 'vitest';
import { encodePackage, decodePackage, groupFor, version } from '../scripts/pages/packages';
import { practice } from '../scripts/pages/practice';
import { works } from '../server/press';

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
