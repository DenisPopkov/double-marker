import { describe, it, expect } from 'vitest';
import { works } from '../server/press';
import { paginate } from '../server/press/pagination';
import { leftEdition } from '../scripts/pdfs/left';
import { geometry, flipX } from '../src/school/orientation/drawings';
import { leftFiles, editionFile } from '../src/school/orientation/editions';
import { written, leftText } from '../src/school/orientation/text';
import { choices } from '../src/school/offline/source';
import { mapSiteUrl } from '../src/lib/host';

describe('Леворукая гитара', () => {
  it('меняет роли рук, сохраняя выделенный отрывок в исходных координатах', () => {
    const source = 'Удар правой рукой, затем движение левой руки.';
    const display = written(source, true);
    expect(display.value).toEqual('Удар левой рукой, затем движение правой руки.');
    for (const term of ['Удар', 'правой рукой', 'затем', 'левой руки.']) {
      const a = source.indexOf(term),
        b = a + term.length;
      expect(display.slice(a, b)).toBe(leftText(term));
      expect(display.source(display.display(a))).toBe(a);
      expect(display.source(display.display(b))).toBe(b);
    }
    expect(written(source, false).value).toBe(source);
    for (const value of [
      'Левый канал и правый канал.',
      'Слева вид сбоку, справа сверху.',
      'В праворукой посадке это левая рука.',
      'C   x32010',
      'На фортепиано левая рука ведёт бас.',
    ])
      expect(leftText(value)).toBe(value);
  });
  it('для схем с отдельными панелями сохраняет каждую подпись в пределах иллюстрации', () => {
    let total = 0;
    for (const w of works)
      for (const unit of w.units)
        for (const { figure } of [unit, ...unit.sheets]) {
          if (figure.kind !== 'table' || !figure.drawing) continue;
          const drawing = figure.drawing,
            axis = geometry(drawing);
          if (!axis) continue;
          total++;
          const ok = drawing.labels.every(([x], i) => {
            const next = flipX(axis.label(i), x);
            return next >= 0 && next <= 660 && Math.abs(x - flipX(axis.label(i), next)) < 1e-7;
          });
          expect(ok && drawing.paths.every((_, i) => Number.isFinite(axis.path(i))), drawing.alt).toBe(true);
        }
    expect(total).toBeGreaterThanOrEqual(79);
  });
  it('каждой затронутой книге соответствует пара файлов с исходной пагинацией', () => {
    let n = 0,
      total = 0;
    for (const source of works) {
      const id = source.id.toLowerCase(),
        copy = leftEdition(source);
      if (!copy) {
        expect(leftFiles(id), id).toBeUndefined();
        continue;
      }
      const pages = paginate(source).length;
      expect(leftFiles(id), id).toHaveLength(2);
      expect(paginate(copy).length, id).toBe(pages);
      n++;
      total += pages;
    }
    expect(n).toBeGreaterThanOrEqual(56);
    expect(total).toBeGreaterThanOrEqual(5830);
  });
  it('различает копии полки, исходную книгу, тетрадь и ссылку в подпапке Pages', () => {
    const source = { book: 'p50', title: 'Гитара', version: 1, practice: true };
    const files = choices(source, true);
    expect(files.map((x) => x.part)).toEqual(['book-left', 'notebook', 'print-left']);
    expect(choices(source, false).map((x) => x.part)).toEqual(['book', 'notebook', 'print']);
    expect(choices({ ...source, book: 'hands', practice: false }, true).map((x) => x.url)).toEqual([
      '/api/editions/hands/left.pdf',
    ]);
    expect(mapSiteUrl(files[2].url, '/double-marker', '')).toBe(
      '/double-marker/api/editions/p50/left-print.pdf',
    );
    expect(editionFile('p03', true)).toBe('/api/editions/p03/file');
    expect(leftFiles('__proto__')).toBeUndefined();
  });
});
