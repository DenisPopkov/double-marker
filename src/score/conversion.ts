import type { Stroke } from '../academy/strokes';
import {
  part,
  maxBars,
  emptyScore,
  safeScore,
  signatures,
  size,
  place,
  noteAt,
  positionFor,
  type Chart,
  type Line,
  type Mark,
  type Signature,
} from './model';
import type { Point } from '../academy/model';
export function shortText(s: string) {
  return s
    .replaceAll(' ', ' ')
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .trim()
    .slice(0, 70);
}
export function readBase(title: string, meter: string, bpm: number, count: number) {
  if (!Object.hasOwn(signatures, meter))
    throw Error(
      'Для этого размера нет сетки. Выберите произведение с постоянным размером 2–7/4, 3, 5, 6, 7, 9, 11, 12, 13 или 15/8.',
    );
  if (count > maxBars || count < 1 || !Number.isSafeInteger(count))
    throw Error('Поддерживаются партитуры длиной от 1 до 128 тактов.');
  const c = emptyScore(
    shortText(title) || 'Импорт',
    meter as Signature,
    Math.min(240, Math.max(36, Math.round(bpm || 90))),
  );
  c.tracks = [];
  return c;
}
export function lineFor(c: Chart, num: number, name: string, tuning?: number[]) {
  const t = part(shortText(name) || 'Гитара ' + (1 + c.tracks.length), num, tuning);
  c.tracks.push(t);
  return t;
}
export function insert(
  c: Chart,
  t: Line,
  at: number,
  duration: number,
  midi: number,
  fx: Mark = 'normal',
  point?: Point,
  stroke?: Stroke,
  digit?: number,
) {
  const total = size(c),
    unit = Math.max(0, Math.round(at)),
    k = Math.floor(unit / total),
    pos = unit % total;
  if (!t.bars[k]) return false;
  const now = noteAt(t.bars[k], pos),
    fingers = now?.fingers ?? [];
  const valid =
    point &&
    point[0] >= 1 &&
    point[0] <= 6 &&
    point[1] >= 0 &&
    point[1] <= 24 &&
    !fingers.some((p) => p[0] === point[0]) &&
    Number.isInteger(point[1]);
  const f = valid ? point : positionFor(midi, t.tuning, fingers);
  if (!f) return false;
  const len = Math.max(1, Math.round(duration));
  const left = f[1] && digit && digit >= 1 && digit <= 4 ? { ...now?.left, [f[0]]: digit } : now?.left;
  t.bars[k] = place(
    t.bars[k],
    {
      ...(left ? { left } : {}),
      at: pos,
      len: Math.min(now?.len ?? len, len),
      fingers: [...fingers, f],
      fx: now?.fx ?? fx,
      stroke: now?.stroke ?? stroke,
    },
    total,
  );
  return true;
}
export function complete(c: Chart, skipped: number, info: string) {
  if (!safeScore(c)) throw Error('Не удалось разместить эти партии на шестиструнной гитаре.');
  if (skipped && !c.tracks.some((t) => t.bars.some((m) => m.length)))
    throw Error('Здесь нет нот в диапазоне гитары.');
  return {
    score: c,
    notice: info + (skipped ? ' Пропущено нот вне диапазона или сетки · ' + skipped + '.' : ''),
  };
}
