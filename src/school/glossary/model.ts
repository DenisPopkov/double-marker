import type { Term } from '../notebook-model';

export type Word = {
  id: string;
  name: string;
  brief: string;
  aliases: string;
  section: string;
  example: string;
  related: string[];
  voice: { ms: number; peaks: string };
  sound?: Pick<Term, 'notes' | 'tone' | 'listen'>;
  lesson: {
    id: string;
    index: number;
    title: string;
    chapter: string;
    href: string;
    page: number;
    clips: string[];
  };
  atlas?: { name: string; href: string; chapter: number };
};
export const address = '/school/glossary/';
export const urlFor = (id: string) => address + '?word=' + encodeURIComponent(id);
export const mp3For = (id: string) => '/terms/' + id + '.mp3';
export const hintFor = (term: string) => address + '?q=' + encodeURIComponent(term);
export type Filters = { q: string; section: string; initial: string; saved: boolean; word: string };
export const clear: Filters = { q: '', section: '', initial: '', saved: false, word: '' };
// In P100 the word «Лад» refers to the musical mode. «Ладовый номер» is the physical fret.
export const atlasLookup = (name: string) => (name === 'Лад' ? 'Музыкальный лад' : name);
export const savedKey = 'dm.glossary.v1';
export function locationFor(filters: Filters) {
  const params = new URLSearchParams();
  if (filters.word) params.set('word', filters.word);
  if (filters.q) params.set('q', filters.q);
  if (filters.section) params.set('section', filters.section);
  if (filters.initial) params.set('initial', filters.initial);
  if (filters.saved) params.set('saved', '1');
  return address + (params.size ? '?' + params : '');
}
export const initialOf = (s: string) => (/^[a-z]/i.test(s) ? 'A–Z' : s[0].toUpperCase().replace('Ё', 'Е'));
export function fromURL(s: string, words: Word[]): Filters {
  const p = new URLSearchParams(s),
    section = p.get('section'),
    initial = p.get('initial');
  return {
    q: (p.get('q') || '').slice(0, 100),
    word: (p.get('word') || '').slice(0, 64),
    section: section && words.some((w) => w.section === section) ? section : '',
    initial: initial && words.some((w) => initialOf(w.name) === initial) ? initial : '',
    saved: p.get('saved') === '1',
  };
}
export function readSaved(raw: string | null, words: Word[]) {
  if (!raw) return [];
  const ids: unknown = JSON.parse(raw);
  if (!Array.isArray(ids)) throw Error('Список не прочитан');
  return words.filter((w) => ids.includes(w.id)).map((w) => w.id);
}
const neat = (s: string) =>
  s
    .normalize('NFD')
    .replaceAll('\u0301', '')
    .normalize('NFC')
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replace(/^сaged$/, 'caged')
    .replace(/^дроп (д|d)$/, 'drop d')
    .replace(/^боссанова$/, 'босанова')
    .replaceAll('♯', '#')
    .trim();
const clean = (s: string) =>
  neat(s)
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
const stem = (s: string) =>
  s.length < 5 ? s : s.replace(/(ами|ями|иях|ов|ев|ий|ой|ые|ах|ях|ам|ям|ом|ем|ы|а|я|у|е|и|ь|ю)$/, '');
type Index = { name: string; exact: string[]; headings: string[]; terms: string[] };
export const wordIndex = (w: Word): Index => {
  const exact = [w.name, ...w.aliases.split(', ')].map(neat);
  return {
    name: exact[0],
    exact,
    headings: exact.map((s) => clean(s).replaceAll(' ', '')),
    terms: clean([w.name, w.aliases, w.brief, w.example, w.section, w.lesson.chapter].join(' ')).split(' '),
  };
};
export const indexed = (words: Word[]) => words.map((w) => ({ w, idx: wordIndex(w) }));
export function findWords(list: ReturnType<typeof indexed>, filter: Filters, saved: string[]) {
  const key = neat(filter.q);
  const q = clean(key),
    line = q.replaceAll(' ', ''),
    parts = q.split(' ').filter(Boolean).map(stem);
  function score(i: Index) {
    if (!key) return 1;
    if (i.name === key) return 110;
    if (i.exact.includes(key)) return 100;
    if (!line) return 0;
    if (i.headings[0] === line) return 95;
    if (i.headings.includes(line)) return 90;
    if (parts.length === 1 && parts[0].length >= 4) {
      const eq = (s: string) => s.replace(/ь$/, '') === parts[0];
      if (eq(i.headings[0])) return 88;
      if (i.headings.some(eq)) return 86;
    }
    if (i.headings[0].startsWith(line)) return 80;
    if (i.headings.some((t) => t.startsWith(line))) return 70;
    if (line.length < 2 || parts.every((p) => p.length === 1)) return 0;
    if (i.headings.some((t) => t.includes(line))) return 60;
    if (parts.every((p) => i.headings.some((t) => t.includes(p)))) return 50;
    return line.length >= 3 && parts.every((p) => i.terms.some((t) => t.startsWith(p))) ? 10 : 0;
  }
  return list
    .filter(
      ({ w }) =>
        (!filter.section || filter.section === w.section) &&
        (!filter.initial || initialOf(w.name) === filter.initial) &&
        (!filter.saved || saved.includes(w.id)),
    )
    .map(({ w, idx }) => ({ w, n: score(idx) }))
    .filter((r) => r.n > 0)
    .sort((a, b) => b.n - a.n)
    .map((r) => r.w);
}
export function selected(all: Word[], found: Word[], f: Filters) {
  if (f.word) return all.find((w) => w.id === f.word);
  if (!f.q && !f.initial && !f.section && !f.saved) return all.find((w) => w.id === 'octave');
  return found[0];
}
export const time = (seconds: number) =>
  Math.floor(seconds / 60) + ':' + String(Math.floor(seconds) % 60).padStart(2, '0');
