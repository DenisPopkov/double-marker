import { expect, it } from 'vitest';
import p78 from '../server/press/series/p78';
import { cycleFor } from '../server/school/score-books';
import { attacks, atFrame, fps, frames, rate, samples, stem, timecode, wave } from '../src/school/film/signal';
const score = cycleFor(p78.book, 18)!;
it('переводит коды в кадры при целых 24 кадрах в секунду', () => {
  expect(fps).toBe(24);
  expect(frames).toBe(576);
  expect(timecode(0)).toBe('00:00:00:00');
  expect(timecode(99)).toBe('00:00:04:03');
  expect(timecode(441)).toBe('00:00:18:09');
  expect(timecode(frames - 1)).toBe('00:00:23:23');
  expect(atFrame(440)).not.toBe(atFrame(441));
  expect(atFrame(558)).toBe('Чёрное поле');
});
it('играет по киношкале двух голосов из учебника', () => {
  expect(score.title).toBe('Сигнал у мола');
  expect(cycleFor(p78.book, 20)).toEqual(score);
  expect(attacks(score, 0).map((n) => n.start)).toEqual([
    18, 36, 54, 99, 117, 126, 180, 198, 207, 216, 243, 252, 270, 306, 324, 342, 360, 387, 396, 414, 441, 468,
    486, 504, 522, 540,
  ]);
  expect(attacks(score, 1).map((n) => n.start)).toEqual([
    0, 36, 72, 108, 180, 198, 252, 270, 288, 324, 396, 414, 432, 468, 504, 540,
  ]);
  const events = attacks(score, 0);
  expect([18, 99, 441].map((i) => events.find((n) => n.start === i)?.midi)).toEqual([57, 65, 64]);
  for (const i of [0, 1]) expect(attacks(score, i).at(-1)?.end).toBe(558);
});
it('сохраняет в WAV ровно 24 с, каждую атаку и все общие паузы без обрезки', async () => {
  const render = [stem(score, 0), stem(score, 1)];
  for (const [i, sound] of render.entries()) {
    expect(sound.length).toBe(rate * 24);
    const wav = Buffer.from(await wave(sound).arrayBuffer());
    expect(wav.readUint32LE(24)).toBe(rate);
    expect(wav.readUInt16LE(34)).toBe(16);
    expect(wav.readUInt32LE(40)).toBe(rate * 24 * 2);
    let stop = 0;
    for (const n of attacks(score, i)) {
      expect(sound.subarray(stop, n.start * samples).every((s) => s === 0)).toBe(true);
      const start = n.start * samples;
      expect(sound.subarray(start, start + samples).some((s) => Math.abs(s) > 0.02)).toBe(true);
      stop = n.end * samples;
    }
    expect(sound.subarray(stop).every((s) => s === 0)).toBe(true);
    for (const [a, b] of [
      [144, 180],
      [558, 576],
    ])
      expect(sound.subarray(a * samples, b * samples).every((x) => x === 0)).toBe(true);
  }
  expect(render[0].every((x, k) => Math.abs(x + render[1][k]) < 1)).toBe(true);
});
