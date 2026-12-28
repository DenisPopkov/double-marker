import { draw, label, path, dot, type PlateMaker } from './plots';
import { strokes } from '../../../../src/academy/strokes';
export const tapping: PlateMaker = (k, a, b) => {
  const rows = [a, b];
  const d = draw(
    'А и Б по восьмым. ' +
      rows
        .map(
          (s, r) =>
            (r ? 'Б. ' : 'А. ') +
            s.beats
              .map(
                ([wire, f, n, m], j) =>
                  (wire
                    ? strokes[s.strokes![j]!] +
                      ' на ' +
                      wire +
                      '/' +
                      f +
                      (m === 'H' ? ', удар выше' : m === 'P' ? ', срыв' : '')
                    : 'пауза') +
                  ' × ' +
                  String(n).replace('.', ','),
              )
              .join('; '),
        )
        .join('. '),
  );
  rows.forEach((s, r) => {
    const y = 34 + 79 * r,
      dx = 568 / s.ticks;
    label(d, 23, y + 6, r ? 'Б' : 'А', r + 1);
    let pos = 0;
    for (const [i, [wire, f, n, m]] of s.beats.entries()) {
      const x = 55 + dx * (pos + 0.5),
        dir = s.strokes?.[i];
      if (!wire) {
        label(d, x, y + 4, '–', 8);
        pos += n;
        continue;
      }
      if (!dir || !['T', 'F'].includes(dir)) throw Error('Проверьте руки в ' + k);
      if (dir === 'T') path(d, 'M' + (x - 17) + ' ' + (y - 16) + 'h34v32h-34Z', 2, 4);
      else dot(d, x, y, 17, 1, 3);
      label(d, x, y + 6, String(f));
      label(d, x, y + 36, String(wire), dir === 'T' ? 2 : 1);
      if (m === 'H' || m === 'P') {
        path(d, 'M' + (x + 18) + ' ' + (y + 5) + 'h' + (dx * n - 36), 0, 6, 1.5);
        label(d, x + (dx * n) / 2, y - 2, m);
      }
      pos += n;
    }
  });
  return d;
};
