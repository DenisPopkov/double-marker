import type { LineDrawing } from '../../../../src/academy/model';
import { playExample } from '../../audio';
import { draw, path, label, type PlateMaker } from './plots';

// Measure the distribution WAV itself, including dynamics and final fades.
// Lazy access keeps synthesis out of catalogue/worker startup.
export function levelBands(wav: Uint8Array, count: number) {
  const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  const n = (wav.byteLength - 44) / 2;
  if (!Number.isInteger(n) || n < count || !Number.isSafeInteger(count) || count < 1)
    throw Error('Разметка уровня');
  return Array.from({ length: count }, (_, i) => {
    const from = Math.floor((n * i) / count),
      to = Math.floor((n * (i + 1)) / count);
    let power = 0;
    for (let j = from; j < to; j++) power += Math.pow(view.getInt16(44 + j * 2, true) / 32768, 2);
    return Math.max(-60, Math.round(10 * Math.log10(power / (to - from))));
  });
}

export const envelope: PlateMaker = (_, a, _b, _bass, examples) => {
  let figure: LineDrawing | undefined;
  function scan() {
    if (figure) return figure;
    if (!examples || examples.length < 2) throw Error('Пара оригинала и эффекта');
    const samples = examples.slice(0, 2).map((clip) => playExample(clip));
    const d = draw(
      'Сравнение уровней в дБFS. Значения ниже −60 показаны как −60. Среднеквадратичные уровни отдельных восьмых. ' +
        samples.map((buf, k) => (k ? 'A02' : 'A01') + ' — ' + levelBands(buf, a.ticks).join(', ')).join('. ') +
        '.',
    );
    const dx = 556 / a.ticks;
    samples.forEach((buf, j) => {
      const levels = levelBands(buf, a.ticks * 12);
      const floor = 69 + 77 * j;
      const x = (i: number) => Math.round((87 + (dx * i) / 12) * 10) / 10;
      for (let n = 0; n <= a.ticks; n++)
        path(d, 'M' + x(n * 12) + ' ' + (floor - 60) + 'v60', n % 2 ? 5 : 8, 6, n % 2 ? 0.9 : 1.35);
      for (const n of [0, 30, 60]) {
        path(d, 'M87 ' + (floor - n) + 'h556', n ? 5 : 8, 6, 1);
        label(d, 64, floor - n + (n === 60 ? 10 : 6), n === 60 ? '0' : n === 30 ? '−30' : '−60', 8);
      }
      label(d, 22, floor - 23, j ? 'A02' : 'A01', j + 1);
      let curve = 'M87 ' + floor;
      levels.forEach((v, n) => {
        curve += 'V' + (floor - (60 + v)) + 'H' + x(n + 1);
      });
      path(d, curve + 'V' + floor + 'Z', j + 1, j + 3, 1.3);
    });
    return (figure = d);
  }
  return {
    get alt() {
      return scan().alt;
    },
    get paths() {
      return scan().paths;
    },
    get labels() {
      return scan().labels;
    },
  };
};
