import { z } from 'zod';
import type { FastifyInstance } from 'fastify';
import { throttle } from '../http';
import type { Unit } from '../press/kit';
import { termsFor } from './glossary';
import type { Answer, Card, ChapterRef, Guide } from '../../src/school/coach/types';
import type { Term } from '../../src/school/notebook-model';

// Only these editorial details are missing from the chapter already loaded
// by the reader. The worker never has to import the manuscripts of other books.
export type ChapterDetails = ChapterRef & {
  code: string;
  title: string;
  link: string;
  page: number;
  final: boolean;
  check?: string;
  marked?: string;
};
type Section = ChapterDetails & { u: Unit; terms: Term[] };

export function guideFor(doc: Section): Guide | undefined {
  const { book, chapter, title, page, u, link } = doc;
  const marked = doc.marked;
  if (!marked) return;
  const examples = [...u.audio, ...u.sheets.flatMap((s) => s.audio)];
  const pitches = [
    ...new Set(
      examples
        .flatMap((c) => c.events.flatMap((e) => e[0]))
        .filter((n) => Number.isInteger(n) && n >= 24 && n <= 94),
    ),
  ];
  return {
    book,
    chapter,
    page,
    title,
    name: u.title,
    href: link,
    paper: link.split('?')[0] + '?view=print&paper=' + page,
    marked,
    detail: u.prose[1],
    example: u.example,
    pitches,
  };
}
export function normalize(x: string) {
  return x.toLowerCase().replaceAll('ё', 'е').trim();
}
export const terms = (s: string) => normalize(s).match(/[а-яa-z0-9]+/g) ?? [];
export const trim = (s: string, n = 395) => (s.length > n ? s.slice(0, n).replace(/\s+\S*$/, '') + '…' : s);
export const topicSkip = new Set([
  'есть',
  'такое',
  'гитаре',
  'гитару',
  'гитара',
  'надо',
  'как',
  'зачем',
  'почему',
  'что',
  'для',
  'моему',
  'можно',
  'меня',
  'объясни',
  'глава',
  'пожалуйста',
  'простыми',
  'словами',
  'покажи',
  'понять',
  'сыграть',
  'играть',
  'хочу',
  'значит',
  'такой',
  'пока',
  'тоже',
]);
export function rank(s: string, q: string) {
  const line = normalize(s);
  return terms(q)
    .filter((t) => t.length > 2 && !topicSkip.has(t))
    .reduce(
      (n, t) => n + (line.includes(t) ? 4 : line.includes(t.slice(0, Math.min(6, t.length - 1))) ? 2 : 0),
      0,
    );
}
export function passage(lines: string[], q: string) {
  const options = lines.filter(Boolean).map((s, i) => ({ s, score: rank(s, q) - i * 0.01 }));
  return trim(options.sort((a, b) => b.score - a.score)[0]?.s ?? '');
}
export function fromChapter(doc: Section, q: string, term?: Term): Card {
  const { book, chapter, code, title, link, page, u } = doc;
  const exercise = u.tryIt;
  return {
    title: term?.name ?? u.title,
    source: code + ' · ' + title + ' · гл. ' + chapter + (page ? ' · с. ' + page : ''),
    href: link,
    context: { book, chapter },
    term,
    body: term?.brief ?? passage(u.prose, q),
    example: term?.listen ?? trim(u.example, 330),
    exercise: trim(exercise, 355),
    check:
      doc.check ??
      'Сыграйте тот же пример без подсказки и проверьте себя в конце главы. Назовите одно отличие от образца.',
    practice: link + '&practice=1',
    next: !doc.final ? { book, chapter: chapter + 1 } : undefined,
  };
}
export function chapterAnswer(q: string, d?: Section): Answer {
  if (!d) return { also: [] };
  const general =
    /^(?:объясни(?: проще| простыми словами| эту главу| эту главу проще)?|можно проще|проще|не понял[а]?|дай (?:еще )?упражнение|другое упражнение|помоги с трудностью|о чем (?:эта|следующая) глава|покажи пример|как выполнить упражнение|разбери (?:пример|главу))[?!. ]*$/.test(
      q,
    );
  const term = termsFor(q).find((t) => d.terms.includes(t));
  if (!general && !term && !rank([d.u.title, ...d.u.prose, d.u.example, d.u.tryIt].join(' '), q))
    return { also: [] };
  const card = fromChapter(d, q, term);
  return { card, also: [] };
}
export function readSection(question: string, info: ChapterDetails, u: Unit): Answer {
  const doc = { ...info, u, terms: chapterTerms(u) };
  const result = chapterAnswer(normalize(question), doc);
  if (result.card) result.card.guide = guideFor(doc);
  return result;
}
export function chapterTerms(u: Unit) {
  return termsFor([...u.prose, u.example, u.tryIt].join(' '));
}
export function coachEndpoint(
  app: FastifyInstance,
  respond: (question: string, context?: ChapterRef) => Answer,
) {
  app.post('/api/school/coach', throttle(80), async (req) => {
    const body = z
      .strictObject({
        query: z.string().trim().min(2).max(100),
        context: z
          .strictObject({
            book: z.string().regex(/^p(?:0[1-9]|[1-9]\d|100)$/),
            chapter: z.int().min(1).max(99),
          })
          .optional(),
      })
      .parse(req.body);
    return respond(body.query, body.context);
  });
}
