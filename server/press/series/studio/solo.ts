import { draw, label, path, dot, type PlateMaker } from './plots';
import { pitched } from './score';
import { note } from '../../../../src/academy/model';
import { cards } from './memory';

export const solo: PlateMaker = (k, a, b) => {
  const A = pitched(a),
    B = pitched(b);
  const midi = [...A, ...B].map((t) => t.m);
  const bottom = Math.min(...midi),
    top = Math.max(...midi);
  const position = (x: number) => 56 + (580 * x) / a.ticks;
  const width = (x: number) => (580 * x) / a.ticks;
  const unit = (x: number) => String(x).replace('.', ',');
  const key = (v: typeof A) =>
    v.map((t) => note(t.m) + ' с восьмой ' + unit(t.tick + 1) + ' на ' + unit(t.len)).join(', ');
  if (k === 11) {
    const d = draw(
      'Сверху скольжение с пятого лада на восьмой, внизу обратный ход. На второй доле нет нового щипка.',
    );
    for (const [i, row] of [A, B].entries()) {
      const y = i * 69 + 43;
      for (const [j, t] of row.entries()) {
        const x = 77 + j * 146;
        if (j === 0)
          path(d, 'M' + x + ' ' + y + 'H151Q187 ' + y + ' 221 ' + (i ? y + 14 : y - 14), i + 1, 6, 4);
        dot(d, x, j === 1 ? y + (i ? 14 : -14) : y, 9, i + 1, j === 1 ? 7 : i + 3);
        label(d, x + 47, y - 13, 'Лад ' + t.b[1]);
        label(d, x + 43, y + 22, j === 1 ? 'Цель' : 'Щипок', i + 1);
      }
    }
    return d;
  }
  if (k === 6)
    return cards([
      ['Лад 6', 'Лад 7', 'Лад 8'],
      ['C♯4 →', 'D4', '← E♭4'],
    ]);
  if (k === 12 || k === 13) {
    const d = draw(
      k === 12
        ? 'Подъём от восьмого лада к высоте десятого в А и от седьмого к восьмому в Б.'
        : 'Три варианта начала вибрато на ля. Сразу, после целой четверти или только на четвёртой доле такта.',
    );
    if (k === 12) {
      for (let j = 0; j < 2; j++) {
        const y = j ? 129 : 67,
          v = j ? 21 : 42;
        path(d, 'M122 ' + y + 'h80C270 ' + y + ' 320 ' + (y - v) + ' 377 ' + (y - v) + 'H501', 1 + j, 6, 4);
        label(d, 73, y + 5, j ? 'F♯4' : 'G4');
        label(d, 557, y - v + 7, j ? 'G4' : 'A4');
      }
    } else {
      for (let i = 0; i < 3; i++) {
        const y = 44 + 42 * i;
        label(d, 76, y + 5, ['Сразу', 'Доля 3', 'Доля 4'][i]);
        label(d, 213 + 167 * i, 17, 'Доля ' + (i + 2));
        path(d, 'M' + (130 + 167 * i) + ' 24V148', 8, 6, 1);
        path(
          d,
          'M' +
            Array.from(
              { length: 301 },
              (_, n) => 130 + n * 1.67 + ' ' + (y - (n < i * 100 ? 0 : 12) * Math.sin(((n - 100 * i) * Math.PI) / 12)),
            ).join('L'),
          1 + (i % 2),
        );
      }
    }
    return d;
  }
  if (k === 14)
    return cards([
      ['До · 5', 'Ре · 7', 'Ре · 7', 'До · 5'],
      ['Щипок', 'Удар левой', 'Щипок', 'Срыв'],
    ]);
  if (k === 15)
    return cards([
      ['Клетка 2', 'Клетка 5', 'Клетка 7'],
      ['F4 над G7', 'F4 над C', 'E4 над C'],
    ]);
  if (k === 20) {
    const d = draw(
      'Вершины восьми тактов от соль первой октавы через ля к единственному верхнему си (B4) в шестом такте. Последние два такта не выше фа-диеза.',
    );
    const peaks = [67, 66, 69, 62, 67, 71, 66, 66];
    const points = peaks.map((m, i) => [69 + 75 * i, 48 + 7 * (71 - m)]);
    path(d, 'M' + points.map((p) => p.join(' ')).join('L'), 8);
    points.forEach(([x, y], i) => {
      dot(d, x, y, i === 5 ? 10 : 6, i === 5 ? 2 : 1, i === 5 ? 4 : 3);
      label(d, x, y - 17, note(peaks[i]), i === 5 ? 2 : 1);
      label(d, x, 144, '' + (i + 1));
    });
    return d;
  }
  const d = draw(
    'Клетки по восьмой. Черта после точки показывает длительность. ' + key(A) + '. Ниже ' + key(B) + '.',
  );
  for (let i = 0; i < a.ticks; i++) {
    const x = position(i);
    path(d, 'M' + x + ' 26v120', 8, 6, i % 2 ? 0.6 : 1.5);
    label(d, x + 36, 18, String(i + 1));
  }
  path(d, 'M636 26v120M56 86H636', 8, 6, 1);
  for (const [j, line] of [A, B].entries()) {
    const c = j + 1;
    label(d, 25, 65 + 60 * j, j ? 'Б' : 'А', c);
    line.forEach((t) => {
      const y = 72 + 60 * j - ((t.m - bottom) * 21) / Math.max(1, top - bottom);
      const x = position(t.tick) + 6;
      path(d, 'M' + x + ' ' + y + 'h' + (width(t.len) - 11), c, 6, 5);
      dot(d, x, y, 5, c, c + 2);
      label(d, x + 29, y - 10, note(t.m, t.m % 12 === 10), c);
    });
  }
  return d;
};
