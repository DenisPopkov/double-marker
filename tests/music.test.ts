import { describe, expect, it } from 'vitest';
import {
  STRINGS,
  MAX_FRET,
  PITCH_CLASSES,
  noteAt,
  frequency,
  formatNote,
  formatPitchClass,
  readPitchClass,
  positionsFor,
  octavesFor,
  fretBoundary,
  inlaysAt,
} from '../src/music/guitar';

describe('Стандартный шестиструнный строй', () => {
  it('нумерует струны от тонкой к толстой и использует реальную высоту', () => {
    expect(STRINGS.map((s) => formatNote(noteAt(s, 0).midi))).toEqual(['E4', 'B3', 'G3', 'D3', 'A2', 'E2']);
    expect(MAX_FRET).toBe(22);
    expect(formatNote(noteAt(1, 22).midi)).toBe('D6');
  });

  it.each([
    [6, 5, 'A2', 'Ля2', 110],
    [5, 0, 'A2', 'Ля2', 110],
    [4, 7, 'A3', 'Ля3', 220],
    [3, 2, 'A3', 'Ля3', 220],
    [2, 10, 'A4', 'Ля4', 440],
    [1, 5, 'A4', 'Ля4', 440],
  ] as const)('струна %i, лад %i — %s', (string, fret, latin, ru, hz) => {
    const { midi } = noteAt(string, fret);
    expect(formatNote(midi)).toBe(latin);
    expect(formatNote(midi, 'ru')).toBe(ru);
    expect(frequency(midi)).toBeCloseTo(hz, 5);
  });

  it('различает одно имя и одну высоту', () => {
    expect(octavesFor(9)).toEqual([2, 3, 4, 5]);
    expect(positionsFor(9).length).toBe(12);
    expect(positionsFor(9, 3).map((p) => [p.string, p.fret])).toEqual([
      [3, 2],
      [4, 7],
      [5, 12],
      [6, 17],
    ]);
    expect(positionsFor(9, 5).map((p) => [p.string, p.fret])).toEqual([
      [1, 17],
      [2, 22],
    ]);
    expect(positionsFor(9, 6)).toEqual([]);
  });

  it('охватывает все 138 позиций ровно один раз и меняет октаву на C', () => {
    const cells = PITCH_CLASSES.flatMap((pc) => positionsFor(pc));
    expect(new Set(cells.map((p) => [p.string, p.fret].join('/'))).size).toBe(138);
    expect(cells).toHaveLength(138);
    for (const p of cells) {
      if (p.fret === 0) continue;
      const previous = noteAt(p.string, p.fret - 1);
      expect(p.midi - previous.midi).toBe(1);
      expect(p.octave - previous.octave).toBe(Number(p.pitchClass === 0));
    }
  });

  it('записывает каждую ноту в четырёх вариантах без изменения высоты', () => {
    expect(formatNote(61)).toBe('C♯4');
    expect(formatNote(61, 'ru', 'flat')).toBe('Ре♭4');
    expect(formatNote(70, 'latin', 'flat', false)).toBe('B♭');
    for (const pc of PITCH_CLASSES) {
      for (const lang of ['latin', 'ru'] as const) {
        for (const sign of ['sharp', 'flat'] as const) {
          expect(readPitchClass(formatPitchClass(pc, lang, sign))).toBe(pc);
        }
      }
    }
  });

  it.each([
    [0, 1],
    [7, 12],
    [1, 23],
    [1, -1],
    [4, 3.1],
    [NaN, 4],
  ])('исключает позицию %i / %i', (s, f) => {
    expect(() => noteAt(s, f)).toThrow(RangeError);
  });
});

describe('Мензура и разметка', () => {
  it('откладывает лады по равномерной темперации', () => {
    expect(fretBoundary(0)).toBe(0);
    expect(fretBoundary(12)).toBe(0.5);
    for (let i = 1; i <= MAX_FRET; i++) {
      const previous = 1 - fretBoundary(i - 1);
      const current = 1 - fretBoundary(i);
      expect(previous / current).toBeCloseTo(2 ** (1 / 12), 10);
    }
  });
  it('располагает двойную метку ровно на 12-м ладу', () => {
    const frets = Array.from({ length: 23 }, (_, i) => i);
    expect(frets.filter((f) => inlaysAt(f) === 1)).toEqual([3, 5, 7, 9, 15, 17, 19, 21]);
    expect(frets.filter((f) => inlaysAt(f) === 2)).toEqual([12]);
  });
});
