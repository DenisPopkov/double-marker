import { note, type Tone } from '../../../../src/academy/model';
import { draw, dot, path, label, type PlateMaker } from './plots';
import { accompaniment } from './ensemble';

export function intervals(events: Tone[]) {
  let t = 0;
  return events.flatMap(([ns, n, v]) => {
    const start = t;
    t += n;
    return (v ?? 1) < 0 ? [] : ns.map((pitch) => ({ start, end: t, pitch }));
  });
}
export const layers: PlateMaker = (_, a, b, backing) => {
  const floor = intervals(accompaniment(a, backing!).voices);
  const bands = [intervals(a.voices), intervals(b.voices)];
  const pitches = [...bands.flat(), ...floor].map((n) => n.pitch);
  const hi = Math.max(...pitches),
    lo = Math.min(...pitches);
  const dx = 552 / a.ticks,
    x = (pos: number) => 86 + pos * dx;
  const describe = (band: typeof floor) =>
    band.map((n) => note(n.pitch) + ' с ' + (n.start * 2 + 1) + ' по ' + n.end * 2).join(', ');
  const d = draw(
    'Диапазон от ' +
      note(lo) +
      ' до ' +
      note(hi) +
      '. Границы нот включительно, в шестнадцатых. Опора. ' +
      describe(floor) +
      '. А. ' +
      describe(bands[0]) +
      '. Б. ' +
      describe(bands[1]),
  );
  bands.forEach((band, j) => {
    const top = 14 + j * 78,
      y = (m: number) => top + ((hi - m) * 48) / Math.max(1, hi - lo);
    label(d, 16, top + 29, j ? 'Б' : 'А', j + 1);
    label(d, 52, top + 6, note(hi), 0);
    if (hi !== lo) label(d, 52, top + 54, note(lo), 0);
    for (let i = 0; i <= a.ticks; i++)
      path(d, 'M' + x(i) + ' ' + (top - 8) + 'v64', i % 2 ? 5 : 8, 6, i % 2 ? 1 : 1.35);
    for (const n of floor) path(d, 'M' + (x(n.start) + 2) + ' ' + y(n.pitch) + 'H' + (x(n.end) - 3), 8, 6, 3.2);
    for (const n of band) {
      const Y = y(n.pitch),
        X = x(n.start) + 5;
      path(d, 'M' + X + ' ' + Y + 'H' + (x(n.end) - 3), j + 1, 6, 2);
      const overlap = floor.some((o) => o.pitch === n.pitch && o.end > n.start && o.start < n.end);
      dot(d, X, Y, overlap ? 7.8 : 4.6, j + 1, j + 3);
      if (overlap) dot(d, X, Y, 3, 0, 0);
    }
  });
  path(d, 'M8 77H649', 8, 6, 1);
  return d;
};
