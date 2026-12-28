import { allLessons } from '../src/data/studies';
import { describe, expect, it } from 'vitest';
import { works } from '../server/press';
import { exams } from '../server/school/exams';
import { month } from '../server/school/month';
import { suggest, dueEntries, schedule } from '../src/school/plan';
import { defaults, type PracticeLog } from '../src/school/profile';
import { studentShelf } from '../server/school/shelf';
import { mergeMark } from '../src/school/notes';
import { byteRange } from '../server/school/media';
import { lookUp } from '../server/school/find';
import { listeningSample } from '../server/school/audition';
import { project } from '../server/school/teaching';
import { rigAudio } from '../server/school/rig-source';
import { sampleNote } from '../server/press/sample-bank';
import { readFileSync } from 'node:fs';
import { PDFDocument } from 'pdf-lib';
import { bookForProduct } from '../src/data/catalog';
import { packs } from '../src/data/packs';
describe('План и повторение', () => {
  it('предлагает все издания и продолжает месячный курс с первого непройденного дня', () => {
    const shelf = studentShelf();
    expect(shelf.books).toHaveLength(works.length);
    expect(shelf.lessons.map((l) => l.id)).toEqual(allLessons.map((l) => l.id));
    expect(shelf.month).toHaveLength(30);
    expect(shelf.programs).toHaveLength(30);
    const plan = suggest(shelf, defaults, new Set(['day-1']), [], '2026-12-27');
    expect(plan[0].ref).toBe('day-2');
    for (const minutes of [5, 15, 30, 60] as const) {
      const slots = schedule({ ...defaults, minutes }, plan);
      expect(slots.reduce((a, b) => a + b.time, 0)).toBe(minutes);
    }
  });
  it('возвращает задачу после одного, трёх и семи дней, учитывает последнюю отметку', () => {
    const entries: PracticeLog[] = [1, 2, 3].map((n) => ({
      date: '2026-12-27',
      minutes: 5,
      source: 'p01-' + n,
      skill: 'ear',
      quality: n as 1 | 2 | 3,
    }));
    expect(dueEntries(entries, '2026-12-28')).toHaveLength(1);
    expect(dueEntries(entries, '2026-12-30')).toHaveLength(2);
    expect(dueEntries(entries, '2027-01-03')).toHaveLength(3);
    expect(dueEntries([...entries, { ...entries[0], quality: 3 }], '2026-12-28')).toHaveLength(0);
  });
  it('не дублирует пересекающиеся выделения', () => {
    expect(
      mergeMark(
        [
          [0, 4],
          [19, 31],
        ],
        [3, 22],
      ),
    ).toEqual([[0, 31]]);
  });
});
it('поиск по симптомам и номеру страницы ведёт прямо к материалу', () => {
  for (const [query, id] of [
    ['почему дребезжат струны', 'hands-08'],
    ['фонит комбик', 'pedals-08'],
    ['как настроить комбик', 'amps-05'],
    ['как держать медиатор', 'hands-05'],
  ])
    expect(lookUp(query).hits[0], query).toMatchObject({ id, href: '/lessons/' + id + '/' });
  for (const q of ['Р04 стр. 25', 'p4 25', 'п04 стр 25'])
    expect(lookUp(q).hits[0].href).toBe('/read/intervaly/?view=print&paper=25');
  for (const q of ['P04 стр. 0', 'P04 стр. 9999', 'редкаяабракадабра']) expect(lookUp(q).hits).toEqual([]);
});
it('сэмплы для цепочки воспроизводят одну партию в трёх тембрах', () => {
  for (const number of [1, 2, 3]) {
    const a = rigAudio('direct', number),
      b = rigAudio('electric', number),
      c = rigAudio('nylon', number);
    expect(a.length).toBe(b.length);
    expect(c.length).toBe(b.length);
    expect(a.equals(b)).toBe(false);
    expect(c.equals(b)).toBe(false);
    for (const f of [a, b, c]) {
      expect(f.toString('ascii', 0, 4)).toBe('RIFF');
      expect(f.readInt32LE(24)).toBe(24000);
      expect(f.readInt16LE(22)).toBe(1);
    }
  }
  for (const bank of ['direct', 'nylon', 'electric'] as const)
    for (const note of [40, 45, 50, 55, 59, 64]) {
      // Inharmonic upper partials can bias a single autocorrelation lag by >10 cents.
      // Measure the fundamental directly over 700 ms with a Hann window.
      const a = sampleNote(bank, note, 20000, 'plain');
      let best = -1,
        estimate = 0;
      for (let cents = -36; cents <= 36; cents += 2) {
        const f = (440 * 2 ** ((note - 69 + cents / 100) / 12) * 2 * Math.PI) / 24000;
        let x = 0,
          y = 0;
        for (let i = 0; i < 16800; i++) {
          const v = a[2200 + i] * (1 - Math.cos((2 * Math.PI * i) / 16800));
          x += v * Math.cos(f * i);
          y += v * Math.sin(f * i);
        }
        const power = Math.hypot(x, y);
        if (power > best) {
          best = power;
          estimate = cents;
        }
      }
      expect(best).toBeGreaterThan(10);
      expect(Math.abs(estimate), bank + ' ' + note).toBeLessThanOrEqual(4);
    }
});
it('каждую книгу и тетрадь можно послушать в каталоге', () => {
  for (const id of [...works.map((w) => w.id.toLowerCase()), ...packs.map((p) => p.id)]) {
    const prompt = listeningSample(id)!;
    expect(prompt?.clip.events.length, id).toBeGreaterThan(0);
    expect(prompt.prompt.length).toBeGreaterThan(8);
  }
  expect(listeningSample('constructor')).toBeUndefined();
});
it('частичное воспроизведение учебного видео не выходит за файл', () => {
  expect(byteRange('bytes=0-1', 100)).toEqual({ start: 0, end: 1 });
  expect(byteRange('bytes=-40', 100)).toEqual({ start: 60, end: 99 });
  expect(byteRange('bytes=50-', 100)).toEqual({ start: 50, end: 99 });
  expect(byteRange('bytes=30-999', 100)).toEqual({ start: 30, end: 99 });
  for (const q of ['bytes=200-', 'bytes=101-15', 'bytes=-0', 'bytes=0-3,5-8', 'bytes=1.5-25', 'bytes=-'])
    expect(byteRange(q, 100)).toBeNull();
});
it('каждая рабочая тетрадь соответствует главам и двум итоговым листам', async () => {
  for (const work of works) {
    const id = work.id.toLowerCase();
    const doc = await PDFDocument.load(readFileSync('private/notebooks/' + id + '.pdf'));
    expect(doc.getPageCount(), id).toBe(work.units.length + 2);
    expect(
      doc.getPages().every((p) => !!p.node.Annots()?.size()),
      id,
    ).toBe(true);
    expect(bookForProduct(id)).toBeDefined();
    const entries = work.units.map((_, i) => project(work, i + 1));
    expect(entries.filter((p) => p.check)).toHaveLength(2);
    expect(entries.at(-1)!.exam).toEqual(exams[id]);
    expect(entries.at(-1)!.next?.href).toMatch(/^\/read\//);
  }
  expect(month).toHaveLength(30);
}, 30000);
