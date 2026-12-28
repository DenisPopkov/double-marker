import { describe, it, expect } from 'vitest';
import { diagrams } from '../src/data/study-diagrams';
import { photos, tuningExamples, cableExamples } from '../src/data/lesson-photos';
import { phrases } from '../src/data/lesson-index';
import { lessons } from '../src/data/lessons';
import { stringsIn, type OpenChord } from '../src/music/open-chords';
import { formatNote } from '../src/music/guitar';

describe('Иллюстрации в уроках и PDF', () => {
  it('сверяет пары нота и октава в каждой схеме, включая бас обращений', () => {
    const concertPitch: Record<OpenChord, string> = {
      E: 'E2 B2 E3 G♯3 B3 E4',
      Em: 'E2 B2 E3 G3 B3 E4',
      Am: 'A2 E3 A3 C4 E4',
      C: 'C3 E3 G3 C4 E4',
      'C/E': 'E3 G3 C4 E4',
      'C/G': 'G3 C4 E4',
    };
    for (const name of Object.keys(concertPitch) as OpenChord[]) {
      const strings = stringsIn(name);
      expect(strings.map((s) => s.string)).toEqual([6, 5, 4, 3, 2, 1]);
      expect(strings.flatMap((s) => (s.note ? [formatNote(s.note.midi)] : [])).join(' ')).toBe(
        concertPitch[name],
      );
      const fingers = new Set<number>();
      for (const { fret, finger } of strings) {
        if (fret === 0 || fret === null) expect(finger).toBe(fret);
        else {
          expect([1, 2, 3]).toContain(finger);
          expect(fingers.has(finger!)).toBe(false);
          fingers.add(finger!);
        }
      }
    }
  });
  it('использует только существующие уроки и полные русские подписи', () => {
    const ids = lessons.map((l) => l.id);
    const keys = [
      ...Object.keys(photos),
      ...Object.keys(diagrams),
      ...tuningExamples,
      ...cableExamples,
      ...Object.keys(phrases),
    ];
    for (const key of keys) expect(ids).toContain(key);
    for (const figure of Object.values(diagrams)) {
      expect(figure?.description).toMatch(/[а-я]/);
      expect(figure?.legend).toMatch(/[а-я]/);
      expect(figure?.svg).not.toMatch(/NaN|undefined|<script|<foreignObject|href=/);
    }
  });
});
