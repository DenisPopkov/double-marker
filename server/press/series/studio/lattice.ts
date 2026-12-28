import { draw, path, dot, label, type PlateMaker } from './plots';
import { accompaniment } from './ensemble';
import { note } from '../../../../src/academy/model';
export const lattice: PlateMaker = (_, a, b, s) => {
  const events = [a.voices, b.voices, accompaniment(a, s!).voices],
    names = ['А', 'Б', 'Опора'];
  const desc = events.map((row, i) => {
    let t = 1;
    return (
      names[i] +
      '. ' +
      row
        .flatMap(([ns, len, w]) => {
          const j = t;
          t += len;
          return ns.length
            ? [
                String(j).replace('.', ',') +
                  ' — ' +
                  ns.map((n) => note(n)).join('+') +
                  (w && w > 1 ? ' с акцентом' : '') +
                  ' × ' +
                  String(len).replace('.', ','),
              ]
            : [];
        })
        .join(', ')
    );
  });
  const d = draw('Счёт от единицы в восьмых. ' + desc.join('. ') + '.');
  const dx = 552 / a.ticks,
    x = (t: number) => Math.round(85 + t * dx);
  for (let j = 0; j <= a.ticks; j++) {
    path(d, 'M' + x(j) + ' 28V151', j === 0 || j === a.ticks ? 8 : 5, 6, 1.4);
    if (j < a.ticks) label(d, x(j) + 8, 20, '' + (j + 1), 8);
  }
  events.forEach((row, i) => {
    const c = [1, 2, 0][i],
      y = 46 + 42 * i;
    label(d, 39, y + 6, names[i], c);
    path(d, 'M80 ' + y + 'H648', 5, 6, 1);
    let t = 0;
    for (const [ns, len, w] of row) {
      const at = x(t) + 8;
      if (ns.length) {
        path(d, 'M' + at + ' ' + y + 'H' + (x(t + len) - 3), c, 6, 2.4);
        if (w && w > 1) path(d, 'M' + at + ' ' + (y - 10) + 'l9 10 -9 10 -9 -10Z', c, 0);
        else dot(d, at, y, 5.5, c, i === 2 ? 7 : 3 + i);
      }
      t += len;
    }
  });
  return d;
};
