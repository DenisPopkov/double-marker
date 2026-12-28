import { strokeRows, route, shaft } from './alternate';
import { draw, label, path, dot, type PlateMaker } from './plots';
import { pitched, score } from './score';
import { strokes } from '../../../../src/academy/strokes';
export const hybrid: PlateMaker = (n, a, b, bass) => {
  if (n <= 2 || n === 5 || n === 7) {
    const pair = pitched(a).slice(0, n === 5 ? 3 : 2);
    const d = draw(
      'Первый оборот. ' +
        pair
          .map(
            (e, j) =>
              'Шаг ' +
              (j + 1) +
              '. Струна ' +
              e.b[0] +
              ', лад ' +
              e.b[1] +
              '. ' +
              strokes[a.strokes![e.event]!],
          )
          .join('. '),
    );
    for (let i = 0; i < 6; i++) {
      const y = 19 + 24 * i;
      label(d, 37, y + 6, String(6 - i));
      path(d, 'M64 ' + y + 'H633', 8, 6, 2.8 - i * 0.38);
    }
    pair.forEach((e, i) => {
      const s = a.strokes![e.event]!,
        y = 19 + (6 - e.b[0]) * 24,
        x = 132 + i * (pair.length > 2 ? 185 : 335);
      dot(d, x, y, 13, i ? 2 : 1, i ? 4 : 3);
      label(d, x, y + 6, String(e.b[1]));
      if (i === 0) {
        shaft(d, x + 34, y, 28, 'd', true, 1);
        label(d, x + 88, y + 6, 'D', 1);
      } else {
        path(d, 'M' + (x + 27) + ' ' + (y + 7) + 'q38 0 35 -21m-7 9l7 -9l8 8', 2, 6, 2.5);
        label(d, x + 95, y + 6, s, 2);
      }
    });
    return d;
  }
  if (n < 11) return n === 8 || n === 9 ? route(a) : strokeRows(a, b, 'ticks');
  // The lower line is the actual B06 accompaniment, played by the same hand.
  const layer = bass!.split(' ').map((v) => v.split(':'));
  // In the three-voice example the middle row holds a two-note grip.
  const reduced = layer
    .map(([p, len]) => (p.includes('x') ? String(6 - p.search(/\d/)) + p.match(/\d/)![0] : p) + ':' + len)
    .join(' ');
  const s = score(reduced, a.bpm + ' ' + a.meter);
  const d = draw(
    'Горизонтальная ось — восьмые. Прямоугольники показывают длительности. В каждой ячейке струна и лад. А и Б играются по очереди, опора О повторяется. ',
  );
  const dx = 564 / a.ticks;
  for (let j = 0; j <= a.ticks; j++) path(d, 'M' + (82 + dx * j) + ' 5v148', j % 2 ? 8 : 0, 6, j % 2 ? 1 : 2);
  for (const [j, v] of [a, s, b].entries()) {
    const y = 10 + j * 51;
    const c = j === 1 ? 1 : 2,
      tag = ['А', 'О', 'Б'][j];
    label(d, 40, y + 24, tag, c);
    let at = 0;
    d.alt += tag + '. ';
    v.beats.forEach(([str, fret, length], i) => {
      const text = str ? str + '/' + fret : '—',
        w = length * dx - 6,
        x = 85 + dx * at;
      const finger = j === 1 && n === 15 ? 'm' : v.strokes?.[i];
      const mark = str ? (finger ? ' ' + finger : ' D') : '';
      const pair =
        j === 1 && layer[i][0].includes('x')
          ? layer[i][0].split('').flatMap((f, k) => (f === 'x' ? [] : [6 - k + '/' + f]))
          : [];
      const value = pair.length ? pair.join(' + ') : text + (w >= 59 ? mark : '');
      path(d, 'M' + x + ' ' + y + 'h' + w + 'v37h-' + w + 'Z', str ? c : 8, str ? c + 2 : 5, 1.6);
      label(d, x + w / 2, y + 24, value);
      d.alt += pair.length
        ? pair[0] + ' медиатор вниз и ' + pair[1] + ' средним на ' + length + '. '
        : (str ? text + ' ' + (finger ? strokes[finger] : 'медиатор вниз') : 'пауза') +
          ', длительность ' +
          length +
          '. ';
      at += length;
    });
    if (at !== a.ticks) throw Error('Партии разной длины ' + n);
  }
  return d;
};
