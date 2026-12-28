import { expect, it } from 'vitest';
import { importer, Settings } from '@coderline/alphatab';
import { workById } from '../server/press';
import { cycleFor } from '../server/school/score-books';
import { assemble, desks, named, players, unit } from '../src/school/orchestra/parts';
import { chamber, mix, rate } from '../src/school/orchestra/sound';
import { allParts } from '../src/school/orchestra/xml';
const cycle = cycleFor(workById('p91')!, 18)!;
const voices = assemble(cycle);
it('передаёт тему от гитары и возвращает на октаву выше в 10 с', () => {
  expect(voices.flute[4].map((x) => x.pitch)).toEqual(voices.guitar[0].map((x) => x.pitch + 12));
  expect(named(voices.clarinet[1][0].pitch, 'clarinet', true)).toBe('E4');
  expect(named(voices.clarinet[1].at(-1)!.pitch, 'clarinet', true)).toBe('C♯4');
  expect(voices.horn[4].map((a) => named(a.pitch, 'horn', true))).toEqual(['B3', 'A3']);
  expect(desks.flatMap((d) => voices[d][7].filter((n) => n.at === 8).map((x) => x.pitch)).sort()).toEqual([
    48, 55, 60, 64, 72,
  ]);
});
it('семь партитур можно прочесть обратно без смещения высот и долей', () => {
  const files = allParts(voices);
  expect(files).toHaveLength(7);
  files.forEach(([, text], i) => {
    const doc = importer.ScoreLoader.loadScoreFromBytes(new TextEncoder().encode(text), new Settings());
    expect(doc.tempo).toBe(96);
    expect(doc.tracks).toHaveLength(i ? 1 : 6);
    doc.tracks.forEach((t, j) => {
      const d = desks[i ? i - 1 : j],
        st = t.staves[0];
      expect(st.displayTranspositionPitch || 0).toBe(-players[d].shift || 0);
      expect(st.bars).toHaveLength(8);
      for (const [k, b] of st.bars.entries()) {
        const beats = b.voices[0].beats;
        expect(beats.reduce((sum, x) => sum + x.playbackDuration, 0)).toBe(3840);
        expect(
          beats.flatMap((x) =>
            x.notes.map((n) => [x.playbackStart / 240, x.playbackDuration / 240, n.realValue]),
          ),
        ).toEqual(voices[d][k].map((n) => [n.at, n.length, n.pitch]));
      }
    });
  });
});
it('экспортирует 20 секунд без перегруза, инструмент в паузах строго молчит', () => {
  const audio = chamber(voices);
  const { samples } = mix(audio);
  expect(samples.length).toEqual(20 * rate);
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    let top = 0;
    for (const d of desks) top += Math.abs(audio[d][i]);
    peak = Math.max(peak, top);
  }
  expect(peak).toBeLessThan(1);
  expect(peak).toBeGreaterThan(0.2);
  for (const d of desks) {
    voices[d].forEach((notes, b) => {
      let t = 0;
      const part = audio[d].subarray(16 * unit * rate * b, 16 * unit * rate * (b + 1));
      for (const { at, length } of notes) {
        expect(part.subarray(t, at * unit * rate).some(Boolean)).toBe(false);
        t = rate * unit * (at + length);
        expect(part.subarray(at * unit * rate, t).some((x) => Math.abs(x) > 0.01)).toBe(true);
      }
      expect(part.subarray(t).some(Boolean)).toBe(false);
    });
  }
});
