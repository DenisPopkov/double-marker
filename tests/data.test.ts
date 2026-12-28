import { describe, expect, it } from 'vitest';
import { bookById, books, editions, sku } from '../src/data/catalog';
import { bookshelf } from '../src/data/shelf';
import { topicPacks, packFlow, packPath } from '../src/data/packs';
import { academySets, setLink } from '../src/data/academy-sets';
import { academyPaths } from '../src/data/academy-paths';
import { paths } from '../src/data/paths';
import { pageCountText, bookPath, readPath } from '../src/data/presentation';
import { firstSteps, lessonById } from '../src/data/lessons';
import { links, navigation } from '../src/config/navigation';

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

describe('Каталог изданий', () => {
  it('все коды P01–P100 уникальны и имеют постоянные адреса', () => {
    expect(books).toHaveLength(100);
    expect(editions.length).toBeGreaterThanOrEqual(59);
    expect(new Set(books.map((book) => book.id)).size).toBe(books.length);
    expect(new Set(books.map((book) => book.slug)).size).toBe(books.length);
    for (const book of books) {
      expect(book.id).toMatch(/^P(0[1-9]|[1-9][0-9]|100)$/);
      expect(book.slug).toMatch(slugPattern);
      expect(bookById(book.id)).toBe(book);
      if (!book.facts) {
        expect(book.status).toBe('hidden');
        expect(editions).not.toContain(book);
        continue;
      }
      expect(Number.isInteger(book.pages)).toBe(true);
      expect(book.pages).toBeGreaterThan(0);
      expect(book).not.toHaveProperty('price');
      expect(book.status).toBe('ready');
      expect(book.facts?.id).toBe(sku(book));
    }
  });

  it('сверяет объём и стабильный код первых 59 изданий', () => {
    const sizes = [
      24, 24, 32, 64, 32, 56, 48, 68, 48, 64, 40, 72, 64, 52, 72, 80, 96, 88, 68, 350, 120, 48, 32, 114, 119,
      114, 79, 137, 107, 125, 142, 84, 142, 107, 125, 107, 107, 90, 96, 131, 96, 142, 90, 84, 142, 125, 107,
      222, 119, 114, 102, 114, 119, 125, 107, 114, 119, 114, 125,
    ];
    expect(
      editions
        .filter((b) => Number(b.id.slice(1)) <= sizes.length)
        .map((book) => [book.id, book.pages])
        .sort(),
    ).toEqual(sizes.map((pages, i) => ['P' + String(i + 1).padStart(2, '0'), pages]));
    expect(editions.every((b) => pageCountText(b) === b.pages + ' стр.')).toBe(true);
  });

  it('ведёт только на существующие страницы изданий и исключает ссылки на саму книгу', () => {
    for (const { id, related } of editions) {
      expect(new Set(related).size).toBe(related.length);
      expect(related).not.toContain(id);
      for (const other of related) expect(editions).toContain(bookById(other));
    }
  });

  it('собирает карточки книг и 10 отдельных тематических тетрадей с прямым переходом к чтению', () => {
    expect(bookshelf).toHaveLength(editions.length + topicPacks.length);
    expect(new Set(bookshelf.map((item) => item.id)).size).toBe(editions.length + topicPacks.length);
    expect(bookshelf.filter((item) => item.pack).map((item) => item.id)).toEqual(topicPacks.map((p) => p.id));
    expect(bookshelf.filter((item) => item.book).map((item) => item.id)).toEqual(editions.map(sku).sort((a,b)=>Number(a.slice(1))-Number(b.slice(1))));
    for (const item of bookshelf) {
      expect(item).not.toHaveProperty('price');
      expect(item).not.toHaveProperty('free');
      if (item.book) {
        expect(item.href).toBe(bookPath(item.book));
        expect(item.read).toBe(readPath(item.book));
      } else {
        const pack = item.pack!;
        expect(item.href).toBe(packPath(pack));
        expect(item.read).toBe(pack.items[0].href + '?via=' + packFlow(pack));
      }
    }
  });

  it('даёт описание, аудиторию, оглавление и поисковые термины для каждой обложки', () => {
    for (const book of editions) {
      expect(book.summary.length).toBeLessThanOrEqual(Number(book.id.slice(1)) < 49 ? 165 : 210);
      expect(book.contents.length).toBeGreaterThanOrEqual(8);
      expect(book.facts!.starts).toHaveLength(book.contents.length);
      expect(book.keywords.length).toBeGreaterThan(0);
      for (const value of [book.title, book.summary, book.audience, ...book.contents, ...book.keywords]) {
        expect(value.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('ведёт из шапки к материалам и инструментам', () => {
    expect(navigation.map((item) => item.href)).toEqual([
      '/lessons/',
      '/books/',
      '/programs/',
      '/gear/',
      '/tools/',
    ]);
  });

  it('открывает материалы тридцати программ и связывает задания с конкретными главами', () => {
    const ids = new Set(bookshelf.map((p) => p.id));
    expect(academySets).toHaveLength(30);
    expect(new Set(academySets.map((p) => p.id)).size).toBe(30);
    expect(academySets.reduce((count, p) => count + academyPaths[p.id].stages.length, 0)).toBe(201);
    for (const program of academySets) {
      expect(program).not.toHaveProperty('price');
      expect(setLink(program.id)).toBe('/programs/' + program.id + '/');
      expect(new Set(program.parts).size).toBe(program.parts.length);
      for (const id of program.parts) expect(ids.has(id), id).toBe(true);
      for (const step of academyPaths[program.id].stages) {
        const source = editions.find((b) => sku(b) === step.id);
        expect(source?.contents[step.chapter - 1], step.id).toBeTruthy();
      }
    }
    expect(new Set(academySets.find((p) => p.id === 'all-set')!.parts)).toEqual(ids);
  });
});

describe('Образовательные маршруты', () => {
  it('открывает пять направлений по разным адресам с доступными страницами книг', () => {
    expect(paths.map((path) => path.slug)).toEqual(['start', 'noty', 'akkordy', 'gammy', 'garmoniya']);
    for (const path of paths) {
      expect(path.slug).toMatch(slugPattern);
      expect(path.summary.length).toBeLessThanOrEqual(160);
      expect(editions).toContain(bookById(path.bookId));
    }
  });

  it('сохраняет пять шагов маршрута новичка и отдельный вход в «Старт»', () => {
    const start = paths.find((path) => path.slug === 'start')!;
    expect(start.steps.map((s) => s.id)).toEqual(['B01', 'B02', 'B03', 'B04', 'B05']);
    expect(start.steps.map((s) => s.lessonId)).toEqual(firstSteps.map((l) => l.id));
    const entry = new URL(links.start, 'https://books.test');
    expect(entry.pathname).toBe('/start/');
    expect(links.reader).toBe('/read/odna-nota/');
  });

  it('не повторяет навык и привязывает каждый шаг к существующему уроку', () => {
    for (const { steps, slug } of paths) {
      expect(steps.length).toBeGreaterThanOrEqual(4);
      expect(steps.length).toBeLessThanOrEqual(7);
      expect(new Set(steps.map((step) => step.id)).size).toBe(steps.length);
      for (const step of steps) {
        expect(lessonById(step.lessonId).href).toBe('/lessons/' + step.lessonId + '/');
        if (slug !== 'start') expect(step.id).toMatch(/^M(0[1-9]|[12][0-9]|3[0-8])$/);
        expect(step.title.trim().length).toBeGreaterThan(0);
        expect(step.description.trim().length).toBeGreaterThan(0);
      }
    }
  });
});
