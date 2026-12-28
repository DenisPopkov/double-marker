import { describe, expect, it } from 'vitest';
import { editions } from '../src/data/catalog';
import { inStart } from '../src/academy/model';
import { academySets, setLink } from '../src/data/academy-sets';
import { allLessons as lessons } from '../src/data/studies';
import { packs, packPath } from '../src/data/packs';
import { paths } from '../src/data/paths';
import { bookPath, readPath } from '../src/data/presentation';
import { results } from '../src/data/search';
import { topics, topicPath } from '../src/data/topics';
import { matchScore, queryTerms, searchable } from '../src/lib/find';

const index = results.map((row) => ({
  ...row,
  pathname: new URL(row.href, 'https://books.test').pathname,
  words: searchable(row.title, row.caption + ' ' + row.terms.join(' '), row.aliases),
}));

function search(query: string) {
  return index
    .map((row) => ({ pathname: row.pathname, score: matchScore(query, row.words) }))
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((row) => row.pathname);
}

describe('Глобальный поиск', () => {
  it('индексирует все уроки, темы, тетради, книги и программы без дублей', () => {
    const targets = index.map((row) => row.pathname);
    expect(new Set(targets).size).toBe(targets.length);
    expect(targets).toEqual(
      expect.arrayContaining([
        '/lessons/',
        '/gear/',
        '/packs/',
        '/library/',
        '/programs/',
        '/downloads/',
        ...academySets.map((s) => setLink(s.id)),
        '/about/',
        ...lessons.map((l) => l.href),
        ...topics.map(topicPath),
        ...packs.map(packPath),
        ...paths.map((p) => '/learn/' + p.slug + '/'),
        ...editions.map(bookPath),
        ...editions.filter((b) => inStart(b.id)).map(readPath),
      ]),
    );
    for (const row of index) {
      expect(row.href).toMatch(/^\/(?!\/)/);
      expect(row.href).not.toMatch(/^\/(?:cart|shop|checkout|order|mock|newsletter|gift|gate|collection)\//);
      expect(row).not.toHaveProperty('price');
      expect(row).not.toHaveProperty('bundle');
      expect(row.caption.trim()).not.toBe('');
      expect(row.category.trim()).not.toBe('');
      expect(matchScore(row.title, row.words), row.title).toBeGreaterThan(0);
    }
  });

  it('поддерживает запросы по назначению, номеру тетради и названию ноты', () => {
    expect(search('как подключить гитару')).toContain('/gear/');
    expect(search('трезвучия')[0]).toBe('/books/trezvuchiya/');
    expect(search('два трезвучия')[0]).toBe('/lessons/practice-243/');
    expect(search('табулатура')).toContain('/lessons/rhythm-02/');
    expect(search('педали PDF')).toContain('/packs/pedals/');
    expect(search('Т05')).toContain('/packs/notes/');
    expect(search('ля3')).toContain('/read/odna-nota/');
    expect(search('до мажор')).toContain('/learn/garmoniya/');
    expect(search('ноту на грифе')).toContain('/books/odna-nota/');
    // The tool and the independent P03 workbook should both be discoverable.
    expect(search('КВИНТОВЫЙ круг').slice(0, 2)).toEqual([
      '/tools/circle-of-fifths/',
      '/books/kvintovyy-krug/',
    ]);
    expect(search('Квинтовый круг PDF')[0]).toBe('/books/kvintovyy-krug/');
    expect(search('книга P03')[0]).toBe('/books/kvintovyy-krug/');
    expect(search('как начать учиться играть на гитаре')[0]).toBe('/learn/start/');
    expect(search('точнонеизвестно')).toHaveLength(0);
  });

  it('находит личную полку, архивы и упражнения по программам', () => {
    expect(search('избранное')).toContain('/library/');
    expect(search('скачать архив')).toContain('/downloads/');
    for (const p of academySets) expect(search(p.title)).toContain(setLink(p.id));
  });

  it('распознаёт разговорные названия и находит стартовый маршрут', () => {
    for (const query of ['с чего начать', 'для новичка', 'обучение с нуля']) {
      expect(search(query), query).toContain('/learn/start/');
    }
    expect(queryTerms('педали кабелем комбика медиатором')).toEqual(
      queryTerms('педаль кабель комбик медиатор'),
    );
    expect(search('пак педалей')).toContain('/packs/pedals/');
  });

  it('в первую очередь предлагает конкретную практику для частых вопросов начинающих', () => {
    for (const [q, id] of [
      ['как извлекается звук', 'sound-01'],
      ['строение гитары', 'guitars-01'],
      ['как держать медиатор', 'hands-05'],
      ['как держать гитару', 'hands-02'],
      ['настройка гитары', 'notes-02'],
      ['джек TS', 'cables-02'],
      ['BOSS SD-1', 'pedals-02'],
      ['Босс DS1', 'pedals-03'],
      ['катана', 'amps-01'],
    ])
      expect(search(q)[0], q).toBe('/lessons/' + id + '/');
    expect(search('гитарным кабелем')[0]).toBe('/topics/cables/');
  });

  it('находит все уроки по заголовкам, не дублируя полные тексты и ответы в поисковой выдаче', () => {
    const indexText = JSON.stringify(results);
    for (const lesson of lessons) {
      const row = index.find((entry) => entry.pathname === lesson.href)!;
      expect(matchScore(lesson.title, row.words), lesson.id).toBeGreaterThan(0);
      for (const secret of [lesson.answer, lesson.question, ...lesson.body])
        expect(indexText, lesson.id).not.toContain(secret);
    }
  });

  it('принимает латинский, кириллический и цифровой код только доступного издания', () => {
    for (const q of ['P04', '04', 'Р04', '№ 04']) expect(search(q)).toEqual(['/books/intervaly/']);
    for (const book of editions) {
      expect(search('№ ' + book.id.slice(1)), book.id).toContain(bookPath(book));
      expect(search('Р' + book.id.slice(1)), book.id).toContain(bookPath(book));
    }
    expect(search('P10')).not.toContain('/books/entsiklopediya-gitarista/');
    expect(search('Р100')).toContain('/books/entsiklopediya-gitarista/');
    for (const [i, l] of lessons.entries()) expect(search('урок ' + (i + 1))).toEqual([l.href]);
    expect(search('Урок № 05')).toEqual([lessons[4].href]);
    expect(search('урок 501')).toEqual([]);
    for (const q of ['P101', 'Р157', '№ 170', 'P181']) expect(search(q)).toHaveLength(0);
  });

  it('сопоставляет ё и е, знаки альтерации и варианты ввода с клавиатуры', () => {
    expect(queryTerms('  Ёлка, C♯4 / G♭ ')).toEqual(queryTerms('елка c#4 gb'));
    const item = searchable('Счёт на гитаре', 'F♯4 и B♭');
    expect(matchScore('счет F#4 Bb', item)).toBeGreaterThan(0);
    expect(matchScore('счет мелодия', item)).toBe(0);
    expect(matchScore('в и на', item)).toBe(0);
    expect(matchScore('   ', item)).toBeGreaterThan(0);
  });

  it('ставит точное совпадение в заголовке выше префикса и упоминания в тексте', () => {
    const inTitle = matchScore('звук', searchable('Звук', ''));
    const asPrefix = matchScore('звук', searchable('Звукосниматель', ''));
    const inBody = matchScore('звук', searchable('Гитара', 'чистый звук'));
    expect(inTitle).toBeGreaterThan(asPrefix);
    expect(asPrefix).toBeGreaterThan(inBody);
    expect(inBody).toBeGreaterThan(0);
  });
});
