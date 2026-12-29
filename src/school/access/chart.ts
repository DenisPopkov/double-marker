import { pitch } from '../../academy/model';
import { strokes } from '../../academy/strokes';
import { bodyHit, bodyNames } from '../../music/body';
import { explainTouch, harmonic, intervalOf } from '../../music/partials';
import { marks, size, type Cell, type Chart, type Line } from '../../score/model';
import { durationName, pitches, where, type Description } from './notation';

function event(c: Cell, t: Line) {
  const start = 'Начало — шестнадцатая № ' + (c.at + 1) + '. ';
  if (bodyHit(c.fx)) return start + bodyNames[c.fx] + '. Длительность — ' + durationName(c.len) + '.';
  const chord = c.fingers.length > 1 ? 'Сыграйте вместе. ' : '';
  const notes = c.fingers.map(([s, f]) => {
    if (c.fx === 'dead') return 'Глухой удар по струне ' + s + '.';
    const string = harmonic(c.fx) ? 'Струна ' + s + ', ' + explainTouch(f, c.fx) : where(s, f);
    return (
      string +
      '. ' +
      pitches(pitch(s, f, t.tuning) + intervalOf(c.fx)) +
      (c.left?.[s] ? ' Палец на грифе — ' + c.left[s] + '.' : '')
    );
  });
  return (
    start +
    chord +
    notes.join(' ') +
    ' Длительность — ' +
    durationName(c.len) +
    '.' +
    (c.fx === 'normal' || c.fx === 'dead' || harmonic(c.fx) ? '' : ' ' + marks[c.fx] + '.') +
    (c.stroke ? ' ' + strokes[c.stroke] + '.' : '')
  );
}
export function chartText(chart: Chart, track: number | null, measure?: number): Description {
  const lines: string[] = [];
  for (const [i, t] of chart.tracks.entries()) {
    if (track !== null && track !== i) continue;
    for (const [j, bar] of t.bars.entries()) {
      if (measure !== undefined && measure !== j) continue;
      const prefix = t.name + '. Такт ' + (j + 1) + '. ';
      if (!bar.length) {
        lines.push(prefix + 'Пауза на весь такт.');
        continue;
      }
      let cursor = 0;
      const silence = (end: number) => {
        if (cursor < end)
          lines.push(
            prefix +
              'Начало паузы — шестнадцатая № ' +
              (cursor + 1) +
              '. Длительность — ' +
              durationName(end - cursor) +
              '.',
          );
      };
      for (const cell of bar) {
        silence(cell.at);
        lines.push(prefix + event(cell, t));
        cursor = cell.at + cell.len;
      }
      silence(size(chart));
    }
  }
  return {
    title: 'Ноты и длительности словами',
    intro:
      'Размер ' +
      chart.meter +
      '. Темп — ' +
      chart.tempo +
      ' ударов в минуту. Счёт в каждом такте начинается с единицы. У каждой ноты указана высота на письме и в звучании.',
    lines,
  };
}
