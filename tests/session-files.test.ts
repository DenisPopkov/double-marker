import { expect, it } from 'vitest';
import { cycleFor } from '../server/school/score-books';
import { workById } from '../server/press';
import {
  assembleTakes,
  encode24,
  studioRate,
  takeFile,
  parts,
  studioSamples,
  memo,
} from '../src/school/session/takes';
const score = cycleFor(workById('p89')!, 18)!;
const tracks = assembleTakes(score);
const get = (b: Uint8Array, i: number) => {
  const at = i * 3 + 44;
  return ((b[at] << 8) | (b[at + 1] << 16) | (b[at + 2] << 24)) >> 8;
};
it('отсчёт в сопровождении, у DI перед первой нотой 150 тысяч пустых отсчётов', () => {
  const { BED, DI, AMP } = tracks;
  expect(studioSamples).toBe(1200000);
  expect(DI.slice(0, 150000).some((v) => v !== 0)).toBe(false);
  expect(DI.slice(150000, 150256).some((v) => v !== 0)).toBe(true);
  for (let tick = 0; tick < 4; tick++)
    expect(BED.slice(tick * 30000, tick * 30000 + 200).some(Boolean)).toBe(true);
  expect(DI.slice(21.25 * studioRate, 22.1875 * studioRate).some(Boolean)).toBe(true);
  expect(DI.slice(22.1875 * studioRate).some(Boolean)).toBe(false);
  expect(BED.slice(22.5 * studioRate).some(Boolean)).toBe(false);
  expect(AMP.slice(22.5 * studioRate).some(Boolean)).toBe(true);
  expect(AMP.slice(24 * studioRate).some(Boolean)).toBe(false);
  expect(memo.split('\n').length).toBeGreaterThan(9);
});
it('все четыре монофайла PCM 24/48 совпадают по размеру, диапазону и разметке', () => {
  for (const id of parts) {
    expect(takeFile(id)).toBe('Rain_T01_v01_' + id + '.wav');
    const bytes = encode24(tracks[id]);
    const view = new DataView(bytes.buffer);
    expect(bytes.byteLength).toBe(3600044);
    expect(view.getUint16(22, true)).toBe(1);
    expect(view.getUint32(24, true)).toBe(48000);
    expect(view.getUint16(32, true)).toBe(3);
    expect(view.getUint16(34, true)).toBe(24);
    expect(view.getUint32(40, true)).toBe(3600000);
    expect(tracks[id].every((v) => Number.isFinite(v) && Math.abs(v) < 0.9)).toBe(true);
  }
  const odd = encode24(Float32Array.of(-1, 0, 0.5));
  expect(odd).toHaveLength(54);
  expect(get(odd, 0)).toBe(-8388608);
  expect(get(odd, 2)).toBe(4194304);
  expect(() => encode24(Float32Array.of(1))).toThrow();
});
it('амплитуды AMP + BED в точности дают REF и после экспорта в 24 бита', () => {
  const a = encode24(tracks.AMP),
    b = encode24(tracks.BED),
    r = encode24(tracks.REF);
  let worst = 0;
  for (let i = 0; i < studioSamples; i++) worst = Math.max(worst, Math.abs(get(a, i) + get(b, i) - get(r, i)));
  expect(worst).toBe(0);
});
it('прекращает экспорт при изменении формы этюда', () => {
  expect(() => assembleTakes({ ...score, tempo: 120 })).toThrow();
  expect(() => assembleTakes({ ...score, tracks: score.tracks.slice(0, 1) })).toThrow();
});
