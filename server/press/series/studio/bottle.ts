import { draw, path, dot, label, linePlot, type PlateMaker } from './plots';
import { pitched } from './score';
import { gesturePitch } from '../../../../src/music/gesture';
import { note } from '../../../../src/academy/model';
export const bottle: PlateMaker = (_k, a, b) => {
  const rows = [a, b];
  const d = draw(
    'Движения в мотивах А и Б по времени. В подписи струна и высота лада. ' +
      rows
        .map(
          (s, j) =>
            (j ? 'Б. ' : 'А. ') +
            pitched(s)
              .map(
                (p) =>
                  p.b[0] +
                  '/' +
                  p.b[1] +
                  ' ' +
                  note(p.m) +
                  (p.b[3] === 'S' ? ' со скольжением' : p.b[3] === 'W' ? ' с вибрато' : ''),
              )
              .join(', '),
        )
        .join('. '),
  );
  rows.forEach((s, r) => {
    const ys = 40 + 77 * r,
      seq = pitched(s),
      ns = seq.map((p) => p.m),
      min = Math.min(...ns),
      max = Math.max(...ns);
    const scale = (m: number) => ys + (14 * (max + min - 2 * m)) / Math.max(3, max - min);
    const start = 64,
      dx = 564 / s.ticks;
    label(d, 28, ys + 4, r ? 'Б' : 'А', r + 1);
    for (let j = 0; j <= s.ticks; j += 2) path(d, 'M' + (start + j * dx) + ' ' + (ys - 12) + 'v40', 8, 6, 0.8);
    seq.forEach((p) => {
      const x = start + dx * p.tick,
        y = scale(p.m) + 8,
        m = s.voices[p.event][4];
      if (m?.swing)
        linePlot(
          d,
          x,
          y,
          p.len * dx,
          (t) => 22 * (p.m - gesturePitch(p.m, m, t, (t * 30 * p.len) / s.bpm)),
          r + 1,
          150,
        );
      else if (m?.carry)
        linePlot(
          d,
          x,
          y,
          p.len * dx,
          (t) => scale(gesturePitch(p.m, m, t, (t * 30 * p.len) / s.bpm)) + 8 - y,
          r + 1,
          42,
        );
      else path(d, 'M' + x + ' ' + y + 'h' + (dx * p.len - 8), r + 1, 6, 2.8);
      dot(d, x, y, 5, r + 1, r + 3);
      label(d, x, ys - 20, p.b[0] + '/' + p.b[1]);
    });
  });
  return d;
};
