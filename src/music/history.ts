import { validScore, percent, type Score, type Attempt, type Activity, type Level } from './challenge';

export const practiceHistoryKey = 'dm.practice.v1';
export const maximumHistory = 50;
export function parseHistory(raw: string | null): Attempt[] {
  if (!raw || raw.length > 20000) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (entry): entry is Attempt =>
          entry !== null &&
          typeof entry === 'object' &&
          validScore(entry) &&
          Number.isSafeInteger(entry.at) &&
          entry.at > 0 &&
          entry.at <= 8640000000000000,
      )
      .slice(0, maximumHistory)
      .map(({ mode, points, total, level, at }) => ({ mode, points, total, level, at }));
  } catch {
    return [];
  }
}
export function historyStats(history: Attempt[], mode?: Activity, level?: Level) {
  const entries = history.filter((item) => (!mode || item.mode === mode) && (!level || item.level === level));
  const total = entries.reduce((n, item) => n + item.total, 0);
  const points = entries.reduce((n, item) => n + item.points, 0);
  const best = entries.length ? Math.max(...entries.map(percent)) : undefined;
  return {
    attempts: entries.length,
    points,
    total,
    best,
    accuracy: total ? Math.round((100 * points) / total) : undefined,
  };
}
export function loadHistory(): Attempt[] | undefined {
  try {
    return parseHistory(window.localStorage.getItem(practiceHistoryKey));
  } catch {
    return;
  }
}
export function remember(score: Score): Attempt[] | undefined {
  if (!validScore(score)) throw new RangeError('Некорректная попытка');
  try {
    const history = loadHistory();
    if (!history) return;
    const data = [
      { mode: score.mode, level: score.level, points: score.points, total: score.total, at: Date.now() },
      ...history,
    ].slice(0, maximumHistory);
    window.localStorage.setItem(practiceHistoryKey, JSON.stringify(data));
    return data;
  } catch {
    return;
  }
}
export function eraseHistory() {
  try {
    window.localStorage.removeItem(practiceHistoryKey);
    return true;
  } catch {
    return false;
  }
}
