// Values live in the units printed on the controls, also in exported presets.
export type Knob = { name: string; min: number; max: number; step: number; initial: number; unit: string };
const knob = (name: string, min: number, max: number, initial: number, unit: string, step = 1): Knob => ({
  name,
  min,
  max,
  initial,
  unit,
  step,
});
const percent = (name: string, v: number) => knob(name, 0, 100, v, '%');
const mix = (v: number) => percent('Подмес', v);
const speed = (v: number) => knob('Скорость', 0.1, 9, v, 'Гц', 0.1);
const level = (v: number) => knob('Уровень', -18, 9, v, 'дБ');
export const groups = {
  level: 'Динамика',
  drive: 'Перегруз',
  filter: 'Фильтры',
  motion: 'Модуляция',
  time: 'Пространство',
};
type Definition = {
  name: string;
  code: string;
  group: keyof typeof groups;
  color: string;
  listen: string;
  knobs: [Knob, Knob, Knob];
};
function fx(
  name: string,
  code: string,
  group: keyof typeof groups,
  color: string,
  listen: string,
  ...knobs: Definition['knobs']
): Definition {
  return { name, code, group, color, listen, knobs };
}
export const effects = {
  boost: fx(
    'Бустер',
    'BOOST',
    'level',
    '#93d6eb',
    'Поднимите уровень перед перегрузом. На чистом входе растёт громкость, у порога насыщения добавляются гармоники.',
    knob('Подъём', 0, 24, 9, 'дБ'),
    knob('Низ', -10, 10, 0, 'дБ'),
    knob('Верх', -10, 10, 2, 'дБ'),
  ),
  compressor: fx(
    'Компрессор',
    'COMP',
    'level',
    '#f4a094',
    'Сравните первый щипок с затуханием. Быстрая атака сглаживает пик, медленная пропускает начало.',
    knob('Порог', -48, -4, -26, 'дБ'),
    knob('Сжатие', 1, 16, 5, ':1'),
    knob('Атака', 1, 80, 9, 'мс'),
  ),
  drive: fx(
    'Овердрайв',
    'OD',
    'drive',
    '#ffd536',
    'При мягком ограничении тихая нота ещё различима, сильная становится плотнее. Сравните силу атаки.',
    percent('Драйв', 48),
    percent('Тон', 54),
    level(-5),
  ),
  distortion: fx(
    'Дисторшн',
    'DIST',
    'drive',
    '#ff914b',
    'Жёсткая граница срезает пики. Удержите ноту и проследите за плотным зерном на её хвосте.',
    percent('Драйв', 58),
    percent('Тон', 58),
    level(-7),
  ),
  fuzz: fx(
    'Фузз',
    'FUZZ',
    'drive',
    '#ea86bd',
    'Почти прямоугольное ограничение подчёркивает жужжание. Порог обрывает самые тихие окончания.',
    percent('Напор', 63),
    percent('Порог', 23),
    level(-9),
  ),
  equalizer: fx(
    'Эквалайзер',
    'EQ',
    'filter',
    '#c7d0c7',
    'Пройдите частотой от низкой середины к верхней. Чем больше добротность Q, тем уже изменяемая полоса.',
    knob('Частота', 120, 5000, 850, 'Гц', 10),
    knob('Подъём', -15, 15, 6, 'дБ'),
    knob('Добротность', 0.3, 6, 1.2, 'Q', 0.1),
  ),
  wah: fx(
    'Автовау',
    'WAH',
    'filter',
    '#bdde6e',
    'Резонансный фильтр ходит вверх и вниз с постоянной скоростью. Слушайте смену гласных внутри долгой ноты.',
    speed(1.5),
    percent('Размах', 80),
    knob('Резонанс', 0.5, 9, 4, 'Q', 0.1),
  ),
  chorus: fx(
    'Хорус',
    'CHORUS',
    'motion',
    '#71d5e5',
    'Чуть запаздывающая копия плавно меняет высоту рядом с оригиналом. Одна нота напоминает две струны.',
    speed(1.2),
    knob('Глубина', 0, 8, 4.5, 'мс', 0.1),
    mix(46),
  ),
  flanger: fx(
    'Флэнжер',
    'FLANGE',
    'motion',
    '#caadf3',
    'Короткая задержка с обратной связью создаёт движущиеся провалы в спектре. Слушайте металлический взмах.',
    speed(0.6),
    percent('Размах', 76),
    knob('Возврат', 0, 78, 55, '%'),
  ),
  phaser: fx(
    'Фейзер',
    'PHASE',
    'motion',
    '#f4ac70',
    'Четыре фазовых звена смещают провалы по спектру. Обратите внимание на плавное вращение окраски.',
    speed(0.7),
    percent('Размах', 83),
    mix(52),
  ),
  tremolo: fx(
    'Тремоло',
    'TREM',
    'motion',
    '#79dbc1',
    'Громкость волнами падает и возвращается. Настройка струны остаётся прежней.',
    speed(4),
    percent('Глубина', 84),
    percent('Резкость', 10),
  ),
  vibrato: fx(
    'Вибрато',
    'VIB',
    'motion',
    '#b9b1fc',
    'Высота плавно отклоняется. Чистая дорожка убрана, поэтому вместо удвоения слышно покачивание одной ноты.',
    speed(4.5),
    knob('Размах', 0, 110, 65, 'центов'),
    mix(100),
  ),
  delay: fx(
    'Цифровой дилей',
    'DELAY',
    'time',
    '#afd4ff',
    'Послушайте промежуток между исходным ударом и повтором. Обратная связь добавляет новые копии.',
    knob('Время', 60, 900, 370, 'мс', 5),
    knob('Возврат', 0, 78, 42, '%'),
    mix(39),
  ),
  echo: fx(
    'Ленточное эхо',
    'TAPE',
    'time',
    '#f6ba73',
    'Каждый возврат проходит через фильтр и темнеет. Сравните с цифровой задержкой при том же времени.',
    knob('Время', 60, 900, 470, 'мс', 5),
    knob('Возврат', 0, 78, 48, '%'),
    mix(43),
  ),
  reverb: fx(
    'Реверберация',
    'VERB',
    'time',
    '#c3d1ec',
    'Множество отражений сливаются в один хвост. Чем больше предзадержка, тем отчётливее отделяется начало ноты.',
    knob('Затухание', 0.2, 3.5, 2.4, 'с', 0.1),
    knob('Предзадержка', 0, 110, 24, 'мс'),
    mix(31),
  ),
};
export type Effect = keyof typeof effects;
export const effectList = Object.keys(effects) as Effect[];
export type Pedal = { type: Effect; on: boolean; values: [number, number, number] };
export const pedal = (type: Effect, values?: Pedal['values']): Pedal => ({
  type,
  on: true,
  values: values ?? (effects[type].knobs.map((k) => k.initial) as Pedal['values']),
});
export const ampTypes = { clean: 'Чистый', edge: 'Кранч', lead: 'Высокий гейн', off: 'Обход усилителя' };
export const cabinets = {
  open: '1×12 · открытый',
  pair: '2×12 · полуоткрытый',
  stack: '4×12 · закрытый',
  ir: 'Свой импульс',
  off: 'Без кабинета',
};
export const mics = { axis: 'Центр', edge: 'Край', room: 'На расстоянии' };
export const pickups = {
  source: 'Исходный тембр',
  single: 'Сингл',
  double: 'Хамбакер',
  wide: 'P-90',
  active: 'Активный',
};
export const ampKnobs = {
  gain: ['Gain', 'Входной уровень и насыщение'],
  bass: ['Bass', 'Низ около 110 Гц'],
  middle: ['Middle', 'Середина около 760 Гц'],
  treble: ['Treble', 'Верх от 2,1 кГц'],
  presence: ['Presence', 'Верх после насыщения от 3,9 кГц'],
  master: ['Master', 'Громкость на выходе усилителя'],
} as const;
export type AmpKey = keyof typeof ampKnobs;
export const ampKeys = Object.keys(ampKnobs) as AmpKey[];
export type Rig = {
  pickup: keyof typeof pickups;
  pedals: Pedal[];
  split: number;
  amp: { type: keyof typeof ampTypes } & Record<AmpKey, number>;
  cabinet: keyof typeof cabinets;
  mic: keyof typeof mics;
};
export type Side = 'A' | 'B';
export const guitars = {
  direct: 'Электро · DI',
  electric: 'Электро · Clean',
  nylon: 'Классическая',
  steel: 'Акустика · сталь',
  twelve: 'Акустика · 12 струн',
};
export type Guitar = keyof typeof guitars;
export const phrases = { 1: 'Одиночные ноты', 2: 'Квинты', 3: 'Арпеджио' };
export type Phrase = keyof typeof phrases;
export const maxPedals = 8;
export function initialRig(): Rig {
  return {
    pickup: 'source',
    pedals: [],
    split: 0,
    amp: { type: 'clean', gain: 3, bass: 5, middle: 5, treble: 5, presence: 4, master: 5 },
    cabinet: 'open',
    mic: 'axis',
  };
}
export function bypassRig(): Rig {
  const rig = initialRig();
  rig.amp.type = 'off';
  rig.cabinet = 'off';
  return rig;
}
export const preamp = 'preamp';
export const chain = (r: Rig) =>
  [...r.pedals.slice(0, r.split), preamp, ...r.pedals.slice(r.split)] as (Pedal | typeof preamp)[];
function updateChain(r: Rig, list: ReturnType<typeof chain>): Rig {
  return { ...r, split: list.indexOf(preamp), pedals: list.filter((p) => p !== preamp) };
}
export function add(r: Rig, type: Effect, slot: 'input' | 'loop') {
  if (r.pedals.length >= maxPedals) return r;
  const list = chain(r);
  list.splice(slot === 'input' ? r.split : list.length, 0, pedal(type));
  return updateChain(r, list);
}
export function move(r: Rig, at: number, by: 1 | -1) {
  const list = chain(r);
  if (!Number.isInteger(at) || !list[at] || !list[at + by]) return r;
  [list[at], list[at + by]] = [list[at + by], list[at]];
  return updateChain(r, list);
}
export function change(r: Rig, at: number, value: Pedal | null) {
  const list = chain(r);
  if (!list[at] || list[at] === preamp) return r;
  if (value) list[at] = value;
  else list.splice(at, 1);
  return updateChain(r, list);
}
export const presetFormat = 'double-marker/rig-v1';
export type Preset = { name: string; rig: Rig };
export type Factory = Preset & { style: string; listen: string; phrase: Phrase };
function preset(
  name: string,
  style: string,
  listen: string,
  phrase: Phrase,
  amp: Partial<Rig['amp']>,
  cabinet: Rig['cabinet'],
  mic: Rig['mic'],
  front: Pedal[],
  loop: Pedal[],
): Factory {
  const origin = initialRig();
  return {
    name,
    style,
    listen,
    phrase,
    rig: {
      ...origin,
      amp: { ...origin.amp, ...amp },
      cabinet,
      mic,
      pedals: [...front, ...loop],
      split: front.length,
    },
  };
}
const p = pedal;
export const factory: Factory[] = [
  preset(
    'Точка отсчёта',
    'Чистый',
    'Проверьте атаку без педалей. Уберите кабинет и сравните звон первых нот.',
    1,
    {},
    'open',
    'axis',
    [],
    [],
  ),
  preset(
    'Пыльный переулок',
    'Блюз',
    'Поднимите Gain и сравните с прибавкой на педали. Какая ступень первой сжимает атаку?',
    1,
    { type: 'edge', gain: 3.5, middle: 6, treble: 4 },
    'open',
    'edge',
    [p('drive', [26, 48, -6])],
    [p('reverb', [1.2, 22, 16])],
  ),
  preset(
    'Медная крыша',
    'Классический рок',
    'Короткий повтор оставляет место между квинтами. Перенесите эхо перед перегрузом.',
    2,
    { type: 'edge', gain: 5.5, middle: 7, presence: 6 },
    'pair',
    'axis',
    [p('drive', [24, 64, -4])],
    [p('echo', [140, 13, 19])],
  ),
  preset(
    'Стальной мост',
    'Метал',
    'Умеренный драйв и плотная середина перед сильным усилением. Сравните паузы при отключении овердрайва.',
    2,
    { type: 'lead', gain: 6.5, bass: 5.5, middle: 4, treble: 6, presence: 5 },
    'stack',
    'edge',
    [p('drive', [15, 66, -2])],
    [],
  ),
  preset(
    'Короткая пружина',
    'Фанк',
    'Ритм меняется вместе с фильтром. Сравните первую и последнюю ноты после компрессии.',
    1,
    { gain: 2.5, bass: 4, treble: 6.5 },
    'open',
    'axis',
    [p('compressor', [-24, 4, 23]), p('wah', [2, 66, 3.2])],
    [],
  ),
  preset(
    'Северные окна',
    'Инди',
    'Послушайте глубину хоруса на арпеджио. Уменьшите подмес эха, чтобы выделить верхнюю линию.',
    3,
    { gain: 3.4, treble: 5.8 },
    'pair',
    'edge',
    [p('compressor')],
    [p('chorus', [0.7, 3.8, 42]), p('echo', [415, 32, 23]), p('reverb', [2.5, 20, 20])],
  ),
  preset(
    'Поздний сет',
    'Джаз',
    'Уберите обработку и сравните разборчивость баса. Попробуйте немного вернуть Presence.',
    3,
    { gain: 2.3, bass: 5.7, middle: 6, treble: 3, presence: 2.5 },
    'open',
    'edge',
    [p('equalizer', [440, 2, 0.8])],
    [p('reverb', [1, 15, 12])],
  ),
  preset(
    'Один отскок',
    'Кантри',
    'Почти один короткий повтор за щипком. Отключите компрессор и сравните первую атаку.',
    1,
    { gain: 3, bass: 4, middle: 5, treble: 6.5, presence: 6 },
    'pair',
    'axis',
    [p('compressor', [-26, 4, 14])],
    [p('delay', [110, 5, 31])],
  ),
  preset(
    'Два пролёта',
    'Поп-панк',
    'Проверьте, остаётся ли слышна смена аккорда с ровным перегрузом. Поверните Middle в обе стороны.',
    2,
    { type: 'edge', gain: 4, middle: 6.5, presence: 4.8 },
    'stack',
    'axis',
    [p('distortion', [40, 63, -9])],
    [],
  ),
  preset(
    'Кислотный свет',
    'Психоделия',
    'Поменяйте местами фейзер и фузз. В какой позиции движение фильтра выражено сильнее?',
    1,
    { gain: 2.8, treble: 4.5 },
    'pair',
    'edge',
    [p('fuzz', [51, 17, -12]), p('phaser', [0.8, 73, 55])],
    [p('echo', [275, 34, 21])],
  ),
  preset(
    'Дальняя станция',
    'Эмбиент',
    'Повторы и длинное затухание вместе заполняют паузу. Отключите по одному эффекту.',
    3,
    { gain: 2.2, presence: 3.8 },
    'pair',
    'room',
    [],
    [p('chorus', [0.4, 3, 35]), p('delay', [540, 52, 34]), p('reverb', [3.4, 68, 47])],
  ),
  preset(
    'Полуденная дрожь',
    'Сёрф',
    'Начните с одной ноты. Сравните тремоло до и после реверберации, слушая хвост.',
    1,
    { gain: 3.2, treble: 6.5, presence: 6 },
    'open',
    'axis',
    [],
    [p('tremolo', [3.8, 71, 19]), p('reverb', [1.9, 11, 39])],
  ),
];
export const attempts = [
  'chorus',
  'tremolo',
  'vibrato',
  'flanger',
  'drive',
  'fuzz',
  'wah',
  'delay',
  'reverb',
] as const;
export type Question = { correct: Effect; options: Effect[]; rig: Rig };
export function question(previous?: Effect, random = Math.random): Question {
  const choices: Effect[] = attempts.filter((v) => v !== previous);
  const choose = (n: number) => Math.min(n - 1, Math.floor(random() * n));
  const correct = choices[choose(choices.length)];
  const pool: Effect[] = attempts.filter((v) => v !== correct);
  const options = [correct];
  while (options.length < 4) options.push(pool.splice(choose(pool.length), 1)[0]);
  for (let i = 3; i > 0; i--) {
    const j = choose(i + 1);
    [options[i], options[j]] = [options[j], options[i]];
  }
  const rig = add(bypassRig(), correct, 'input');
  if (correct === 'vibrato') rig.pedals = [pedal('vibrato', [5, 93, 100])];
  if (correct === 'reverb') rig.pedals = [pedal('reverb', [3.1, 35, 54])];
  return { correct, options, rig };
}
