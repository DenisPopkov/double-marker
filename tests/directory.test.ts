import { describe, expect, it } from 'vitest';
import { workById } from '../server/press';
import { paginate, readerPages, starts } from '../server/press/pagination';
import { sourcesFor, references } from '../server/press/series/sources';
import { bookById } from '../src/data/catalog';
import { readPath } from '../src/data/presentation';
import { byBook, byTerm, code, directory, termKey } from '../src/school/atlas/directory';
import { chapterLinks } from '../src/school/atlas/links';
import { locate } from '../src/academy/locator';
import { pageMatches, shelfQuery } from '../scripts/pdfs/shelf-locator';

const work = workById('p100')!;
const pages = paginate(work);
const atlas = {
  id: 'p100',
  paper: readerPages(work),
  starts: starts(pages),
  contents: work.units.map((u) => u.title),
};

describe('Оба указателя P100', () => {
  it('Каждая из 99 ссылок ведёт к соответствующей главе, странице и книге', () => {
    expect(directory).toHaveLength(33);
    expect(pages).toHaveLength(200);
    expect(pages.slice(-5).map((p) => p.kind)).toEqual(['subject', 'subject', 'subject', 'subject', 'volumes']);
    expect(byBook.map((x) => x.volume)).toEqual(Array.from({ length: 99 }, (_, i) => i + 1));
    for (const { volume, lesson, chapter } of byBook) {
      const id = code(volume);
      const target = workById(id.toLowerCase())!;
      const item = chapterLinks(chapter).find((x) => x.id === id)!;
      const page = starts(paginate(target))[lesson - 1];
      expect(item.page).toBe(page);
      expect(item.name).toBe(target.units[lesson - 1].title);
      expect(item.chapter).toBe(lesson);
      expect(readerPages(target)[page - 1].chapter).toBe(lesson);
      expect(item.href).toBe(readPath(bookById(item.id)) + '?chapter=' + lesson);
    }
  });
  it('Все 198 понятий можно найти в читалке и на автономной полке', () => {
    expect(new Set(byTerm.map((x) => termKey(x.term))).size).toBe(198);
    for (const { term, chapter } of byTerm) {
      const page = atlas.starts[chapter - 1];
      expect(
        locate(atlas, term).map((x) => x.page),
        term,
      ).toContain(page);
      expect(
        pageMatches(atlas, '', shelfQuery('Р100 ' + term)).hits.map((x) => x.page),
        term,
      ).toContain(page);
    }
    expect(locate(atlas, '999')).toEqual([]);
    for (const [variant, term] of [
      ['босса-нова', 'Босанова'],
      ['дроп Д', 'Drop D'],
      ['Сaged', 'CAGED'],
      ['Р38', 'P38'],
    ])
      expect(termKey(variant)).toBe(termKey(term));
  });
  it('У каждой главы есть свои ссылки, все источники энциклопедии используются', () => {
    const refs = atlas.contents.map((_, i) => sourcesFor('P100', i + 1));
    for (const group of refs) {
      expect(group.length).toBeGreaterThan(1);
      expect(new Set(group.map(([, url]) => new URL(url).href)).size).toBe(group.length);
    }
    for (const [, url] of references.P100) expect(refs.flat().map((x) => x[1])).toContain(url);
  });
});
