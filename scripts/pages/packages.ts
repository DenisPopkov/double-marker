import { findReference } from '../../server/school/find-reference';
import { searchTopics, type SearchResult } from '../../src/school/results';
import { explicitChapter } from '../../server/school/coach-reference';
import type { ChapterDetails } from '../../server/school/coach-section';
import type { Unit } from '../../server/press/kit';
import type { LabAudio, LessonKey } from '../../server/interactive';
import type { Query } from './router';
import { prompts, type Answer } from '../../src/school/coach/types';

export const version = 1;
export type Package = {
  name: string;
  v: number;
  pages: Record<string, unknown>;
  chapters?: { entry: Unit; lab?: LabAudio; coach?: ChapterDetails }[];
  atlas?: import('../../src/academy/model').AtlasCard[];
  keys?: Record<string, LessonKey>;
  matches?: Record<string, SearchResult>;
  questions?: Record<string, Answer>;
};
export type RequestGroup = { name: string; action?: true };
const item = /^\/api\/editions\/(p(?:0[1-9]|[1-9][0-9]|100))(?:\/(.+))?$/;

// Only a fixed table of public asset names goes on the wire. In particular
// no query string, typed text, answer or learner data is sent to Pages.
export function groupFor({ url, method, body }: Query): RequestGroup | undefined {
  const path = url.pathname;
  const get = method === 'GET';
  const post = method === 'POST';
  if (get && /^\/api\/school\/rig\/[a-z]+\/[123]\.wav$/.test(path)) return { name: '', action: true };
  if (post && /^\/api\/lessons\/[\w-]+\/fieldwork$/.test(path)) return { name: 'field', action: true };
  if (get && path === '/api/editions/p20/lookup') return { name: 'atlas', action: true };
  if (post && (path === '/api/school/coach' || path === '/api/school/find') && body) {
    // Keep the message in the worker. Every suggested question shares one
    // file. An explicit book takes precedence, even for a familiar question.
    try {
      const input = JSON.parse(body);
      if (path === '/api/school/find') {
        if (typeof input?.query !== 'string' || Object.keys(input).length !== 1) return;
        const q = input.query.trim();
        if (searchTopics.includes(q)) return { name: 'questions', action: true };
        const ref = findReference(q);
        if (ref && /^p(?:0[1-9]|[1-9][0-9]|100)$/.test(ref.book)) return { name: ref.book, action: true };
        return;
      }
      if (typeof input?.query === 'string' && !Object.hasOwn(input, 'context')) {
        const q = input.query.trim();
        if (prompts.includes(q)) return { name: 'questions', action: true };
        const ref = explicitChapter(q);
        if (ref) return { name: ref.book, action: true };
      }
      const id: unknown = input?.context?.book;
      if (typeof id === 'string' && /^p(?:0[1-9]|[1-9][0-9]|100)$/.test(id)) return { name: id, action: true };
    } catch {
      return;
    }
  }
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
