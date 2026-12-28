import { noteAt } from './guitar';

// Read from string six to string one. A dash means skip that string.
// Open strings have a zero, including the corresponding finger.
export const openChords = {
  E: { frets: '022100', fingers: '023100' },
  Em: { frets: '022000', fingers: '023000' },
  Am: { frets: '-02210', fingers: '-02310' },
  C: { frets: '-32010', fingers: '-32010' },
  'C/E': { frets: '--2010', fingers: '--2010' },
  'C/G': { frets: '---010', fingers: '---010' },
} as const;
export type OpenChord = keyof typeof openChords;

export function stringsIn(name: OpenChord) {
  const shape = openChords[name];
  return Array.from(shape.frets, (fret, i) => {
    const string = 6 - i;
    return {
      string,
      fret: fret === '-' ? null : Number(fret),
      finger: fret === '-' ? null : Number(shape.fingers[i]),
      note: fret === '-' ? null : noteAt(string, Number(fret)),
    };
  });
}
