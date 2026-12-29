import { MAX_FRET, STRINGS, noteAt, formatPitchClass, formatNote, type Position } from './guitar';
import { analyzeShape, identify, readShape, shapeKey, type Shape } from './chords';
import { beatCount, capacity, meters, seconds, ticks, values, type Meter } from './rhythm';
import { intervalName, positionText, writtenPitch } from './theory';
import { cellCode, integer, intervalsFor, mapPath, oneOf, practicePath } from './practice';

export const challengeModes = ['notes', 'chords', 'intervals', 'rhythm'] as const;
export type ChallengeMode = (typeof challengeModes)[number];
export type Activity = ChallengeMode | 'diagnostic';
export type Level = 'basic' | 'plus';
export type RoundConfig = { mode: ChallengeMode; level: Level; count: 5 | 10; seed: number };
export type Score = { mode: Activity; level: Level; points: number; total: number };
export type Attempt = Score & { at: number };
export type Prompt = {
  id: string;
  ask: string;
  caption: string;
  point?: Position;
  locate?: string;
  shape?: Shape;
  pair?: [string, string];
  symbol?: string;
  pitches?: number[];
  choices: string[];
  answer: string;
  explain: string;
  link: string;
};

export const topics = {
  notes: {
    title: 'Ноты на грифе',
    art: 'notes',
    accent: '#8acbf7',
    basic:
      'Назовите ноту по точке на грифе или найдите её лад. Открытые струны и первые пять ладов без диезов и бемолей.',
    plus: 'Назовите ноту и октаву или найдите заданную высоту на струне. В игре все лады от 0 до 22.',
    related: '/notes/guitar-fretboard/',
    action: 'Изучить карту грифа',
  },
  chords: {
    title: 'Угадайте аккорд',
    art: 'hands',
    accent: '#ff93b6',
    basic: 'Назовите аккорд по открытой аппликатуре. Можно послушать форму целиком.',
    plus: 'Определите септаккорды, закрытые формы и аккорды с добавленными ступенями.',
    related: '/tools/chord-finder/',
    action: 'Проверить аппликатуру',
  },
  intervals: {
    title: 'Интервалы',
    art: 'harmony',
    accent: '#d1ec56',
    basic: 'Сосчитайте полутоны между двумя нотами. Для проверки можно послушать обе одновременно.',
    plus: 'Найдите точное название по записи двух нот, включая разные написания тритона.',
    related: '/theory/intervals/',
    action: 'Открыть таблицу интервалов',
  },
  rhythm: {
    title: 'Ритм и паузы',
    art: 'rhythm',
    accent: '#ff8958',
    basic: 'Сколько долей займут эти ноты и паузы в размере 4/4? Одна доля равна четверти.',
    plus: 'Переведите длительности в секунды при разных темпах. Учитывайте точку, триоль и размер 6/8.',
    related: '/theory/note-duration/',
    action: 'Повторить длительности',
  },
  diagnostic: {
    title: 'Насколько хорошо ты знаешь гитару?',
    art: 'guitars',
    accent: '#ffd600',
    related: '/diagnostic/',
    action: 'Пройти тест',
  },
} as const;
export const levelText = { basic: 'Основы', plus: 'Сложнее' };
const allowedSeeds = 999999999;
export function freshSeed() {
  return Math.floor(Math.random() * allowedSeeds) + 1;
}
export function readChallenge(q: URLSearchParams, fallbackSeed: number): RoundConfig {
  return {
    mode: oneOf(q.get('mode'), challengeModes, 'notes'),
    level: q.get('level') === 'plus' ? 'plus' : 'basic',
    count: q.get('count') === '10' ? 10 : 5,
    seed: integer(q.get('seed'), 1, allowedSeeds, fallbackSeed),
  };
}
export function roundPath(c: RoundConfig) {
  return practicePath('/challenges/', { mode: c.mode, level: c.level, count: c.count, seed: c.seed });
}
export function percent(score: Score) {
  return Math.round((100 * score.points) / score.total);
}
export function validScore(value: Score) {
  const { mode } = value;
  const diagnostic = mode === 'diagnostic';
  return (
    (diagnostic || challengeModes.includes(mode)) &&
    (value.level === 'basic' || (!diagnostic && value.level === 'plus')) &&
    (diagnostic ? value.total === 16 : value.total === 5 || value.total === 10) &&
    Number.isInteger(value.points) &&
    value.points >= 0 &&
    value.points <= value.total
  );
}
export function resultPath(score: Score, config?: RoundConfig) {
  if (
    !validScore(score) ||
    (config
      ? config.mode !== score.mode || config.count !== score.total || score.level !== config.level
      : score.mode !== 'diagnostic')
  )
    throw new RangeError('Проверьте настройки и результат');
  return (
    (config ? roundPath(config) : '/challenges/?mode=diagnostic') +
    '#result=' +
    score.points +
    '-' +
    score.total
  );
}

// Shared scores are editable, like any URL. Never add them to local history.
export function readShared(q: URLSearchParams, fragment: string): Score | undefined {
  const match = /^#result=(0|[1-9]\d?)-(5|10|16)$/.exec(fragment);
  if (!match) return;
  const mode = q.get('mode');
  const points = Number(match[1]),
    total = Number(match[2]);
  if (points > total) return;
  if (mode === 'diagnostic') return total === 16 ? { mode, points, total, level: 'basic' } : undefined;
  const c = readChallenge(q, 0);
  if (
    !c.seed ||
    c.mode !== mode ||
    c.count !== total ||
    q.get('count') !== String(total) ||
    q.get('level') !== c.level
  )
    return;
  return { mode: c.mode, level: c.level, points, total };
}

// The deterministic order belongs to the exercise. A copied URL never
// contains answers, elapsed time, names, storage identifiers or source URLs.
function makeDeck(seed: number) {
  if (!Number.isInteger(seed) || seed < 1 || seed > allowedSeeds)
    throw new RangeError('Проверьте номер задания');
  let state = seed;
  function mix<T>(values: readonly T[]) {
    const items = values.slice();
    for (let i = items.length - 1; i > 0; i--) {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      const k = Math.floor((state / 4294967296) * (i + 1));
      [items[i], items[k]] = [items[k], items[i]];
    }
    return items;
  }
  function choices(answer: string, options: string[]) {
    const others = mix([...new Set(options)].filter((value) => value !== answer)).slice(0, 3);
    if (others.length !== 3) throw Error('Слишком мало вариантов');
    return mix([answer, ...others]);
  }
  return { mix, choices };
}

const openShapes = [
  'x02210',
  'x02220',
  'x32010',
  'xx0232',
  'xx0231',
  '022100',
  '022000',
  '320003',
  '020100',
  'x02020',
  'xx0212',
  '320001',
  'xx0230',
  'x02230',
];
const advancedShapes = [
  'xx3210',
  'x02010',
  'x32033',
  'x32000',
  'x02110',
  'x30033',
  'x32333',
  '577555',
  '575555',
  '133211',
  '131211',
  'x24432',
  'x35553',
  'x35353',
  'x35453',
  'x57565',
  'x24232',
  'xx0222',
  'xx0211',
  'x02200',
];
const roots = [
  noteAt(5, 3),
  noteAt(4, 0),
  noteAt(4, 2),
  noteAt(4, 3),
  noteAt(3, 0),
  noteAt(3, 2),
  noteAt(2, 0),
];
const timeText = (s: number) =>
  s
    .toFixed(3)
    .replace(/\.?0+$/, '')
    .replace('.', ',') + ' с';
export function challengeRound(config: RoundConfig): Prompt[] {
  const { mix, choices } = makeDeck(config.seed);
  const { mode, count } = config;
  const plus = config.level === 'plus';
  if (mode === 'notes') {
    const positions = STRINGS.flatMap((s) =>
      Array.from({ length: (plus ? MAX_FRET : 5) + 1 }, (_, i) => noteAt(s, i)),
    ).filter((p) => plus || !formatPitchClass(p.pitchClass).includes('♯'));
    return mix(positions)
      .slice(0, count)
      .map((point, index) => {
        const { string, midi, fret, pitchClass } = point;
        const open = noteAt(string, 0);
        const name = plus ? formatNote(midi) : formatPitchClass(pitchClass);
        const locate = index % 2 === 1;
        const answer = locate ? String(fret) : name;
        const possibleFrets = plus
          ? [1, -1, 2, -2, 5, -5, 12, -12].map((n) => n + fret).filter((n) => n >= 0 && n <= MAX_FRET)
          : [0, 1, 2, 3, 4, 5];
        const options = locate
          ? possibleFrets.map(String)
          : plus
            ? [12, -12, 1, -1, 2, -2, 5, -5]
                .map((delta) => midi + delta)
                .filter((n) => n >= 40 && n <= 86)
                .map((n) => formatNote(n))
            : ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
        const explain =
          (fret
            ? 'На открытой струне ' +
              formatNote(open.midi) +
              '. Число полутонов до нужного звука равно номеру лада — ' +
              fret +
              '.'
            : 'Нулевой лад означает открытую струну в стандартном строе.') +
          ' Здесь звучит ' +
          formatNote(midi) +
          ' (' +
          formatPitchClass(pitchClass, 'ru') +
          ').';
        return {
          id: cellCode(point),
          point,
          locate: locate ? name : undefined,
          pitches: locate ? [midi] : undefined,
          ask: locate
            ? 'На каком ладу звучит эта нота?'
            : plus
              ? 'Какая нота и в какой октаве?'
              : 'Какая нота на грифе?',
          caption: locate
            ? name +
              ' на ' +
              string +
              '-й струне. Ноль означает открытую струну.' +
              (plus ? ' Учитывайте октаву.' : ' Ищите в пределах первых пяти ладов.')
            : positionText(point) + ' · стандартный строй',
          answer,
          choices: choices(answer, options),
          explain,
          link: mapPath({
            point,
            first: Math.min(18, Math.max(1, fret - 2)),
            onlyOctave: plus,
            flat: false,
            russian: false,
          }),
        };
      });
  }
  if (mode === 'chords') {
    const codes = plus ? advancedShapes : openShapes;
    return mix(codes)
      .slice(0, count)
      .map((code) => {
        const shape = readShape(code)!;
        const chord = identify(shape).find((item) => item.bass.number === 1);
        if (!chord) throw new Error('Проверьте основной вид ' + code);
        const { sounds } = analyzeShape(shape);
        const answer = chord.name;
        const options = (
          plus ? ['m7', '7', 'maj7', 'add9', '9', 'm', 'sus2', 'mMaj7', ''] : ['', 'm', '7', 'sus2', 'sus4']
        ).map((s) => chord.root + s);
        const explain =
          'От шестой струны к первой звучат ' +
          sounds.map((p) => formatNote(p.midi)).join(', ') +
          '. Без повторов от основного тона получаем ' +
          chord.tones.map((t) => t.note).join(', ') +
          '. Формула ' +
          chord.tones.map((t) => t.degree).join(' · ') +
          '.';
        return {
          id: code,
          shape,
          ask: 'Как называется аккорд?',
          caption: 'Основной тон в басу. Начните с шестой струны.',
          pitches: sounds.map((p) => p.midi),
          answer,
          choices: choices(answer, options),
          explain,
          link: practicePath('/tools/chord-finder/', { shape: shapeKey(shape) }),
        };
      });
  }
  if (mode === 'intervals') {
    const pool = roots.flatMap((a) => {
      const root = formatPitchClass(a.pitchClass);
      return intervalsFor(root)
        .filter((t) => plus || [1, 2, 3, 4, 5, 7, 12].includes(t.steps))
        .map((t) => ({ a, root, t }));
    });
    const possible = plus
      ? intervalsFor('C').map((t) => intervalName(t.number, t.steps))
      : ['1', '2', '3', '4', '5', '7', '12'];
    return mix(pool)
      .slice(0, count)
      .map(({ a, root, t }) => {
        const b = noteAt(a.string, a.fret + t.steps);
        const pair: [string, string] = [writtenPitch(a, root), writtenPitch(b, t.note)];
        const name = intervalName(t.number, t.steps);
        const answer = plus ? name : String(t.steps);
        const explain =
          'Считаем названия с обоими концами. Ступеней ' +
          t.number +
          ', полутонов ' +
          t.steps +
          '. Получается ' +
          name +
          '. На ' +
          a.string +
          '-й струне это лады ' +
          a.fret +
          ' и ' +
          b.fret +
          '.';
        return {
          id: pair.join('-'),
          pair,
          ask: plus ? 'Как называется интервал?' : 'Сколько полутонов между нотами?',
          caption: 'Считайте от первого звука вверх. Цифра после буквы — звучащая октава.',
          pitches: [a.midi, b.midi],
          answer,
          choices: choices(answer, possible),
          explain,
          link: practicePath('/tools/intervals/', {
            from: cellCode(a),
            to: cellCode(b),
            first: root,
            second: t.note,
          }),
        };
      });
  }
  const ids = Object.keys(values);
  const pool = (plus ? meters : [meters[2]]).flatMap((meter: Meter) =>
    ids
      .filter(
        (id) => ticks(id, meter) <= capacity(meter) && (plus || (!values[id].dots && !values[id].triplet)),
      )
      .map((id) => ({ meter, id })),
  );
  return mix(pool)
    .slice(0, count)
    .map(({ meter, id }) => {
      const bpm = plus ? mix([60, 80, 90, 120])[0] : 60;
      const time = (n: number) => (plus ? timeText(seconds(n, meter, bpm)) : beatCount(n, meter));
      const duration = ticks(id, meter);
      const answer = time(duration);
      const options = ids.map((i) => time(ticks(i, meter)));
      const unit = meter.name === '6/8' ? 'четверти с точкой' : 'четверти';
      const caption =
        'Размер ' +
        meter.name +
        (plus ? ' · ' + bpm + ' BPM' : '') +
        '. Один удар равен ' +
        unit +
        '.' +
        (values[id].triplet ? ' Считайте всю группу.' : '') +
        (plus ? ' Время округлено до тысячных.' : '');
      const explain =
        'Долей в этом знаке — ' +
        beatCount(duration, meter) +
        '. ' +
        (plus
          ? 'Одна доля при ' +
            bpm +
            ' BPM длится ' +
            timeText(60 / bpm) +
            '. При расчёте умножьте число долей на 60 и разделите на темп.'
          : 'Целая нота вмещает четыре четверти. Пауза на весь такт в этом размере тоже занимает четыре доли.');
      return {
        id: id + '/' + meter.name,
        symbol: id,
        ask: plus ? 'Сколько времени займёт знак?' : 'Сколько долей займёт знак?',
        caption,
        answer,
        choices: choices(answer, options),
        explain,
        link: practicePath('/tools/rhythm/', { value: id, meter: meter.name, bpm }),
      };
    });
}
