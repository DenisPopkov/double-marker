import { draw, path, label, type PlateMaker } from './plots';
import type { Score } from './score';
const voice = (s: Score, i: number) =>
  s.voices[i][2] === -1 ? '×' : !s.beats[i][0] ? 'пауза' : s.voices[i][3] === 'muted' ? 'PM' : 'звук';
export const damping: PlateMaker = (_k, a, b) => {
  const rows = [a, b];
  const desc = (s: Score) =>
    s.beats
      .map(
        ([, , n], i) =>
          voice(s, i) +
          (s.accents.includes(s.beats.slice(0, i).reduce((a, b) => a + b[2], 0)) ? ' с акцентом' : '') +
          ' на ' +
          String(n).replace('.', ','),
      )
      .join(', ');
  const d = draw('Длительности в восьмых. А — ' + desc(a) + '. Б — ' + desc(b) + '.');
  const step = 560 / a.ticks;
  for (let j = 0; j <= a.ticks; j++) {
    const x = 62 + j * step;
    path(d, 'M' + x + ' 29V129', j % 2 ? 8 : 0, 6, j % 2 ? 0.75 : 1.6);
    if (j < a.ticks) label(d, x + step * 0.5, 21, j % 2 ? 'и' : String(1 + j / 2));
  }
  rows.forEach((s, row) => {
    const y = 54 + 48 * row;
    let pos = 0;
    label(d, 29, y + 5, row ? 'Б' : 'А', row + 1);
    s.beats.forEach((beat, i) => {
      const x = 62 + pos * step + 3,
        w = step * beat[2] - 6,
        kind = voice(s, i),
        col = row + 1;
      if (kind === '×') path(d, 'M' + (x + 4) + ' ' + (y - 8) + 'l16 16m0 -16l-16 16', 0, 6, 3);
      else if (kind === 'пауза') path(d, 'M' + (x + 4) + ' ' + y + 'h' + (w - 8), 8, 6, 0.8);
      else {
        const h = kind === 'PM' ? 5 : 14;
        path(d, 'M' + x + ' ' + (y - h) + 'h' + w + 'v' + h * 2 + 'h-' + w + 'Z', col, row + 3);
        if (s.accents.includes(pos)) path(d, 'M' + x + ' ' + (y - h - 3) + 'v' + (2 * h + 6), 0, 6, 3);
      }
      pos += beat[2];
    });
  });
  label(d, 330, 149, 'Узкая полоса — PM      × — удар без высоты      Линия — пауза');
  return d;
};
