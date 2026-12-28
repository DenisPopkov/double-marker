import { bundles, tunings } from '../../music/string-catalog';
import { formatNote, frequency } from '../../music/guitar';
import { fundamental, requiredForce, type Experiment } from '../../music/string-physics';
export const sets = bundles(6).slice(0, 3);
export const keys = tunings(6);
export type Settings = {
  scale: number;
  relief: number;
  action: number;
  saddle: number;
  set: number;
  tuning: number;
};
export type Bench = { A: Settings; B: Settings; string: number; fret: number; attack: number };
export const start: Settings = { scale: 647.7, relief: 0.2, action: 1.8, saddle: 1.5, set: 0, tuning: 0 };
export const limits = {
  scale: [570, 720, 0.05],
  relief: [-0.12, 0.65, 0.01],
  action: [0.5, 4, 0.05],
  saddle: [-4, 8, 0.1],
  set: [0, sets.length - 1, 1],
  tuning: [0, keys.length - 1, 1],
  string: [1, 6, 1],
  fret: [0, 21, 1],
  attack: [0.2, 2, 0.05],
} as const;
export const fretPosition = (num: number) => 1 - 2 ** (-num / 12);
const first = fretPosition(1),
  eighth = fretPosition(8),
  last = fretPosition(17);
const shape = (x: number) =>
  x <= last ? ((x - first) * (last - x)) / ((eighth - first) * (last - eighth)) : 0;
// Vertical coordinate increases downward from the open string. At fret 12 the
// clearance is exactly 'action'. The gap at 8 relative to the chord from fret 1
// to fret 17 is exactly 'relief'. Beyond fret 17 the extension is straight.
export function height(config: Settings, x: number) {
  const nut = 0.33;
  return nut + 2 * x * (config.action - nut - config.relief * shape(0.5)) + config.relief * shape(x);
}
export function evaluate(config: Settings, string: number, fret: number, attack: number) {
  const { scale, action, saddle } = config;
  const open = scale + saddle;
  const wire = sets[config.set].wires[string - 1];
  const midi = keys[config.tuning].pitches[string - 1];
  const hz = frequency(midi);
  const tension = requiredForce(open, wire.mass, hz);
  const target = frequency(midi + fret);
  const points = Array.from({ length: 22 }, (_, i) => {
    const f = i + 1,
      r = fretPosition(f),
      x = r * scale;
    return { f, x, depth: height(config, r) };
  });
  const foot = fret ? points[fret - 1] : { x: 0, depth: 0, f: 0 };
  const run = open - foot.x;
  const length = Math.hypot(run, foot.depth);
  const stretch = length + Math.hypot(foot.x, foot.depth) - open;
  // Explicitly illustrative core diameter / axial stiffness. The actual core,
  // witness points and amount of finger overtravel are not measured here.
  const core = wire.gauge * 0.0254 * (wire.kind === 'PL' ? 1 : 0.43);
  const stiffness = 200000 * Math.PI * (core / 2) ** 2;
  const pulled = tension + (stiffness * Math.max(0, stretch)) / open;
  const sound = fundamental(length, wire.mass, pulled);
  const cents = 1200 * Math.log2(sound / target);
  const displacement = attack * Math.sqrt(70 / pulled) * (run / open);
  const clearance = points
    .filter((p) => p.f > fret)
    .map((p) => {
      const fraction = (p.x - foot.x) / run;
      const gap = p.depth - foot.depth * (1 - fraction);
      const amplitude = displacement * Math.sin(Math.PI * fraction);
      return { ...p, gap, amplitude, spare: gap - amplitude };
    });
  const closest = clearance.reduce((a, b) => (a.spare <= b.spare ? a : b));
  const blocking = clearance.find((p) => p.gap <= 0);
  const buzz = Math.max(0, Math.min(1, -closest.spare / Math.max(0.025, closest.amplitude)));
  const voice: Experiment = {
    mm: length,
    mass: wire.mass,
    force: pulled,
    pluck: 0.186,
    sensor: 0.124,
    observation: 'magnetic',
  };
  const reference: Experiment = { ...voice, force: requiredForce(length, wire.mass, target) };
  return {
    config,
    open,
    points,
    foot,
    run,
    action,
    length,
    tension,
    pulled,
    displacement,
    closest,
    clearance,
    blocking,
    buzz,
    hz,
    sound,
    voice,
    reference,
    cents,
    target,
    midi,
    wire,
    note: formatNote(midi + fret),
    openNote: formatNote(midi),
  };
}
export type Estimate = ReturnType<typeof evaluate>;
export const measure = (b: Bench, side: 'A' | 'B') => evaluate(b[side], b.string, b.fret, b.attack);
export const round = (v: number, n = 1) => v.toLocaleString('ru-RU', { maximumFractionDigits: n });
export const signed = (v: number, n = 1) =>
  (Number(v.toFixed(n)) > 0 ? '+' : '') + round(Math.abs(v) < 0.5 * 10 ** -n ? 0 : v, n);

// Illustrate fret contact by brief impacts on the approaching half-cycle.
// Noise is deterministic, and has no effect at positive clearance.
export function contact(data: Float32Array, r: Estimate, rate: number) {
  if (!r.buzz && !r.blocking) return;
  let seed = 9272,
    state = 0;
  const strength = r.blocking ? 1 : r.buzz;
  const cycles = Math.min(rate * 0.39, r.sound);
  for (let i = 0; i < data.length; i++) {
    const time = i / rate;
    const phase = time * cycles;
    const envelope = Math.max(0, 1 - ((phase + 0.12) % 1) * 10);
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const noise = seed / 2147483648 - 1;
    const click = (noise - state) * envelope * strength * 0.22 * Math.exp(-time * 6);
    state = noise;
    data[i] =
      Math.min(1, i / (0.002 * rate)) *
      (data[i] * Math.exp(-strength * time * (r.blocking ? 22 : 2.8)) + click);
  }
}
function demo(
  name: string,
  title: string,
  task: string,
  explain: string,
  string: number,
  fret: number,
  patch: Partial<Settings>,
  base: Partial<Settings> = {},
  attack = 0.8,
) {
  const A = { ...start, ...base };
  return { name, title, task, explain, bench: { A, B: { ...A, ...patch }, string, fret, attack } };
}
export const examples = [
  demo(
    'Строй',
    'Что меняется в Drop D?',
    'Переключайтесь между A и B. Затем выберите пятую струну и повторите опыт.',
    'В Drop D ниже на тон только шестая струна. При том же калибре натяжение этой струны уменьшается примерно на 21 %. Пятая сохраняет и высоту, и натяжение.',
    6,
    0,
    { tuning: 3 },
  ),
  demo(
    'Мензура',
    'Длиннее — значит ниже?',
    'Сравните натяжение и ноты открытой струны. Перейдите на 12-й лад и посмотрите расстояние от порожка.',
    'Здесь струна каждый раз заново настроена. При том же строе длинная мензура требует большего натяжения, а лады располагаются дальше друг от друга. В лаборатории струны можно, наоборот, зафиксировать натяжение.',
    1,
    0,
    { scale: 685.8 },
    { scale: 628.65 },
  ),
  demo(
    'Прогиб',
    'Что задевает струна?',
    'Сравните запас над ладами на сильной атаке. Увеличьте прогиб B до 0,25 мм и послушайте ещё раз.',
    'Прогиб измеряют относительно линии между двумя прижатыми ладами. Здесь меняем форму грифа, сохраняя высоту на 12-м ладу. Одинаковая высота ещё не означает одинаковый запас по всей длине.',
    6,
    2,
    { relief: -0.09 },
    { relief: 0.25, action: 1.25 },
    1.05,
  ),
  demo(
    'Высота',
    'Почему нота может стать выше?',
    'Послушайте B рядом с точной нотой. Снизьте высоту и следите за отклонением в центах.',
    'Чтобы прижать более далёкую струну, приходится сильнее отклонить её от прямой линии. Дополнительное растяжение может завысить ноту. Если зайти слишком далеко в другую сторону, колебание упрётся в соседний лад.',
    3,
    12,
    { action: 3.6 },
    { action: 1.55, saddle: 1 },
  ),
  demo(
    'Седло',
    'Открытая строит, а октава?',
    'Сравните B с целью. Передвигайте виртуальное седло, пока 12-й лад не окажется в пределах ±1 цента.',
    'Положительное смещение отодвигает седло от порожка. Открытая струна каждый раз перенастраивается. Точка 12-го лада остаётся на месте, а звучащая часть удлиняется относительно расчётной половины.',
    2,
    12,
    { saddle: -2.8 },
    { saddle: 1.5 },
  ),
];
const fields = Object.keys(start) as (keyof Settings)[];
export function share(b: Bench) {
  return [...fields.map((k) => b.A[k]), ...fields.map((k) => b.B[k]), b.string, b.fret, b.attack].join(',');
}
export function parse(text: string | null): Bench | undefined {
  if (!text || text.length > 180) return;
  const parts = text.split(','),
    schema = [...fields, ...fields, 'string', 'fret', 'attack'] as const;
  if (parts.length !== schema.length) return;
  const values = parts.map(Number);
  for (const [i, k] of schema.entries()) {
    const [min, max, step] = limits[k];
    if (
      !/^-?\d{1,4}(?:\.\d{1,3})?$/.test(parts[i]) ||
      values[i] < min ||
      values[i] > max ||
      Math.abs(Math.round((values[i] - min) / step) - (values[i] - min) / step) > 1e-6
    )
      return;
  }
  const settings = (offset: number) =>
    Object.fromEntries(fields.map((k, i) => [k, values[i + offset]])) as Settings;
  const [string, fret, attack] = values.slice(-3);
  return { A: settings(0), B: settings(fields.length), string, fret, attack };
}
