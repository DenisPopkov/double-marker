import type { Trainer } from '../data/tools';
import type { BookId } from '../data/catalog';

type Area = { title: string; lesson: string; tool: Trainer; book: BookId; query: string };
export const areas = {
  notes: {
    title: 'Ноты',
    lesson: 'notes-03',
    tool: 'scales',
    book: 'P01',
    query: '?root=C&scale=major&position=1',
  },
  neck: { title: 'Гриф', lesson: 'notes-01', tool: 'intervals', book: 'P05', query: '?from=6-0&to=1-0' },
  rhythm: { title: 'Ритм', lesson: 'rhythm-05', tool: 'rhythm', book: 'P02', query: '?value=half' },
  tabs: { title: 'Табулатуры', lesson: 'rhythm-02', tool: 'rhythm', book: 'P02', query: '?value=quarter' },
  intervals: {
    title: 'Интервалы',
    lesson: 'notes-07',
    tool: 'intervals',
    book: 'P04',
    query: '?from=3-2&to=2-5',
  },
  chords: { title: 'Аккорды', lesson: 'notes-08', tool: 'chord-finder', book: 'P06', query: '?shape=x02210' },
  scales: { title: 'Гаммы', lesson: 'harmony-01', tool: 'scales', book: 'P03', query: '?root=C&scale=major' },
  harmony: {
    title: 'Гармония',
    lesson: 'harmony-05',
    tool: 'chord-builder',
    book: 'P03',
    query: '?root=G&type=major',
  },
} as const satisfies Record<string, Area>;
export type AreaKey = keyof typeof areas;

// The second round checks a different application of each topic. A student
// who answered the first round correctly can go straight to that application.
export const applied = {
  notes: { ...areas.notes, tool: 'intervals', query: '?from=5-3&to=4-4&second=Gb' },
  neck: { ...areas.neck, lesson: 'notes-04', query: '?from=3-2&to=4-7' },
  rhythm: { ...areas.rhythm, lesson: 'rhythm-07', query: '?value=dotted-quarter' },
  tabs: { ...areas.tabs, lesson: 'rhythm-03', query: '?value=eighth' },
  intervals: { ...areas.intervals, lesson: 'notes-06', query: '?from=5-3&to=4-4&second=Gb' },
  chords: { ...areas.chords, lesson: 'notes-10', query: '?shape=xx2010' },
  scales: { ...areas.scales, lesson: 'harmony-07', query: '?root=A&scale=harmonic' },
  harmony: { ...areas.harmony, lesson: 'harmony-09', query: '?root=D&type=7' },
} as const satisfies Record<AreaKey, Area>;

export const extensions: Area[] = [
  { ...areas.intervals, lesson: 'notes-07', query: '?from=4-7&to=2-5' },
  { ...areas.chords, lesson: 'harmony-08', tool: 'chord-builder', query: '?root=C&type=maj7' },
  { ...areas.harmony, lesson: 'harmony-10', tool: 'scales', query: '?root=D&scale=dorian&labels=degrees' },
];
export const recommendations: Area[] = [...Object.values(areas), ...Object.values(applied), ...extensions];

export type Checkpoint = {
  area: AreaKey;
  ask: string;
  options: [string, string, string, string];
  correct: number;
  explain: string;
};

export const questions: Checkpoint[] = [
  {
    area: 'notes',
    ask: 'Какую ноту обозначают буквой B в международной записи?',
    options: ['Ля', 'Си', 'Си-бемоль', 'До'],
    correct: 1,
    explain: 'В международной системе A означает ля, B означает си, а си-бемоль записывают как B♭.',
  },
  {
    area: 'neck',
    ask: 'Какая открытая струна в стандартном строе даёт самую низкую ми?',
    options: ['Первая', 'Вторая', 'Пятая', 'Шестая'],
    correct: 3,
    explain: 'Шестая, самая толстая струна даёт E2. Открытая первая даёт E4 на две октавы выше.',
  },
  {
    area: 'rhythm',
    ask: 'Сколько четвертей занимает половинная нота без точки?',
    options: ['Две', 'Одну', 'Три', 'Четыре'],
    correct: 0,
    explain:
      'Целая делится на две половинные или четыре четверти. Значит, на каждую половинную приходятся две четверти.',
  },
  {
    area: 'tabs',
    ask: 'В табулатуре на верхней линии стоит 0. Что нужно сыграть?',
    options: [
      'Пауза на весь такт',
      'Открытая шестая струна',
      'Открытая первая струна',
      'Первая струна на первом ладу',
    ],
    correct: 2,
    explain: 'Верхняя линия соответствует первой, самой тонкой струне. Ноль означает открытую струну.',
  },
  {
    area: 'intervals',
    ask: 'Сколько полутонов в чистой квинте?',
    options: ['Пять', 'Семь', 'Восемь', 'Двенадцать'],
    correct: 1,
    explain:
      'Между «до» и «соль» вверх пять имён нот с учётом краёв. На одной струне этот путь занимает семь ладов.',
  },
  {
    area: 'chords',
    ask: 'Какие звуки образуют трезвучие Am?',
    options: ['Ля, до, ми', 'Ля, до-диез, ми', 'Ля, ре, ми', 'Ля, до, фа'],
    correct: 0,
    explain: 'Малая терция от ля даёт до, чистая квинта даёт ми. До-диез превратил бы аккорд в мажорный.',
  },
  {
    area: 'scales',
    ask: 'Какие ноты образуют полутон в гамме до мажор?',
    options: ['До и ре', 'Фа и соль', 'Ля и си', 'Ми и фа'],
    correct: 3,
    explain: 'В до мажоре полутоны расположены между ми и фа, а также между си и верхней до.',
  },
  {
    area: 'harmony',
    ask: 'Какой аккорд служит тоникой в тональности соль мажор?',
    options: ['C', 'D7', 'G', 'Em'],
    correct: 2,
    explain: 'Тоническое трезвучие строят от первой ступени. В соль мажоре это соль, си и ре.',
  },
  {
    area: 'notes',
    ask: 'Какой звук совпадёт с фа-диезом на равномерно темперированной гитаре в той же октаве?',
    options: ['Ми-диез', 'Соль', 'Соль-бемоль', 'Фа-бемоль'],
    correct: 2,
    explain:
      'Фа-диез выше фа на полутон, а соль-бемоль на полутон ниже соль. Эти две записи указывают на один лад.',
  },
  {
    area: 'neck',
    ask: 'Где на четвёртой струне взять ту же высоту, что на втором ладу третьей струны в стандартном строе?',
    options: ['На седьмом ладу', 'На четвёртом ладу', 'На пятом ладу', 'На двенадцатом ладу'],
    correct: 0,
    explain:
      'В обоих местах получается ля A3. Между открытыми четвёртой и третьей струнами пять полутонов, поэтому ко второму ладу прибавляем пять.',
  },
  {
    area: 'rhythm',
    ask: 'Сколько восьмых длится четверть с точкой?',
    options: ['Две', 'Три', 'Четыре', 'Шесть'],
    correct: 1,
    explain:
      'В четверти две восьмые. Точка добавляет половину исходной длительности, то есть ещё одну восьмую.',
  },
  {
    area: 'tabs',
    ask: 'Цифра 3 на первой линии табулатуры стоит точно над 1 на второй. Других знаков нет. Как начать звуки?',
    options: [
      'Сначала вторую струну',
      'Сначала первую струну',
      'Сыграть только третий лад',
      'Обе струны одновременно',
    ],
    correct: 3,
    explain:
      'Один вертикальный столбик задаёт общий момент начала. Числа указывают лады на соответствующих струнах.',
  },
  {
    area: 'intervals',
    ask: 'Как называется восходящий интервал от «до» до ближайшей «соль-бемоль»?',
    options: ['Увеличенная кварта', 'Чистая квинта', 'Малая секста', 'Уменьшённая квинта'],
    correct: 3,
    explain:
      'От «до» до «соль» включительно пять имён. Бемоль сужает чистую квинту на полутон. Увеличенная кварта звучала бы так же, но записывалась бы с фа-диезом.',
  },
  {
    area: 'chords',
    ask: 'Что означает обозначение C/E?',
    options: ['До минор', 'Два аккорда подряд', 'До мажор с ми в басу', 'Ми мажор с до в басу'],
    correct: 2,
    explain:
      'Буква справа от черты указывает бас. Ми является терцией аккорда C, поэтому перед нами первое обращение.',
  },
  {
    area: 'scales',
    ask: 'Какой звук нужно изменить в натуральном ля миноре, чтобы получить гармонический минор?',
    options: [
      'Соль повысить до соль-диеза',
      'Заменить до на до-диез',
      'Фа понизить до фа-бемоля',
      'Си понизить до си-бемоля',
    ],
    correct: 0,
    explain: 'Повышается только седьмая ступень. Между соль-диезом и верхней ля остаётся полутон.',
  },
  {
    area: 'harmony',
    ask: 'Какую роль чаще всего выполняет D7 перед G в обороте C, D7, G, C в до мажоре?',
    options: ['Тоника', 'Побочная доминанта к G', 'Субдоминанта до мажора', 'Параллельный минор'],
    correct: 1,
    explain:
      'Ре находится на пятой ступени от соль. В D7 звук фа-диез направляется к соль, поэтому D7 здесь служит доминантой к доминанте.',
  },
];

export type ResponseValue = number | null;
export function completed(answers: ResponseValue[]) {
  return (
    questions.length === answers.length &&
    questions.every((q, i) => {
      const value = answers[i];
      return value !== null && Number.isInteger(value) && value >= 0 && value < q.options.length;
    })
  );
}

export function assessment(answers: ResponseValue[]) {
  if (!completed(answers)) throw new RangeError('Нужен один ответ на каждый вопрос');
  const summary = (Object.keys(areas) as AreaKey[]).map((key) => {
    const items = questions.map((q, i) => ({ q, i })).filter(({ q }) => q.area === key);
    const foundational = items[0].q.correct !== answers[items[0].i];
    return {
      key,
      title: areas[key].title,
      total: items.length,
      points: items.filter(({ i, q }) => q.correct === answers[i]).length,
      foundational,
    };
  });
  const points = summary.reduce((sum, row) => sum + row.points, 0);
  const strengths = summary.filter((row) => row.points === row.total);
  const revisit = summary.filter((row) => row.points < row.total);
  const level =
    points <= 5
      ? 'Знакомство с основами'
      : points <= 10
        ? 'Первые навыки'
        : points <= 13
          ? 'Уверенная база'
          : 'Продвинутый уровень';
  const next =
    points === questions.length
      ? extensions
      : [...revisit]
          .sort((a, b) => a.points - b.points)
          .slice(0, 3)
          .map(({ key, foundational }) => (foundational ? areas[key] : applied[key]));
  return {
    points,
    percent: Math.round((100 * points) / questions.length),
    level,
    summary,
    strengths,
    revisit,
    next,
  };
}

export type Progress = { index: number; answers: ResponseValue[]; done: boolean };
export function freshQuiz(): Progress {
  return { index: 0, answers: questions.map(() => null), done: false };
}
export function readQuiz(data: string | null): Progress {
  if (!data) return freshQuiz();
  try {
    const { answers, index, done } = JSON.parse(data);
    if (
      !Array.isArray(answers) ||
      answers.length !== questions.length ||
      typeof done !== 'boolean' ||
      !Number.isInteger(index) ||
      index < 0 ||
      index >= questions.length
    )
      return freshQuiz();
    if (
      answers.some((value, i) =>
        value === null
          ? i < index
          : !Number.isInteger(value) || value < 0 || value >= questions[i].options.length,
      )
    )
      return freshQuiz();
    if (done && !completed(answers)) return freshQuiz();
    return { answers, index, done };
  } catch {
    return freshQuiz();
  }
}
