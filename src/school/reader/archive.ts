import type { EditionRef } from './edition-index';
import type { Chapter } from '../../academy/model';
import type { Note } from '../notebook-model';
import { readNote, noteKey } from '../notes';
import { siteUrl } from '../../lib/host';
import { passage, inkOf, refId, inks, type Ink } from './ink';
export type Annotated = {
  key: string;
  book: EditionRef;
  index: number;
  title: string;
  note: Note;
  href: string;
};
export type Extract = { text: string; name: string; href: string; ink: Ink; offset: number; section: string };
export type PageMarks = Annotated & { extracts: Extract[] };
export function annotations(books: EditionRef[]): Annotated[] {
  const found: Annotated[] = [];
  for (const book of books)
    book.chapters.forEach((title, i) => {
      const key = noteKey(book.id, i + 1);
      const note = readNote(key);
      if (note.body.trim() || note.saved || Object.keys(note.highlights).length)
        found.push({ key, note, book, title, index: i + 1, href: book.url + '?chapter=' + (i + 1) });
    });
  return found;
}
export function excerpts(entry: Annotated, chapter?: Chapter) {
  const parts: Extract[] = [];
  for (const [section, list] of Object.entries(entry.note.highlights)) {
    const source = chapter && passage(chapter, section);
    const sheet = source?.leaf || Number(/^s(\d+)-/.exec(section)?.[1] || 0);
    for (const range of list) {
      const [offset, end] = range;
      const text = source?.text && source.text.length >= end ? source.text.slice(offset, end) : '';
      parts.push({
        section,
        offset,
        ink: inkOf(range),
        text,
        name: source?.name || (sheet ? 'Лист ' + sheet : 'Глава'),
        href: entry.href + (sheet ? '&sheet=' + sheet : '') + '#' + refId(section, offset),
      });
    }
  }
  return parts;
}
export type Query = {
  book: string;
  q: string;
  filter: 'all' | 'text' | 'saved' | 'colored' | Ink;
  sort: 'new' | 'book';
};
const normalize = (s: string) => s.toLowerCase().replace(/ё/g, 'е');
export function filterPages(all: PageMarks[], { book, q, filter, sort }: Query) {
  const words = normalize(q).trim().split(/\s+/);
  const result = all
    .filter(
      (e) =>
        (!book || e.book.id === book) &&
        (filter === 'all' ||
          (filter === 'text'
            ? !!e.note.body.trim()
            : filter === 'saved'
              ? e.note.saved
              : e.extracts.some((m) => filter === 'colored' || m.ink === filter))),
    )
    .map((e) =>
      Object.hasOwn(inks, filter) ? { ...e, extracts: e.extracts.filter((m) => m.ink === filter) } : e,
    )
    .filter((e) => {
      const body = normalize(
        [e.book.id, e.book.title, e.title, e.note.body, ...e.extracts.map((x) => x.text)].join(' '),
      );
      return words.every((word) => body.includes(word));
    });
  return sort === 'new' ? result.sort((a, b) => b.note.updated.localeCompare(a.note.updated)) : result;
}
export function report(selected: PageMarks[], origin: string) {
  return [
    'Двойная метка · Конспект',
    ...selected.map((e) =>
      [
        e.book.title + ' · ' + e.index + '. ' + e.title,
        new URL(siteUrl(e.href), origin).href,
        e.note.updated,
        e.note.body.trim(),
        ...e.extracts.map(
          (x) =>
            x.name +
            ' · ' +
            inks[x.ink] +
            '\n' +
            (x.text ? '«' + x.text + '»' : 'Фрагмент недоступен') +
            '\n' +
            new URL(siteUrl(x.href), origin).href,
        ),
      ]
        .filter(Boolean)
        .join('\n'),
    ),
  ].join('\n\n');
}
