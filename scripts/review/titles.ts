import baseline from '../../docs/academy/baseline-pages.json' with { type: 'json' };
import { academySets } from '../../src/data/academy-sets';
import { allLessons, videoLessons } from '../../src/data/studies';
import { bookshelf } from '../../src/data/shelf';
import { editions } from '../../src/data/catalog';
import { topicPacks, workbookPages } from '../../src/data/packs';
const plural = new Intl.PluralRules('ru-RU');
export function counted(n: number, one: string, few: string, many: string) {
  const form = plural.select(n);
  return n.toLocaleString('ru-RU') + ' ' + (form === 'one' ? one : form === 'few' ? few : many);
}
export function shelfLine() {
  const prior = Object.entries(baseline).filter(([id]) => !id.startsWith('level-'));
  const before = prior.length;
  const count = bookshelf.length;
  const pages = editions.reduce((s, b) => s + b.pages, 0);
  const topicpages = topicPacks.reduce((s, t) => s + workbookPages(t), 0);
  const questions = editions.reduce((s, b) => s + b.facts!.tasks, 0);
  return {
    before,
    lessons: allLessons.length,
    practicefilms: videoLessons.length,
    count,
    pages,
    topicpages,
    totalpages: pages + topicpages,
    editions: editions.length,
    retained: editions.filter((b) => Object.hasOwn(baseline, b.id.toLowerCase())).length,
    added: editions.filter((b) => !Object.hasOwn(baseline, b.id.toLowerCase())).length,
    prevpages: prior.reduce((n, [, p]) => n + p, 0),
    newpages: editions
      .filter((b) => !Object.hasOwn(baseline, b.id.toLowerCase()))
      .reduce((n, b) => n + b.pages, 0),
    chapters: editions.reduce((s, b) => s + b.facts!.contents.length, 0),
    sheets: editions.reduce((s, b) => s + b.facts!.sheets!, 0),
    tracks: editions.reduce((s, b) => s + b.facts!.tracks!, 0),
    questions,
    programs: academySets.length,
    workbooks: topicPacks.length,
  };
}
