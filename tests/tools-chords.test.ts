import { describe, expect, it } from 'vitest';
import {
  analyzeShape,
  chordName,
  chordType,
  chordTypes,
  examples,
  fingerCount,
  identify,
  inversion,
  readShape,
  selectVoicings,
  shapeKey,
  shapeText,
  voicings,
} from '../src/music/chords';
import { MAX_FRET, readPitchClass } from '../src/music/guitar';
import { formula, roots } from '../src/music/theory';

describe('Определитель аккордов', () => {
  it.each([
    ['Am', 'x02210', 'A C E', '1 ♭3 5'],
    ['C', 'x32010', 'C E G', '1 3 5'],
    ['Em', '022000', 'E G B', '1 ♭3 5'],
    ['Fmaj7', 'xx3210', 'F A C E', '1 3 5 7'],
    ['Dsus2', 'xx0230', 'D E A', '1 2 5'],
    ['Asus4', 'x02230', 'A D E', '1 4 5'],
    ['E7', '020100', 'E G♯ B D', '1 3 5 ♭7'],
    ['Cadd9', 'x32033', 'C E G D', '1 3 5 9'],
  ] as const)('определяет %s, его бас, формулу и все ноты', (expected, code, notes, degrees) => {
    expect(readShape(examples[expected])).toEqual(readShape(code));
    const result = identify(readShape(code)!)[0];
    expect(result.name).toBe(expected);
    expect(result.bass.note).toBe(result.root);
    expect(result.tones.map((t) => t.note).join(' ')).toBe(notes);
    expect(result.tones.map((t) => t.degree).join(' ')).toBe(degrees);
    expect(result.type.explanation.length).toBeGreaterThan(35);
  });
  it('учитывает только звучащие струны, удвоения, бас и альтернативы', () => {
    const names = (code: string) => identify(readShape(code)!).map((c) => c.name);
    expect(names('x32213')).toEqual(['C6', 'Am7/C']);
    expect(names('x02010')).toEqual(['Am7', 'C6/A']);
    expect(names('xx0230')).toEqual(['Dsus2', 'Asus4/D']);
    expect(names('x02230')).toEqual(['Asus4', 'Dsus2/A']);
    expect(names('xx2010')).toEqual(['C/E']);
    expect(names('xxx010')).toEqual(['C/G']);
    expect(names('x32013')).toEqual(['C']);
    expect(names('xxxx00')).toEqual(['E5/B']);
    for (const code of ['xxxxxx', 'xxxxx0', 'xxxx50', '000000', 'x32011']) expect(names(code)).toEqual([]);
    const unusual = readShape('12,0,x,x,x,0')!;
    expect(analyzeShape(unusual).bass?.string).toBe(5);
    expect(identify(unusual)[0].name).toBe('A5');
  });
  it('читает от шестой к первой струне и сохраняет многозначные лады при переходе', () => {
    expect(readShape('X-3210')).toEqual([null, null, 3, 2, 1, 0]);
    expect(shapeText(readShape('X-3210')!)).toBe('× × 3 2 1 0');
    const shape = [22, 17, 12, 0, null, null];
    expect(readShape(shapeKey(shape))).toEqual(shape);
    for (const code of [
      null,
      '',
      '123',
      '1234567',
      'x,0,x,0,0,23',
      'x,0,0,0,0,-1',
      '1,0,0,,0,0',
      'x3201a',
      'x,3.5,2,0,1,0',
    ]) {
      expect(readShape(code)).toBeUndefined();
    }
    expect(() => analyzeShape([1, 2])).toThrow(RangeError);
    expect(() => analyzeShape([1, 2, 3, 4, 5, 23])).toThrow(RangeError);
  });
  it('различает обращения и отдельный бас расширенного аккорда', () => {
    const tones = formula('C', '1 3 5 b7 9');
    expect(tones.map(inversion)).toEqual([
      'Основной вид',
      'Первое обращение',
      'Второе обращение',
      'Третье обращение',
      'Нона в басу',
    ]);
    expect(tones.map((t) => chordName('C', chordType('9'), t))).toEqual([
      'C9',
      'C9/E',
      'C9/G',
      'C9/B♭',
      'C9/D',
    ]);
    expect(inversion(formula('A', '4')[0])).toBe('В басу ступень 4');
    expect(() => chordType('missing')).toThrow(RangeError);
  });
});

describe('Конструктор аккордов', () => {
  const formulas: Record<string, number[]> = {
    major: [0, 4, 7],
    minor: [0, 3, 7],
    5: [0, 7],
    dim: [0, 3, 6],
    aug: [0, 4, 8],
    sus2: [0, 2, 7],
    sus4: [0, 5, 7],
    6: [0, 4, 7, 9],
    m6: [0, 3, 7, 9],
    7: [0, 4, 7, 10],
    maj7: [0, 4, 7, 11],
    m7: [0, 3, 7, 10],
    mMaj7: [0, 3, 7, 11],
    m7b5: [0, 3, 6, 10],
    dim7: [0, 3, 6, 9],
    '7sus4': [0, 5, 7, 10],
    add9: [0, 4, 7, 14],
    madd9: [0, 3, 7, 14],
    9: [0, 4, 7, 10, 14],
    maj9: [0, 4, 7, 11, 14],
    m9: [0, 3, 7, 10, 14],
  };
  it('проверяет интервалы всех типов независимо от алгоритма поиска', () => {
    expect(chordTypes.map((t) => t.id).sort()).toEqual(Object.keys(formulas).sort());
    for (const type of chordTypes) {
      expect(formula('C', type.degrees).map((t) => t.steps)).toEqual(formulas[type.id]);
    }
  });
  it.each([
    ['xxxxxx', 0],
    ['000000', 0],
    ['x02210', 2],
    ['133211', 3],
    ['122221', 2],
    ['201020', 3],
    ['12x211', 4],
  ] as const)('оценивает нижнюю границу числа пальцев с возможным баррэ %s', (code, n) => {
    expect(fingerCount(readShape(code)!)).toBe(n);
  });
  it('начинает со знакомых схем и предлагает оба вида позиции', () => {
    for (const [root, type, open, closed] of [
      ['C', 'major', 'x32010', 'x35553'],
      ['A', 'minor', 'x02210', '577555'],
      ['E', 'minor', '022000', 'xx2453'],
    ]) {
      const chosen = selectVoicings(voicings(root, type));
      expect(chosen[0].shape).toEqual(readShape(open));
      expect(chosen[1].shape).toEqual(readShape(closed));
      expect(new Set(chosen.map((v) => v.bass.number))).toEqual(new Set([1, 3, 5]));
      expect(selectVoicings(chosen, 2)).toHaveLength(2);
    }
    expect(selectVoicings([])).toEqual([]);
  });
  it.each(roots)('проверяет каждую сгенерированную аппликатуру от %s для всех типов', (root) => {
    for (const { id } of chordTypes) {
      const expected = new Set(formulas[id].map((n) => (readPitchClass(root)! + n) % 12));
      const all = voicings(root, id);
      const shown = selectVoicings(all);
      expect(all.length).toBeGreaterThanOrEqual(6);
      expect(shown).toHaveLength(6);
      expect(shown[0].bass.number).toBe(1);
      expect(shown.some((v) => !v.open)).toBe(true);
      expect(shown.some((v) => v.open)).toBe(all.some((v) => v.open));
      expect(new Set(all.map((v) => shapeKey(v.shape))).size).toBe(all.length);
      for (const v of all) {
        const { classes, bass } = analyzeShape(v.shape);
        if (classes.size !== expected.size || [...classes].some((pc) => !expected.has(pc)))
          throw Error('Неверный набор нот ' + v.name);
        if (v.fingers > 4 || v.bass.pc !== bass?.pitchClass || v.open !== v.shape.includes(0))
          throw Error('Неверный бас, позиция или число пальцев ' + v.name);
        if (
          v.first < 1 ||
          v.first + 3 > MAX_FRET ||
          v.shape.some((f) => !!f && (f < v.first || f > v.first + 3))
        )
          throw Error('Лад за границей диаграммы ' + v.name);
      }
      for (const v of shown) {
        const matches = identify(v.shape);
        expect(matches.some((c) => c.type.id === id && c.tones[0].pc === readPitchClass(root))).toBe(true);
      }
    }
  });
});
