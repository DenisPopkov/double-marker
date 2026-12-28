import { validExecution, type Execution } from './progress/execution';
export type { Execution } from './progress/execution';
import { readLocal, storeLocal } from './local';

export const reportKey = 'dm.school.run.v1';
export const toolLinks = {
  listener: ['Разбор игры', '/school/listener/', 'Проверьте высоту и ритм в медленном темпе.'],
  race: ['Игра по табам', '/school/race/', 'Сначала сыграйте сложный участок, затем повторите весь круг.'],
  tuner: ['Интонация', '/school/tuner/?mode=accuracy', 'Проверьте высоту ноты и добейтесь устойчивого тона.'],
  ear: [
    'Слух',
    '/school/drills/?mode=review',
    'Послушайте трудные интервалы и пропойте верхний звук до ответа.',
  ],
  rhythm: [
    'Ритм',
    '/school/drills/?mode=tap',
    'Снизьте темп и сыграйте ровные доли. Проверьте, не ускоряется ли последняя.',
  ],
  harmony: ['Гармония', '/school/harmony/', 'Сравните две версии одного оборота с разными басами.'],
  practice: [
    'Практика по TAB',
    '/school/practice/',
    'Выделите два соседних события и повторите стык в медленном темпе.',
  ],
  band: ['Игра с группой', '/school/band/', 'Отключите ведущую партию и заполните паузы своим ответом.'],
  studio: ['Запись', '/school/studio/', 'Сопоставьте два дубля на одинаковой громкости.'],
} as const;
export type ToolName = keyof typeof toolLinks;
export type ToolReport = {
  tool: ToolName;
  exercise: string;
  detail: string;
  score?: number;
  bpm?: number;
  execution?: Execution;
};
export type Report = ToolReport & { at: number };
export function validReport(row: unknown): row is Report {
  if (!row || typeof row !== 'object') return false;
  const r = row as Report;
  return (
    Number.isSafeInteger(r.at) &&
    r.at > 0 &&
    r.at <= 8640000000000000 &&
    typeof r.tool === 'string' &&
    Object.hasOwn(toolLinks, r.tool) &&
    typeof r.exercise === 'string' &&
    r.exercise.length > 0 &&
    r.exercise.length <= 100 &&
    typeof r.detail === 'string' &&
    r.detail.length <= 160 &&
    (r.score === undefined || (Number.isInteger(r.score) && r.score >= 0 && r.score <= 100)) &&
    (r.execution === undefined || (r.score !== undefined && validExecution(r.execution))) &&
    (r.bpm === undefined || (Number.isInteger(r.bpm) && r.bpm >= 1 && r.bpm <= 500))
  );
}
export function reports(): Report[] {
  const data = readLocal<unknown>(reportKey, []);
  return Array.isArray(data)
    ? data
        .filter(validReport)
        .sort((x, y) => x.at - y.at)
        .slice(-240)
    : [];
}
export function reportTool({ tool, detail, exercise, score, bpm, execution }: ToolReport): boolean {
  const compact = (s: string, n: number) => s.replace(/\s+/g, ' ').trim().slice(0, n);
  const row: Report = { at: Date.now(), tool, exercise: compact(exercise, 100), detail: compact(detail, 160) };
  if (score !== undefined) row.score = Math.max(0, Math.min(100, Math.round(score)));
  if (bpm !== undefined) row.bpm = Math.round(bpm);
  if (execution) row.execution = execution;
  if (!validReport(row)) return false;
  return storeLocal(reportKey, [...reports(), row].slice(-240));
}
export function comparableId(r: Report) {
  return JSON.stringify([r.tool, r.exercise, r.execution?.ref ?? '', r.execution?.tolerance ?? 0]);
}
export const checked = (item: Report) => item.score !== undefined && !item.execution?.uncertain;
export function progressGroups(data: Report[]) {
  const keys = [...new Set(data.map((row) => row.tool))];
  return keys
    .map((tool) => {
      const rows = data.filter((r) => r.tool === tool);
      const latest = rows.at(-1)!;
      // Compare like with like. A different type of exercise and a different
      // tempo are separate attempts, even if the tool is the same.
      const id = comparableId(latest);
      const points = rows.filter((r) => comparableId(r) === id && r.bpm === latest.bpm && checked(r)).slice(-8);
      const last = checked(latest) ? latest.score : undefined,
        first = points[0]?.score;
      const change = first === undefined || last === undefined || points.length < 2 ? null : last - first;
      return { tool, count: rows.length, latest, points, change, last };
    })
    .sort((a, b) => b.latest.at - a.latest.at);
}
