import { possibleStages } from '../src/school/stages';
import { describe, expect, it } from 'vitest';
import { workById } from '../server/press';
import { note, pitch } from '../src/academy/model';
import { academyPaths } from '../src/data/academy-paths';

import { academySets, academySet, setLink } from '../src/data/academy-sets';
import { programFor } from '../server/school/programs';
import { bookForProduct, editions, sku } from '../src/data/catalog';
import { topicPacks } from '../src/data/packs';
import { readPath } from '../src/data/presentation';
import { programKey, stageRef } from '../src/school/program-model';
import { validItems } from '../src/school/sync-schema';

// Independent editorial list of book references for each program.
const books: Record<string, number[]> = {
  'first-set': [24, 25, 26, 47],
  'days-set': [2, 5, 6, 7, 11, 15, 20, 21, 27],
  'solo-set': [4, 5, 13, 14, 29, 36, 37, 38],
  'acoustic-set': [11, 20, 24, 26, 27, 28, 39],
  'rock-set': [19, 22, 25, 29, 30, 38, 43, 44],
  'metal-set': [22, 25, 31, 35, 36, 37, 39, 41],
  'tone-set': [25, 47, 48],
  'studio-set': [18, 42, 45, 46],
  'composer-set': [3, 8, 10, 12, 16, 18, 19, 42],
  'resonance-set': [49, 50, 52],
  'rehearse-set': [51, 55, 56, 57, 58],
  'roots-set': [53, 54],
  'pick-set': [59, 60, 62, 68],
  'independent-set': [61, 65, 68],
  'color-set': [63, 64, 66, 67],
  'dance-set': [69, 70, 71],
  'space-set': [72, 73, 74],
  'odd-set': [75, 76, 77],
  'cinema-set': [78],
  'chain-set': [79, 80, 81, 82],
  'microphone-set': [83, 86, 87],
  'switch-set': [84, 85, 98],
  'take-set': [87, 88, 89],
  'voices-set': [90, 91, 93],
  'jazz-set': [92, 94, 95],
  'sight-set': [95, 96],
  'trio-set': [97, 99],
  'melody-set': [55, 92, 95],
  'concert-set': [98, 99, 100],
  'all-set': Array.from({ length: editions.length }, (_, i) => i + 1),
};

describe('Учебные маршруты академии', () => {
  it('даёт каждому направлению цель, практическую работу и способ её проверить', () => {
    expect(Object.keys(academyPaths).sort()).toEqual(Object.keys(books).sort());
    const tasks = new Set<string>();
    const results = new Set<string>();
    for (const [slug, path] of Object.entries(academyPaths)) {
      expect(Object.keys(path).sort()).toEqual(['forWhom', 'result', 'stages', 'weeks']);
      expect(path.forWhom.trim(), slug).toBeTruthy();
      expect(path.result.trim(), slug).toBeTruthy();
      if (!['days-set', 'all-set'].includes(slug)) {
        expect(path.stages.length, slug).toBeGreaterThanOrEqual(5);
        expect(path.stages.length, slug).toBeLessThanOrEqual(7);
      }
      for (const s of path.stages) {
        expect(Object.keys(s).sort()).toEqual(['chapter', 'id', 'pass', 'period', 'task']);
        expect(s.task.trim(), slug).toBeTruthy();
        expect(s.pass.trim(), slug).toBeTruthy();
        expect(s.pass, slug).not.toEqual(s.task);
        expect(tasks.has(s.task), s.task).toBe(false);
        expect(results.has(s.pass), s.pass).toBe(false);
        tasks.add(s.task);
        results.add(s.pass);
      }
    }
  });

  it('объединяет все выпущенные книги и 10 тематических тетрадей в годовом курсе без повторов', () => {
    const expected = [...editions.map(sku), ...topicPacks.map((pack) => pack.id)];
    expect(expected).toHaveLength(editions.length + 10);
    expect(academySet('all-set')!.parts.slice().sort()).toEqual(expected.sort());
    expect(academySet('days-set')!.parts).toContain('p02');
    expect(academySets.map((s) => s.id).sort()).toEqual(Object.keys(books).sort());
    for (const set of academySets) {
      expect(setLink(set.id)).toBe('/programs/' + set.id + '/');
      expect(new Set(set.parts).size).toBe(set.parts.length);
      expect(set.parts.filter((id) => !expected.includes(id))).toEqual([]);
      expect(
        set.parts
          .filter((id) => /^p\d/.test(id))
          .map((id) => Number(id.slice(1)))
          .sort((a, b) => a - b),
      ).toEqual(books[set.id]);
    }
  });

  it('каждый этап даёт задание, способ проверки, адрес главы и отдельную отметку прогресса', () => {
    const marks: string[] = [];
    for (const { id } of academySets) {
      const program = programFor(id);
      const path = academyPaths[id];
      expect(program.stages.length).toBe(path.stages.length);
      for (const [i, stage] of program.stages.entries()) {
        const source = path.stages[i];
        const b = bookForProduct(source.id)!;
        expect(stage).toEqual({
          id: source.id,
          chapter: source.chapter,
          period: source.period,
          book: b.title,
          unit: b.contents[source.chapter - 1],
          url: readPath(b) + '?chapter=' + source.chapter,
          work: { task: source.task, pass: source.pass },
        });
        marks.push(stageRef(id, i));
      }
    }
    expect(marks).toHaveLength(201);
    expect(new Set(marks)).toEqual(possibleStages);
    for (const wrong of ['concert-set.7', 'piano-set.1', 'trio-set.01', 'all-set.13']) {
      expect(validItems({ [programKey]: [wrong] }, false)).toBe(false);
    }
    expect(new Set(marks).size).toBe(marks.length);
    expect(validItems({ [programKey]: marks }, false)).toBe(true);
  });

  it('открывает существующую главу в пределах выбранной программы', () => {
    for (const [slug, path] of Object.entries(academyPaths)) {
      for (const s of path.stages) {
        const detail = slug + ' · ' + s.period + ' · ' + s.id + ' / ' + s.chapter;
        expect(s.id, detail).toMatch(/^p(?:\d{2}|100)$/);
        expect(books[slug], detail).toContain(Number(s.id.slice(1)));
        expect(Number.isInteger(s.chapter) && s.chapter > 0, detail).toBe(true);
        expect(workById(s.id)?.units[s.chapter - 1]?.title, detail).toBeTruthy();
      }
    }
  });

  it('покрывает каждую неделю ровно один раз без наложений и пропусков', () => {
    for (const [slug, path] of Object.entries(academyPaths)) {
      let next = 1;
      for (const { period } of path.stages) {
        const span = period.split(' · ')[0]!;
        const m = span.match(/^Недел(?:я|и) (\d+)(?:–(\d+))?$/);
        expect(m, period).toBeTruthy();
        const start = Number(m![1]),
          end = Number(m![2] ?? m![1]);
        expect(start, slug).toBe(next);
        expect(end, slug).toBeGreaterThanOrEqual(start);
        next = end + 1;
      }
      expect(next - 1, slug).toBe(path.weeks);
    }
  });

  it('размещает 90 занятий в 13 неделях и ведёт к тем же записям дневника в дни 1, 30, 60 и 90', () => {
    const path = academyPaths['days-set']!;
    expect(path.weeks).toBe(13);
    expect(path.stages).toHaveLength(13);
    for (const [i, s] of path.stages.entries()) {
      expect(s.period).toBe('Неделя ' + (i + 1) + ' · дни ' + (i * 7 + 1) + '–' + Math.min(90, i * 7 + 7));
    }
    const diary = workById('p21')!;
    for (const day of [1, 30, 60, 90]) {
      const s = path.stages[Math.floor((day - 1) / 7)]!;
      expect(s.id).toBe('p21');
      expect(s.task).toContain('соль, ля, си, соль');
      expect(s.task).toContain('60');
      if (day !== 1) expect(s.task).toContain(day + '-й день');
      const leaf = diary.units[s.chapter - 1]?.sheets.find((sheet) => sheet.journal === day);
      if (leaf?.figure.kind !== 'bar') throw Error('Нет контрольного такта дня ' + day);
      const { beats, tuning } = leaf.figure;
      expect(beats.map(([n, f, d]) => [note(pitch(n, f, tuning)), d])).toEqual([
        ['G3', 2],
        ['A3', 2],
        ['B3', 2],
        ['G3', 2],
      ]);
    }
  });

  it('разделяет 52 недели годового пути на 12 названных направлений', () => {
    const path = academyPaths['all-set']!;
    expect(path.weeks).toBe(52);
    expect(path.stages).toHaveLength(12);
    const names = path.stages.map((s) => s.period.split(' · ')[1]);
    expect(names.every((name) => name?.trim())).toBe(true);
    expect(new Set(names).size).toBe(12);
    expect(path.stages.at(-1)?.period).toMatch(/–52 · /);
  });

  it('переносит оба голоса акустического примера из DADGAD в стандартный строй на октаву выше', () => {
    const s = academyPaths['acoustic-set']!.stages.find((x) => x.id === 'p39')!;
    const recording = workById(s.id)!.units[s.chapter - 1]!.audio[0]!;
    const frets = s.pass.match(/\d+/g)!.map(Number);
    expect(frets.map((fret) => pitch(1, fret))).toEqual(recording.events.map(([tones]) => tones[0]! + 12));
    expect(recording.second).toHaveLength(1);
    expect(recording.second![0]!.slice(0, 2)).toEqual([[pitch(4, 0) - 12], 8]);
  });

  it('сохраняет три группы тяжёлого риффа при переносе на шестиструнную гитару', () => {
    const s = academyPaths['metal-set']!.stages.find((x) => x.id === 'p41')!;
    const { events } = workById(s.id)!.units[s.chapter - 1]!.audio[0]!;
    const frets = s.pass.match(/\d+/g)!.map(Number);
    const accents = events.flatMap(([, , strength], i) => ((strength ?? 1) > 1 ? [i] : []));
    expect(accents).toEqual([0, 3, 6]);
    expect(frets.map((fret) => pitch(5, fret))).toEqual(accents.map((i) => events[i]![0][0]! + 12));
  });

  it('согласует три цели сольной партии с картой двенадцати тактов', () => {
    const s = academyPaths['solo-set']!.stages.at(-1)!;
    const fig = workById(s.id)!.units[s.chapter - 1]!.figure;
    if (fig.kind !== 'table') throw Error('В заключительном уроке соло нет таблицы целей');
    expect(fig.rows.map((row) => [row[0], row[2]])).toEqual([
      ['5', 'C4'],
      ['9', 'D4'],
      ['11', 'A3'],
    ]);
    expect(s.task).toContain('5, 9 и 11');
    expect(s.pass).toContain('до, ре и ля');
  });
});
