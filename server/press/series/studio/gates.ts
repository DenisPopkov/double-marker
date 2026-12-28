import { draw, path, label, type PlateMaker } from './plots';
import { accompaniment } from './ensemble';
import { note } from '../../../../src/academy/model';

export const gates: PlateMaker = (_, a, b, bass) => {
  const names = ['А', 'Б', 'Опора'];
  const rows = [a.voices, b.voices, accompaniment(a, bass!).voices];
  const n = a.ticks * 2,
    dx = 546 / n,
    x = (i: number) => Math.round(92 + i * dx);
  const d = draw('Шестнадцатые от единицы. Первый номер — вход, последний — последняя занятая позиция. ');
  for (let j = 0; j < n; j++) {
    label(d, x(j + 0.5), 20, String(j + 1), j % 4 === 0 ? 0 : 8);
    if (j % 4 === 0) path(d, 'M' + x(j) + ' 28v121', 0, 6, 1.35);
  }
  rows.forEach((row, i) => {
    const y = 31 + i * 42,
      c = [1, 2, 8][i];
    label(d, 41, y + 20, names[i], c);
    let t = 0;
    const alt: string[] = [];
    for (const [ns, duration, v, col] of row) {
      const end = t + 2 * duration;
      if (!ns.length) alt.push(t + 1 + '–' + end + ' пауза');
      else
        alt.push(
          t +
            1 +
            '–' +
            end +
            ' ' +
            ns.map((m) => note(m)).join('+') +
            (col === 'muted' ? ' с глушением' : '') +
            ((v ?? 1) > 1 ? ' с акцентом' : (v ?? 1) < 0.55 ? ' тихо' : ''),
        );
      for (let j = t; j < end; j++) {
        const start = j === t,
          h = (v ?? 1) > 1 ? 29 : 22;
        const at = x(j) + 3,
          span = x(j + 1) - at - 2;
        path(
          d,
          'M' + at + ' ' + (y + 30 - h) + 'h' + span + 'v' + h + 'h-' + span + 'Z',
          ns.length ? c : 5,
          ns.length ? [3, 4, 5][i] : 7,
          1.5,
        );
        if (ns.length && start) path(d, 'M' + (at + 4) + ' ' + (y + 33 - h) + 'v' + (h - 6), 0, 6, 3);
        if (ns.length && start && (v ?? 1) < 0.55) label(d, at + 17, y + 23, 'p');
        if (ns.length && col === 'muted')
          path(d, 'M' + (at + 8) + ' ' + (y + 25) + 'l' + (span - 12) + ' -' + (h - 10), 0, 6, 1.7);
      }
      t = end;
    }
    d.alt += names[i] + '. ' + alt.join(', ') + '. ';
  });
  return d;
};
