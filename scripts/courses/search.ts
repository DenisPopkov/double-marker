import { findReference, normalizeQuery, referenceResult } from '../../server/school/find-reference';
import type { BookDetails } from '../../src/academy/model';

// Use the same notation as the website, but never send the visitor outside this course.
export function searchCourse(books: BookDetails[], text: string) {
  const ref = findReference(text);
  if (ref) {
    const book = books.find((b) => b.id === ref.book);
    const hit = referenceResult(ref, book).hits[0];
    const status = !book
      ? 'Книга ' + ref.book.toUpperCase() + ' не входит в этот курс.'
      : hit
        ? hit.label + ' · ' + book.title
        : ref.book.toUpperCase() +
          (ref.part === 'page'
            ? ' · Введите страницу от 1 до ' + book.pages + '.'
            : ' · Введите главу от 1 до ' + book.contents.length + '.');
    return { ref, hit, status, books: book ? [book] : [] };
  }
  const query = normalizeQuery(text);
  const match = query.match(/^[pрп]\s*(\d{1,3})(?:\s+|$)/u);
  const code = match && 'p' + String(Number(match[1])).padStart(2, '0');
  const phrase = match ? query.slice(match[0].length) : query;
  const results = books.filter(
    (b) =>
      (!code || code === b.id) &&
      (!phrase || normalizeQuery([b.title, b.goal, ...b.contents].join(' ')).includes(phrase)),
  );
  return {
    ref: undefined,
    hit: undefined,
    status: results.length
      ? 'Найдено · ' + results.length + ' из ' + books.length
      : code && !books.some((b) => b.id === code)
        ? 'Книга ' + code.toUpperCase() + ' не входит в этот курс.'
        : 'Совпадений нет. Проверьте название или сократите запрос.',
    books: results,
  };
}
