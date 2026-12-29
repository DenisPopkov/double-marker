import { readLocal, storeLocal, today } from '../local';
import { possibleStages } from '../stages';

export const recallKey = 'dm.recall.v1';
export type Round = 'week' | 'month';
export type Trial = { date: string; knew: boolean; did: boolean; attempts: number };
export type Plan = { start: string; week?: Trial; month?: Trial };
export type Plans = Record<string, Plan>;
export type Schedule = { round: Round; date: string; status: 'due' | 'next' | 'passed'; retry: boolean };

export function validRef(ref: string) {
  return (
    possibleStages.has(ref) ||
    /^(?:(?:sound|guitars|hands|rhythm|notes|harmony|cables|amps|pedals|processors)-(?:0[1-9]|10)|practice-(?:10[1-9]|1[1-9][0-9]|[2-4]\d\d|500)|p(?:0[1-9]|[1-9]\d|100)\.(?:[1-9]|[1-3]\d|40)|month-(?:[1-9]|[12]\d|30)|skill-(?:\d|[1-3]\d|4[0-8])|exam-[0-6])$/.test(
      ref,
    )
  );
}
export const validDate = (s: unknown): s is string =>
  typeof s === 'string' &&
  /^(?:19|20|21)\d\d-\d\d-\d\d$/.test(s) &&
  Number.isFinite(Date.parse(s)) &&
  new Date(s).toISOString().slice(0, 10) === s;
// ISO calendar dates come from local time. Work on UTC midnights so DST cannot
// move a deadline to the previous or next local day.
export function plus(s: string, n: number) {
  return new Date(Date.parse(s) + 86400000 * n).toISOString().slice(0, 10);
}
export const passed = (t?: Trial) => !!t?.knew && t.did;
const later = (a: string, b: string) => (a > b ? a : b);
export function schedule(plan: Plan, now = today()): Schedule {
  if (passed(plan.month)) return { round: 'month', date: plan.month!.date, status: 'passed', retry: false };
  const round = passed(plan.week) ? 'month' : 'week';
  const t = plan[round];
  const first = round === 'week' ? plus(plan.start, 7) : later(plus(plan.start, 30), plus(plan.week!.date, 1));
  const date = t ? later(first, plus(t.date, 1)) : first;
  return { round, date, status: date <= now ? 'due' : 'next', retry: !!t };
}
export function trial(plan: Plan, round: Round, now: string, knew: boolean, did: boolean): Plan | undefined {
  const state = schedule(plan, now);
  if (!validDate(now) || state.status !== 'due' || state.round !== round) return;
  const attempts = Math.min(9999, 1 + (plan[round]?.attempts || 0));
  return { ...plan, [round]: { date: now, knew, did, attempts } };
}
export function validPlan(raw: unknown): raw is Plan {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const plan = raw as Plan;
  if (!validDate(plan.start) || Object.keys(plan).some((k) => !['start', 'week', 'month'].includes(k)))
    return false;
  let check: Plan = { start: plan.start };
  for (const r of ['week', 'month'] as const) {
    if (!Object.hasOwn(plan, r)) continue;
    const t = plan[r];
    if (
      !t ||
      typeof t !== 'object' ||
      Object.keys(t).length !== 4 ||
      !validDate(t.date) ||
      typeof t.did !== 'boolean' ||
      typeof t.knew !== 'boolean' ||
      !Number.isInteger(t.attempts) ||
      t.attempts < 1 ||
      t.attempts > 9999
    )
      return false;
    const due = schedule(check, t.date);
    if (due.round !== r || due.status !== 'due' || t.date < plus(due.date, t.attempts - 1)) return false;
    check = { ...check, [r]: t };
  }
  return true;
}
export function plans(data: unknown = readLocal(recallKey, {})): Plans {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
  return Object.fromEntries(Object.entries(data).filter(([k, v]) => validRef(k) && validPlan(v)));
}
export function validPlans(data: unknown): data is Plans {
  return (
    !!data &&
    typeof data === 'object' &&
    !Array.isArray(data) &&
    Object.keys(data).length <= 2800 &&
    Object.keys(data).length === Object.keys(plans(data)).length
  );
}
// A later completion starts a new course of checks. For the same completion,
// never replace a passed check with an unpassed attempt from another browser.
export function mergePlans(a: Plans, b: Plans): Plans {
  const joined = { ...a };
  for (const [ref, plan] of Object.entries(b)) {
    const old = joined[ref];
    if (!old || old.start < plan.start) {
      joined[ref] = plan;
      continue;
    }
    if (old.start > plan.start) continue;
    const rank = (v: Plan) => Number(passed(v.week)) + Number(passed(v.month));
    const last = (v: Plan) => v.month?.date ?? v.week?.date ?? v.start;
    if (rank(plan) > rank(old) || (rank(plan) === rank(old) && last(plan) > last(old))) joined[ref] = plan;
  }
  return joined;
}
export function recordChanges(changes: [string, boolean][], date = today()) {
  if (!changes.length) return true;
  const data = plans();
  let changed = false;
  for (const [ref, on] of changes) {
    if (!validRef(ref)) continue;
    if (on) {
      data[ref] = { start: date };
      changed = true;
    } else if (data[ref]) {
      delete data[ref];
      changed = true;
    }
  }
  return !changed || storeLocal(recallKey, data);
}
export function changedLessons(before: Set<string>, after: Set<string>) {
  const changes: [string, boolean][] = [];
  for (const ref of after) if (!before.has(ref)) changes.push([ref, true]);
  for (const ref of before) if (!after.has(ref)) changes.push([ref, false]);
  return recordChanges(changes);
}
export const afterChapter = (ref: string, chapter: number, before: number[], after: number[]) => {
  const complete = (done: number[]) => done.includes(2 * chapter - 1) && done.includes(2 * chapter);
  return complete(before) === complete(after) || recordChanges([[ref + '.' + chapter, complete(after)]]);
};
