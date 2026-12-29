import {isVolumeKey,validTextbook} from './textbook/model';
import {recallKey,validPlans} from './recall/clock';
import { awardKey, goals } from './achievements/marks';
import { validExecution } from './progress/execution';
import { paragraphKey, preferencesKey } from './reader/ink';
import { possibleStages } from './stages';
// Only these local learning records may move between browsers via a JSON file.
import { z } from 'zod';

export type SyncItems = Record<string, unknown>;
export const syncLimit = 4 * 1024 * 1024;
export function fits(value: unknown) {
  return new TextEncoder().encode(JSON.stringify(value)).byteLength <= syncLimit;
}
const int = (a: number, b: number) => z.int().min(a).max(b);
const numbers = (a: number, b: number) =>
  z
    .array(int(a, b))
    .max(b - a + 1)
    .refine((items) => new Set(items).size === items.length);
const date = z.iso.date();
const instrument = z.enum(['acoustic', 'classical', 'electric']);
const introInstrument = z.enum(['acoustic', 'electric', 'none']);
const lesson = '(?:sound|guitars|hands|rhythm|notes|harmony|cables|amps|pedals|processors)';
const lessonId = lesson + '-(?:0[1-9]|10)';
const studyId = 'practice-(?:10[1-9]|1[1-9][0-9]|[2-4][0-9]{2}|500)';
const recent = z
  .string()
  .regex(
    new RegExp(
      '^(?:' +
        studyId +
        '|' +
        lessonId +
        '(?::(?:(?:pack-)?' +
        lesson +
        '|level-[0-3]|start|route-(?:start|noty|akkordy|gammy|garmoniya)))?)$',
    ),
  );
const editions = 'p(?:0[1-9]|[1-9][0-9]|100)';
const section = '(?:[1-9]|[1-3][0-9]|40)';
const exercise = 'q?(?:[1-9]|[1-9]\\d|[12]\\d\\d|300)';
const listeningKey = new RegExp('^dm\\.listen\\.v1\\.' + editions + '$');
const listening = z.strictObject({
  position: int(0, 86400000),
  rate: z.number().min(0.5).max(3),
  chapterOnly: z.boolean(),
});
const bookmarkKey = new RegExp('^dm\\.edition\\.v1\\.' + editions + '$');
const noteKey = new RegExp('^dm\\.note\\.v1\\.' + editions + '\\.' + section + '$');
const savedRef = new RegExp('^(?:' + editions + '\\.' + section + '\\.' + exercise + '|[a-z0-9-]{1,40})$');
const journalKey = /^dm\.practice\.p21\.(?:[1-9]|[1-8]\d|90)$/;
const goalKey = /^dm\.practice\.p21\.goal\.[123]$/;
const monthDay = z.string().regex(/^(?:[1-9]|[12]\d|30)$/);
const yes = z.boolean();
const month = z.strictObject({
  day: int(1, 30),
  instrument,
  done: z.record(monthDay, date),
  checks: z.record(monthDay, numbers(0, 19)),
});
const intro = z.strictObject({
  instrument: introInstrument,
  left: yes,
  step: int(0, 5),
  done: yes,
  heard: numbers(1, 6),
  completedWith: introInstrument.optional(),
});
const progress = z
  .array(z.string().regex(new RegExp('^(?:' + lessonId + '|' + studyId + ')$')))
  .max(500)
  .refine((items) => new Set(items).size === items.length);
const practice = z
  .array(
    z
      .strictObject({
        level: z.enum(['basic', 'plus']),
        mode: z.enum(['notes', 'chords', 'intervals', 'rhythm', 'diagnostic']),
        points: int(0, 16),
        total: z.literal([5, 10, 16]),
        at: int(1, 8640000000000000),
      })
      .refine(
        (item) =>
          item.points <= item.total &&
          (item.mode === 'diagnostic' ? item.total === 16 && item.level === 'basic' : item.total !== 16),
      ),
  )
  .max(50);
// In particular, this has no "score" member. It contains neither the answers
// selected in the reader nor any part of the book.
const bookmark = z.strictObject({
  chapter: int(1, 40),
  task: int(1, 2),
  sheet: int(1, 300).optional(),
  form: int(1, 3).optional(),
  done: numbers(1, 80),
  scroll: int(-1, 10000000),
  panel: z.enum(['read', 'practice', 'task']),
  finished: yes.optional(),
});
const ink = z.enum(['yellow', 'green', 'blue', 'rose']);
const span = z
  .union([z.tuple([int(0, 19998), int(1, 19999)]), z.tuple([int(0, 19998), int(1, 19999), ink])])
  .refine(([a, b]) => b > a);
const ranges = z
  .array(span)
  .max(50)
  .refine((v) => v.every(([a], i) => !i || v[i - 1][1] <= a))
  .optional();
// Files, credentials, recovery links and audio recordings have no place in a
// note backup. Ordinary personal text is opt-in and shown before transfer.
const personal = (max: number) =>
  z
    .string()
    .max(max)
    .refine(
      (s) =>
        !/[\ud800-\udfff]/u.test(s) &&
        !/[\u0000\u000b\u000c]|data:[^\s]*;base64,|-----BEGIN [^-]*PRIVATE KEY-----|https?:\/\/\S+(?:#|\?)[^\s]{14,}|[a-zA-Z0-9_-]{43,}|(?:password|token|пароль|секретный ключ)\s*[:=]/iu.test(
          s,
        ),
    );
const note = z.strictObject({
  body: personal(3000).optional(),
  saved: yes,
  homework: yes,
  pass: yes,
  checked: numbers(0, 19),
  highlights: z.record(z.string().regex(paragraphKey), ranges),
  updated: date,
});
const digits = z.string().regex(/^\d{0,3}$/);
const journal = z.strictObject({
  date: z.union([date, z.literal('')]),
  tempo: digits,
  rating: z.enum(['', 'Пока трудно', 'С подсказкой', 'Самостоятельно', 'Без ошибок дважды']),
  remark: personal(600).optional(),
  clean: digits,
  attempts: digits,
});
const goal = personal(200);
const profile = z.strictObject({
  minutes: z.literal([5, 15, 30, 60]),
  goal: z.enum(['start', 'rhythm', 'chords', 'ear', 'solo', 'sound', 'writing', 'stage']),
  hand: z.enum(['left', 'right']),
  instrument: z.enum(['acoustic', 'classical', 'electric', 'none', 'bass']),
  level: int(0, 3),
});
const log = z
  .array(
    z.strictObject({
      date,
      minutes: int(1, 240),
      skill: z.enum(['technique', 'rhythm', 'ear', 'theory', 'sound', 'improv']),
      source: z.string().regex(/^[a-z0-9-]{1,40}$/),
      quality: int(1, 3),
    }),
  )
  .max(360);
const saved = z.array(z.string().regex(savedRef)).max(500);
const shelf = z
  .array(z.string().regex(new RegExp('^(?:' + editions + '|' + lesson + '|level-[0-3])$')))
  .max(114)
  .refine((items) => new Set(items).size === items.length);
const records = new Map<string, z.ZodType>([
  ['dm.shelf.v1', shelf],
  [awardKey, z.partialRecord(z.enum(goals), z.union([date, z.literal('active')]))],
  [
    'dm.workbooks.v1',
    z
      .record(
        z.string().regex(new RegExp('^(?:' + lesson + '|level-[0-3])$')),
        z.string().regex(new RegExp('^' + lessonId + '$')),
      )
      .refine((data) =>
        Object.entries(data).every(([key, id]) => key.startsWith('level-') || id.startsWith(key + '-')),
      ),
  ],
  [
    'dm.pathway.v1',
    z.strictObject({
      active: int(0, 48),
      done: z.record(z.string().regex(/^(?:[0-9]|[1-9][0-9]|100)$/), date),
      exams: z.record(z.string().regex(/^[0-6]$/), date),
    }),
  ],
  ['dm.month.v1', month],
  ['dm.unbox.v1', numbers(0, 5)],
  [
    preferencesKey,
    z.strictObject({
      theme: z.enum(['light', 'dark', 'paper']),
      size: int(85, 170),
      leading: int(125, 225),
      ink,
    }),
  ],
  ['dm.stand.v1', z.strictObject({ speed: int(3, 85), left: yes })],
  ['dm.monitor.v1', int(-200, 500)],
  [
    'dm.band.marks.v1',
    z.strictObject({
      stars: z.array(z.string().regex(/^[a-z-]{1,50}$/)).max(300),
      done: z.array(z.string().regex(/^[a-z-]{1,50}\.[0-3]$/)).max(1200),
    }),
  ],
  [
    'dm.ear.queue.v1',
    z
      .array(
        z.strictObject({
          topic: z.enum(['pitch', 'degree', 'bank', 'tune', 'pulse', 'progression', 'find', 'fx', 'move']),
          level: int(0, 2),
          id: int(1, 10000000),
        }),
      )
      .max(32),
  ],
  [
    'dm.runway.v1',
    z
      .array(
        z.strictObject({
          key: z.string().regex(/^[a-z0-9-]{1,28}:[0-2]:\d{2,3}:(touch|live)$/),
          points: int(0, 100000),
          streak: int(0, 1000),
          score: int(0, 100),
          time: int(1, 8640000000000000),
        }),
      )
      .max(160),
  ],
  ['dm.intro.v1', intro],
  [recallKey, z.custom(validPlans)],
  ['dm.lessons.v1', progress],
  ['dm.recent.v1', recent],
  ['dm.practice.v1', practice],
  ['dm.school.profile.v1', profile],
  [
    'dm.school.run.v1',
    z
      .array(
        z
          .strictObject({
            at: int(1, 8640000000000000),
            tool: z.enum([
              'tuner',
              'ear',
              'rhythm',
              'harmony',
              'practice',
              'band',
              'studio',
              'listener',
              'race',
            ]),
            exercise: z.string().min(1).max(100),
            detail: z.string().max(160),
            score: int(0, 100).optional(),
            bpm: int(1, 500).optional(),
            execution: z
              .strictObject({
                ref: z.string().regex(/^[a-z0-9-]{1,42}$/),
                tolerance: int(1, 500),
                count: int(1, 20000),
                pulse: int(0, 20000),
                judged: int(0, 20000),
                inTune: int(0, 20000),
                missed: int(0, 20000),
                extra: int(0, 20000),
                uncertain: yes,
              })
              .refine(validExecution)
              .optional(),
          })
          .refine((row) => !row.execution || row.score !== undefined),
      )
      .max(240),
  ],
  ['dm.school.log.v1', log],
  ['dm.school.saved.v1', saved],
  [
    'dm.school.programs.v1',
    z
      .array(z.string().refine((s) => possibleStages.has(s)))
      .max(possibleStages.size)
      .refine((items) => new Set(items).size === items.length),
  ],
]);
export function kind(key: string) {
  if (isVolumeKey(key)) return 'volume';
  if (listeningKey.test(key)) return 'listening';
  if (bookmarkKey.test(key)) return 'bookmark';
  if (noteKey.test(key)) return 'note';
  if (journalKey.test(key)) return 'journal';
  if (goalKey.test(key)) return 'goal';
  if (key === 'dm.recent.v1') return 'recent';
  if (records.has(key)) return 'plain';
}
function schema(key: string): z.ZodType | undefined {
  switch (kind(key)) {
    case 'volume': return z.custom(v=>validTextbook(v,key));
    case 'listening':
      return listening;
    case 'bookmark':
      return bookmark;
    case 'note':
      return note;
    case 'journal':
      return journal;
    case 'goal':
      return goal;
    default:
      return records.get(key);
  }
}
export function textField(key: string) {
  return noteKey.test(key) ? 'body' : journalKey.test(key) ? 'remark' : undefined;
}
export function isRecord(x: unknown): x is Record<string, unknown> {
  return (
    !!x &&
    typeof x === 'object' &&
    !Array.isArray(x) &&
    [Object.prototype, null].includes(Object.getPrototypeOf(x))
  );
}
export function containsText(key: string, value: unknown) {
  const field = textField(key);
  return (
    isVolumeKey(key) || key === 'dm.school.run.v1' ||
    goalKey.test(key) ||
    !!(field && isRecord(value) && Object.hasOwn(value, field))
  );
}
// Some JSON validators intentionally ignore prototype fields. Reject them
// before accepting data from the file.
function ordinary(value: unknown, depth = 0): boolean {
  if (depth > 7) return false;
  if (Array.isArray(value)) return value.length <= 1200 && value.every((v) => ordinary(v, depth + 1));
  if (isRecord(value))
    return (
      Object.keys(value).length <= 128 &&
      Object.entries(value).every(
        ([k, v]) => k !== '__proto__' && k !== 'prototype' && k !== 'constructor' && ordinary(v, depth + 1),
      )
    );
  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean';
}
export function validItem(key: string, value: unknown) {
  const type = schema(key);
  const safe = key === recallKey
    ? isRecord(value) && Object.keys(value).length <= 2800 && Object.values(value).every((row) => ordinary(row, 1))
    : ordinary(value);
  return !!type && safe && type.safeParse(value).success;
}
export function validItems(data: unknown, includeText: boolean): data is SyncItems {
  return (
    isRecord(data) &&
    Object.keys(data).length <= 2100 &&
    Object.entries(data).every(
      ([key, value]) => (includeText || !containsText(key, value)) && validItem(key, value),
    ) &&
    fits(data)
  );
}
export function withoutText(key: string, value: unknown) {
  if (isVolumeKey(key) || key === 'dm.school.run.v1' || goalKey.test(key)) return undefined;
  const field = textField(key);
  if (field && isRecord(value)) {
    const clean = { ...value };
    delete clean[field];
    return clean;
  }
  return value;
}
export function redact(items: SyncItems) {
  const output: SyncItems = {};
  for (const [key, value] of Object.entries(items)) {
    const next = withoutText(key, value);
    if (next !== undefined) output[key] = next;
  }
  return output;
}
// If the sender omitted prose, preserve the receiving side's existing text.
// Omitting a key entirely never deletes it on the destination.
export function overlay(current: unknown, key: string, incoming: unknown) {
  const field = textField(key);
  if (
    field &&
    isRecord(current) &&
    isRecord(incoming) &&
    !Object.hasOwn(incoming, field) &&
    Object.hasOwn(current, field)
  )
    return { ...incoming, [field]: current[field] };
  return incoming;
}
