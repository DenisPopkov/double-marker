import { bodyHit, bodyRow } from '../../../../src/music/body';
import { harmonic, intervalOf, tabPoint } from '../../../../src/music/partials';
import { annotated, type Stroke } from '../../../../src/academy/strokes';
import {
  note,
  standard,
  pitch,
  type Tone,
  type Beat,
  type Figure,
  type Clip,
  type Point,
} from '../../../../src/academy/model';
import { bar, clip } from '../../kit';

export type Score = {
  beats: Beat[];
  left?: (number | null)[];
  strokes?: (Stroke | null)[];
  tuning: number[];
  voices: Tone[];
  ticks: number;
  bpm: number;
  meter: string;
  accents: number[];
};
export const duration = (events: Tone[]) => events.reduce((a, t) => a + t[1], 0);
export const tableNote = (p: Point | Beat, tuning = standard) =>
  p[0]
    ? note(pitch(p[0], p[1], tuning) + intervalOf(p[3])) + ' (' + p[0] + '/' + tabPoint(p[1], p[3]) + ')'
    : 'пауза';
export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
export const rounded = (x: number, d = 1) => x.toFixed(d).replace('.', ',');
export const pitched = (s: Score) =>
  s.voices.flatMap(([notes, len, strength], event) =>
    notes.length && (strength ?? 1) > 0
      ? [{ event, m: notes[0], len, tick: duration(s.voices.slice(0, event)), b: s.beats[event] }]
      : [],
  );
export const tempoFor = (s: Score) => (s.meter === '6/8' ? 3 : s.meter.endsWith('/8') ? 1 : 2);
export function take(s: Score, label: string, part: Tone[] = s.voices, bpm = s.bpm, second?: Tone[]): Clip {
  return { ...clip(label, part, bpm, second), beat: tempoFor(s) };
}
export function notation(name: string, s: Score): Figure {
  const f = bar(name, s.beats, s.meter, s.accents, s.tuning);
  if (f.kind === 'bar' && s.left) f.left = s.left;
  if (f.kind === 'bar' && s.strokes) f.strokes = s.strokes;
  if (f.kind === 'bar' && s.voices.some((t) => t[3] === 'muted'))
    f.palm = s.voices.map((t) => t[3] === 'muted');
  return f;
}
// The first digit always denotes a string. 512:2 is the twelfth fret of V for two eighths.
// Durations are measured in eighths, ! accents the following note, _ palm mutes it.
// - is a rest, x a dead stroke. A row can name any tuning explicitly.
export function score(text: string, tempo: string, tuning = standard): Score {
  const [speed, signature] = tempo.split(' '),
    bpm = Number(speed);
  const beats: Beat[] = [],
    voices: Tone[] = [],
    accents: number[] = [];
  let tick = 0;
  const [notes, strokes, left, extra] = text.trim().split('/');
  if (extra !== undefined) throw Error(text);
  for (const token of notes.trim().split(/\s+/)) {
    const v = /^([!?]?)([_+SHPWD]|h[2-7]|)(?:([1-6])(\d{1,2})|([-xKTR]))(?::([.0-9]+))?$/.exec(token);
    if (!v) throw Error('Неизвестное обозначение ' + token + ' в ' + text);
    const [, accent, colour, s, f, silent, length] = v;
    const len = Number(length ?? 1),
      string = s ? +s : bodyHit(silent) ? bodyRow(silent) : silent === 'x' ? 6 : 0,
      fret = Number(f ?? 0);
    const n = string ? pitch(string, fret, tuning) + intervalOf(colour) : 0;
    if (fret > 24 || ![0.5, 1, 1.5, 2, 3, 4, 6, 8].includes(len) || (string && (n < 36 || n > 96)))
      throw Error('Нота вне диапазона ' + token);
    const b: Beat = [string, fret, len];
    if (silent === 'x') b.push('x');
    if (bodyHit(silent)) {
      if (colour || accent) throw Error('Перкуссия ' + token);
      b.push(silent);
    }
    if (['S', 'H', 'P', 'W', 'D'].includes(colour)) {
      if (silent || accent) throw Error('Сочетание с переходом ' + token);
      b.push(colour);
    }
    if (harmonic(colour)) {
      if (silent || accent) throw Error('Сочетание с флажолетом ' + token);
      b.push(colour);
    }
    beats.push(b);
    if (accent === '!' && string) accents.push(tick);
    voices.push([
      string ? [n] : [],
      len,
      silent === 'x' || bodyHit(silent) ? -1 : accent === '!' ? 1.33 : accent === '?' ? 0.42 : 0.86,
      bodyHit(silent)
        ? silent
        : harmonic(colour)
          ? colour
          : colour === '_'
            ? 'muted'
            : colour === '+'
              ? 'overdrive'
              : 'plain',
    ]);
    tick += len;
  }
  for (const [i, [s, f, , mark]] of beats.entries()) {
    if (mark === 'D') {
      voices[i][4] = { kind: 'release', to: voices[i][0][0] - 1 };
      continue;
    }
    if (mark === 'W') {
      voices[i][4] = { kind: 'vibrato', to: voices[i][0][0], swing: 0.22 };
      continue;
    }
    if (mark !== 'S' && mark !== 'H' && mark !== 'P') continue;
    const dest = beats[i + 1],
      target = voices[i + 1];
    if (
      !dest ||
      dest[0] !== s ||
      dest[1] === f ||
      dest[3] ||
      target[2] !== 0.86 ||
      target[3] !== 'plain' ||
      (mark === 'S' && (!f || !dest[1])) ||
      (mark === 'H' && f >= dest[1]) ||
      (mark === 'P' && f <= dest[1])
    )
      throw Error('Неподходящая цель ' + text);
    voices[i][4] = {
      kind: mark === 'S' ? 'glide' : mark === 'H' ? 'hammer' : 'pull',
      to: target[0][0],
      carry: true,
    };
  }
  const meter = signature ?? (tick % 2 ? tick + '/8' : tick / 2 + '/4'),
    [numerator, denominator] = meter.split('/').map(Number);
  if (!(bpm >= 44 && bpm <= 174) || (8 * numerator) / denominator !== tick || !Number.isInteger(tick))
    throw Error('Размер ' + tempo + ' ' + text + ' ' + tick);
  const result: Score = { bpm, voices, tuning, ticks: tick, meter, accents, beats };
  if (left !== undefined) {
    if (!/^[0-4]+$/.test(left) || beats.filter((b) => b[0]).length !== left.length)
      throw Error('Пальцы на грифе ' + text);
    let j = 0;
    result.left = beats.map(([s, f]) => {
      if (!s) return null;
      const n = Number(left[j++]);
      if (!!n !== !!f) throw Error('Открытая струна и прижим ' + text);
      return n;
    });
  }
  if (strokes)
    result.strokes = annotated(
      strokes,
      beats.map((b) => !!b[0]),
    );
  result.strokes?.forEach((t, i) => {
    if (t === 'T' || t === 'F') {
      if (!beats[i][1] || voices[i][3] !== 'plain') throw Error('Тэппинг требует прижатой ноты ' + text);
      voices[i][3] = 'tap';
    }
  });
  if (!pitched(result).length) throw Error('Отсутствуют ноты ' + text);
  return result;
}
export const swap = (key: string, options: string[]) => {
  let n = 0;
  for (let i = 0; i < key.length; i++) n = (n * 97 + key.charCodeAt(i)) % 10000019;
  return options[n % options.length];
};
export function options(a: number, max = 100, min = 0) {
  const other = [a - 1, a + 1, a - 2, a + 2, a + 3].filter((n) => n >= min && n <= max);
  return [a, ...other.slice(0, 2)].join('|');
}
export function soundPair(s: Score, one: number, two: number, n = 0): Tone[] {
  const l = Math.min(3, Math.max(1, s.ticks / 4));
  return n % 3 === 0
    ? [
        [[one], l, 1],
        [[two], l, 0.95],
      ]
    : n % 3 === 1
      ? [
          [[one], 1.5, 1],
          [[two], 1.5, 0.92],
          [[one], 1, 0.81],
        ]
      : [
          [[one], 1, 1],
          [[], 0.5],
          [[two], 2, 0.91],
        ];
}

export const eighths = (n: number) =>
  n === 0.5
    ? 'одну шестнадцатую'
    : !Number.isInteger(n)
      ? String(n).replace('.', ',') + ' восьмой'
      : n === 1
        ? 'одну восьмую'
        : n === 2
          ? 'две восьмые'
          : n === 3
            ? 'три восьмые'
            : n === 4
              ? 'четыре восьмые'
              : String(n) + ' восьмых';
// 11, 12, 13 and 14 follow the same rule as 5 even when there is a leading hundred.
export function quarterTempo(n: number) {
  const ending = n % 10,
    teen = n % 100 >= 11 && n % 100 <= 14;
  return (
    n +
    ' ' +
    (!teen && ending === 1 ? 'четверть' : !teen && ending > 1 && ending < 5 ? 'четверти' : 'четвертей') +
    ' в минуту'
  );
}
