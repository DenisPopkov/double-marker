import { workbookArt, workbookArtText } from '../scripts/pdfs/workbook-art';
import { readFile, readdir } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { brand } from '../src/config/brand';
import { packs, packPdf, workbookPages } from '../src/data/packs';
import { studyFor } from '../server/workshops';
import { files } from '../server/workbook-files';

// Chromium записывает русские заголовки закладок в UTF-16BE. На переносах
// иногда теряется пробел, но буквы и порядок слов должны сохраниться.
const normalize = (value: string) => value.replace(/\s/gu, '').toUpperCase();
const heading = (hex: string) => normalize(Buffer.from(hex, 'hex').swap16().toString('utf16le'));

describe('Печатные тетради из private/workbooks', () => {
  it('содержит отдельный локальный PDF для каждого набора и не оставляет старых тетрадей', async () => {
    const published = (await readdir('private/workbooks')).filter((f) => f.endsWith('.pdf'));
    expect(published.sort()).toEqual(packs.map((p) => p.id + '.pdf').sort());
    expect(files).toHaveLength(14);
    expect(new Set(files.map((f) => f.filename)).size).toBe(files.length);
  });

  it.each(packs)('сверяет страницы, оглавление и закладки тетради $id с карточками уроков', async (pack) => {
    const file = files.find((item) => item.id === pack.id)!;
    expect(file.pdf).not.toBe(packPdf(pack));
    expect(file.filename).toBe(pack.number + ' — ' + pack.title + '.pdf');
    expect(file.lessons).toEqual(pack.items.map((l) => l.id));
    const pdf = (await readFile('private' + file.pdf)).toString('latin1');
    expect(pdf.slice(0, 5)).toBe('%PDF-');
    const trailer = pdf.match(/startxref\s+(\d+)\s+%%EOF\s*$/);
    expect(trailer, file.pdf).not.toBeNull();
    // latin1 сохраняет исходные байтовые смещения в строке.
    expect(pdf.slice(Number(trailer![1]), Number(trailer![1]) + 4)).toBe('xref');
    const metadata = pdf.match(/\/Title <FEFF([A-F0-9]+)>/i);
    expect(heading(metadata?.[1] ?? '')).toBe(normalize([brand.name, pack.number, pack.title].join('/')));
    expect(pdf.includes('/ToUnicode')).toBe(true);
    expect(pdf.includes('/FontFile')).toBe(true);

    // В используемом печатном генераторе словари страниц идут в порядке печати.
    const pages = Array.from(pdf.matchAll(/^(\d+) 0 obj\s*<<\/Type \/Page\b/gm), (m) => m[1]);
    expect(pages).toHaveLength(workbookPages(pack));
    expect(file.pagesPerLesson).toBe(3);
    expect(file.pagesBeforeLessons).toBe(pages.length - 3 * pack.items.length);
    const sizes = [...pdf.matchAll(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g)];
    expect(sizes.length).toBe(pages.length);
    for (const [, width, height] of sizes) {
      expect(Math.abs(Number(width) - 595)).toBeLessThan(1);
      expect(Math.abs(Number(height) - 842)).toBeLessThan(1);
    }

    const destinations = new Map(
      Array.from(
        pdf.matchAll(/\/((?:lesson|index|case|project)-\d+) \[(\d+) 0 R/g),
        (m) => [m[1], m[2]] as const,
      ),
    );
    const links = Array.from(pdf.matchAll(/\/Dest \/((?:lesson|index|case|project)-\d+)\b/g), (m) => m[1]);
    const bookmarks = Array.from(pdf.matchAll(/\/Title <FEFF([A-F0-9]+)>\s*\/Dest \[(\d+) 0 R/gi), (m) => ({
      page: m[2],
      title: heading(m[1]),
    }));
    expect(destinations.size).toBe(pages.length - 1);
    expect(links.every((name) => destinations.has(name))).toBe(true);
    for (let i = 1; i < file.pagesBeforeLessons; i++) {
      expect(destinations.get('index-' + i)).toBe(pages[i]);
      expect(links).toContain('index-' + i);
    }
    for (const [i, lesson] of pack.items.entries()) {
      const target = 'lesson-' + (i + 1);
      const start = file.pagesBeforeLessons + 3 * i;
      const page = pages[start];
      const f = studyFor(lesson.id);
      for (const [part, name] of [f.title, f.project].entries()) {
        const tag = (part ? 'project-' : 'case-') + (i + 1);
        const ref = pages[start + 1 + part];
        expect(destinations.get(tag), lesson.id).toBe(ref);
        expect(links.filter((l) => l === tag)).toHaveLength(2);
        expect(bookmarks.filter((b) => b.page === ref).map((b) => b.title)).toContain(normalize(name));
      }
      expect(
        links.filter((v) => v === target),
        lesson.id,
      ).toHaveLength(3);
      expect(destinations.get(target), lesson.id).toBe(page);
      const titles = bookmarks.filter((b) => b.page === page).map((b) => b.title);
      expect(titles, lesson.id).toEqual(
        expect.arrayContaining([lesson.title, 'Практика', 'Частая ошибка', 'Самопроверка'].map(normalize)),
      );
    }
  });
});

it('На первой странице каждого урока есть наглядный пример, который можно проверить в печати', () => {
  const lessons = packs.filter((p) => p.kind === 'topic').flatMap((p) => p.items);
  const kinds = new Map(lessons.map((l) => [l.id, workbookArt(l.id).kind]));
  expect(kinds.size).toBe(100);
  for (const id of kinds.keys()) {
    const text = workbookArtText(id);
    expect(text.length, id).toBeGreaterThan(0);
    expect(
      text.every((s) => s.trim().length > 0),
      id,
    ).toBe(true);
  }
  for (const id of ['notes-04', 'notes-05', 'amps-01']) expect(kinds.get(id), id).toBe('diagram');
  for (const id of ['guitars-04', 'guitars-10', 'hands-01', 'hands-04'])
    expect(kinds.get(id), id).toBe('table');
  expect(workbookArtText('cables-08').join(' ')).toContain('Balanced Out');
  expect(() => workbookArt('example')).toThrow('Нет наглядного примера');
});
