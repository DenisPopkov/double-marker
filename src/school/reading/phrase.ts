import { pitch, standard, type Figure, type Point, type Beat } from '../../academy/model';
import { phraseBuffer, type Attack } from '../../music/sequence';
import { randomFrom } from '../../score/studies';

export type Bar = Extract<Figure, { kind: 'bar' }>;
export const meters = ['4/4', '3/4', '6/8', '7/8'] as const;
export type Meter = (typeof meters)[number];
export const levels = ['Опоры', 'Шаги и скачки', 'Знаки и ритм'];
// Durations in eighths. Negative values mean silence.
const simple = [
  [[2, 2], [4]],
  [
    [1, 1, 2],
    [2, 1, 1],
    [-2, 2],
    [2, 2],
    [1, 1, 1, 1],
  ],
  [
    [1, 2, 1],
    [3, 1],
    [-1, 1, 2],
    [1.5, 0.5, 2],
    [1, 1, 1, 1],
    [2, 0.5, 0.5, 0.5, 0.5],
  ],
];
const quarter = [[[2]], [[1, 1], [2]], [[-1, 1], [1.5, 0.5], [0.5, 0.5, 0.5, 0.5], [2]]];
const compound = [
  [[3], [2, 1]],
  [
    [1, 1, 1],
    [1, 2],
    [2, 1],
    [-1, 2],
  ],
  [
    [-1, 1, 1],
    [1.5, 0.5, 1],
    [1, 2],
    [2, 1],
    [1, 1, 1],
    [0.5, 0.5, 1, 1],
  ],
];
const collection = [
  [55, 57, 59, 60, 62, 64],
  [48, 50, 52, 53, 55, 57, 59, 60, 62, 64, 65, 67],
  [43, 45, 47, 48, 50, 52, 53, 54, 55, 57, 59, 60, 61, 62, 64, 65, 66, 67],
];
export function makeReading(id: number, level: number, meter: Meter, bars = 4): Bar[] {
  const pick = randomFrom(id);
  const notes = collection[level];
  const motif = () => {
    let pattern: number[];
    do {
      pattern =
        meter === '7/8'
          ? [...pick(quarter[level]), ...pick(quarter[level]), ...pick(compound[level])]
          : meter === '6/8'
            ? [...pick(compound[level]), ...pick(compound[level])]
            : [...pick(simple[level]), ...(meter === '4/4' ? pick(simple[level]) : pick(quarter[level]))];
    } while (!pattern.some((n) => n > 0));
    return pattern;
  };
  const start = pick([55, 60, 62]);
  let previous = start;
  return Array.from({ length: bars }, (_, j) => {
    const rhythm = motif();
    const beats: Beat[] = rhythm.map((d, i) => {
      if (d < 0) return [0, 0, -d];
      const next = !j && !i ? start : pick(notes.filter((n) => Math.abs(n - previous) <= [3, 5, 7][level]));
      previous = next;
      const [s, f] = position(next);
      return [s, f, d];
    });
    const first = beats.find(([s]) => s);
    const accents = meter === '7/8' ? [0, 2, 4] : meter === '6/8' ? [0, 3] : [0];
    if (!first || beats.reduce((k, v) => k + v[2], 0) !== (meter === '4/4' ? 8 : meter === '7/8' ? 7 : 6))
      throw Error('Ритм такта');
    return { kind: 'bar', meter, beats, accents, tuning: standard, name: 'Такт ' + (j + 1) };
  });
}
function position(n: number): Point {
  for (let s = 1; s <= 6; s++) if (pitch(s, 0) <= n) return [s, n - pitch(s, 0)];
  throw Error('Вне строя');
}
export function beatsIn(bar: Bar) {
  return bar.meter === '7/8' ? 7 : bar.meter === '6/8' ? 2 : bar.meter === '3/4' ? 3 : 4;
}
export function locate(row: Bar[], bpm: number, ms: number) {
  // Ignore rounding noise when converting a precise downbeat to milliseconds and back.
  const beat = (ms * bpm) / 60000 + 1e-9,
    meter = beatsIn(row[0]),
    index = Math.floor(beat / meter) - 1;
  const bar = row[index];
  const inside = beat % meter;
  let left = inside * (meter === 2 ? 3 : meter === 7 ? 1 : 2);
  const event =
    bar?.beats.findIndex(([, , d]) => {
      left -= d;
      return left < 0;
    }) ?? -1;
  return { index, event, mark: Math.floor(inside) + 1 };
}
export function practiceAudio(row: Bar[], bpm: number, rate: number, withNotes: boolean) {
  const bar = beatsIn(row[0]),
    step = 60 / bpm,
    cell = step / (bar === 2 ? 3 : bar === 7 ? 1 : 2);
  const clicks: Attack[] = Array.from({ length: (row.length + 1) * bar }, (_, j) => ({
    start: step * j,
    length: 0.075,
    notes: [j % bar === 0 ? 88 : bar === 7 && [2, 4].includes(j % bar) ? 85 : 81],
    level: j < bar ? 0.6 : withNotes ? 0.15 : 0.37,
    colour: 'muted',
  }));
  if (withNotes)
    row.forEach((b, i) => {
      let at = 0;
      for (const [s, f, d] of b.beats) {
        if (s)
          clicks.push({
            start: (i + 1) * bar * step + at * cell,
            length: d * cell * 0.92,
            notes: [pitch(s, f)],
            level: 0.9,
          });
        at += d;
      }
    });
  return phraseBuffer(clicks, (row.length + 1) * bar * step, rate);
}
