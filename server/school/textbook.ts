import { movie } from './study-movie';
import { diagrams, octavePairs } from '../../src/data/study-diagrams';
import { labVisuals } from '../../src/data/lab-plates';
import { basics } from './textbook-basics';
import { works } from '../press';
import { bookForProduct } from '../../src/data/catalog';
import { readPath } from '../../src/data/presentation';
import { allLessons } from '../../src/data/studies';
import { academyPaths } from '../../src/data/academy-paths';
import { academySets } from '../../src/data/academy-sets';
import { words } from './terms/public';
import { batchName, type Index, type Batch } from '../../src/school/textbook/catalog';

export function textbookIndex(): Index {
  return {
    books: works.map((work) => {
      const id = work.id.toLowerCase(),
        book = bookForProduct(id)!;
      return {
        id,
        title: book.title,
        url: readPath(book),
        level: Number(book.level[1]) || 0,
        units: work.units.map((u) => [u.title, u.sheets.map((s) => s.title), u.tasks.map((q) => q.ask)]),
      };
    }),
    lessons: allLessons.map((l) => ({
      id: l.id,
      title: l.title,
      group: l.topic.title,
      href: l.href,
      level: l.level,
      minutes: l.minutes,
    })),
    words: words.map(({ id, name, aliases, section }) => ({ id, name, aliases, section })),
    programs: academySets.map(({ id, title }) => ({
      id,
      title,
      goal: academyPaths[id].result,
      stages: academyPaths[id].stages.map((s) => ({
        ref: s.id + '.' + s.chapter,
        period: s.period,
        task: s.task,
        pass: s.pass,
      })),
    })),
  };
}
export function batches() {
  const store = new Map<string, Batch>();
  const get = (name: string) => {
    if (!store.has(name)) store.set(name, { lessons: [], words: [] });
    return store.get(name)!;
  };
  allLessons.forEach((l, i) => {
    const { id, lead, body, steps, mistake, question, answer, minutes } = l;
    get(batchName('lessons', i)).lessons.push({
      id,
      lead,
      body,
      steps,
      mistake,
      question,
      answer,
      minutes,
      ...('choices' in l
        ? { choices: l.choices, video: l.video, figures: movie(l.number).bars.map((b) => b.score) }
        : Object.hasOwn(basics, l.id)
          ? { figures: [basics[l.id]] }
          : { art: diagrams[id] ?? octavePairs(id) ?? labVisuals[id] }),
    });
  });
  words.forEach(({ id, brief, example, lesson }, i) =>
    get(batchName('words', i)).words.push({
      id,
      brief,
      example,
      lesson: { title: lesson.title, chapter: lesson.chapter, href: lesson.href },
    }),
  );
  return store;
}
