import { it, expect } from 'vitest';
import { barOf, defaultDraft, exportProgression, writeDraft } from '../src/school/harmony/model';
import { beats, parseBar } from '../src/school/band/spec';
import { renderBand, rate } from '../src/school/band/render';
import {
  compose,
  defaultPiece,
  dump,
  emptyPiece,
  fromHarmony,
  parseChords,
  parseDraft,
  resize,
  writeNote,
} from '../src/school/studio/model';
import {
  append,
  compare,
  drop,
  edit,
  initial,
  place,
  remember,
  spliceTakes,
  timing,
} from '../src/school/studio/session';
it('Проверенный формат композиции не допускает поломанных тактов и HTML', () => {
  const d = defaultPiece();
  expect(parseDraft(dump(d))).toEqual(d);
  for (const text of ['<img src=test>', '\u0001', ' '.repeat(18), '7'.repeat(65)])
    expect(() => dump({ ...d, title: text })).toThrow();
  expect(() => parseChords(d, 'Am Cm D5 D23')).toThrow();
  expect(() => parseChords(d, 'Am '.repeat(33))).toThrow();
  expect(() => parseDraft(dump(d).replace('E4:2', 'E4:7'))).toThrow();
  expect(() => parseDraft(dump(d).replace('dm.studio.v1', 'dm.studio.v2'))).toThrow();
  const ext = parseChords(d, 'E♭maj7 A7 | Dm, G7 C');
  expect(ext.bars.map((b) => b.chord)).toEqual(['Ebmaj7', 'A7', 'Dm', 'G7', 'C']);
  expect(compose(ext).shape).toHaveLength(5);
  expect(compose(ext).score.cells.at(-1)!.until).toBe(40);
});
it('Ввод в середине такта не сдвигает его правую границу', () => {
  for (const size of Object.values(beats)) {
    let line = '-:' + size;
    for (let i = 0; i < size; i++) {
      const duration = 1 + ((i * 7) % size);
      line = writeNote(line, size, i, i % 3 ? 52 + i : null, duration);
      const tones = parseBar(line, size),
        v = tones.find((e) => e.step === i)!;
      expect(v.d).toBe(Math.min(duration, size - i));
      expect(v.midi).toBe(i % 3 ? 52 + i : null);
    }
  }
  const original = 'C4:8 E4:4 F4:4';
  expect(writeNote(original, 16, 1, 54, 3)).toBe('C4:1 F#3:3 -:4 E4:4 F4:4');
  for (const meter of Object.keys(beats)) {
    const d = resize(defaultPiece(), meter as keyof typeof beats);
    expect(parseDraft(dump(d))).toEqual(d);
  }
});
it('Мастерская переносит октавы, каподастр и бас в точности для обоих миноров и мажора', () => {
  for (const mode of ['major', 'minor', 'harmonicMinor'] as const)
    for (const capo of [0, 5, 10]) {
      const draft = {
        ...defaultDraft(),
        capo,
        mode,
        bars: Array.from({ length: 14 }, (_, i) => barOf(1 + (i % 7), i > 6, i % 3)),
      };
      const original = exportProgression(draft);
      const session = fromHarmony(writeDraft(draft));
      const score = compose(parseDraft(dump(session)));
      original.bars.forEach((b, i) => {
        expect(score.shape[i].name).toBe(b.name);
        expect(score.shape[i].bass).toBe(b.bass);
        expect(score.shape[i].notes.map((n) => n.note)).toEqual(b.midi);
      });
    }
});
it('Пустая тема, перенос дубля и монтаж по тактам без изменения исходников', () => {
  const s = initial(emptyPiece()),
    { duration } = timing(s);
  const { score, piece, shape } = compose(s.draft);
  const w = renderBand(piece, score, s.draft.bpm, shape);
  expect(w[3].samples.every((v) => !v)).toBe(true);
  expect(w[0].samples.length).toBe(Math.round(duration * rate));
  const source = { rate, samples: new Float32Array(rate * 3).fill(0.3) };
  const x = append(s, { label: 'Тема', wave: source }, 120);
  expect(x.rows).toHaveLength(5);
  expect(drop(x, 4).layers).toHaveLength(0);
  expect(() => drop(x, 1)).toThrow();
  const track = place(source, { ...edit(), flip: true, off: [1], offset: 100 }, 3, 3);
  expect(track.samples[1000]).toBe(0);
  expect(track.samples[rate / 2]).toBeCloseTo(-0.3);
  expect(track.samples[rate * 1.2]).toBe(0);
  expect(track.samples[2 * rate + 2100]).toBeCloseTo(-0.3);
  expect(source.samples[1000]).toBeCloseTo(0.3);
  expect(place(source, { ...edit(), offset: -1000 }, 3, 3).samples[2 * rate + 1]).toBe(0);
});
it('Проверка двух дублей P46, обратимое переключение до и после', () => {
  const s = remember(initial(defaultPiece(), 'p46'));
  const m = spliceTakes(s);
  for (let i = 0; i < 9; i++) expect(m.edits[3].off.includes(i)).toBe(!m.edits[4].off.includes(i));
  expect(m.rows[4].mute).toBe(false);
  expect(m.rows[6].mute).toBe(true);
  expect(compare(m).rows).toEqual(s.rows);
  expect(compare(compare(m))).toEqual(m);
});
