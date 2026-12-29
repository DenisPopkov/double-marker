import records from '../data/courses.json' with { type: 'json' };
export type PortableCourse = (typeof records)[number];
const kits = new Map(records.map((item) => [item.id, item]));
export const courseRoot = 'https://github.com/DenisPopkov/double-marker/releases/download/courses-30-v2/';
export function courseData(id: string) {
  const item = kits.get(id);
  if (!item) throw new Error('Неизвестная программа');
  return item;
}
export const courseUrl = (id: string) => courseRoot + courseData(id).file;
export function courseSize(bytes: number) {
  const big = bytes >= 1e9;
  const value = Math.ceil(bytes / (big ? 1e7 : 1e5)) / (big ? 100 : 10);
  return value.toLocaleString('ru-RU', { maximumFractionDigits: big ? 2 : 1 }) + (big ? ' ГБ' : ' МБ');
}
