import { countAt, fingering, note, pitch, type Figure, type LineDrawing } from '../../academy/model';
import { accidentals, spelling } from '../../academy/notation';
import { strokes } from '../../academy/strokes';
import { bodyHit, bodyNames } from '../../music/body';
import { harmonic, explainTouch, intervalOf } from '../../music/partials';
import { leftText } from '../orientation/text';

export type Description = { title: string; intro: string; lines: string[] };
type Bar = Extract<Figure, { kind: 'bar' }>;
const names = [
  'до',
  'до-диез',
  'ре',
  'ре-диез',
  'ми',
  'фа',
  'фа-диез',
  'соль',
  'соль-диез',
  'ля',
  'ля-диез',
  'си',
];
const octaves = [
  'субконтроктавы',
  'контроктавы',
  'большой октавы',
  'малой октавы',
  'первой октавы',
  'второй октавы',
  'третьей октавы',
  'четвёртой октавы',
  'пятой октавы',
];
const durations: Record<number, string> = {
  1: 'шестнадцатая',
  2: 'восьмая',
  3: 'восьмая с точкой',
  4: 'четверть',
  6: 'четверть с точкой',
  8: 'половинная',
  12: 'половинная с точкой',
  16: 'целая',
};
export const durationName = (ticks: number) => durations[ticks] || ticks + '/16';
export function spokenNote(midi: number) {
  const number = Math.floor(midi / 12) - 1;
  return names[midi % 12] + ' ' + (octaves[number] ?? 'октавы ' + number) + ' (' + note(midi) + ')';
}
// Input is the written pitch on the treble staff. E4 is the lowest line.
export function staffPlace(written: number) {
  const offset = spelling(written) - spelling(64);
  if (offset >= 0 && offset <= 8)
    return offset % 2 === 0
      ? 1 + offset / 2 + '-я линия снизу'
      : 'между ' + Math.ceil(offset / 2) + '-й и ' + (Math.ceil(offset / 2) + 1) + '-й линиями';
  if (offset === -1) return 'под нижней линией';
  if (offset === 9) return 'над верхней линией';
  const high = offset > 8,
    distance = high ? offset - 8 : -offset;
  const count = Math.floor(distance / 2);
  return distance % 2 === 0
    ? count + '-я добавочная ' + (high ? 'сверху' : 'снизу')
    : (high ? 'над ' : 'под ') + count + '-й добавочной ' + (high ? 'сверху' : 'снизу');
}
export function pitches(midi: number) {
  return (
    'На стане ' + spokenNote(midi + 12) + ', ' + staffPlace(midi + 12) + '. Звучит ' + spokenNote(midi) + '.'
  );
}
export function where(string: number, fret: number) {
  return 'Струна ' + string + ', ' + (fret ? 'лад ' + fret : 'открытая');
}
const techniques: Record<string, string> = {
  D: 'Опустите рычагом на полтона и верните высоту.',
  W: 'Вибрато.',
  H: 'Хаммер. Поставьте палец на следующую ноту без повторного щипка.',
  P: 'Пулл-офф. Снимите палец с лёгким зацепом струны.',
  S: 'Скольжение к следующей ноте.',
};
function timeLabel(time: number, meter: string) {
  const syllable = countAt(time, meter);
  return syllable ? 'Счёт «' + syllable + '»' : 'Начало на шестнадцатой ' + (1 + Math.round(time * 2));
}
// Only the printed listening exercises spell accidentals as flats. A flat
// shares its staff position with the natural a semitone higher.
function readingPitches(midi: number, flat = false) {
  if (!flat || !note(midi, true).includes('♭')) return pitches(midi);
  const describeFlat = (n: number) => {
    const octave = Math.floor(n / 12) - 1;
    return (
      names[(n + 1) % 12] + '-бемоль ' + (octaves[octave] ?? 'октавы ' + octave) + ' (' + note(n, true) + ')'
    );
  };
  return (
    'На стане ' +
    describeFlat(midi + 12) +
    ', ' +
    staffPlace(midi + 13) +
    '. Звучит ' +
    describeFlat(midi) +
    '.'
  );
}
export function describeReading(staff: NonNullable<LineDrawing['reading']>): Description {
  let time = 0;
  const lines = staff.events.map(({ midi, eighths, sign, flat, tied }) => {
    const start = timeLabel(time, staff.meter) + '. ';
    time += eighths;
    const span = durationName(eighths * 2);
    if (midi === null) return start + 'Пауза — ' + span + '.';
    const symbol =
      sign === '♮' ? 'Бекар отменяет диез. ' : sign === '♭' ? 'Бемоль. ' : sign === '♯' ? 'Диез. ' : '';
    const length = tied
      ? 'Две восьмые под лигой. Держите звук четверть без повторного щипка. '
      : 'Длительность — ' + span + '. ';
    return start + length + symbol + readingPitches(midi, flat);
  });
  const intro =
    'Такт В. Размер ' +
    staff.meter +
    '. Скрипичный ключ с восьмёркой снизу. Гитара звучит на октаву ниже записи.' +
    (staff.keySigns ? ' ' + staff.keySigns : '');
  return { title: 'Такт В по нотам', intro, lines };
}
export function describeBar(bar: Bar, hide = '', only = false): Description {
  const score = hide !== 'score',
    tab = !only && hide !== 'tab',
    count = hide !== 'count';
  const signs = accidentals(bar.beats, bar.tuning);
  let at = 0;
  const lines = bar.beats.map(([s, f, d, mark], i) => {
    const now = at;
    at += d;
    const accented = !!s && count && bar.accents.includes(now);
    const line = [
      (count ? timeLabel(now, bar.meter) + '. ' : '') +
        (s ? 'Длительность — ' : 'Пауза — ') +
        durationName(d * 2) +
        '.',
    ];
    if (!s) return line.join(' ');
    if (bodyHit(mark)) line.push(bodyNames[mark] + '.');
    else if (mark === 'x') line.push('Глухой удар' + (tab ? ' по струне ' + s : '') + '.');
    else {
      if (score) {
        if (signs[i] === '♯') line.push('Диез.');
        if (signs[i] === '♮') line.push('Бекар отменяет диез.');
        line.push(pitches(pitch(s, f, bar.tuning) + intervalOf(mark)));
      }
      if (tab) {
        line.push((harmonic(mark) ? 'Струна ' + s + ', ' + explainTouch(f, mark) : where(s, f)) + '.');
        if (bar.left?.[i]) line.push('Палец на грифе — ' + bar.left[i] + '.');
      }
      if (mark && techniques[mark]) line.push(techniques[mark]);
    }
    if (accented) line.push('Акцент.');
    const stroke = bar.strokes?.[i];
    if (stroke) line.push(strokes[stroke] + '.');
    if (bar.palm?.[i]) line.push('Приглушите ладонью.');
    return line.join(' ');
  });
  const caption = score
    ? 'Скрипичный ключ. Гитара звучит на октаву ниже записи.'
    : 'В этом задании нужно восстановить высоту нот.';
  return {
    title: score ? 'Ноты и ритм словами' : 'Табулатура словами',
    intro: 'Размер ' + bar.meter + '. ' + caption + (tab ? ' В табулатуре сверху первая струна.' : ''),
    lines,
  };
}
export function describeFigure(fig: Figure, left = false, hide = '', blank = false): Description | undefined {
  if (blank) return;
  const text = (s: string) => (left ? leftText(s) : s);
  switch (fig.kind) {
    case 'bar':
      return hide === 'duration' ? undefined : describeBar(fig, hide);
    case 'wheel':
      return {
        title: 'Круг словами',
        intro:
          'Первый сектор наверху. Каждый шаг по часовой стрелке — квинта. От ' +
          fig.keys[fig.from] +
          ' к ' +
          fig.keys[fig.to] +
          '.',
        lines: fig.keys.map(
          (k, i) => k + (i === fig.from ? ' — начало' : '') + (i === fig.to ? ' — цель' : ''),
        ),
      };
    case 'map':
      return {
        title: 'Точки на грифе словами',
        intro: 'Первая струна сверху. Номера ладов растут ' + (left ? 'справа налево' : 'слева направо') + '.',
        lines: fig.points.map(
          ([s, f]) => where(s, f) + '. Звучит ' + spokenNote(pitch(s, f, fig.tuning)) + '.',
        ),
      };
    case 'grips':
      return {
        title: 'Аккорды по струнам',
        intro:
          'От шестой струны к первой, ' +
          (left ? 'справа налево' : 'слева направо') +
          '. Числа указывают лады.',
        lines: fig.chords.map(
          (c) =>
            c.name +
            '. ' +
            fingering(c.shape)
              .map((f, k) => (f === 'x' ? 'Струна ' + (6 - k) + ' молчит' : where(6 - k, Number(f))))
              .join('. ') +
            '. Состав — ' +
            c.tones +
            '.',
        ),
      };
    case 'table':
      if (!fig.drawing) return;
      if (fig.drawing.reading) return describeReading(fig.drawing.reading);
      return {
        title: 'Рисунок словами',
        intro: text(fig.drawing.alt),
        lines: Array.from(new Set(fig.drawing.labels.map(([, , s]) => text(s)).filter(Boolean))),
      };
  }
}
