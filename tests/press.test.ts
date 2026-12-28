import { it, describe, expect } from 'vitest';
import { readFile, stat } from 'node:fs/promises';
import { PDFDocument } from 'pdf-lib';
import { value } from '../server/press/books/author';
import { fingering } from '../src/academy/model';
import { checkBook } from '../scripts/pdfs/manuscripts';
import { works, workById } from '../server/press';
import { recording, sessionExample } from '../server/press/lab';
import { playExample } from '../server/press/audio';
import { books, bookForProduct, editions, sku } from '../src/data/catalog';
import { sampleFor } from '../src/data/presentation';
import { bookshelf } from '../src/data/shelf';
import {
  note,
  tones,
  pitch,
  inStart,
  standard,
  dropD,
  dadgad,
  type Figure,
  type Tone,
} from '../src/academy/model';

const names = (notes: number[], flat = false) => notes.map((n) => note(n, flat).replace(/\d/g, '')).join('–');
const length = (events: Tone[]) => events.reduce((sum, e) => sum + e[1], 0);
function diagram(f: Figure) {
  if (f.kind === 'grips')
    for (const c of f.chords) {
      expect(fingering(c.shape)).toHaveLength(6);
      expect(c.tones.split('–').map(value), c.name + ' ' + c.shape).toEqual(tones(c.shape).map((v) => v % 12));
    }
  if (f.kind === 'map' || f.kind === 'bar') {
    expect(f.tuning).toHaveLength(6);
    for (const [s, fr] of f.kind === 'map' ? f.points : f.beats) {
      if (f.kind === 'bar' && s === 0) continue;
      expect(Number.isInteger(s) && s >= 1 && s <= 6).toBe(true);
      expect(Number.isInteger(fr) && fr >= 0 && fr <= (f.kind === 'map' ? f.max : 24)).toBe(true);
      expect(note(pitch(s, fr, f.tuning))).toMatch(/^[A-G]♯?[2-6]$/);
    }
  }
  if (f.kind === 'bar') {
    const [n, d] = f.meter.split('/').map(Number);
    const sum = f.beats.reduce((time, b) => time + b[2], 0);
    expect(sum).toBe((n * 8) / d);
    expect(f.accents.every((k) => k >= 0 && k < sum)).toBe(true);
  }
  if (f.kind === 'table') {
    expect(f.rows.length).toBeGreaterThan(0);
    for (const row of f.rows) expect(row).toHaveLength(f.cols.length);
  }
  if (f.kind === 'wheel') {
    expect(f.keys).toHaveLength(12);
    expect(f.keys.map(value)).toEqual(Array.from({ length: 12 }, (_, n) => (7 * n + value(f.keys[0])) % 12));
    expect(f.keys[f.from]).toBeTruthy();
    expect(f.keys[f.to]).toBeTruthy();
  }
}

it('Одна полка. Старт определяется кодами даже при добавлении и перемещении книг', () => {
  expect(new Set(bookshelf.map((p) => p.id)).size).toEqual(bookshelf.length);
  expect(bookshelf).toHaveLength(editions.length+10);
  expect(editions.map(sku).sort()).toEqual(works.map((w) => w.id.toLowerCase()).sort());
  expect(books.filter((b) => !b.facts).every((b) => !bookForProduct(sku(b)) && !sampleFor(b))).toBe(true);
  for (const ids of [bookshelf.map((p) => p.id), ['p99', ...bookshelf.map((p) => p.id).reverse(), 'p00']]) {
    expect(ids.filter(inStart).sort()).toEqual(['p01', 'p02']);
  }
  for (const p of bookshelf) {
    expect(p).not.toHaveProperty('price');
    expect(p.read).toMatch(/^\/(read|lessons)\//);
  }
});
it('У всех глав есть аудио. Переименование главы или листа не скрывает повтор текста между книгами', () => {
  const seen = new Map<string, string>();
  function remember(type: string, where: string, ...paragraphs: string[]) {
    // Ignore typography, numbering of pages and headings, but keep note names,
    // accidentals and digits in the exercise itself.
    const key =
      type +
      ':' +
      paragraphs
        .join(' ')
        .normalize('NFC')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}♯♭#]/gu, '');
    const other = seen.get(key);
    if (other) throw Error(type + ' · ' + where + ' повторяет ' + other);
    seen.set(key, where);
  }
  for (const w of works) {
    for (const u of w.units) {
      const chapter = w.id + ' / ' + u.title;
      expect(u.audio.length || u.sheets.some((s) => s.audio.length), chapter).toBeTruthy();
      remember('Глава', chapter, ...u.prose, u.example, u.tryIt);
      for (const q of u.tasks) remember('Вопрос', chapter, q.ask);
      for (const s of u.sheets) {
        const page = chapter + ' / ' + s.title;
        remember('Разбор', page, s.intro, s.walkthrough, s.ask, s.answer);
        remember('Задание и ответ', page, s.ask, s.answer);
      }
    }
  }
});
describe.each(works)('$id', (work) => {
  const id = work.id.toLowerCase();
  const book = bookForProduct(id)!;
  it('Разбор, задачи, схемы и записи согласованы', () => {
    expect(work.question).toContain('?');
    const stats = checkBook(work);
    expect(stats.pages).toBe(book.pages);
    expect(stats.sheets).toBe(book.facts!.sheets);
    expect(stats.audio).toBe(book.facts!.tracks);
    expect(work.units.length).toBeGreaterThanOrEqual(8);
    expect(book.contents).toEqual(work.units.map((u) => u.title));
    expect(book.facts?.tasks).toBe(work.units.flatMap((u) => u.tasks).length);
    const questions = new Set<string>();
    let clips = 0;
    for (const [index, u] of work.units.entries()) {
      expect(u.prose).toHaveLength(2);
      expect(u.example.length).toBeGreaterThan(35);
      expect(u.tryIt.length).toBeGreaterThan(22);
      expect(u.tasks).toHaveLength(2);
      for (const q of u.tasks) {
        expect(q.choices).toContain(q.correct);
        expect(new Set(q.choices).size).toBe(3);
        expect(q.why.length).toBeGreaterThan(25);
        questions.add(q.ask);
      }
      diagram(u.figure);
      for (const s of u.sheets) {
        diagram(s.figure);
        if (s.second) diagram(s.second);
      }
      const lab = sessionExample(id, index + 1, u);
      if (lab) diagram(lab.figure);
      for (const c of [
        ...u.audio,
        ...u.sheets.flatMap((s) => s.audio),
        ...(lab?.audio ?? []),
        ...u.tasks.flatMap((q) => (q.ear ? [q.ear] : [])),
      ]) {
        clips++;
        if (c.second) expect(length(c.events)).toBeCloseTo(length(c.second), 6);
        for (const [pitches, duration] of [...c.events, ...(c.second ?? [])]) {
          expect(duration).toBeGreaterThan(0);
          expect(
            pitches.every(
              (p) => Number.isInteger(p) && p >= (id === 'p40' || id === 'p41' ? 20 : id === 'p97' ? 28 : 36) && p <= 96,
            ),
          ).toBe(true);
        }
      }
      if (u.figure.kind === 'bar') {
        const guide = recording(u.audio[0], u.figure);
        const barLength = u.figure.beats.length;
        const loops = id === 'p28' && [3, 12].includes(index + 1) ? 2 : 1;
        expect(guide.markers).toEqual(Array.from({ length: barLength * loops }, (_, i) => i % barLength));
      }
    }
    expect(questions.size).toBe(2 * work.units.length);
    expect(clips).toBeGreaterThan(0);
  });
  it('В печати и в читалке один объём. Образец книги состоит из двух изображений', async () => {
    const file = inStart(id) ? 'public/samples/' + book.id + '.pdf' : 'private/editions/' + id + '.pdf';
    const data = await readFile(file);
    const doc = await PDFDocument.load(data);
    expect(data.byteLength).toBe(book.facts!.bytes);
    expect(doc.getTitle()).toContain(book.title);
    expect(doc.getPageCount()).toBe(book.facts!.pages);
    for (const [i, p] of doc.getPages().entries()) {
      expect(p.getWidth() / p.getHeight()).toBeCloseTo(210 / 297, 2);
      expect((await stat('private/print/' + id + '/' + (i + 1) + '.webp')).size).toBeGreaterThan(15000);
    }
    const sample = sampleFor(book)!;
    if (inStart(id)) expect('public' + sample.file).toBe(file);
    else {
      const bytes = await readFile('public' + sample.file);
      expect(bytes.length).toBe(book.facts!.previewBytes);
      const proof = await PDFDocument.load(bytes);
      expect(proof.getPageCount()).toBe(2);
      for (const page of proof.getPages()) expect(page.node.Annots()?.size() ?? 0).toBe(0);
      expect(bytes.toString('latin1').match(/\/Subtype \/Image\b/g)).toHaveLength(2);
      expect(/\/(?:FontFile\d*|EmbeddedFiles|JavaScript)\b/.test(bytes.toString('latin1'))).toBe(false);
    }
  });
});
it('Октавы всех семи ля, высоты в Drop D и DADGAD, Fmaj7, F7 и перенос в до', () => {
  const locations = standard.flatMap((n, i) =>
    Array.from({ length: 13 }, (_, f) => [6 - i, f, n + f]).filter(([, , v]) => v % 12 === 9),
  );
  expect(locations.map((x) => x[2])).toEqual([45, 45, 57, 57, 57, 69, 69]);
  const seven = workById('p01')!.units[3].figure;
  if (seven.kind !== 'map') throw Error('Нет схемы');
  expect(seven.points).toEqual(locations.map(([s, f]) => [s, f]));
  expect([pitch(6, 2, dropD), pitch(6, 5, dropD), pitch(6, 7, dropD)]).toEqual([40, 43, 45]);
  expect([pitch(3, 2, dadgad), pitch(2, 3, dadgad), pitch(1, 3, dadgad)]).toEqual([57, 60, 65]);
  expect(tones('xx3211')).toEqual([53, 57, 60, 65]);
  expect(tones('xx3210')).toEqual([53, 57, 60, 64]);
  expect(names(tones('xx3241'), true)).toBe('F–A–E♭–F');
  expect(names(tones('131211'), true)).toBe('F–C–E♭–A–C–F');
  expect(tones('x32000')).toEqual([48, 52, 55, 59, 64]);
});
it('Щелчки не сдвигают акценты. Восьмые и триоли дают ровно один такт', () => {
  for (const [id, n, sec] of [
    ['p02', 1, 4],
    ['p07', 3, 2],
    ['p07', 4, 4],
  ] as const) {
    for (const clip of workById(id)!.units[n - 1].audio) {
      const wav = playExample(clip, 'both', clip.bpm, 2);
      expect(wav.readUInt32LE(40) / wav.readUInt32LE(28)).toBeCloseTo(sec, 4);
    }
  }
});

describe('Практика со сменой отдельных голосов', () => {
  function exercise(id: string, n: number) {
    const u = workById(id)!.units[n - 1];
    const { audio, variation } = sessionExample(id, n, u)!;
    expect(variation!.outcomes.length).toBe(audio.length);
    expect(variation!.controls.reduce((n, x) => n * x.values.length, 1)).toBe(audio.length);
    expect(new Set(audio.map((c) => JSON.stringify([c.events, c.second]))).size).toBe(audio.length);
    return { audio, answers: variation!.outcomes };
  }
  it('Четыре окончания сохраняют все ноты до развязки. Меняются только выбранные голоса', () => {
    const { audio } = exercise('p15', 3);
    expect(audio).toHaveLength(4);
    for (const [i, c] of audio.entries()) {
      expect(c.events.slice(0, -1)).toEqual(audio[0].events.slice(0, -1));
      expect(c.second?.slice(0, -1)).toEqual(audio[0].second?.slice(0, -1));
      expect(c.events.at(-1)![0][0]).toBe(i < 2 ? 48 : 45);
      expect(c.second!.at(-1)![0][0]).toBe(i % 2 ? 57 : 60);
    }
  });
  it('Припев. 8 вариантов по 8 тактов. На третьей доле бас переходит на квинту только по выбору', () => {
    const { audio } = exercise('p19', 4);
    expect(audio).toHaveLength(8);
    for (const [i, c] of audio.entries()) {
      const verse = c.events.slice(0, 20),
        chorus = c.events.slice(20);
      expect(verse).toEqual(audio[0].events.slice(0, 20));
      expect(length(verse)).toBe(32);
      expect(length(chorus)).toBe(32);
      expect(chorus.filter((e) => e[0].length).length).toBe(i >= 4 ? 32 : 12);
      expect(!!c.second).toBe(Boolean(i % 2));
      if (c.second) expect(c.second[0]).toEqual([[], 32]);
      let pos = 0;
      for (const [notes, d] of chorus) {
        if (notes.length) {
          const root = [45, 41, 48, 43][Math.floor(pos / 8)];
          const invert = i & 2 && pos % 8 >= 4;
          expect(notes).toEqual(invert ? [root + 7, root + 12, root + 19] : [root, root + 7, root + 12]);
        }
        pos += d;
      }
    }
  });
  it('Ответ в паузе. Единственная комбинация входит на «три» и точно приходит в терцию F', () => {
    const { audio, answers } = exercise('p23', 1);
    expect(audio).toHaveLength(9);
    for (const [i, c] of audio.entries()) {
      expect(length(c.events)).toBe(12);
      const goal = c.second!.at(-2)!;
      const begins = c.second![0][1];
      expect(answers[i].right).toBe(begins === 4 && length(c.second!.slice(0, -2)) === 8 && goal[0][0] === 69);
    }
    expect(answers.filter((x) => x.right)).toHaveLength(1);
  });
  it.each([2, 3])('Два голоса в главе %i. Обе аппликатуры дают одинаковые абсолютные высоты', (n) => {
    const { audio, answers } = exercise('p23', n);
    expect(audio).toHaveLength(16);
    expect(answers.filter((x) => x.right)).toHaveLength(4);
    for (const [i, choice] of answers.entries()) {
      const fig = choice.diagram!;
      diagram(fig);
      if (fig.kind !== 'map') throw Error('Нет схемы');
      const keys = fig.points.map(([s, f]) => pitch(s, f));
      const [bottom, top] = audio[i].events.at(-1)![0];
      expect(keys.slice(0, 2)).toEqual(keys.slice(2));
      expect(keys[1]).toBe(top);
      expect(choice.right).toBe((n === 2 ? [3, 4] : [8, 9]).includes(top - bottom));
      expect(choice.right).toBe(keys[0] === bottom);
    }
  });
});

it('P02. Более мелкое деление не сдвигает сильные доли и не укорачивает такт', () => {
  const u = workById('p02')!.units[3];
  const original = u.audio[0];
  const change = sessionExample('p02', 4, u)!;
  const variant = change.audio[0];
  expect(variant.bpm).toBe(original.bpm);
  expect(variant.events.slice(4)).toEqual(original.events.slice(2));
  expect(variant.events.slice(0, 4).map(([ns, len]) => [ns[0], len])).toEqual([
    [59, 0.5],
    [59, 0.5],
    [60, 0.5],
    [60, 0.5],
  ]);
  expect(playExample(variant, 'both', 73, 2).length).toBe(playExample(original, 'both', 73, 2).length);
});
