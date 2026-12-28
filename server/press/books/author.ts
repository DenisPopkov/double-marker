import {
  note,
  pitch,
  standard,
  tones,
  type Clip,
  type Figure,
  type Point,
  type Tone,
} from '../../../src/academy/model';
import {
  clip,
  grips,
  notes,
  soundtrack,
  task,
  unit,
  type Exercise,
  type Leaf,
  type Unit,
  type Work,
} from '../kit';
export * from '../kit';
export type { Beat } from '../../../src/academy/model';
export { note, type Point, type Tone, type Clip, type Figure };

// The strings in authoring files distinguish statements from answer keys.
// Neither the answer order nor the manuscripts are bundled into the public site.
export function q(data: string, ear?: Clip): Exercise {
  const [ask, correct, b, c, why, ...rest] = data.split('|');
  if (!ask || !correct || !b || !c || !why || rest.length) throw Error('Вопрос без разбора ' + data);
  return task(ask, [correct, b, c].join('|'), why, ear);
}
export function chapter(
  title: string,
  start: string,
  how: string,
  fig: Figure,
  example: string,
  play: string,
  first: string | Exercise,
  second: string | Exercise,
  audio: Clip[] = soundtrack(fig),
  ...sheets: Leaf[]
): Unit {
  const u = unit(
    title,
    start,
    how,
    fig,
    example,
    play,
    typeof first === 'string' ? q(first) : first,
    typeof second === 'string' ? q(second) : second,
    audio,
  );
  return { ...u, sheets };
}
export function add(u: Unit, ...sheets: Leaf[]): Unit {
  return { ...u, sheets: [...u.sheets, ...sheets] };
}
export function page(
  section: string,
  title: string,
  intro: string,
  figure: Figure,
  walkthrough: string,
  ask: string,
  answer: string,
  audio: Clip[] = soundtrack(figure),
  options: Partial<Leaf> = {},
): Leaf {
  return { section, title, intro, figure, walkthrough, ask, answer, audio, ...options };
}
export function volume(w: Work, ...units: Unit[]): Work {
  return { ...w, units: [...w.units, ...units] };
}
export function chart(name: string, cols: string[], rows: (number | string)[][]): Figure {
  if (rows.some((r) => r.length !== cols.length)) throw Error('Проверьте строки ' + name);
  return { kind: 'table', name, cols, rows: rows.map((r) => r.map(String)) };
}
export const times = <T>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i));
export const two = (n: number) => String(n).padStart(2, '0');
export const pc = (n: number) => ((n % 12) + 12) % 12;
export const label = (n: number, flats = false) => note(60 + pc(n), flats).slice(0, -1);
export const pos = ([s, f]: Point) => s + '/' + f;
export const tone = (p: Point, tuning = standard) => pitch(p[0], p[1], tuning);
export const sequence = (title: string, points: Point[], tuning = standard, duration = 2, bpm = 76) =>
  notes(
    title,
    points.map((p) => tone(p, tuning)),
    duration,
    bpm,
  );
export const line = (ns: number[], dur = 1): Tone[] => ns.map((n) => [n ? [n] : [], dur]);
export const arpeggio = (shape: string): Tone[] => [...line(tones(shape)), [tones(shape), 4]];
export const soundGrips = (fig: Figure) =>
  fig.kind === 'grips' ? fig.chords.map((c) => clip(c.name, arpeggio(c.shape))) : soundtrack(fig);
export function diagram(title: string, rows: [string, string][], flat = false) {
  return grips(
    title,
    ...rows.map(
      ([name, shape]) =>
        name +
        '|' +
        shape +
        '|' +
        tones(shape)
          .map((n) => label(n, flat))
          .join('–'),
    ),
  );
}
export const major = [0, 2, 4, 5, 7, 9, 11],
  minor = [0, 2, 3, 5, 7, 8, 10];
export const cycle = ['C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'D♭', 'A♭', 'E♭', 'B♭', 'F'];
const naturals: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const letters = Object.keys(naturals);
export function value(name: string) {
  if (!/^[A-G][♯♭]*$/.test(name)) throw Error('Неверное имя ноты ' + name);
  return pc(naturals[name[0]] + [...name.slice(1)].reduce((k, c) => k + (c === '♯' ? 1 : -1), 0));
}
export function spell(root: string, degree: number, offset: number) {
  const letter = letters[(letters.indexOf(root[0]) + degree - 1) % 7];
  const diff = pc(value(root) + offset - naturals[letter] + 6) - 6;
  if (Math.abs(diff) > 2) throw Error('Проверить ступень ' + root + ' ' + degree + ' ' + offset);
  return letter + (diff === 0 ? '' : (diff > 0 ? '♯' : '♭').repeat(Math.abs(diff)));
}
export const scale = (key: string, pattern: number[] = major) => pattern.map((d, i) => spell(key, i + 1, d));
export const scaleAt = (tonic: number, pattern: number[], i: number) =>
  tonic +
  pattern[((i % pattern.length) + pattern.length) % pattern.length] +
  Math.floor(i / pattern.length) * 12;
export const fretsFor = (n: number, low = 0, high = 12, tuning = standard): Point[] =>
  tuning.flatMap((base, i): Point[] => (n - base >= low && n - base <= high ? [[6 - i, n - base]] : []));
export function route(seq: number[], center = 5, tuning = standard, upper = 17) {
  return seq.map((n) => {
    const a = fretsFor(n, 0, upper, tuning).sort((a, b) => Math.abs(a[1] - center) - Math.abs(b[1] - center));
    if (!a.length) throw Error('Нет места для ' + note(n));
    return a[0];
  });
}
export function pitches(label: string, ns: number[], center = 5, tuning = standard) {
  const path = route(ns, center, tuning);
  return chart(
    label,
    ['Звук', ...ns.map((_n, i) => String(i + 1))],
    [
      ['Высота', ...ns.map((n) => note(n))],
      ['Струна', ...path.map((p) => p[0])],
      ['Лад', ...path.map((p) => p[1])],
    ],
  );
}
export function dyad(name: string, bottom: number, top: number) {
  return clip(name, [
    [[bottom], 2],
    [[top], 2],
    [[bottom, top], 4],
  ]);
}
export function chords(name: string, seq: number[][], duration = 4, bpm = 72) {
  return clip(
    name,
    seq.map((ns) => [ns, duration]),
    bpm,
  );
}
export function drone(title: string, base: number, seq: number[], d = 1, bpm = 72) {
  const pitches = seq.map((n): Tone => [n ? [n] : [], d]);
  return clip(title, [[[base], seq.length * d, 0.84]], bpm, pitches);
}
export const words = (n: number, sg: string, paucal: string, plural: string) =>
  n +
  ' ' +
  (n % 100 >= 11 && n % 100 <= 14 ? plural : n % 10 === 1 ? sg : n % 10 >= 2 && n % 10 <= 4 ? paucal : plural);
