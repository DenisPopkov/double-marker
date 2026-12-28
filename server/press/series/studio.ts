import { compare, workshop, type Scene } from './handbook';
import type { StudyProcess } from '../study-effects';

type AB = [
  title: string,
  listen: string,
  what: StudyProcess,
  caption: string,
  experiment: string,
  ask: string,
  solution: string,
  control?: StudyProcess,
  first?: string,
];
type Question = [text: string, choices: string, reason: string];
export function audioCourse(a: string, b: string, c: string) {
  const lesson = workshop(a, 'Два дубля', b, c);
  return function module(
    title: string,
    start: string,
    explain: string,
    example: string,
    practice: string,
    score: [string, string, number],
    first: Question,
    last: Question,
    chart: Scene,
    test: AB,
    next: Scene,
    project: Scene,
  ) {
    const [t, intro, fx, caption, change, ask, answer, other, base = 'Исходный сигнал'] = test;
    const sheet = compare(
      [
        t,
        intro,
        'Модель|Что звучит',
        ['А|' + base, 'Б|' + caption, 'Материал|' + score[0]],
        change,
        ask,
        answer,
      ],
      score[1],
      score[2],
      fx,
      [base, caption],
      other,
    );
    return lesson(title, start, explain, example, practice, score, first, last, chart, sheet, next, project);
  };
}
