import { expect, it } from 'vitest';
import { directory, guide } from '../scripts/review/directory';
import { shelfLine, counted } from '../scripts/review/titles';
import { ledger } from '../scripts/review/catalog';
import { academySets, setLink } from '../src/data/academy-sets';
import { editions, sku } from '../src/data/catalog';
import { packs } from '../src/data/packs';
import { schoolScreens } from './browser/pages';

it('Справочник описывает все четыре раздела свободной библиотеки', () => {
  const groups = directory();
  expect(groups.map((g) => g.rows.length)).toEqual([
    academySets.length,
    schoolScreens.size,
    editions.length,
    packs.length,
  ]);
  expect(new Set(groups.flatMap((g) => g.rows.map((x) => x.href))).size).toBe(
    groups.reduce((n, g) => n + g.rows.length, 0),
  );
  expect(groups[0].rows.map((x) => x.href)).toEqual(academySets.map((s) => setLink(s.id)));
  expect(new Set(groups[1].rows.map((x) => x.href))).toEqual(new Set(schoolScreens.keys()));
  const text = guide();
  for (const { rows } of groups)
    for (const { title, href } of rows) {
      expect(text).toContain(title);
      expect(text).toContain('http://localhost:4321' + href);
    }
  expect(text).not.toMatch(/₽|доплатить|цена издания|добавить в корзину|покупатель|по подписке/i);
});
it('Подсчёт включает уроки один раз, программы и повторные подборки отдельно', () => {
  const extra = editions.slice(48).reduce((n, b) => n + b.contents.length, 0);
  expect(shelfLine()).toMatchObject({
    count: editions.length + 10,
    lessons: 500,
    practicefilms: 400,
    workbooks: 10,
    editions: editions.length,
    programs: academySets.length,
    totalpages: editions.reduce((n, b) => n + b.pages, 320),
    chapters: 812 + extra,
    sheets: 2974 + extra * 4,
    tracks: 4611 + extra * 12,
    questions: 1624 + extra * 2,
  });
  expect([1, 2, 5, 11, 21].map((n) => counted(n, 'этап', 'этапа', 'этапов'))).toEqual([
    '1 этап',
    '2 этапа',
    '5 этапов',
    '11 этапов',
    '21 этап',
  ]);
});
it('Таблица изданий содержит прямую ссылку на каждый PDF и описывает форматы', async () => {
  const data = await ledger();
  expect(data.trim().split('\r\n')).toHaveLength(editions.length + packs.length + 1);
  for (const id of [...editions.map(sku), ...packs.map((p) => p.id)]) {
    expect(data.split('/api/editions/' + id + '/file')).toHaveLength(2);
  }
  expect(data).not.toMatch(/₽|цена|оформить заказ|условия доступа|после покупки|оплатить/i);
}, 30000);
