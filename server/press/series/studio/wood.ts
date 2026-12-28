import { bodyHit, bodyNames } from '../../../../src/music/body';
import { draw, label, path, dot, type PlateMaker } from './plots';
import { note, countAt } from '../../../../src/academy/model';
export const wood: PlateMaker = (_k, a, b) => {
  const rows = [a, b];
  const d = draw(
    'А и Б в восьмых. ' +
      rows
        .map(
          (s, r) =>
            (r ? 'Б. ' : 'А. ') +
            s.beats
              .map(
                ([str, , n, mark], j) =>
                  (bodyHit(mark) ? bodyNames[mark] : str ? note(s.voices[j][0][0]) : 'Пауза') +
                  (s.accents.includes(s.beats.slice(0, j).reduce((x, t) => x + t[2], 0)) ? ' с акцентом' : '') +
                  ' × ' +
                  String(n).replace('.', ','),
              )
              .join(', '),
        )
        .join('. '),
  );
  const dx = 566 / a.ticks;
  for (let j = 0; j <= a.ticks; j++) {
    const x = 63 + dx * j;
    path(d, 'M' + x + ' 24V152', j % 2 ? 8 : 0, 6, j % 2 ? 0.7 : 1.4);
    if (j < a.ticks) label(d, x + dx / 2, 17, String(countAt(j, a.meter)));
  }
  rows.forEach((s, r) => {
    const base = 43 + 63 * r;
    label(d, 31, base + 18, r ? 'Б' : 'А', r + 1);
    let t = 0;
    for (const [str, , n, m] of s.beats) {
      const x = 63 + dx * (t + 0.25);
      if (bodyHit(m)) {
        path(d, 'M' + (x - 12) + ' ' + (base - 12) + 'h24v24h-24Z', r + 1, r + 3, 2);
        label(d, x, base + 6, m);
      } else if (str) {
        dot(d, x, base + 29, 10, r + 1, 7);
        if (s.accents.includes(t)) path(d, 'M' + (x - 8) + ' ' + (base + 3) + 'l16 5 -16 5', 0, 6, 2.5);
        label(d, x, base + 35, String(str));
        if (n > 0.5) path(d, 'M' + (x + 11) + ' ' + (base + 29) + 'H' + (x + dx * (n - 0.25) - 5), r + 1, 6, 3);
      }
      t += n;
    }
  });
  return d;
};
