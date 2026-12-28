import { draw, dot, path, label, linePlot, type PlateMaker } from './plots';
import { pitched, hz, rounded } from './score';
import { note, pitch } from '../../../../src/academy/model';
import { harmonic, orderOf, tabPoint, nodeOffset } from '../../../../src/music/partials';
export const chimes: PlateMaker = (k, a, b) => {
  const rows = [a, b].map((s, i) => {
    const e = pitched(s).find((e) => harmonic(e.b[3]));
    if (!e || !harmonic(e.b[3])) throw Error('В этом примере нет флажолета ' + k);
    const [wire, f] = e.b,
      mark = e.b[3],
      n = orderOf(mark),
      freq = hz(pitch(wire, f, s.tuning)) * n;
    const caption = (i ? 'Б' : 'А') + '   ' + wire + '/' + tabPoint(f, mark);
    const data = note(e.m) + ' · ' + rounded(freq, 1) + ' Гц';
    return {
      n,
      caption,
      data,
      alt:
        caption +
        ', гармоника ' +
        n +
        ', место касания на ' +
        rounded(nodeOffset(mark), 2) +
        ' лада выше опоры. ' +
        data,
    };
  });
  const d = draw(
    'Открытая или укороченная струна от опоры до седла. Первое касание отмечено кружком. ' +
      rows.map((row) => row.alt).join('. '),
  );
  rows.forEach(({ n, caption, data }, i) => {
    const y = 41 + i * 77;
    label(d, 75, y + 5, caption, i + 1);
    path(d, 'M150 ' + y + 'H469', 8, 6, 1.5);
    linePlot(d, 150, y, 319, (p) => -23 * Math.sin(n * p * Math.PI), i + 1, 128);
    linePlot(d, 150, y, 319, (p) => 23 * Math.sin(n * p * Math.PI), 8, 128);
    for (let j = 0; j <= n; j++) {
      const x = 150 + (319 * j) / n;
      if (j === 1) dot(d, x, y, 7, i + 1, i + 3);
      else if (j === 0 || j === n) path(d, 'M' + x + ' ' + (y - 17) + 'v34', 0, 6, 4);
      else dot(d, x, y, 2.2, 0, 0);
    }
    label(d, 559, y + 5, data, i + 1);
  });
  return d;
};
