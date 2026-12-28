import { formatPitchClass, readPitchClass, MAX_FRET, noteAt, type Accidental } from './guitar';
import { scaleTones } from './scales';
import { wrap, readRoot, russian, type Tone } from './theory';
import { transposeCapo, capoFret } from './capo';
import { voicings, chordType, analyzeShape, chordTypes } from './chords';
import { integer, oneOf, practicePath } from './practice';

const majors = ['C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'D♭', 'A♭', 'E♭', 'B♭', 'F'];
export const circleKeys = [...majors, 'G♭'];
const order = ['F', 'C', 'G', 'D', 'A', 'E', 'B'];
export const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

export function chordTarget(root: Tone, type: string) {
  const note = readPitchClass(root.note) === undefined ? formatPitchClass(root.pc) : root.note;
  return {
    href: practicePath('/tools/chord-builder/', { root: note, type }),
    label: note + chordType(type).suffix,
  };
}
export function degreeChords(notes: Tone[]) {
  if (notes.length !== 7 || !notes.every((n, i) => n.number === i + 1 && n.pc === wrap(notes[0].pc + n.steps)))
    throw new RangeError('Нужны семь последовательных ступеней');
  return notes.map((root, i) => {
    const tones = [root, notes[(i + 2) % 7], notes[(i + 4) % 7]];
    const offsets = tones.map((t) => wrap(t.pc - root.pc));
    const id = (
      { '0,3,6': 'dim', '0,3,7': 'minor', '0,4,7': 'major', '0,4,8': 'aug' } as Record<string, string>
    )[offsets.join(',')];
    if (!id) throw new RangeError('Необычное трезвучие, проверьте ступени');
    const chord = chordType(id);
    const label = roman[i];
    return {
      root,
      tones,
      id,
      label,
      name: root.note + chord.suffix,
      target: chordTarget(root, id),
      pitches: offsets.map((delta) => 48 + root.pc + delta),
    };
  });
}
export function keyDetails(major: string, minor = false) {
  if (!circleKeys.includes(major)) throw new RangeError('Тональности нет на круге');
  const index = major === 'G♭' ? 6 : majors.indexOf(major);
  const signed = index > 6 || major === 'G♭' ? index - 12 : index;
  const signs = (signed < 0 ? [...order].reverse() : order)
    .slice(0, Math.abs(signed))
    .map((n) => n + (signed < 0 ? '♭' : '♯'));
  const majorScale = scaleTones(major, 'major');
  const relative = majorScale[5].note;
  const root = minor ? relative : major;
  const tones = minor ? scaleTones(relative, 'minor') : majorScale;
  const chords = degreeChords(tones);
  return {
    index,
    major,
    relative,
    root,
    tones,
    signs,
    signed,
    chords,
    minor,
    title: russian(root) + ' ' + (minor ? 'минор' : 'мажор'),
    left: majors[wrap(index - 1, 12)],
    right: majors[wrap(index + 1, 12)],
    scale: practicePath('/tools/scales/', { root, scale: minor ? 'minor' : 'major', labels: 'degrees' }),
  };
}
export function circle(flat: boolean) {
  return majors.map((name, i) => {
    const major = flat && i === 6 ? 'G♭' : name;
    const relative = scaleTones(major, 'major')[5].note;
    return { major, relative, index: i };
  });
}

export const modes = ['sound', 'shape', 'fret'] as const;
export type CapoSettings = {
  mode: (typeof modes)[number];
  root: string;
  target: string;
  type: string;
  fret: number;
  spelling: Accidental;
};
export function capoSettings(params: URLSearchParams): CapoSettings {
  return {
    mode: oneOf(params.get('mode'), modes, 'sound'),
    root: readRoot(params.get('root'), 'G'),
    target: readRoot(params.get('target'), 'A'),
    type: oneOf(
      params.get('type'),
      chordTypes.map((t) => t.id),
      'major',
    ),
    fret: integer(params.get('fret'), 0, 12, 2),
    spelling: params.get('sign') === 'flat' ? 'flat' : 'sharp',
  };
}
export function capoResult({ mode, root, target, type, fret, spelling }: CapoSettings) {
  const place = mode === 'fret' ? capoFret(root, target) : fret;
  const shape = mode === 'shape' ? transposeCapo(target, place, true, spelling) : root;
  const sound = mode === 'sound' ? transposeCapo(shape, place, false, spelling) : target;
  const suffix = chordType(type).suffix;
  const options = voicings(shape, type).filter(
    (v) => v.bass.number === 1 && v.shape.every((f) => f === null || f + place <= MAX_FRET),
  );
  const first = options.find((v) => v.open && v.shape.every((f) => f === null || f <= 4)) ?? options[0];
  const positions = first ? analyzeShape(first.shape).sounds : [];
  const raised = positions.map((p) => noteAt(p.string, p.fret + place));
  const table = Array.from({ length: 13 }, (_, n) => ({
    fret: n,
    form: mode === 'shape' ? transposeCapo(target, n, true, spelling) : shape,
    sound: mode === 'shape' ? sound : transposeCapo(shape, n, false, spelling),
  }));
  return { shape, sound, place, suffix, first, positions, raised, table };
}
