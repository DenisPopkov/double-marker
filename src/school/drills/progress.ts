import { integer, oneOf, practicePath } from '../../music/practice';
import type { ToolReport } from '../tool-report';
import {
  tests,
  levels,
  card,
  signature,
  ticket,
  names,
  type AttemptKind,
  type Mode,
  type Prompt,
  type Card,
  type Level,
} from './questions';

export const drillKey = 'dm.drills.v1';
export const practiceModes = ['tap', ...tests] as const;
export const modes = ['metro', ...practiceModes, 'review'] as const;
export type Session = {
  mode: AttemptKind | 'review';
  at: number;
  level: Level;
  bpm: number | null;
  score: number;
};
export type Progress = {
  next: Record<AttemptKind, Level>;
  sessions: Session[];
  misses: Prompt[];
  correction: number | null;
};

const valid = (n: unknown, min: number, max: number): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max;
const promptOk = (p: Prompt) =>
  p && tests.includes(p.kind) && levels.includes(p.level) && valid(p.seed, 0, 0xffffffff);
const sessionOk = (s: Session) =>
  s &&
  (s.mode === 'review' || practiceModes.includes(s.mode)) &&
  levels.includes(s.level) &&
  valid(s.at, 1, 8640000000000000) &&
  (valid(s.bpm, 40, 200) || (s.bpm === null && s.mode !== 'tap')) &&
  valid(s.score, 0, 100);
export function restore(input: unknown): Progress {
  const data: Partial<Progress> = input && typeof input === 'object' ? input : {};
  const next: Progress['next'] = { tap: 1, rhythm: 1, intervals: 1, chords: 1, melody: 1 };
  for (const kind of practiceModes) {
    const value = data.next?.[kind];
    if (value && levels.includes(value)) next[kind] = value;
  }
  const misses = new Map<string, Prompt>();
  if (Array.isArray(data.misses)) {
    for (const p of data.misses.slice(-32)) {
      if (promptOk(p)) misses.set(signature(card(p)), ticket(p));
    }
  }
  return {
    next,
    sessions: Array.isArray(data.sessions)
      ? data.sessions
          .slice(-40)
          .filter(sessionOk)
          .map(({ mode, at, level, bpm, score }) => ({ mode, at, level, bpm, score }))
      : [],
    misses: [...misses.values()],
    correction: valid(data.correction, -220, 220) ? data.correction : null,
  };
}
export function answerQuestion(data: Progress, q: Card, right: boolean): Progress {
  const id = signature(q);
  const misses = data.misses.filter((p) => signature(card(p)) !== id);
  if (!right) misses.push(ticket(q));
  return { ...data, misses: misses.slice(-32) };
}
export function finish(data: Progress, s: Session): Progress {
  const next = { ...data.next };
  if (s.mode !== 'review' && s.score >= 80 && next[s.mode] <= s.level) {
    next[s.mode] = Math.min(4, s.level + 1) as Level;
  }
  return { ...data, next, sessions: [...data.sessions, s].slice(-40) };
}

export type ReviewAnswer = { question: Card; right: boolean; bpm?: number };
export function roundResult(entries: ReviewAnswer[], review: boolean, bpm: number, at = Date.now()) {
  if (!entries.length) throw Error('Нет ответов');
  const count = (items: ReviewAnswer[]) => items.filter((x) => x.right).length;
  const score = (items: ReviewAnswer[]) => Math.round((100 * count(items)) / items.length);
  const first = entries[0].question;
  const tempo = (items: ReviewAnswer[]) => {
    const values = items.map((a) => a.bpm ?? bpm);
    return values.every((v) => v === values[0]) ? values[0] : null;
  };
  const session: Session = {
    mode: review ? 'review' : first.kind,
    level: first.level,
    bpm: tempo(entries),
    at,
    score: score(entries),
  };
  // A review may mix rhythm and ear questions. Each journal category receives
  // only its own answers, never an aggregate score from the other discipline.
  const reports: ToolReport[] = [];
  for (const tool of ['ear', 'rhythm'] as const) {
    const items = entries.filter((a) => (a.question.kind === 'rhythm') === (tool === 'rhythm'));
    if (!items.length) continue;
    const exercise = review
      ? 'Повтор ошибок · ' + (tool === 'rhythm' ? 'ритм' : 'слух')
      : names[first.kind] + ' · уровень ' + first.level;
    const speed = tempo(items);
    const detail =
      'Верно ' +
      count(items) +
      ' из ' +
      items.length +
      '.' +
      (speed === null ? ' Темп менялся.' : '') +
      (count(items) < items.length ? ' Повторите пропущенные вопросы в «Моих ошибках».' : '');
    reports.push({ tool, exercise, score: score(items), bpm: speed ?? undefined, detail });
  }
  return { session, reports };
}

export type Settings = { mode: Mode; bpm: number; level: Level };
export function initialSettings(query: URLSearchParams, p: Progress): Settings {
  const mode = oneOf(query.get('mode'), modes, 'metro');
  const level =
    mode === 'metro' || mode === 'review' ? 1 : (integer(query.get('level'), 1, 4, p.next[mode]) as Level);
  return { mode, bpm: integer(query.get('bpm'), 40, 200, 80), level };
}
export function drillPath(s: Settings) {
  return practicePath('/school/drills/', {
    mode: s.mode,
    bpm: s.bpm,
    level: s.mode === 'metro' || s.mode === 'review' ? undefined : s.level,
  });
}

export type RecordProgress = (change: (current: Progress) => Progress, reports?: ToolReport[]) => void;
export type Navigate = (m: Mode, l?: Level) => void;
