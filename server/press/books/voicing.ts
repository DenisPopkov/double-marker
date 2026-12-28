import { fingering } from '../../../src/academy/model';
import { note, pc, pitch, spell, standard, tones, value, type Figure } from './author';

/** Complete harmonic spelling followed by the essential voices selected for
 * compact guitar parts. Positions never silently stand for different pitches. */
const formulas: Record<string, string> = {
  '': '1 3 5',
  m: '1 ♭3 5',
  '5': '1 5',
  dim: '1 ♭3 ♭5',
  aug: '1 3 ♯5',
  sus2: '1 2 5',
  sus4: '1 4 5',
  add9: '1 3 5 9',
  madd9: '1 ♭3 5 9',
  '6': '1 3 5 6',
  m6: '1 ♭3 5 6',
  '7': '1 3 5 ♭7',
  maj7: '1 3 5 7',
  m7: '1 ♭3 5 ♭7',
  mMaj7: '1 ♭3 5 7',
  'm7♭5': '1 ♭3 ♭5 ♭7',
  dim7: '1 ♭3 ♭5 ♭♭7',
  '7sus4': '1 4 5 ♭7',
  '9': '1 3 5 ♭7 9',
  maj9: '1 3 5 7 9',
  m9: '1 ♭3 5 ♭7 9',
  '7♭9': '1 3 5 ♭7 ♭9',
  '7♯9': '1 3 5 ♭7 ♯9',
  '7♯5': '1 3 ♯5 ♭7',
  '7♭5': '1 3 ♭5 ♭7',
  '13': '1 3 5 ♭7 9 11 13',
  maj13: '1 3 5 7 9 11 13',
  m11: '1 ♭3 5 ♭7 9 11',
  '6/9': '1 3 5 6 9',
  '7♯11': '1 3 5 ♭7 9 ♯11',
  'maj7♯11': '1 3 5 7 9 ♯11',
  '7♭13': '1 3 5 ♭7 9 11 ♭13',
};
export const roots = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
export type Voice = { offset: number; degree: string; name: string; midiClass: number };
export function formula(root: string, type: string): Voice[] {
  const f = formulas[type];
  if (!f) throw Error('Неизвестный вид ' + type);
  return f.split(' ').map((degree) => {
    const n = Number(degree.replace(/[♭♯]/g, ''));
    const offset =
      [0, 2, 4, 5, 7, 9, 11][(n - 1) % 7] +
      12 * Math.floor((n - 1) / 7) +
      (degree.includes('♯') ? 1 : 0) -
      (degree.match(/♭/g)?.length ?? 0);
    return { degree, offset, name: spell(root, n, offset), midiClass: pc(value(root) + offset) };
  });
}
export const spellings = (root: string, type: string) => formula(root, type).map((v) => v.name);
export const nameAt = (v: Voice[], n: number) => {
  const x = v.find((x) => x.midiClass === pc(n));
  if (!x) throw Error('Лишняя нота ' + note(n) + ' / ' + v.map((x) => x.name).join(' '));
  return x.name;
};
export function essential(all: Voice[]) {
  return all.length <= 4 ? all : all.filter((_v, i) => [0, 1, 3, all.length - 1].includes(i));
}
export const shapeText = (f: number[]) =>
  f.map((n) => (n < 0 ? 'x' : String(n))).join(f.some((n) => n >= 10) ? '-' : '');
export const frets = (shape: string) => fingering(shape).map((s) => (s === 'x' ? -1 : Number(s)));
export const lower = (shape: string) => Math.min(...frets(shape).filter((n) => n >= 0));
export const upper = (shape: string) => Math.max(...frets(shape));
export const width = (shape: string) =>
  Math.max(0, upper(shape) - Math.min(...frets(shape).filter((x) => x > 0)));
export const bass = (shape: string) => Math.min(...tones(shape));
export const top = (shape: string) => Math.max(...tones(shape));
export type Shape = { shape: string; name: string; tones: string };
export function chord(root: string, type: string, shape: string, caption?: string): Shape {
  const voices = formula(root, type),
    ns = tones(shape),
    bottom = nameAt(voices, bass(shape));
  const played = ns.map((n) => nameAt(voices, n));
  for (const v of essential(voices))
    if (!played.includes(v.name)) throw Error('Нет ' + v.name + ' в ' + shape + ' ' + root + type);
  return {
    shape,
    name: caption ?? root + type + (bottom === root ? '' : '/' + bottom),
    tones: played.join('–'),
  };
}
export function diagrams(title: string, chords: Shape[]): Figure {
  return { kind: 'grips', name: title, chords };
}
export const board = (name: string, ...rows: [string, string, string][]) =>
  diagrams(
    name,
    rows.map(([root, type, shape]) => chord(root, type, shape)),
  );
export function triad(root: string, type: string, s: number, inv: number, minimum = 0) {
  const a = formula(root, type);
  if (a.length !== 3 || inv > 2 || s < 3 || s > 6) throw Error('Нужна тройка струн');
  const voices = a.slice(inv).concat(a.slice(0, inv));
  const low = minimum + pc(voices[0].midiClass - pitch(s, minimum));
  let n = pitch(s, low);
  const f = Array<number>(6).fill(-1);
  for (let i = 0; i < 3; i++) {
    if (i) n += pc(voices[i].midiClass - voices[i - 1].midiClass);
    f[6 - s + i] = n - standard[6 - s + i];
  }
  if (f.filter((x) => x >= 0).length !== 3) return triad(root, type, s, inv, low + 1);
  return chord(root, type, shapeText(f));
}
const cache = new Map<string, string[]>();
export function placements(root: string, type: string, limit = 15): string[] {
  const cacheKey = root + ':' + type + ':' + limit;
  const found = cache.get(cacheKey);
  if (found) return found;
  const voices = essential(formula(root, type));
  const target = voices.map((v) => v.midiClass);
  if (target.length === 2) target.push(target[0]);
  const out: string[] = [];
  const f = Array<number>(6).fill(-1);
  // At most four distinct fretted notes. Adjacent pressed frets may not span
  // more than three steps. A gap means the player must skip that string.
  function search(i: number, left: number[], prev: number, lo: number, hi: number, skips: number) {
    if (!left.length) {
      out.push(shapeText(f));
      return;
    }
    if (i >= 6 || 6 - i < left.length) return;
    if (prev < 0 || skips < 1) search(i + 1, left, prev, lo, hi, skips + (prev < 0 ? 0 : 1));
    for (const [k, cls] of left.entries()) {
      if (left.indexOf(cls) !== k) continue;
      for (let fret = pc(cls - standard[i]); fret <= limit; fret += 12) {
        const n = standard[i] + fret;
        if (prev >= 0 && (n - prev < 2 || n - prev > 13)) continue;
        const ml = fret > 0 ? Math.min(lo, fret) : lo,
          mh = Math.max(hi, fret);
        if (mh - ml > 3 || (mh - (Number.isFinite(ml) ? ml : mh) > 2 && ml <= 2 && voices.length === 4))
          continue;
        if (mh > 5 && (fret === 0 || f.includes(0))) continue;
        f[i] = fret;
        search(
          i + 1,
          left.filter((_, j) => j !== k),
          n,
          ml,
          mh,
          skips,
        );
        f[i] = -1;
      }
    }
  }
  search(0, target, -1, Infinity, 0, 0);
  const cost = (s: string) => width(s) * 5 + upper(s) + Math.abs(frets(s).findIndex((n) => n >= 0) - 1);
  const order = new Map(out.map((x) => [x, cost(x)]));
  out.sort((a, b) => order.get(a)! - order.get(b)!);
  cache.set(cacheKey, out);
  return out;
}
