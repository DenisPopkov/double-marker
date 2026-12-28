import { MAX_FRET, noteAt, type Position } from './guitar';
import { formula, spell, type Tone, windowAt, readRoot, cellFromQuery } from './theory';
import { scaleTones, scales } from './scales';
import { bar, type Meter } from './rhythm';

export function integer(input: string | null, low: number, high: number, fallback: number) {
  if (!input || !/^\d{1,10}$/.test(input)) return fallback;
  const n = Number(input);
  return n >= low && n <= high ? n : fallback;
}
export function oneOf<T extends string>(input: string | null, choices: readonly T[], fallback: T): T {
  return choices.find((item) => item === input) ?? fallback;
}

// Rebuild links from the controls themselves. Never forward referrers,
// arbitrary query parameters, a name or any other visitor-provided field.
export function practicePath(path: string, fields: Record<string, string | number | boolean | undefined>) {
  if (!/^\/(?:[a-z0-9-]+\/)+$/.test(path)) throw new RangeError('Ожидается адрес упражнения');
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined) params.set(key, typeof value === 'boolean' ? (value ? '1' : '0') : String(value));
  }
  const query = params.toString();
  return path + (query ? '?' + query : '');
}
export const cellCode = (p: Position) => p.string + '-' + p.fret;

export const chromaticDegrees = ['1', 'b2', '2', 'b3', '3', '4', '#4', '5', 'b6', '6', 'b7', '7'];
export const initialSteps = [0, 3, 5, 7, 10];
export function readSteps(input: string | null) {
  if (!input || !/^0(?:\.(?:[1-9]|1[01])){1,11}$/.test(input)) return initialSteps;
  const offsets = input.split('.').map(Number);
  return offsets.every((value, i) => i === 0 || value > offsets[i - 1]) ? offsets : initialSteps;
}
export function customTones(root: string, offsets: number[], down = false): Tone[] {
  if (
    offsets.length < 2 ||
    offsets.length > 12 ||
    offsets[0] !== 0 ||
    offsets.some((n, i) => !Number.isInteger(n) || n < 0 || n > 11 || (i > 0 && n <= offsets[i - 1]))
  )
    throw new RangeError('Нужна тоника и хотя бы одна другая ступень');
  const tones = offsets.map((n) => spell(root, chromaticDegrees[n]));
  return down ? [tones[0], ...tones.slice(1).reverse()] : tones;
}
export function readAtlas(params: URLSearchParams) {
  const root = readRoot(params.get('root'), 'A');
  const id = oneOf(params.get('scale'), [...scales.map((s) => s.id), 'custom'], 'minor');
  const offsets = readSteps(params.get('steps'));
  const first = windowAt(integer(params.get('position'), 1, MAX_FRET, 5));
  const down = params.get('direction') === 'down';
  const degrees = params.get('labels') === 'degrees';
  const raw = params.get('pick');
  const p =
    raw && /^[1-6]-(?:[0-9]|1[0-9]|2[012])$/.test(raw) ? cellFromQuery(raw, noteAt(6, first)) : undefined;
  const chosen = p && (p.fret === 0 || (p.fret >= first && p.fret <= first + 4)) ? p : undefined;
  return { root, id, offsets, first, down, degrees, chosen };
}

export function readPracticeBar(raw: string | null, meter: Meter) {
  if (!raw || raw.length > 250) return;
  const sequence = raw.split('.');
  if (sequence.length > 16) return;
  try {
    bar(sequence, meter);
    return sequence;
  } catch {
    return;
  }
}

export type GuitarScale = 'a-minor' | 'c-major';
export const variants = ['minor', 'harmonic', 'melodic', 'major'] as const;
export type Variant = (typeof variants)[number];
export function octavePath(scale: GuitarScale, id: Variant, closed: boolean, down: boolean) {
  const isMinor = scale === 'a-minor';
  if (isMinor === (id === 'major')) throw new RangeError('Проверьте выбранный лад');
  // The strings give an ergonomic route. Fret numbers are calculated from
  // concert pitch so the raised sixth and seventh retain their staff names.
  const strings = isMinor
    ? closed
      ? [6, 6, 6, 5, 5, 5, 4, 4]
      : [5, 5, 5, 4, 4, 4, 3, 3]
    : closed
      ? [6, 6, 5, 5, 5, 4, 4, 4]
      : [5, 4, 4, 4, 3, 3, 2, 2];
  const root = isMinor ? 'A' : 'C';
  const start = isMinor ? 45 : 48;
  const tones = scaleTones(root, id === 'melodic' && down ? 'minor' : id);
  const high = { ...tones[0], steps: 12, number: 8, degree: '8' };
  const route = [...tones, high].map((tone, i) => {
    const string = strings[i];
    const p = noteAt(string, start + tone.steps - noteAt(string, 0).midi);
    return { tone, p };
  });
  return down ? route.reverse() : route;
}

export const intervalsTable = ['1', 'b2', '2', 'b3', '3', '4', '#4', 'b5', '5', 'b6', '6', 'b7', '7', '8'];
export function intervalsFor(root: string) {
  return formula(root, intervalsTable.join(' '));
}

export type NoteMap = { point: Position; first: number; onlyOctave: boolean; flat: boolean; russian: boolean };
export function readNoteMap(params: URLSearchParams): NoteMap {
  const point = noteAt(integer(params.get('string'), 1, 6, 3), integer(params.get('fret'), 0, MAX_FRET, 2));
  const first = windowAt(integer(params.get('position'), 1, MAX_FRET, Math.max(1, point.fret - 2)));
  return {
    point,
    first,
    onlyOctave: params.get('match') === 'exact',
    flat: params.get('sign') === 'flat',
    russian: params.get('lang') === 'ru',
  };
}
export function mapPath({ point, first, onlyOctave, flat, russian }: NoteMap) {
  return practicePath('/notes/guitar-fretboard/', {
    string: point.string,
    fret: point.fret,
    position: first,
    match: onlyOctave ? 'exact' : 'all',
    lang: russian ? 'ru' : 'latin',
    sign: flat ? 'flat' : 'sharp',
  });
}
