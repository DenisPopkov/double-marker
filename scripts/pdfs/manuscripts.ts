import { strict as assert } from 'node:assert';
import type { Work } from '../../server/press/kit';
import { audioIndex, paginate } from '../../server/press/pagination';
import { fingering, pitch, tones, type Figure, type Tone } from '../../src/academy/model';
import { value } from '../../server/press/books/author';

export const minimumPages = [
  20,
  16,
  24,
  64,
  32,
  56,
  48,
  68,
  48,
  64,
  40,
  72,
  64,
  52,
  72,
  80,
  96,
  88,
  60,
  120,
  100,
  48,
  32,
  100,
  100,
  100,
  60,
  120,
  100,
  120,
  140,
  80,
  140,
  100,
  120,
  100,
  100,
  80,
  80,
  120,
  80,
  140,
  80,
  80,
  140,
  120,
  100,
  200,
  ...(Array(52).fill(80) as number[]),
];
export function examine(fig: Figure, id: string) {
  if (fig.kind === 'map' || fig.kind === 'bar') {
    assert.equal(fig.tuning.length, 6, id);
    const track = fig.kind === 'map' ? fig.points : fig.beats;
    for (const [s, f] of track) {
      if (s === 0 && fig.kind === 'bar') continue;
      assert(
        Number.isInteger(s) &&
          s >= 1 &&
          s <= 6 &&
          Number.isInteger(f) &&
          f >= 0 &&
          f <= (fig.kind === 'map' ? fig.max : 24),
        id + ' ' + s + '/' + f,
      );
      assert(pitch(s, f, fig.tuning) >= 36 && pitch(s, f, fig.tuning) <= 96, id);
    }
  }
  if (fig.kind === 'bar') {
    const [n, d] = fig.meter.split('/').map(Number);
    assert.equal(
      fig.beats.reduce((a, b) => a + b[2], 0),
      (n * 8) / d,
      id,
    );
    for (const b of fig.beats) assert([0.5, 1, 1.5, 2, 3, 4, 6, 8].includes(b[2]), id);
    for (const a of fig.accents) assert(a >= 0 && a < (n * 8) / d, id);
  }
  if (fig.kind === 'grips')
    for (const c of fig.chords) {
      const frets = fingering(c.shape);
      assert.equal(frets.length, 6, id + ' ' + c.shape);
      assert(
        frets.every((f) => /^(x|[0-9]|1\d|2[0-4])$/.test(f)),
        c.shape,
      );
      const pressed = frets.map(Number).filter((n) => n > 0);
      assert(Math.max(...pressed) - Math.min(...pressed) <= 4, id + ' Слишком широкая форма ' + c.shape);
      const pitches = tones(c.shape);
      assert.deepEqual(
        c.tones.split('–').map(value),
        pitches.map((n) => n % 12),
        id + ' ' + c.name + ' ' + c.shape + ' ' + c.tones,
      );
    }
  if (fig.kind === 'table') {
    assert(fig.rows.length > 0, id);
    for (const r of fig.rows) assert.equal(r.length, fig.cols.length, id + ' ' + fig.name + ' ' + r);
  }
  if (fig.kind === 'wheel') assert.equal(fig.keys.length, 12, id);
}
export function checkBook(w: Work) {
  const pages = paginate(w),
    audio = audioIndex(w),
    leaves = w.units.flatMap((u) => u.sheets);
  const low = minimumPages[Number(w.id.slice(1)) - 1];
  assert(pages.length >= low, w.id + ' ' + pages.length + ' / ' + low);
  const seen = new Set<string>(),
    titles = new Set<string>();
  let chars = 0;
  for (const [i, u] of w.units.entries()) {
    const name = w.id + ' ' + (i + 1) + ' ' + u.title;
    assert(!titles.has(u.title), name);
    titles.add(u.title);
    assert.equal(u.tasks.length, 2, name);
    examine(u.figure, name);
    chars += u.prose.join('').length + u.example.length + u.tryIt.length;
    for (const q of u.tasks) {
      assert(!seen.has(q.ask), name + ' ' + q.ask);
      seen.add(q.ask);
      assert.equal(new Set(q.choices).size, 3, name);
      assert(q.choices.includes(q.correct) && q.why.length > 25, name + ' ' + q.ask);
      chars += q.ask.length + q.why.length;
    }
    for (const s of u.sheets) {
      const key = name + ' / ' + s.title;
      assert(!titles.has(s.title), key);
      titles.add(s.title);
      const prose = s.intro + s.walkthrough + s.ask + s.answer;
      chars += prose.length;
      assert(prose.length > 165 && s.ask && s.answer, key);
      if (s.blind) assert(s.audio.length > 0, key);
      examine(s.figure, key);
      if (s.second) examine(s.second, key);
      if (s.section.startsWith('Парная карта')) {
        if (s.figure.kind !== 'map' || s.second?.kind !== 'table') throw Error(key);
        const [[b, f], ...pts] = s.figure.points,
          base = [0, 64, 59, 55, 50, 45, 40],
          start = base[b] + f;
        for (const [k, [t, n]] of pts.entries()) {
          const row: string[] = s.second.rows[k],
            d: number = Number(row[1]),
            a = s.audio[k].events.at(-1)![0];
          assert.equal(base[t] + n - start, d, key);
          assert.equal(Number(row[2].split(' → ')[1]) - f, d, key);
          assert.deepEqual(a, [start, start + d], key);
        }
      }
    }
  }
  const len = (a: Tone[]) => a.reduce((n, x) => n + x[1], 0);
  assert.equal(new Set(audio.map((x) => x.code)).size, audio.length, w.id);
  for (const { code, clip: c } of audio) {
    const where = w.id + ' ' + code;
    if (c.second) assert(Math.abs(len(c.second) - len(c.events)) < 1e-6, where);
    assert(c.events.length && c.bpm >= 40 && c.bpm <= 180, where);
    if (c.rhythmSection) {
      assert.equal(w.id, 'P97', where);
      assert(
        c.second &&
          Number.isInteger(c.rhythmSection.chapter) &&
          c.rhythmSection.chapter === Number(code.slice(0, 2)),
        where,
      );
      if (c.rhythmSection.isolated)
        assert(
          c.second.every(([ns]) => !ns.length),
          where,
        );
    }
    for (const [track, events] of [c.events, c.second ?? []].entries()) {
      const isBass = c.rhythmSection && track === (c.rhythmSection.isolated ? 0 : 1);
      const min = isBass ? 28 : w.id === 'P40' || w.id === 'P41' ? 20 : 36;
      for (const [ns, d] of events) {
        if (isBass) assert(ns.length <= 1, where);
        assert(
          d > 0 &&
            Number.isFinite(d) &&
            ns.every((n) => Number.isInteger(n) && n >= min && n <= (isBass ? 67 : 96)),
          where,
        );
      }
    }
  }
  return {
    id: w.id,
    pages: pages.length,
    chapters: w.units.length,
    sheets: leaves.length,
    questions: seen.size,
    audio: audio.length,
    chars,
  };
}
