import { describe, expect, it } from 'vitest';
import {
  adjust,
  encode,
  lookup,
  makeChannel,
  pairs,
  palette,
  properties,
  query,
  readPair,
  search,
  selectors,
  type Tone,
} from '../src/school/tones/bank';
import { spectrum } from '../src/school/tones/profile';
import { courseFor, steelNote } from '../server/school/steel';
import { rigAudio } from '../server/school/rig-source';
import { guitars, type Guitar } from '../src/music/rig';

describe('Сравнение тембров', () => {
  it('все маршруты неповторимы и правка не оставляет сломанных комбинаций', () => {
    expect(palette.length).toBe(864);
    expect(new Set(palette.map(encode)).size).toBe(palette.length);
    expect(new Set(palette.map((t) => JSON.stringify(makeChannel(t)))).size).toBe(palette.length);
    const broken = [];
    for (const tone of palette)
      for (const k of properties)
        for (const v of Object.keys(selectors[k])) {
          const result = adjust(tone, k, v as Tone[typeof k]);
          if (!lookup(encode(result))) broken.push([tone, k, v]);
        }
    expect(broken).toEqual([]);
    for (const { pair } of pairs) expect(readPair(new URLSearchParams(query(pair)))).toEqual(pair);
    expect(readPair(new URLSearchParams('toneA=constructor&toneB=__proto__'))).toBeUndefined();
    expect(search('хамбакер кранч хорус')).toHaveLength(3);
    expect(search('12 струн')).toHaveLength(16);
  });
  it('обе модели совпадают с тремя наборами сэмплов по границам тактов и пауз', () => {
    for (const i of [1, 2, 3]) {
      const clips = (Object.keys(guitars) as Guitar[]).map((g) => rigAudio(g, i));
      expect(new Set(clips.map((f) => f.length)).size).toBe(1);
      for (const f of clips) {
        expect(f.readUInt32LE(24)).toBe(24000);
        expect(f.readUInt32LE(40)).toBe(f.length - 44);
        if (i === 1) expect(f.subarray(44 + 2 * 19000, 44 + 2 * 37000).every((v) => !v)).toBe(true);
      }
    }
  });
  it('проверяет границу удвоения и основной тон двух открытых струн', () => {
    expect([40, 45, 50, 55, 59, 64].map(courseFor)).toEqual([6, 5, 4, 3, 2, 1]);
    for (const note of [45, 64]) {
      const samples = steelNote(note, 19000, 24000, true);
      let best = 0,
        freq = 0;
      for (let cents = -20; cents <= 20; cents++) {
        const step = (2 * Math.PI * 440 * 2 ** ((note - 69 + cents / 100) / 12)) / 24000;
        let x = 0,
          y = 0;
        for (let i = 0; i < samples.length; i++) {
          x += samples[i] * Math.cos(step * i);
          y += samples[i] * Math.sin(step * i);
        }
        if (x * x + y * y > best) {
          best = x * x + y * y;
          freq = cents;
        }
      }
      expect(best).toBeGreaterThan(100);
      expect(Math.abs(freq)).toBeLessThan(6);
    }
  });
  it('проверяет полосы спектра по синусам на трёх частотах дискретизации', () => {
    for (const rate of [24000, 44100, 48000]) {
      const signal = Float32Array.from(
        { length: rate },
        (_, i) =>
          Math.sin((Math.PI * i) / rate) ** 2 *
          (Math.sin((2 * Math.PI * 330 * i) / rate) + 0.5 * Math.sin((2 * Math.PI * 2650 * i) / rate)),
      );
      const distribution = spectrum(signal, rate);
      expect(distribution[1]).toBeCloseTo(80, 1);
      expect(distribution[4]).toBeCloseTo(20, 1);
      expect(distribution.reduce((a, b) => a + b)).toBeCloseTo(100);
    }
  });
});
