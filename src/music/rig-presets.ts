import {
  ampKeys,
  ampTypes,
  cabinets,
  effects,
  maxPedals,
  mics,
  pickups,
  presetFormat,
  type Effect,
  type Preset,
} from './rig';

const keys = (x: unknown, names: string[]): x is Record<string, unknown> => {
  if (x === null || typeof x !== 'object' || Array.isArray(x) || Object.getPrototypeOf(x) !== Object.prototype)
    return false;
  return Object.keys(x).length === names.length && names.every((name) => Object.hasOwn(x, name));
};
const exists = (all: object, key: unknown) => typeof key === 'string' && Object.hasOwn(all, key);
function between(x: unknown, min: number, max: number, step: number): x is number {
  if (typeof x !== 'number' || !Number.isFinite(x) || x < min || x > max) return false;
  const progress = (x - min) / step;
  return Math.abs(progress - Math.round(progress)) < 1e-6;
}
export const bankKey = 'dm.rig.bank.v1';
export const bankSize = 32;
export const jsonLimit = 12000;
export function presetName(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value === value.trim() &&
    /^[\p{L}\p{N} ._+&()№,–#-]{1,48}$/u.test(value) &&
    /\p{L}|\p{N}/u.test(value)
  );
}
function valid(x: unknown): x is Preset {
  if (!keys(x, ['name', 'rig']) || !presetName(x.name)) return false;
  const r = x.rig;
  if (
    !keys(r, ['pickup', 'pedals', 'split', 'amp', 'cabinet', 'mic']) ||
    !exists(pickups, r.pickup) ||
    !exists(cabinets, r.cabinet) ||
    !exists(mics, r.mic)
  )
    return false;
  const a = r.amp;
  if (
    !keys(a, ['type', ...ampKeys]) ||
    !exists(ampTypes, a.type) ||
    !ampKeys.every((k) => between(a[k], 0, 10, 0.1))
  )
    return false;
  if (!Array.isArray(r.pedals) || r.pedals.length > maxPedals || !between(r.split, 0, r.pedals.length, 1))
    return false;
  return r.pedals.every((item) => {
    if (!keys(item, ['type', 'on', 'values']) || typeof item.on !== 'boolean' || !exists(effects, item.type))
      return false;
    const knobs = effects[item.type as Effect].knobs;
    return (
      Array.isArray(item.values) &&
      item.values.length === 3 &&
      item.values.every((v, i) => between(v, knobs[i].min, knobs[i].max, knobs[i].step))
    );
  });
}
export function readPreset(raw: string): Preset | undefined {
  if (raw.length > jsonLimit) return;
  try {
    const item = JSON.parse(raw);
    if (keys(item, ['format', 'preset']) && item.format === presetFormat && valid(item.preset))
      return item.preset;
  } catch {
    /* An unrecognized file never replaces a channel. */
  }
}
export function writePreset(preset: Preset) {
  if (!valid(preset)) throw Error('Проверьте имя и положения регуляторов.');
  return JSON.stringify({ format: presetFormat, preset }, null, 2);
}
export function readBank(raw: string | null) {
  if (!raw) return [] as Preset[];
  if (raw.length > jsonLimit * bankSize) return;
  try {
    const values: unknown = JSON.parse(raw);
    if (
      Array.isArray(values) &&
      values.length <= bankSize &&
      values.every(valid) &&
      new Set(values.map((v) => v.name)).size === values.length
    )
      return values;
  } catch {
    /* An invalid local bank is left intact. */
  }
}
