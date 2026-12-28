import { academySets, setLink } from '../../src/data/academy-sets';
import { academyPaths } from '../../src/data/academy-paths';
import { editions, sku } from '../../src/data/catalog';
import { allLessons as lessons } from '../../src/data/studies';
import { bookPath, readPath } from '../../src/data/presentation';
import { packPath, topicPacks } from '../../src/data/packs';
import { monthIndex } from './month';
import type { StudentShelf } from '../../src/school/plan';
const catalog = Object.fromEntries([
  ...editions.map((b) => [sku(b), { title: b.title, href: bookPath(b) }]),
  ...topicPacks.map((p) => [p.id, { title: p.title, href: packPath(p) }]),
]);
export function studentShelf(): StudentShelf {
  return {
    catalog,
    books: editions.map((b) => ({
      id: sku(b),
      title: b.title,
      href: readPath(b),
      level: Number(b.level[1]) || 0,
      chapters: b.contents,
      size: b.facts!.tasks,
      goal: b.facts!.goal,
    })),
    lessons: lessons.map((l) => ({
      id: l.id,
      title: l.title,
      href: l.href,
      level: l.level,
      goal: l.topic.short,
      size: l.minutes,
    })),
    programs: academySets.map((s) => ({
      id: s.id,
      title: s.title,
      href: setLink(s.id) + '#program',
      size: academyPaths[s.id].stages.length,
    })),
    month: monthIndex.map(({ day, title }) => ({ day, title })),
  };
}
