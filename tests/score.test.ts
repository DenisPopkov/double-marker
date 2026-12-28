import { describe, it, expect } from 'vitest';
import { pitch } from '../src/academy/model';
import {
  barAction,
  fromPhrase,
  sampleScore,
  convertMeter,
  safeScore,
  size,
  place,
  fragments,
  tunings,
  marks,
  type Cell,
  type Chart,
  type Mark,
} from '../src/score/model';
import { phrases } from '../src/performance/phrases';
import { importAlpha, guitarPro, notation } from '../src/score/alpha';
import { midi, xml, importMidi } from '../src/score/interchange';
function pitches(c: Chart) {
  return c.tracks.map((t) =>
    t.bars.map((row) =>
      row.map((x) => [x.at, x.len, x.fingers.map(([s, f]) => pitch(s, f, t.tuning)).sort((a, b) => a - b)]),
    ),
  );
}
describe('Партитуры', () => {
  it('сохраняет все учебные атаки при переходе в редактор', () => {
    for (const p of phrases) {
      const c = fromPhrase(p);
      expect(safeScore(c), p.key).toBe(true);
      expect(c.tracks[0].bars.flat()).toHaveLength(p.aims.length);
    }
  });
  it('правильно разбивает долгие ноты и пустоты, не убирает следующую атаку', () => {
    const cell: Cell = { at: 0, len: 11, fx: 'normal', fingers: [[2, 5]] };
    for (let at = 0; at < 24; at++)
      for (let len = 1; len <= 24 - at; len++) {
        const fs = fragments([{ ...cell, at, len }], 24);
        expect(fs.reduce((n, x) => n + x.unit, 0)).toBe(24);
        expect(fs.filter((x) => x.cell).reduce((n, x) => n + x.unit, 0)).toBe(len);
        for (const f of fs) expect([1, 2, 4, 8, 16]).toContain(f.duration);
      }
    const row = place([cell, { ...cell, at: 12, len: 4 }], { ...cell, at: 5 }, 16);
    expect(row.map((x) => x.len)).toEqual([5, 7, 4]);
  });
  it('дублирует такты независимо и меняет размер на всех дорожках', () => {
    const c = sampleScore();
    barAction(c, 0, 'clone');
    c.tracks[0].bars[1][0].fingers[0][1] = 9;
    expect(c.tracks[0].bars[0][0].fingers[0][1]).toBe(0);
    convertMeter(c, '7/8');
    expect(size(c)).toBe(14);
    expect(safeScore(c)).toBe(true);
    c.tracks[0].bars[0][0].fingers.push([1, 3]);
    expect(safeScore(c)).toBe(false);
  });
  it('рендерит ноты для каждого доступного приёма', () => {
    const c = sampleScore();
    c.title = 'Линия <img/> & свет';
    let i = 0;
    while (c.tracks[0].bars.flat().length < Object.keys(marks).length)
      for (const t of c.tracks) t.bars.push(structuredClone(t.bars[0]));
    for (const n of Object.keys(marks)) c.tracks[0].bars.flat()[i++].fx = n as Mark;
    const svg = notation(c).join('');
    expect(svg).toContain('class="at"');
    expect(svg).not.toContain('<img/>');
    expect(safeScore(importAlpha(guitarPro(c)).score)).toBe(true);
  });
  for (const [name, write, read] of [
    ['MIDI', midi, importMidi],
    ['GP7', guitarPro, importAlpha],
    ['MusicXML', xml, importAlpha],
  ] as const) {
    it(name + ' возвращает ритм, гармонию, струны при поддержке и кириллицу', () => {
      const c = sampleScore();
      c.tracks[0].tuning = tunings['Drop D'];
      c.tracks[1].bars[0][0].len = 5;
      c.title = 'Привет & ночь';
      c.tempo = 113;
      const d = read(write(c)).score;
      expect(d.title).toBe(c.title);
      expect(d.tempo).toBe(c.tempo);
      expect(pitches(d)).toEqual(pitches(c));
      expect(d.tracks.map((t) => t.name)).toEqual(c.tracks.map((t) => t.name));
      if (name !== 'MIDI') expect(d.tracks[0].tuning).toEqual(c.tracks[0].tuning);
    });
  }
  it('отсекает поврежденные файлы до добавления в историю', () => {
    for (const x of [
      null,
      [],
      { format: 'dm-score-1' },
      { ...sampleScore(), meter: 'valueOf' },
      { ...sampleScore(), tracks: [] },
    ])
      expect(safeScore(x)).toBe(false);
    expect(() => importAlpha(new Uint8Array(4194305))).toThrow();
    expect(() => importMidi(new Uint8Array(2))).toThrow();
  });
});
