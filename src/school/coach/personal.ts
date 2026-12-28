import { readProgress } from '../../lib/progress';
import { began, bookmark } from '../../academy/continuation';
import { monthState, today } from '../local';
import { profile, practiceLog, goals, schoolInstruments, skills } from '../profile';
import { suggest, schedule, type StudentShelf } from '../plan';
import { reports, progressGroups } from '../tool-report';
export function advice(shelf: StudentShelf) {
  const done = readProgress(),
    positions: Record<string, number> = {};
  for (const d of Object.keys(monthState().done)) done.add('day-' + d);
  for (const b of shelf.books) {
    if (!began(b.id)) continue;
    const position = bookmark(b.id, b.chapters?.length);
    positions[b.id] = position.chapter;
    if (position.finished || position.done.length >= b.size) done.add(b.id);
  }
  const settings = profile(),
    log = practiceLog();
  const queue = suggest(shelf, settings, done, log, today(), positions);
  const groups = progressGroups(reports());
  const weak = groups.find((g) => g.latest.score !== undefined && g.latest.score < 80);
  const recent = log.slice(-7);
  const struggling = [...recent].reverse().find((v) => v.quality === 1);
  return {
    plan: queue.length ? schedule(settings, queue) : [],
    queue,
    level: settings.level,
    minutes: settings.minutes,
    focus: goals[settings.goal],
    instrument: schoolInstruments[settings.instrument],
    weak,
    repeat: struggling ? skills[struggling.skill] : undefined,
  };
}
