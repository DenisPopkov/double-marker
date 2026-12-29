import type { Unit } from '../../server/press/kit';
import type { LabAudio, LessonKey } from '../../server/interactive';
import type { Query } from './router';

export const version = 1;
export type Package = {
  name: string;
  v: number;
  pages: Record<string, unknown>;
  chapters?: { entry: Unit; lab?: LabAudio }[];
  atlas?: import('../../src/academy/model').AtlasCard[];
  keys?: Record<string, LessonKey>;
};
export type RequestGroup = { name: string; action?: true };
const item = /^\/api\/editions\/(p(?:0[1-9]|[1-9][0-9]|100))(?:\/(.+))?$/;

// Only a fixed table of public asset names goes on the wire. In particular
// no query string, typed text, answer or learner data is sent to Pages.
export function groupFor({ url, method }: Query): RequestGroup | undefined {
  const path = url.pathname;
  const get = method === 'GET';
  const post = method === 'POST';
  if (get && /^\/api\/school\/rig\/[a-z]+\/[123]\.wav$/.test(path)) return { name: '', action: true };
  if (post && /^\/api\/lessons\/[\w-]+\/fieldwork$/.test(path)) return { name: 'field', action: true };
  if (get && path === '/api/editions/p20/lookup') return { name: 'atlas', action: true };
  const book = item.exec(path);
  if (book) {
    const [, name, part] = book;
    if (get && (!part || /^chapters\/[1-9]\d*$/.test(part))) return { name };
    if (get && (part === 'practice' || /^chapters\/[1-9]\d*\/practice\/\w+$/.test(part)))
      return { name: 'scores-' + name };
    if (
      (get && /^chapters\/[1-9]\d*\/audio\/\w+\.wav$/.test(part)) ||
      (post && /^chapters\/[1-9]\d*\/(?:answers\/[1-9]\d*|sheets\/[1-9]\d*\/check)$/.test(part))
    )
      return { name, action: true };
  }
  if (!get) return;
  if (path === '/api/editions' || path === '/api/school/me') return { name: 'shelf' };
  if (/^\/api\/school\/month(?:\/\d+)?$/.test(path)) return { name: 'month' };
  if (/^\/api\/school\/programs\/[a-z]+-set$/.test(path)) return { name: 'programs' };
  if (/^\/api\/school\/band(?:\/[\w-]+)?$/.test(path)) return { name: 'band' };
  if (/^\/api\/school\/doctor(?:\/[\w-]+)?$/.test(path)) return { name: 'doctor' };
  const review = /^\/api\/school\/review\/([\w-]+)\/(?:week|month)\/(?:prompt|solution)$/.exec(path);
  if (review) {
    const chapter = /^(p(?:0[1-9]|[1-9][0-9]|100))_\d+$/.exec(review[1]);
    return { name: chapter ? chapter[1] : 'review' };
  }
}

// JSON turns a missing optional velocity in a [notes, length, velocity,
// colour] tuple into null. That disables the default velocity and can mute
// the note. Printed tables can contain real nulls, so keep them distinct.
const hole = '\u0000missing';
export function encodePackage(data: Package) {
  return JSON.stringify(data, function (key, value) {
    if (value === hole || (typeof value === 'number' && !Number.isFinite(value)))
      throw Error('Неподдерживаемое значение ' + key);
    return value === undefined && Array.isArray(this) ? hole : value;
  });
}
export function decodePackage(text: string): Package {
  return text.includes('\\u0000missing')
    ? JSON.parse(text, (_, v) => (v === hole ? undefined : v))
    : JSON.parse(text);
}
