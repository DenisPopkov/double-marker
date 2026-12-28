import { describe, expect, it } from 'vitest';
import { exercises } from '../src/data/path-practice';
import { paths } from '../src/data/paths';
import { formatNote, noteAt } from '../src/music/guitar';

describe('Первая проба на грифе', () => {
  it('даёт каждому направлению отдельное задание и ответ', () => {
    expect(Object.keys(exercises).sort()).toEqual(paths.map((path) => path.slug).sort());
    expect(new Set(Object.values(exercises).map((e) => e.task)).size).toBe(paths.length);
    for (const { task, answer } of Object.values(exercises)) {
      expect(task.trim()).not.toBe('');
      expect(answer.trim()).not.toBe('');
    }
  });

  it('начинает с извлечения и остановки звука без заранее выбранного лада', () => {
    const first = exercises.start;
    expect(first.task).toContain('струну');
    expect(first.answer).toContain('колебания');
    expect(first.fret).toBeUndefined();
    expect(first.string).toBeUndefined();
  });

  it.each([
    ['noty', 3, 2, 'A3'],
    ['akkordy', 4, 2, 'E3'],
    ['gammy', 1, 0, 'E4'],
    ['garmoniya', 3, 4, 'B3'],
  ] as const)('сверяет исходную позицию упражнения %s со стандартным строем', (slug, string, fret, note) => {
    const exercise = exercises[slug]!;
    const position = noteAt(string, fret);
    expect(exercise).toMatchObject({ string, fret, octave: position.octave });
    expect(String(exercise.note) + exercise.octave).toBe(note);
    expect(formatNote(position.midi)).toBe(note);
  });

  it('различает унисон и октаву у трёх позиций ля', () => {
    expect(noteAt(6, 5).midi).toBe(noteAt(5, 0).midi);
    expect(noteAt(3, 2).midi).toBe(noteAt(4, 7).midi);
    expect(noteAt(4, 7).midi - noteAt(5, 0).midi).toBe(12);
  });

  it('понижает терцию до мажора на полутон до ми-бемоля', () => {
    const root = noteAt(5, 3).midi;
    expect(formatNote(root)).toBe('C3');
    expect(noteAt(4, 2).midi - root).toBe(4);
    expect(noteAt(4, 1).midi - root).toBe(3);
    expect(formatNote(noteAt(4, 1).midi, 'latin', 'flat')).toBe('E♭3');
  });

  it('показывает шаги в полутон и тон на первой струне и разрешение си в до на третьей', () => {
    expect([0, 1, 3].map((fret) => formatNote(noteAt(1, fret).midi))).toEqual(['E4', 'F4', 'G4']);
    expect([4, 5].map((fret) => formatNote(noteAt(3, fret).midi))).toEqual(['B3', 'C4']);
  });
});
