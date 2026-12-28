import { bodyHit, bodyNames } from '../../../../src/music/body';
import type { Clip, Figure, LineDrawing, Tone } from '../../../../src/academy/model';
import { note } from '../../../../src/academy/model';
import { duration, type Score } from './score';
import { table } from '../../kit';

export const withDrawing = (f: Figure, drawing?: LineDrawing): Figure =>
  f.kind === 'table' && drawing ? { ...f, drawing } : f;
export function draw(alt: string): LineDrawing {
  return { alt, paths: [], labels: [] };
}
export const path = (d: LineDrawing, curve: string, colour = 0, fill = 6, w = 2) =>
  d.paths.push([curve, colour, fill, w]);
export const label = (d: LineDrawing, x: number, y: number, text: string, c = 0) =>
  d.labels.push([Math.round(x), Math.round(y), text, c]);
export const dot = (d: LineDrawing, x: number, y: number, r: number, colour = 1, fill = 3) =>
  path(
    d,
    'M' +
      (x - r) +
      ' ' +
      y +
      'a' +
      r +
      ' ' +
      r +
      ' 0 1 1 ' +
      2 * r +
      ' 0a' +
      r +
      ' ' +
      r +
      ' 0 1 1 ' +
      -2 * r +
      ' 0',
    colour,
    fill,
    2.2,
  );
export const linePlot = (
  d: LineDrawing,
  x: number,
  y: number,
  w: number,
  fn: (p: number) => number,
  c = 1,
  n = 96,
) => {
  const pts = Array.from(
    { length: n + 1 },
    (_, i) => Math.round(x + (i * w) / n) + ' ' + Math.round(y + fn(i / n)),
  );
  path(d, 'M' + pts.join('L'), c, 6, 2.7);
};
export type PlateMaker = (
  chapter: number,
  a: Score,
  b: Score,
  backing?: string,
  examples?: Clip[],
) => LineDrawing | undefined;
export function timeline(
  a: Score,
  b: Tone[],
  tag: string,
  theme: 'line' | 'rhythm' | 'string' = 'line',
  sixteenths = false,
  lead = 'А',
) {
  const rows = [a.voices, b],
    names = [lead, tag];
  const ticks = Math.max(a.ticks, duration(b));
  const desc = (r: Tone[]) =>
    r
      .map(
        ([ns, d, v, c]) =>
          (bodyHit(c)
            ? bodyNames[c]
            : (v ?? 0) < 0
              ? 'удар'
              : ns.length
                ? ns.map((n) => note(n)).join('+')
                : 'пауза') +
          ' × ' +
          d,
      )
      .join(', ');
  const dr = draw(
    (sixteenths ? 'Сетка в шестнадцатых, длительности в восьмых. ' : 'Шкала в восьмых. ') +
      lead +
      ' — ' +
      desc(rows[0]) +
      '. ' +
      names[1] +
      ' — ' +
      desc(rows[1]) +
      '.',
  );
  const dx = 568 / ticks;
  for (let t = 0; t <= ticks; t += sixteenths ? 0.5 : 1) {
    const x = 64 + dx * t;
    path(dr, 'M' + x + ' 23V149', 8, 6, t % 2 === 0 ? 1.5 : 0.6);
    if (t < ticks && (ticks <= 12 || t % 2 === 0))
      label(dr, x + dx * (sixteenths ? 0.25 : 0.5), 17, String(t * (sixteenths ? 2 : 1) + 1));
  }
  rows.forEach((row, i) => {
    const y = 56 + 62 * i;
    label(dr, 28, y + 5, names[i], i + 1);
    const ns = row.flatMap(([p]) => p);
    const lo = Math.min(...ns),
      hi = Math.max(...ns);
    let pos = 0;
    path(dr, 'M64 ' + (y + 28) + 'H632', 0, 6, 1);
    row.forEach(([p, d, v, c], j) => {
      const x = 64 + dx * pos;
      if (p.length) {
        const h = theme === 'rhythm' ? Math.max(7, Math.round(31 * Math.abs(v ?? 1))) : 13;
        const offset =
          theme === 'rhythm'
            ? 26 - h
            : theme === 'string' && !i
              ? Math.round(((a.beats[j]?.[0] ?? 3) - 3.5) * 7) - 6
              : Math.round(((hi + lo - 2 * p[0]) * 16) / Math.max(hi - lo, 1)) - 6;
        const top = y + offset;
        if (bodyHit(c)) {
          label(dr, x + 13, y + 7, c, i + 1);
        } else if ((v ?? 0) < 0) {
          path(dr, 'M' + (x + 5) + ' ' + (y - 6) + 'l12 12m0 -12l-12 12', 2, 6, 3);
        } else {
          path(
            dr,
            'M' + (x + 1.5) + ' ' + top + 'h' + (d * dx - 3) + 'v' + h + 'h-' + (d * dx - 3) + 'Z',
            i + 1,
            i + 3,
            1.8,
          );
          if ((v ?? 1) > 1.05) path(dr, 'M' + (x + 3.5) + ' ' + top + 'v' + h, i + 1, 6, 4);
        }
      }
      pos += d;
    });
  });
  return dr;
}
export function card(name: string, source: string, diagram?: LineDrawing) {
  const [head, ...rows] = source.split(';').map((x) => x.trim());
  if (!rows.length || rows.some((r) => r.split('|').length !== head.split('|').length))
    throw Error(name + ' · колонки ' + source);
  return withDrawing(table(name, head, ...rows), diagram);
}
