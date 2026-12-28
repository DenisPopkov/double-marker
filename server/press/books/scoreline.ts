import { chart, clip, route, pos, type Tone, type Clip } from './author';
import { midi, symbols } from './ensemble';
// An attack occupies one cell. A dash continues a pitch without another pick.
export const staff = (s: string, step = 2) => {
  const result: Tone[] = [];
  for (const cell of symbols(s)) {
    if (cell === '–') {
      if (!result.length || !result.at(-1)![0].length) throw Error('Лига после паузы ' + s);
      result.at(-1)![1] += step;
    } else result.push([cell === '·' ? [] : cell.split('+').map(midi), step]);
  }
  return result;
};
export function duet(name: string, a: string, b: string, step = 2, bpm = 84): Clip {
  if (symbols(a).length !== symbols(b).length) throw Error('Длины строк ' + name);
  return clip(name, staff(a, step), bpm, staff(b, step));
}
export function grid(name: string, a: string, b: string, step = 2, labels = ['Гитара 1', 'Гитара 2']) {
  const first = symbols(a),
    second = symbols(b);
  if (first.length !== second.length) throw Error('Размер сетки ' + name);
  return chart(
    name,
    [
      'Счёт',
      ...first.map((_, i) => ((i * step) % 2 === 0 ? String((Math.floor((i * step) / 2) % 4) + 1) : 'и')),
    ],
    [
      [labels[0], ...first],
      [labels[1], ...second],
    ],
  );
}
export const tabline = (s: string, at = 4) =>
  symbols(s).map((t) => (['–', '·'].includes(t) ? t : pos(route([midi(t)], at)[0])));
