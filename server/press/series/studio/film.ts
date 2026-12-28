import { draw, path, label, type PlateMaker } from './plots';
import { accompaniment } from './ensemble';
import { note } from '../../../../src/academy/model';
export const film: PlateMaker = (_, a, b, bass) => {
  const f = 720 / a.bpm,
    n = a.ticks * f,
    x = (idx: number) => Math.round(91 + (544 * idx) / n);
  if (!Number.isInteger(f)) throw Error('В кадре оказалась доля кадра');
  const d = draw(
    'Киношкала при 24 кадрах в секунду. Один такт занимает ' +
      n +
      ' кадров. Границы даны от нуля, правый конец исключён. ',
  );
  for (let k = 0; k <= a.ticks; k++) {
    const pos = x(k * f);
    label(d, pos, 20, String(k * f), k % 2 ? 8 : 0);
    path(d, 'M' + pos + ' 27v106', k % 2 ? 5 : 8, 6, k % 2 ? 1 : 1.8);
  }
  path(d, 'M90 140h546', 0, 6, 13);
  for (let k = 0; k < n; k += 2) path(d, 'M' + x(k + 0.5) + ' 137v6', 7, 6, 4);
  [a.voices, b.voices, accompaniment(a, bass!).voices].forEach((r, i) => {
    const y = 30 + i * 33,
      name = ['А', 'Б', 'Опора'][i],
      c = [1, 2, 0][i];
    label(d, 40, y + 18, name, c);
    let frame = 0;
    const cues: string[] = [];
    for (const [ns, duration] of r) {
      const end = frame + duration * f;
      if (!Number.isInteger(end)) throw Error('Дробная метка ' + end);
      if (ns.length) {
        const w = x(end) - x(frame) - 5;
        path(d, 'M' + (x(frame) + 2) + ' ' + y + 'h' + w + 'v24h-' + w + 'Z', c, [3, 4, 5][i], 1.7);
        path(d, 'M' + (x(frame) + 6) + ' ' + (y + 2) + 'v20', 0, 6, 3.5);
        if (w > 46) label(d, x((frame + end) / 2) + 1, y + 17, String(frame), c);
      }
      cues.push(frame + '–' + end + ' ' + (ns.length ? ns.map((m) => note(m)).join('+') : 'пауза'));
      frame = end;
    }
    d.alt += name + '. ' + cues.join(', ') + '. ';
  });
  return d;
};
