import { expect, it } from 'vitest';
import { workById } from '../server/press';
import { atlasDirectory } from '../server/press/books/atlas';
import { exams } from '../server/school/exams';
import { dadgad, dropD, note, pitch, standard, tones } from '../src/academy/model';

const series = Array.from({ length: 23 }, (_, i) => 'p' + String(i + 1).padStart(2, '0'));

it('Каждая книга серии P01–P23 имеет два промежуточных зачёта и ссылку на существующую главу другой книги', () => {
  for (const id of series) {
    const { checkpoints, related } = exams[id];
    const work = workById(id)!;
    expect(checkpoints, id).toHaveLength(2);
    const [a, b] = checkpoints;
    expect(a.chapter, id).toBeGreaterThan(0);
    expect(b.chapter, id).toBeGreaterThan(a.chapter);
    expect(b.chapter, id).toBeLessThan(work.units.length);
    for (const point of checkpoints) {
      expect(work.units[point.chapter - 1]?.title, id).toBeTruthy();
    }
    expect(related.id, id).not.toEqual(id);
    expect(workById(related.id)?.units[related.chapter - 1]?.title, id).toBeTruthy();
  }
});

it('Экзамены содержат разные задания, разборы и критерии, подходящие для одного листа', () => {
  const seen = new Set<string>();
  for (const id of series) {
    const { title, setup, checkpoints, task, steps, criteria, errors, transfer, related } = exams[id];
    expect(steps, id).toHaveLength(3);
    expect(criteria, id).toHaveLength(3);
    expect(errors, id).toHaveLength(2);
    const texts = [
      title,
      setup,
      ...checkpoints.flatMap((c) => [c.task, c.pass]),
      task,
      ...steps,
      ...criteria,
      ...errors.flatMap((e) => [e.symptom, e.fix]),
      transfer,
      related.why,
    ];
    for (const text of texts) {
      expect(text.trim(), id).toBe(text);
      expect(text.length, id).toBeGreaterThanOrEqual(14);
      expect(text.length, id).toBeLessThanOrEqual(150);
      expect(text, id).not.toMatch(/TODO|\.\.\.|\{\{|https?:|[<>]/);
      const key = text
        .toLowerCase()
        .replace(/[^а-яёa-z]+/giu, ' ')
        .trim();
      expect(seen.has(key), id + ' · ' + text).toBe(false);
      seen.add(key);
    }
    expect(texts.join('').length, id).toBeLessThanOrEqual(1250);
  }
});

it('P01, P04 и P05 сохраняют заявленные высоты при смене струны или строя', () => {
  const names = (str: number, frets: number[]) => frets.map((f) => note(pitch(str, f)));
  expect(names(2, [0, 1, 3])).toEqual(names(3, [4, 5, 7]));
  expect(pitch(2, 3) - pitch(4, 0)).toBe(12);
  expect(names(3, [5, 6])).toEqual(names(2, [1, 2]));
  expect(pitch(1, 5) - pitch(2, 1)).toBe(9);
  expect(pitch(1, 5) - pitch(2, 2)).toBe(8);
  for (const [tuning, frets] of [
    [standard, [3, 5, 1, 3]],
    [dropD, [5, 5, 1, 3]],
    [dadgad, [5, 5, 3, 5]],
  ]) {
    const result = [6, 4, 2, 1].map((s, i) => note(pitch(s, frets[i], tuning)));
    expect(exams.p05.criteria[0]).toContain(result.join(', '));
  }
});

it('P06, P12 и P17 согласуют линии голосов с ладами в стандартном строе', () => {
  const rows = (shapes: string[], flats = false) =>
    shapes.map((shape) => tones(shape).map((n) => note(n, flats)));
  const trio = rows(['xxx010', 'xxx210', 'xxx211', 'xxx010']);
  expect(exams.p06.criteria[1]).toContain(trio.map((notes) => notes[0]).join(', '));
  expect(exams.p06.criteria[1]).toContain(trio.map((notes) => notes[2]).join(', '));
  const seventh = rows(exams.p12.criteria[0].match(/xx\d{4}/g)!);
  expect(seventh).toHaveLength(3);
  for (const i of [2, 3]) expect(exams.p12.criteria[1]).toContain(seventh.map((chord) => chord[i]).join(', '));
  const duet = rows(['xx33xx', 'xx23xx', 'xx22xx'], true)
    .map((notes) => notes.join('–'))
    .join(', ');
  expect(exams.p17.criteria[0]).toContain(duet);
});

it('В P14 цели стоят на реальных сменах двенадцатитактового сопровождения', () => {
  const clip = workById('p14')!.units[8].audio[0];
  const roots: string[] = [];
  let time = 0;
  for (const [keys, duration] of clip.events) {
    if (time % 8 === 0) roots.push(note(keys[0]).replace(/\d+/, ''));
    time += duration;
  }
  expect(time).toBe(96);
  expect(roots).toHaveLength(12);
  expect(exams.p14.checkpoints[1].pass).toContain([5, 9, 11, 12].map((n) => roots[n - 1] + '7').join(', '));
});

it('Ключ P15 совпадает с обеими партиями исходной записи, включая октавы и время входа', () => {
  const source = workById('p15')!.units[17].audio[0];
  expect(exams.p15.setup).toContain(source.label);
  expect(source.events.map((t) => t[1])).toEqual([4, 4, 4, 4]);
  expect(source.second?.map((t) => t[1])).toEqual(Array(8).fill(2));
  const bass = source.events.map((t) => note(t[0][0]));
  const melody = source.second!.map((t) => note(t[0][0]));
  expect(exams.p15.criteria[0]).toContain(bass.join(', '));
  expect(exams.p15.criteria[1]).toContain(melody.slice(0, 4).join(', ') + ' и ' + melody.slice(4).join(', '));
});

it('P20 имеет по одному подходящему решению на аккорд в настоящем атласе', () => {
  const selected = ['C', 'Dm', 'Em'].map((symbol) => {
    const cards = atlasDirectory.filter((c) => c.symbol === symbol && /^xx[4-7]{3}x$/.test(c.shape));
    expect(cards, symbol).toHaveLength(1);
    expect(cards[0].item).toBe(1);
    return cards[0];
  });
  expect(exams.p20.criteria[0]).toContain(
    selected.map((c) => c.shape.slice(2, 5).split('').join('–')).join(', '),
  );
  expect(exams.p20.criteria[1]).toContain(selected.map((c) => note(c.bass)).join(', '));
  expect(exams.p20.task).toContain(selected.map((c) => note(c.melody)).join(', '));
});

it('P21 возвращает читателя к той же контрольной фразе в дни 1, 30, 60 и 90', () => {
  const sheets = workById('p21')!.units.flatMap((u) => u.sheets);
  for (const journal of [1, 30, 60, 90]) {
    const page = sheets.find((s) => s.journal === journal)!;
    const figure = page.figure;
    if (figure.kind !== 'bar') throw Error('Пропущена строка дня ' + journal);
    expect(figure.beats.map((b) => b[2])).toEqual([2, 2, 2, 2]);
    const notes = figure.beats.map(([s, f]) => note(pitch(s, f, figure.tuning)));
    expect(exams.p21.checkpoints[0].pass).toContain(notes.join(', '));
  }
});
