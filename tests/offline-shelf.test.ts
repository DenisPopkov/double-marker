import { it, expect, vi } from 'vitest';
import { formatIndex } from '../server/materials';
import { practiceIndex } from '../server/school/rehearsal';
import { available, choices, copy, sound } from '../src/school/offline/source';
import { packs, workbookRevision } from '../src/data/packs';
import { shelf, volumeIndex } from '../scripts/pdfs/shelf';
import { pageMatches, shelfQuery, type VolumeIndex } from '../scripts/pdfs/shelf-locator';
import { atlasDirectory } from '../server/press/books/atlas';
import { roots } from '../server/press/books/voicing';
import { editions, sku } from '../src/data/catalog';

const index = volumeIndex();
it('Для автономного чтения можно выбрать каждое издание и все его варианты', async () => {
  const getList = vi.fn(async () => Response.json(formatIndex));
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('fetch', getList);
  try {
    const all = await available(new AbortController().signal);
    expect(getList).toHaveBeenCalledOnce();
    expect(getList).toHaveBeenCalledWith(
      '/api/editions',
      expect.objectContaining({ method: 'GET', credentials: 'omit' }),
    );
    expect(all).toHaveLength(editions.length + packs.length);
    expect(all.filter((item) => item.practice).map((item) => item.book)).toEqual(editions.map(sku));
    expect(all.filter((item) => !item.practice).map((item) => item.book)).toEqual(packs.map((pack) => pack.id));
    const urls = new Set<string>();
    for (const item of all) {
      expect(item.version).toBe(item.practice ? 1 : workbookRevision);
      const files = choices(item);
      const names = item.practice ? ['file', 'notebook.pdf', 'print.pdf'] : ['file'];
      expect(files.map((file) => file.url)).toEqual(
        names.map((name) => '/api/editions/' + item.book + '/' + name),
      );
      expect(files.every((file) => file.kind === 'pdf')).toBe(true);
      for (const file of files) urls.add(file.url);
    }
    expect(urls.size).toBe(editions.length * 3 + packs.length);
  } finally {
    vi.unstubAllGlobals();
  }
});
it('При сохранении копии запрашивает файл без cookie и отклоняет страницу с ошибкой вместо PDF', async () => {
  const [book] = choices({ book: 'p02', title: 'Ритм и табы', version: 1, practice: true });
  const fetchFile = vi
    .fn()
    .mockResolvedValueOnce(new Response('%PDF-1.7'))
    .mockResolvedValueOnce(new Response('<html>Ошибка</html>'));
  vi.stubGlobal('fetch', fetchFile);
  try {
    const { signal } = new AbortController();
    const contents = await copy(book, signal);
    expect(new TextDecoder().decode(contents)).toBe('%PDF-1.7');
    expect(fetchFile).toHaveBeenCalledWith(
      '/api/editions/p02/file',
      expect.objectContaining({ credentials: 'omit', mode: 'same-origin', signal }),
    );
    await expect(copy(book, signal)).rejects.toThrow('Ответ сервера не содержит нужный файл');
  } finally {
    vi.unstubAllGlobals();
  }
});
it('Каждый звуковой пример для тренажёра можно сохранить отдельной записью', () => {
  for (const id of editions.map(sku)) {
    const clips = practiceIndex(id);
    expect(clips.length, id).toBeGreaterThan(0);
    const files = clips.map((entry) => sound(id, entry));
    expect(new Set(files.map((file) => file.part)).size, id).toBe(clips.length);
    expect(files.map((file) => file.url)).toEqual(
      clips.map(
        (entry) => '/api/editions/' + id + '/chapters/' + entry.chapter + '/audio/' + entry.key + '.wav',
      ),
    );
    expect(files.every((file) => file.kind === 'wav')).toBe(true);
  }
});
function search(b: VolumeIndex, text: string) {
  return pageMatches(b, '', shelfQuery(text)).hits;
}
it('Вторая серия на полке содержит все книги с P24. У девяти прежних книг тоже первая редакция', async () => {
  const html = await shelf('complete');
  const cards = [...html.matchAll(/<article\b[^>]+>/g)].map(([tag]) => {
    const value = (name: string) => tag.match(new RegExp(' ' + name + '="([^"]+)"'))?.[1];
    return { id: value('id'), series: value('data-series'), revision: value('data-ed') };
  });
  expect(cards).toHaveLength(editions.length);
  const first = cards.filter((c) => c.series === 'first');
  const current = cards.filter((c) => c.series === 'new');
  expect(first).toHaveLength(23);
  expect(first.filter((c) => c.revision === '2')).toHaveLength(9);
  expect(current.map((c) => c.id).sort()).toEqual(
    Array.from({ length: editions.length - 23 }, (_, n) => 'P' + (24 + n)).sort(),
  );
  expect(html).toContain('Вторая серия · ' + (editions.length - 23));
  for (const revision of ['1', '2', '3']) {
    expect(html).toContain(
      'Редакция ' + revision + ' · ' + cards.filter((c) => c.revision === revision).length,
    );
  }
});

it('В автономном указателе каждая страница и запись принадлежат своей книге', () => {
  let pages = 0,
    tracks = 0;
  expect(index.map((v) => v.id)).toEqual(editions.map(sku));
  for (const [i, b] of index.entries()) {
    expect(b.paper).toHaveLength(editions[i].pages);
    const clips = new Set<string>();
    for (const [k, entry] of b.paper!.entries()) {
      const page = k + 1;
      const [hit] = search(b, b.id + ' стр. ' + page);
      expect([hit.page, hit.title]).toEqual([page, entry.title]);
      pages++;
      for (const code of entry.codes ?? []) {
        const [selected] = search(b, b.id + ' ' + code + '.wav');
        expect([selected.page, selected.code]).toEqual([page, code]);
        clips.add(code);
      }
    }
    expect(clips.size).toBe(editions[i].facts!.tracks);
    tracks += clips.size;
    for (const [i, title] of b.contents.entries()) {
      const [chapter] = search(b, b.id + ' глава ' + (i + 1));
      expect([chapter.title, chapter.page]).toEqual([title, b.starts![i]]);
    }
  }
  expect([pages, tracks]).toEqual([
    editions.reduce((a, b) => a + b.pages, 0),
    editions.reduce((a, b) => a + b.facts!.tracks!, 0),
  ]);
});
it('Кириллица, номер дня, вопрос, отсутствие ложных совпадений и поиск без раскрытия ответов', () => {
  const found = (q: string) => index.flatMap((b) => search(b, q));
  expect(found('Р20 14 – В06.WAV')).toMatchObject([{ form: 3, code: '14-B06', page: 237 }]);
  expect(found('P4 задание 2')).toMatchObject([{ title: 'Задание 2', codes: ['01-Q02'], page: 47 }]);
  expect(found('P04 задание 1')).toMatchObject([{ title: 'Задание 1', codes: [], page: 47 }]);
  expect(found('P21 День 90')).toMatchObject([{ page: 106, day: 90 }]);
  expect(found('Р04 стр. 65')).toEqual([]);
  expect(found('P99 глава 2')).toMatchObject([{ page: 8, chapter: 2 }]);
  expect(found('P100 глава 33')).toMatchObject([{ page: 163, chapter: 33 }]);
  expect(found('P101 глава 2')).toEqual([]);
  expect(found('P04 99-A05')).toEqual([]);
});
it('В автономном атласе можно найти нужный бас, русское название и одну из трёх записей', () => {
  const atlas = index.find((b) => b.id === 'p20')!;
  for (const item of atlasDirectory) {
    const [chord] = search(atlas, 'P20 ' + item.symbol);
    const bass = roots[item.bass % 12];
    const hit = search(atlas, 'P20 ' + item.symbol + '/' + bass);
    expect(chord.page, item.symbol).toBe(item.page);
    expect(hit, item.symbol + '/' + bass).toHaveLength(1);
    expect(hit[0].codes).toContain(chord.codes![item.item]);
  }
  for (const [a, b] of [
    ['C/E', 'До/Ми'],
    ['Am', 'Ля минор'],
    ['Gb7', 'фа-диез 7'],
    ['CM7', 'Cmaj7'],
    ['B♭m7', 'Ля диез минор 7'],
  ]) {
    const first = search(atlas, a);
    expect(first, a).toHaveLength(1);
    expect(first, a).toEqual(search(atlas, b));
  }
  expect(search(atlas, 'CM7')[0].page).not.toBe(search(atlas, 'Cm7')[0].page);
  expect(search(atlas, 'Ля минор/Ми')).toMatchObject([{ page: 237, form: 3, codes: ['14-B06'] }]);
  expect(search(atlas, 'C/E/G')).toEqual([]);
});
