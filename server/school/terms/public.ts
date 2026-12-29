import { glossary } from './rows';
import { termKey, byTerm } from '../../../src/school/atlas/directory';
import { entries } from '../../../src/school/reader/edition-index';
import { workById } from '../../press';
import { bookForProduct } from '../../../src/data/catalog';
import voices from '../../../src/data/term-voices.json';
import { atlasLookup, type Word } from '../../../src/school/glossary/model';

const index = new Map(byTerm.map((ref) => [termKey(atlasLookup(ref.term)), ref]));
const atlas = entries.find((e) => e.id === 'p100')!;
export const words: Word[] = glossary
  .map(({ chapter, sound, ...entry }): Word => {
    const { ms, peaks } = voices[entry.id as keyof typeof voices];
    const [book, n] = chapter.split('.').map(Number);
    const b = entries.find((w) => w.id === 'p' + String(book).padStart(2, '0'))!;
    const clips = workById(b.id)!.units[n - 1].audio.map((a) => a.label);
    const page = bookForProduct(b.id)!.facts!.starts![n - 1];
    const ref = [entry.name, ...entry.aliases.split(', ')].map((t) => index.get(termKey(t))).find(Boolean);
    return {
      ...entry,
      voice: { ms, peaks },
      sound,
      lesson: {
        id: b.id,
        index: n,
        title: b.title,
        chapter: b.chapters[n - 1],
        href: b.url + '?chapter=' + n,
        page,
        clips,
      },
      atlas: ref
        ? { name: ref.term, chapter: ref.chapter, href: atlas.url + '?chapter=' + ref.chapter + '#guide' }
        : undefined,
    };
  })
  .sort((a, b) => a.name.localeCompare(b.name, 'ru'));
