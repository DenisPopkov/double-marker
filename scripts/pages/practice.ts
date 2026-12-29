import { findReference, referenceResult } from '../../server/school/find-reference';
import type { BookDetails } from '../../src/academy/model';
import { findEndpoint } from '../../server/school/find-endpoint';
import { explicitChapter } from '../../server/school/coach-reference';
import { coachEndpoint, readSection } from '../../server/school/coach-section';
import { registerAtlas } from '../../server/press/atlas-query';
import { registerInteractive } from '../../server/interactive';
import { missing } from '../../server/common';
import { createRouter, type Query } from './router';
import type { Package } from './packages';

export function practice(query: Query, source?: Package) {
  // A route closes over just this request's book. Parallel visits to two
  // chapters, or a cache eviction during playback, cannot swap the keys.
  const { app, handle } = createRouter();
  if (query.url.pathname === '/api/school/find') {
    const matches = source?.name === 'questions' && source.matches;
    findEndpoint(app, (topic) => {
      if (matches && Object.hasOwn(matches, topic)) return matches[topic];
      const ref = findReference(topic);
      if (!ref || source?.name !== ref.book) throw missing();
      const book = source.pages['/api/editions/' + ref.book] as BookDetails | undefined;
      if (!book || book.id !== ref.book || !book.slug || !book.contents || !book.pages) throw missing();
      return referenceResult(ref, book);
    });
    return handle(query);
  }
  if (query.url.pathname === '/api/school/coach') {
    if (source?.name === 'questions' && source.questions) {
      const answers = source.questions;
      coachEndpoint(app, (question, ref) => {
        if (ref || !Object.hasOwn(answers, question)) throw missing();
        return answers[question];
      });
      return handle(query);
    }
    // Missing data from a previous deployment is handled by the full worker.
    if (!source?.chapters?.length || source.chapters.some((c) => !c.coach))
      throw Error('Нет данных для разбора');
    coachEndpoint(app, (question, selected) => {
      const ref = selected ?? explicitChapter(question);
      if (!ref || ref.book !== source.name) throw missing();
      const item = source.chapters?.[ref.chapter - 1];
      if (!item) return { also: [] };
      const info = item.coach;
      if (!info || info.book !== ref.book || info.chapter !== ref.chapter) throw missing();
      return readSection(selected ? question : 'Объясни проще', info, item.entry);
    });
    return handle(query);
  }
  registerAtlas(app, source?.atlas);
  registerInteractive(
    app,
    (req) => {
      const { id, n } = req.params as { id: string; n: string };
      const unit = source?.name === id ? source?.chapters?.[Number(n) - 1] : undefined;
      if (!unit) throw missing();
      return { entry: unit.entry, lab: () => unit.lab };
    },
    (id) => (source?.keys && Object.hasOwn(source.keys, id) ? source.keys[id] : undefined),
  );
  return handle(query);
}
