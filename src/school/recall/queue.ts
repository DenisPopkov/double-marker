import { bookmark, began } from '../../academy/continuation';
import { readProgress } from '../../lib/progress';
import { skills, levels } from '../../pathway/course';
import { mapState, toMap } from '../../pathway/state';
import { monthState, today } from '../local';
import type { StudentShelf } from '../plan';
import { completedStages, stageRef } from '../program-model';
import { plans, schedule, validDate, type Plan, type Schedule } from './clock';

export const groups = {
  lesson: 'Уроки',
  chapter: 'Главы',
  program: 'Этапы программ',
  month: 'Первый месяц',
  skill: 'Навыки',
  exam: 'Уровни',
};
export type Topic = { ref: string; group: keyof typeof groups; title: string; about: string; href: string };
export type Row = Topic & { plan?: Plan; next?: Schedule };
export function library(shelf: StudentShelf) {
  const rows: Topic[] = [];
  for (const l of shelf.lessons)
    rows.push({
      ref: l.id,
      title: l.title,
      group: 'lesson',
      about: 'Урок · ' + (l.goal || l.id),
      href: l.href,
    });
  for (const b of shelf.books)
    b.chapters?.forEach((title, i) =>
      rows.push({
        ref: b.id + '.' + (i + 1),
        title,
        group: 'chapter',
        about: b.title + ' · Глава ' + (i + 1),
        href: b.href + '?chapter=' + (i + 1),
      }),
    );
  for (const p of shelf.programs ?? [])
    for (let i = 0; i < p.size; i++)
      rows.push({
        ref: stageRef(p.id, i),
        title: p.title,
        group: 'program',
        about: 'Программа · Этап ' + (i + 1),
        href: p.href.split('#')[0] + '#pr-row-' + i,
      });
  for (const day of shelf.month)
    rows.push({
      ref: 'month-' + day.day,
      title: day.title,
      group: 'month',
      about: 'Первый месяц · День ' + day.day,
      href: '/school/month/?day=' + day.day,
    });
  for (const skill of skills)
    rows.push({
      ref: 'skill-' + skill.id,
      title: skill.name,
      group: 'skill',
      about: 'Навык · ' + levels[skill.level],
      href: toMap(skill.id),
    });
  levels.forEach((title, i) =>
    rows.push({
      ref: 'exam-' + i,
      title,
      group: 'exam',
      about: 'Уровень ' + i + ' · Испытание',
      href: toMap(i * 7) + '#exam',
    }),
  );
  return rows;
}
export function completed(shelf: StudentShelf) {
  const done = new Map<string, string | undefined>();
  for (const id of readProgress()) done.set(id, undefined);
  for (const id of completedStages()) done.set(id, undefined);
  for (const b of shelf.books) {
    const n = b.chapters?.length ?? 0;
    if (!began(b.id, n)) continue;
    const marks = new Set(bookmark(b.id, n).done);
    for (let i = 1; i <= n; i++)
      if (marks.has(i * 2) && marks.has(i * 2 - 1)) done.set(b.id + '.' + i, undefined);
  }
  const path = mapState();
  for (const [label, values] of [
    ['skill', path.done],
    ['exam', path.exams],
    ['month', monthState().done],
  ] as const)
    for (const [id, date] of Object.entries(values)) if (validDate(date)) done.set(label + '-' + id, date);
  return done;
}
const priority = { due: 0, next: 1, passed: 2 };
export function upcoming(shelf: StudentShelf, now = today(), data = plans(), done = completed(shelf)): Row[] {
  const rows: Row[] = [];
  for (const item of library(shelf)) {
    if (!done.has(item.ref)) continue;
    const date = done.get(item.ref);
    const saved = data[item.ref];
    const plan = date && date !== saved?.start ? { start: date } : saved;
    rows.push({ ...item, plan, next: plan ? schedule(plan, now) : undefined });
  }
  return rows.sort((a, b) => {
    if (!a.next || !b.next) return a.next ? -1 : b.next ? 1 : 0;
    return (
      priority[a.next.status] - priority[b.next.status] ||
      (a.next.status === 'passed' ? -1 : 1) * a.next.date.localeCompare(b.next.date)
    );
  });
}
export const dateText = (day: string) =>
  new Date(day).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
export const checkLink = (ref?: string) => '/school/review/' + (ref ? '?topic=' + encodeURIComponent(ref) : '');
