import { expect, it } from 'vitest';
import { PITCH_CLASSES, formatPitchClass, readPitchClass } from '../src/music/guitar';
import { capoFret, transposeCapo } from '../src/music/capo';
it('Пересчёт с каподастром и обратно для 12 корней, 13 позиций и двух написаний', () => {
  for (const pc of PITCH_CLASSES)
    for (let fret = 0; fret <= 12; fret++)
      for (const spelling of ['sharp', 'flat'] as const) {
        const root = formatPitchClass(pc, 'latin', spelling);
        const sound = transposeCapo(root, fret, false, spelling);
        expect(readPitchClass(sound)).toBe((pc + fret) % 12);
        expect(transposeCapo(sound, fret, true, spelling)).toBe(root);
        expect(capoFret(root, sound)).toBe(fret % 12);
      }
  expect(transposeCapo('G', 2)).toBe('A');
  expect(transposeCapo('C', 3, false, 'flat')).toBe('E♭');
  expect(transposeCapo('E', 2)).toBe('F♯');
  expect(() => transposeCapo('X', 4)).toThrow();
  for (const f of [-1, 1.2, 13, NaN]) expect(() => transposeCapo('G', f)).toThrow();
  expect(() => capoFret('C', '')).toThrow();
});
