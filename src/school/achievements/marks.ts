// Keep the file format independent from translated titles and card order.
export const awardKey = 'dm.awards.v1';
export const goals = [
  'sound',
  'parts',
  'pulse',
  'month',
  'chain',
  'ear',
  'repeat',
  'read',
  'tempo',
  'band',
  'writer',
  'studio',
  'combine',
  'tour',
] as const;
export type Goal = (typeof goals)[number];
export type Marks = Partial<Record<Goal, string>>;
export function validDay(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(s)) return false;
  const d = new Date(s + 'T12:00:00Z');
  return Number.isFinite(+d) && d.toISOString().slice(0, 10) === s;
}
export function marksOf(v: unknown): Marks {
  const marks: Marks = {};
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    for (const id of goals) {
      const value = (v as Marks)[id];
      if (value === 'active' || validDay(value)) marks[id] = value;
    }
  }
  return marks;
}
export function joinMarks(a: unknown, b: unknown): Marks {
  const local = marksOf(a),
    incoming = marksOf(b);
  const marks: Marks = {};
  for (const id of goals) {
    const dates = [local[id], incoming[id]].filter(validDay).sort();
    if (dates.length) marks[id] = dates[0];
    else if (local[id] || incoming[id]) marks[id] = 'active';
  }
  return marks;
}
