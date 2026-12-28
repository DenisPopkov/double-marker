import { draw, dot, path, label, type PlateMaker } from './plots';
import { chordVoicings } from './ensemble';

// Rhythm of both examples above the common upper voice. Numbers point to
// exact string sets, including open strings and omitted notes.
export const batida: PlateMaker = (_, a, b, backing) => {
  const parts = backing!.split(' '),
    voices = parts.map((part) => {
      const [id, d] = part.split(':');
      const shape = id === '-' ? '' : (chordVoicings[id] ?? id);
      if (shape && !/^[x0-9]{6}$/.test(shape)) throw Error('Форма ' + part);
      return { shape, n: d ? +d : a.ticks / parts.length };
    });
  const forms = Array.from(new Set(voices.map((v) => v.shape).filter(Boolean)));
  if (!forms.length || forms.length > 4) throw Error('Нужно 1–4 формы ' + backing);
  const start = (rows: [boolean, number][]) => {
    let t = 0;
    return rows
      .map(([sound, len]) => {
        const pos = t;
        t += len * 2;
        return sound ? String(pos + 1) : '';
      })
      .filter(Boolean)
      .join(', ');
  };
  const d = draw(
    'Входы на сетке шестнадцатых от 1. ' +
      [a, b].map((s, j) => (j ? 'Б. ' : 'А. ') + start(s.beats.map(([w, , len]) => [!!w, len]))).join('. ') +
      '. Аккорды. ' +
      start(voices.map((v) => [!!v.shape, v.n])) +
      '. Последовательность форм ' +
      voices
        .filter((v) => v.shape)
        .map((v) => forms.indexOf(v.shape) + 1)
        .join(', ') +
      '. Лады от шестой струны, прочерк — пропустить. ' +
      forms.map((s, k) => k + 1 + ' — ' + [...s].map((v) => (v === 'x' ? 'прочерк' : v)).join(', ')).join('. '),
  );
  const dx = 348 / a.ticks,
    x = (i: number) => 46 + dx * i;
  for (let j = 0; j < a.ticks * 2; j++) {
    const X = x(j / 2);
    path(d, 'M' + X + ' 29v119', j % 4 ? 5 : 8, 6, j % 4 ? 1 : 1.6);
    if (j % 2 === 0 || a.ticks <= 4)
      label(d, X, 21, j % 4 ? ['', 'е', 'и', 'а'][j % 4] : String(j / 4 + 1), j % 4 ? 8 : 0);
  }
  [a, b].forEach((s, k) => {
    const y = 47 + 40 * k;
    label(d, 18, y + 6, k ? 'Б' : 'А', k + 1);
    let pos = 0;
    for (const [w, , length] of s.beats) {
      if (w) {
        const big = s.accents.includes(pos);
        if (length * dx > 20) path(d, 'M' + x(pos) + ' ' + y + 'h' + (length * dx - 10), k + 1, 6, 3);
        dot(d, x(pos), y, big ? 8 : 5, k + 1, k + 3);
      }
      pos += length;
    }
  });
  label(d, 18, 133, '+');
  let pos = 0;
  for (const { shape, n } of voices) {
    if (shape) {
      if (n * dx > 21) path(d, 'M' + x(pos) + ' 127h' + (n * dx - 10), 0);
      dot(d, x(pos), 127, 10, 0, 7);
      label(d, x(pos), 133, String(forms.indexOf(shape) + 1));
    }
    pos += n;
  }
  path(d, 'M401 7v144', 8, 6, 1.5);
  path(d, 'M415 33h230', 8, 6, 1.3);
  for (let k = 0; k < 6; k++) label(d, 467 + k * 33, 22, String(6 - k), 8);
  label(d, 429, 22, '№');
  forms.forEach((s, j) => {
    const y = forms.length === 4 ? 49 + j * 29 : 54 + j * 38;
    dot(d, 429, y, 11, 0, 7);
    label(d, 429, y + 6, String(j + 1));
    [...s].forEach((v, k) =>
      label(d, 467 + k * 33, y + 6, v === 'x' ? '–' : v, v === 'x' ? 8 : v === '0' ? 1 : 0),
    );
  });
  return d;
};
