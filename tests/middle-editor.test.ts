import { expect, it } from 'vitest';
import { workById } from '../server/press';
import { value } from '../server/press/books/author';
import { dadgad, dropD, pitch, standard, type Tone, type Figure } from '../src/academy/model';

const chapters = (n: number) => workById('p' + n)!.units;
const chapter = (n: number, c: number) => chapters(n)[c - 1];
const page = (n: number, c: number, s: number) => chapter(n, c).sheets[s - 1];
const spreads = (n: number) =>
  chapters(n).flatMap((u, i) => [u, ...u.sheets].map((item) => ({ item, chapter: i + 1 })));
const duration = (events: Tone[]) => events.reduce((total, [, d]) => total + d, 0);
const notes = (events: Tone[]) => events.map(([ns, d]) => [ns, d]);
const table = (fig: Figure) => {
  if (fig.kind !== 'table') throw Error(fig.name);
  return fig.rows;
};
function address(point: string, tuning = standard) {
  const [s, f] = point.split('/').map(Number);
  expect(s).toBeGreaterThanOrEqual(1);
  expect(s).toBeLessThanOrEqual(6);
  expect(f).toBeGreaterThanOrEqual(0);
  expect(f).toBeLessThanOrEqual(24);
  return pitch(s, f, tuning);
}

it('P24–P36. Все 295 одноголосных табулатур совпадают с высотами, длительностями и акцентами первого примера', () => {
  let count = 0;
  for (let n = 24; n <= 36; n++)
    for (const { item } of spreads(n)) {
      const {
        figure: f,
        audio: [track],
        title,
      } = item;
      if (f.kind !== 'bar') continue;
      count++;
      // The closing sheet of «Письмо в сад» prints only bar 4 and plays all four.
      const events = item === page(26, 17, 4) ? track.events.slice(-2) : track.events;
      const repetitions = [page(25, 15, 4), chapter(28, 3), chapter(28, 12)].some((u) => u === item) ? 2 : 1;
      expect(events, title).toHaveLength(f.beats.length * repetitions);
      if (item === page(25, 15, 4)) {
        expect(events[3][4]).toBeUndefined();
        expect(events[7][4]).toEqual({ kind: 'bend', to: 67 });
      }
      let tick = 0;
      for (const [index, [ns, d, level = 1]] of events.entries()) {
        const cell = index % f.beats.length;
        if (!cell) tick = 0;
        const [s, fret, len, mark] = f.beats[cell];
        expect(d, title).toBe(len);
        if (mark === 'x') expect(level, title).toBe(-1);
        else {
          expect(ns, title).toEqual(s ? [pitch(s, fret, f.tuning)] : []);
          if (s) expect(f.accents.includes(tick), title).toBe(level > 1);
        }
        tick += len;
      }
    }
  expect(count).toBe(295);
  expect(chapter(24, 14).figure).toMatchObject({ kind: 'bar', accents: [3] });
  expect(chapter(28, 5).figure).toMatchObject({ kind: 'bar', accents: [3] });
  expect(chapter(28, 14).figure).toMatchObject({ kind: 'bar', accents: [2, 6] });
});

it('P24. Семейство ми возвращается на среднюю высоту. У трёх концовок совпадают шесть атак', () => {
  const family = page(24, 2, 1).audio[0];
  expect(family.events.map(([[p]]) => p)).toEqual([40, 52, 64, 52]);
  const {
    figure,
    audio: [track],
  } = page(24, 14, 4);
  const endings = table(figure).map((row) => address(row[2]));
  expect(track.events).toHaveLength(21);
  for (const [i, variant] of [0, 2, 1].entries()) {
    const bar = track.events.slice(i * 7, i * 7 + 7);
    expect(duration(bar)).toBe(8);
    expect(bar.slice(0, 6)).toEqual(track.events.slice(0, 6));
    expect(bar[6].slice(0, 2)).toEqual([[endings[variant]], 2]);
  }
});

it('P25. У обоих тактов «Северного лифта» одинаковые паузы и квинты, перенос на кварту', () => {
  const { events } = chapter(25, 13).audio[0];
  const bar = events.slice(0, 7);
  expect(notes(bar)).toEqual([
    [[40], 1],
    [[40], 1],
    [[], 1],
    [[43, 50], 2],
    [[40], 1],
    [[45, 52], 1],
    [[], 1],
  ]);
  expect(notes(events.slice(7))).toEqual(bar.map(([ns, d]) => [ns.map((n) => n + 5), d]));
  expect(notes(page(25, 13, 1).audio[0].events)).toEqual(bar.map(([ns, d]) => [ns.slice(0, 1), d]));
});

it('P26. Большая доля 6/8, четыре такта чтения и обе партии финала совпадают с отдельными фразами', () => {
  const { bpm, events } = chapter(26, 16).audio[0];
  expect(bpm).toBe(60);
  expect(events.filter(([, , velocity]) => velocity! > 1).map(([[p]]) => p)).toEqual([45, 52]);
  expect((duration(events) * 30) / bpm).toBe(3);
  const reading = chapter(26, 17).sheets;
  const full = reading[3].audio[0].events;
  expect(notes(full.slice(0, -2))).toEqual(notes(reading.slice(0, 3).flatMap((s) => s.audio[0].events)));
  expect(duration(full)).toBe(24);
  const {
    audio: [final],
    sheets,
  } = chapter(26, 19);
  for (const part of ['events', 'second'] as const) {
    expect(final[part]).toEqual(sheets.slice(0, 2).flatMap((s) => s.audio[0][part]!));
    expect(duration(final[part]!)).toBe(8 * 4);
    expect(final[part]!.at(-1)![1]).toBe(4);
  }
});

it('P27 и P29. В минорных формах и двух доминантах сохранены буквенные имена терций и септим', () => {
  const from = (figure: Figure) => {
    if (figure.kind !== 'grips') throw Error(figure.name);
    return Object.fromEntries(figure.chords.map((c) => [c.name, c.tones]));
  };
  expect(from(chapter(27, 6).figure)).toMatchObject({ Gm: 'G–D–G–B♭–D–G', Gm7: 'G–D–F–B♭–D–G' });
  expect(from(page(27, 10, 2).figure).Cm).toBe('C–G–C–E♭–G');
  const pair = page(29, 14, 3);
  expect(from(pair.figure)).toEqual({ F7: 'A–E♭', E7: 'G♯–D' });
  const [[a], [b]] = pair.audio[0].events;
  expect(b).toEqual(a.map((n) => n - 1));
});

it('P28. В 70 двухголосных схемах сверены обе партии по восьмым с учётом строя', () => {
  let count = 0;
  for (const { item, chapter: c } of spreads(28)) {
    const {
      figure: f,
      audio: [recording],
      title,
    } = item;
    if (f.kind !== 'table' || !/^\d\/[48]$/.test(f.cols[0])) continue;
    count++;
    const tuning = c === 16 ? dropD : c === 17 ? dadgad : standard;
    for (const [index, part] of [recording.events, recording.second!].entries()) {
      const steps = f.rows
        .filter((_, i) => i % 2 === index)
        .flatMap((row) => row.slice(1).join(' ').split(' '));
      const printed = steps.map((cell) =>
        cell === '–' ? cell : cell === '·' ? [] : cell.split('+').map((point) => address(point, tuning)),
      );
      const played = part.flatMap(([ns, d]) => [ns, ...Array(d - 1).fill(ns.length ? '–' : [])]);
      const repeating = item === chapter(28, 2);
      expect(played, title).toEqual(repeating ? [...printed, ...printed] : printed);
    }
  }
  expect(count).toBe(70);
});

it('P28. «Последний трамвай» содержит 26 тактов, 65 басовых атак и длится 97,5 секунды', () => {
  const [a, b, final] = chapters(28)
    .slice(-3)
    .map((u) => u.audio[0]);
  const coda = page(28, 23, 1).audio[0];
  for (const part of ['events', 'second'] as const) {
    expect(final[part]).toEqual([a, b, a, coda].flatMap((section) => section[part]!));
    expect(duration(final[part]!)).toBe(26 * 8);
    expect((duration(final[part]!) * 30) / final.bpm).toBe(97.5);
  }
  expect(final.events.filter(([ns]) => ns.length)).toHaveLength(65);
});

it('P30. Ранняя квинта заменяет вторую ми, начало баса и общая длина не меняются', () => {
  const clip = page(30, 12, 3).audio[0];
  expect(notes(clip.events)).toEqual([
    [[40], 1],
    [[40], 1],
    [[43, 50], 2],
    [[], 2],
    [[40], 1],
    [[43, 50], 3],
  ]);
  expect(notes(clip.second!)).toEqual([
    [[40], 2],
    [[43], 2],
    [[], 2],
    [[40], 2],
    [[43], 2],
  ]);
});

it('P31 и P35. В Drop D все три нижние струны образуют квинту с октавой на одном ладу', () => {
  const study = chapter(31, 11);
  const forms = table(study.figure).map(([fret]) => [6, 5, 4].map((s) => pitch(s, Number(fret), dropD)));
  expect(forms.map(([x, y, z]) => [y - x, z - x])).toEqual([
    [7, 12],
    [7, 12],
    [7, 12],
  ]);
  expect(study.audio[0].events.map(([ns]) => ns)).toEqual(forms);
  expect(page(35, 16, 3).audio[0].events.map(([ns]) => ns)).toEqual([forms[2], [], forms[0], [38], [38]]);
  expect(notes(page(35, 15, 1).audio[0].events)).toEqual(notes(page(35, 16, 1).audio[0].events));
});

it('P32. Смещение аккордов на шестнадцатую не сдвигает бас. В первой части 19 глухих ударов', () => {
  const {
    audio: [a],
    sheets,
  } = chapter(32, 14);
  const b = sheets[2].audio[0];
  const positions = (events: Tone[]) => events.flatMap(([ns], i) => (ns.length ? [i + 1] : []));
  expect(positions(a.events)).toEqual([1, 7, 9, 15]);
  expect(positions(b.events)).toEqual([2, 7, 10, 15]);
  expect(notes(b.second!)).toEqual(a.second!.map(([ns, d]) => [ns.map((n) => n + 2), d]));
  const clicks = table(sheets[0].figure).reduce((sum, [bars, hits]) => {
    const [first, last = first] = bars.split('–').map(Number);
    return sum + (last - first + 1) * (hits === 'Тишина' ? 0 : hits.split(',').length);
  }, 0);
  expect(clicks).toBe(19);
});

it('P33. Все 78 таблиц фраз совпадают с мелодией по строю и ритму, с гармонией по длительности', () => {
  let count = 0;
  for (const { item } of spreads(33)) {
    const {
      figure: f,
      audio: [track],
      title,
    } = item;
    if (f.kind !== 'table' || f.cols[2] !== 'Струна/лад') continue;
    count++;
    const expected = f.rows.flatMap(([, names, points, times], index) => {
      const symbols = names.split(' ');
      const positions = points.split(' ');
      const lengths = times.split(' ').map(Number);
      expect(positions, title).toHaveLength(symbols.length);
      expect(lengths, title).toHaveLength(symbols.length);
      expect(track.second![index][1], title).toBe(lengths.reduce((a, b) => a + b, 0));
      return positions.map((point, k) => {
        if (point === '–') {
          expect(symbols[k], title).toBe('–');
          return [[], lengths[k]];
        }
        const key = address(point);
        expect(key % 12, title).toBe(value(symbols[k]));
        return [[key], lengths[k]];
      });
    });
    expect(notes(track.events), title).toEqual(expected);
    expect(track.second, title).toHaveLength(f.rows.length);
  }
  expect(count).toBe(78);
});

it('P33. Восемнадцать учебных аппликатур согласованы с указанными в разборах струнами', () => {
  const first = (c: number, s = 0) =>
    table((s ? page(33, c, s) : chapter(33, c)).figure)
      .map((row) => row[2])
      .join(' ');
  // Pitch equality alone cannot detect a move onto another string.
  for (const [c, s, expected] of [
    [3, 0, '3/4 3/5 3/3 3/2'],
    [3, 1, '3/2 2/1 3/2 2/2'],
    [8, 1, '– 2/5 2/6 – 2/8 2/6'],
    [9, 1, '4/3 3/2 3/3 3/4'],
    [9, 2, '2/5 2/5 2/4 2/3'],
    [9, 3, '3/2 3/3 3/4 3/2 – 3/4'],
    [10, 1, '2/3 2/6 2/5 2/6 2/3 2/5'],
    [10, 2, '3/2 2/4 2/2 2/3'],
    [12, 1, '2/8 2/6 2/5 2/8 2/6 2/5'],
    [12, 2, '2/5 2/7 2/8 2/8 2/7 2/5'],
    [14, 1, '1/0 2/1 2/3 1/0 2/2 2/3'],
    [14, 2, '4/7 3/5 2/7 2/8 2/6 2/5'],
    [14, 3, '3/0 2/0 2/0 3/2 3/1 3/2'],
    [15, 2, '3/2 3/1 3/2'],
    [18, 2, '1/10 1/7 1/4 2/6 2/5'],
    [20, 1, '3/5 2/4 2/3 2/6 2/4 3/2'],
    [22, 0, '– 3/2 3/5 2/3 3/4 2/3 1/1 2/5 –'],
    [22, 3, '– 3/2 3/5 2/3 3/4 2/3 – 2/5 –'],
  ] as const)
    expect(first(c, s), c + '.' + s).toBe(expected);
});

it('P33. До-бемоль и фа-бемоль сохраняют нужный регистр при тритоновой замене', () => {
  const unit = chapter(33, 17);
  expect(table(unit.figure)[2].slice(0, 3)).toEqual(['D♭7', 'C♭ F', '3/4 2/6']);
  expect(unit.audio[0].events.slice(0, 3)).toEqual(unit.audio[0].events.slice(3));
  expect(unit.audio[0].events[3][0]).toEqual([59]);
  const other = page(33, 17, 4);
  expect(table(other.figure)[1].slice(0, 3)).toEqual(['G♭7', 'B♭ F♭', '3/3 2/5']);
  expect(other.audio[0].events[3][0]).toEqual([64]);
});

it('P34. Соль-диез и ре вступают вместе. В этюде карта и четыре фрагмента дают одинаковые восемь басов', () => {
  const pair = page(34, 4, 2).audio[0];
  expect(notes(pair.events)).toEqual([
    [[62], 6],
    [[60], 2],
  ]);
  expect(notes(pair.second!)).toEqual([
    [[40, 56], 4],
    [[45, 57], 4],
  ]);
  const {
    audio: [outline],
    sheets,
  } = chapter(34, 17);
  const excerpts = sheets.map((s) => s.audio[0]);
  expect(outline.bpm).toBe(76);
  expect(excerpts.map((c) => c.bpm)).toEqual([66, 66, 66, 66]);
  expect(excerpts.flatMap((c) => c.second!)).toEqual(outline.events);
  expect(excerpts.map((c) => duration(c.events))).toEqual([16, 16, 16, 16]);
  expect(excerpts[1].events.at(-1)!.slice(0, 2)).toEqual([[64], 4]);
  expect(excerpts[3].events.at(-1)!.slice(0, 2)).toEqual([[57], 4]);
});

it('P35. В 68 ритмических схемах сверены паузы, продления, лады и все позиции опор', () => {
  let count = 0;
  for (const { item, chapter: c } of spreads(35)) {
    const {
      figure: f,
      audio: [track],
      title,
    } = item;
    if (f.kind !== 'table' || f.cols[2] !== '6-я струна') continue;
    count++;
    const step = f.cols[1] === 'Шестнадцатые' ? 0.5 : 1;
    const expected: (number | string)[] = [],
      signals: boolean[] = [];
    let current = '',
      elapsed = 0,
      required = 0;
    for (const [bar, range, frets, pulses] of f.rows) {
      if (current !== bar) {
        expect(elapsed, title).toBe(required);
        elapsed = 0;
        current = bar;
        const [n, d] = bar.split(' · ').at(-1)!.split('/').map(Number);
        required = (8 * n) / d / step;
      }
      const [first, last = first] = range.split('–').map(Number);
      expect(first, title).toBe(elapsed + 1);
      const marks = pulses && pulses !== '–' ? pulses.split(' ').map(Number) : [];
      for (const fret of frets.split(' ')) {
        elapsed++;
        expected.push(
          ['–', 'x', '='].includes(fret) ? fret : pitch(6, Number(fret), c >= 16 ? dropD : standard),
        );
        signals.push(marks.includes(elapsed));
      }
      expect(elapsed, title).toBe(last);
    }
    expect(elapsed, title).toBe(required);
    const actual = track.events.flatMap(([ns, d, velocity]) => [
      velocity === -1 ? 'x' : (ns[0] ?? '–'),
      ...Array(d / step - 1).fill('='),
    ]);
    expect(actual, title).toEqual(expected);
    expect(
      (track.second ?? []).map(([ns]) => !!ns.length),
      title,
    ).toEqual(f.cols.length === 4 ? signals : []);
  }
  expect(count).toBe(68);
});

it('P35. В «Затворе» часть Б начинается на шаге 29, последняя квинта снята на шаге 55', () => {
  const {
    audio: [map],
    sheets,
  } = chapter(35, 20);
  const parts = sheets.map((s) => s.audio[0]);
  expect(parts.map((c) => duration(c.events))).toEqual([15, 13, 16, 12]);
  expect(parts.map((c) => c.bpm)).toEqual([72, 72, 72, 72]);
  expect(map.events.map(([, d]) => d)).toEqual([8, 7, 5, 8, 7, 9, 5, 7]);
  expect(parts[2].events.filter(([ns]) => ns.length)).toHaveLength(15);
  const body = parts.flatMap((c) => c.events);
  expect(duration(body.slice(0, -1)) + 1).toBe(55);
  expect(notes(body.slice(-2))).toEqual([
    [[38, 45, 50], 5],
    [[], 2],
  ]);
  const extra = chapter(35, 21).audio[0];
  expect(extra.bpm).toBe(72);
  expect(((duration(body) + duration(extra.events)) * 30) / 72).toBe(35);
});

it('P36. Смена плотности в вопросе на слух и в основной фразе приходится на разные доли', () => {
  const unit = chapter(36, 5);
  expect(unit.audio[0].events.findIndex(([, d]) => d === 0.5)).toBe(4);
  expect(unit.tasks[1].ear!.events.findIndex(([, d]) => d === 0.5)).toBe(2);
  expect(unit.tasks[1].correct).toBe('На второй');
  const parts = chapter(36, 18).sheets.map((s) => s.audio[0]);
  expect(parts.map((c) => c.bpm)).toEqual([60, 60, 60, 60]);
  expect(parts.map((c) => duration(c.events))).toEqual([16, 16, 16, 16]);
  expect(parts[0].events.slice(0, 8)).toEqual(parts[3].events.slice(0, 8));
  expect(notes(parts[0].events.slice(-2))).toEqual([
    [[60], 2],
    [[], 2],
  ]);
  expect(notes(parts[3].events.slice(-1))).toEqual([[[60], 4]]);
});
