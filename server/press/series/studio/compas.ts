import { draw, path, dot, label, type PlateMaker } from './plots';

// In the twelve-count examples one printed eighth corresponds to one counted position.
// The four-beat rows use numbers and offbeats. Unplayed positions remain on the ruler.
export const compas: PlateMaker = (_k, a, b) => {
  const long = a.ticks === 12;
  const at = (i: number) => (long ? String(i + 1) : i % 2 ? 'и' : String(i / 2 + 1));
  const guide = long ? [2, 5, 7, 9, 11] : [2, 6];
  const d = draw(
    (long ? 'Счёт от 1 до 12. Ориентиры 3, 6, 8, 10, 12. ' : 'Четыре доли и промежутки. Ориентиры 2 и 4. ') +
      [a, b]
        .map((s, k) => {
          let t = 0;
          return (
            (k ? 'Б. ' : 'А. ') +
            s.beats
              .map(([wire, , length, m], i) => {
                const pos = t;
                t += length;
                return (
                  (Number.isInteger(pos) ? pos + 1 + '-я восьмая, ' : 2 * pos + 1 + '-я шестнадцатая, ') +
                  (wire && m !== 'T'
                    ? (s.accents.includes(pos) ? 'акцент ' : '') + (s.strokes?.[i] ?? 'щипок')
                    : m === 'T'
                      ? 'стук'
                      : 'пауза')
                );
              })
              .join('; ')
          );
        })
        .join('. '),
  );
  const dx = 598 / a.ticks,
    x = (i: number) => 45 + dx * (i + 0.3);
  for (let i = 0; i < a.ticks; i++) {
    const on = guide.includes(i);
    path(d, 'M' + x(i) + ' 31v118', on ? 2 : 5, 6, on ? 1.55 : 1);
    if (on) path(d, 'M' + (x(i) - 13) + ' 26h26', 2, 6, 2.4);
    label(d, x(i), 19, at(i), on ? 2 : 0);
  }
  [a, b].forEach((s, j) => {
    const y = 50 + 63 * j;
    label(d, 20, y + 6, j ? 'Б' : 'А', j + 1);
    let pos = 0;
    for (const [i, [w, , len, m]] of s.beats.entries()) {
      const X = x(pos),
        heavy = s.accents.includes(pos);
      pos += len;
      if (!w && m !== 'T') continue;
      const c = heavy ? 2 : 1;
      if (len > 0.5) path(d, 'M' + X + ' ' + y + 'h' + (dx * len - 15), c, 6, 2.5);
      dot(d, X, y, heavy ? 10 : 7, c, heavy ? 4 : 3);
      const hand = m === 'T' ? '×' : s.strokes?.[i];
      if (hand) label(d, X, y + 30, hand, c);
    }
  });
  return d;
};
