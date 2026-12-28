import { bodyNames, bodyHit } from '../music/body';
import { harmonic, intervalOf, partialNames, explainTouch } from '../music/partials';
import { strokes, type Stroke } from '../academy/strokes';
import { standard, dropD, dadgad, note, pitch, type Point } from '../academy/model';
import type { Phrase } from '../performance/phrases';
export const scoreKey = 'dm.score.v1';
export const maxTracks = 8,
  maxBars = 128;
export const signatures = {
  '2/4': 8,
  '3/4': 12,
  '4/4': 16,
  '5/4': 20,
  '6/4': 24,
  '7/4': 28,
  '3/8': 6,
  '5/8': 10,
  '6/8': 12,
  '7/8': 14,
  '9/8': 18,
  '11/8': 22,
  '12/8': 24,
  '13/8': 26,
  '15/8': 30,
};
export const marks = {
  normal: 'Обычная нота',
  accent: 'Акцент >',
  soft: 'Тихий щипок · p',
  short: 'Стаккато ·',
  pm: 'Ладонь · PM',
  pmAccent: 'Ладонь с акцентом · PM >',
  ...partialNames,
  ...bodyNames,
  dead: 'Глухой удар ×',
  legato: 'Легато H/P',
  slide: 'Слайд /',
  glide: 'Слайд без щипка цели',
  bend: 'Бенд на тон',
  vibrato: 'Вибрато ~',
  dip: 'Рычаг · полтона вниз и обратно',
  ring: 'Оставить звучать',
};
export const tunings: Record<string, number[]> = {
  Стандарт: standard,
  'Drop D': dropD,
  DADGAD: dadgad,
  'Ми-бемоль': standard.map((x) => x - 1),
  'Open G': [38, 43, 50, 55, 59, 62],
  'Open D': [38, 45, 50, 54, 57, 62],
  'Drop C': [36, 43, 48, 53, 57, 62],
};
export const voices = {
  plain: 'Стальные струны',
  round: 'Мягкий звук',
  bright: 'Яркая атака',
  overdrive: 'Перегруз',
};
export type Signature = keyof typeof signatures;
export type Mark = keyof typeof marks;
export type Cell = {
  at: number;
  len: number;
  fingers: Point[];
  left?: Record<number, number>;
  stroke?: Stroke;
  fx: Mark;
};
export type Line = {
  name: string;
  tuning: number[];
  voice: keyof typeof voices;
  level: number;
  mute: boolean;
  bars: Cell[][];
};
export type Chart = { format: 'dm-score-1'; title: string; meter: Signature; tempo: number; tracks: Line[] };
export const units = [16, 12, 8, 6, 4, 3, 2, 1];
export const lengths = [
  'Целая',
  'Половинная с точкой',
  'Половинная',
  'Четверть с точкой',
  'Четверть',
  'Восьмая с точкой',
  'Восьмая',
  'Шестнадцатая',
];
export const array = (n: number) => Array.from({ length: n }, (_, i) => i);
export const size = (s: Chart) => signatures[s.meter];
export const bars = (s: Chart) => s.tracks[0].bars.length;
export const part = (name: string, num = 1, tuning = standard): Line => ({
  name,
  tuning: tuning.slice(),
  voice: 'plain',
  level: 80,
  mute: false,
  bars: array(num).map(() => []),
});
export function emptyScore(title = 'Новая пьеса', meter: Signature = '4/4', tempo = 82): Chart {
  return { format: 'dm-score-1', title, meter, tempo, tracks: [part('Гитара 1')] };
}
export function fromPhrase(p: Phrase, bpm = p.tempo): Chart {
  const c = emptyScore(p.title, '4/4', bpm);
  const t = c.tracks[0];
  t.bars = array(Math.ceil(p.beats / 4)).map(() => []);
  for (const a of p.aims) {
    const at = Math.round(a.at * 4) % 16;
    t.bars[Math.floor(a.at / 4)].push({
      at,
      len: Math.min(16 - at, Math.round(a.beats * 4)),
      fx: 'normal',
      fingers: a.frets.map(([s, f]) => [s, f]),
    });
  }
  return c;
}
export function sampleScore(): Chart {
  const s = emptyScore('Тёплое окно');
  const a = part('Тема', 4),
    b = part('Опора', 4);
  a.bars = [
    '10 13 12 10 23 20 - 33',
    '20 10 20 32 30 - 32 20',
    '21 13 10 21 20 30 - 23',
    '20 32 30 42 20 - - -',
  ].map((line) =>
    line
      .split(' ')
      .flatMap((str, i) =>
        str === '-'
          ? []
          : [
              {
                at: i * 2,
                len: i === 4 && line.endsWith('- - -') ? 8 : 2,
                fx: i === 0 ? ('accent' as const) : ('normal' as const),
                fingers: [[+str[0], +str.slice(1)] as Point],
              },
            ],
      ),
  );
  b.voice = 'round';
  b.level = 62;
  b.bars = ['022xxx', 'x242xx', 'x320xx', '022xxx'].map((shape) =>
    array(2).map((i) => ({
      at: i * 8,
      len: 8,
      fx: i === 1 ? 'pm' : 'normal',
      fingers: Array.from(shape).flatMap((x, k) => (x === 'x' ? [] : [[6 - k, +x] as Point])),
    })),
  );
  s.tracks = [a, b];
  return s;
}
function valid(n: unknown, lo: number, hi: number) {
  return typeof n === 'number' && Number.isInteger(n) && n >= lo && n <= hi;
}
function label(s: unknown) {
  return typeof s === 'string' && s.length <= 70 && !/[\u0000-\u001f\u007f]/.test(s);
}
export function safeScore(x: unknown): x is Chart {
  if (!x || typeof x !== 'object') return false;
  const s = x as Chart;
  if (
    s.format !== 'dm-score-1' ||
    !label(s.title) ||
    !valid(s.tempo, 36, 240) ||
    !Object.hasOwn(signatures, s.meter) ||
    !Array.isArray(s.tracks) ||
    !valid(s.tracks.length, 1, maxTracks) ||
    !Array.isArray(s.tracks[0]?.bars) ||
    !valid(bars(s), 1, maxBars)
  )
    return false;
  return s.tracks.every(
    (t) =>
      t &&
      label(t.name) &&
      Object.hasOwn(voices, t.voice) &&
      valid(t.level, 0, 100) &&
      typeof t.mute === 'boolean' &&
      Array.isArray(t.tuning) &&
      t.tuning.length === 6 &&
      t.tuning.every((n) => valid(n, 24, 82)) &&
      Array.isArray(t.bars) &&
      t.bars.length === bars(s) &&
      t.bars.every((measure) => {
        if (!Array.isArray(measure) || measure.length > size(s)) return false;
        let end = 0;
        return measure.every((c: Cell) => {
          if (
            !c ||
            (c.stroke !== undefined && (typeof c.stroke !== 'string' || !Object.hasOwn(strokes, c.stroke))) ||
            !valid(c.at, end, size(s) - 1) ||
            !valid(c.len, 1, size(s) - c.at) ||
            !Object.hasOwn(marks, c.fx) ||
            !Array.isArray(c.fingers) ||
            !valid(c.fingers.length, 1, 6)
          )
            return false;
          if (
            c.left !== undefined &&
            (!c.left ||
              typeof c.left !== 'object' ||
              Array.isArray(c.left) ||
              !Object.entries(c.left).every(
                ([key, n]) =>
                  /^[1-6]$/.test(key) &&
                  valid(n, 1, 4) &&
                  c.fingers.some((p) => Array.isArray(p) && p[0] === +key && p[1] > 0),
              ))
          )
            return false;
          end = c.at + c.len;
          return (
            c.fingers.every(
              (p) =>
                Array.isArray(p) &&
                p.length === 2 &&
                valid(p[0], 1, 6) &&
                valid(p[1], 0, 24) &&
                pitch(p[0], p[1], t.tuning) + intervalOf(c.fx) <= 127,
            ) && new Set(c.fingers.map((p) => p[0])).size === c.fingers.length
          );
        });
      }),
  );
}
export function noteAt(s: Cell[], at: number) {
  return s.find((c) => c.at === at);
}
export function covering(s: Cell[], at: number) {
  return s.find((c) => c.at <= at && c.at + c.len > at);
}
export function place(s: Cell[], c: Cell, total: number) {
  const ahead = s.find((x) => x.at > c.at)?.at ?? total;
  const kept = s
    .filter((x) => x.at !== c.at)
    .map((x) => (x.at < c.at && x.at + x.len > c.at ? { ...x, len: c.at - x.at } : x));
  return !c.fingers.length
    ? kept
    : [...kept, { ...c, len: Math.min(c.len, total - c.at, ahead - c.at) }].sort((a, b) => a.at - b.at);
}
export function barAction(s: Chart, k: number, action: 'insert' | 'clone' | 'remove') {
  if (action === 'remove' ? bars(s) <= 1 : bars(s) >= maxBars) return s;
  for (const t of s.tracks) {
    if (action === 'remove') t.bars.splice(k, 1);
    else t.bars.splice(k + 1, 0, action === 'clone' ? structuredClone(t.bars[k]) : []);
  }
  return s;
}
export function convertMeter(s: Chart, next: Signature) {
  const width = signatures[next];
  s.meter = next;
  for (const t of s.tracks)
    t.bars = t.bars.map((row) =>
      row.filter((c) => c.at < width).map((c) => ({ ...c, len: Math.min(c.len, width - c.at) })),
    );
}
export function describe(c: Cell, t: Line) {
  if (bodyHit(c.fx)) return bodyNames[c.fx] + ' · ' + c.len + '/16';
  return (
    c.fingers
      .map(
        ([s, f]) =>
          s +
          ' стр. ' +
          (harmonic(c.fx) ? explainTouch(f, c.fx) : f + ' лад') +
          ' · ' +
          note(pitch(s, f, t.tuning) + intervalOf(c.fx)) +
          (c.left?.[s] ? ' · палец ' + c.left[s] : ''),
      )
      .join(', ') +
    ' · ' +
    c.len +
    '/16 · ' +
    marks[c.fx] +
    (c.stroke ? ' · ' + strokes[c.stroke] : '')
  );
}
export function positionFor(midi: number, tuning: number[], taken: Point[], near = 2): Point | undefined {
  return tuning
    .map((p, i) => [6 - i, midi - p] as Point)
    .filter(([s, f]) => f >= 0 && f <= 24 && !taken.some(([w]) => s === w))
    .sort((a, b) => Math.abs(a[1] - near) - Math.abs(b[1] - near))[0];
}
export type Fragment = {
  unit: number;
  duration: number;
  dot: boolean;
  cell?: Cell;
  tieIn: boolean;
  tieOut: boolean;
};
export function fragments(row: Cell[], total: number) {
  const out: Fragment[] = [];
  let at = 0;
  while (at < total) {
    const cell = covering(row, at),
      end = cell ? cell.at + cell.len : (row.find((x) => x.at > at)?.at ?? total);
    const span = end - at;
    const unit =
        units.find((u) => u <= span && (u <= 4 - (at % 4) || at % 4 === 0 || (cell && span === u))) ?? 1,
      dot = [3, 6, 12].includes(unit);
    out.push({
      unit,
      duration: (dot ? 24 : 16) / unit,
      dot,
      cell,
      tieIn: !!cell && cell.at !== at,
      tieOut: !!cell && at + unit < end,
    });
    at += unit;
  }
  return out;
}
export function toPhrase(c: Chart, line: number, bar: number): Phrase {
  const t = c.tracks[line],
    meter = size(c);
  return {
    key: 'score',
    title: c.title,
    tempo: c.tempo,
    beats: meter / 4,
    tier: 1,
    guide: 'Ваша партия',
    aims: t.bars[bar].map((x) => ({
      name:
        x.fingers.length === 1
          ? note(pitch(x.fingers[0][0], x.fingers[0][1], t.tuning))
          : x.fingers.length + ' зв.',
      at: x.at / 4,
      beats: x.len / 4,
      frets: x.fingers,
      notes: x.fingers.map(([s, f]) => pitch(s, f, t.tuning)),
    })),
  };
}
