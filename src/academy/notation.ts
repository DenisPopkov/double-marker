import { bodyHit } from '../music/body';
import { intervalOf } from '../music/partials';
import { note, pitch, type Beat } from './model';
export const spelling = (n: number) => Math.floor(n / 12) * 7 + [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6][n % 12];
/** Default key has no accidentals. A mark applies only to the same letter in the same octave. */
export function accidentals(beats: Beat[], tuning: number[]) {
  const raised = new Set<number>();
  return beats.map(([s, f, , style]) => {
    if (!s || style === 'x' || bodyHit(style)) return '';
    const midi = pitch(s, f, tuning) + intervalOf(style),
      line = spelling(midi),
      sharp = note(midi).includes('♯');
    if (sharp === raised.has(line)) return '';
    if (sharp) raised.add(line);
    else raised.delete(line);
    return sharp ? '♯' : '♮';
  });
}
export function eighthGroup(i: number, meter: string, accents: number[]) {
  if (meter === '6/8') return Math.floor(i / 3);
  if (meter.endsWith('/8') && accents.length > 1) return accents.filter((t) => t <= i).length;
  return Math.floor(i / 2);
}
