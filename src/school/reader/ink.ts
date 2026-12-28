import type { Chapter } from '../../academy/model';
export const inks = { yellow: 'Жёлтый', green: 'Зелёный', blue: 'Голубой', rose: 'Розовый' };
export type Ink = keyof typeof inks;
export const colors = Object.keys(inks) as Ink[];
export type RangeMark = [number, number] | [number, number, Ink];
export const paragraphKey =
  /^(?:intro|detail|example|action|s(?:[1-9]|[1-9]\d|[12]\d\d|300)-(?:intro|walkthrough|ask))$/;
export const inkOf = (mark: RangeMark): Ink => mark[2] ?? 'yellow';
const pack = (a: number, b: number, ink: Ink): RangeMark => (ink === 'yellow' ? [a, b] : [a, b, ink]);
export function isMark(x: unknown): x is RangeMark {
  return (
    Array.isArray(x) &&
    (x.length === 2 || (x.length === 3 && colors.includes(x[2]))) &&
    Number.isInteger(x[0]) &&
    Number.isInteger(x[1]) &&
    x[0] >= 0 &&
    x[1] > x[0] &&
    x[1] < 20000
  );
}
export function paint(previous: RangeMark[], [from, to]: [number, number], ink: Ink | null) {
  const next: RangeMark[] = [];
  if (!isMark([from, to])) return previous;
  for (const item of previous) {
    const [a, b] = item;
    if (b <= from || a >= to) {
      next.push(item);
      continue;
    }
    if (a < from) next.push(pack(a, from, inkOf(item)));
    if (b > to) next.push(pack(to, b, inkOf(item)));
  }
  if (ink) next.push(pack(from, to, ink));
  const out: RangeMark[] = [];
  for (const item of next.sort((a, b) => a[0] - b[0])) {
    const last = out.at(-1);
    if (last && last[1] === item[0] && inkOf(last) === inkOf(item)) last[1] = item[1];
    else out.push([...item]);
  }
  // Never truncate an existing note when a new colour would split the 50th mark.
  return out.length <= 50 ? out : undefined;
}
export const mainParts = { intro: 'Вступление', detail: 'Разбор', example: 'Пример', action: 'Попробуйте' };
const sheetParts = { intro: 'Вступление', walkthrough: 'Разбор', ask: 'Задание' };
export function passage(chapter: Chapter, key: string) {
  if (!paragraphKey.test(key)) return;
  const { unit } = chapter;
  if (Object.hasOwn(mainParts, key)) {
    const id = key as keyof typeof mainParts;
    return {
      name: mainParts[id],
      text: { intro: unit.prose[0], detail: unit.prose[1], example: unit.example, action: unit.tryIt }[id],
      leaf: 0,
    };
  }
  const leaf = Number(key.slice(1, key.indexOf('-'))),
    id = key.split('-')[1] as keyof typeof sheetParts;
  const sheet = unit.sheets[leaf - 1];
  if (!sheet) return;
  return { name: 'Лист ' + leaf + ' · ' + sheetParts[id], text: sheet[id], leaf };
}
export const refId = (section: string, start: number) => 'ink-' + section + '-' + start;
export const themes = { paper: 'Бумажная', light: 'Светлая', dark: 'Тёмная' };
export type Preferences = { theme: keyof typeof themes; size: number; leading: number; ink: Ink };
export const initial: Preferences = { theme: 'paper', size: 100, leading: 162, ink: 'yellow' };
export const preferencesKey = 'dm.reader.v1';
export function preferences(value: unknown): Preferences {
  const data = (value ?? {}) as Preferences;
  return {
    theme: typeof data.theme === 'string' && Object.hasOwn(themes, data.theme) ? data.theme : initial.theme,
    size: Number.isInteger(data.size) && data.size >= 85 && data.size <= 170 ? data.size : initial.size,
    leading:
      Number.isInteger(data.leading) && data.leading >= 125 && data.leading <= 225
        ? data.leading
        : initial.leading,
    ink: colors.includes(data.ink) ? data.ink : initial.ink,
  };
}
