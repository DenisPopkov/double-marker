import { expect, it } from 'vitest';
import { workById } from '../server/press';
import { paginate } from '../server/press/pagination';
import { midi } from '../server/press/books/ensemble';
import { value } from '../server/press/books/author';
import { dadgad, dropD, fingering, note, pitch, standard, tones, type Clip } from '../src/academy/model';

const chapters = (n: number) => workById('p' + String(n).padStart(2, '0'))!.units;
const pages = (n: number) => chapters(n).flatMap((u) => u.sheets);
const duration = (clip: Clip) => clip.events.reduce((total, [, d]) => total + d, 0);

it('P01–P02. Один и тот же регистр и два разных ритма не смешиваются', () => {
  const [, unison, octave] = chapters(1);
  expect(unison.tasks[1].ear!.events.map(([p]) => p)).toEqual([[50], [50]]);
  expect(unison.tasks[1].correct).toBe('Высота совпадает');
  expect(octave.tasks[1].ear!.events.map(([p]) => p)).toEqual([[45], [45], [57]]);
  const attacks = [1, 3].map((i) => {
    let tick = 1;
    const clip = chapters(2)[i].audio[0];
    expect(duration(clip)).toBe(8);
    return clip.events.map(([[p], d]) => {
      const hit = [p, tick];
      tick += d;
      return hit;
    });
  });
  expect(attacks).toEqual([
    [
      [59, 1],
      [60, 3],
      [62, 4],
      [64, 5],
    ],
    [
      [59, 1],
      [60, 2],
      [62, 3],
      [64, 5],
    ],
  ]);
});

it('P03. В восьми переносах аккорды сохраняют ступень, наклонение и две доли', () => {
  const rows = pages(3).filter((s) => s.audio.length === 3);
  expect(rows).toHaveLength(8);
  for (const s of rows) {
    const tab = s.figure;
    if (tab.kind !== 'table') throw Error(s.title);
    for (const [i, clip] of s.audio.entries()) {
      const key = value(tab.rows[1 + 2 * i][0]);
      expect(duration(clip)).toBe(16);
      for (const [j, [p, d]] of clip.events.entries()) {
        const symbol = tab.rows[0][j + 1];
        const step = ['I', 'ii', 'iii', 'IV', 'V', 'vi'].indexOf(symbol);
        const bass = (key + [0, 2, 4, 5, 7, 9][step]) % 12;
        const third = symbol === symbol.toLowerCase() ? 3 : 4;
        expect([p.map((x) => x % 12), d], s.title).toEqual([[bass, (bass + third) % 12, (bass + 7) % 12], 4]);
      }
    }
  }
});

it('P04. На всех картах совпадают номер интервала, написание верхней ноты, лад и звук', () => {
  const cards = pages(4).filter((s) => s.second);
  expect(cards).toHaveLength(20);
  for (const s of cards) {
    const { figure, second } = s;
    if (figure.kind !== 'map' || second?.kind !== 'table') throw Error(s.title);
    const [bass, ...top] = figure.points.map(([string, fret]) => pitch(string, fret));
    for (const [i, [name, steps]] of second.rows.entries()) {
      const semitones = Number(steps);
      const degree = [1, 2, 2, 3, 3, 4, bass === 59 ? 5 : 4, 5, 6, 6, 7, 7, 8, 9, 9, 10, 10][semitones];
      const letters = 'CDEFGAB';
      const letter = letters[(letters.indexOf(note(bass)[0]) + degree - 1) % 7];
      expect(name[0], s.title).toBe(letter);
      expect(value(name.slice(0, -1)), s.title).toBe(top[i] % 12);
      expect(top[i] - bass).toBe(semitones);
      expect(s.audio[i].events.at(-1)![0]).toEqual([bass, top[i]]);
    }
  }
});

it('P05. Все 100 ответов и записей совпадают с диапазоном струн в заданном строе', () => {
  for (const [section, u] of chapters(5).entries()) {
    const sheet = u.sheets[0],
      table = sheet.figure;
    if (table.kind !== 'table') throw Error(sheet.title);
    const answers = sheet.answer.split('.')[0].split(' · ');
    expect(answers).toHaveLength(10);
    for (const [j, [number, source, task]] of table.rows.entries()) {
      const target = sheet.audio[0].events[j][0][0];
      const [string, fret] = source.split(' · ')[0].split('/').map(Number);
      const toString = Number(task.at(-1));
      const [id, answer] = answers[j].split(' — ');
      expect(id).toBe(number);
      if ([0, 1, 4, 9].includes(section)) {
        const change = section === 4 ? 0 : task.includes('вниз') ? -12 : 12;
        expect(target).toBe(pitch(string, fret) + change);
        expect(answer).toBe(toString + '/' + (target - pitch(toString, 0)));
      } else if ([2, 3, 8].includes(section)) {
        const tuning = section === 2 ? dropD : section === 3 ? dadgad : standard;
        expect(target).toBe(pitch(string, fret, section === 8 ? dropD : standard));
        const next = target - pitch(string, 0, tuning);
        expect(answer).toBe(next < 0 ? 'нет' : String(next));
      } else if (section === 5) {
        expect(target).toBe(pitch(string, fret));
        expect(answer).toBe(note(target));
      } else {
        expect(source).toBe(note(target));
        const all = standard.flatMap((open, k) => {
          const d = target - open;
          return d >= (section === 6 ? 5 : 0) && d <= (section === 6 ? 8 : 12) ? [6 - k + '/' + d] : [];
        });
        expect(answer).toBe(all.join(' или ') || 'нет');
      }
    }
  }
});

it('P06. Двенадцать трёхтактов сверены с отдельными партиями и движениями каждой струны', () => {
  const rows = pages(6).filter((s) => s.audio.length === 4);
  expect(rows).toHaveLength(12);
  for (const s of rows) {
    const { figure, second, audio } = s;
    if (figure.kind !== 'grips' || second?.kind !== 'table') throw Error(s.title);
    const blocks = figure.chords.map((c) => tones(c.shape));
    expect(audio[0].events.map(([p]) => p)).toEqual(blocks);
    for (const [j, track] of audio.slice(1).entries())
      expect(track.events.map(([[p]]) => p)).toEqual(blocks.map((v) => v[j]));
    for (const [k, row] of second.rows.entries()) {
      const motion = blocks[k + 1].map((x, j) => x - blocks[k][j]);
      expect(row.slice(1).map(Number)).toEqual([...motion, motion.reduce((t, d) => t + Math.abs(d), 0)]);
    }
  }
});

it('P07. Все 24 ритмические схемы совпадают с обеими партиями и отдельной подсказкой', () => {
  const rows = pages(7);
  expect(rows).toHaveLength(24);
  for (const s of rows) {
    const { figure, audio } = s;
    if (figure.kind !== 'table') throw Error(s.title);
    const marks = (layer: string) =>
      figure.rows
        .filter(([name]) => name === layer)
        .flatMap((r) => r.slice(1))
        .join('');
    const step = duration(audio[0]) / marks('Низ').length;
    const notation = (events: Clip['events']) =>
      events
        .map(([ns, d, accent]) => {
          expect(d / step, s.title).toBeCloseTo(Math.round(d / step), 6);
          return (ns.length === 0 ? '·' : (accent ?? 0) > 1 ? '▲' : '●') + '—'.repeat(Math.round(d / step) - 1);
        })
        .join('');
    expect(notation(audio[0].events), s.title).toBe(marks('Низ'));
    expect(notation(audio[0].second!), s.title).toBe(marks('Верх'));
    expect(audio[1].events, s.title).toEqual(audio[0].second);
  }
});

it('P08. Аппликатуры двух фраз совпадают со звучащей мелодией по регистру', () => {
  const route = (items: string[]) =>
    items.slice(1).map((point) => {
      const [s, f] = point.split('/').map(Number);
      return pitch(s, f);
    });
  const chapters8 = chapters(8);
  const pairs = [
    ...chapters8.slice(4, 9),
    ...chapters8.slice(2, 9).map((u) => u.sheets[0]),
    ...chapters8.slice(9, 14).map((u) => u.sheets[1]),
    ...chapters8.slice(14).flatMap((u) => u.sheets),
  ];
  expect(pairs).toHaveLength(24);
  for (const { title, figure, audio } of pairs) {
    if (figure.kind !== 'table') throw Error(title);
    const routes = figure.rows.filter((r) => r.slice(1).every((x) => /^[1-6]\/\d+$/.test(x)));
    expect(routes, title).toHaveLength(2);
    for (const [j, row] of routes.entries())
      expect(route(row), title).toEqual(audio[j].second!.map(([[n]]) => n));
  }
});

it('P09. На десяти парах CAGED общими названы только совпадающие струны и лады', () => {
  const pairs = pages(9).filter((s) => s.figure.kind === 'grips');
  expect(new Set(pairs.map((s) => s.ask)).size).toBe(10);
  for (const { title, figure, second, audio } of pairs) {
    if (figure.kind !== 'grips' || second?.kind !== 'map') throw Error(title);
    const [a, b] = figure.chords.map((c) => fingering(c.shape).map(Number));
    const common = a.flatMap((f, i) => (f >= 0 && f === b[i] ? [[6 - i, f]] : []));
    expect(second.points, title).toEqual(common);
    expect(
      audio.at(-1)!.events.map(([[n]]) => n),
      title,
    ).toEqual(common.map(([s, f]) => pitch(s, f)));
  }
});

it('P10. Состав и длительности всех 16 пар последовательностей совпадают с таблицами', () => {
  for (const { sheets } of chapters(10)) {
    const { title, figure, audio } = sheets[1];
    if (figure.kind !== 'table') throw Error(title);
    for (const [j, c] of audio.entries()) {
      expect(duration(c)).toBe(16);
      for (const [k, row] of figure.rows.entries()) {
        const expected = row[2 + 2 * j]
          .split(' ')
          .map(value)
          .sort((a, b) => a - b);
        expect(
          c.second![k][0].map((n) => n % 12).sort((a, b) => a - b),
          title,
        ).toEqual(expected);
        const name = row[1 + 2 * j];
        expect(c.events[k][0][0] % 12, title).toBe(value(name.match(/(?:^|\/)([A-G][♯♭]?)(?:m|dim|7)?$/)![1]));
      }
    }
  }
});

it('P11. Все позиции каподастра и девять вокальных диапазонов проверены по фактической высоте', () => {
  const trials = pages(11).filter((s) => s.section === 'Проба по диапазону');
  expect(trials).toHaveLength(9);
  for (const { title, figure, audio } of trials) {
    if (figure.kind !== 'table') throw Error(title);
    const [lo, hi] = figure.name.split('разрешены ')[1].split(' – ').map(midi);
    const before = figure.rows[0].slice(1).map(midi);
    const min = lo - Math.min(...before),
      max = hi - Math.max(...before);
    expect(
      audio[0].events.map(([[n]]) => n),
      title,
    ).toEqual(before);
    expect(audio.length).toBe(1 + Math.max(0, max - min + 1));
    for (const [j, c] of audio.slice(1).entries()) {
      expect(c.events.map(([[n]]) => n)).toEqual(before.map((n) => n + min + j));
    }
    const variant = figure.rows[figure.rows.length - 2].slice(1).map(midi);
    const shift = variant[0] - before[0];
    expect(variant).toEqual(before.map((n) => n + shift));
    expect(figure.rows.at(-1)!.slice(1)).toEqual(
      variant.map((n) => (n < lo ? 'ниже' : n > hi ? 'выше' : 'да')),
    );
  }
  for (const { sheets } of chapters(11)) {
    const { title, figure, audio } = sheets[0];
    if (figure.kind !== 'table') throw Error(title);
    const delta = Number(figure.name.split(' ').at(-1));
    for (const [i, [, , shape, fretted]] of figure.rows.entries()) {
      const transposed = tones(shape).map((n) => n + delta);
      expect(tones(fretted), title).toEqual(transposed);
      expect(audio[0].events[i][0]).toEqual(tones(shape));
      expect(audio[1].events[i][0]).toEqual(transposed);
      expect(audio[2].events[i][0]).toEqual([transposed[0]]);
    }
  }
});

it('P12. Восемь обратных ходов, девять дуэтов и девять переборов согласованы со схемой', () => {
  for (const s of pages(12).slice(0, 8)) {
    const { figure, audio } = s;
    if (figure.kind !== 'grips') throw Error(s.title);
    const [a, b] = figure.chords.map((c) => fingering(c.shape));
    const moved = a.flatMap((f, i) => (f === b[i] ? [] : [i]));
    expect(moved).toHaveLength(1);
    const j = moved[0];
    const pair = [b, a].map((x) => pitch(6 - j, Number(x[j])));
    expect(audio[1].events.map(([[n]]) => n)).toEqual(pair);
    expect(s.answer).toContain(pair.map((n) => note(n)).join(' → '));
    expect(s.answer).toContain('бас ' + note(tones(figure.chords[0].shape)[0]));
  }
  for (const {
    sheets: [duet, pattern],
  } of chapters(12).slice(9)) {
    if (duet.figure.kind !== 'table' || pattern.figure.kind !== 'table') throw Error(duet.title);
    const [bass, low, lowFrets, high, highFrets] = duet.figure.rows;
    for (let i = 1; i <= 3; i++) {
      const notes = [pitch(4, Number(lowFrets[i])), pitch(2, Number(highFrets[i]))];
      expect(notes).toEqual([midi(low[i]), midi(high[i])]);
      expect(duet.audio[0].events[i - 1][0]).toEqual([midi(bass[i])]);
      expect(duet.audio[0].second![i - 1][0]).toEqual(notes);
      expect(duet.audio.slice(1).map((c) => c.events[i - 1][0][0])).toEqual(notes);
    }
    const [strings, frets, names] = pattern.figure.rows;
    const points = strings.slice(1).map((v, j) => pitch(Number(v), Number(frets[j + 1])));
    expect(points).toEqual(names.slice(1).map(midi));
    expect(pattern.audio[0].events.map(([[n]]) => n)).toEqual(points);
  }
});

it('P13. В семи ладах и переносах высоты, лады, различия и начало F♯ совпадают с записью', () => {
  for (const u of chapters(13).slice(2, 9)) {
    for (const { title, figure, audio } of [u, u.sheets[1]]) {
      if (figure.kind !== 'table') throw Error(title);
      const [, line, strings, frets] = figure.rows;
      const ns = line.slice(1).map(midi);
      expect(
        strings.slice(1).map((s, j) => pitch(Number(s), Number(frets[j + 1]))),
        title,
      ).toEqual(ns);
      expect(audio[0].second!.map(([[n]]) => n)).toEqual(ns);
      expect(audio[1].events.map(([[n]]) => n)).toEqual(ns);
    }
    const { figure, audio } = u.sheets[0];
    if (figure.kind !== 'table') throw Error(u.title);
    const [a, b] = audio.map((c) => c.second!.map(([[n]]) => n));
    expect(figure.rows.slice(0, 2).map((r) => r.slice(1).map(midi))).toEqual([a, b]);
    expect(figure.rows[2].slice(1).map(Number)).toEqual(a.map((n, i) => b[i] - n));
  }
  const fSharp = chapters(13)[13];
  expect(
    fSharp.audio.map((c) => {
      let tick = 0;
      return c.second!.flatMap(([[n], d]) => {
        const start = tick;
        tick += d;
        return n === 66 ? [[start % 8, d]] : [];
      });
    }),
  ).toEqual([
    [[2, 1]],
    [
      [2, 4],
      [2, 4],
    ],
  ]);
  if (fSharp.figure.kind !== 'table') throw Error(fSharp.title);
  expect(fSharp.figure.rows[2].slice(1)).toEqual(['Начало доли 2', 'Доли 2 и 3']);
});

it('P14. Шесть ритмов и полный блюз совпадают с отдельными тактами, струнами и длительностями', () => {
  const book = chapters(14);
  const rhythm = book.slice(4, 8).flatMap((u) => u.sheets);
  const bars = book.slice(8).flatMap((u) => u.sheets);
  expect(rhythm).toHaveLength(6);
  expect(bars).toHaveLength(12);
  const [full, backing] = book.at(-1)!.audio;
  expect(full.events).toEqual(backing.events);
  expect(bars.flatMap((s) => s.audio[0].second)).toEqual(full.second);
  expect(bars.flatMap((s) => s.audio[2].events)).toEqual(full.events);
  for (const { title, figure, audio } of [...rhythm, ...bars]) {
    if (figure.kind !== 'table') throw Error(title);
    const isBar = figure.cols[0] === 'Вход';
    let tick = 0;
    const expected = figure.rows.map(([time, n, a, b]) => {
      const [location, d] = isBar ? [a, b] : [b, a];
      const count = isBar ? 1 + Math.floor(tick / 2) + (tick % 2 ? ' и' : '') : String(1 + tick);
      expect(time, title).toBe(count);
      tick += Number(d);
      if (n === 'Пауза') return [[], Number(d)];
      const [s, f] = location.split('/').map(Number);
      expect(pitch(s, f), title).toBe(midi(n));
      return [[midi(n)], Number(d)];
    });
    expect(tick).toBe(8);
    expect(audio[isBar ? 1 : 0].events).toEqual(expected);
    expect(audio[isBar ? 0 : 1].second).toEqual(expected);
  }
  expect(bars[2].figure).toMatchObject({ kind: 'table' });
  for (const [i, strings] of [
    [2, [3, 3, 3, 2, 2]],
    [7, [2, 2, 2, 3]],
  ] as const) {
    const fig = bars[i].figure;
    if (fig.kind !== 'table') throw Error(bars[i].title);
    expect(fig.rows.filter((r) => r[1] !== 'Пауза').map((r) => Number(r[2][0]))).toEqual(strings);
  }
});

it('P15. Проверены 10 диктантов, 12 пар гармоний и 12 пар соло с фонограммами', () => {
  let dictations = 0,
    harmonies = 0,
    solos = 0;
  for (const { title, section, figure, audio } of pages(15)) {
    if (figure.kind !== 'table') throw Error(title);
    if (section.startsWith('Слуховая запись')) {
      dictations++;
      const [starts, notes, a, b] = figure.rows;
      let tick = 1;
      const line = audio[0].events.flatMap(([p, d]) => {
        const start = tick;
        tick += d;
        return p.length ? [[start, p[0]]] : [];
      });
      expect(starts.slice(1).map(Number)).toEqual(line.map(([t]) => t));
      expect(notes.slice(1).map(midi)).toEqual(line.map(([, n]) => n));
      expect(a.slice(1)).not.toEqual(b.slice(1));
      for (const r of [a, b])
        expect(
          r.slice(1).map((point) => {
            const [s, f] = point.split('/').map(Number);
            return pitch(s, f);
          }),
        ).toEqual(line.map(([, n]) => n));
      expect(audio[0].events).toEqual(audio[1].events);
      expect(audio[1].events).toEqual(audio[2].events);
    } else if (section === 'Сопоставление гармоний') {
      harmonies++;
      for (const [j, c] of audio.entries()) {
        expect(c.events.map(([[n]]) => n)).toEqual(figure.rows.map((r) => midi(r[j + 3])));
        expect(c.events.every(([, d]) => d === 4)).toBe(true);
      }
      if (title === 'Одинаковая C снизу') {
        expect(audio[0].second![1][0]).toEqual([53, 57, 60]);
        expect(audio[1].second![1][0]).toEqual([57, 60, 64]);
      }
    } else if (section === 'Солист · сравнение дублей') {
      solos++;
      for (const [j, c] of audio.slice(0, 2).entries()) {
        expect(
          c.events.map(([p, d]) => [p, d]),
          title,
        ).toEqual(audio[2].events);
        expect(c.second!.map(([[n]]) => n)).toEqual(figure.rows[1 + j].slice(1).map(midi));
      }
    }
  }
  expect([dictations, harmonies, solos]).toEqual([10, 12, 12]);
});

it('P16. Различаются голосоведение в ансамбле и регистры гитарных форм', () => {
  for (const [i, u] of chapters(16).entries()) {
    const { figure, audio, sheets } = u;
    if (figure.kind !== 'table') throw Error(u.title);
    for (const [j, row] of figure.rows.entries()) {
      expect(audio[0].events[j][0]).toEqual([midi(row[2])]);
      expect(audio[0].second![j][0]).toEqual(row[3].split(' ').map(midi));
    }
    const [mel, grips] = sheets;
    if (mel.figure.kind !== 'table' || grips.figure.kind !== 'grips') throw Error(u.title);
    for (const c of mel.audio)
      expect(c.second!.map(([[n]]) => n)).toEqual(mel.figure.rows[0].slice(1).map(midi));
    const pair = grips.figure.chords.map((c) => tones(c.shape));
    expect(grips.audio.at(-1)!.events.map(([ns]) => ns)).toEqual(pair);
    if (i === 12) expect(pair[0]).toEqual(pair[1]);
  }
  expect(chapters(16)[18].audio.map((c) => c.events.slice(0, 3).map(([[n], d]) => [n, d]))).toEqual([
    [
      [48, 4],
      [40, 4],
      [41, 4],
    ],
    [
      [48, 6],
      [40, 2],
      [41, 4],
    ],
  ]);
});

it('P17. Все партитуры трио согласованы с 24 парами схем, соло и финалами', () => {
  const book = chapters(17);
  for (const {
    title,
    figure,
    audio,
    sheets: [duo, solo],
  } of book) {
    if (figure.kind !== 'table' || duo.figure.kind !== 'grips' || solo.figure.kind !== 'table')
      throw Error(title);
    for (const [j, [, bass, pair, lead]] of figure.rows.entries()) {
      const guitar = pair.split(' ').map(midi);
      expect(audio[0].events[j][0]).toEqual([midi(bass), ...guitar]);
      expect(audio[0].second![j][0]).toEqual(lead === '·' ? [] : [midi(lead)]);
      expect(audio[1].events[j][0]).toEqual([midi(bass)]);
      expect(audio[1].second![j][0]).toEqual(guitar);
    }
    for (const [j, c] of duo.figure.chords.entries()) {
      const pair = tones(c.shape);
      expect(duo.audio[1].second![j][0]).toEqual(pair);
      expect(duo.audio[0].events[j][0]).toEqual([pair[0]]);
      expect(duo.audio[0].second![j][0]).toEqual([pair[1]]);
    }
    const [names, points] = solo.figure.rows;
    const melody = names.slice(1).map((x, i) => {
      if (x === '·') {
        expect(points[i + 1]).toBe('—');
        return [];
      }
      const [s, f] = points[i + 1].split('/').map(Number);
      expect(pitch(s, f)).toBe(midi(x));
      return [midi(x)];
    });
    expect(
      solo.audio[0].second!.map(([ns]) => ns),
      title,
    ).toEqual(melody);
    expect(
      solo.audio[1].events.map(([ns]) => ns),
      title,
    ).toEqual(melody);
  }
  const [loop, ending] = book[23].sheets.slice(2);
  expect(loop.audio.map(duration)).toEqual([64, 64]);
  expect(ending.audio.map(duration)).toEqual([72, 72]);
  expect(ending.audio[0].second!.slice(-3).map(([ns]) => ns)).toEqual([[68], [67], []]);
});

it('P18. В 22 дуэтах длительности, паузы и координаты согласованы в обоих темпах', () => {
  const book = chapters(18);
  for (const [i, u] of book.entries()) {
    const { figure, second, audio } = u.sheets[0];
    if (figure.kind !== 'table' || second?.kind !== 'table') throw Error(u.title);
    for (const [j, row] of figure.rows.entries()) {
      const step = i === 5 ? 1 : 2;
      const attacks: [number[], number][] = [];
      for (const [k, cell] of row.slice(1).entries()) {
        const point = second.rows[j][k + 1];
        if (cell === '–' || cell === '·') {
          expect(point).toBe(cell);
          if (cell === '–') attacks.at(-1)![1] += step;
          else attacks.push([[], step]);
        } else {
          const [s, f] = point.split('/').map(Number);
          expect(pitch(s, f)).toBe(midi(cell));
          attacks.push([[midi(cell)], step]);
        }
      }
      for (const c of audio) expect(j === 0 ? c.events : c.second, u.title).toEqual(attacks);
    }
  }
  const [full, short] = book.slice(20).map((u) => u.audio[0]);
  expect([duration(full), duration(short)]).toEqual([128, 96]);
  expect(short.events).toEqual([...full.events.slice(0, 4), ...full.events.slice(8)]);
  expect(short.second).toEqual([...full.second!.slice(0, 16), ...full.second!.slice(32)]);
});

it('P19. У каждого из 17 риффов проверены акценты, паузы, ноты партнёра и басовый вариант', () => {
  const book = chapters(19);
  for (const [
    i,
    {
      sheets: [solo, duo],
    },
  ] of book.entries()) {
    if (solo.figure.kind !== 'table' || duo.figure.kind !== 'table') throw Error(solo.title);
    for (const [rows, clips] of [
      [solo.figure.rows, solo.audio],
      [[duo.figure.rows[0]], duo.audio],
    ] as const) {
      for (const [j, row] of rows.entries()) {
        const actual = clips[j].events.flatMap(([ns, d, v]) => {
          const key = ns.length ? note(ns[0])[0] : '·';
          const symbol = v === -1 ? 'x' : (v ?? 1) > 1 ? key : key.toLowerCase();
          return [symbol, ...Array(d - 1).fill('–')];
        });
        expect(actual, solo.title).toEqual(row.slice(1));
      }
    }
    const [, names, points] = duo.figure.rows;
    const line: [number[], number][] = [];
    for (const [j, cell] of names.slice(1).entries()) {
      const coord = points[j + 1];
      if (cell === '–') line.at(-1)![1]++;
      else if (cell === '·') line.push([[], 1]);
      else {
        const [s, f] = coord.split('/').map(Number);
        expect(pitch(s, f)).toBe(midi(cell));
        line.push([[midi(cell)], 1]);
      }
    }
    for (const c of duo.audio) expect(c.second).toEqual(line);
    expect(duo.audio[1].events.map(([ns]) => ns)).toEqual(
      duo.audio[0].events.map(([ns]) => ns.slice(0, i === 4 ? 2 : 1)),
    );
  }
  const transfer = book[1].sheets[0].audio;
  expect(transfer[2].events.map(([ns]) => ns)).toEqual(transfer[0].events.map(([ns]) => ns.map((p) => p + 5)));
  const finale = book[16].audio[0];
  expect(duration(finale)).toBe(64);
  expect(finale.events.filter(([ns]) => ns.length)).toHaveLength(12 + 25);
});

it('P20. Во всех 288 ответах целевая ступень соответствует струне, ладу, букве, октаве и записи', () => {
  const offsets = [4, 3, 7, 6, 8, 2, 5, 2, 9, 9, 10, 11, 0, 11, 10, 9, 5, 10, 11, 2, 1, 3, 9, 11];
  const degrees = [3, 3, 5, 5, 5, 2, 4, 9, 6, 6, 7, 7, 1, 7, 7, 7, 4, 7, 7, 9, 9, 9, 13, 7];
  const names = 'CDEFGAB';
  for (const unit of chapters(20).slice(4, 16)) {
    const root = unit.title.split(' · ')[0];
    expect(unit.sheets).toHaveLength(24);
    for (const [j, { title, figure, audio, ask, answer }] of unit.sheets.entries()) {
      if (figure.kind !== 'grips') throw Error(title);
      const variant = ask.match(/\s([АБВ])[,.?!\s]/)?.[1];
      if (!variant) throw Error(ask);
      const idx = 'АБВ'.indexOf(variant);
      const { shape } = figure.chords[idx];
      const target = (value(root) + offsets[j]) % 12;
      const spelled = names[(names.indexOf(root[0]) + degrees[j] - 1) % 7];
      const expected = fingering(shape).flatMap((f, i) => {
        if (f === 'x') return [];
        const n = pitch(6 - i, Number(f));
        return n % 12 === target ? [[6 - i, Number(f), n]] : [];
      });
      expect(expected.length, title).toBeGreaterThan(0);
      const keys = answer
        .split('.')[0]
        .split(' и ')
        .map((text) => {
          const [name, coord] = text.split(' на ');
          expect(name[0], title).toBe(spelled);
          const [s, f] = coord.split('/').map(Number);
          return [s, f, midi(name)];
        });
      expect(keys, title).toEqual(expected);
      for (const [i, c] of figure.chords.entries()) {
        const steps = tones(c.shape);
        expect(
          audio[i].events.slice(0, -1).map(([p]) => p),
          title,
        ).toEqual(steps.map((n) => [n]));
        expect(audio[i].events.at(-1)![0], title).toEqual(steps);
      }
    }
  }
});

it('P20. В заданиях обоих указателей страницы действительно содержат обещанные бас и мелодию', () => {
  const book = workById('p20')!;
  const leaves = paginate(book);
  for (const { sheets } of book.units.slice(16)) {
    expect(sheets).toHaveLength(12);
    for (const { ask, answer } of sheets) {
      const matched = answer.match(/^Стр\. (\d+) · ([x\d-]+)\. Бас (\S+), верх (\S+)\.$/);
      if (!matched) throw Error(answer);
      const [, page, shape, low, high] = matched;
      const sheet = leaves[Number(page) - 1].sheet!;
      if (sheet.figure.kind !== 'grips') throw Error(ask);
      expect(ask).toContain(sheet.title.split(' · ')[0]);
      expect(sheet.figure.chords.map((c) => c.shape)).toContain(shape);
      expect(midi(low)).toBe(Math.min(...tones(shape)));
      expect(midi(high)).toBe(Math.max(...tones(shape)));
    }
  }
});

it('P21. Для каждого из 90 дней проверены контрольные дубли, аппликатуры, диктанты и обе партии пьесы', () => {
  const book = chapters(21),
    days = pages(21).filter((s) => s.journal);
  expect(days).toHaveLength(90);
  const finale = book[12].audio[0],
    baseline = book[0].audio[1];
  for (const [i, { journal, figure: f, audio, title, blind }] of days.entries()) {
    const n = i + 1;
    expect(journal).toBe(n);
    if ([1, 30, 60, 90].includes(n)) expect(audio[1].events).toEqual(baseline.events);
    if (n >= 61 && n <= 70) expect(blind).toBe(true);
    if (n >= 87) {
      for (const c of audio.filter((c) => c.second)) {
        expect(c.events).toEqual(finale.events);
        expect(c.second).toEqual(finale.second);
        expect(duration(c)).toBe(32);
      }
    }
    if (f.kind === 'bar') {
      expect(
        audio[0].events.map(([p, d, v]) => [p, d, v === -1]),
        title,
      ).toEqual(f.beats.map(([s, l, d, mark]) => [s ? [pitch(s, l)] : [], d, mark === 'x']));
      expect(duration(audio[0])).toEqual(8);
    } else if (f.kind === 'map') {
      expect(audio[0].events.map(([[n]]) => n)).toEqual(f.points.map(([s, l]) => pitch(s, l)));
    } else if (f.kind === 'grips') {
      const chords = f.chords.map((c) => tones(c.shape));
      expect(audio[0].events.map(([p, d]) => [p, d])).toEqual(
        chords.flatMap((ns) => [...ns.map((p) => [[p], 1]), [[], 2]]),
      );
      const d = [37, 40, 56, 59].includes(n) ? 8 : n === 45 ? 2 : 4;
      expect(audio[1].events.map(([p, t]) => [p, t])).toEqual(chords.map((notes) => [notes, d]));
    } else if (f.kind === 'table' && n <= 70) {
      expect(audio[0].events.map(([[n]]) => n)).toEqual(f.rows[0].slice(1).map(midi));
      for (const [j, coord] of f.rows[1].slice(1).entries()) {
        const [s, l] = coord.split('/').map(Number);
        expect(pitch(s, l)).toBe(midi(f.rows[0][j + 1]));
      }
    } else if (f.kind === 'table' && n <= 86) {
      const step = n === 77 ? 1 : 2;
      for (const [j, row] of f.rows.entries()) {
        const events: [number[], number][] = [];
        for (const key of row.slice(1)) {
          if (key === '–') events.at(-1)![1] += step;
          else events.push([key === '·' ? [] : [midi(key)], step]);
        }
        expect(j === 0 ? audio[0].events : audio[0].second).toEqual(events);
      }
    } else if (n < 87) throw Error(title);
  }
  for (const [j, c] of book[9].audio.entries()) {
    expect(c.events.map(([[bass]]) => bass)).toEqual([48, 41, 45, 43]);
    if (j === 1) expect(c.second!.map(([[note]]) => note)).toEqual([64, 69, 69, 67]);
  }
  expect(days[88].audio.map((c) => c.bpm)).toEqual([52, 60]);
});

it('P22. Проверены атаки, длительности и жесты во всех 12 парах для слуховой редактуры', () => {
  const patterns = [
    ['0:2 1:2 3:2 1:2', '0:2 1:2 2:2 1:2'],
    ['1:2 x:2 ·:2 3:2', '1:2 ·:4 3:2'],
    ['1:4 3:4', '1:2 1:2 3:2 3:2'],
    ['0:2 1:2 3:2 1:2', '1:2 2:2 4:2 2:2'],
    ['0:1 1:1 3:2 ·:1 ·:1 1:2', '0:2 1:1 3:1 ·:1 ·:1 1:2'],
    ['0h1:4 1h3:4', '0:2 1:2 1:2 3:2'],
    ['5p3:4 3p1:4', '5p3:4 3p0:4'],
    ['1s5:4 5s3:4', '1S5:2 5:2 5S3:2 3:2'],
    ['7b9:4 7b8:4', '7b8:4 7b9:4'],
    ['5~:8', '5b7r5:8'],
    ['3:2 (3):2 1:2 (1):2', '3:4 1:4'],
    ['5:2 6h8:2 x:1 ·:1 10:2', '5:2 6:1 8:1 ·:1 x:1 10:2'],
  ];
  const book = chapters(22);
  for (const [
    i,
    {
      sheets: [plain, pair],
    },
  ] of book.entries()) {
    expect(pair.blind).toBe(true);
    if (plain.figure.kind !== 'bar') throw Error(plain.title);
    expect(plain.audio[0].events.map(([ns, d, v]) => [ns, d, v === -1])).toEqual(
      plain.figure.beats.map(([s, f, d, mark]) => [s ? [pitch(s, f)] : [], d, mark === 'x']),
    );
    for (const [j, c] of pair.audio.entries()) {
      const actual = c.events
        .map(([ns, d, v, , movement]) => {
          const f = ns[0] - 59;
          let sign = ns.length === 0 ? '·' : v === -1 ? 'x' : (v ?? 1) < 0.5 ? '(' + f + ')' : String(f);
          if (movement) {
            const mark = {
              hammer: 'h',
              pull: 'p',
              slide: 's',
              glide: 'S',
              vibrato: '~',
              bend: 'b',
              release: 'b',
            }[movement.kind];
            sign += mark;
            if (mark !== '~') sign += String(movement.to - 59);
            if (movement.kind === 'release') sign += 'r' + f;
          }
          return sign + ':' + d;
        })
        .join(' ');
      expect(actual, pair.title).toBe(patterns[i][j]);
      expect(duration(c)).toBe(8);
    }
  }
  expect(book[2].audio[0].events.map(([p, d]) => [p, d])).toEqual([
    [[60], 4],
    [[], 1],
    [[60], 2],
    [[60], 2],
  ]);
  const grid = book[11].figure;
  if (grid.kind !== 'table') throw Error(book[11].title);
  for (const [j, cell] of grid.rows[0].slice(1).entries()) {
    const other = grid.rows[1][j + 1];
    if (['–', '·', 'x'].includes(cell)) expect(other).toBe(cell);
    else expect(pitch(2, Number(cell.replace('h', '')))).toBe(pitch(3, Number(other.replace('h', ''))));
  }
});

it('P23. Обе позиции каждой пары, все короткие ответы и обе версии восьмитактовой миниатюры сверены с аудио', () => {
  const book = chapters(23);
  for (const {
    sheets: [pair, answer],
  } of book) {
    const f = pair.figure;
    if (f.kind !== 'table') throw Error(pair.title);
    const [split, together] = pair.audio;
    expect(f.rows).toHaveLength(4);
    for (const [i, row] of f.rows.entries()) {
      const [lo, hi] = row[1].split(' – ').map(midi);
      expect(hi - lo).toBe(Number(row[4]));
      for (const k of [2, 3]) {
        const strings = f.cols[k].split(' / ').map(Number);
        expect(row[k].split(' / ').map((fret, j) => pitch(strings[j], Number(fret)))).toEqual([lo, hi]);
      }
      const d = i < 2 ? 1 : 2;
      expect(split.events[i]).toEqual([[lo], d]);
      expect(split.second![i]).toEqual([[hi], d]);
      expect(together.events[i]).toEqual([[lo, hi], d]);
    }
    if (!answer) continue;
    const [demo, back] = answer.audio;
    const g = answer.figure;
    if (g.kind !== 'table') throw Error(answer.title);
    const expected: [number[], number][] = [];
    for (const token of g.rows.flatMap((row) => row.slice(1))) {
      if (token === '–') expected.at(-1)![1]++;
      else expected.push([token === '·' ? [] : token.split('/').map(midi), 1]);
    }
    expect(demo.second).toEqual(expected);
    expect(demo.events).toEqual(back.events);
    expect(back.second).toBeUndefined();
    expect(duration(back)).toBe(16);
  }
  expect(book[3].tasks[0].ear?.events.map(([ns]) => ns)).toEqual([
    [62, 71],
    [67, 71],
  ]);
  expect(book[4].audio[0].events.slice(0, 4)).toEqual(Array.from({ length: 4 }, () => [[], 1]));
  const [solo, duet] = book[7].audio;
  expect(duration(solo)).toBe(64);
  expect(solo.events).toEqual(duet.events);
  expect(duet.second!.map(([p, d]) => [p.slice(-1), d])).toEqual(solo.second);
  expect(duet.second!.filter(([p]) => p.length === 2).map(([ns]) => ns)).toEqual([
    [60, 64],
    [62, 65],
    [64, 67],
    [65, 69],
    [62, 71],
  ]);
});

it('P01–P23. Вступления, разборы, вопросы и ответы не повторяются по отдельности', () => {
  const units = Array.from({ length: 23 }, (_, i) => chapters(i + 1)).flat();
  const sheets = units.flatMap((u) => u.sheets);
  const tasks = units.flatMap((u) => u.tasks);
  function unique(texts: string[], field: string) {
    const keys = new Set<string>();
    for (const text of texts) {
      const normalized = text
        .normalize('NFC')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}♭♯#]/gu, '');
      if (!normalized || keys.has(normalized)) throw Error(field + ' · ' + text);
      keys.add(normalized);
    }
  }
  for (const field of ['example', 'tryIt'] as const)
    unique(
      units.map((u) => u[field]),
      field,
    );
  for (const field of ['ask', 'why'] as const)
    unique(
      tasks.map((t) => t[field]),
      field,
    );
  for (const field of ['intro', 'walkthrough', 'ask', 'answer'] as const)
    unique(
      sheets.map((s) => s[field]),
      field,
    );
  for (const item of [...units, ...sheets])
    unique(
      item.audio.map((c) => c.label),
      item.title,
    );
});
