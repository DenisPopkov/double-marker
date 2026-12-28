import { clip, standard, type Tone } from './author';
import { grid } from './styles';
import { value } from '../books/author';

// Compact voicings leave space for a separate melody. A row lasts exactly as long
// as its melodic events, so a student can isolate either part in the reader.
const voices: Record<string, number[]> = {
  Dm7: [50, 53, 57, 60],
  G7: [43, 53, 59, 62],
  Cmaj7: [48, 52, 55, 59],
  Am7: [45, 52, 55, 60],
  Fmaj7: [41, 52, 57, 60],
  Em7: [40, 50, 55, 59],
  A7: [45, 52, 55, 61],
  D7: [50, 54, 57, 60],
  F7: [41, 51, 57, 60],
  Gb7: [42, 52, 58, 61],
  Bb7: [46, 53, 56, 62],
  Bbmaj7: [46, 53, 57, 62],
  Cm7: [48, 55, 58, 63],
  Cm6: [48, 55, 57, 63],
  Dm7b5: [50, 53, 56, 60],
  G7b9: [43, 53, 56, 59],
  Db7: [49, 53, 56, 59],
  E7: [40, 50, 56, 59],
  Bm7b5: [47, 53, 57, 62],
  Am6: [45, 52, 54, 60],
  C7: [48, 52, 55, 58],
  Gm7: [43, 50, 53, 58],
  Gmaj7: [43, 50, 54, 59],
  Bm7: [47, 54, 57, 62],
  Ebmaj7: [51, 55, 58, 62],
  Fm7: [41, 51, 56, 60],
  Em7b5: [40, 50, 55, 58],
  A7b9: [45, 55, 58, 61],
  Dm6: [50, 53, 57, 59],
  Dmaj7: [50, 54, 57, 61],
  B7: [47, 54, 57, 63],
  F6: [41, 50, 57, 60],
  Fm6: [41, 50, 56, 60],
  C6: [48, 52, 55, 57],
  G9: [43, 53, 57, 59],
  G7alt: [43, 53, 59],
  G7sus4: [43, 53, 55, 60],
  Am: [45, 52, 57, 60],
  C: [48, 52, 55],
  Dm: [50, 53, 57],
};
const label = (s: string) => s.replaceAll('b', '♭').replaceAll('#', '♯');
function position(midi: number, center: number) {
  const options = standard.flatMap((open, i) => {
    const fret = midi - open;
    return fret >= 0 && fret <= 17 ? [{ string: 6 - i, fret }] : [];
  });
  if (!options.length) throw Error('Высота недоступна ' + midi);
  options.sort((a, b) => Math.abs(a.fret - center) - Math.abs(b.fret - center));
  const { string, fret } = options[0];
  return string + '/' + fret;
}
// Symbols use scientific pitch notation. A missing duration means one eighth.
export function jazz(title: string, tune: string, bpm = 76, center = 5) {
  const lead: Tone[] = [],
    harmony: Tone[] = [];
  const rows = tune.split('|').map((segment) => {
    const [symbol, ...notes] = segment.trim().split(/\s+/);
    if (!Object.hasOwn(voices, symbol) || !notes.length || notes.length > 5) throw Error(title + ' ' + segment);
    const frets: string[] = [],
      times: number[] = [],
      names: string[] = [];
    for (const cell of notes) {
      const m = label(cell).match(/^(?:([A-G][♭♯]?)([2-5])|\-)(?::(\d+))?$/);
      if (!m) throw Error(title + ' ' + cell);
      const [, key, octave, duration = '1'] = m;
      // Apply the accidental to the spelled natural. C♭4 is B3, not B4.
      const accidental = key?.[1] === '♭' ? -1 : key?.[1] === '♯' ? 1 : 0;
      const midi = key ? 12 * (Number(octave) + 1) + value(key[0]) + accidental : 0;
      const length = Number(duration);
      times.push(length);
      names.push(key || '–');
      frets.push(midi ? position(midi, center) : '–');
      lead.push([midi ? [midi] : [], length, 1]);
    }
    harmony.push([voices[symbol], times.reduce((a, b) => a + b, 0), 0.64]);
    return [label(symbol), names.join(' '), frets.join(' '), times.join(' ')].join('|');
  });
  return {
    fig: grid(title, 'Фон|Линия|Струна/лад|Восьмых', ...rows).fig,
    audio: [clip(title, lead, bpm, harmony)],
  };
}
