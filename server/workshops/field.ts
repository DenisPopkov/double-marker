import type { TopicId } from '../../src/data/topics';

type Three = [string, string, string];
type Example = [string, string];
export type Fieldwork = {
  id: string;
  title: string;
  premise: string;
  cases: [Example, Example];
  table: [Three, Three, Three, Three];
  point: string;
  project: string;
  setup: string;
  actions: Three;
  ask: string;
  options: Three;
  key: number;
  why: string;
  follow: string;
};

function cells(value: string, n: number) {
  const parts = value.split('|').map((s) => s.trim());
  if (parts.length !== n || parts.some((p) => !p)) throw Error('Проверьте строку практикума ' + value);
  return parts;
}

// Keep authored questions and the answer key on the server. Only a reader
// with the lesson entitlement receives the worked examples and exercise.
export function series(topic: TopicId) {
  return (
    number: number,
    title: string,
    premise: string,
    a: string,
    b: string,
    grid: [string, string, string, string],
    point: string,
    project: string,
    setup: string,
    actions: Three,
    quiz: string,
    why: string,
    follow: string,
  ): Fieldwork => {
    const id = topic + '-' + String(number).padStart(2, '0');
    const [ask, right, x, y] = cells(quiz, 4);
    const key = ([...ask].reduce((sum, c) => sum + c.charCodeAt(0), 0) + number) % 3;
    const options: string[] = [x, y];
    options.splice(key, 0, right);
    return {
      id,
      title,
      premise,
      cases: [cells(a, 2) as Example, cells(b, 2) as Example],
      table: grid.map((row) => cells(row, 3)) as Fieldwork['table'],
      point,
      project,
      setup,
      actions,
      ask,
      options: options as Three,
      key,
      why,
      follow,
    };
  };
}
