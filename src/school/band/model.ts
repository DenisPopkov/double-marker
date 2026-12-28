import { beats, chordCode, chords, mod, parseBar, type Piece, type Genre } from './spec';
import { standard, note } from '../../academy/model';
import { fingerings } from '../harmony/fingering';
import type { Score, Slot } from '../practice/model';

export type Title = Pick<Piece, 'id' | 'title' | 'style' | 'meter' | 'key' | 'bpm' | 'swing'> & {
  size: number;
  grade:number;
};
export const grades=['Спокойный старт','Уверенный ритм','Сложная форма'];
export function pieceGrade(p:Piece){
 return p.arrangement?.grade??(p.style==='prog'||p.bpm>115?2:p.bpm>85||['funk','jazz','metal','bossa'].includes(p.style)?1:0)
}
export const styles: Record<Genre, string> = {
  acoustic: 'Акустика',
  folk: 'Фолк',
  bossa: 'Босанова',
  waltz: 'Вальс',
  blues: 'Блюз',
  jazz: 'Джаз',
  funk: 'Фанк',
  soul: 'Соул',
  rock: 'Рок',
  metal: 'Метал',
  prog: 'Прогрессив',
  neo: 'Неоклассика',
};
export const levels = ['Опоры', 'Ритм-гитара', 'Тема', 'Соло'];
export const sharp = 'C C♯ D D♯ E F F♯ G G♯ A A♯ B'.split(' ');
const flat = 'C D♭ D E♭ E F G♭ G A♭ A B♭ B'.split(' ');
export function spelling(key: string, shift: number) {
  const { root, quality } = chordCode(key);
  const tonic = mod(root + shift);
  const names = [1, 3, 5, 8, 10].includes(mod(tonic + (quality === 'm' ? 3 : 0))) ? flat : sharp;
  return { tonic, names, name: names[tonic] + quality };
}
export function pulseGroups(meter: Piece['meter']) {
  if (meter === '7/8') return [0, 4, 8];
  if (meter === '5/4') return [0, 12];
  if (meter === '6/8') return [0, 6];
  return meter === '3/4' ? [0, 4, 8] : [0, 4, 8, 12];
}
export function pattern(style: Genre, meter: Piece['meter']) {
  if (meter === '7/8') return [0, 2, 4, 6, 8, 10, 12];
  if (meter === '5/4') return [0, 4, 8, 12, 14, 16, 18];
  if (meter === '6/8' && style === 'folk') return [0, 2, 4, 6, 8, 10];
  if (meter !== '4/4') return pulseGroups(meter);
  return {
    acoustic: [0, 4, 6, 10, 12, 14],
    bossa: [0, 3, 6, 10, 12],
    folk: [0, 2, 4, 8, 10, 14],
    waltz: [0, 4, 8, 12],
    blues: [0, 2, 4, 6, 8, 10, 12, 14],
    jazz: [0, 6, 10, 12],
    funk: [0, 3, 6, 7, 10, 13, 15],
    soul: [0, 4, 7, 10, 12],
    rock: [0, 4, 6, 10, 12],
    metal: [0, 2, 3, 4, 8, 10, 11, 12],
    prog: [0, 2, 4, 6, 8, 10, 12, 14],
    neo: [0, 2, 4, 6, 8, 10, 12, 14],
  }[style];
}
export function swingAt(step: number, swing = false) {
  if (!swing) return step;
  const left = step % 4;
  return step - left + (left <= 2 ? (left * 4) / 3 : 8 / 3 + ((left - 2) * 2) / 3);
}
type Finger = { note: number; string: number; fret: number };
export type Grip = { name: string; root: number; bass: number; notes: Finger[]; frets: (number | null)[] };
export function gripFor(text: string, delta: number, names: string[]): Grip {
  const code = chordCode(text),
    root = mod(code.root + delta);
  const classes = chords[code.quality].map((i) => mod(root + i));
  // Very wide ninth chords can omit the fifth while preserving the root,
  // third, seventh and ninth. Keep it in the original notation.
  const want = classes.length > 4 ? classes.filter((n) => n !== mod(root + 7)) : classes;
  const offset = mod(root - 4);
  const grip =
    code.quality === '5'
      ? {
          frets:
            offset < 5
              ? [offset, offset + 2, null, null, null, null]
              : [null, offset - 5, offset - 3, null, null, null],
        }
      : fingerings(want, root)[0];
  const notes = grip.frets.flatMap((fret, i) =>
    fret === null ? [] : [{ note: standard[i] + fret, string: 6 - i, fret }],
  );
  return { name: names[root] + code.quality, root, bass: root, notes, frets: grip.frets };
}
export function one(midi: number, around = 4, lastString = 3) {
  const options = standard.flatMap((open, i) =>
    midi - open >= 0 && midi - open <= 22 ? [{ note: midi, string: 6 - i, fret: midi - open }] : [],
  );
  const cost = (p: Finger) =>
    Math.abs(p.fret - around) * 0.9 + Math.abs(p.string - lastString) * 0.7 + p.fret * 0.12;
  const value = options.sort((a, b) => cost(a) - cost(b))[0];
  if (!value) throw Error('Нота за пределами грифа');
  return value;
}
export type BandScore = Score & {
  bars: { name: string; at: number; from: number; to: number; part: string; grip: Grip }[];
  level: number;
  keyName: string;
  shift: number;
  size: number;
  style: Genre;
  swing: boolean;
};
export function layout(piece: Piece, level: number, shift: number, override?: Grip[]): BandScore {
  const size = beats[piece.meter],
    cells: Slot[] = [],
    bars: BandScore['bars'] = [];
  const names = spelling(piece.key, shift);
  const labels = piece.form.flatMap(([part, n]) => Array<string>(n).fill(part));
  const grid = pattern(piece.style, piece.meter);
  let last = one(60);
  piece.chords.forEach((symbol, i) => {
    const grip = override?.[i] ?? gripFor(symbol, shift, names.names);
    const at = (i * size) / 2,
      start = cells.length;
    const time = (t: number) => at + swingAt(t, piece.swing) / 2;
    function add(step: number, end: number, notes: Finger[], hint: string) {
      const until = time(end);
      cells.push({
        at: time(step),
        until,
        label: notes.map((n) => note(n.note)).join(' + ') || '·',
        cue: 'Такт ' + (i + 1) + ' · ' + hint,
        attack: notes.map((h) => ({ ...h, lane: 0, end: until })),
      });
    }
    if (!level) {
      const root = 40 + mod(grip.root - 4);
      add(0, size, [one(root, 2, 6)], grip.name);
    } else if (level === 1) {
     const line=piece.arrangement?.rhythm[i]??grid;
     line.forEach((v,j)=>add(v,line[j+1]??size,grip.notes,grip.name));
    }
    else
      for (const event of parseBar((level === 2 ? piece.melody : piece.solo)[i], size)) {
        const notes: Finger[] = [];
        if (event.midi !== null) {
          last = one(event.midi + shift, Math.max(2, Math.min(10, last.fret)), last.string);
          notes.push(last);
        }
        add(event.step, event.step + event.d, notes, grip.name);
      }
    bars.push({ at, name: grip.name, from: start, to: cells.length - 1, part: labels[i], grip });
  });
  const duration = (size * bars.length) / 2;
  return {
    id: piece.id,
    title: piece.title,
    key: piece.id,
    code: piece.id,
    chapter: 1,
    unit: levels[level],
    demo: false,
    duet: false,
    bpm: piece.bpm,
    seconds: (duration * 30) / piece.bpm,
    capo: 0,
    strings: standard,
    cells,
    bars,
    duration,
    meter: piece.meter,
    kind: 'chart',
    fixedTone: false,
    level,
    keyName: names.name,
    size,
    style: piece.style,
    swing: !!piece.swing,
    shift,
  };
}
export type Groove = { kick: number[]; snare: number[]; hat: number[]; bass: number[]; accent: number[] };
export function groove(style: Genre, meter: Piece['meter']): Groove {
  const hat = Array.from({ length: beats[meter] / 2 }, (_, i) => 2 * i),
    accent = pulseGroups(meter);
  if (meter === '7/8') return { hat, accent, kick: [0, 6, 8, 12], snare: [4, 10], bass: [0, 4, 8, 12] };
  if (meter === '5/4') return { hat, accent, kick: [0, 8, 12, 18], snare: [4, 16], bass: [0, 8, 12, 16] };
  if (meter === '3/4') return { hat, accent, kick: [0], snare: [4, 8], bass: [0, 8] };
  if (meter === '6/8') return { hat, accent, kick: [0, 10], snare: [6], bass: [0, 6] };
  const patterns: Record<Genre, number[][]> = {
    acoustic: [
      [0, 8, 10],
      [4, 12],
      [0, 8],
    ],
    folk: [
      [0, 8],
      [4, 12],
      [0, 6, 8, 14],
    ],
    bossa: [
      [0, 6, 8, 14],
      [0, 3, 6, 10, 12],
      [0, 6, 8, 14],
    ],
    waltz: [
      [0, 8],
      [4, 12],
      [0, 8],
    ],
    blues: [
      [0, 8],
      [4, 12],
      [0, 4, 8, 12],
    ],
    jazz: [
      [0, 10],
      [6, 12],
      [0, 4, 8, 12],
    ],
    funk: [
      [0, 3, 7, 10, 15],
      [4, 9, 12],
      [0, 3, 6, 10, 14],
    ],
    soul: [
      [0, 7, 8, 14],
      [4, 12],
      [0, 7, 10, 12],
    ],
    rock: [
      [0, 6, 8, 10],
      [4, 12],
      [0, 4, 6, 8, 12],
    ],
    metal: [
      [0, 2, 3, 4, 8, 10, 11, 12],
      [4, 12],
      [0, 2, 3, 4, 8, 10, 11, 12],
    ],
    prog: [
      [0, 6, 12],
      [4, 10],
      [0, 6, 12],
    ],
    neo: [
      [0, 4, 8, 12],
      [4, 12],
      [0, 4, 8, 12],
    ],
  };
  const [kick, snare, bass] = patterns[style];
  return { kick, snare, bass, hat: style === 'funk' ? Array.from({ length: 16 }, (_, i) => i) : hat, accent };
}
