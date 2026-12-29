import { it, expect } from 'vitest';
import { editions, sku } from '../src/data/catalog';
import { workById } from '../server/press';
import { readerPages } from '../server/press/pagination';
import { address, draft, readSpot, published, issues, type Volume } from '../src/school/corrections/location';

const books: Volume[] = editions.map((b) => ({ ...b.facts!, paper: readerPages(workById(sku(b))!) }));
it('Форма однозначно указывает исходную страницу, лист, упражнение и код WAV всей библиотеки', () => {
  const media = new Set<string>();
  let pages = 0,
    tasks = 0,
    chapters = 0,
    sheets = 0;
  for (const book of books) {
    const { paper, slug } = book;
    expect(paper).toHaveLength(book.pages);
    for (const [i, p] of paper!.entries()) {
      const result = address(book, { type: 'print', page: i + 1 })!;
      expect(result.page).toBe(i + 1);
      expect(result.path).toBe('/read/' + slug + '/?view=print&paper=' + (i + 1));
      pages++;
      if (p.leaf) {
        const row = address(book, { type: 'sheet', chapter: p.chapter, sheet: p.leaf })!;
        expect(row.page).toBe(i + 1);
        row.codes.forEach((c) => media.add(book.id + c));
        sheets++;
      }
    }
    for (let c = 1; c <= book.contents.length; c++) {
      chapters++;
      const row = address(book, { type: 'lesson', chapter: c })!;
      expect(row.page).toBe(book.starts![c - 1]);
      for (const code of row.codes) media.add(book.id + code);
      for (const task of [1, 2]) {
        const result = address(book, { type: 'task', chapter: c, task })!;
        const q = 2 * (c - 1) + task;
        const interval = paper![result.page - 1].questions!;
        expect(interval[0] <= q && q <= interval[1]).toBe(true);
        expect(result.path).toBe('/read/' + slug + '/?chapter=' + c + '&task=' + task);
        for (const code of result.codes) media.add(book.id + code);
        tasks++;
      }
    }
  }
  expect([books.length, pages, chapters, tasks, media.size]).toEqual([100, 10808, 1858, 3716, 17163]);
  expect(sheets).toBeGreaterThan(6000);
});
it('Публичная ссылка строится по книге и диапазону. Инициалы устройства и сторонние параметры не нужны.', () => {
  const b = books.find((b) => b.id === 'p04')!;
  const where = address(
    b,
    { type: 'lesson', chapter: 1 },
    { section: 'intro', from: 0, end: 37, text: 'Фрагмент', name: 'Вступление' },
  )!;
  const short = draft(b, {
    where,
    left: true,
    kind: 'Опечатка',
    comment: 'Уточните & проверьте ? #1\n@sample',
    code: 'unknown',
  });
  const url = new URL(short.url);
  expect(url.origin + url.pathname).toBe(issues);
  expect(url.searchParams.get('body')).toBe(short.body);
  expect(short.body).toContain(published + '/read/intervaly/?chapter=1#excerpt-intro-0-37');
  expect(short.body).toContain('для левшей');
  expect(short.body).not.toContain('unknown');
  expect(short.body).toContain('\n    @sample');
  const text = 'Проверить '.repeat(125);
  const large = draft(b, { where, left: false, kind: 'Ноты или табулатура', comment: text });
  expect(large.overflow).toBe(true);
  expect(large.text).toContain(text.trim());
  expect(new URL(large.url).searchParams.has('body')).toBe(false);
});
it('Ошибочные номера, неподходящие разделы и фрагменты не порождают чужую ссылку', () => {
  const b = books[0];
  expect(address(b, { type: 'print', page: 0 })).toBeUndefined();
  expect(address(b, { type: 'task', chapter: 1, task: 3 })).toBeUndefined();
  expect(address(b, { type: 'sheet', chapter: 1, sheet: 300 })).toBeUndefined();
  expect(
    address(b, { type: 'lesson', chapter: 1 }, { section: 's1-ask', from: 1, end: 9, text: '', name: '' }),
  ).toBeUndefined();
  expect(readSpot('#excerpt-s5-walkthrough-10-17', 's5-walkthrough')).toEqual({ from: 10, end: 17 });
  for (const hash of [
    '#excerpt-intro-9-2',
    '#excerpt-intro-1-100001',
    '#excerpt-intro-1-1?x',
    '#excerpt-detail-1-8',
    '#ink-intro-3',
  ])
    expect(readSpot(hash, 'intro')).toBeUndefined();
});
