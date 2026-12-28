import { describe, it, expect } from 'vitest';
import { pieces } from '../server/school/pieces';
import { genres, mod, parseBar, beats, chords } from '../src/school/band/spec';
import { layout, swingAt, gripFor, sharp } from '../src/school/band/model';
import { rate, renderBand } from '../src/school/band/render';
import { accents, settings, controls, extract, master, stereo, stems } from '../src/school/band/mixer';
import { unzipSync } from 'fflate';
import { standard } from '../src/academy/model';
import { measured } from '../src/school/practice/recording';
describe('Четыре ступени игры в группе', () => {
  it('25 комплектов на стиль, три разных партии в плюс к опорам и собственные задания', () => {
    for (const style of genres) expect(pieces.filter((p) => p.style === style)).toHaveLength(25);
    expect(new Set(pieces.flatMap((p) => p.tasks)).size).toBe(1200);
    expect(pieces.reduce((n, p) => n + p.chords.length, 0)).toBe(3616);
    for (const p of pieces)
      for (const line of [p.melody, p.solo])
        expect(line.some((t) => parseBar(t, beats[p.meter]).some((n) => n.midi))).toBe(true);
  });
  it('все 14 400 транспозиций сохраняют такты и могут быть сыграны на шестиструнке', () => {
    for (const p of pieces)
      for (let i = -5; i <= 6; i++)
        for (let level = 0; level < 4; level++) {
          const score = layout(p, level, i);
          expect(score.bars).toHaveLength(p.chords.length);
          expect(score.cells.at(-1)!.until).toBeCloseTo(score.duration);
          expect(
            score.cells.every(
              (c, k) =>
                (k === 0 ? c.at === 0 : Math.abs(score.cells[k - 1].until - c.at) < 0.0001) &&
                c.until > c.at &&
                c.attack.every(
                  (a) => a.fret! >= 0 && a.fret! <= 22 && a.note === standard[6 - a.string!] + a.fret!,
                ),
            ),
          ).toBe(true);
          if (level > 1) {
            const input = (level === 2 ? p.melody : p.solo).flatMap((s) => parseBar(s, score.size));
            expect(
              score.cells.every((c, k) =>
                input[k].midi === null ? !c.attack.length : input[k].midi! + i === c.attack[0].note,
              ),
            ).toBe(true);
          }
        }
  },90000);
  it('по двенадцать форм каждого аккорда, квинты в басу', () => {
    for (const [q, intervals] of Object.entries(chords))
      for (let root = 0; root < 12; root++) {
        const grip = gripFor('C' + q, root, sharp);
        const offsets = grip.notes.map((v) => mod(v.note - root));
        expect(offsets[0]).toBe(0);
        expect(
          intervals.filter((v) => intervals.length < 5 || v !== 7).every((n) => offsets.includes(mod(n))),
        ).toBe(true);
        if (q === '5') expect(grip.notes.map((n) => n.note)).toEqual([40 + mod(root - 4), 47 + mod(root - 4)]);
      }
  });
  it('табулатура, свинг, клик и группировка нечётных тактов', () => {
    expect(accents('7/8').strong).toEqual([0, 2, 4]);
    expect(accents('5/4').strong).toEqual([0, 6]);
    expect(accents('6/8').strong).toEqual([0, 3]);
    expect(swingAt(2, true)).toBeCloseTo(8 / 3);
    expect(swingAt(16, true)).toBe(16);
    for (const p of pieces) for (const b of layout(p, 1, 0).bars) expect((b.at * 2) % beats[p.meter]).toBe(0);
  });
  it('1200 миксов, независимые дорожки, пиковый уровень и время', () => {
    for (const p of pieces)
      for (let level = 0; level < 4; level++) {
        const s = layout(p, level, level - 2),
          waves = renderBand(p, s, p.bpm);
        expect(waves).toHaveLength(4);
        for (const w of waves) {
          expect(w.samples.length).toBe(Math.round(s.seconds * rate));
          let peak = 0,
            sum = 0;
          for (let i = 0; i < w.samples.length; i += 11) {
            const v = w.samples[i];
            peak = Math.max(peak, Math.abs(v));
            sum += v * v;
          }
          expect(peak).toBeLessThan(0.44);
          expect(sum).toBeGreaterThan(5);
        }
      }
  }, 240000);
  it('стереопанорама, мьют, соло, сохранение фрагмента и отдельные WAV', async () => {
    const p = pieces[1],
      score = layout(p, 3, 1),
      w = renderBand(p, score, 100),
      short = extract(w, 0, 2.4);
    const rows = controls();
    rows[3].solo = true;
    rows[3].pan = 1;
    const mix = settings(rows),
      out = stereo(short, mix);
    expect(mix.tracks.slice(0, 3)).toEqual([0, 0, 0]);
    expect(measured({ rate, samples: out.left }).top).toBeLessThan(0.0001);
    expect(measured({ rate, samples: out.right }).top).toBeGreaterThan(0.02);
    const wav = new DataView(await master(short, mix).arrayBuffer());
    expect(wav.byteLength).toBe(rate * 2.4 * 4 + 44);
    expect(wav.getUint16(22, true)).toBe(2);
    const zip = unzipSync(
      new Uint8Array(await (await stems(short, ['1', '2', '3', '4'], 'Сессия')).arrayBuffer()),
    );
    expect(Object.keys(zip)).toHaveLength(5);
    expect(zip['track-04.wav'].length).toBe(rate * 2.4 * 2 + 44);
    rows[3].mute = true;
    expect(() => master(short, settings(rows))).toThrow();
  });
});
