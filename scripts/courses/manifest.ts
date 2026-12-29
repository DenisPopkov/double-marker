import { leftFiles } from '../../src/school/orientation/editions';
import type { BookDetails } from '../../src/academy/model';
import type { ProgramCard } from '../../src/school/program-model';
import type { Lesson } from '../../src/data/lessons';
import type { Program } from '../../src/school/achievements/model';
export const referenceNames = {
  metronome: 'Метроном',
  rhythm: 'Длительности и паузы',
  'chord-finder': 'Определить аккорд',
  'chord-builder': 'Построить аккорд',
  intervals: 'Интервалы',
  scales: 'Гаммы',
  'capo-calculator': 'Каподастр',
  'circle-of-fifths': 'Квинтовый круг',
} as const;
export const tools = {
  academy: 'Карта навыков',
  month: 'Первые 30 дней',
  ...referenceNames,
  doctor: 'Разбор трудностей',
  practice: 'Репетиция по TAB',
  listener: 'Разбор своей игры',
  ear: 'Слуховой практикум',
  drills: 'Ритм и слух',
  tuner: 'Тюнер',
  race: 'Игра по табам',
  score: 'Редактор нот и TAB',
  generator: 'Генератор упражнений',
  chords: 'Атлас аккордов',
  harmony: 'Мастерская гармонии',
  band: 'Игра с группой',
  studio: 'Студия',
  parts: 'Устройство гитары',
  strings: 'Лаборатория струны',
  sound: 'Основы звука',
  setup: 'Настройка инструмента',
  chain: 'Путь сигнала',
  compare: 'Сравнение тембров',
  rig: 'Комбик и эффекты',
  notes: 'Заметки и выделения',
  coach: 'Помощник по главам',
  progress: 'Мой прогресс',
  achievements: 'Мои достижения',
} as const;
export type KitTool = keyof typeof tools;
export type Film = { number: number; chapter: number; title: string; book: string };
export type Kit = {
  art: { src: string; tone: string };
  map: { title: string; href: string }[];
  plan: ProgramCard & Program;
  description: string;
  books: BookDetails[];
  films: Film[];
  notes: { id: string; title: string }[];
  chapters: number;
  examples: number;
  lessons: Lesson[];
  totalChords: number;
  demos: Record<string, number>;
};
export const remote = 'https://denispopkov.github.io/double-marker';
export const videoFile = (n: number) => 'study-' + n + '.html';
// Preserve printed page fragments and leave neutral documents (e.g. practice logs) alone.
export function courseDocument(href: string, left: boolean) {
  const match = /^media\/([a-z0-9-]+)\/(book|print|left|left-print)\.pdf([?#].*)?$/.exec(href);
  if (!match) return href;
  const [, id, kind, suffix = ''] = match;
  const paper = kind.endsWith('print');
  const adapted = left && leftFiles(id)?.[Number(paper)];
  const name = adapted ? (paper ? 'left-print' : 'left') : paper ? 'print' : 'book';
  return 'media/' + id + '/' + name + '.pdf' + suffix;
}

export function route(kit: Kit, current: string, url: string): string {
  if (!url) return url;
  const printed = (id: string, s: string) => {
    const q = new URLSearchParams(s.split('#')[0]);
    const page = Number(q.get('paper'));
    return 'media/' + id + '/book.pdf' + (Number.isSafeInteger(page) && page > 0 ? '#page=' + page : '');
  };
  if (url.startsWith('?view=print') && /^p\d+$/.test(current)) return printed(current, url);
  if (!url.startsWith('/') || url.startsWith('//')) return url;
  const end = url.search(/[?#]/),
    path = end === -1 ? url : url.slice(0, end),
    tail = end === -1 ? '' : url.slice(end);
  if (
    path === '/school/offline/' ||
    path === '/' ||
    path === '/school/' ||
    path === '/library/' ||
    path === '/downloads/' ||
    path === '/programs/' ||
    path === '/programs/' + kit.plan.id + '/'
  )
    return (
      'index.html' +
      (tail === '#sync'
        ? '#transfer'
        : tail === '#results'
          ? '#practice'
          : tail === '#program'
            ? '#program'
            : '')
    );
  if (path === '/academy/') return 'academy.html' + tail;
  const reference = path.match(/^\/tools\/([a-z-]+)\/$/)?.[1];
  if (reference && Object.hasOwn(referenceNames, reference)) return reference + '.html' + tail;
  if (/^\/api\/school\/doctor\/[a-z-]+\/[ab]\.wav$/.test(path)) return path.slice(1);
  if (path === '/tools/') return 'index.html#practice';
  if (path === '/lessons/') return 'index.html#lessons';
  if (path === '/books/' || path === '/school/audiobooks/') return 'index.html#books';
  if (/^\/(?:assets|films|fonts|licenses)\//.test(path) || path === '/record-pcm.js' || path === '/mark.svg')
    return url.slice(1);
  const tool = path.match(/^\/school\/([a-z-]+)\/$/)?.[1];
  if (tool && Object.hasOwn(tools, tool)) {
    const q = new URLSearchParams(tail.split('#')[0]);
    if (
      (tool === 'practice' || tool === 'coach') &&
      q.has('book') &&
      !kit.books.some((b) => b.id === q.get('book'))
    )
      return remote + url;
    if (tool === 'practice' && !q.has('book')) return 'practice.html?book=' + kit.books[0].id;
    return tool + '.html' + tail;
  }
  const study = path.match(/^\/lessons\/practice-(\d{3})\/$/)?.[1];
  if (study && kit.films.some((f) => f.number === Number(study))) return videoFile(Number(study)) + tail;
  const lesson = kit.lessons.find((l) => l.href === path);
  if (lesson) return lesson.id + '.html' + tail;
  const b = kit.books.find((b) => path === '/read/' + b.slug + '/' || path === '/books/' + b.slug + '/');
  if (b) return tail.startsWith('?view=print') ? printed(b.id, tail) : b.id + '.html' + tail;
  const file = path.match(
    /^\/api\/editions\/([a-z0-9-]+)\/(file|print\.pdf|left(?:-print)?\.pdf|notebook\.pdf|speech\.mp3|demo\.mp4|tracks\.zip)$/,
  );
  if (file && file[2] === 'tracks.zip' && ['p45', 'p46'].includes(file[1]))
    return 'media/' + file[1] + '/tracks.zip';
  if (file && (kit.books.some((b) => b.id === file[1]) || kit.notes.some((b) => b.id === file[1])))
    return 'media/' + file[1] + '/' + (file[2] === 'file' ? 'book.pdf' : file[2]) + tail;
  return remote + url;
}
