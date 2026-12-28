import { intervalOf } from '../src/music/partials';
import { it, expect } from 'vitest';
import { editions, sku } from '../src/data/catalog';
import { practiceIndex, practiceScore } from '../server/school/rehearsal';
import { sequence, playhead, targetNotes } from '../src/school/practice/model';
import { compare } from '../src/school/practice/compare';
import { progressGroups, type Report } from '../src/school/tool-report';
import { pcmWav, envelope, measured } from '../src/school/practice/recording';
import { validItems, redact } from '../src/school/sync-schema';
import { earFirst } from '../server/school/ear-pages';
it('Маркировка ладов и атаки совпадают во всей практике. Диктанты и вопросы исключены', () => {
  let count = 0,
    duets = 0,
    manual = 0;
  for (const book of editions) {
    const id = sku(book),
      list = practiceIndex(id);
    expect(list.length).toBeGreaterThan(0);
    for (const meta of list) {
      if (meta.key.startsWith('q') || (meta.sheet && earFirst(id, meta.chapter, meta.sheet)))
        throw Error(meta.code);
      const s = practiceScore(id, meta.chapter, meta.key);
      if (!s.cells.length || s.cells[0].at !== 0 || Math.abs(s.duration - s.cells.at(-1)!.until) > 0.0001)
        throw Error(meta.code);
      for (const cell of s.cells) {
        if (!(cell.until > cell.at)) throw Error(meta.code);
        for (const h of cell.attack) {
          if (
            !h.noise &&
            s.kind !== 'notes' &&
            s.strings[s.strings.length - h.string!] + h.fret! + intervalOf(h.harmonic) + s.capo !== h.note
          )
            throw Error(meta.code);
        }
      }
      if (s.duet) duets++;
      if (s.kind === 'manual') manual++;
      count++;
    }
  }
  const extra = editions.slice(48).reduce((n, b) => n + b.contents.length, 0);
  expect(count).toBe(4660 + extra * 8);
  expect(duets).toBeGreaterThanOrEqual(1126 + extra * 3);
  expect(manual).toBeGreaterThanOrEqual(46);
  expect(duets).toBe(editions.flatMap((b) => practiceIndex(sku(b))).filter((p) => p.duet).length);
  expect(manual).toBeLessThanOrEqual(count - duets);
  expect(() => practiceScore('p33', 22, 'b2')).toThrow();
  expect(() => practiceScore('p04', 1, 'q1')).toThrow();
});
it('Цикл с ответом ученика держит темп для пары и увеличивает его только на границе', () => {
  const meta = practiceIndex('p01').find((t) => t.key === 'lab1' && t.chapter === 1)!;
  const score = practiceScore('p01', meta.chapter, meta.key);
  const loops = sequence(score, {
    start: 1,
    end: 4,
    bpm: 80,
    cycles: 6,
    every: 1,
    step: 4,
    respond: true,
    count: 4,
  });
  expect(loops.map((l) => l.bpm)).toEqual([80, 80, 84, 84, 88, 88]);
  expect(loops[0].start).toBe(3);
  expect(loops[0].end).toBe(loops[1].start);
  expect(playhead(loops, 0, score.cells, 1, 4)).toMatchObject({ remaining: 4, cell: 1 });
  expect(playhead(loops, loops[1].start, score.cells, 1, 4)).toMatchObject({ lap: 2, response: true, cell: 1 });
  expect(targetNotes(loops, score, 1, 4)).toHaveLength(24);
  expect(playhead(loops, loops.at(-1)!.end, score.cells, 1, 4).finished).toBe(true);
});
it('Проверяет высоту и ритм, не засчитывает пропуски и не скрывает задержку', async () => {
  const rate = 24000,
    samples = new Float32Array(rate * 3);
  const events = [0.25, 0.75, 1.25, 1.75, 2.25].map((at, i) => ({
    at,
    note: 69,
    span: 0.3,
    lap: 1,
    number: i + 1,
  }));
  for (const [i, { at }] of events.entries())
    if (i !== 1)
      for (let j = 0; j < rate * 0.24; j++) {
        const t = j / rate;
        samples[Math.round((at + 0.105) * rate) + j] =
          0.7 * Math.sin(Math.PI * 2 * (i === 3 ? 466.164 : 440) * t) * Math.exp(-t * 7);
      }
  const wave = { samples, rate };
  expect(compare(wave, events, 0).score).toBe(0);
  const checked = compare(wave, events, 0.105);
  expect(checked.matched).toBe(4);
  expect(checked.pulse).toBe(4);
  expect(checked.inTune).toBe(3);
  expect(checked.score).toBe(80);
  expect(checked.rows[3].pitch).toBeGreaterThan(90);
  expect(compare({ rate, samples: new Float32Array(rate) }, events, 0).matched).toBe(0);
  expect(measured(wave).seconds).toBe(3);
  expect(Math.max(...envelope(wave))).toBeGreaterThan(0.5);
  const bytes = await pcmWav(wave).arrayBuffer();
  expect(new DataView(bytes).getUint32(24, true)).toBe(rate);
  expect(bytes.byteLength).toBe(44 + samples.length * 2);
});
it('Динамика учитывает только одинаковые упражнения в том же темпе и переносится с согласия', () => {
  const data: Report[] = [60, 85, 90].map((score, i) => ({
    tool: 'ear',
    exercise: 'Терции',
    detail: 'Репетиция',
    score,
    bpm: i === 1 ? 60 : 68,
    at: i + 1,
  }));
  const key = 'dm.school.run.v1';
  expect(progressGroups(data)[0].change).toBe(30);
  expect(validItems({ [key]: data }, true)).toBe(true);
  expect(validItems({ [key]: data }, false)).toBe(false);
  expect(redact({ [key]: data })).toEqual({});
  expect(validItems({ [key]: [{ ...data[0], pcm: [0, 1] }] }, true)).toBe(false);
});
