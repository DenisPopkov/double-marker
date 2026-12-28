import { academyPaths } from '../../src/data/academy-paths';
import { academySet } from '../../src/data/academy-sets';
import { bookForProduct } from '../../src/data/catalog';
import { readPath } from '../../src/data/presentation';
import type { ProgramCard } from '../../src/school/program-model';
import { missing } from '../common';

export function programFor(id: string): ProgramCard {
  const set = academySet(id);
  const plan = academyPaths[id];
  if (!set || !plan || !set.parts.every((part) => !/^p\d/.test(part) || bookForProduct(part))) throw missing();
  const { forWhom, result, weeks } = plan;
  const stages = plan.stages.map((s) => {
    const b = bookForProduct(s.id);
    if (!b || !b.contents[s.chapter - 1] || !set.parts.includes(s.id)) throw missing();
    return {
      period: s.period,
      id: s.id,
      chapter: s.chapter,
      book: b.title,
      unit: b.contents[s.chapter - 1],
      url: readPath(b) + '?chapter=' + s.chapter,
      work: { task: s.task, pass: s.pass },
    };
  });
  return { id, forWhom, result, weeks, stages };
}
