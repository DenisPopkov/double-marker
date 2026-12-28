import { it, expect } from 'vitest';
import { locate } from '../src/academy/locator';
import { trackPages } from '../scripts/pdfs/listen';
import { starts } from '../server/press/pagination';
import { workById, works } from '../server/press';
import { audioIndex, paginate, readerPages, rev } from '../server/press/pagination';
import { atlasDirectory } from '../server/press/books/atlas';
import { searchCards } from '../server/press/search';
import { evaluateListening } from '../server/press/listening';
import { playExample } from '../server/press/audio';
import { note, tones, fingering, standard, type Tone } from '../src/academy/model';

const book = (id: string) => workById(id)!;
const leaves = (id: string) => book(id).units.flatMap((u) => u.sheets);

it('Все издания без пропусков и повторов. План P04 соблюдён вплоть до ссылок на карты', () => {
  expect(works.map((w) => w.id)).toEqual(
    Array.from({ length: works.length }, (_, i) => 'P' + String(i + 1).padStart(2, '0')),
  );
  expect(works.filter((w) => rev(w) === 3)).toHaveLength(14);
  expect(works.filter((w) => rev(w) === 2).map((w) => w.id)).toEqual([
    'P08',
    'P09',
    'P10',
    'P13',
    'P14',
    'P16',
    'P17',
    'P20',
    'P21',
    ...Array.from({ length: 45 }, (_, i) => 'P' + (i + 24)),
  ]);
  const pages = paginate(book('p04'));
  const ranges = [
    [1, 1, 'cover'],
    [2, 2, 'contents'],
    [3, 4, 'opening'],
    [5, 16, 'lesson'],
    [17, 36, 'leaf'],
    [37, 46, 'practice'],
    [47, 52, 'quiz'],
    [53, 56, 'keys'],
    [57, 60, 'key'],
    [61, 64, 'end'],
  ] as const;
  for (const [from, to, type] of ranges) {
    expect(pages.slice(from - 1, to).map((p) => (p.sheet ? (p.sheet.placement ?? 'leaf') : p.kind))).toEqual(
      Array(to + 1 - from).fill(type),
    );
  }
  for (const w of works) {
    const pages = paginate(w),
      read = readerPages(w);
    pages.forEach(({ sheet, index, sub }, n) => {
      if (!sheet) return;
      const r = read[n];
      expect(r).toMatchObject({ chapter: index + 1, leaf: sub + 1, title: sheet.title });
      expect(w.units[r.chapter - 1].sheets[r.leaf! - 1]).toBe(sheet);
    });
  }
});

it('Карточки и оба указателя P20 ведут ровно к 864 сыгранным формам', () => {
  const pages = paginate(book('p20')),
    entries = new Set<string>();
  expect(atlasDirectory).toHaveLength(864);
  expect(new Set(atlasDirectory.map((c) => c.symbol)).size).toBe(288);
  expect(new Set(atlasDirectory.map((c) => c.shape)).size).toBeGreaterThan(800);
  const lookups = pages.filter((p) => p.sheet?.placement === 'end');
  expect(lookups).toHaveLength(24);
  for (const card of atlasDirectory) {
    const { page, item, bass, melody, position, shape, root, symbol } = card;
    const target = pages[page - 1].sheet!;
    expect(target.title.startsWith(symbol + ' · ')).toBe(true);
    if (target.figure.kind !== 'grips') throw Error('Missing grip');
    const keys = fingering(shape)
      .map((n, i) => (n === 'x' ? -1 : standard[i] + Number(n)))
      .filter((n) => n >= 0);
    expect(keys).toEqual(tones(shape));
    expect(target.figure.chords[item].shape).toBe(shape);
    expect(target.audio[item].events.at(-1)![0]).toEqual(keys);
    expect(Math.min(...keys)).toBe(bass);
    expect(Math.max(...keys)).toBe(melody);
    expect(
      Math.min(
        ...fingering(shape)
          .filter((n) => n !== 'x')
          .map(Number),
      ),
    ).toBe(position);
    expect(position).toBeLessThan(12);
    for (const idx of [bass % 12, position + 12]) {
      const grid = lookups[idx].sheet!.figure;
      if (grid.kind !== 'table') throw Error('Missing reference');
      const row = grid.rows.find((r) => r[0] === root)!;
      expect(row[item + 1].split(', ').map(Number)).toContain(page);
    }
    entries.add(page + '/' + item);
  }
  expect(entries.size).toBe(864);
  for (const index of [lookups.slice(0, 12), lookups.slice(12)]) {
    let total = 0;
    for (const p of index) {
      const f = p.sheet!.figure;
      if (f.kind === 'table')
        for (const row of f.rows)
          for (const refs of row.slice(1)) if (refs !== '—') total += refs.split(', ').length;
    }
    expect(total).toBe(864);
  }
});

it('Поиск в атласе различает буквенные имена, русские названия, обращения и ступени', () => {
  const cards = (query: string) => searchCards({ query }).items;
  for (const [code, other] of [
    ['Am', 'Ля минор'],
    ['F#7', 'фа-диез 7'],
    ['C/E', 'До/Ми'],
    ['Cmaj7', 'CM7'],
    ['B♭m7', 'Ля диез минор 7'],
    ['D♭maj9', 'C#maj9'],
    ['Gb7', 'F♯7'],
  ]) {
    expect(cards(code).length, code).toBeGreaterThan(0);
    expect(cards(code)).toEqual(cards(other));
  }
  for (const symbol of new Set(atlasDirectory.map((r) => r.symbol)))
    expect(cards(symbol), symbol).toHaveLength(3);
  expect(cards('Am').every((r) => r.page === 237)).toBe(true);
  expect(cards('C/E').every((r) => r.bass % 12 === 4 && r.page === 11)).toBe(true);
  expect(cards('Cm7')).not.toEqual(cards('CM7'));
  for (const bad of ['/C', 'C/', 'C/E/G', 'unknown', '♭m9']) expect(cards(bad)).toHaveLength(0);
  for (const [i, f] of atlasDirectory.entries()) {
    if (i % 15 === 0) expect(searchCards({ from: i }).items[0]).toEqual(f);
    if (i % 13 !== 0) continue;
    const list = searchCards({ query: f.symbol, bass: f.bass % 12, position: f.position, top: f.melody % 12 });
    expect(list.items).toContainEqual(f);
    expect(
      list.items.every(
        (r) => r.bass % 12 === f.bass % 12 && r.position === f.position && r.melody % 12 === f.melody % 12,
      ),
    ).toBe(true);
  }
});

it('Дни 1–90 ведут на отдельные занятия трёх циклов, а не на 90 копий одного разворота', () => {
  const pages = readerPages(book('p21'));
  const days = leaves('p21').filter((s) => s.journal);
  expect(days.map((s) => s.journal)).toEqual(Array.from({ length: 90 }, (_, i) => i + 1));
  expect(new Set(days.map((s) => s.title)).size).toBe(90);
  expect(new Set(days.map((s) => s.intro)).size).toBe(90);
  for (const day of days) {
    const d = day.journal!;
    const which = pages.findIndex((p) => p.day === d);
    expect(which + 1).toEqual(8 + d + Math.floor((d - 1) / 10));
    expect(pages[which]).toMatchObject({
      chapter: 5 + Math.floor((d - 1) / 10),
      leaf: ((d - 1) % 10) + 1,
      title: day.title,
    });
  }
});

it('Все 13 диктантов проверяют ноты и паузы, принимают диез и бемоль, повтор и продление различаются', () => {
  const blanks = leaves('p15').filter((s) => s.dictation);
  expect(blanks).toHaveLength(13);
  expect(blanks.filter((s) => s.dictation === 16)).toHaveLength(2);
  for (const e of blanks) {
    const clip = e.audio[0];
    const score = clip.events.flatMap(([p, len]) =>
      Array.from({ length: len }, (_, j) => (p.length ? (j ? '—' : p[0]) : '○')),
    );
    const answer = (flat = false) => score.map((p) => (typeof p === 'number' ? note(p, flat) : p));
    const perfect = { rhythm: [], pitch: [], unnamed: [] };
    expect(score).toHaveLength(e.dictation!);
    expect(evaluateListening(clip, answer())).toEqual(perfect);
    expect(evaluateListening(clip, answer(true))).toEqual(perfect);
    expect(() => evaluateListening(clip, [])).toThrow();
    expect(() => evaluateListening(clip, answer().fill('D99'))).toThrow();
    for (const [i, p] of score.entries()) {
      const a = answer();
      a[i] = typeof p === 'string' ? '●' : '—';
      expect(evaluateListening(clip, a)).toEqual({ ...perfect, rhythm: [i + 1] });
      if (typeof p === 'number') {
        a[i] = '●';
        expect(evaluateListening(clip, a)).toEqual({ ...perfect, unnamed: [i + 1] });
        a[i] = note(p + 1);
        expect(evaluateListening(clip, a)).toEqual({ ...perfect, pitch: [i + 1] });
      }
    }
  }
});

it('Упражнения в ансамбле допускают раздельное прослушивание обеих ролей без сдвига во времени', () => {
  for (const [id, min] of [
    ['p14', 24],
    ['p15', 88],
    ['p17', 129],
    ['p18', 66],
    ['p19', 46],
    ['p21', 27],
    ['p23', 21],
  ] as const) {
    const duets = audioIndex(book(id)).filter(({ clip: c }) => c.second);
    expect(duets.length).toBeGreaterThanOrEqual(min);
    for (const { clip } of [duets[0], duets.at(-1)!]) {
      const a = playExample(clip, 'first'),
        b = playExample(clip, 'second'),
        c = playExample(clip);
      expect(a.length).toBe(b.length);
      expect(a.equals(b)).toBe(false);
      expect(c.equals(a) || c.equals(b)).toBe(false);
    }
  }
}, 25_000);

// Detect the fundamental from a short piece of the rendered PCM, independently
// of the pitch-curve function. First local peak of normalized autocorrelation.
function measured(wav: Buffer, position: number) {
  const rate = wav.readUInt32LE(24);
  const n = (wav.length - 44) / 2;
  const start = Math.round(n * position) - 520;
  const x = Array.from({ length: 1040 }, (_, i) => wav.readInt16LE(44 + (start + i) * 2));
  const values: number[] = [];
  for (let l = 39; l < 130; l++) {
    let xx = 0,
      xy = 0,
      yy = 0;
    for (let j = 0; j < x.length - l; j++) {
      xx += x[j] ** 2;
      yy += x[j + l] ** 2;
      xy += x[j] * x[j + l];
    }
    const score = (values[l] = xy / Math.sqrt(xx * yy));
    if (values[l - 1] > 0.9 && values[l - 1] > score && values[l - 1] > values[l - 2]) {
      const y = values[l - 1],
        z = values[l - 2],
        dx = (0.5 * (z - score)) / (z - 2 * y + score);
      return 69 + 12 * Math.log2(rate / (l - 1 + dx) / 440);
    }
  }
  throw Error('Не найдена устойчивая высота');
}
it('P22. Фактические частоты 36 приёмов совпадают с записью. Проверены подтяжка, возврат и вибрато', () => {
  const motions = audioIndex(book('p22')).flatMap(({ clip: c }) => c.events.filter(([, , , , g]) => g));
  expect(motions).toHaveLength(36);
  for (const tone of motions) {
    const [[start], , , , move] = tone;
    const { kind, to } = move!;
    const sample: Tone = [[start], 4, 1, 'plain', move];
    const w = playExample({ label: kind, bpm: 60, events: [sample] });
    const matches = (pos: number, n: number, tol = 0.08) =>
      expect(Math.abs(measured(w, pos) - n), kind + ' ' + pos).toBeLessThan(tol);
    matches(0.06, start);
    if (kind === 'vibrato') {
      matches(0.7, start);
      matches(0.75, to);
    } else if (kind === 'release') {
      matches(0.5, to);
      matches(0.92, start);
    } else matches(kind === 'glide' ? 0.966 : 0.79, to);
  }
});
it('Длинный бурдон остаётся слышен спустя шесть секунд', () => {
  const pcm = playExample({ label: 'Контроль', bpm: 72, events: [[[48], 16]] });
  const end = pcm.subarray(44 + 6 * 48000, 44 + 6.4 * 48000);
  const samples = new Int16Array(end.buffer, end.byteOffset, end.length / 2);
  expect(Math.sqrt(samples.reduce((n, x) => n + x * x, 0) / samples.length)).toBeGreaterThan(45);
});
it('В читалке каждая страница, каждое задание и каждый WAV имеют точное место', () => {
  let tracks = 0,
    questions = 0;
  for (const work of works) {
    const pages = paginate(work);
    const book = {
      id: work.id.toLowerCase(),
      paper: readerPages(work),
      contents: work.units.map((u) => u.title),
      starts: starts(pages),
    };
    const zip = trackPages(work);
    for (const [i, page] of pages.entries()) {
      const [found] = locate(book, 'стр. ' + (i + 1));
      expect(found.title).toBe(page.title);
      if (page.kind === 'sheet') expect(work.units[found.chapter - 1].sheets[found.leaf! - 1]).toBe(page.sheet);
    }
    for (const [i, unit] of work.units.entries()) {
      const [lesson] = locate(book, 'Глава ' + (i + 1));
      expect(lesson.title).toBe(unit.title);
      for (const [j, task] of unit.tasks.entries()) {
        const [q] = locate(book, 'Вопрос ' + (i * 2 + j + 1));
        expect(work.units[q.chapter - 1].tasks[q.task! - 1]).toBe(task);
        const group = pages[q.page - 1];
        expect(group.kind).toBe('quiz');
        expect(i * 2 + j >= group.index && i * 2 + j < group.sub).toBe(true);
        questions++;
      }
    }
    for (const { code, clip } of audioIndex(work)) {
      const [hit] = locate(book, code + '.wav');
      const unit = work.units[hit.chapter - 1];
      expect(hit.code).toBe(code);
      expect(hit.chapter).toBe(Number(code.slice(0, 2)));
      expect(zip.get(code)?.page).toBe(hit.page);
      const audio = hit.audio!;
      if (hit.task) {
        expect(unit.tasks[Number(audio.slice(1)) - 1].ear).toBe(clip);
        expect(pages[hit.page - 1].kind).toBe('quiz');
      } else if (hit.leaf) {
        const sheet = unit.sheets[hit.leaf - 1];
        expect(unit.sheets.flatMap((s) => s.audio)[Number(audio.slice(1)) - 1]).toBe(clip);
        expect(pages[hit.page - 1].sheet).toBe(sheet);
        expect(sheet.audio).toContain(clip);
        if (hit.form) expect(sheet.audio[hit.form - 1]).toBe(clip);
      } else {
        expect(unit.audio[Number(audio) - 1]).toBe(clip);
        expect(pages[hit.page - 1].kind).toBe('lesson');
      }
      tracks++;
    }
    if (work.id === 'P20') {
      expect(locate(book, '14 – В06.WAV')[0]).toMatchObject({ leaf: 2, form: 3, page: 237 });
      expect(locate(book, 'Минорное трезвучие').some((p) => p.page === 237)).toBe(true);
    }
    if (work.id === 'P21') expect(locate(book, 'День 90')[0]).toMatchObject({ day: 90, page: 106 });
    expect(locate(book, '999')).toEqual([]);
    expect(locate(book, '99-B34.wav')).toEqual([]);
  }
  const extra = works.filter((w) => Number(w.id.slice(1)) >= 49).reduce((n, w) => n + w.units.length, 0);
  expect(tracks).toBe(4611 + extra * 12);
  expect(questions).toBe(1624 + extra * 2);
});
