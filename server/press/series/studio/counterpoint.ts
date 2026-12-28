import { draw, label, path, type PlateMaker } from './plots';
import { accompaniment } from './ensemble';
import { note, type Tone } from '../../../../src/academy/model';
import { cards } from './memory';
function route(tones: Tone[]) {
  let tick = 0;
  return tones.map(([p, len]) => {
    const at = tick;
    tick += len;
    return { n: p[0], at, len };
  });
}
export const counterpoint: PlateMaker = (k, a, _b, code) => {
  if (!code) throw Error('Для двухголосия нужна опора');
  const ans = accompaniment(a, code).voices;
  const top = route(a.voices),
    low = route(ans);
  const names = (line: ReturnType<typeof route>) =>
    line.map((t) => (t.n ? note(t.n) : 'пауза') + ' на ' + String(t.len).replace('.', ',')).join(', ');
  const d = draw('Длительности в восьмых. Строка А. ' + names(top) + '. Опора. ' + names(low) + '.');
  const div = 568 / a.ticks,
    x = (at: number) => 72 + div * at;
  if (k === 2)
    return cards([
      ['C3, D3, E3', 'G3', 'F3, E3, D3, C3'],
      ['Подъём', 'Вершина', 'Возвращение'],
    ]);
  if (k === 11 || k === 12 || k === 13) {
    const phases = ['Подготовка', 'Задержание', 'Разрешение'];
    d.alt +=
      ' Во второй, третьей и четвёртой четвертях слева направо показаны подготовка, задержание и разрешение.';
    phases.forEach((word, i) => {
      label(d, x((i + 1) * 2 + 1), 147, word, i === 1 ? 2 : 1);
    });
  } else {
    for (let i = 0; i < a.ticks; i++) {
      const at = x(i) + div / 2;
      const high = top.find((t) => t.at <= i && i < t.at + t.len)?.n;
      const bass = low.find((t) => t.at <= i && i < t.at + t.len)?.n;
      label(d, at, 148, high && bass ? String(high - bass).replace('-', '−') : '–');
    }
    label(d, 35, 148, 'пт');
    d.alt += ' Нижняя шкала в полутонах. Из высоты строки А вычтена высота опоры.';
  }
  for (let i = 0; i < a.ticks; i++) {
    const xx = x(i) + div * 0.5;
    label(d, xx, 19, String(i + 1));
    path(d, 'M' + x(i) + ' 26v100', 8, 6, 0.6);
  }
  for (const [j, row] of [top, low].entries()) {
    const y = 27 + 51 * j,
      c = 1 + j;
    label(d, 35, y + 28, j ? 'Опора' : 'А', c);
    for (const t of row) {
      const X = x(t.at),
        width = t.len * div;
      path(
        d,
        'M' + (X + 1) + ' ' + y + 'h' + (width - 3) + 'v45h-' + (width - 3) + 'Z',
        t.n ? c : 8,
        t.n ? c + 2 : 5,
        2,
      );
      label(d, X + width * 0.5, y + 29, t.n ? note(t.n) : '–', t.n ? c : 0);
    }
  }
  return d;
};
