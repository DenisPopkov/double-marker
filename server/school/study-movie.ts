import { reference } from '../../src/data/studies/selection';
import { workById } from '../press';
import { bodyHit, bodyNames } from '../../src/music/body';
import { harmonic, tabPoint, explainTouch } from '../../src/music/partials';
import { note, type Figure, type Clip, countAt } from '../../src/academy/model';
import { strokes } from '../../src/academy/strokes';
export const rate = 24000,
  fps = 15;
const moves: Record<string, string> = {
  S: 'Слайд',
  H: 'Хаммер',
  P: 'Пулл-офф',
  W: 'Вибрато',
  D: 'Рычаг вниз и назад',
};
function line(fig: Figure, clip: Clip) {
  if (fig.kind !== 'bar' || clip.events.length !== fig.beats.length) throw Error('Нужна строка табулатуры');
  let ticks = 0;
  const cells = fig.beats.map(([s, fret, len, mark], i) => {
    const [pitches, duration, volume] = clip.events[i];
    if (len !== duration) throw Error('Длительность записи и нот разошлась');
    const prev = clip.events[i - 1]?.[4];
    const stroke = fig.strokes?.[i];
    const palm = fig.palm?.[i];
    const finger = fig.left?.[i];
    const move = mark && moves[mark];
    const fretText = tabPoint(fret, mark);
    const tap = bodyHit(mark);
    const quiet = mark === 'x';
    const label = !s
      ? 'Пауза'
      : tap
        ? bodyNames[mark]
        : quiet
          ? 'Глухой удар'
          : note(pitches[0]) + '  ·  ' + s + '-я струна';
    const hint = !s
      ? 'Снимите звук'
      : tap
        ? 'Перкуссия'
        : quiet
          ? 'Струны заглушены'
          : harmonic(mark)
            ? 'Флажолет ' + fretText
            : prev?.carry
              ? 'Без нового щипка'
              : move ||
                (palm
                  ? 'Глушение ладонью'
                  : stroke
                    ? strokes[stroke]
                    : fret
                      ? 'Лад ' + fret
                      : 'Открытая струна');
    const text = !s
      ? 'Пауза'
      : tap || quiet
        ? label
        : label +
          ', ' +
          (harmonic(mark) ? explainTouch(fret, mark) : fret ? 'лад ' + fret : 'открытая') +
          (move ? ', ' + move : '') +
          (prev?.carry ? ', без нового щипка' : '') +
          (palm ? ', глушение' : '') +
          (finger
            ? ', палец на грифе ' +
              finger +
              ' (' +
              ['', 'указательный', 'средний', 'безымянный', 'мизинец'][finger] +
              ')'
            : '') +
          (stroke ? ', ' + strokes[stroke] : '');
    const entry = {
      s,
      mark,
      fret,
      tick: ticks,
      len,
      label,
      hint,
      text,
      glyph: tap ? mark : quiet ? '×' : s ? fretText : '–',
      finger,
      accent: (volume ?? 1) > 1 || fig.accents.includes(ticks),
      stroke: prev?.carry ? '⌒' : stroke === 'd' ? '↓' : stroke === 'u' ? '↑' : stroke || '',
    };
    ticks += len;
    return entry;
  });
  const beat = clip.beat ?? 2;
  return {
    score: fig,
    clip,
    cells,
    ticks,
    beat,
    strings: fig.tuning
      .slice()
      .reverse()
      .map((x) => note(x)),
    meter: fig.meter,
    counts: Array.from({ length: Math.ceil(ticks) }, (_, i) => countAt(i, fig.meter)),
    samples: Math.round((ticks * 30 * rate) / clip.bpm),
  };
}
export function movie(n: number) {
  const ref = reference(n);
  const w = workById(ref.id)!;
  const u = w.units[ref.chapter - 1];
  const a = line(u.figure, u.audio[0]),
    b = line(u.sheets[1].figure, u.sheets[1].audio[0]);
  const bpm = a.clip.bpm;
  const start = a.samples,
    split = start + a.samples,
    end = split + b.samples;
  const frames = Math.ceil(((end + rate * 0.55) * fps) / rate);
  return { ...ref, title: u.title, bpm, bars: [a, b], start, split, end, frames };
}
export type PhraseScene = ReturnType<typeof movie>;
