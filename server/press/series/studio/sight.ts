import { note, type Tone } from '../../../../src/academy/model';
import { spelling, accidentals, eighthGroup } from '../../../../src/academy/notation';
import { draw, path, label, dot, type PlateMaker } from './plots';
import { score, take, type Score } from './score';
import { task } from '../../kit';

// A second, unplayed line for sight reading. No fret or letter names are printed.
// The final column selects an intentional change in the listening check.
const lines: [string, number, number?][] = [
  ['42:2 30:2 20:2 23:2', 0],
  ['10:2 20:2 30:2 40:2', 1, 2],
  ['53:2 50:2 60:2 40:2', 2],
  ['13:2 15:2 17:2 15:2', 1, 3],
  ['21:2 23:2 10:2 13:2', 2],
  ['30:4 23:4', 0],
  ['30 32 34:2 35 34 32:2', 1, 5],
  ['-:2 20 21 23:2 -:2', 0],
  ['10:3 11 13:2 10:2', 2],
  ['40:2 42 43 45:2', 1, 4],
  ['32 34 35 37:2 35', 0],
  ['20:.5 21:.5 23:.5 21:.5 20:2 32:2 30:2', 2],
  ['11:2 12 12 11:2 10:2', 0],
  ['32:2 33:2 21:2 33:2', 1, 4],
  ['20 21:2 23 20:4', 2],
  ['12 23 22:2 12:2 22:2', 0],
  ['!40 42 !43 45 !30 32 30', 1, 6],
  ['30 34 35:2 37:2 34:2', 2],
  ['23:2 21 20 32 20 30:2', 1, 1],
  ['32:2 34 35 32:2 30:2', 0],
];
export function unplayed(k: number, a: Score) {
  const [line] = lines[k - 1];
  const phrase = score(line, a.bpm + ' ' + a.meter);
  return phrase;
}
export function compareReading(k: number, title: string, a: Score) {
  const [_, mode, no] = lines[k - 1],
    phrase = unplayed(k, a);
  const playback = phrase.voices.map((v) => [v[0].slice(), v[1], v[2]] as Tone);
  const names = ['Всё совпало', 'Другая высота', 'Изменён ритм'];
  let why = 'Сверьте по порядку и высоты, и длительности. Все события в записи соответствуют нотам.';
  if (mode === 1) {
    const idx = no! - 1,
      prior = playback[idx][0][0];
    playback[idx][0][0] += 2;
    why =
      'Звук номер ' +
      no +
      ' поднят на тон. Напечатано ' +
      note(prior, k === 14) +
      ', в записи звучит ' +
      note(prior + 2, k === 14) +
      '. Отсчёт высот дан по звучанию гитары.';
  }
  if (mode === 2) {
    const x = playback.findIndex((e, i) => i > 0 && e[1] >= 2);
    const amount = playback[x - 1][1] < 1 ? 0.5 : 1;
    playback[x - 1][1] += amount;
    playback[x][1] -= amount;
    why =
      'Событие номер ' +
      x +
      ' длится дольше на ' +
      (amount === 1 ? 'одну восьмую' : 'одну шестнадцатую') +
      '. Следующее укорочено на столько же. Порядок высот сохранён.';
  }
  return task(
    '«' +
      title +
      '». Откройте в разборе такт В без табулатуры. Сравните с записью по высотам и длительностям. Что слышно?',
    [names[mode], ...names.filter((_, i) => i !== mode)].join('|'),
    why,
    take(a, 'Сверка с нотами', playback),
  );
}
export const sight: PlateMaker = (k, a) => {
  const bar = unplayed(k, a),
    flat = k === 14,
    key = k === 16;
  const sign = accidentals(bar.beats, bar.tuning);
  const alt = bar.voices
    .map(
      ([ns, len]) =>
        (ns.length ? note(ns[0], flat) + ' (на письме ' + note(ns[0] + 12, flat) + ')' : 'пауза') +
        ', восьмых ' +
        String(len).replace('.', ','),
    )
    .join('. ');
  const d = draw(
    'Такт В. Скрипичный ключ с восьмёркой снизу. ' +
      bar.meter +
      (key ? ', фа-диез и до-диез при ключе' : '') +
      '. ' +
      alt +
      '.' +
      (k === 15 ? ' Вторая атака продолжается под лигой.' : ''),
  );
  // Preserve the unaltered score, including rests. The quiz audio may deliberately change it.
  d.reading = {
    meter: bar.meter,
    keySigns: key ? 'Фа-диез и до-диез при ключе.' : undefined,
    events: bar.voices.map(([notes, eighths], i) => ({
      midi: notes[0] ?? null,
      eighths,
      sign: key || !sign[i] ? undefined : flat ? '♭' : sign[i] === '♮' ? '♮' : '♯',
      flat: (flat && notes[0] % 12 === 10) || undefined,
      tied: (k === 15 && i === 1) || undefined,
    })),
  };
  const stroke = (x: number, y: number, w: number) => path(d, 'M' + x + ' ' + y + 'h' + w, 0, 6, 1.3);
  for (let j = 0; j < 5; j++) stroke(6, 50 + j * 12, 646);
  path(d, 'M6 50V98M652 50V98', 0, 6, 2);
  path(
    d,
    'M35 94C16 86 34 65 46 80C56 95 31 109 20 92C5 68 53 57 36 28C24 42 33 60 36 82L41 110C44 127 22 125 27 114',
    0,
    6,
    3,
  );
  label(d, 34, 138, '8');
  const sharp = (x: number, y: number) => {
    path(d, 'M' + (x - 3) + ' ' + (y - 12) + 'v26m6 -28v26', 0, 6, 1.6);
    path(d, 'M' + (x - 6) + ' ' + (y - 2) + 'l12 -4m-12 13l12 -4', 0, 6, 3.3);
  };
  if (key) {
    sharp(65, 50);
    sharp(82, 68);
  }
  const left = key ? 115 : 75;
  label(d, left, 62, bar.meter[0]);
  label(d, left, 86, bar.meter[2]);
  const row = bar.voices.flatMap(([ns, len], j) => {
    const p = ns[0],
      step = p ? spelling(p) + (flat && p % 12 === 10 ? 1 : 0) : 0;
    const y = p ? 98 - 6 * (step - spelling(52)) : 74;
    const n = { p, y, len, sign: key ? '' : sign[j] ? (flat ? '♭' : sign[j]) : '' };
    return k === 15 && j === 1
      ? [
          { ...n, len: 1 },
          { ...n, len: 1 },
        ]
      : [n];
  });
  let tick = 0;
  const width = row.reduce((n, t) => n + Math.sqrt(t.len), 0);
  const unit = (627 - left - 35) / width;
  let x = left + 46;
  const notes = row.map((n) => {
    const pos = { ...n, x: Math.round(x), tick };
    x += Math.sqrt(n.len) * unit;
    tick += n.len;
    return pos;
  });
  const link = (i: number) => {
    const u = notes[i],
      v = notes[i + 1];
    return (
      u &&
      v &&
      u.p &&
      v.p &&
      u.len <= 1 &&
      u.len === v.len &&
      eighthGroup(u.tick, bar.meter, bar.accents) === eighthGroup(v.tick, bar.meter, bar.accents)
    );
  };
  if (k === 15)
    path(
      d,
      'M' +
        (notes[1].x + 5) +
        ' 57q' +
        Math.round((notes[2].x - notes[1].x - 10) / 2) +
        ' -24 ' +
        (notes[2].x - notes[1].x - 10) +
        ' 0',
      0,
      6,
      2.5,
    );
  for (const [i, { x, y, sign, len, p }] of notes.entries()) {
    if (!p) {
      path(d, 'M' + (x - 3) + ' 54l9 12 -9 10 8 10q-15 -7 -6 8', 0, 6, 3.6);
      continue;
    }
    for (let j = 110; j <= y; j += 12) stroke(x - 15, j, 30);
    for (let j = 38; j >= y; j -= 12) stroke(x - 15, j, 30);
    if (sign === '♯') sharp(x - 20, y);
    if (sign === '♭') path(d, 'M' + (x - 24) + ' ' + (y - 20) + 'v29q14 -10 8 -15q-4 -2 -8 4', 0, 6, 2);
    if (sign === '♮') path(d, 'M' + (x - 23) + ' ' + (y - 14) + 'v20l7 -3v-9l-7 3m7 6v11', 0, 6, 2);
    path(d, 'M' + (x - 8) + ' ' + (y + 3) + 'a8 5 -19 1 1 16 -6a8 5 -19 1 1 -16 6Z', 0, len >= 4 ? 7 : 0, 2);
    if (len === 3) dot(d, x + 16, y % 12 === 2 ? y - 6 : y, 1.75, 0, 0);
    let first = i,
      last = i;
    while (link(first - 1)) first--;
    while (link(last)) last++;
    const ys = notes.slice(first, last + 1).map((n) => n.y),
      high = Math.min(...ys),
      low = Math.max(...ys);
    const up = high + low <= 148 ? -1 : 1,
      at = x + 8 * up,
      end = (up === 1 ? high : low) - up * 34;
    path(d, 'M' + at + ' ' + (y - 2 * up) + 'V' + end, 0, 6, 2);
    if (len === 1 && first === last)
      path(
        d,
        'M' + at + ' ' + end + 'q15 ' + up * 12 + ' 9 ' + up * 23 + 'q3 ' + -up * 8 + ' -9 ' + -up * 14 + 'Z',
        0,
        0,
        1,
      );
    if (link(i)) {
      const dx = notes[i + 1].x - x;
      path(d, 'M' + at + ' ' + end + 'h' + dx, 0, 6, 5);
      if (len === 0.5) path(d, 'M' + at + ' ' + (end + up * 9) + 'h' + dx, 0, 6, 5);
    }
  }
  return d;
};
