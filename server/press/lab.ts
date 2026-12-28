import { bodyHit } from '../../src/music/body';
import { intervalOf } from '../../src/music/partials';
import { seconds, standard, tones, pitch, type Clip, type Figure, type Point } from '../../src/academy/model';
import { soundtrack, type Unit } from './kit';
import { p12 } from './voice';
import { variationFor } from './variants';
import type { Variation, Recording } from '../../src/academy/model';

export const audioCard = (c: Clip) => ({
  label: c.label,
  bpm: c.bpm,
  seconds: seconds(c),
  duet: !!c.second,
  durations: c.events.map((t) => t[1]),
});

// Match played sounds to the diagram. A second comparison track may have no
// matching fingering in this chapter. In that case leave the plate unmarked.
export function recording(clip: Clip, fig: Figure): Recording {
  const same = (a: number[], b: number[]) => a.length === b.length && a.every((n, i) => n === b[i]);
  let markers: number[] = [];
  if (fig.kind === 'bar') {
    if (
      fig.beats.length &&
      clip.events.length % fig.beats.length === 0 &&
      clip.events.every(([ns, d, strength], i) => {
        // A repeated measure revisits the same printed cells. A cross is an
        // unpitched strike and must not match an ordinary pitched note.
        const [s, f, duration, mark] = fig.beats[i % fig.beats.length];
        if (d !== duration) return false;
        if (bodyHit(mark)) return (strength ?? 0) < 0 && clip.events[i][3] === mark;
        if (mark === 'x') return (strength ?? 0) < 0 && ns.length === 1;
        return (strength ?? 0) >= 0 && same(ns, s ? [pitch(s, f, fig.tuning) + intervalOf(mark)] : []);
      })
    )
      markers = clip.events.map((_, i) => i % fig.beats.length);
  }
  if (fig.kind === 'grips') {
    const shapes = fig.chords.map((c) => tones(c.shape));
    markers = clip.events.map(([ns]) => shapes.findIndex((shape) => same(ns, shape)));
  }
  if (fig.kind === 'map') {
    const positions = fig.points.map(([s, f]) => pitch(s, f, fig.tuning));
    markers = clip.events.map(([ns], index) =>
      ns.length === 1 ? (positions[index] === ns[0] ? index : positions.indexOf(ns[0])) : -1,
    );
  }
  if (
    fig.kind === 'bar' &&
    fig.meter === '6/8' &&
    clip.events.length === 6 &&
    markers.length === 6 &&
    clip.events.every(([ns, d]) => d === 1 && ns.length === 1)
  ) {
    const accents = clip.events.flatMap(([, , strength], i) => ((strength ?? 0) > 1 ? [i] : []));
    if (same(accents, [0, 3]) || same(accents, [0, 2, 4]))
      return {
        ...audioCard(clip),
        markers,
        grouping: { meter: accents.length === 2 ? '6/8' : '3/4', accents },
      };
  }
  return { ...audioCard(clip), markers };
}

// A single 6/8 score is not a choice between two recordings.
export function comparison(clips: Clip[], figure: Figure) {
  const tracks = clips.map((c) => recording(c, figure));
  const pulse =
    tracks.length === 2 &&
    tracks.every((c) => c.grouping) &&
    tracks[0]?.grouping?.meter !== tracks[1]?.grouping?.meter;
  return pulse ? tracks : tracks.map(({ grouping: _, ...card }) => card);
}

export function sessionExample(
  id: string,
  n: number,
  u: Unit,
):
  { figure: Figure; audio: Clip[]; formulas?: string[]; reference?: Point; variation?: Variation } | undefined {
  const exercise = variationFor(id, n, u);
  if (exercise) return exercise;
  if (id === 'p01' && n <= 4) {
    if (n === 1) {
      const figure: Figure = {
        kind: 'map',
        name: 'Открытые струны · слушайте от шестой к первой',
        points: [
          [6, 0],
          [5, 0],
          [4, 0],
          [3, 0],
          [2, 0],
          [1, 0],
        ],
        max: 5,
        tuning: standard,
      };
      return { figure, audio: soundtrack(figure) };
    }
    if (n === 2 && u.figure.kind === 'map') return { figure: u.figure, audio: soundtrack(u.figure) };
    const figure: Figure = {
      kind: 'map',
      name: 'Найдите ту же высоту на другой струне',
      points:
        n === 4
          ? [
              [3, 7],
              [4, 12],
              [2, 3],
            ]
          : [
              [6, 5],
              [5, 0],
              [3, 2],
            ],
      max: 12,
      tuning: standard,
    };
    return { figure, reference: n === 4 ? [3, 7] : [3, 2], audio: soundtrack(figure) };
  }
  if (id === 'p02' && n === 4 && u.figure.kind === 'bar') {
    const [first, second, ...rest] = u.figure.beats;
    const figure: Figure = {
      ...u.figure,
      name: 'Четыре шестнадцатые вместо пары восьмых',
      beats: [
        [first[0], first[1], 0.5],
        [first[0], first[1], 0.5],
        [second[0], second[1], 0.5],
        [second[0], second[1], 0.5],
        ...rest,
      ],
    };
    return { figure, audio: soundtrack(figure) };
  }
  if (id === 'p05' && n >= 3 && n <= 4) {
    const points: Point[] =
      n === 3
        ? [
            [6, 0],
            [6, 3],
            [6, 5],
          ]
        : [
            [3, 0],
            [2, 0],
            [1, 0],
          ];
    const figure: Figure = { kind: 'map', name: 'Сохраните звучание фразы', tuning: standard, points, max: 8 };
    return { figure, audio: soundtrack(figure) };
  }
  if (id === 'p12' && n === 4) {
    const figure: Figure = {
      kind: 'grips',
      name: 'Перенос на до · отпустите вторую струну',
      chords: [
        { name: 'C', shape: 'x32010', tones: 'C–E–G–C–E' },
        ...(u.figure.kind === 'grips' ? u.figure.chords : []),
      ],
    };
    return {
      figure,
      audio: soundtrack(figure),
      formulas: ['1 · 3 · 5', '1 · 3 · 5 · 7', '1 · ♭3 · 5', '1 · 2 · 5'],
    };
  }
  if (id === 'p12' && n <= 4) {
    const chords = p12.units
      .slice(0, 3)
      .flatMap((c) => (c.figure.kind === 'grips' ? c.figure.chords : []))
      .filter((_, j) => j !== 3);
    const figure: Figure = { kind: 'grips', name: 'Меняйте один голос', chords };
    return {
      figure,
      audio: soundtrack(figure),
      formulas: ['1 · 3 · 5', '1 · 3 · 5 · 7', '1 · 3 · ♭7 (без квинты)', '1 · 3 · 5 · 9', '1 · 2 · 5'],
    };
  }
  if (u.figure.kind === 'grips' || u.figure.kind === 'map')
    return { figure: u.figure, audio: soundtrack(u.figure) };
}
