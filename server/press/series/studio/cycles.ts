import { draw, dot, path, label, type PlateMaker } from './plots';
import { accompaniment } from './ensemble';
import { note } from '../../../../src/academy/model';

export const cycles: PlateMaker = (_, a, b, backing) => {
  const rows = [a.voices, b.voices, accompaniment(a, backing!).voices];
  const names = ['А', 'Б', 'Опора'];
  const d = draw(
    'Один оборот по часовой стрелке равен ' +
      a.ticks +
      ' восьмым. Начало вверху. ' +
      rows
        .map((row, i) => {
          let t = 1;
          return (
            names[i] +
            '. ' +
            row
              .map(([ns, len]) => {
                const pos = t;
                t += len;
                return pos + ' — ' + (ns.length ? ns.map((n) => note(n)).join('+') : 'пауза') + ' × ' + len;
              })
              .join(', ')
          );
        })
        .join('. ') +
      '.',
  );
  const angle = (t: number) => (2 * Math.PI * t) / a.ticks - Math.PI / 2;
  rows.forEach((row, i) => {
    const x = 110 + i * 220,
      c = [1, 2, 0][i];
    function place(t: number, r: number): [number, number] {
      return [Math.round(x + r * Math.cos(angle(t))), Math.round(78 + r * Math.sin(angle(t)))];
    }
    for (let j = 0; j < a.ticks; j++) {
      path(d, 'M' + place(j, 37).join(' ') + 'L' + place(j, 52).join(' '), j === 0 ? 0 : 8, 6, j === 0 ? 3 : 1);
      const [tx, ty] = place(j, 65);
      label(d, tx, ty + 6, String(j + 1), j === 0 ? c : 8);
    }
    let t = 0;
    for (const [ns, len] of row) {
      if (ns.length) {
        const curve =
          'M' +
          place(t, 45).join(' ') +
          'A45 45 0 ' +
          (len - 0.14 > a.ticks / 2 ? 1 : 0) +
          ' 1 ' +
          place(t + len - 0.14, 45).join(' ');
        path(d, curve, c, 6, 4.2);
        const [dx, dy] = place(t, 45);
        dot(d, dx, dy, 5.7, c, 7);
      }
      t += len;
    }
    label(d, x, 73, names[i], c);
    label(d, x, 96, '×' + row.filter(([ns]) => ns.length).length, c);
  });
  return d;
};
