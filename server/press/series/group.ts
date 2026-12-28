import { note } from '../../../src/academy/model';
import { line, section, unit, page, task, soundtrack, table, clip, pitch, type Figure } from './author';
type Melody = [title: string, score: string, idea: string, action: string, challenge: string, check: string];
export type Drill = [
  title: string,
  story: string,
  chart: string,
  rows: string[],
  order: string,
  challenge: string,
  check: string,
];
type Check = [question: string, answers: string, why: string];
type Tab = Extract<Figure, { kind: 'bar' }>;
export function phrase(name: string, s: string) {
  return line(name, s.replace(/\b([1-6])(\d{1,2})\b/g, '$1/$2')) as Tab;
}
function draw(tab: Tab) {
  const grid: string[] = [],
    attacks: number[] = [];
  for (const [s, n, d] of tab.beats) {
    if (!Number.isInteger(d)) throw Error('Только целые восьмые ' + tab.name);
    if (s) attacks.push(grid.length + 1);
    grid.push(s ? note(pitch(s, n)) : '–');
    for (let k = 1; k < d; k++) grid.push(s ? '→' : '–');
  }
  if (grid.length !== 8) throw Error('В такте ' + grid.length + ' восьмых · ' + tab.name);
  return { grid, attacks, events: soundtrack(tab)[0].events };
}
function detail(m: Melody, pos: number, bpm: number) {
  const [name, scoreText, text, action, ask, answer] = m;
  const tab = phrase(name, scoreText);
  const { attacks, events } = draw(tab);
  const count = attacks.map((n) => String(Math.ceil(n / 2)) + (n % 2 ? '' : '-и')).join(' · ');
  const left = events.reduce((s, [ns, d]) => s + (!ns.length ? d : 0), 0);
  const end = tab.beats.filter(([s]) => s).at(-1)!;
  const walk =
    action +
    ' Щипки на счёт ' +
    count +
    '. Паузы в восьмых — ' +
    left +
    '. Последняя нота — ' +
    note(pitch(end[0], end[1])) +
    '.';
  return {
    events,
    tab,
    sheet: page(pos ? 'Партия партнёра' : 'Партия гитариста', name, text, tab, walk, ask, answer, [
      clip(name, events, bpm),
    ]),
  };
}
export function study(label: string, [name, story, columns, rows, drill, ask, answer]: Drill) {
  return page(label, name, story, table('Рабочая схема', columns, ...rows), drill, ask, answer);
}
export function pair(
  title: string,
  idea: string,
  reason: string,
  caseText: string,
  assign: string,
  bpm: number,
  first: Melody,
  second: Melody,
  rehearsal: Drill,
  change: Drill,
  q1: Check,
  q2: Check,
) {
  const a = detail(first, 0, bpm),
    b = detail(second, 1, bpm);
  const both = clip('Вместе · ' + bpm + ' BPM', a.events, bpm, b.events);
  const lines = [a, b].map(({ tab }) => draw(tab).grid);
  const count = table(
    'Две партии по восьмым · 4/4',
    'Доля|Гитара|Партнёр',
    ...Array.from({ length: 4 }, (_, i) =>
      [String(i + 1) + ' и', ...lines.map((row) => row.slice(2 * i, 2 * i + 2).join('  /  '))].join('|'),
    ),
  );
  return section(
    unit(title, idea, reason, count, caseText, assign, task(...q1), task(...q2), [both]),
    a.sheet,
    b.sheet,
    study('Репетиционный зал', rehearsal),
    study('Новый состав', change),
  );
}
