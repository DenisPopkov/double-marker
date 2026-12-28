import { strokeRows, route, shaft } from './alternate';
import { draw, label, path, dot, type PlateMaker } from './plots';
import { pitched, type Score } from './score';
import { strokes } from '../../../../src/academy/strokes';

function passes(a: Score, b: Score) {
  const desc = (s: Score) =>
    pitched(s).map((e, i, t) => {
      const dir = s.strokes![e.event]!;
      const p = t[i - 1];
      const same = p && s.strokes![p.event] === dir;
      const touch = same && p.b[0] - e.b[0] === (dir === 'd' ? 1 : -1) && p.event + 1 === e.event;
      return {
        text: (touch ? 'Вместе с предыдущей. ' : '') + e.b[0] + '/' + e.b[1] + ' ' + strokes[dir],
        str: e.b[0],
        dir,
        touch,
      };
    });
  const lines = [desc(a), desc(b)];
  const d = draw(
    'По щипкам. Подчёркнут связный проход по соседним струнам. Число обозначает струну. ' +
      lines.map((r, i) => (i ? 'Ответ. ' : 'Мотив. ') + r.map((k) => k.text).join('. ')).join('. '),
  );
  lines.forEach((r, i) => {
    const dx = 591 / r.length;
    const y = 5 + 78 * i;
    label(d, 30, y + 40, i ? 'Б' : 'А', 0);
    r.forEach(({ str, dir, touch }, j) => {
      const x = 58 + (j + 0.5) * dx,
        c = dir === 'd' ? 1 : 2;
      if (touch) path(d, 'M' + (x - dx) + ' ' + (y + 65) + 'H' + x, c, 6, 4);
      if (touch || r[j + 1]?.touch) dot(d, x, y + 65, 3.4, c, c + 2);
      shaft(d, x, y + 40, 25, dir, false, c);
      label(d, x, y + 18, String(str), c);
    });
  });
  return d;
}
export const economy: PlateMaker = (k, a, b) => {
  if ([5, 6, 7, 8, 11, 12, 17, 18, 19, 20].includes(k)) return passes(a, b);
  if ([9, 10].includes(k)) return route(a);
  if ([14, 15, 16].includes(k)) return strokeRows(a, b, 'ticks');
  if (k === 13) {
    const d = draw(
      'Четвёртая струна, третья и вторая в разрезе. Кончик медиатора обходит среднюю струну с внешней стороны. Толстая оранжевая линия показывает нежелательное касание.',
    );
    for (const x of [121, 330, 539]) dot(d, x, 92, 11, 0, 7);
    for (const [i, x] of [121, 330, 539].entries()) label(d, x, 139, String(4 - i));
    path(d, 'M52 92H114M131 92C224 2 426 2 529 92M550 92H620l-11 -9M620 92l-11 9', 1, 6, 4);
    path(d, 'M278 92H377M323 85l14 14m0 -14l-14 14', 2, 6, 3);
    return d;
  }
  const up = k === 2;
  const sign = up ? -1 : 1;
  const d = draw(
    up
      ? 'Кончик проходит от второй к третьей. После первого щипка он может остановиться у третьей струны.'
      : 'Кончик проходит к более тонкой соседней струне. По пути можно остановиться на ней и дождаться следующего щипка.',
  );
  const strings = k === 1 || k === 4 ? [5, 4, 3] : k === 2 ? [4, 3, 2] : [4, 3, 2];
  for (let i = 0; i < 3; i++) {
    const y = 26 + 53 * i;
    path(d, 'M58 ' + y + 'H630', 8, 6, 3 - i * 0.65);
    label(d, 29, y + 6, String(strings[i]));
  }
  for (let i = 0; i < 3; i++) {
    const x = 140 + i * 170,
      y = 79 + sign * (i - 1) * 53;
    const seen = k === 4 || i < 2;
    if (seen) {
      shaft(d, x, y, 46, up ? 'u' : 'd', true, i === 0 ? 1 : 2);
      label(d, x + 43, y + 6, String(i + 1));
    }
    if (i === 0 || (i === 1 && k === 4))
      path(d, 'M' + (x + 8) + ' ' + (y + sign * 20) + 'L' + (x + 161) + ' ' + (y + sign * 34), 1, 6, 2);
  }
  return d;
};
