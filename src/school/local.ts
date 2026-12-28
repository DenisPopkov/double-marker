// Keep reading possible in a private window or with Web Storage disabled.
export function readLocal<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback;
  } catch {
    return fallback;
  }
}
export function storeLocal(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent('dm:learn', { detail: { key } }));
    return true;
  } catch {
    return false;
  }
}
export function today(now = new Date()) {
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
}
export const monthKey = 'dm.month.v1';
export const instruments = { acoustic: 'Акустика', classical: 'Классика', electric: 'Электрогитара' };
export type Instrument = keyof typeof instruments;
export function getInstrument(): Instrument {
  const latest =
    readLocal<{ instrument?: string }>(monthKey, {}).instrument ??
    readLocal<{ instrument?: string }>('dm.intro.v1', {}).instrument;
  return latest === 'classical' || latest === 'electric' ? latest : 'acoustic';
}
export type MonthState = {
  day: number;
  instrument: Instrument;
  done: Record<number, string>;
  checks: Record<number, number[]>;
};
export function monthState(): MonthState {
  const data = readLocal<Partial<MonthState>>(monthKey, {});
  const done: MonthState['done'] = {},
    checks: MonthState['checks'] = {};
  for (let n = 1; n <= 30; n++) {
    const d = data.done?.[n];
    if (typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d)) done[n] = d;
    const vals = data.checks?.[n];
    if (Array.isArray(vals))
      checks[n] = [...new Set(vals.filter((i) => Number.isInteger(i) && i >= 0 && i < 20))];
  }
  return {
    day: data.day && Number.isInteger(data.day) && data.day >= 1 && data.day <= 30 ? data.day : 1,
    instrument: getInstrument(),
    done,
    checks,
  };
}
