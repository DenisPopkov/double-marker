import { z } from 'zod';
import type { FastifyInstance } from 'fastify';
import { throttle } from '../http';
import { works } from '../press';
import { paginate } from '../press/pagination';
import { bookForProduct } from '../../src/data/catalog';
import { readPath } from '../../src/data/presentation';
import { lessonItem as lessonById } from '../../src/data/studies';
import { termsFor, dictionary } from './glossary';
import { exams } from './exams';
import { lookUp } from './find';
import { foundations } from './coach-foundations';
import { month } from './month';
import { doctorCases } from './doctor-data';
import plain from './plain.json';
import {
  chapterRef,
  monthReading,
  issueReading,
  firstReading,
  termReading,
  lessonChapter,
} from './coach-reading';
import type { Card, Answer, ChapterRef, Guide } from '../../src/school/coach/types';
import type { Match } from '../../src/school/results';
import type { Term } from '../../src/school/notebook-model';

// Use exactly the reader's glossary. The model returns
// a short extract and a study action. Neither an answer key nor a manuscript
// object is ever serialized, even when the reader owns the book.
const abridged: Record<string, Record<string, string>> = plain;
const documents = works.flatMap((work) => {
  const book = work.id.toLowerCase(),
    b = bookForProduct(book);
  if (!b) return [];
  const pages = paginate(work);
  return work.units.map((u, i) => {
    const terms = termsFor([...u.prose, u.example, u.tryIt].join(' '));
    const page = 1 + pages.findIndex((p) => p.kind === 'lesson' && p.index === i);
    const link = readPath(b) + '?chapter=' + (i + 1);
    return { book, chapter: i + 1, work, title: b.title, link, page, u, terms, pages };
  });
});
type Document = (typeof documents)[number];
const findChapter = ({ book, chapter }: ChapterRef) =>
  documents.find((d) => d.book === book && d.chapter === chapter);
function guideFor(doc: Document): Guide | undefined {
  const { book, chapter, title, page, u, link } = doc;
  const marked = abridged[book]?.[u.title];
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
function normalize(x: string) {
  return x.toLowerCase().replaceAll('ё', 'е').trim();
}
const terms = (s: string) => normalize(s).match(/[а-яa-z0-9]+/g) ?? [];
const trim = (s: string, n = 395) => (s.length > n ? s.slice(0, n).replace(/\s+\S*$/, '') + '…' : s);
const topicSkip = new Set([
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
function rank(s: string, q: string) {
  const line = normalize(s);
  return terms(q)
    .filter((t) => t.length > 2 && !topicSkip.has(t))
    .reduce(
      (n, t) => n + (line.includes(t) ? 4 : line.includes(t.slice(0, Math.min(6, t.length - 1))) ? 2 : 0),
      0,
    );
}
function passage(lines: string[], q: string) {
  const options = lines.filter(Boolean).map((s, i) => ({ s, score: rank(s, q) - i * 0.01 }));
  return trim(options.sort((a, b) => b.score - a.score)[0]?.s ?? '');
}
function fromChapter(doc: Document, q: string, term?: Term): Card {
  const { book, chapter, work, title, link, page, u } = doc;
  const exercise = u.tryIt;
  const check = exams[book]?.checkpoints.find((v) => v.chapter === chapter);
  return {
    title: term?.name ?? u.title,
    source: work.id + ' · ' + title + ' · гл. ' + chapter + (page ? ' · с. ' + page : ''),
    href: link,
    context: { book, chapter },
    term,
    body: term?.brief ?? passage(u.prose, q),
    example: term?.listen ?? trim(u.example, 330),
    exercise: trim(exercise, 355),
    check:
      check?.pass ??
      'Сыграйте тот же пример без подсказки и проверьте себя в конце главы. Назовите одно отличие от образца.',
    practice: link + '&practice=1',
    next: chapter < work.units.length ? { book, chapter: chapter + 1 } : undefined,
  };
}
function fromTerm(q: string) {
  const t = termsFor(q);
  const priority = /медиат/.test(q)
    ? 'Медиатор'
    : /таб(ы|улат|ах|ов|у)?(\s|\?|$)/.test(q)
      ? 'Табулатура'
      : undefined;
  const choice =
    dictionary.find((v) => v.name === priority) ?? t.sort((a, b) => rank(b.name, q) - rank(a.name, q))[0];
  if (!choice) return;
  const doc = documents.find((d) => d.terms.includes(choice));
  if (!doc) return;
  const card = fromChapter(doc, q, choice);
  card.exercise =
    choice.listen +
    ' Повторите услышанное голосом или на инструменте. Вернитесь к главе и найдите там этот термин.';
  if (choice.name === 'Медиатор') {
    card.exercise =
      'Упритесь широким краем в бок согнутого указательного пальца. Большой палец сверху. Оставьте снаружи кончик и сыграйте три негромких удара по одной струне.';
    card.check =
      'Остановитесь после третьего щипка. Если медиатор застревает, уменьшите глубину погружения. Проверьте, что остальные струны молчат.';
    card.practice = '/read/odna-nota/?chapter=1&intro=1';
  }
  return card;
}
function dayCard(n: number): Card | undefined {
  const d = month.find((x) => x.day === n);
  if (!d) return;
  const href = '/school/month/?day=' + d.day;
  return {
    title: d.title,
    source: 'Первые 30 дней · день ' + d.day,
    href,
    body: d.intro,
    exercise: d.steps[0].text,
    example: d.fix,
    check: d.check,
    practice: href,
  };
}
function fromHit(hit: Match, q: string): Card | undefined {
  const { title, id, label, href } = hit;
  if (hit.kind === 'issue') {
    const issue = doctorCases.find((x) => 'issue-' + x.id === id);
    if (!issue) return;
    return {
      title,
      source: label,
      issue: issue.id,
      body: issue.first.instruction,
      example: issue.warning,
      exercise: issue.first.ask,
      check: 'В разборе выберите, что произошло. Следующий шаг зависит от этого ответа.',
      href,
      practice: href,
    };
  }
  if (hit.kind === 'day') {
    const day = Number(new URL(href, 'https://school.invalid').searchParams.get('day'));
    return dayCard(day);
  }
  if (hit.kind === 'lesson') {
    const l = lessonById(id);
    if (!l) return;
    return {
      title,
      source: label,
      href,
      body: passage([...l.body, l.lead], q),
      exercise: trim(l.steps[0]),
      check: l.question,
      example: trim(l.mistake),
      practice: hit.practice ?? href,
    };
  }
  if (hit.kind === 'page') {
    const params = new URL(href, 'https://school.invalid').searchParams;
    const d = findChapter({ book: id, chapter: Number(params.get('chapter')) });
    if (d) {
      const card = fromChapter(d, q);
      const sheet = d.u.sheets[Number(params.get('sheet')) - 1];
      return sheet
        ? {
            ...card,
            title,
            source: label,
            paper:
              d.link.split('?')[0] + '?view=print&paper=' + (1 + d.pages.findIndex((p) => p.sheet === sheet)),
            href,
            practice: href,
            body: trim(sheet.intro),
            exercise: trim(sheet.ask),
            example: undefined,
          }
        : card;
    }
    if (params.has('paper')) {
      const first = findChapter({ book: id, chapter: 1 });
      if (!first) return;
      const leaf = first.pages[Number(params.get('paper')) - 1];
      if (!leaf) return;
      const section = findChapter({ book: id, chapter: leaf.index + 1 });
      if (section && (leaf.kind === 'lesson' || leaf.kind === 'sheet')) {
        const card = fromChapter(section, q);
        if (leaf.sheet) {
          card.title = leaf.title;
          card.body = trim(leaf.sheet.intro);
          card.exercise = trim(leaf.sheet.ask);
          card.example = undefined;
          card.href = card.practice = section.link + '&sheet=' + (leaf.sub + 1);
          card.source = label + ' · ' + section.title;
        }
        card.paper = href;
        return card;
      }
      return {
        paper: href,
        title,
        source: label,
        href,
        context: {
          book: id,
          chapter: leaf.kind === 'quiz' || leaf.kind === 'keys' ? Math.floor(leaf.index / 2) + 1 : 1,
        },
        body:
          'На странице ' +
          params.get('paper') +
          ' находится раздел «' +
          leaf.title +
          '». Ниже можно выбрать нужную главу книги.',
        exercise: 'Откройте страницу и найдите главную иллюстрацию.',
        check: 'Закройте пример и назовите первый шаг.',
        practice: href,
      };
    }
  }
}
function selectAnswer(question: string, context?: ChapterRef): Answer {
  const q = normalize(question);
  if (context) {
    const d = findChapter(context);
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
  if (
    /(?:какая|какую|завтра|сейчас|сегодня) погода|прогноз погод|курс валют|что приготовить|как сварить|напиши код|рецепт |сколько времени в |прогноз матч/.test(
      q,
    ) &&
    !/гитар|музык|струн/.test(q)
  )
    return { also: [] };
  const explicit = q.match(
    /^(?:объясни(?: проще)?\s+)?[pрп]\s*0?(100|[1-9]\d?)\s*[,·. -]?\s*(?:гл(?:ава|аву)?[. ]*)0?([1-9]\d?)[?.!]*$/,
  );
  if (explicit) return selectAnswer('Объясни проще', chapterRef(explicit[1] + '.' + explicit[2]));
  const hits = lookUp(question, 12).hits;
  let card: Card | undefined;
  const triggers: [RegExp, string][] = [
    [/сосед.*(?:глох|глуш|молчи|заде)|(?:глуш|заде|глох|молчи).*сосед/, 'neighbor'],
    [/медиат.*(?:застр|цепля)|(?:застр|цепля).*медиат/, 'pick'],
    [/фонит|гудит|фон в пауз/, 'hum'],
    [/барр?[еэ].*(?:глух|не зву|дребез)|(?:глух|не зву|дребез|удержа).*барр?[еэ]/, 'barre'],
    [/опазд.*аккорд|смен.*аккорд.*(?:спот|пауза|опазд)/, 'change'],
    [/дребезж|бряка/, 'buzz'],
    [/(?:сбива|опазд|спеш|теряю|не попад).*(?:темп|конц|метрон|ритм)|ритм.*(?:сбива|спеш|опазд)/, 'pulse'],
    [/бенд.*(?:низк|высок|попад|фальш|строи|дотяг|не получ)/, 'bend'],
    [/эхо.*(?:ритм|темп|дол)|делей.*не попад/, 'delay'],
    [/триол.*(?:растяг|сбит|не получ|успев|не могу)/, 'triplet'],
    [/не могу.*(?:одновременно|вместе).*(?:петь|голос)|(?:пою|петь|вокал).*(?:бой|остана|сбива)/, 'sing'],
    [/звук.*(?:отста|с задерж)|задерж.*(?:запис|интерфейс)/, 'latency'],
    [/двои.*звук|в наушниках.*двои/, 'double'],
    [/не слыш.*(?:запис|гитар)|(?:интерфейс|программ).*не слыш/, 'input'],
    [/сигнал.*педал|педал.*(?:тихо|пропал|молч)/, 'pedal-silent'],
    [/тюнер.*скач|строй.*плыв/, 'tune'],
  ];
  const trigger = triggers.find((t) => t[0].test(q))?.[1];
  const target = doctorCases.find((x) => x.id === trigger);
  if (target)
    card = fromHit(
      {
        id: 'issue-' + target.id,
        title: target.title,
        href: '/school/doctor/?issue=' + target.id,
        kind: 'issue',
        label: 'Диагностика',
        preview: '',
      },
      q,
    );
  const issue = hits.find((h) => h.kind === 'issue');
  if (
    !card &&
    !trigger &&
    issue &&
    /дребез|бряк|фонит|глох|опазд|сбива|скрип|проблем|пропа|почем|не получ|не звучи|застр|болит|шум/.test(q)
  )
    card = fromHit(issue, q);
  if (!card && !trigger) card = foundations(q.replace(/[?!.]+$/g, '').trim());
  if (
    !card &&
    !/стоя/.test(q) &&
    /с чего нач|первое заняти|как сесть|посадк|как держать гитар|новичок|с нуля|ничего не ?понятно|не знаю с чего/.test(
      q,
    )
  ) {
    card = dayCard(1);
    if (card) {
      card.title = 'Посадка и первая нота';
      card.body = month[0].steps[0].text;
      card.exercise = month[0].steps[1].text;
    }
  }
  if (!card && /ноль|цифр[аыу]? 0/.test(q) && /таб|струн/.test(q)) {
    const doc = findChapter({ book: 'p02', chapter: 2 })!;
    card = fromChapter(doc, q);
    card.body =
      'Ноль в TAB означает открытую струну. Найдите нужную линию. Ударьте по этой струне, оставив руку у грифа свободной. Цифры 1, 2 и дальше обозначают лады.';
    card.exercise =
      'Сравните ноль и второй лад на одной струне. Оставьте между звуками одинаковый интервал времени.';
    card.check = 'При показе ноля рука у грифа не прижимает струну.';
  }
  const direct =
    topicSkip.has(q) ||
    /^(что тако|что знач|объясни|как (?:держа|взя|чита|счит))/.test(q) ||
    terms(q).length <= 2;
  if (!card && direct) card = fromTerm(q);
  if (!card && hits.length) {
    const best = hits.find((h) => h.kind === 'page' && h.id === 'p27' && /барр?[еэ]/.test(q)) ?? hits[0];
    if (!(trigger && best.kind === 'issue' && best.id !== 'issue-' + trigger)) card = fromHit(best, q);
  }
  if (!card && !hits.length && terms(q).length <= 3) card = fromTerm(q);
  if (card?.context?.book === 'p47' && card.context.chapter === 4 && /меня|смен|замен|натян/.test(q)) {
    card.title = 'Замена струн по типу крепления';
    card.body =
      'Сначала определите, под какие струны рассчитана гитара. Сверьте рекомендованный комплект и способ крепления. Для стальных струн с колышками откройте главу 5, для нейлоновых с узлом — главу 6, для обычных и замковых колков — главу 7.';
    card.exercise =
      'Сравните подставку и колки на вашем инструменте с рисунками. Подберите комплект до того, как снимете старые струны.';
    card.check =
      'Вы можете назвать тип струн и оба места крепления. При несовпадении модели с рисунком сверьтесь с инструкцией изготовителя.';
  }
  const also = hits.filter((h) => h.href !== card?.href && h.href !== card?.practice).slice(0, 3);
  return { card, also };
}
function reading(card: Card, scope?: ChapterRef) {
  if (scope) return scope;
  if (card.issue && issueReading[card.issue]) return chapterRef(issueReading[card.issue]);
  const lesson = card.href.match(/^\/lessons\/([^/]+)\//);
  if (lesson) return lessonChapter(lesson[1]);
  const day = card.href.match(/^\/school\/month\/\?day=(\d+)/);
  const address = day
    ? monthReading[Number(day[1]) - 1]
    : card.term
      ? termReading[card.term.name]
      : card.href.endsWith('&intro=1')
        ? firstReading[card.title]
        : undefined;
  if (address) return chapterRef(address);
  return card.context;
}
export function answer(question: string, context?: ChapterRef): Answer {
  const result = selectAnswer(question, context);
  const card = result.card;
  if (!card) return result;
  const ref = reading(card, context);
  const doc = ref && findChapter(ref);
  if (doc) card.guide = guideFor(doc);
  return result;
}
export function registerCoach(app: FastifyInstance) {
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
    return answer(body.query, body.context);
  });
}
