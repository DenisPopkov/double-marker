import { MAX_FRET, formatPitchClass, noteAt, readPitchClass, type Position } from './guitar';

export function wrap(n: number, modulus = 12) {
  return ((n % modulus) + modulus) % modulus;
}

const letters = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const natural = [0, 2, 4, 5, 7, 9, 11];
export const roots = [
  'C',
  'C♯',
  'D♭',
  'D',
  'D♯',
  'E♭',
  'E',
  'F',
  'F♯',
  'G♭',
  'G',
  'G♯',
  'A♭',
  'A',
  'A♯',
  'B♭',
  'B',
];

export function readRoot(input: string | null, fallback: string) {
  if (!input) return fallback;
  const pc = readPitchClass(input);
  if (pc === undefined) return fallback;
  const sign = /[♭]|[A-G]b$/i.test(input.trim()) ? 'flat' : 'sharp';
  return formatPitchClass(pc, 'latin', sign);
}

export function spellingsFor(pc: number): string[] {
  return [...new Set([formatPitchClass(pc), formatPitchClass(pc, 'latin', 'flat')])];
}

const signs = (n: number) => (n < 0 ? '♭' : '♯').repeat(Math.abs(n));
export function russian(note: string) {
  const index = letters.indexOf(note[0]);
  if (index < 0) throw new RangeError('Некорректная нота');
  return formatPitchClass(natural[index], 'ru') + note.slice(1);
}

export function diatonicSteps(degree: number) {
  if (!Number.isInteger(degree) || degree < 1) throw new RangeError('Некорректная ступень');
  const zero = degree - 1;
  return natural[zero % 7] + 12 * Math.floor(zero / 7);
}

export type Tone = {
  note: string;
  pc: number;
  degree: string;
  steps: number;
  number: number;
};

// Preserve the letter of a degree even where the usual pitch-class alias is wrong
// (the third of F♯ is A♯, the third of D♯ is F♯♯, the seventh of G♭ is F).
export function spell(root: string, degree: string): Tone {
  const pc = readPitchClass(root);
  const letter = letters.indexOf(root[0]);
  const match = degree.match(/^(bb|b|#)?([1-9]|1[0-3])$/);
  if (pc == null || letter < 0 || !match) throw new RangeError('Некорректная нота или ступень');
  const alteration = match[1] === '#' ? 1 : -(match[1]?.length ?? 0);
  const number = Number(match[2]);
  const steps = diatonicSteps(number) + alteration;
  const destination = wrap(pc + steps);
  const index = wrap(letter + number - 1, 7);
  const distance = wrap(destination - natural[index] + 6) - 6;
  return {
    note: letters[index] + signs(distance),
    pc: destination,
    degree: signs(alteration) + number,
    number,
    steps,
  };
}

export function formula(root: string, degrees: string) {
  return degrees.split(' ').map((degree) => spell(root, degree));
}

export function preferredRoot(pc: number, degrees: string): string {
  return spellingsFor(pc)
    .map((root) => ({
      root,
      weight: formula(root, degrees).reduce((n, tone) => n + (tone.note.length - 1) ** 2, 0),
    }))
    .sort((a, b) => a.weight - b.weight)[0].root;
}

const simpleNames = [
  'прима',
  'секунда',
  'терция',
  'кварта',
  'квинта',
  'секста',
  'септима',
  'октава',
  'нона',
  'децима',
  'ундецима',
  'дуодецима',
  'терцдецима',
  'квартдецима',
  'квинтдецима',
];

// The number includes both staff positions. Spelling determines quality, even
// when two different names refer to the same key of an equal-tempered piano.
export function intervalName(degree: number, semitones: number): string {
  const perfect = [1, 4, 5].includes(wrap(degree - 1, 7) + 1);
  const offset = semitones - diatonicSteps(degree);
  let quality: string;
  if (offset === 0) quality = perfect ? 'чистая' : 'большая';
  else if (!perfect && offset === -1) quality = 'малая';
  else {
    const amount = offset > 0 ? offset : -offset - (perfect ? 0 : 1);
    const prefix = amount === 1 ? '' : amount === 2 ? 'дважды ' : 'трижды ';
    quality = prefix + (offset > 0 ? 'увеличенная' : 'уменьшённая');
  }
  if (degree <= simpleNames.length) return quality + ' ' + simpleNames[degree - 1];
  const octaves = Math.floor((degree - 1) / 7);
  const rest = wrap(degree - 1, 7);
  if (rest === 0 && offset === 0) return octaves + ' октавы';
  return octaves + ' октавы + ' + quality + ' ' + simpleNames[rest];
}

export function cellFromQuery(value: string | null, fallback: Position) {
  const match = value?.match(/^([1-6])-(\d|1\d|2[012])$/);
  return match ? noteAt(+match[1], +match[2]) : fallback;
}

export function degreeIndex(note: string, octave: number) {
  const index = letters.indexOf(note[0]);
  if (index < 0) throw new RangeError('Некорректное имя интервала');
  return 7 * octave + index;
}

export function samePosition(a: Position, b: Position) {
  return a.fret === b.fret && a.string === b.string;
}

export const positionText = (p: Position) =>
  p.string + '-я струна, ' + (p.fret ? p.fret + '-й лад' : 'открытая');

// B♯3 and C4 refer to the same pitch. Use the octave of the unaltered
// staff letter, including across the B/C boundary, for the written label.
export function writtenOctave(p: Position, name: string) {
  const index = letters.indexOf(name[0]);
  const alteration = (name.length - 1) * (name[1] === '♭' ? -1 : 1);
  if (!/^[A-G](?:♭+|♯+)?$/.test(name) || wrap(natural[index] + alteration) !== p.pitchClass)
    throw new RangeError('Написание не соответствует высоте');
  return Math.floor((p.midi - alteration) / 12) - 1;
}

export const writtenPitch = (p: Position, name: string) => name + writtenOctave(p, name);

export const windowAt = (fret: number) => Math.max(1, Math.min(MAX_FRET - 4, fret));
export function firstFret(shape: readonly (number | null)[]) {
  const pressed = shape.filter((v): v is number => !!v);
  return pressed.length ? windowAt(Math.min(...pressed)) : 1;
}
export const windowFor = (a: number, b: number) => windowAt(Math.min(a || b, b || a) || 1);
