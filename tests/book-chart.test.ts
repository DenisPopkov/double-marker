import { bodyHit } from '../src/music/body';
import { intervalOf } from '../src/music/partials';
import { it, expect } from 'vitest';
import { works } from '../server/press';
import { lessonChart, cycleFor } from '../server/school/score-books';
import { safeScore, type Cell } from '../src/score/model';
import { pitch, type Tone } from '../src/academy/model';
import { strict as assert } from 'node:assert';
it('Книга → редактор сохраняет начала, длительности, строй, глушение и тишину обеих партий', () => {
  let count = 0;
  for (const w of works)
    for (const [j, u] of w.units.entries()) {
      const frame = w.id + '.' + (j + 1);
      const c = lessonChart(w, j + 1),
        piece = cycleFor(w, j + 1);
      if (piece) assert(safeScore(piece), frame);
      if (Number(w.id.slice(1)) >= 49) assert(c, frame);
      if (!c) continue;
      count++;
      assert(safeScore(c), frame);
      if (Number(w.id.slice(1)) < 49) continue;
      const check = (cells: Cell[], events: Tone[], track = 0) => {
        let at = 0;
        const test = events.flatMap(([ns, d, strength = 1, col]) => {
          const start = at;
          at += d * 2;
          return ns.length
            ? [
                [
                  start,
                  d * 2,
                  bodyHit(col) ? col : strength < 0 ? '×' : ns,
                  col === 'muted' ? (strength > 1 ? 'pmAccent' : 'pm') : false,
                ],
              ]
            : [];
        });
        assert.deepEqual(
          cells.map((x) => [
            x.at,
            x.len,
            bodyHit(x.fx)
              ? x.fx
              : x.fx === 'dead'
                ? '×'
                : x.fingers.map(([s, f]) => pitch(s, f, c.tracks[track].tuning) + intervalOf(x.fx)),
            x.fx === 'pm' || x.fx === 'pmAccent' ? x.fx : false,
          ]),
          test,
          frame,
        );
      };
      check(c.tracks[0].bars[0], u.audio[0].events);
      check(c.tracks[0].bars[1], u.sheets[1].audio[0].events);
      for (const b of c.tracks[1].bars) check(b, u.sheets[3].audio[0].events, 1);
    }
  expect(count).toBeGreaterThanOrEqual(500);
});
it('Полный «Вечерний трамвай» собирается без повторов и пропусков, в исходном темпе', () => {
  const song = works.find((w) => w.id === 'P57')!;
  const chart = cycleFor(song, 20)!;
  expect(chart.tempo).toEqual(88);
  expect(chart.tracks.map((t) => t.bars.length)).toEqual([16, 16]);
  for (let n = 1; n <= 8; n++) {
    const chapter = lessonChart(song, n)!;
    for (const j of [0, 1])
      expect(chart.tracks[j].bars.slice(n * 2 - 2, n * 2)).toEqual(chapter.tracks[j].bars);
  }
  for (const t of chart.tracks) expect(t.bars[15].at(-1)).toMatchObject({ at: 8, len: 8, fingers: [[5, 0]] });
});
it('В двух трактовках кульминации сохранены и тихие ноты, и точка акцента', () => {
  const c = lessonChart(
    works.find((w) => w.id === 'P57')!,
    16,
  )!;
  expect(c.tracks[0].bars.map((row) => row.map((x) => x.fx))).toEqual([
    ['soft', 'soft', 'normal', 'accent', 'normal', 'soft'],
    ['normal', 'normal', 'soft', 'normal', 'accent', 'normal'],
  ]);
});

it('Указания к дуэту отличают повтор от перехода к ответу и понятны на первой доле', () => {
  for (const work of works.filter((w) => Number(w.id.slice(1)) >= 49)) {
    for (const chapter of work.units) {
      const text = JSON.stringify(chapter.sheets);
      expect(text, work.id + ' ' + chapter.title).not.toMatch(/(?:через |пройдёт |— |На отметке )0,00 с/);
    }
  }
  const repeat = works.find((w) => w.id === 'P61')!.units[9].sheets[3];
  expect(repeat.answer).toContain('При возврате к первому такту перед B3 (2/0) пауза (0,44 с)');
});
