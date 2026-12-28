import { test, expect } from 'vitest';
import { workById } from '../server/press';
import { playExample } from '../server/press/audio';
import { cycleFor, lessonChart } from '../server/school/score-books';
import { partsFor, studioParts, roles, sum, rate } from '../src/school/pocket/desk';
import { grooves, order, bassPart, drumParts, slotCount } from '../src/school/pocket/section';
import type { Tone } from '../src/academy/model';
const book = workById('p97')!;
const cycle = cycleFor(book, 18)!;
function attacks(row: Tone[]) {
  let unit = 1;
  return row.flatMap(([notes, len]) => {
    const pos = unit;
    unit += 2 * len;
    return notes.length ? [pos] : [];
  });
}
const pcm = (b: Buffer) => new Int16Array(b.buffer, b.byteOffset + 44, (b.byteLength - 44) / 2);
const peaks = (wave: Float32Array | Int16Array) => {
  let peak = 0;
  for (const v of wave) peak = Math.max(peak, Math.abs(v));
  return peak;
};
test('в каждой из 20 глав B06 разделяет бас и установку, B09 уступает такт ученику', () => {
  expect(grooves.length).toBe(book.units.length);
  for (const [j, u] of book.units.entries()) {
    const chapter = j + 1;
    const score = lessonChart(book, chapter)!;
    const segments = partsFor(score, chapter, 2);
    const [section, a, b, c] = u.sheets[3].audio;
    const bass = pcm(playExample(section, 'first')),
      drums = pcm(playExample(section, 'second'));
    expect(peaks(bass)).toBeGreaterThan(2000);
    expect(peaks(drums)).toBeGreaterThan(2000);
    const lo = bassPart(section.events, section.bpm, rate),
      kit = drumParts(chapter, section.bpm, rate);
    expect(bass.every((v, i) => v === Math.round(28000 * Math.tanh(1.5 * lo[i])))).toBe(true);
    expect(
      drums.every(
        (v, i) =>
          v ===
          Math.round(28000 * Math.tanh(1.5 * Math.fround(Math.fround(kit[0][i] + kit[1][i]) + kit[2][i]))),
      ),
    ).toBe(true);
    const slots = slotCount(chapter);
    for (const [k, lead] of [a, b].entries()) {
      expect(segments[k].hits).toEqual([...grooves[j], attacks(section.events), attacks(lead.events)]);
      expect(segments[k].hits.flat().every((x) => x > 0 && x <= slots)).toBe(true);
      expect(segments[k].bass.map((e) => e.slice(0, 2))).toEqual(section.events.map((e) => e.slice(0, 2)));
      expect(playExample(lead, 'second').equals(playExample(section))).toBe(true);
    }
    const guitar = pcm(playExample(c, 'first')),
      rhythm = pcm(playExample(c, 'second')),
      trio = pcm(playExample(c));
    const at = Math.round((rate * slots * 15) / c.bpm);
    expect(peaks(guitar.subarray(0, at))).toBeGreaterThan(1500);
    expect(peaks(guitar.subarray(at))).toBe(0);
    expect(peaks(rhythm.subarray(at))).toBeGreaterThan(2000);
    expect(trio.subarray(at).every((x, i) => x === rhythm[i + at])).toBe(true);
  }
});
test('трио на восемь тактов занимает ровно 20 с, сдвиг циклический и меняет только бас', () => {
  const segments = partsFor(cycle, 18, 3);
  expect(segments.map((s) => s.chapter)).toEqual(order);
  segments.forEach((bar, i) => {
    const chapter = order[i];
    const row = partsFor(lessonChart(book, chapter)!, chapter, 2)[i % 2];
    expect(bar.hits).toEqual(row.hits);
    expect(bar.lead).toEqual(row.lead);
    expect(bar.bass).toEqual(row.bass);
  });
  const main = studioParts(segments, cycle.tempo, 0);
  const n = 480000;
  for (const shift of [-40, 40]) {
    const next = studioParts(segments, cycle.tempo, shift);
    for (const id of roles) {
      expect(next[id].length).toBe(n);
      const d = id === 'bass' ? shift * 24 : 0;
      expect(next[id].every((v, i) => v === main[id][(i + n - d) % n])).toBe(true);
    }
  }
  const out = sum(main, roles).samples;
  expect(peaks(out)).toBeLessThan(0.9);
  expect(peaks(out)).toBeGreaterThan(0.2);
  expect(Math.abs(out.reduce((a, b) => a + b, 0) / n)).toBeLessThan(0.003);
  expect(sum(main, ['bass']).samples.every((v, i) => v === main.bass[i])).toBe(true);
  expect(studioParts(segments, 120, 0).bass.length).toBe(16 * rate);
});
