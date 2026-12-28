import {
  bar,
  clip,
  line,
  map,
  page,
  section,
  soundtrack,
  standard,
  table,
  task,
  unit,
  type Beat,
  type Clip,
  type Figure,
  type Leaf,
  type Tone,
} from './author';
import { diagram } from '../books/author';
type Example = { fig: Figure; audio: Clip[] };
type Mode = 'plain' | 'muted' | 'overdrive';

// Each tablature is the single source for the printed rhythm, pitch and accent track.
export function riff(
  title: string,
  tab: string,
  bpm = 72,
  accents = [0, 4],
  meter = '4/4',
  tuning = standard,
  colour: Mode = 'plain',
): Example {
  const fig = line(title, tab, meter, accents, tuning);
  return score(fig, bpm, colour);
}
function score(fig: Figure, bpm: number, colour: Mode): Example {
  const audio = soundtrack(fig);
  if (audio.length !== 1) throw Error('Нужен один нотный пример ' + fig.name);
  const [take] = audio;
  take.label = fig.name;
  take.bpm = bpm;
  if (colour !== 'plain') for (const e of take.events) if (e[2] !== -1) e[3] = colour;
  return { fig, audio };
}
export function positions(name: string, tab: string, bpm = 66, tuning = standard): Example {
  const points = tab.split(' ').map((t) => t.split('/').map(Number) as [number, number]);
  if (new Set(tab.split(' ')).size < points.length) throw Error('Точка нанесена дважды ' + name);
  return score(map(name, points, Math.max(6, ...points.map((p) => p[1])), tuning), bpm, 'plain');
}
export function grid(name: string, cols: string, ...rows: string[]): Example {
  return { fig: table(name, cols, ...rows), audio: [] };
}
// A chart can mix flat and sharp spellings, e.g. the seventh of F7 and the third of E7.
export function chords(
  title: string,
  forms: string,
  flats: boolean | string[] = false,
  bpm = 72,
  length = 4,
): Example {
  const rows = forms.split(' ').map((pair) => pair.split('=') as [string, string]);
  const fig = diagram(title, rows, flats === true);
  if (Array.isArray(flats) && fig.kind === 'grips') {
    const flatVersions = diagram(title, rows, true);
    if (flatVersions.kind === 'grips')
      for (const [i, chord] of fig.chords.entries())
        if (flats.includes(chord.name)) chord.tones = flatVersions.chords[i].tones;
  }
  const events = soundtrack(fig).flatMap((c) => c.events.map(([ns]): Tone => [ns, length]));
  return { fig, audio: [clip(title, events, bpm)] };
}
// A colon gives length in eighths. Fractions allow exact triplet subdivisions.
// Prefix ! marks an accent. Suffixes m and d select a muted or driven attack.
export function part(text: string): Tone[] {
  return text
    .trim()
    .split(/\s+/)
    .map((token) => {
      const match = token.match(
        /^(!?)(\d+(?:\+\d+)*|x|-)([md]?)(?::(\d+(?:\.\d+)?)(?:\/(\d+))?)?(?:~(hammer|pull|slide|glide|bend|release|vibrato)(\d+(?:\.\d+)?))?$/,
      );
      if (!match) throw Error('Проверьте звуки ' + token);
      const [, accent, keys, voice, num = '1', den = '1', motion, to] = match;
      const ns = keys === '-' ? [] : keys === 'x' ? [52] : keys.split('+').map(Number);
      return [
        ns,
        Number(num) / Number(den),
        keys === 'x' ? -1 : accent ? 1.23 : 0.83,
        voice === 'm' ? 'muted' : voice === 'd' ? 'overdrive' : 'plain',
        motion ? { kind: motion as NonNullable<Tone[4]>['kind'], to: Number(to) } : undefined,
      ];
    });
}
export function play(
  chart: Example,
  music: string,
  bpm = 72,
  second?: string,
  label = chart.fig.name,
): Example {
  return { fig: chart.fig, audio: [clip(label, part(music), bpm, second ? part(second) : undefined)] };
}
export function duet(chart: Example, bass: string): Example {
  if (chart.audio.length !== 1) throw Error(chart.fig.name);
  return { fig: chart.fig, audio: [{ ...chart.audio[0], second: part(bass) }] };
}
// Sixteenth-note grid in groups of four. A plain digit is the fret, x a ghost,
// a dot an empty slot. The row highlighted in print follows this same sequence.
export function six(
  name: string,
  groups: string,
  st = 6,
  bpm = 72,
  accents = [0, 4],
  tuning = standard,
  mode: Mode = 'plain',
): Example {
  const codes = groups.replaceAll(' ', '').split('');
  if (codes.length !== 16) throw Error('Нужно 16 клеток ' + name + ' ' + codes.length);
  const beats: Beat[] = codes.map((c) =>
    c === '.' ? [0, 0, 0.5] : c === 'x' ? [st, 0, 0.5, 'x'] : [st, parseInt(c, 16), 0.5],
  );
  return score(bar(name, beats, '4/4', accents, tuning), bpm, mode);
}
export function sheet(
  sectionName: string,
  title: string,
  why: string,
  example: Example,
  method: string,
  ask: string,
  answer: string,
): Leaf {
  if (title.length > 51) throw Error('Название листа ' + title);
  return page(sectionName, title, why, example.fig, method, ask, answer, example.audio);
}
export function quiz(record: string, ear?: Example) {
  const [ask, right, b, c, why, ...more] = record.split('|');
  if (!why || more.length) throw Error('Проверить задание ' + ask);
  return task(ask, [right, b, c].join('|'), why, ear?.audio[0]);
}
export function lesson(
  title: string,
  idea: string,
  how: string,
  example: Example,
  caption: string,
  project: string,
  first: string | ReturnType<typeof quiz>,
  second: string | ReturnType<typeof quiz>,
  a: Leaf,
  b: Leaf,
  c: Leaf,
  d: Leaf,
) {
  if (title.length > 43) throw Error('Название главы ' + title);
  return section(
    unit(
      title,
      idea,
      how,
      example.fig,
      caption,
      project,
      typeof first === 'string' ? quiz(first) : first,
      typeof second === 'string' ? quiz(second) : second,
      example.audio,
    ),
    a,
    b,
    c,
    d,
  );
}
