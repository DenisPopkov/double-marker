import { readFile } from 'node:fs/promises';
import { strFromU8 } from 'fflate';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { lessons, totalMinutes } from '../src/data/lessons';
import { levelPacks, topicPacks } from '../src/data/packs';
import { topics, duration, lessonCount } from '../src/data/topics';
import { catalog, files } from '../server/workbook-files';
import { workbookEntries, studyPlan } from '../server/workbook-zip';

const selection = (ids: string[]) => ids.map((id) => files.find((file) => file.id === id)!);

describe('План занятий', () => {
  it('передаёт в экспорт названия, время и темы всех уроков в порядке изучения', () => {
    expect(catalog).toEqual(
      lessons.map((l) => ({
        id: l.id,
        title: l.title,
        topic: l.topic.title,
        minutes: l.minutes,
      })),
    );
  });
  it('оставляет по одной строке на урок и считает время только выбранных уроков', () => {
    const selected = selection(['notes', 'level-1']);
    const plan = studyPlan(selected, catalog);
    const items = lessons.filter((l) => l.topic.id === 'notes' || l.level === 1);
    expect(plan).toContain(lessonCount(items.length));
    expect(plan).toContain(duration(totalMinutes(items)));
    expect(plan).not.toMatch(/₽|сумма заказа/i);
    expect(plan.match(/type="checkbox"/g)).toHaveLength(items.length);
    const links = Array.from(plan.matchAll(/href="([^"]+)"/g), (m) => decodeURIComponent(m[1]));
    const expected = items.map((lesson) => {
      const file = lesson.topic.id === 'notes' ? selected[0] : selected[1];
      return file.filename + '#page=' + (file.pagesBeforeLessons + 3 * file.lessons.indexOf(lesson.id) + 1);
    });
    expect(links).toEqual(expected);
    expect(plan.match(/<h2>/g)).toHaveLength(new Set(items.map((l) => l.topic.id)).size);
  });

  it.each([
    { series: 'темам', packs: topicPacks },
    { series: 'уровням', packs: levelPacks },
  ])('связывает сто строк с адресами страниц при выборе тетрадей по $series', ({ packs }) => {
    const selected = selection(packs.map((p) => p.id));
    const plan = studyPlan(selected, catalog);
    const links = Array.from(plan.matchAll(/href="([^"]+)"/g), (m) => decodeURIComponent(m[1]));
    expect(links).toHaveLength(lessons.length);
    expect(new Set(links).size).toBe(lessons.length);
    expect(Array.from(plan.matchAll(/<h2>([^<>]+)<\/h2>/g), (m) => m[1])).toEqual(topics.map((t) => t.title));
    for (const pack of packs) {
      const file = selected.find((f) => f.id === pack.id)!;
      const firstLessonPage = 2 + Math.ceil(pack.items.length / 21);
      for (const [i, lesson] of pack.items.entries()) {
        expect(links[lessons.indexOf(lesson)], lesson.id).toBe(
          file.filename + '#page=' + (firstLessonPage + 3 * i),
        );
      }
    }
  });

  it('выводит специальные символы как текст и кодирует имя локального файла', () => {
    const chapter = { id: 'test', topic: 'Ритм & звук', title: 'Фраза <раз> "два"', minutes: 5 };
    const file = {
      ...files[0],
      name: 'Лист <A>',
      filename: 'Мой #1 & 2.pdf',
      lessons: [chapter.id],
      pagesBeforeLessons: 2,
    };
    const plan = studyPlan([file], [chapter]);
    expect(plan).toContain('Ритм &amp; звук');
    expect(plan).toContain('Фраза &lt;раз&gt; &quot;два&quot;');
    expect(plan).toContain('Лист &lt;A&gt;, с. 3');
    expect(plan).toContain('href="' + encodeURIComponent(file.filename) + '#page=3"');
  });
});

describe('Файлы для программ с тетрадями', () => {
  const load = async ({ pdf }: { pdf: string }) => {
    const r = await fetch(pdf, { mode: 'same-origin' });
    return r.ok ? new Uint8Array(await r.arrayBuffer()) : null;
  };
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('включает 14 подлинных PDF без изменений и один план без повторов', async () => {
    const originals = new Map(
      await Promise.all(files.map(async (file) => [file.pdf, await readFile('private' + file.pdf)] as const)),
    );
    const fetchPdf = vi.fn(async (url: string, _options?: RequestInit) => {
      const pdf = originals.get(url);
      if (!pdf) throw new Error('Неизвестный адрес ' + url);
      return new Response(Uint8Array.from(pdf));
    });
    vi.stubGlobal('fetch', fetchPdf);
    const archive = await workbookEntries(files, catalog, load);
    expect(Object.keys(archive)).toEqual(['План занятий.html', ...files.map((f) => f.filename)]);
    expect(fetchPdf).toHaveBeenCalledTimes(files.length);
    for (const file of files) {
      expect(fetchPdf).toHaveBeenCalledWith(file.pdf, { mode: 'same-origin' });
      expect(Buffer.from(archive[file.filename]).equals(originals.get(file.pdf)!), file.id).toBe(true);
    }
    const plan = strFromU8(archive['План занятий.html']);
    expect(plan).toBe(studyPlan(files, catalog));
    expect(plan.match(/type="checkbox"/g)).toHaveLength(100);
  });

  it.each([
    [404, '', 'Отсутствует тетрадь'],
    [200, '<html>Нет документа</html>', 'PDF'],
    [200, '%PDF-1.4\nнеполный файл', 'PDF'],
    [200, 'текст без заголовка\n%%EOF\n', 'PDF'],
  ] as const)('отменяет экспорт при ошибке %i или повреждении файла %s', async (status, body, reason) => {
    vi.stubGlobal('fetch', async () => new Response(body, { status }));
    await expect(workbookEntries([files[0]], catalog, load)).rejects.toThrow(reason);
  });

  it('оставляет тетради в порядке программы при загрузке в обратном порядке', async () => {
    const list = selection(['sound', 'notes']);
    const data = await Promise.all(list.map((item) => readFile('private' + item.pdf)));
    const pending = list.map(() => Promise.withResolvers<Uint8Array>());
    const archive = workbookEntries(list, catalog, (f) => pending[list.indexOf(f)].promise);
    pending[1].resolve(data[1]);
    pending[0].resolve(data[0]);
    expect(Object.keys(await archive)).toEqual(['План занятий.html', ...list.map((f) => f.filename)]);
    await expect(workbookEntries([list[0], list[0]], catalog, async () => data[0])).rejects.toThrow(
      'Повтор имени файла',
    );
  });

  it('отменяет архив целиком, если из двух тетрадей доступна только одна', async () => {
    const selected = selection(['sound', 'notes']);
    const first = await readFile('private' + selected[0].pdf);
    vi.stubGlobal('fetch', async (url: string) =>
      url === selected[0].pdf ? new Response(Uint8Array.from(first)) : new Response(null, { status: 404 }),
    );
    await expect(workbookEntries(selected, catalog, load)).rejects.toThrow(selected[1].name);
  });
});
