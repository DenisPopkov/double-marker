import { describe, expect, it } from 'vitest';
import {
  MAX_FRET,
  PITCH_CLASSES,
  STRINGS,
  formatNote,
  noteAt,
  positionsFor,
  readPitchClass,
} from '../src/music/guitar';
import {
  cellFromQuery,
  degreeIndex,
  firstFret,
  windowAt,
  windowFor,
  diatonicSteps,
  formula,
  intervalName,
  positionText,
  preferredRoot,
  readRoot,
  roots,
  russian,
  samePosition,
  spell,
  spellingsFor,
  wrap,
  writtenPitch,
} from '../src/music/theory';
import { scalePosition, scales, scaleTones } from '../src/music/scales';
import { alternatives, measureInterval, intervalSpellings } from '../src/music/intervals';

describe('Общая система буквенных имён и ступеней', () => {
  it('сохраняет выбранный знак и ограничивает ввод известными тониками', () => {
    expect(roots).toHaveLength(17);
    expect(new Set(roots).size).toBe(roots.length);
    expect(new Set(roots.map(readPitchClass)).size).toBe(12);
    for (const root of roots) {
      expect(readRoot(root, '')).toBe(root);
      expect(readRoot(russian(root), '')).toBe(root);
      expect(spellingsFor(readPitchClass(root)!)).toContain(root);
    }
    expect(readRoot(' Bb ', 'A')).toBe('B♭');
    expect(readRoot('f#', 'A')).toBe('F♯');
    expect(readRoot('до#', 'A')).toBe('C♯');
    expect(readRoot(null, 'A')).toBe('A');
    expect(readRoot('A999', 'A')).toBe('A');
    expect(preferredRoot(1, '1 3 5')).toBe('D♭');
    expect(preferredRoot(1, '1 b3 5')).toBe('C♯');
    expect(wrap(-13)).toBe(11);
  });
  it.each([
    ['C', '1 3 5 7 9', 'C E G B D'],
    ['E♭', '1 3 5 b7', 'E♭ G B♭ D♭'],
    ['F♯', '1 3 5 7', 'F♯ A♯ C♯ E♯'],
    ['D♯', '1 3 #5', 'D♯ F♯♯ A♯♯'],
    ['C', '1 b3 b5 bb7', 'C E♭ G♭ B♭♭'],
    ['G♭', '1 2 3 4 5 6 7', 'G♭ A♭ B♭ C♭ D♭ E♭ F'],
  ])('записывает %s по формуле %s', (root, degrees, expected) => {
    expect(
      formula(root, degrees)
        .map((t) => t.note)
        .join(' '),
    ).toBe(expected);
  });
  it('различает звучащую и записанную октаву у си-диеза и до-бемоля', () => {
    const c = noteAt(2, 1),
      b = noteAt(2, 0);
    expect(writtenPitch(c, 'C')).toBe('C4');
    expect(writtenPitch(c, 'B♯')).toBe('B♯3');
    expect(writtenPitch(b, 'C♭')).toBe('C♭4');
    expect(writtenPitch(noteAt(2, 2), 'B♯♯')).toBe('B♯♯3');
    expect(writtenPitch(noteAt(3, 3), 'C♭♭')).toBe('C♭♭4');
    expect(() => writtenPitch(c, 'D')).toThrow(RangeError);
    expect(() => writtenPitch(c, 'C♯♭')).toThrow(RangeError);
  });
  it('проверяет параметры глубокой ссылки и крайние гитарные позиции', () => {
    expect(firstFret([null, null, 0, 0, 0, 0])).toBe(1);
    expect(firstFret([null, 8, 7, 9, 8, 7])).toBe(7);
    expect(firstFret([null, null, null, null, 22, 21])).toBe(18);
    expect(windowFor(0, 0)).toBe(1);
    expect(windowFor(0, 13)).toBe(13);
    expect(windowFor(13, 0)).toBe(13);
    expect(windowFor(14, 12)).toBe(12);
    expect(windowAt(22)).toBe(18);
    expect(windowAt(-4)).toBe(1);
    const fallback = noteAt(3, 2);
    expect(cellFromQuery('1-22', fallback)).toEqual(noteAt(1, 22));
    expect(cellFromQuery('6-0', fallback)).toEqual(noteAt(6, 0));
    expect(positionText(fallback)).toBe('3-я струна, 2-й лад');
    expect(positionText(noteAt(2, 0))).toContain('открытая');
    for (const invalid of [null, '', '0-1', '1--1', '1-23', '2-1.5', '7-4', '3-00', '2e1-0']) {
      expect(cellFromQuery(invalid, fallback)).toBe(fallback);
    }
    expect(() => spell('H', '1')).toThrow(RangeError);
    expect(() => spell('D', '0')).toThrow(RangeError);
    expect(() => degreeIndex('?', 1)).toThrow(RangeError);
    expect(() => russian('H')).toThrow(RangeError);
    expect(() => diatonicSteps(-1)).toThrow(RangeError);
    expect(() => diatonicSteps(2.2)).toThrow(RangeError);
  });
});

describe('Строение гамм', () => {
  const expected: Record<string, number[]> = {
    major: [0, 2, 4, 5, 7, 9, 11],
    minor: [0, 2, 3, 5, 7, 8, 10],
    harmonic: [0, 2, 3, 5, 7, 8, 11],
    melodic: [0, 2, 3, 5, 7, 9, 11],
    'pentatonic-major': [0, 2, 4, 7, 9],
    'pentatonic-minor': [0, 3, 5, 7, 10],
    blues: [0, 3, 5, 6, 7, 10],
    ionian: [0, 2, 4, 5, 7, 9, 11],
    dorian: [0, 2, 3, 5, 7, 9, 10],
    phrygian: [0, 1, 3, 5, 7, 8, 10],
    lydian: [0, 2, 4, 6, 7, 9, 11],
    mixolydian: [0, 2, 4, 5, 7, 9, 10],
    aeolian: [0, 2, 3, 5, 7, 8, 10],
    locrian: [0, 1, 3, 5, 6, 8, 10],
  };
  it('полон и не содержит неучтённых формул', () => {
    expect(scales.map((s) => s.id)).toEqual(Object.keys(expected));
    expect(() => scaleTones('C', 'missing')).toThrow(RangeError);
  });
  it.each(roots)('проверяет каждый лад вверх и вниз от %s во всех позициях', (root) => {
    for (const { id } of scales) {
      for (const down of [true, false]) {
        const offsets = expected[id === 'melodic' && down ? 'minor' : id];
        const steps = down ? [0, ...offsets.slice(1).reverse()] : offsets;
        const tones = scaleTones(root, id, down);
        expect(tones.map((t) => t.steps)).toEqual(steps);
        expect(tones.map((t) => t.pc)).toEqual(steps.map((n) => (n + readPitchClass(root)!) % 12));
        const positions = scalePosition(root, id, 0, MAX_FRET, down);
        const intended = tones.flatMap((t) => positionsFor(t.pc));
        expect(positions).toHaveLength(intended.length);
        expect(positions.every(({ p, tone }) => p.pitchClass === tone.pc && writtenPitch(p, tone.note))).toBe(
          true,
        );
        expect(new Set(positions.map(({ p }) => p.string + '-' + p.fret)).size).toBe(positions.length);
      }
    }
  });
  it('меняет шестую и седьмую ступени мелодического минора только при спуске', () => {
    const names = (down: boolean) =>
      scaleTones('A', 'melodic', down)
        .map((t) => t.note)
        .join(' ');
    expect(names(false)).toBe('A B C D E F♯ G♯');
    expect(names(true)).toBe('A G F E D C B');
    const fifth = scalePosition('A', 'minor', 5, 9);
    expect(fifth.every(({ p }) => p.fret >= 5 && p.fret <= 9)).toBe(true);
    expect(fifth.filter(({ tone }) => tone.number === 1).map(({ p }) => formatNote(p.midi))).toEqual([
      'A4',
      'A3',
      'A2',
    ]);
    expect(scalePosition('C', 'major', 0, 0)).toHaveLength(6);
    for (const [start, end] of [
      [-1, 5],
      [1, 23],
      [6, 5],
      [1.5, 4],
    ])
      expect(() => scalePosition('C', 'major', start, end)).toThrow(RangeError);
  });
});

describe('Интервалы с учётом написания и регистра', () => {
  it.each([
    [1, 0, 'чистая прима'],
    [1, 1, 'увеличенная прима'],
    [2, 0, 'уменьшённая секунда'],
    [2, 1, 'малая секунда'],
    [2, 2, 'большая секунда'],
    [3, 3, 'малая терция'],
    [3, 4, 'большая терция'],
    [4, 5, 'чистая кварта'],
    [4, 6, 'увеличенная кварта'],
    [5, 6, 'уменьшённая квинта'],
    [5, 7, 'чистая квинта'],
    [5, 8, 'увеличенная квинта'],
    [6, 8, 'малая секста'],
    [6, 9, 'большая секста'],
    [7, 9, 'уменьшённая септима'],
    [7, 10, 'малая септима'],
    [7, 11, 'большая септима'],
    [8, 12, 'чистая октава'],
    [9, 14, 'большая нона'],
    [10, 15, 'малая децима'],
    [12, 19, 'чистая дуодецима'],
    [13, 21, 'большая терцдецима'],
    [15, 24, 'чистая квинтдецима'],
    [22, 36, '3 октавы'],
  ] as const)('ступеней %i, полутонов %i — %s', (degree, steps, label) => {
    expect(intervalName(degree, steps)).toBe(label);
  });
  it('для одного лада различает увеличенную кварту и уменьшённую квинту', () => {
    const c = noteAt(5, 3),
      fs = noteAt(4, 4);
    expect(measureInterval(c, fs)).toMatchObject({
      name: 'увеличенная кварта',
      semitones: 6,
      direction: 'Вверх',
    });
    expect(measureInterval(fs, c, 'G♭', 'C')).toMatchObject({
      name: 'уменьшённая квинта',
      semitones: 6,
      direction: 'Вниз',
    });
    expect(measureInterval(c, fs).chordUse).toMatch(/тритоном/);
    expect(measureInterval(fs, fs, 'G♭', 'F♯').name).toBe('уменьшённая секунда');
    expect(() => measureInterval(c, fs, 'D', 'F♯')).toThrow(RangeError);
    expect(intervalSpellings(0)).toEqual(['C', 'B♯']);
    expect(intervalSpellings(11)).toEqual(['B', 'C♭']);
    expect(intervalSpellings(5)).toEqual(['F', 'E♯']);
    expect(intervalSpellings(4)).toEqual(['E', 'F♭']);
    const a = noteAt(3, 2),
      b = noteAt(2, 0),
      highC = noteAt(2, 1);
    expect(measureInterval(a, highC, 'A', 'B♯').name).toBe('увеличенная секунда');
    expect(measureInterval(a, b, 'A', 'C♭').name).toBe('уменьшённая терция');
    expect(measureInterval(highC, b, 'B♯', 'C♭').name).toBe('дважды уменьшённая секунда');
  });
  it('различает унисон, октаву и предельную дистанцию и объясняет связь с аккордами', () => {
    expect(measureInterval(noteAt(3, 2), noteAt(4, 7))).toMatchObject({
      direction: 'Одна высота',
      semitones: 0,
      name: 'чистая прима',
    });
    expect(measureInterval(noteAt(3, 2), noteAt(1, 5))).toMatchObject({ semitones: 12, name: 'чистая октава' });
    expect(measureInterval(noteAt(6, 0), noteAt(1, 22))).toMatchObject({
      semitones: 46,
      name: '3 октавы + малая септима',
    });
    expect(measureInterval(noteAt(3, 2), noteAt(2, 1)).chordUse).toContain('минорное');
    expect(measureInterval(noteAt(3, 2), noteAt(2, 2)).chordUse).toContain('мажорное');
    expect(alternatives(noteAt(6, 0), noteAt(1, 22))).toEqual([]);
  });
  it('для всех сочетаний струн, ладов и октав сохраняет высоту при переносе обеих нот', () => {
    const cells = PITCH_CLASSES.flatMap((pc) => positionsFor(pc));
    expect(cells).toHaveLength(STRINGS.length * (MAX_FRET + 1));
    let combinations = 0;
    for (const a of cells)
      for (const b of cells) {
        const result = measureInterval(a, b);
        if (
          result.semitones !== Math.abs(a.midi - b.midi) ||
          !result.chordUse ||
          result.name.includes('undefined')
        )
          throw Error('Ошибка измерения интервала');
        const options = alternatives(a, b);
        const seen = new Set<string>();
        for (const { first, second, separate } of options) {
          if (
            first.midi !== a.midi ||
            second.midi !== b.midi ||
            samePosition(first, second) ||
            (samePosition(first, a) && samePosition(second, b))
          )
            throw Error('Изменилась высота или повторилась позиция');
          if (!separate && first.string === second.string) throw Error('Две ноты на одной струне одновременно');
          const pair = [first.string, second.string];
          const key = (a.midi === b.midi ? pair.sort() : pair).join('/');
          if (seen.has(key)) throw Error('Повтор аппликатуры');
          seen.add(key);
        }
        combinations++;
      }
    expect(combinations).toBe(138 ** 2);
  });
});
