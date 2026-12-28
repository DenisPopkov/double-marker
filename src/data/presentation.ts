import { jackets } from './series';
import { type Book } from './catalog';
import { inStart } from '../academy/model';
export function sampleFor(book: Book) {
  if (!book.facts) return;
  const intro = inStart(book.id);
  return {
    code: book.id,
    pages: intro ? book.pages : 2,
    file: intro ? '/samples/' + book.id + '.pdf' : '/previews/' + book.facts.id + '.pdf',
  };
}
export { fileSize } from '../lib/file-size';
export const bookPath = ({ slug }: Book) => '/books/' + slug + '/';
export const readPath = ({ slug }: Book) => '/read/' + slug + '/';

export function pageCountText(book: Book) {
  return book.pages + ' стр.';
}

// The first line of each jacket is a separately typeset part of the catalogue title.
const art = {
  P01: { colour: '#214ac1', words: 2, number: 1, width: 550, height: 480, subtitle: 316 },
  P02: { colour: '#ffdd1a', words: 2, number: 2, width: 433, height: 491, subtitle: 183 },
  P03: { colour: '#d1ec56', words: 1, number: 3, width: 543, height: 507, subtitle: 300 },
  P04: { colour: '#244abd', words: 1, number: 4, width: 548, height: 377, subtitle: 255 },
  P05: { colour: '#82d7d1', words: 2, number: 5, width: 333, height: 529, subtitle: 245 },
  P06: { colour: '#ff6338', words: 1, number: 6, width: 549, height: 458, subtitle: 312 },
};

export function coverFor(book: Book) {
  const additional: Record<string, [string, string, number, number, number]> = {
    ...jackets,
    P07: ['#ffdf29', 'cut-p07', 1, 560, 560],
    P08: ['#ff8453', 'cut-p08', 2, 560, 560],
    P09: ['#74c8fb', 'cut-p09', 2, 560, 560],
    P10: ['#fd6348', 'cut-p10', 2, 560, 560],
    P13: ['#c4a9ff', 'cut-p13', 2, 560, 560],
    P14: ['#80d2e7', 'cut-p14', 1, 560, 560],
    P16: ['#ff805b', 'cut-p16', 1, 560, 560],
    P17: ['#ffa366', 'cut-p17', 2, 560, 560],
    P20: ['#fa6644', 'cut-p20', 2, 560, 560],
    P21: ['#9cddac', 'cut-p21', 2, 560, 560],
    P11: ['#94d8ca', 'cut-p11', 2, 560, 560],
    P12: ['#ff673a', 'cut-p12', 1, 560, 560],
    P15: ['#f493cd', 'etch-broadcast', 1, 364, 459],
    P18: ['#9eda9d', 'etch-tape', 2, 437, 465],
    P22: ['#ffd82d', 'cut-p22', 3, 560, 560],
    P19: ['#ff763f', 'cut-p19', 2, 560, 560],
    P23: ['#ffc28c', 'cut-p23', 1, 560, 560],
  };
  const other = additional[book.id];
  const design =
    art[book.id as keyof typeof art] ||
    (other && {
      colour: other[0],
      words: other[2],
      number: Number(book.id.slice(1)),
      width: other[3],
      height: other[4],
      subtitle:
        Number(book.id.slice(1)) >= 24
          ? Math.max(135, Math.min(342, book.title.split(' ').slice(other[2]).join(' ').length * 26))
          : 318,
    });
  if (!design) throw new Error('Для обложки ' + book.id + ' нужна иллюстрация.');
  const words = book.title.toUpperCase().split(' ');
  return {
    ...design,
    top: words.slice(0, design.words).join(' '),
    bottom: words.slice(design.words).join(' '),
    image: '/assets/' + (other ? other[1] : 'ink-' + design.number) + '.webp',
  };
}
