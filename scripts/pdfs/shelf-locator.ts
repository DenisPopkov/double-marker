import { locate, type Destination } from '../../src/academy/locator';
import type { BookDetails } from '../../src/academy/model';
import { simplify } from '../../src/academy/chord-symbol';

export type VolumeIndex = Pick<BookDetails, 'id' | 'contents' | 'starts' | 'paper'> & {
  // The printed page and the three possible bass notes, in diagram order.
  chords?: Record<string, { page: number; bass: string[] }>;
};
export const fold = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replace(/[–—‑−‐]/g, '-')
    .trim()
    .replace(/\s+/g, ' ');

export function shelfQuery(raw: string) {
  const text = fold(raw);
  const symbol = raw.replace(/(?:^|\s)[pр](?:100|\d{1,2})(?=\s|$)/iu, ' ').trim();
  const match = text.match(/(?:^|\s)[pр](100|\d{1,2})(?=\s|$)/);
  const id = match ? 'p' + match[1].padStart(2, '0') : '';
  const term = match ? text.replace(match[0], ' ').trim().replace(/\s+/g, ' ') : text;
  const precise =
    /^(?:(?:стр(?:аница)?\.?|с\.|#|глава|раздел|день|задание|вопрос)\s*№?\s*)?\d+$/.test(term) ||
    /^\d{1,2}\s*-?\s*[abqав]\s*\d{1,2}(?:\.wav)?$/.test(term);
  return { id, term, precise, symbol };
}

export function pageMatches(book: VolumeIndex, summary: string, query: ReturnType<typeof shelfQuery>) {
  const { id, term, precise } = query;
  if (id && book.id !== id) return { show: false, hits: [] };
  if (!term) return { show: true, hits: [] };
  const hits: Destination[] = locate(book, term).map((hit) => {
    // Chapter hits from the reader carry a page number. The corresponding
    // page also lists the WAVs in the printed and offline editions.
    const data = book.paper?.[hit.page - 1];
    if (hit.task && !hit.code && hit.title.startsWith('Задание ')) {
      const target = Number(hit.title.slice(8));
      return {
        ...hit,
        codes: hit.codes?.filter((code) => code.endsWith('-Q' + String(target).padStart(2, '0'))),
      };
    }
    return hit.codes || !data?.codes ? hit : { ...hit, codes: data.codes };
  });
  if (!precise && book.chords && book.paper) {
    const parts = query.symbol.split('/');
    const name = simplify(parts[0]);
    const entry = Object.hasOwn(book.chords, name) ? book.chords[name] : null;
    if (entry && parts.length <= 2 && parts.every((p) => p.trim())) {
      const leaf = book.paper[entry.page - 1];
      const bass = parts.length === 2 ? simplify(parts[1]) : '';
      const codes = leaf.codes?.filter((_, i) => !bass || entry.bass[i] === bass);
      if (codes?.length) {
        const form = codes.length === 1 ? leaf.codes!.indexOf(codes[0]) + 1 : undefined;
        return { show: true, hits: [{ ...leaf, page: entry.page, codes, form }] };
      }
    }
  }
  const show = hits.length > 0 || (!precise && term.split(' ').every((word) => summary.includes(word)));
  return { show, hits };
}
