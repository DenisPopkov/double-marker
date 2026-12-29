import type { BookDetails } from '../../academy/model';
import { paragraphKey } from '../reader/ink';

export type Volume = Pick<
  BookDetails,
  'id' | 'title' | 'slug' | 'revision' | 'paper' | 'starts' | 'pages' | 'contents'
>;
export type Selection = { section: string; from: number; end: number; text: string; name: string };
export type Place =
  | { type: 'print'; page: number }
  | { type: 'task'; chapter: number; task: number }
  | { type: 'sheet'; chapter: number; sheet: number; form?: number }
  | { type: 'lesson' | 'practice'; chapter: number };
export type Address = { page: number; label: string; section: string; path: string; codes: string[] };
export const published = 'https://denispopkov.github.io/double-marker';
export const issues = 'https://github.com/DenisPopkov/double-marker/issues/new';
export const kinds = [
  'Опечатка',
  'Ноты или табулатура',
  'Аппликатура или схема',
  'Объяснение',
  'Задание или ответ',
  'Звук или видео',
  'Вёрстка',
  'Другое',
] as const;
const positive = (v: number, n: number) => Number.isInteger(v) && v >= 1 && v <= n;
export function validSelection(section: string, from: number, end: number) {
  return (
    paragraphKey.test(section) &&
    Number.isSafeInteger(from) &&
    from >= 0 &&
    end > from &&
    Number.isSafeInteger(end) &&
    end <= 100000
  );
}
export function readSpot(hash: string, section: string) {
  const m = /^#excerpt-(.+)-(\d{1,6})-(\d{1,6})$/.exec(hash);
  if (!m || m[1] !== section || !validSelection(section, +m[2], +m[3])) return;
  return { from: +m[2], end: +m[3] };
}
export function address(book: Volume, place: Place, excerpt?: Selection): Address | undefined {
  const path = '/read/' + book.slug + '/';
  const pages = book.paper ?? [];
  const at = (page: number) => pages[page - 1];
  if (place.type === 'print') {
    const page = place.page;
    if (!positive(page, book.pages)) return;
    const entry = at(page);
    return {
      page,
      label: 'PDF · страница ' + page,
      section: entry?.title || book.title,
      path: path + '?view=print&paper=' + page,
      codes: entry?.codes ?? [],
    };
  }
  const c = place.chapter;
  if (!positive(c, book.contents.length)) return;
  let section = book.contents[c - 1],
    label = 'Глава ' + c;
  let query = '?chapter=' + c;
  let page = book.starts?.[c - 1] ?? 0;
  let codes = at(page)?.codes ?? [];
  if (place.type === 'sheet') {
    const i = pages.findIndex((p) => p.chapter === c && p.leaf === place.sheet);
    if (i < 0) return;
    page = i + 1;
    const p = pages[i];
    label += ' · лист ' + place.sheet;
    query += '&sheet=' + place.sheet;
    if (book.id === 'p20' && c >= 5 && c <= 16 && place.form && positive(place.form, 3)) {
      label += ' · форма ' + place.form;
      query += '&form=' + place.form;
    }
    section = p.title;
    codes = p.codes ?? [];
  } else if (place.type === 'task') {
    if (!positive(place.task, 2)) return;
    const n = (c - 1) * 2 + place.task;
    const i = pages.findIndex((p) => p.questions && p.questions[0] <= n && p.questions[1] >= n);
    if (i < 0) return;
    page = i + 1;
    label += ' · задание ' + n;
    query += '&task=' + place.task;
    codes = (pages[i].codes ?? []).filter(
      (x) => x === String(c).padStart(2, '0') + '-Q' + String(n).padStart(2, '0'),
    );
  } else if (place.type === 'practice') {
    label += ' · практикум';
    query += '&practice=1';
  }
  if (excerpt) {
    const { section: key, from, end } = excerpt;
    if (!validSelection(key, from, end)) return;
    if (
      place.type === 'sheet'
        ? !key.startsWith('s' + place.sheet + '-')
        : place.type !== 'lesson' || key.startsWith('s')
    )
      return;
    label += ' · ' + excerpt.name + ' · знаки ' + (from + 1) + '–' + end;
    query += '#excerpt-' + key + '-' + from + '-' + end;
  }
  if (!positive(page, book.pages)) return;
  return { page, label, section, path: path + query, codes };
}
export type Form = {
  where: Address;
  kind: (typeof kinds)[number];
  quote?: string;
  comment: string;
  suggestion?: string;
  code?: string;
  left: boolean;
};
const plain = (s: string) =>
  s.replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim();
// Treat the user's words as text, even if they contain Markdown or mentions.
const block = (s: string) =>
  plain(s)
    .split('\n')
    .map((line) => '    ' + line)
    .join('\n');
export function draft(book: Volume, form: Form) {
  const { where, kind, quote, comment, suggestion, code, left } = form;
  const title = '[' + book.id.toUpperCase() + ' · стр. ' + where.page + '] ' + kind + ' · ' + book.title;
  const body = [
    '**' +
      book.id.toUpperCase() +
      ' · ' +
      book.title +
      '**' +
      (book.revision ? ' · ред. ' + book.revision : '') +
      (left ? ' · для левшей' : ''),
    where.label + ' · ' + where.section,
    '[Открыть место в книге](' +
      published +
      where.path +
      ')' +
      (where.path.includes('view=print')
        ? ''
        : ' · [PDF, стр. ' +
          where.page +
          '](' +
          published +
          '/read/' +
          book.slug +
          '/?view=print&paper=' +
          where.page +
          ')'),
    code && where.codes.includes(code) ? 'Аудиопример ' + code : '',
    quote?.trim() ? '**Фрагмент**\n\n' + block(quote) : '',
    '**Что проверить**\n\n' + block(comment),
    suggestion?.trim() ? '**Предложение**\n\n' + block(suggestion) : '',
  ]
    .filter(Boolean)
    .join('\n\n');
  const url = new URL(issues);
  url.searchParams.set('title', title);
  url.searchParams.set('body', body);
  const overflow = url.href.length > 5200;
  if (overflow) url.searchParams.delete('body');
  return { title, body, text: title + '\n\n' + body, url: url.href, overflow };
}
