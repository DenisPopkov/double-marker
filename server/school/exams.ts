import type { FinalExam } from '../../src/school/exam-model';
import { foundation } from './exams/foundation';
import { framing } from './exams/framing';
import { ensemble } from './exams/ensemble';

import { series } from '../press/series';
const additional = Object.fromEntries(series.map((s) => [s.book.id.toLowerCase(), s.exam]));
export const exams: Record<string, FinalExam> = { ...foundation, ...framing, ...ensemble, ...additional };
