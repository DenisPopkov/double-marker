import { goalSkills, type Profile, type PracticeLog } from './profile';

export type SchoolItem = {
  id: string;
  title: string;
  href: string;
  full?: string;
  level: number;
  chapters?: string[];
  goal?: string;
  size: number;
};
export type StudentShelf = {
  books: SchoolItem[];
  lessons: SchoolItem[];
  month: { day: number; title: string }[];
  programs?: { id: string; title: string; href: string; size: number }[];
  catalog?: Record<string, Pick<SchoolItem, 'title' | 'href'>>;
};
export type Assignment = { ref: string; title: string; href: string; tip: string; time: number };
export type PlanRow = {
  title: string;
  detail: string;
  href: string;
  ref: string;
  type: 'new' | 'repeat' | 'start' | 'end';
};

type Curriculum = Record<Profile['goal'], string[]>;
const foundations: Partial<Record<Profile['instrument'], string>> = {
  acoustic: 'p24',
  electric: 'p25',
  classical: 'p26',
  bass: 'p40',
};
const courses: Curriculum = {
  start: [
    'p01',
    'p02',
    'hands',
    'guitars',
    'sound',
    'p21',
    'rhythm',
    'notes',
    'p05',
    'p20',
    'p27',
    'p47',
    'p48',
  ],
  rhythm: ['p02', 'rhythm', 'p07', 'p22', 'p19', 'p30', 'p28', 'p32', 'p31', 'p35', 'p18', 'p43', 'p21'],
  chords: ['notes', 'p06', 'p20', 'p27', 'p11', 'p09', 'p10', 'p12', 'p28', 'p39', 'harmony', 'p17'],
  ear: ['p01', 'p04', 'p15', 'sound', 'p08', 'p13', 'p29', 'p16', 'p17', 'p33'],
  solo: ['p05', 'p04', 'p14', 'p22', 'p29', 'p36', 'p38', 'p09', 'p13', 'p23', 'p30', 'p37', 'p33', 'p34'],
  sound: [
    'sound',
    'guitars',
    'p48',
    'cables',
    'amps',
    'pedals',
    'processors',
    'p47',
    'p45',
    'p46',
    'p39',
    'p41',
  ],
  writing: [
    'p08',
    'p42',
    'p03',
    'p10',
    'p18',
    'p19',
    'p16',
    'p17',
    'p13',
    'harmony',
    'p45',
    'p46',
    'processors',
  ],
  stage: [
    'p02',
    'hands',
    'p07',
    'p43',
    'p44',
    'p19',
    'p30',
    'p18',
    'p17',
    'p23',
    'amps',
    'cables',
    'processors',
    'p45',
  ],
};
// Experienced players start with an application. Earlier lessons are still available for review.
const projects: Curriculum = {
  start: ['p36', 'p39', 'p28', 'p41', 'p37'],
  rhythm: ['p32', 'p31', 'p35', 'p07', 'p43'],
  chords: ['p12', 'p09', 'p27', 'p39', 'p16', 'p17'],
  ear: ['p15', 'p13', 'p33', 'p16'],
  solo: ['p38', 'p37', 'p33', 'p34', 'p36', 'p14'],
  sound: ['p48', 'p45', 'p46', 'processors', 'pedals'],
  writing: ['p42', 'p18', 'p16', 'p46'],
  stage: ['p43', 'p44', 'p30', 'p31', 'p35', 'p41'],
};
// Bassists can study timing, hearing, form and production with the whole band.
// Six-string fingering, introductory guitar lessons and the 30-day calendar stay separate.
const bassCourses: Curriculum = {
  start: ['p40', 'p02', 'rhythm', 'sound', 'p15', 'p43'],
  rhythm: ['p40', 'p02', 'rhythm', 'p07', 'p32', 'p43', 'p35'],
  chords: ['p40', 'p08', 'p10', 'p12', 'harmony', 'p15'],
  ear: ['p40', 'p15', 'p04', 'p08', 'sound'],
  solo: ['p40', 'p15', 'p04', 'p08', 'p29', 'p33'],
  sound: ['p40', 'sound', 'cables', 'amps', 'p48', 'p45', 'p46', 'processors'],
  writing: ['p40', 'p42', 'p18', 'p10', 'p43', 'p45', 'p46'],
  stage: ['p40', 'p43', 'p44', 'p32', 'p45', 'p46'],
};
const bassProjects: Curriculum = {
  start: ['p40'],
  rhythm: ['p32', 'p07'],
  chords: ['p10', 'p12'],
  ear: ['p15'],
  solo: ['p40', 'p33'],
  sound: ['p48', 'p45'],
  writing: ['p42', 'p18'],
  stage: ['p43', 'p44'],
};
const family = (id: string) => id.replace(/-\d+$/, '');
export function courseOrder({ goal, instrument, level }: Profile) {
  const focus = foundations[instrument];
  const skilled = level >= 2;
  if (instrument === 'bass') {
    return [...new Set([...(skilled ? bassProjects[goal] : []), ...bassCourses[goal], 'p02'])];
  }
  const choices: string[] = [];
  const unplugged = instrument === 'acoustic' || instrument === 'classical';
  if (instrument === 'none' && goal === 'start') choices.push('p01', 'p02', 'sound', 'guitars');
  if (goal === 'start') {
    if (skilled) {
      if (unplugged) choices.push('p28', 'p39');
      if (instrument === 'electric' && level === 3) choices.push('p37', 'p41');
    }
    if (!skilled && focus) choices.push(focus);
  }
  if (goal === 'sound') {
    if (instrument === 'electric' && level < 2) choices.push('p25', 'cables', 'amps', 'pedals');
    if (unplugged) choices.push('p47', 'sound', 'p45');
    if (level === 3) choices.push('p46');
  }
  if (level === 0 && focus && ['rhythm', 'chords', 'solo', 'stage'].includes(goal)) choices.push(focus);
  if (unplugged && skilled && goal === 'solo') choices.push(instrument === 'classical' ? 'p34' : 'p28', 'p39');
  if (unplugged && level > 0 && goal === 'rhythm') choices.push('p28');
  if (level === 3) {
    if (goal === 'solo' && !unplugged) choices.push('p37', 'p33');
    if (goal === 'rhythm') choices.push(instrument === 'electric' ? 'p35' : 'p32');
    if (goal === 'writing') choices.push('p18');
    if (goal === 'stage') choices.push('p44');
    if (goal === 'chords') choices.push('p16');
  }
  if (skilled) choices.push(...projects[goal]);
  if (level === 1 && goal === 'writing') choices.push('p42');
  if (level === 1 && goal === 'stage') choices.push('p43');
  if (level === 1 && goal === 'solo') choices.push('p14', 'p29');
  if (level === 1 && goal === 'rhythm') choices.push('p07');
  choices.push(...courses[goal]);
  if (focus) choices.push(focus);
  return [...new Set(choices)];
}
export function dueEntries(log: PracticeLog[], date: string) {
  const latest = new Map<string, PracticeLog>();
  for (const row of log) latest.set(row.source, row);
  return [...latest.values()]
    .filter((row) => Date.parse(date) - Date.parse(row.date) >= [0, 1, 3, 7][row.quality] * 86400000)
    .sort((a, b) => a.quality - b.quality || a.date.localeCompare(b.date));
}
export function suggest(
  shelf: StudentShelf,
  settings: Profile,
  done: Set<string>,
  log: PracticeLog[],
  date: string,
  positions: Record<string, number> = {},
) {
  const route = courseOrder(settings);
  const bass = settings.instrument === 'bass';
  const month = bass ? [] : shelf.month;
  const nextMonth = month.find((d) => !done.has('day-' + d.day));
  const relevant = (item: SchoolItem) => {
    if (bass) return route.includes(family(item.id));
    if (item.id === 'p40')
      return settings.instrument === 'none' || settings.goal === 'stage' || settings.goal === 'rhythm';
    if (settings.instrument !== 'none' && Object.values(foundations).includes(item.id))
      return item.id === foundations[settings.instrument];
    return true;
  };
  const score = (item: SchoolItem) => {
    const order = route.indexOf(family(item.id));
    const difficulty = Math.max(0, item.level - settings.level);
    // Start with the basics unless the reader is continuing a harder book.
    const needsBasics = settings.level === 0 && difficulty >= 2 && !positions[item.id];
    return (
      (order < 0 ? 60 : order * 2) + difficulty * 8 + (needsBasics ? 60 : 0) + (done.has(item.id) ? 180 : 0)
    );
  };
  const options = [...shelf.books, ...shelf.lessons].filter(relevant).sort((a, b) => score(a) - score(b));
  const queue: PlanRow[] = [];
  const push = (v: PlanRow) => {
    if (!queue.some((q) => q.ref === v.ref)) queue.push(v);
  };
  const dayRow = (day: { day: number; title: string }, type: PlanRow['type']): PlanRow => ({
    ref: 'day-' + day.day,
    title: day.title,
    href: '/school/month/?day=' + day.day,
    detail: 'День ' + day.day + ' из 30',
    type,
  });
  const row = (item: SchoolItem, type: PlanRow['type'], chapter = positions[item.id] || 1): PlanRow => {
    const n = Math.max(1, Math.min(item.chapters?.length ?? 1, Number.isInteger(chapter) ? chapter : 1));
    const detail = item.chapters ? item.title + ' · глава ' + n : item.goal || 'Практика';
    return {
      ref: item.chapters ? item.id + '-' + n : item.id,
      title: item.chapters?.[n - 1] || item.title,
      href: item.href + (item.chapters ? '?chapter=' + n : ''),
      detail:
        bass && item.id === 'p02'
          ? detail + ' · Прохлопайте ритм и сыграйте его на одной басовой струне.'
          : detail,
      type,
    };
  };
  const due = dueEntries(log, date).sort(
    (a, b) => Number(b.skill === goalSkills[settings.goal]) - Number(a.skill === goalSkills[settings.goal]),
  );
  for (const d of due) {
    const parts = d.source.match(/^(p(?:0[1-9]|[1-9]\d|100))-(\d{1,2})$/);
    const old = options.find((o) => o.id === (parts?.[1] || d.source));
    if (old && (!parts || old.chapters?.[Number(parts[2]) - 1]))
      push(row(old, 'repeat', parts ? Number(parts[2]) : undefined));
    const day = month.find((x) => 'day-' + x.day === d.source);
    if (day) push(dayRow(day, 'repeat'));
    if (queue.length) break;
  }
  const hasCourse = options.some((o) => o.id === foundations[settings.instrument] && !done.has(o.id));
  if (settings.goal === 'start' && settings.level < 2 && nextMonth && (!hasCourse || nextMonth.day > 1))
    push(dayRow(nextMonth, 'new'));
  const last = log.at(-1);
  for (const item of options) {
    const active = row(item, done.has(item.id) ? 'repeat' : 'new');
    if (last?.source === active.ref && last.quality >= 2 && item.chapters) {
      const c = (positions[item.id] || 1) + 1;
      if (c <= item.chapters.length) push(row(item, 'new', c));
    } else if (last?.source !== active.ref || last.quality === 1) push(active);
  }
  if (nextMonth) push(dayRow(nextMonth, 'new'));
  if (!queue.length && options.length) push(row(options[0], 'repeat'));
  if (!queue.length)
    push(
      bass
        ? {
            ref: 'p02-1',
            title: 'Четыре шага пульса',
            detail: 'Отметьте четверти хлопками и сыграйте их на одной струне баса.',
            type: 'start',
            href: '/read/ritm-i-taby/',
          }
        : {
            ref: 'p01-1',
            title: 'Первая чистая нота',
            detail: 'Вводное занятие',
            type: 'start',
            href: '/read/odna-nota/?chapter=1&intro=1',
          },
    );
  return queue;
}
const blocks: Record<Profile['minutes'], number[]> = {
  5: [1, 3, 1],
  15: [3, 9, 3],
  30: [5, 12, 8, 5],
  60: [8, 20, 15, 7, 10],
};
const warmups: Record<Profile['goal'], string> = {
  start: 'Проверьте строй, найдите шестую и первую струны, сыграйте по одной ноте.',
  rhythm: 'Отметьте четыре доли ногой. Хлопните только на второй и четвёртой.',
  chords: 'Без боя поставьте две знакомые формы и проверьте каждую струну.',
  ear: 'Пропойте открытый звук и проверьте себя повторным щипком.',
  solo: 'Сыграйте фразу медленно. Назовите первую и последнюю ноту.',
  sound: 'Начните с чистого звука. Зафиксируйте громкость для сравнения.',
  writing: 'Напойте короткий мотив. Запишите ритм четырьмя группами.',
  stage: 'Отсчитайте два такта и войдите с первой доли без паузы.',
};
export function schedule(settings: Profile, queue: PlanRow[]): Assignment[] {
  const durations = blocks[settings.minutes],
    focus = queue[0],
    alternate = queue[1] ?? focus;
  const warmup =
    settings.instrument === 'none'
      ? 'Послушайте начало примера. Повторите ритм хлопками, высоту голосом.'
      : settings.instrument === 'bass'
        ? 'Проверьте строй баса. Сыграйте четыре четверти на одной струне, останавливая каждую ноту перед следующим щипком.'
        : warmups[settings.goal];
  return durations.map((time, i) => {
    const pick = i === 2 && durations.length >= 4 ? alternate : focus;
    if (!i) return { ...focus, time, title: 'Подготовка', tip: warmup };
    if (i === durations.length - 1)
      return {
        ...focus,
        time,
        title: 'Проба по памяти',
        tip: 'Закройте пример. Повторите его, затем сравните с образцом и выберите один момент для следующего занятия.',
      };
    if (i === 3)
      return {
        ...focus,
        time,
        title: 'Пауза и разбор',
        tip: 'Отложите инструмент. Запишите, где меняется движение и какой звук должен получиться на этом месте.',
      };
    return {
      ...pick,
      time,
      tip:
        (pick.type === 'repeat' ? 'Вернитесь к прошлому занятию. ' : '') +
        pick.detail +
        (settings.instrument === 'none' ? ' · Начните на слух.' : ''),
    };
  });
}
