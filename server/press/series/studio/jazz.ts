import { draw, label, path, dot, type PlateMaker } from './plots';
import { chordVoicings, accompaniment } from './ensemble';
import { note } from '../../../../src/academy/model';

export const jazz: PlateMaker = (_chapter, a, _b, code) => {
  if (!code) throw Error('Нужны аккорды');
  const { voices, labels } = accompaniment(a, code);
  const shapes = code.split(' ').map((row) => chordVoicings[row.split(':')[0]]);
  const description = voices
    .map(
      ([tones, len], i) =>
        labels[i] +
        ', ' +
        len +
        ' восьмых. Лады со струны 6: ' +
        [...shapes[i]].map((f) => (f === 'x' ? 'пропуск' : f)).join(', ') +
        '. Звучат ' +
        tones.map((n) => note(n)).join(', '),
    )
    .join('. ');
  const d = draw('Аппликатуры сопровождения. ' + description + '.');
  const span = 660 / voices.length;
  shapes.forEach((shape, j) => {
    const digits = [...shape].map((v) => (v === 'x' ? -1 : Number(v)));
    const start = Math.max(1, Math.max(...digits) - 3);
    const centre = Math.round((j + 0.5) * span);
    const x = centre - 48;
    const c = j % 2 ? 2 : 1;
    const dx = 20;
    label(d, centre, 19, labels[j], c);
    for (let i = 0; i < 5; i++)
      path(
        d,
        'M' + x + ' ' + (49 + i * 20) + 'h100',
        i === 0 && start === 1 ? 0 : 8,
        6,
        i === 0 && start === 1 ? 3 : 1,
      );
    label(d, x - 17, 59, String(start));
    digits.forEach((f, i) => {
      const X = x + i * dx;
      path(d, 'M' + X + ' 49v80', 8, 6, 2.1 - 0.22 * i);
      if (f >= start) dot(d, X, 59 + (f - start) * 20, 7, c, c === 1 ? 3 : 4);
      if (f === 0) dot(d, X, 36, 5, c, 7);
      if (f === -1) path(d, 'M' + (X - 5) + ' 31l10 10m0 -10l-10 10', 0);
      label(d, X, 148, f === -1 ? '×' : String(f), c);
    });
  });
  return d;
};
