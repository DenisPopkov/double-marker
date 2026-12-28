import { packs, pagesPerLesson, workbookStart } from '../src/data/packs';
import { lessons } from '../src/data/lessons';
import type { Printable, Chapter } from './workbook-zip';
export const files: Printable[] = packs.map((p) => ({
  id: p.id,
  name: p.title,
  pdf: '/workbooks/' + p.id + '.pdf',
  filename: p.number + ' — ' + p.title + '.pdf',
  pagesBeforeLessons: workbookStart(p.items.length, 0) - 1,
  pagesPerLesson,
  lessons: p.items.map((l) => l.id),
}));
export const catalog: Chapter[] = lessons.map((l) => ({
  id: l.id,
  title: l.title,
  topic: l.topic.title,
  minutes: l.minutes,
}));
