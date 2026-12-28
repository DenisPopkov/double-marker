import { pointers, keyForGuide } from './search-guides';
import { doctorIndex } from './doctor';
import { works } from '../press';
import { paginate } from '../press/pagination';
import { allLessons as lessons } from '../../src/data/studies';
import { phrases } from '../../src/data/lesson-index';
import { bookForProduct } from '../../src/data/catalog';
import { readPath } from '../../src/data/presentation';
import type { Match, SearchResult } from '../../src/school/results';
import { month } from './month';
import { exams } from './exams';

const groups = [
  ['дребез', 'звен', 'звяк', 'бряк', 'ладов', 'трещ', 'задева', 'чистая нота'],
  ['глохн', 'глух', 'глуш', 'молчит', 'заглуш', 'соседн'],
  ['фонит', 'шум', 'шип', 'гудит', 'треск', 'наводк'],
  ['комбик', 'усилит', 'амп', 'кабинет'],
  ['шнур', 'кабел', 'джек', 'jack', 'разъём'],
  ['медиат', 'плектр', 'штрих', 'пик', 'держать медиатор'],
  ['струн', 'калибр', 'толщин', 'натяж'],
  ['аккорд', 'форм', 'аппликат', 'трезвуч'],
  ['лад', 'порожек', 'порожк', 'прижим'],
  ['темп', 'метрон', 'ритм', 'пульс', 'сбива', 'опазды', 'спешу', 'доля'],
  ['таб', 'табулат', 'цифры'],
  ['соло', 'импровиз', 'пентатон', 'мелод'],
  ['подключ', 'сигнал', 'цепочк', 'вход', 'выход'],
  ['пальц', 'палец', 'кисть', 'руки', 'руку', 'постановк'],
  ['строй', 'настро', 'тюнер'],
  ['петь', 'вокал', 'поют', 'пою', 'голос', 'пение'],
  ['гитар', 'инструмент'],
  ['бас', 'нижн', 'обращени'],
  ['переход', 'смен', 'меня', 'перестав'],
  ['подбор', 'слух', 'услышат', 'узнат', 'распознат'],
  ['баррэ', 'барре', 'барэ'],
  ['звукосним', 'хамбакер', 'сингл', 'датчик'],
  ['педал', 'примочк', 'эффект', 'процессор'],
  ['запись', 'записа', 'daw', 'интерфейс', 'карт', 'компьютер'],
];
const exclude = new Set(
  'я мне у меня почему как что куда если ли же когда где хочу можно это из не и а или в с на от до для по со во за очень игре при нужно надо мне она он себя получается такое нет играть сыграть звучит сделать какая какие какой которой есть мою я был сейчас постоянно только мой эту эту этот дальше научиться понять нужна чтобы чего нужен каким пожалуйста подскажи подскажите расскажи объясните объясни дай'.split(
    ' ',
  ),
);
const norm = (x: string) =>
  x
    .normalize('NFKC')
    .toLocaleLowerCase('ru')
    .replaceAll('ё', 'е')
    .replace(/[^а-яa-z0-9+#♯♭/-]+/gi, ' ')
    .trim();
function stem(w: string) {
  if (w.length < 5) return w;
  return w
    .replace(
      /(ениями|аниями|овами|ами|ями|ени[яхе]|ого|ыми|ных|ная|ная|ать|ять|ить|ают|ете|ами|ому|ыми|иях|ой|ый|ов|ах|ам|ят|ит|ет|ие|ые|ей|ою|ая|ую|ом|ии|ки|ях|ые|а|у|ы|е|ю|я|о|и)$/,
      '',
    )
    .slice(0, 10);
}
function tokens(s: string) {
  return [
    ...new Set(
      norm(s)
        .split(' ')
        .filter((w) => w && !exclude.has(w) && w.length > 1)
        .map(stem),
    ),
  ];
}
const indexedGroups = groups.map((g) => g.map((x) => stem(norm(x))));
type Doc = { hit: Match; title: string; content: string; page?: number };
const docs: Doc[] = [];
const lookup = new Map<string, Map<number, number>>();
function add(hit: Match, content: string, keys = '', page?: number) {
  const idx = docs.length;
  docs.push({ hit, title: norm(hit.title), content: norm(content), page });
  for (const [s, n] of [
    [content, 1],
    [keys, 3],
    [hit.title, 6],
  ] as const)
    for (const word of tokens(s)) {
      if (!lookup.has(word)) lookup.set(word, new Map());
      lookup.get(word)!.set(idx, n);
    }
}
for (const w of works) {
  const id = w.id.toLowerCase(),
    book = bookForProduct(id);
  if (!book) continue;
  const url = readPath(book);
  for (const [i, page] of paginate(w).entries()) {
    if (page.kind !== 'lesson' && page.kind !== 'sheet') continue;
    const section = w.units[page.index],
      sheet = page.sheet;
    const location = url + '?chapter=' + (page.index + 1) + (sheet ? '&sheet=' + (page.sub + 1) : '');
    const description = sheet ? sheet.intro : section.prose[0];
    const text = sheet
      ? [sheet.intro, sheet.ask, sheet.walkthrough, sheet.figure.name]
      : [...section.prose, section.example, section.tryIt, section.figure.name];
    const extra =
      !sheet && page.index === w.units.length - 1 ? exams[id]?.errors.map((r) => r.symptom).join(' ') : '';
    add(
      {
        title: page.title,
        id,
        kind: 'page',
        label: w.id + ' · с. ' + (i + 1) + ' · ' + book.title,
        href: location,
        preview: description,
        practice: sheet ? location : url + '?chapter=' + (page.index + 1) + '&practice=1',
      },
      text.join(' '),
      (sheet?.section || '') + ' ' + (extra || ''),
      i + 1,
    );
  }
}
for (const l of lessons)
  add(
    {
      title: l.title,
      label: 'Урок · ' + l.topic.title,
      id: l.id,
      kind: 'lesson',
      href: l.href,
      preview: l.lead,
      practice: l.href + '#practice',
    },
    [l.lead, ...l.body, ...l.steps, l.mistake].join(' '),
    phrases[l.id] || '',
  );
for (const d of month)
  add(
    {
      title: d.title,
      label: 'Первые 30 дней · день ' + d.day,
      id: d.source,
      kind: 'day',
      href: '/school/month/?day=' + d.day,
      preview: d.intro,
      practice: '/school/month/?day=' + d.day,
    },
    [d.intro, ...d.steps.map((s) => s.text), d.mistake, d.fix].join(' '),
    d.mistake,
  );
const guideLinks = new Map<string, number>();
for (const [i, d] of docs.entries()) {
  const key = keyForGuide(d.hit);
  if (key) guideLinks.set(key, i);
}
const issues = doctorIndex.map((d) => ({
  ...d,
  terms: tokens(d.tags.join(' ') + ' ' + d.title),
  label: norm(d.title),
}));
export function lookUp(text: string, limit = 8): SearchResult {
  const query = norm(text);
  const ref = query.match(/^[pрп]\s*0?(100|[1-9]\d?)\s+(?:(?:с|стр|страница)\s*)?(\d{1,4})$/u);
  const exact = !!ref;
  const q = tokens(query).slice(0, 14),
    scores = new Map<number, number>();
  if (ref) {
    const id = 'p' + ref[1].padStart(2, '0'),
      n = Number(ref[2]),
      b = bookForProduct(id);
    if (!b || n < 1 || n > b.pages) return { hits: [], exact };
    return {
      hits: [
        {
          id,
          title: b.title,
          href: readPath(b) + '?view=print&paper=' + n,
          kind: 'page',
          label: b.id + ' · с. ' + n,
          preview: 'Открыть печатную страницу в читалке',
        },
      ],
      exact,
    };
  }
  if (!q.length) return { hits: [], exact };
  for (const term of q) {
    const weights = new Map<number, number>();
    const relatives = indexedGroups
      .filter((g) => g.some((w) => term === w || (w.length >= 4 && term.startsWith(w))))
      .flat();
    for (const [word, records] of lookup) {
      const similarity =
        term === word
          ? 1
          : term.length >= 4 &&
              word.length >= 4 &&
              Math.abs(term.length - word.length) <= 3 &&
              (word.startsWith(term) || term.startsWith(word))
            ? 0.76
            : relatives.some((s) => s === word || (s.length >= 4 && word.startsWith(s)))
              ? 0.23
              : 0;
      if (!similarity) continue;
      const boost = Math.max(0.45, 1 - Math.log2(1 + records.size) / 16);
      for (const [idx, strength] of records)
        weights.set(idx, Math.max(weights.get(idx) ?? 0, (strength + 3) * similarity * boost));
    }
    for (const [index, score] of weights) scores.set(index, (scores.get(index) || 0) + score);
  }
  const preferred = pointers(query);
  for (const [weight, key] of preferred.entries()) {
    const i = guideLinks.get(key);
    if (i !== undefined) scores.set(i, 36 - 6 * weight + Math.min(3, scores.get(i) ?? 0));
  }
  const sorted = [...scores]
    .map(([i, v]) => {
      const d = docs[i];
      const full = d.title.includes(query) ? 12 : d.content.includes(query) ? 7 : 0;
      const rank = v + full + (d.hit.kind === 'lesson' ? 0.5 : 0);
      return { hit: d.hit, rank };
    })
    .sort((a, b) => b.rank - a.rank);
  const hits: Match[] = [],
    counts = new Map<string, number>();
  for (const { hit, rank } of sorted) {
    if (rank < Math.max(0.9, (sorted[0]?.rank ?? 0) * 0.28) || hits.length >= limit) break;
    const n = counts.get(hit.id) || 0;
    if (n >= 3) continue;
    const plain = hit.preview;
    hits.push({
      ...hit,
      preview: plain.length > 256 ? plain.slice(0, 252).replace(/\s+\S*$/, '') + '…' : plain,
    });
    counts.set(hit.id, n + 1);
  }
  if (limit > 0) {
    const diagnostic = issues
      .map((d) => {
        const rank = q.reduce(
          (n, w) =>
            n +
            (d.terms.some(
              (t) => t === w || (w.length >= 4 && t.length >= 4 && (w.startsWith(t) || t.startsWith(w))),
            )
              ? 1
              : 0),
          0,
        );
        const exact = d.tags.some((t) => norm(t) === query) || d.label.includes(query);
        return { d, rank: rank + (exact ? 2 : 0) };
      })
      .filter((x) => x.rank)
      .sort((a, b) => b.rank - a.rank)[0];
    if (
      diagnostic &&
      (diagnostic.rank >= 2 ||
        (/дребез|фонит|бряка|скрип|тихо|спешу|сбива|застр|глох|молчит|шипит/.test(query) &&
          diagnostic.rank >= 1))
    ) {
      const { d } = diagnostic;
      const href = '/school/doctor/?issue=' + d.id;
      hits.splice(Math.min(1, hits.length), 0, {
        id: 'issue-' + d.id,
        title: d.title,
        kind: 'issue',
        label: 'Диагностика',
        preview: 'Пройдите проверку по шагам и попробуйте исправление.',
        href,
        practice: href,
      });
    }
  }
  return { hits: hits.slice(0, limit), exact };
}
