import { draw, path, label, type PlateMaker } from './plots';
import { strokes } from '../../../../src/academy/strokes';

export const skank: PlateMaker = (_, a, b, backing) => {
  const bits = backing!.split(' ');
  const upper = bits.map((token) => {
    const [voice, len] = token.split(':');
    return { voice, length: len ? +len : a.ticks / bits.length };
  });
  const narrate = (s: typeof a) => {
    let t = 0;
    return s.beats
      .map(([wire, , len, mark], i) => {
        const pos = t;
        t += len * 2;
        const hand = s.strokes?.[i];
        return wire
          ? pos +
              1 +
              ' ' +
              (mark === 'x'
                ? 'шорох'
                : mark === 'K'
                  ? 'низкий удар'
                  : mark === 'R'
                    ? 'щелчок'
                    : s.accents.includes(pos / 2)
                      ? 'акцент'
                      : 'звук') +
              (hand ? ' ' + strokes[hand] : '') +
              (len === 0.5 ? ' на одну шестнадцатую' : ' на ' + len * 2 + ' шестнадцатых')
          : '';
      })
      .filter(Boolean)
      .join(', ');
  };
  let at = 0;
  const d = draw(
    'Сетка шестнадцатых. А. ' +
      narrate(a) +
      '. Б. ' +
      narrate(b) +
      '. В нижней строке начала звуков опоры в делениях ' +
      upper
        .flatMap(({ voice, length }) => {
          const n = at;
          at += 2 * length;
          return voice === '-' ? [] : [n + 1];
        })
        .join(', ') +
      '. Пустые места обозначают паузы.',
  );
  const step = 598 / a.ticks,
    x = (t: number) => 46 + step * t;
  for (let i = 0; i < a.ticks * 2; i++) {
    const X = x(i / 2);
    path(d, 'M' + X + ' 26v126', i % 4 === 0 ? 8 : 5, 6, i % 2 ? 0.8 : 1.5);
    label(d, X + step / 4, 19, i % 4 ? ['', 'е', 'и', 'а'][i % 4] : String(1 + i / 4), i % 4 ? 8 : 0);
  }
  const brick = (t: number, n: number, y: number, h: number, k: number, fill: number) => {
    const width = step * n - 6;
    path(d, 'M' + (x(t) + 3) + ' ' + (y - h / 2) + 'h' + width + 'v' + h + 'h-' + width + 'Z', k, fill, 1.5);
  };
  [a, b].forEach((row, j) => {
    let t = 0;
    const y = 49 + 45 * j;
    label(d, 21, y + 6, j ? 'Б' : 'А', j + 1);
    for (const [i, [w, , n, m]] of row.beats.entries()) {
      if (w) {
        const X = x(t) + step / 4;
        brick(t, n, y, row.accents.includes(t) ? 35 : 26, j + 1, j + 3);
        const hand = row.strokes?.[i];
        if (m === 'K' || m === 'R') label(d, X, y + 5, m);
        else if (m === 'x') label(d, X, y + 5, '×');
        else if (hand === 'd' || hand === 'u') {
          const sign = hand === 'd' ? 1 : -1;
          path(
            d,
            'M' +
              X +
              ' ' +
              (y - 8 * sign) +
              'v' +
              16 * sign +
              'm-6 ' +
              -6 * sign +
              'l6 ' +
              6 * sign +
              'l6 ' +
              -6 * sign,
            0,
            6,
            2.2,
          );
        } else if (hand) label(d, X, y + 5, hand);
      }
      t += n;
    }
  });
  label(d, 21, 143, 'О');
  let pos = 0;
  for (const { voice, length } of upper) {
    if (voice !== '-') brick(pos, length, 137, 18, 0, 5);
    pos += length;
  }
  return d;
};
