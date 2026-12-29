import { z } from 'zod';
import type { EditionRef } from '../reader/edition-index';

export type Volume = EditionRef & { series: string; starts: number[]; level: string };
export type Selection = { book: string; chapter: number };
export type Basis = {
  id: string;
  title: string;
  goal: string;
  stages: (Selection & { period: string; task: string; pass: string })[];
};
export const deskKey = 'dm.teacher.v1';
export const fileLimit = 4 * 1024 * 1024;
export const maxSteps = 1858;
export const number = (n: number) => String(n).padStart(2, '0');
export const clean = (s: string) => s.toLowerCase().replaceAll('ё', 'е').trim();
const input = (n: number) =>
  z
    .string()
    .max(n)
    .refine((s) => !Array.from(s).some((c) => c.charCodeAt(0) < 32 && !'\t\n\r'.includes(c)));
const item = z.strictObject({
  book: z.string().regex(/^p(?:0[1-9]|[1-9]\d|100)$/),
  chapter: z.number().int().min(1).max(500),
  period: input(54),
  minutes: z.number().int().min(1).max(180),
  sessions: z.number().int().min(1).max(31),
  due: z.union([z.literal(''), z.iso.date()]),
  task: input(480),
  pass: input(300),
  quiz: z.union([z.literal(0), z.literal(1), z.literal(2)]),
  done: z.boolean(),
  note: input(500),
});
const syllabus = z.strictObject({
  title: input(96),
  goal: input(400),
  group: input(54),
  steps: z.array(item).max(maxSteps),
});
export type Step = z.infer<typeof item>;
export type Syllabus = z.infer<typeof syllabus>;
const storage = z.strictObject({ plans: z.array(syllabus).min(1), active: z.number().int().nonnegative() });
export type Desk = z.infer<typeof storage>;
const transfer = z.strictObject({
  format: z.literal('double-marker.syllabus'),
  version: z.literal(1),
  kind: z.enum(['student', 'teacher']),
  program: syllabus,
});
export const blank = (): Syllabus => ({ title: '', goal: '', group: '', steps: [] });
export const emptyDesk = (): Desk => ({ plans: [blank()], active: 0 });
export const titleOf = (v: Syllabus) => v.title.trim() || 'Моя программа';
export function step(r: Selection): Step {
  return {
    book: r.book,
    chapter: r.chapter,
    period: '',
    minutes: 15,
    sessions: 3,
    due: '',
    task: '',
    pass: '',
    quiz: 1,
    done: false,
    note: '',
  };
}
export const fromSample = (b: Basis): Syllabus => ({
  title: b.title,
  group: '',
  goal: b.goal,
  steps: b.stages.map((v) => ({ ...step(v), ...v })),
});
export function forStudent(plan: Syllabus, keepGroup = false): Syllabus {
  return {
    ...plan,
    group: keepGroup ? plan.group : '',
    steps: plan.steps.map((v) => ({ ...v, done: false, note: '' })),
  };
}
export function recordAt(books: Volume[], s: Selection) {
  const b = books.find((b) => s.book === b.id);
  const title = b?.chapters[s.chapter - 1];
  if (!b || !Number.isInteger(s.chapter) || !title) return;
  return { book: b, title, page: b.starts[s.chapter - 1], url: b.url + '?chapter=' + s.chapter };
}
export function fromSearch(params: URLSearchParams, books: Volume[]): Selection | undefined {
  const s = { book: params.get('book')?.toLowerCase() ?? '', chapter: Number(params.get('chapter')) };
  return recordAt(books, s) ? s : undefined;
}
export function parseDesk(v: unknown, books: Volume[]): Desk | undefined {
  const data = storage.safeParse(v);
  if (
    !data.success ||
    !data.data.plans[data.data.active] ||
    data.data.plans.some((plan) => plan.steps.some((s) => !recordAt(books, s)))
  )
    return;
  return data.data;
}
export function exportPlan(plan: Syllabus, privateCopy: boolean, keepGroup = false) {
  const program = privateCopy ? plan : forStudent(plan, keepGroup);
  const file = transfer.parse({
    format: 'double-marker.syllabus',
    version: 1,
    kind: privateCopy ? 'teacher' : 'student',
    program,
  });
  return JSON.stringify(file, null, 2);
}
export function importPlan(raw: string, books: Volume[]) {
  const invalid = () =>
    new Error('Нужен JSON программы из режима преподавателя. Проверьте версию, книги и номера глав.');
  if (!raw || new TextEncoder().encode(raw).length > fileLimit) throw invalid();
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw invalid();
  }
  const data = transfer.safeParse(value);
  if (!data.success || data.data.program.steps.some((s) => !recordAt(books, s))) throw invalid();
  if (data.data.kind === 'student') return { ...data.data, program: forStudent(data.data.program, true) };
  return data.data;
}
export function move<T>(list: T[], from: number, to: number): T[] {
  if (
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    from < 0 ||
    from >= list.length ||
    to < 0 ||
    to >= list.length ||
    from === to
  )
    return list;
  const copy = list.slice();
  copy.splice(to, 0, ...copy.splice(from, 1));
  return copy;
}
export const homeworkTime = (plan: Syllabus) => plan.steps.reduce((n, s) => n + s.minutes * s.sessions, 0);
export const period = (s: Step, i: number) => s.period.trim() || 'Занятие ' + (i + 1);
export const due = (s: string) => (s ? s.split('-').reverse().join('.') : '');
export function rows(books: Volume[]) {
  return books.flatMap((book) =>
    book.chapters.map((title, i) => ({
      book: book.id,
      chapter: i + 1,
      title,
      volume: book,
      search: clean([book.id, book.title, book.series, title].join(' ')),
    })),
  );
}
export function filterRows(list: ReturnType<typeof rows>, book: string, q: string) {
  const terms = clean(q).split(/\s+/).filter(Boolean);
  return list.filter((v) => (!book || v.book === book) && terms.every((t) => v.search.includes(t)));
}
export function corrected(plan: Syllabus, index: number, value: Partial<Step>) {
  return { ...plan, steps: plan.steps.map((s, i) => (i === index ? { ...s, ...value } : s)) };
}
export const canonical = 'https://denispopkov.github.io/double-marker';
export function urlFor(books: Volume[], s: Step) {
  const ref = recordAt(books, s);
  if (!ref) throw Error('Нет такой главы');
  return canonical + ref.url + (s.quiz ? '&task=' + s.quiz : '');
}
