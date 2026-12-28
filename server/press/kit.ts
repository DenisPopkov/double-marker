import { bodyHit } from '../../src/music/body';
import { harmonic, intervalOf } from '../../src/music/partials';
import {
  standard,
  tones,
  pitch,
  type Figure,
  type Clip,
  type Point,
  type StudySheet,
  type Beat,
  type Tone,
} from '../../src/academy/model';
export type Exercise = {
  ask: string;
  correct: string;
  choices: string[];
  why: string;
  ear?: Clip;
  hints?: string[];
};
export type Leaf = StudySheet<Clip> & { hints?: { label: string; text: string }[] };
export type Unit = {
  sheets: Leaf[];
  title: string;
  prose: string[];
  figure: Figure;
  example: string;
  tryIt: string;
  audio: Clip[];
  tasks: Exercise[];
};
export type Work = {
  id: string;
  question: string;
  goal: string;
  requires: string;
  series: string;
  tool: string;
  units: Unit[];
};
export const map = (name: string, points: Point[], max = 12, tuning = standard): Figure => ({
  kind: 'map',
  name,
  points,
  tuning,
  max,
});
export const grips = (name: string, ...rows: string[]): Figure => ({
  kind: 'grips',
  name,
  chords: rows.map((row) => {
    const [name, shape, tones] = row.split('|');
    return { name, shape, tones };
  }),
});
export const bar = (
  name: string,
  beats: Beat[],
  meter = '4/4',
  accents = [0, 4],
  tuning = standard,
): Figure => ({ kind: 'bar', name, beats, meter, accents, tuning });
export const wheel = (name: string, from: number, to: number): Figure => ({
  kind: 'wheel',
  name,
  from,
  to,
  keys: ['C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'D♭', 'A♭', 'E♭', 'B♭', 'F'],
});
export const table = (name: string, cols: string, ...data: string[]): Figure => ({
  kind: 'table',
  name,
  cols: cols.split('|'),
  rows: data.map((row) => row.split('|')),
});
export const clip = (label: string, events: Tone[], bpm = 76, second?: Tone[]): Clip => ({
  label,
  events,
  bpm,
  second,
});
export const notes = (label: string, ns: number[], length = 2, bpm = 76): Clip =>
  clip(
    label,
    ns.map((n) => [n ? [n] : [], length]),
    bpm,
  );
export const shapes = (label: string, ...shapes: string[]): Clip =>
  clip(
    label,
    shapes.map((s) => [tones(s), 4]),
  );
export function soundtrack(fig: Figure): Clip[] {
  switch (fig.kind) {
    case 'bar': {
      let pos = 0;
      const sequence = fig.beats.map(([s, f, d, m]): Tone => {
        const stressed = fig.accents.includes(pos);
        pos += d;
        if (bodyHit(m)) return [[pitch(s, f, fig.tuning)], d, -1, m];
        if (harmonic(m)) return [[pitch(s, f, fig.tuning) + intervalOf(m)], d, stressed ? 1.3 : 0.75, m];
        return [s ? [pitch(s, f, fig.tuning)] : [], d, m === 'x' ? -1 : stressed ? 1.3 : 0.75];
      });
      return [clip('Сыграть такт', sequence, 72)];
    }
    case 'grips':
      return fig.chords.map((x) => shapes(x.name, x.shape));
    case 'map':
      return [
        notes(
          'По порядку',
          fig.points.map(([s, f]) => pitch(s, f, fig.tuning)),
        ),
      ];
    default:
      return [];
  }
}
export function task(ask: string, options: string, why: string, ear?: Clip, hints?: string[]): Exercise {
  const choices = options.split('|');
  if (choices.length !== 3 || new Set(choices).size !== 3 || !choices.every((x) => !!x))
    throw Error('Проверить варианты ' + ask);
  return { ask, correct: choices[0], choices, why, ear, hints };
}
export function unit(
  title: string,
  intro: string,
  detail: string,
  figure: Figure,
  example: string,
  tryIt: string,
  first: Exercise,
  second: Exercise,
  audio = soundtrack(figure),
): Unit {
  return { sheets: [], title, prose: [intro, detail], figure, example, tryIt, tasks: [first, second], audio };
}
export function work(
  id: string,
  series: string,
  question: string,
  goal: string,
  requires: string,
  tool: string,
  ...units: Unit[]
): Work {
  if (units.length < 4) throw Error('Разделы ' + id);
  return { id, series, question, goal, requires, tool, units };
}
export { standard, tones, pitch };
