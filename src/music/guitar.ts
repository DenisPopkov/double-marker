// Concert pitch. Guitar notation is usually written an octave higher.
// https://newt.phys.unsw.edu.au/jw/notes.html, https://www.phys.unsw.edu.au/jw/strings.html
export const STRINGS = [1, 2, 3, 4, 5, 6] as const;
export const OPEN_MIDI = [64, 59, 55, 50, 45, 40] as const;
export const MAX_FRET = 22;
export const PITCH_CLASSES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const;

export type Language = 'latin' | 'ru';
export type Accidental = 'sharp' | 'flat';
export type Position = Readonly<{
  string: number;
  fret: number;
  midi: number;
  pitchClass: number;
  octave: number;
}>;

const names = {
  latin: {
    sharp: ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'],
    flat: ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'],
  },
  ru: {
    sharp: ['До', 'До♯', 'Ре', 'Ре♯', 'Ми', 'Фа', 'Фа♯', 'Соль', 'Соль♯', 'Ля', 'Ля♯', 'Си'],
    flat: ['До', 'Ре♭', 'Ре', 'Ми♭', 'Ми', 'Фа', 'Соль♭', 'Соль', 'Ля♭', 'Ля', 'Си♭', 'Си'],
  },
} as const;

function ensureRange(n: number, min: number, max: number, field: string) {
  if (!Number.isInteger(n) || n < min || n > max) throw new RangeError(`${field}: ${min}…${max}`);
}

export function noteAt(string: number, fret: number): Position {
  ensureRange(string, 1, STRINGS.length, 'Струна');
  ensureRange(fret, 0, MAX_FRET, 'Лад');
  const midi = OPEN_MIDI[string - 1]! + fret;
  return { string, fret, midi, pitchClass: midi % 12, octave: Math.floor(midi / 12) - 1 };
}

export function formatPitchClass(pc: number, language: Language = 'latin', accidental: Accidental = 'sharp') {
  ensureRange(pc, 0, 11, 'Класс высоты');
  return names[language][accidental][pc]!;
}

export function formatNote(
  midi: number,
  language: Language = 'latin',
  accidental: Accidental = 'sharp',
  showOctave = true,
) {
  ensureRange(midi, 0, 127, 'Номер MIDI');
  return formatPitchClass(midi % 12, language, accidental) + (showOctave ? Math.floor(midi / 12) - 1 : '');
}

export function readPitchClass(value: string | null): number | undefined {
  if (!value) return;
  const label = value
    .trim()
    .toLowerCase()
    .replace('#', '♯')
    .replace(/^([a-g])b$/, '$1♭');
  for (const language of [names.latin, names.ru]) {
    for (const spelling of [language.sharp, language.flat]) {
      const pc = spelling.findIndex((name) => name.toLowerCase() === label);
      if (pc !== -1) return pc;
    }
  }
}

export function frequency(midi: number) {
  ensureRange(midi, 0, 127, 'Номер MIDI');
  return 440 * 2 ** ((midi - 69) / 12);
}

const fingerboard = STRINGS.flatMap((string) =>
  Array.from({ length: MAX_FRET + 1 }, (_, fret) => noteAt(string, fret)),
);

export function positionsFor(pc: number, octave?: number) {
  ensureRange(pc, 0, 11, 'Класс высоты');
  return fingerboard.filter((p) => p.pitchClass === pc && (octave === undefined || p.octave === octave));
}

export function octavesFor(pc: number) {
  return [...new Set(positionsFor(pc).map((p) => p.octave))].sort((a, b) => a - b);
}

/** Distance from the nut to a fret wire, as a fraction of the scale length. */
export function fretBoundary(fret: number) {
  ensureRange(fret, 0, MAX_FRET, 'Лад');
  return 1 - 2 ** (-fret / 12);
}

export function inlaysAt(fret: number): 0 | 1 | 2 {
  if (fret === 12) return 2;
  return [3, 5, 7, 9, 15, 17, 19, 21].includes(fret) ? 1 : 0;
}
