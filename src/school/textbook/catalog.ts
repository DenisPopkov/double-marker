import type { Figure } from '../../academy/model';
export const kinds = {
  lesson: 'Урок',
  chapter: 'Глава',
  sheet: 'Лист',
  question: 'Задание',
  word: 'Термин',
  stage: 'Этап',
};
export type Kind = keyof typeof kinds;
export type Unit = [title: string, sheets: string[], questions: string[]];
export type Volume = { id: string; title: string; level: number; url: string; units: Unit[] };
export type Lesson = { id: string; title: string; group: string; href: string; level: number; minutes: number };
export type Term = { id: string; name: string; section: string; aliases: string };
export type Program = {
  id: string;
  title: string;
  goal: string;
  stages: { ref: string; period: string; task: string; pass: string }[];
};
export type Index = { books: Volume[]; lessons: Lesson[]; words: Term[]; programs: Program[] };
export type Row = {
  ref: string;
  kind: Kind;
  title: string;
  about: string;
  href: string;
  words: string;
  level?: number;
  book?: string;
  chapter?: number;
  leaf?: number;
  quiz?: number;
  batch?: string;
  task?: string;
  pass?: string;
  program?: string;
};
export type Art = { title: string; description: string; legend: string; svg: string };
export type ShortLesson = {
  art?: Art;
  figures?: Figure[];
  id: string;
  lead: string;
  body: string[];
  steps: string[];
  mistake: string;
  question: string;
  answer: string;
  choices?: string[];
  video?: string;
  minutes: number;
};
export type Gloss = {
  id: string;
  brief: string;
  example: string;
  lesson: { title: string; chapter: string; href: string };
};
export type Batch = { lessons: ShortLesson[]; words: Gloss[] };
export const batchName = (key: 'words' | 'lessons', i: number) => key + '-' + Math.floor(i / 32);
export const stageRef = (id: string, index: number) => 'stage.' + id + '.' + (index + 1);
export const normalize = (s: string) =>
  s.toLowerCase().replaceAll('ё', 'е').replaceAll('♯', '#').replaceAll('♭', 'b').replace(/\s+/g, ' ').trim();
export function directory(index: Index) {
  const map = new Map<string, Row>();
  function add(row: Omit<Row, 'words'>, synonyms = '') {
    if (map.has(row.ref)) throw Error('Повторный код ' + row.ref);
    const words = normalize([row.title, row.about, row.ref, synonyms].join(' '));
    map.set(row.ref, { ...row, words });
  }
  index.lessons.forEach((l, i) =>
    add({
      ref: l.id,
      title: l.title,
      about: l.group + ' · ' + l.minutes + ' мин',
      kind: 'lesson',
      href: l.href,
      level: l.level,
      batch: batchName('lessons', i),
    }),
  );
  for (const b of index.books)
    b.units.forEach(([title, sheets, tasks], i) => {
      const chapter = i + 1,
        ref = b.id + '.' + chapter,
        href = b.url + '?chapter=' + chapter;
      const about = b.id.toUpperCase() + ' · ' + b.title + ' · Глава ' + chapter;
      const common = { book: b.id, chapter, level: b.level };
      add({ ...common, ref, kind: 'chapter', title, about, href });
      sheets.forEach((s, k) =>
        add(
          {
            ...common,
            ref: ref + '.' + (k + 1),
            kind: 'sheet',
            title: s,
            about: about + ' · Лист ' + (k + 1),
            href: href + '&sheet=' + (k + 1),
            leaf: k + 1,
          },
          title,
        ),
      );
      tasks.forEach((s, k) =>
        add(
          {
            ...common,
            ref: ref + '.q' + (k + 1),
            kind: 'question',
            title: s,
            about: about + ' · Задание ' + (k + 1),
            href: href + '&task=' + (k + 1),
            quiz: k + 1,
          },
          title,
        ),
      );
    });
  index.words.forEach((w, i) =>
    add(
      {
        ref: 'word.' + w.id,
        kind: 'word',
        title: w.name,
        about: w.section,
        href: '/school/glossary/?word=' + w.id,
        batch: batchName('words', i),
      },
      w.aliases,
    ),
  );
  for (const prog of index.programs)
    prog.stages.forEach(({ ref, period, task, pass }, j) => {
      const source = map.get(ref);
      if (!source) throw Error('Нет главы ' + ref);
      add(
        {
          ...source,
          ref: stageRef(prog.id, j),
          about: prog.title + ' · Этап ' + (j + 1) + ' · ' + period,
          kind: 'stage',
          task,
          pass,
          program: prog.id,
        },
        source.about,
      );
    });
  return map;
}
export type Filters = { q: string; kind: Kind | 'all' | 'saved'; level: string; book: string; program: string };
export const initial: Filters = { q: '', kind: 'all', level: '', book: '', program: '' };
export function find(rows: Row[], f: Filters, saved: Set<string>) {
  const tokens = normalize(f.q).split(' ').filter(Boolean);
  const found = rows.filter(
    (row) =>
      (f.kind === 'saved' ? saved.has(row.ref) : f.kind === 'all' || row.kind === f.kind) &&
      (!f.level || String(row.level) === f.level) &&
      (!f.book || row.book === f.book) &&
      (!f.program || row.program === f.program) &&
      tokens.every((t) => row.words.includes(t)),
  );
  if (tokens.length) {
    const rank = (r: Row) =>
      r.ref === normalize(f.q)
        ? -2
        : normalize(r.title) === normalize(f.q)
          ? -1
          : tokens.reduce((sum, t) => sum + +!normalize(r.title).includes(t), 0);
    return found
      .map((row) => ({ row, rank: rank(row) }))
      .sort((a, b) => a.rank - b.rank)
      .map((v) => v.row);
  }
  return found;
}
