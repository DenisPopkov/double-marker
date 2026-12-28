import { compare, workshop } from './handbook';
import { illustrated } from './figures';
import type { LineDrawing } from '../../../src/academy/model';
import type { StudyProcess } from '../study-effects';
import type { Drill } from './group';

const lesson = workshop(
  'Схема',
  'Сравнение на слух',
  'Читаем паспорт',
  'Выбор',
  'Поиск причины',
  'Словарь и практика',
);
type Q = [question: string, choices: string, reason: string];
type A = [
  title: string,
  listen: string,
  fx: StudyProcess,
  caption: string,
  check: string,
  ask: string,
  answer: string,
  base?: StudyProcess,
  from?: string,
];
type Gloss = [title: string, context: string, words: string[], action: string, check: string, answer: string];
export function gearLesson(
  title: string,
  intro: string,
  explain: string,
  example: string,
  practice: string,
  score: [string, string, number],
  q: Q,
  r: Q,
  fig: LineDrawing,
  scheme: Drill,
  test: A,
  specs: Drill,
  choice: Drill,
  problem: Drill,
  gloss: Gloss,
) {
  const [name, story, fx, b, instruction, ask, answer, control, a = 'Исходная фраза'] = test;
  const sheet = compare(
    [name, story, 'Файл|Условие', ['А|' + a, 'Б|' + b, 'Тест|' + score[0]], instruction, ask, answer],
    score[1],
    score[2],
    fx,
    [a, b],
    control,
  );
  const [word, context, rows, action, check, solution] = gloss;
  return lesson(
    title,
    intro,
    explain,
    example,
    practice,
    score,
    q,
    r,
    illustrated(fig, scheme),
    sheet,
    specs,
    choice,
    problem,
    [word, context, 'Термин|Значение', rows, action, check, solution],
  );
}
