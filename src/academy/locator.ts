import { byTerm, termKey } from '../school/atlas/directory';
import type { BookDetails, ReaderPage } from './model';

export type Destination = ReaderPage & { page: number; code?: string; audio?: string; form?: number };
const number = (n: number | string) => String(n).padStart(2, '0');
const normalize = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replace(/[–—‑−‐]/g, '-')
    .trim()
    .replace(/\s+/g, ' ');

function question(p: Destination, n: number): Destination {
  return { ...p, title: 'Задание ' + n, chapter: Math.ceil(n / 2), task: n % 2 === 1 ? 1 : 2 };
}

export function locate(
  book: Pick<BookDetails, 'id' | 'paper' | 'contents' | 'starts'>,
  value: string,
): Destination[] {
  const text = normalize(value);
  if (!text)
    return book.contents.map((title, i) => ({ title, chapter: i + 1, page: book.starts?.[i] ?? i + 1 }));
  const pages = book.paper ?? [];
  const pageNo = text.match(/^(?:стр(?:аница)?\.?\s*|с\.\s*|#\s*)?(\d+)$/);
  if (pageNo) {
    const page = Number(pageNo[1]),
      entry = pages[page - 1];
    return entry ? [{ ...entry, page }] : [];
  }
  const code = text.match(/^(\d{1,2})\s*-?\s*([abqав])\s*(\d{1,2})(?:\.wav)?$/);
  if (code) {
    const type = code[2].replace('а', 'a').replace('в', 'b').toUpperCase();
    const clip = number(code[1]) + '-' + type + number(code[3]);
    const i = pages.findIndex((p) => p.codes?.includes(clip));
    if (i < 0) return [];
    const entry = pages[i],
      index = Number(code[3]);
    const target = { ...entry, page: i + 1, code: clip };
    if (type === 'Q') {
      const result = question(target, index);
      return [{ ...result, audio: 'q' + result.task }];
    }
    const atlas = type === 'B' && book.id === 'p20' && entry.chapter >= 5 && entry.chapter <= 16;
    return [
      {
        ...target,
        audio: (type === 'B' ? 'b' : '') + index,
        ...(atlas ? { form: entry.codes!.indexOf(clip) + 1 } : {}),
      },
    ];
  }
  const specific = text.match(/^(глава|раздел|день|задание|вопрос)\s*(?:№\s*)?(\d+)$/);
  if (specific) {
    const n = Number(specific[2]);
    if (specific[1] === 'глава' || specific[1] === 'раздел')
      return locate(book, '').filter((p) => p.chapter === n);
    if (specific[1] === 'день') return pages.flatMap((p, i) => (p.day === n ? [{ ...p, page: i + 1 }] : []));
    return pages.flatMap((p, i) =>
      p.questions && n >= p.questions[0] && n <= p.questions[1] ? [question({ ...p, page: i + 1 }, n)] : [],
    );
  }
  const words = text.split(' ');
  const key = book.id === 'p100' ? termKey(text) : '';
  const chapters = key
    ? new Set(byTerm.filter((x) => termKey(x.term).includes(key)).map((x) => x.chapter))
    : undefined;
  return pages.flatMap((p, i) => {
    const title = normalize(p.title);
    const indexed = chapters?.has(p.chapter) && book.starts?.[p.chapter - 1] === i + 1;
    return indexed || words.every((word) => title.includes(word)) ? [{ ...p, page: i + 1 }] : [];
  });
}
