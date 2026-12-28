import { scaleTones } from '../../music/scales';
import { wrap, russian } from '../../music/theory';
import { noteAt } from '../../music/guitar';
import { fingerings } from './fingering';

export const harmonyKey = 'dm.harmony.project.v1';
export const maxBars = 32;
export const titleLimit = 64;
export const fileLimit = 16384;
export const modes = {
  major: 'Мажор',
  minor: 'Натуральный минор',
  harmonicMinor: 'Гармонический минор',
};
export const meters = { '4/4': 8, '3/4': 6, '6/8': 6 };
export type Mode = keyof typeof modes;
export type Meter = keyof typeof meters;
export type HarmonyBar = {
  degree: number;
  seventh: boolean;
  inversion: number;
  shape: number;
};
export type HarmonyDraft = {
  title: string;
  tonic: number;
  mode: Mode;
  meter: Meter;
  bpm: number;
  capo: number;
  bars: HarmonyBar[];
};
export type ProgressionBar = HarmonyBar & {
  name: string;
  form: string;
  roman: string;
  root: number;
  bass: number;
  notes: string[];
  midi: number[];
  frets: (number | null)[];
  fingers: (number | null)[];
  eighths: number;
};
export type Progression = Omit<HarmonyDraft, 'bars'> & { bars: ProgressionBar[] };

const major = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const minor = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B'];
export const romans = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
export const bassRoles = ['Основной тон', 'Терция', 'Квинта', 'Септима'];
export const inversions = ['Основной вид', 'Первое обращение', 'Второе обращение', 'Третье обращение'];
export function tonicName(tonic: number, mode: Mode) {
  return (mode === 'major' ? major : minor)[wrap(tonic)];
}
export function keyTitle(tonic: number, mode: Mode) {
  return russian(tonicName(tonic, mode)) + ' ' + modes[mode].toLowerCase();
}
export function tones(tonic: number, mode: Mode) {
  return scaleTones(tonicName(tonic, mode), mode === 'harmonicMinor' ? 'harmonic' : mode);
}

const quality: Record<string, [symbol: string, name: string, romanSuffix: string]> = {
  '0,4,7': ['', 'Мажорное трезвучие', ''],
  '0,3,7': ['m', 'Минорное трезвучие', ''],
  '0,3,6': ['dim', 'Уменьшённое трезвучие', '°'],
  '0,4,8': ['aug', 'Увеличенное трезвучие', '+'],
  '0,4,7,11': ['maj7', 'Большой мажорный септаккорд', 'maj7'],
  '0,3,7,10': ['m7', 'Малый минорный септаккорд', '7'],
  '0,4,7,10': ['7', 'Мажорное трезвучие с малой септимой', '7'],
  '0,3,6,10': ['m7♭5', 'Полууменьшённый септаккорд', 'ø7'],
  '0,3,6,9': ['dim7', 'Уменьшённый септаккорд', '°7'],
  '0,3,7,11': ['mMaj7', 'Минорное трезвучие с большой септимой', 'maj7'],
  '0,4,8,11': ['maj7♯5', 'Увеличенное трезвучие с большой септимой', '+maj7'],
};

function spelling(tonic: number, mode: Mode, bar: HarmonyBar) {
  const scale = tones(tonic, mode);
  const indices = Array.from({ length: bar.seventh ? 4 : 3 }, (_, index) =>
    wrap(bar.degree - 1 + 2 * index, 7),
  );
  const chord = indices.map((i) => scale[i]);
  const intervals = chord.map((t) => wrap(t.pc - chord[0].pc));
  const [suffix, kind, sign] = quality[intervals.join(',')];
  const roman = romans[bar.degree - 1];
  const name = chord[0].note + suffix + (bar.inversion ? '/' + chord[bar.inversion].note : '');
  return {
    name,
    kind,
    roman: (intervals[1] === 3 ? roman.toLowerCase() : roman) + sign,
    scale,
    chord,
    intervals,
    indices,
  };
}

export function chordInfo(draft: Pick<HarmonyDraft, 'tonic' | 'mode' | 'capo'>, bar: HarmonyBar) {
  const sound = spelling(draft.tonic, draft.mode, bar);
  const form = draft.capo === 0 ? sound : spelling(draft.tonic - draft.capo, draft.mode, bar);
  const options = fingerings(
    form.chord.map((t) => t.pc),
    form.chord[bar.inversion].pc,
  );
  const shape = options[bar.shape];
  const midi = shape.frets.flatMap((f, i) => (f === null ? [] : [noteAt(6 - i, f + draft.capo).midi]));
  return { ...sound, form: form.name, options, shape, midi };
}
export function exportProgression(draft: HarmonyDraft): Progression {
  const d = validate(draft);
  return {
    ...d,
    bars: d.bars.map((bar) => {
      const item = chordInfo(d, bar);
      return {
        ...bar,
        name: item.name,
        form: item.form,
        roman: item.roman,
        root: item.chord[0].pc,
        bass: item.chord[bar.inversion].pc,
        notes: item.chord.map((t) => t.note),
        midi: item.midi,
        frets: [...item.shape.frets],
        fingers: [...item.shape.fingers],
        eighths: meters[d.meter],
      };
    }),
  };
}

export function barOf(degree: number, seventh = false, inversion = 0, shape = 0): HarmonyBar {
  return { degree, seventh, inversion, shape };
}
export function defaultDraft(): HarmonyDraft {
  return {
    title: 'Возвращение к тонике',
    tonic: 0,
    mode: 'major',
    meter: '4/4',
    bpm: 80,
    capo: 0,
    bars: [barOf(1), barOf(2, false, 1), barOf(5, true), barOf(1)],
  };
}
export function transpose(draft: HarmonyDraft, steps: number): HarmonyDraft {
  if (!Number.isInteger(steps)) throw Error('Укажите число полутонов.');
  return { ...draft, tonic: wrap(draft.tonic + steps) };
}
export function capoChoices(draft: Pick<HarmonyDraft, 'tonic' | 'mode' | 'bars'>) {
  return Array.from({ length: 13 }, (_, capo) => {
    const options = draft.bars.map((bar) => chordInfo({ ...draft, capo }, bar));
    const barres = options.filter((o) => o.shape.barre).length;
    const open = options.filter((o) => o.shape.frets.includes(0)).length;
    const difficulty = options.reduce((n, o) => n + o.shape.effort, 0) / options.length + capo * 0.32;
    return { capo, open, barres, difficulty, forms: options.map((o) => o.form) };
  }).sort((a, b) => a.difficulty - b.difficulty);
}

type Pair = [string, string];
const majorRoles: Pair[] = [
  ['Тоника', 'Опора тональности. Для ясной точки сравните основное положение с терцией в басу.'],
  [
    'Подготовка доминанты',
    'Общие с IV ступенью ноты дают мягкий ход к V. Попробуйте поставить перед доминантой именно этот аккорд.',
  ],
  [
    'Связь с тоникой',
    'Терция и квинта тоники остаются в трезвучии III. Оно может продолжить звучание I или направить к VI.',
  ],
  ['Субдоминанта', 'Открывает движение от тоники. Сыграйте IV перед V и сравните с прямым возвратом IV в I.'],
  [
    'Доминанта',
    'Терция аккорда лежит на полутон ниже тоники. Поднимите её на соседнюю ступень в момент возвращения.',
  ],
  [
    'Замена тоники',
    'Два звука общие с тоническим трезвучием. После V эта замена задерживает ожидаемое окончание.',
  ],
  ['Вводный аккорд', 'Корень аккорда лежит прямо под тоникой. Спойте этот полутон над сменой VII и I.'],
];
const minorRoles: Pair[] = [
  ['Тоника', 'Домашняя опора минора. Малая терция отличает её от одноимённого мажора.'],
  [
    'Подготовка доминанты',
    'Уменьшённая квинта даёт напряжение. Сравните переходы со II на V и со II прямо на I.',
  ],
  [
    'Параллельный мажор',
    'Новый мажорный центр можно подчеркнуть ходом VII в III. Для возвращения в минор добавьте IV и I.',
  ],
  [
    'Субдоминанта',
    'Трезвучие на IV ступени сохраняет минорный характер. Попробуйте подвести им V или вернуться прямо на I.',
  ],
  [
    'Минорная доминанта',
    'Терция этого аккорда на целый тон ниже тоники. В гармоническом миноре она поднимется и потянется домой сильнее.',
  ],
  ['Переход к IV или II', 'В трезвучиях I и VI есть два общих звука. Отсюда удобно перейти к субдоминанте.'],
  [
    'Мажорная VII',
    'До тоники от основного тона аккорда целый тон. Послушайте мягкий возврат на I или ход через III.',
  ],
];
export function roleOf(mode: Mode, bar: HarmonyBar): Pair {
  if (mode === 'major') return majorRoles[bar.degree - 1];
  if (mode === 'harmonicMinor') {
    if (bar.degree === 1 && bar.seventh)
      return [
        'Окрашенная тоника',
        'Большая септима добавляет к минорной опоре вводный тон. Сравните с тем же аккордом без септимы.',
      ];
    if (bar.degree === 3)
      return [
        'Увеличенное трезвучие',
        'Повышенная VII изменила квинту аккорда на III. Проведите эту квинту вверх к тонике, сохранив терцию и основной тон.',
      ];
    if (bar.degree === 5) return majorRoles[4];
    if (bar.degree === 7) return majorRoles[6];
  }
  return minorRoles[bar.degree - 1];
}
export function describeLink(a: ProgressionBar, b: ProgressionBar, mode: Mode) {
  const shared = a.notes.filter((note) => b.notes.includes(note));
  const distance = b.midi[0] - a.midi[0];
  let cue = shared.length
    ? 'Спойте общую ноту ' + shared[0] + ' без новой атаки при смене.'
    : 'Сыграйте одни нижние ноты, затем добавьте верхние голоса.';
  if (a.degree === 5 && b.degree === 1) {
    cue =
      mode === 'minor'
        ? 'От терции ' +
          a.notes[1] +
          ' к тонике ' +
          b.notes[0] +
          ' целый тон. Поднимите VII в гармоническом миноре и сравните.'
        : 'Вводный тон ' +
          a.notes[1] +
          ' ведёт на полутон вверх к ' +
          b.notes[0] +
          '.' +
          (a.seventh ? ' Септима ' + a.notes[3] + ' может опуститься к ' + b.notes[1] + '.' : '');
  } else if (a.degree === 7 && b.degree === 1 && mode !== 'minor') {
    cue = 'Проведите ' + a.notes[0] + ' на полутон вверх к ' + b.notes[0] + '. Это разрешение вводного тона.';
  } else if (a.degree === 5 && b.degree === 6 && mode !== 'minor') {
    cue =
      'Попробуйте прерванный оборот. Вместо тоники после доминанты вступает VI, сохраняя два звука тонического трезвучия.';
  }
  return { shared, distance, cue };
}

function objectHas(value: unknown, keys: string[]): value is Record<string, unknown> {
  return (
    !!value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.keys(value).length === keys.length &&
    keys.every((k) => Object.hasOwn(value, k))
  );
}
function integer(value: unknown, from: number, to: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= from && value <= to;
}
const invalid = 'Выберите файл мастерской гармонии с правильными аккордами и настройками.';
function validate(value: unknown): HarmonyDraft {
  if (
    !objectHas(value, ['tonic', 'mode', 'meter', 'bpm', 'capo', 'title', 'bars']) ||
    !integer(value.tonic, 0, 11) ||
    !integer(value.capo, 0, 12) ||
    !integer(value.bpm, 40, 180) ||
    typeof value.mode !== 'string' ||
    !Object.hasOwn(modes, value.mode) ||
    typeof value.meter !== 'string' ||
    !Object.hasOwn(meters, value.meter) ||
    typeof value.title !== 'string' ||
    !value.title.trim() ||
    value.title.length > titleLimit ||
    /[\p{Cc}\p{Cf}\p{Cs}<>]/u.test(value.title) ||
    !Array.isArray(value.bars) ||
    !integer(value.bars.length, 1, maxBars)
  )
    throw Error(invalid);
  const bars = value.bars.map((bar): HarmonyBar => {
    if (
      !objectHas(bar, ['degree', 'seventh', 'inversion', 'shape']) ||
      !integer(bar.degree, 1, 7) ||
      typeof bar.seventh !== 'boolean' ||
      !integer(bar.inversion, 0, bar.seventh ? 3 : 2) ||
      !integer(bar.shape, 0, 2)
    )
      throw Error(invalid);
    return barOf(bar.degree, bar.seventh, bar.inversion, bar.shape);
  });
  return {
    title: value.title.trim(),
    tonic: value.tonic,
    mode: value.mode as Mode,
    meter: value.meter as Meter,
    bpm: value.bpm,
    capo: value.capo,
    bars,
  };
}
const format = 'dm.harmony.v1';
export function writeDraft(draft: HarmonyDraft) {
  return JSON.stringify({ format, project: validate(draft) }, null, 2);
}
export function readDraft(json: string): HarmonyDraft {
  if (typeof json !== 'string' || json.length > fileLimit) throw Error(invalid);
  let body: unknown;
  try {
    body = JSON.parse(json);
  } catch {
    throw Error(invalid);
  }
  if (!objectHas(body, ['format', 'project']) || body.format !== format) throw Error(invalid);
  return validate(body.project);
}

// Compare actual bass octaves, not just pitch classes. The proposal changes
// exactly the selected bar and never substitutes a different harmony.
export function nearerBass(draft: HarmonyDraft, index: number) {
  if (draft.bars.length < 2) return;
  const reference = index === draft.bars.length - 1 ? index - 1 : index + 1;
  const bar = draft.bars[index];
  const target = chordInfo(draft, draft.bars[reference]).midi[0];
  const previous = Math.abs(chordInfo(draft, bar).midi[0] - target);
  let best: { bar: HarmonyBar; label: string; distance: number; effort: number } | undefined;
  for (let inversion = 0; inversion < (bar.seventh ? 4 : 3); inversion++) {
    const candidate = barOf(bar.degree, bar.seventh, inversion);
    const voice = chordInfo(draft, candidate);
    for (const [shape, grip] of voice.options.entries()) {
      const i = grip.frets.findIndex((x) => x !== null);
      const bass = noteAt(6 - i, grip.frets[i]! + draft.capo).midi;
      const distance = Math.abs(bass - target);
      if (distance >= previous) continue;
      if (!best || distance < best.distance || (distance === best.distance && grip.effort < best.effort)) {
        best = { bar: { ...candidate, shape }, label: voice.name, distance, effort: grip.effort };
      }
    }
  }
  return best;
}
