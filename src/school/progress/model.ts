import { levels, skills } from '../../pathway/course';
import { toMap, type MapState } from '../../pathway/state';
import { today } from '../local';
import { windows } from '../../performance/game';
import { goals, goalSkills, skills as fields, type PracticeLog, type Profile } from '../profile';
import { checked, comparableId as groupId, toolLinks, type Report, type ToolName } from '../tool-report';

export { checked, groupId };
export type Scored = Report & { score: number };
export const stamp = (at: number) => today(new Date(at));
export const monthName = (s: string) =>
  new Date(s + '-15T12:00:00').toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' });
export const dateWords = (s: string) =>
  new Date(s + 'T12:00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' });
export function dayNo(s: string) {
  const date = new Date(s + 'T00:00:00Z');
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === s ? Math.floor(+date / 86400000) : NaN;
}
const fromDay = (days: number) => new Date(days * 86400000).toISOString().slice(0, 10);
export const average = (values: number[]) =>
  values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : undefined;
export const ratio = (x: number, n: number) => (n > 0 ? Math.round((100 * x) / n) : undefined);
export const sign = (value: number) => (value > 0 ? '+' : '') + value;
const fromRange = (day: string, now: string, days: number) => {
  const delta = dayNo(now) - dayNo(day);
  return delta >= 0 && (!days || delta < days);
};
export function windowOf(reports: Report[], log: PracticeLog[], now: string, days: number) {
  const entries = reports.filter((r) => fromRange(stamp(r.at), now, days));
  const notes = log.filter((r) => fromRange(r.date, now, days));
  const graded = entries.filter(checked) as Scored[];
  return {
    entries,
    notes,
    graded,
    unreliable: entries.filter((r) => r.execution?.uncertain).length,
    minutes: notes.reduce((a, r) => a + r.minutes, 0),
    days: new Set([...notes.map((r) => r.date), ...graded.map((r) => stamp(r.at))]).size,
  };
}
export type Metric = 'score' | 'bpm' | 'pulse' | 'pitch';
export const metrics: Record<Metric, [string, string]> = {
  score: ['Результат', '%'],
  bpm: ['Темп', 'уд/мин'],
  pulse: ['Ритм', '%'],
  pitch: ['Высота', '%'],
};
export function metric(r: Scored, key: Metric) {
  const m = r.execution;
  if (key === 'pulse') return m && ratio(m.pulse, m.count);
  if (key === 'pitch') return m && ratio(m.inTune, m.judged);
  return r[key];
}
export function byExercise(rows: Scored[]) {
  const groups = new Map<string, Scored[]>();
  for (const r of rows) {
    const id = groupId(r);
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id)!.push(r);
  }
  return [...groups]
    .map(([id, items]) => {
      const latest = items.at(-1)!;
      const label =
        toolLinks[latest.tool][0] +
        ' · ' +
        latest.exercise +
        (latest.execution?.tolerance ? ' · до ' + latest.execution.tolerance + ' мс' : '');
      return { id, items, label, latest };
    })
    .sort((a, b) => b.latest.at - a.latest.at);
}
export function byDay(items: Scored[], key: Metric) {
  const days = new Map<string, number[]>();
  for (const r of items) {
    const day = stamp(r.at),
      x = metric(r, key);
    if (x === undefined) continue;
    if (!days.has(day)) days.set(day, []);
    days.get(day)!.push(x);
  }
  return [...days].map(([date, values]) => ({ date, value: average(values)!, n: values.length }));
}
export function measurements(items: Scored[]) {
  const batch = items.flatMap((r) => (r.execution ? [r.execution] : []));
  const totals = batch.reduce(
    (a, r) => ({
      count: a.count + r.count,
      pulse: a.pulse + r.pulse,
      judged: a.judged + r.judged,
      inTune: a.inTune + r.inTune,
      extra: a.extra + r.extra,
      missed: a.missed + r.missed,
    }),
    { count: 0, pulse: 0, judged: 0, inTune: 0, extra: 0, missed: 0 },
  );
  return {
    ...totals,
    attempts: batch.length,
    tempo: ratio(totals.pulse, totals.count),
    pitch: ratio(totals.inTune, totals.judged),
  };
}
export function compareMonth(items: Scored[], a: string, b: string) {
  const extract = (key: string) => items.filter((x) => stamp(x.at).startsWith(key + '-'));
  const first = extract(a),
    last = extract(b);
  const same = new Set(first.map((x) => x.bpm).filter((n) => last.some((x) => x.bpm === n)));
  const view = (xs: Scored[]) => ({
    count: xs.length,
    fastest: xs.reduce<number | undefined>(
      (max, x) => (x.score >= 80 && x.bpm !== undefined ? Math.max(max ?? 0, x.bpm) : max),
      undefined,
    ),
    days: new Set(xs.map((r) => stamp(r.at))).size,
    common: xs.filter((r) => same.has(r.bpm)).length,
    // Equal weight per tempo to avoid a month with many slow warm-ups looking stronger.
    score: average(
      [...same].map((n) => {
        const sameTempo = xs.filter((x) => x.bpm === n);
        return sameTempo.reduce((sum, x) => sum + x.score, 0) / sameTempo.length;
      }),
    ),
  });
  return { a: view(first), b: view(last), shared: [...same] };
}
const areas: Record<ToolName, keyof typeof fields> = {
  tuner: 'technique',
  rhythm: 'rhythm',
  ear: 'ear',
  harmony: 'theory',
  listener: 'technique',
  practice: 'technique',
  studio: 'sound',
  band: 'improv',
  race: 'rhythm',
};
export function findings(items: Scored[], prefs: Profile) {
  const tests = byExercise(items).flatMap(({ items: rows }) => {
    const rates = new Set(rows.map((r) => r.bpm));
    return [...rates].map((rate) => {
      const pair = rows.filter((x) => x.bpm === rate);
      const latest = pair.at(-1)!;
      const last = pair.slice(-5);
      const reliable = last.length >= 3 && new Set(last.map((x) => stamp(x.at))).size >= 2;
      const score = average(last.map((x) => x.score))!;
      const trend = last.length > 1 ? last.at(-1)!.score - last[0].score : undefined;
      const inFocus = areas[latest.tool] === goalSkills[prefs.goal];
      return { latest, score, trend, inFocus, n: last.length, reliable };
    });
  });
  const steady = tests.filter((t) => t.reliable);
  const byGoal = (a: (typeof tests)[number], b: (typeof tests)[number]) =>
    Number(b.inFocus) - Number(a.inFocus);
  const strong = steady
    .filter((t) => t.score >= 85)
    .sort((a, b) => b.score - a.score || byGoal(a, b) || b.latest.at - a.latest.at)[0];
  const needs = steady
    .filter((t) => t.score < 75)
    .sort((a, b) => byGoal(a, b) || a.score - b.score || b.latest.at - a.latest.at)[0];
  const recent = tests.sort((a, b) => b.latest.at - a.latest.at)[0];
  return { strong, needs, recent, focus: goals[prefs.goal] };
}
export function planAdvice(row: Scored) {
  const m = row.execution;
  let text: string = toolLinks[row.tool][2],
    rate = row.bpm;
  if (m) {
    const pulse = ratio(m.pulse, m.count)!;
    const pitch = ratio(m.inTune, m.judged);
    if (m.missed > 0 && m.missed * 5 >= m.count)
      text =
        'Сыграйте один переход до и после пропуска. Проверьте, слышно ли каждую атаку. Затем соберите такт.';
    else if (pulse < 80 && (pitch === undefined || pulse <= pitch))
      text = 'Простучите ритм на одной струне. Соедините две соседние доли и проверьте щипки под метроном.';
    else if (pitch !== undefined && pitch < 80)
      text =
        'Удержите спорную ноту и сравните её с образцом. Затем добавьте один соседний звук и повторите переход.';
    else if (m.extra)
      text = 'Оставьте паузу после каждого щипка. Проверьте глушение струн и звук щелчка в записи.';
  }
  const confident =
    row.score >= 85 &&
    (!m ||
      (m.missed + m.extra === 0 && m.pulse / m.count >= 0.85 && (!m.judged || m.inTune / m.judged >= 0.85)));
  if (confident && m)
    text =
      'Сыграйте дважды без подсказки. Если оба раза получилось, попробуйте поднять темп и сохраните новый дубль.';
  if ((row.tool === 'race' || row.tool === 'listener') && rate && rate >= 42 && rate <= 150)
    rate = Math.max(42, Math.min(150, confident ? rate + 4 : row.score < 75 ? Math.round(rate * 0.85) : rate));
  else rate = undefined;
  const ref = m?.ref;
  const windowIndex = m ? windows.indexOf(m.tolerance) : -1;
  const gameLevel = row.tool === 'race' && windowIndex >= 0 ? '&level=' + windowIndex : '';
  const href =
    ref && ['listener', 'race'].includes(row.tool) && /^[a-z0-9-]+$/.test(ref) && ref !== 'mine'
      ? toolLinks[row.tool][1] + '?exercise=' + ref + (rate ? '&tempo=' + rate : '') + gameLevel
      : toolLinks[row.tool][1];
  return { text, href, rate: href === toolLinks[row.tool][1] ? undefined : rate };
}
export function forecast(map: MapState, now: string) {
  const good = (s: string) => !!s && dayNo(s) <= dayNo(now);
  const stages = levels.map((name, i) => {
    const tasks = skills.filter((s) => s.level === i);
    const remaining = tasks.filter((s) => !good(map.done[s.id]));
    return { name, i, remaining, pass: good(map.exams[i]), size: tasks.length };
  });
  const stage = stages.find((s) => s.remaining.length || !s.pass);
  const history = Object.values(map.done).filter((s) => good(s) && fromRange(s, now, 42));
  const dates = [...new Set(history)].sort();
  const span = dates.length ? dayNo(now) - dayNo(dates[0]) + 1 : 0;
  const gap = dates.length ? dayNo(now) - dayNo(dates.at(-1)!) : 0;
  // Estimate a date for the next self-check, never a pass probability.
  const remaining = stage?.remaining.length ?? 0;
  const days =
    remaining && dates.length >= 3 && span >= 7 && gap <= 14
      ? Math.ceil((remaining * span) / history.length)
      : undefined;
  const href = stage
    ? stage.remaining.length
      ? toMap(stage.remaining[0].id)
      : toMap(stage.i * 7) + '#exam'
    : '/academy/';
  return {
    stage,
    stages,
    href,
    history: history.length,
    span,
    days,
    dates: dates.length,
    gap,
    date: days ? fromDay(dayNo(now) + days) : undefined,
  };
}
