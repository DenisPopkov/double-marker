import { draw, label, path, linePlot, type PlateMaker } from './plots';
import { gesturePitch } from '../../../../src/music/gesture';
import { strokes } from '../../../../src/academy/strokes';
export const lever: PlateMaker = (_k, a, b) => {
  const rows = [a, b];
  const d = draw(
    'А и Б. Длина линии обозначает время звука, дуга вниз — рычаг. ' +
      rows
        .map(
          (s, r) =>
            (r ? 'Б. ' : 'А. ') +
            s.beats
              .map(
                ([wire, f, n, m], j) =>
                  (wire
                    ? (s.strokes?.[j] ? strokes[s.strokes[j]!] + ' ' : '') +
                      wire +
                      '/' +
                      f +
                      (m === 'D' ? ', на полтона вниз и обратно' : m === 'W' ? ', вибрато' : '')
                    : 'пауза') +
                  ' × ' +
                  String(n).replace('.', ','),
              )
              .join('; '),
        )
        .join('. '),
  );
  rows.forEach((s, r) => {
    const y = 40 + 75 * r,
      dx = 576 / s.ticks;
    label(d, 26, y + 2, r ? 'Б' : 'А', r + 1);
    for (let n = 0; n <= s.ticks; n += 2) path(d, 'M' + (54 + n * dx) + ' ' + (y - 32) + 'v61', 5, 6, 1.6);
    let pos = 0;
    s.beats.forEach(([wire, f, len, m], i) => {
      const x = 54 + dx * pos,
        w = len * dx,
        dir = s.strokes?.[i];
      pos += len;
      if (!wire) {
        label(d, x + w / 2, y + 5, '–', 8);
        return;
      }
      const n = s.voices[i][0][0],
        c = m || s.voices[i][2]! > 1 ? 2 : 1;
      const move = s.voices[i][4];
      if (move)
        linePlot(
          d,
          x + 3,
          y + 5,
          w - 6,
          (t) => (n - gesturePitch(n, move, t, (t * 30 * len) / s.bpm)) * (m === 'W' ? 48 : 18),
          c,
        );
      else path(d, 'M' + (x + 4) + ' ' + (y + 5) + 'h' + (w - 8), c, 6, 4);
      path(d, 'M' + (x + 4) + ' ' + (y - 2) + 'v15', c, 6, s.voices[i][2]! > 1 ? 6 : 2);
      label(d, x + w / 2, y - 10, dir === 'd' ? '↓' : dir === 'u' ? '↑' : (dir ?? wire + '/' + f), c);
    });
  });
  return d;
};
