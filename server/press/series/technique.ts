import {
  bar,
  clip,
  page,
  section,
  standard,
  table,
  task,
  unit,
  type Beat,
  type Clip,
  type Exercise,
  type Figure,
  type Leaf,
  type Tone,
} from './author';
import { note } from '../../../src/academy/model';

export type Example = { figure: Figure; audio: Clip[] };
export function chart(name: string, columns: string, ...rows: string[]): Example {
  const figure = table(name, columns, ...rows);
  return { figure, audio: [] };
}
export function hear(example: Example, ...audio: Clip[]): Example {
  return { figure: example.figure, audio };
}

/** Alternative tunings cannot use the standard-tuning grip renderer. Every
 * chord is printed in bass-string order and sounds from that same tuning. */
export function voicings(name: string, tuning: number[], ...rows: [string, string][]): Example {
  const events: Tone[] = [];
  const lines = rows.map(([label, shape]) => {
    const positions = shape.includes('-') ? shape.split('-') : [...shape];
    if (positions.length !== tuning.length) throw Error('Число струн ' + shape);
    const midi = positions.flatMap((f, i) => {
      if (f === 'x') return [];
      if (!/^(?:[0-9]|1[0-9]|2[0-4])$/.test(f)) throw Error('Лад ' + shape);
      return [tuning[i] + Number(f)];
    });
    if (midi.length < 2) throw Error('Недостаточно нот ' + shape);
    events.push([midi, 4]);
    return [label, positions.join(' '), midi.map((n) => note(n).slice(0, -1)).join(' ')].join('|');
  });
  return hear(chart(name, 'Форма|Лады от баса|Ноты', ...lines), clip(name, events, 60));
}

/**
 * Exercises are authored in string/fret coordinates. The table, concert pitch
 * and audio share a single parse. After 3/5, a bare 7 means 3/7. A colon gives
 * duration in eighth notes, ! is an accent. h, p, b, r and v carry the
 * destination fret on the same string (v may have a fractional width).
 */
type Event = { beat: Beat; tone: Tone; place: string; name: string; accent: boolean };
const moves = {
  h: 'hammer',
  p: 'pull',
  b: 'bend',
  r: 'release',
  v: 'vibrato',
  s: 'slide',
  g: 'glide',
} as const;
export function read(text: string, tuning: number[] = standard): Event[] {
  let string = 0;
  return text
    .trim()
    .split(/\s+/)
    .map((raw) => {
      const m = raw.match(
        /^(!?)(?:(\d)\/)?(\d+|x|-)(?:([hpbrvsg])(\d+(?:\.\d+)?))?(?::(\d*\.?\d+)(?:\/(\d+))?)?$/,
      );
      if (!m) throw Error('Запись приёма ' + raw);
      const [, mark, s, f, motion, target, d = '1', divisor = '1'] = m;
      const length = Number(d) / Number(divisor);
      if (!(length > 0 && Number.isFinite(length))) throw Error('Длительность ' + raw);
      if (f === '-')
        return { beat: [0, 0, length], tone: [[], length], place: 'Пауза', name: '—', accent: false };
      if (s) string = Number(s);
      const root = tuning[tuning.length - string];
      if (root === undefined || Number(f) > 24 || Number(target) > 24)
        throw Error('Позиция ' + raw + ' в ' + text);
      const ghost = f === 'x';
      const fret = ghost ? 0 : Number(f);
      const midi = root + fret;
      const accent = mark === '!';
      const gesture = motion
        ? { kind: moves[motion as keyof typeof moves], to: root + Number(target) }
        : undefined;
      if (
        gesture &&
        ((gesture.kind === 'pull' && gesture.to >= midi) ||
          (!['pull', 'slide', 'glide'].includes(gesture.kind) && gesture.to <= midi))
      )
        throw Error('Направление ' + raw);
      const tone: Tone = [[midi], length, ghost ? -1 : accent ? 1.28 : 0.78];
      if (gesture) tone.push('plain', gesture);
      return {
        beat: ghost ? [string, fret, length, 'x'] : [string, fret, length],
        tone,
        place: string + '/' + f + (motion ? motion + target : ''),
        name: ghost ? 'Щелчок' : note(midi),
        accent,
      };
    });
}

export function take(name: string, notation: string, bpm = 66, tuning = standard, other?: string): Clip {
  const main = read(notation, tuning).map((x) => x.tone);
  return clip(name, main, bpm, other ? read(other, tuning).map((x) => x.tone) : undefined);
}
export function tab(name: string, notation: string, bpm = 66, tuning = standard, meter = '4/4'): Example {
  if (tuning.length !== 6) throw Error('У табулатуры шесть линий');
  const data = read(notation, tuning);
  let t = 0;
  const accents: number[] = [];
  const beats = data.map((e) => {
    if (e.tone[4]) throw Error('Для приёма нужна таблица ' + name);
    if (e.accent) accents.push(t);
    t += e.tone[1];
    return e.beat;
  });
  const [n, d] = meter.split('/').map(Number);
  if (t !== (8 * n) / d) throw Error(name + ' · длина ' + t + ' · ' + notation);
  return {
    figure: bar(name, beats, meter, accents, tuning),
    audio: [
      clip(
        name,
        data.map((e) => e.tone),
        bpm,
      ),
    ],
  };
}

/** Each column in the written route is derived from the real tuning.
 * It also works for the four-, seven- and eight-string instruments. */
export function route(name: string, tuning: number[], bpm: number, ...groups: [string, string][]): Example {
  const all: Tone[] = [];
  const rows = groups.map(([label, code]) => {
    const steps = read(code, tuning);
    all.push(...steps.map((e) => e.tone));
    return [label, steps.map((e) => e.place).join('  '), steps.map((e) => e.name).join('  ')].join('|');
  });
  return hear(chart(name, 'Счёт|Струна/лад|Звук', ...rows), clip(name, all, bpm));
}
export function sheet(
  sectionName: string,
  title: string,
  intro: string,
  example: Example,
  guide: string,
  ask: string,
  answer: string,
): Leaf {
  if (title.length > 51) throw Error('Заголовок листа ' + title);
  return page(sectionName, title, intro, example.figure, guide, ask, answer, example.audio);
}
export function question(text: string, ear?: Clip): Exercise {
  const [ask, right, a, b, why, ...rest] = text.split('|');
  if (rest.length || !why) throw Error(text);
  return task(ask, [right, a, b].join('|'), why, ear);
}
export function chapter(
  title: string,
  idea: string,
  detail: string,
  example: Example,
  explain: string,
  practice: string,
  q1: string | Exercise,
  q2: string | Exercise,
  ...sheets: [Leaf, Leaf, Leaf, Leaf]
) {
  if (title.length > 43) throw Error('Заголовок главы ' + title);
  const parse = (s: string | Exercise) => (typeof s === 'string' ? question(s) : s);
  return section(
    unit(title, idea, detail, example.figure, explain, practice, parse(q1), parse(q2), example.audio),
    ...sheets,
  );
}
