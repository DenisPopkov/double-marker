import { formatNote, noteAt, OPEN_MIDI } from '../../music/guitar';
import { formula, preferredRoot, writtenPitch } from '../../music/theory';

export const tests = ['rhythm', 'intervals', 'chords', 'melody'] as const;
export const levels = [1, 2, 3, 4] as const;
export type Kind = (typeof tests)[number];
export type Level = (typeof levels)[number];
export type AttemptKind = Kind | 'tap';
export type Mode = AttemptKind | 'metro' | 'review';
export const names: Record<Mode, string> = {
  metro: 'Метроном',
  tap: 'Простукивание',
  rhythm: 'Ритм на слух',
  intervals: 'Интервалы',
  chords: 'Аккорды',
  melody: 'Мелодия',
  review: 'Мои ошибки',
};
export const ladder: Record<AttemptKind, string[]> = {
  tap: ['Четыре доли', 'Восьмые', 'Акценты 3 + 3 + 2', 'Два такта без клика'],
  rhythm: ['Четверти', 'Восьмые', 'Триоли', 'Шестнадцатые'],
  intervals: [
    'Терция, квинта, октава',
    'Две терции и чистые интервалы',
    'Движение вниз',
    'Два звука одновременно',
  ],
  chords: ['Мажор и минор', 'Четыре трезвучия', 'Септаккорды', 'Обращения септаккордов'],
  melody: ['Три звука', 'Четыре звука', 'Пять звуков', 'Шесть звуков до верхнего до'],
};

export type Prompt = { kind: Kind; level: Level; seed: number };
export type Option = { value: number; name: string };
export type Card = Prompt & {
  root: number;
  inversion: number;
  options: Option[];
  answer: number[];
  ask: string;
  tip: string;
};

const intervalNames = [
  'Унисон',
  'Малая секунда',
  'Большая секунда',
  'Малая терция',
  'Большая терция',
  'Чистая кварта',
  'Тритон',
  'Чистая квинта',
  'Малая секста',
  'Большая секста',
  'Малая септима',
  'Большая септима',
  'Октава',
];
const intervals = [
  [4, 7, 12],
  [3, 4, 5, 7],
  [1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12],
  [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
];
const chordNames = [
  'Мажорное',
  'Минорное',
  'Уменьшённое',
  'Увеличенное',
  'Большой мажорный',
  'Малый минорный',
  'Доминантсептаккорд',
  'Полууменьшённый',
];
const chordSpellings = [
  '1 3 5',
  '1 b3 5',
  '1 b3 b5',
  '1 3 #5',
  '1 3 5 7',
  '1 b3 5 b7',
  '1 3 5 b7',
  '1 b3 b5 b7',
];
const chordTones = chordSpellings.map((degrees) => formula('C', degrees).map((t) => t.steps));
const intervalDegrees = ['1', 'b2', '2', 'b3', '3', '4', '#4', '5', 'b6', '6', 'b7', '7', '8'];
const chords = [
  [0, 1],
  [0, 1, 2, 3],
  [4, 5, 6, 7],
  [4, 5, 6, 7],
];
const scale = [60, 62, 64, 65, 67, 69, 71, 72];
const syllables = ['До', 'Ре', 'Ми', 'Фа', 'Соль', 'Ля', 'Си', 'До ↑'];
const rhythmLabels = [[''], ['', 'и'], ['', 'и', 'а'], ['', 'е', 'и', 'а']];
export const countLabel = (index: number, division: number) => {
  const n = Math.floor(index / division) + 1,
    sub = rhythmLabels[division - 1][index % division];
  return sub ? n + '-' + sub : String(n);
};
export const toneName = (midi: number) => formatNote(midi, 'latin');
export function seed() {
  return Math.floor(Math.random() * 0x100000000);
}

// Keep a question reproducible without saving answers or sound files.
function roller(initial: number) {
  let state = initial >>> 0;
  return (size: number) => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * size);
  };
}

export function card(input: Prompt): Card {
  const { kind, level } = input,
    draw = roller(input.seed);
  const shuffled = (list: number[]) => {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = draw(i + 1);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  const base = { kind, level, seed: input.seed, root: 60, inversion: 0 };
  if (kind === 'rhythm') {
    // Each generated exercise is one 4/4 bar. At least one attack and one rest.
    const options = Array.from({ length: 4 * level }, (_, i) => ({ value: i, name: countLabel(i, level) }));
    const hits = [2 + draw(2), 3 + draw(3), 4 + draw(3), 5 + draw(4)][level - 1];
    const answer = shuffled(options.map((o) => o.value))
      .slice(0, hits)
      .sort((a, b) => a - b);
    return {
      ...base,
      options,
      answer,
      ask: 'На каких шагах звучала струна?',
      tip: 'Сначала четыре щелчка для отсчёта. Затем отметьте каждый щипок поверх пульса. Остальные клетки оставьте пустыми.',
    };
  }
  if (kind === 'melody') {
    const span = [4, 5, 6, 8][level - 1];
    const options = scale.slice(0, span).map((value, i) => ({ value, name: syllables[i] }));
    const answer = [scale[level === 1 ? 0 : draw(span)]];
    while (answer.length < level + 2) {
      const near = options.filter(
        (o) => o.value !== answer.at(-1) && Math.abs(o.value - answer.at(-1)!) <= [4, 5, 7, 12][level - 1],
      );
      answer.push(near[draw(near.length)].value);
    }
    return {
      ...base,
      options,
      answer,
      root: answer[0],
      ask: 'Какие ноты идут после первой?',
      tip: 'Все ноты из до мажора. Первый звук уже указан. Наберите остальные по порядку, каждая нота длится одну долю.',
    };
  }
  const pair = kind === 'intervals';
  const pool = pair ? intervals[level - 1] : chords[level - 1];
  const value = pool[draw(pool.length)];
  const choices = shuffled([value, ...shuffled(pool.filter((x) => x !== value)).slice(0, 4)]);
  const options = choices.map((n) => ({ value: n, name: (pair ? intervalNames : chordNames)[n] }));
  if (pair) {
    return {
      ...base,
      options,
      root: (level === 3 ? 62 : 50) + draw(12),
      answer: [value],
      ask: 'Какой интервал прозвучал?',
      tip:
        level === 4
          ? 'Звуки начинаются вместе. Отделите голосом верхнюю ноту от нижней и сравните расстояние.'
          : level === 3
            ? 'Вторая нота ниже первой. Определите размер шага вниз.'
            : 'Вторая нота выше первой. Напойте обе в удобной октаве, затем выберите расстояние.',
    };
  }
  return {
    ...base,
    options,
    answer: [value],
    root: 48 + draw(12),
    inversion: level === 4 ? 1 + draw(3) : 0,
    ask: level < 3 ? 'Какое трезвучие вы слышите?' : 'Какой септаккорд прозвучал?',
    tip:
      level === 4
        ? 'Звуки даны в обращении. В басу одна из ступеней аккорда. Перед ответом можно прослушать основной тон.'
        : level === 1
          ? 'Сначала три звука по одному, затем вместе. Прислушайтесь к средней ноте.'
          : level === 2
            ? 'Три звука взяты вместе. Сравните окраску терции и расстояние до верхнего звука.'
            : 'Основной тон внизу. Сравните терцию и седьмую ступень. В каждом созвучии четыре разных звука.',
  };
}

export function pitches(q: Card, answer = q.answer): number[] {
  if (q.kind === 'melody') return [...answer];
  if (q.kind === 'rhythm') return answer.map(() => 57);
  if (q.kind === 'intervals') return [q.root, q.root + (q.level === 3 ? -1 : 1) * answer[0]];
  const chord = chordTones[answer[0]].map((n) => q.root + n);
  for (let i = 0; i < q.inversion; i++) chord.push(chord.shift()! + 12);
  return chord;
}
export function same(a: number[], b: number[]) {
  return a.length === b.length && a.every((n, i) => n === b[i]);
}
export function describe(q: Card, entry = q.answer) {
  return entry.map((n) => q.options.find((o) => o.value === n)?.name).join(' · ');
}
// Spell the interval above its lower member (including descending questions).
// A major third with MIDI 63 and 67 must read E♭4–G4, never D♯4–G4.
export function notation(q: Card) {
  const sounding = pitches(q);
  if (q.kind === 'melody' || q.kind === 'rhythm')
    return { notes: sounding.map(toneName), tonic: toneName(q.root) };
  const interval = q.kind === 'intervals';
  const low = interval ? Math.min(...sounding) : q.root;
  const degrees = interval ? '1 ' + intervalDegrees[q.answer[0]] : chordSpellings[q.answer[0]];
  const letter = preferredRoot(low % 12, degrees);
  const spelled = formula(letter, degrees);
  const name = (midi: number) => {
    const string = OPEN_MIDI.findIndex((open) => open <= midi);
    const p = noteAt(string + 1, midi - OPEN_MIDI[string]);
    return writtenPitch(p, spelled.find((tone) => tone.pc === p.pitchClass)!.note);
  };
  return { notes: sounding.map(name), tonic: name(low) };
}
export function feedback(q: Card, entry: number[]) {
  const correct = same(q.answer, entry);
  if (q.kind === 'rhythm') {
    const missing = q.answer.filter((n) => !entry.includes(n)),
      extra = entry.filter((n) => !q.answer.includes(n));
    if (correct)
      return 'Каждый щипок на своём месте. Попробуйте сыграть такт по памяти, оставив паузы той же длины.';
    return [
      missing.length ? 'Пропущены шаги ' + describe(q, missing) + '.' : '',
      extra.length ? 'Лишние удары на ' + describe(q, extra) + '.' : '',
      'Прослушайте обе версии под тот же пульс.',
    ]
      .filter(Boolean)
      .join(' ');
  }
  if (q.kind === 'melody') {
    const i = q.answer.findIndex((n, k) => n !== entry[k]);
    return correct
      ? 'Восстановлены все высоты. Пропойте последнюю ноту, затем вернитесь к первой.'
      : 'Первое расхождение на месте ' +
          (i + 1) +
          '. После ' +
          toneName(q.answer[i - 1]) +
          ' нужен переход ' +
          (q.answer[i] > q.answer[i - 1] ? 'вверх' : 'вниз') +
          ' к ' +
          toneName(q.answer[i]) +
          '. Ваш вариант даёт ' +
          toneName(entry[i]) +
          '.';
  }
  const written = notation(q);
  const notes = written.notes.join(' · ');
  if (q.kind === 'intervals') {
    const a = q.answer[0],
      b = entry[0];
    return (
      notes +
      '. Расстояние в полутонах — ' +
      a +
      '. ' +
      (correct
        ? 'Повторите его от другой ноты.'
        : 'В вашем варианте ' + b + '. Прослушайте пары от одной опоры и сравните вторые ноты.')
    );
  }
  const formula = chordTones[q.answer[0]];
  const compare = chordTones[entry[0]];
  const i = formula.findIndex((x, j) => x !== compare[j]);
  return (
    notes +
    '. Основной тон ' +
    written.tonic +
    '. От него в полутонах ' +
    formula.join('–') +
    '. ' +
    (correct
      ? q.inversion
        ? 'Внизу звучит ' + written.notes[0] + '.'
        : 'Пропойте три нижних звука по очереди.'
      : 'Сравните расстояния в полутонах до одной и той же ступени. В образце ' +
        formula[i] +
        ', в вашем варианте ' +
        compare[i] +
        '.')
  );
}

export const ticket = ({ kind, level, seed }: Prompt): Prompt => ({ kind, level, seed });
export function signature(q: Card) {
  return [q.kind, q.level, q.root, q.inversion, ...q.answer].join('.');
}
export function deck(kind: Kind, level: Level, initial = seed()) {
  const cards: Card[] = [];
  const seen = new Set<string>();
  const draw = roller(initial);
  for (let i = 0; cards.length < 5 && i < 500; i++) {
    const q = card({ kind, level, seed: draw(0x100000000) });
    const k = signature(q);
    if (seen.has(k)) continue;
    // Avoid five changes of root with the same musical answer.
    if (
      (kind === 'intervals' || kind === 'chords') &&
      cards.filter((c) => c.answer[0] === q.answer[0]).length >= Math.ceil(5 / q.options.length)
    )
      continue;
    seen.add(k);
    cards.push(q);
  }
  if (cards.length !== 5) throw Error('Не удалось собрать пять разных заданий');
  return cards;
}
