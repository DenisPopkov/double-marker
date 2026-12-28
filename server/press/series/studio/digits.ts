import { draw, path, dot, label, type PlateMaker } from './plots';
export const digits: PlateMaker = (k, a, b) => {
  const rows = [a, b];
  const d = draw(
    'А и Б. В кружке палец, под ним струна и лад. После знака × длительность в восьмых. ' +
      rows
        .map(
          (s, j) =>
            (j ? 'Б. ' : 'А. ') +
            s.beats
              .map(
                ([w, f, n, m], i) =>
                  (w
                    ? 'струна ' +
                      w +
                      ', ' +
                      (f ? 'лад ' + f + ', палец ' + s.left?.[i] : 'открытая') +
                      (m === 'P' ? ', к следующей ноте срывом' : m === 'H' ? ', к следующей ноте ударом' : '')
                    : 'пауза') +
                  ' × ' +
                  n,
              )
              .join('; '),
        )
        .join('. '),
  );
  rows.forEach((s, r) => {
    const y = 29 + 77 * r,
      dx = 580 / s.ticks;
    if (!s.left) throw Error('Пальцы ' + k);
    label(d, 20, y + 5, r ? 'Б' : 'А', r + 1);
    let pos = 0;
    for (const [i, [wire, f, len, m]] of s.beats.entries()) {
      const x = 44 + dx * (pos + 0.5),
        num = s.left[i];
      pos += len;
      if (!wire || num === null) {
        label(d, x, y + 5, '–', 8);
        continue;
      }
      const color = num === 0 ? 8 : num <= 2 ? 1 : 2;
      if (len > 1 || m === 'H' || m === 'P')
        path(d, 'M' + (x + 14) + ' ' + y + 'h' + (dx * (m ? len : len - 0.5) - 32), color, 6, 2);
      dot(d, x, y, 16, color, num === 0 ? 7 : num <= 2 ? 3 : 4);
      label(d, x, y + 6, String(num));
      label(d, x, y + 37, wire + '/' + f, color);
      if (m === 'H' || m === 'P') label(d, x + 0.5 * dx * len, y - 4, m);
    }
  });
  return d;
};
