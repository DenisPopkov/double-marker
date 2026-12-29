import type { BookDetails } from '../../src/academy/model';
import type { SearchResult } from '../../src/school/results';
import { explicitChapter } from './coach-reference';

export const normalizeQuery = (x: string) =>
  x
    .normalize('NFKC')
    .toLocaleLowerCase('ru')
    .replaceAll('ё', 'е')
    .replace(/[^а-яa-z0-9+#♯♭/-]+/gi, ' ')
    .trim();

type Address = { book: string; part: 'chapter' | 'page'; number: number };

// A bare second number has always denoted a printed page. Require an
// explicit chapter marker so saved links such as "P04 25" keep their meaning.
export function findReference(text: string): Address | undefined {
  const chapter = explicitChapter(text);
  if (chapter) return { book: chapter.book, part: 'chapter', number: chapter.chapter };
  const match = normalizeQuery(text).match(
    /^[pрп]\s*(\d{1,3})\s+(?:(гл|глава|главу|с|стр|страница|страницу)\s*)?(\d{1,4})$/u,
  );
  if (!match) return;
  return {
    book: 'p' + String(Number(match[1])).padStart(2, '0'),
    part: match[2]?.startsWith('гл') ? 'chapter' : 'page',
    number: Number(match[3]),
  };
}

export function referenceResult(ref: Address, book?: BookDetails): SearchResult {
  const empty = { hits: [], exact: true };
  const { book: id, number: n, part } = ref;
  if (!book || book.id !== id || n < 1 || n > (part === 'page' ? book.pages : book.contents.length))
    return empty;
  const code = id.toUpperCase();
  const reader = '/read/' + book.slug + '/';
  if (part === 'chapter') {
    const href = reader + '?chapter=' + n;
    const page = book.starts?.[n - 1];
    return {
      hits: [
        {
          id,
          title: book.contents[n - 1],
          href,
          practice: href + '&practice=1',
          kind: 'page',
          label: code + ' · глава ' + n + (page ? ' · с. ' + page : ''),
          preview: book.title,
        },
      ],
      exact: true,
    };
  }
  return {
    hits: [
      {
        id,
        title: book.title,
        href: reader + '?view=print&paper=' + n,
        kind: 'page',
        label: code + ' · с. ' + n,
        preview: 'Открыть печатную страницу в читалке',
      },
    ],
    exact: true,
  };
}
