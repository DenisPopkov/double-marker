import {lessonChart,cycleFor} from './score-books';
import { sourcesFor } from '../press/series/sources';
import { photosFor } from './hands';
import { demos } from './demos';
import { termsFor } from './glossary';
import { bookForProduct } from '../../src/data/catalog';
import { readPath, bookPath } from '../../src/data/presentation';
import { exams } from './exams';
import type { Work } from '../press/kit';
import type { StudyProject } from '../../src/school/notebook-model';
import type { FinalExam } from '../../src/school/exam-model';
export function examFor(work: Work): FinalExam {
  const exam = exams[work.id.toLowerCase()];
  if (!exam) throw Error('Отсутствует итоговая проверка ' + work.id);
  return exam;
}
export function project(work: Work, chapter: number): StudyProject {
  const exam = examFor(work);
  const unit = work.units[chapter - 1];
  const sheet =
    unit.sheets.find((s) => !s.placement && !s.blind && s.ask && s.ask !== unit.tryIt) ??
    unit.sheets.find((s) => s.ask && s.ask !== unit.tryIt);
  const related = bookForProduct(exam.related.id.toLowerCase());
  const final = chapter === work.units.length;
  return {
    score:lessonChart(work,chapter),cycle:cycleFor(work,chapter),
    hands: photosFor(work.id.toLowerCase() + '-' + chapter),
    demo: demos[work.id.toLowerCase()],
    sources: sourcesFor(work.id,chapter),
    terms: termsFor([...unit.prose, unit.example, unit.tryIt].join(' ')),
    assignment: unit.tryIt,
    repeat: sheet?.ask || unit.tasks[1].ask,
    check: exam.checkpoints.find((c) => c.chapter === chapter),
    exam: final ? exam : undefined,
    next:
      final && related
        ? {
            title: related.title,
            href: readPath(related) + '?chapter=' + exam.related.chapter,
            about: bookPath(related),
          }
        : undefined,
  };
}
