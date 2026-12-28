import { expect, it } from 'vitest';
import {
  add,
  attempts,
  bypassRig,
  chain,
  change,
  effectList,
  effects,
  factory,
  initialRig,
  maxPedals,
  move,
  pedal,
  preamp,
  question,
  type Rig,
} from '../src/music/rig';
import { bankSize, jsonLimit, readBank, readPreset, writePreset } from '../src/music/rig-presets';
import {
  chamber,
  compare,
  measure,
  normalizeIR,
  peakLimit,
  peaks,
  shape,
  speakerImpulse,
  tail,
  toDb,
  toGain,
} from '../src/music/rig-signal';
import { localKind } from '../src/music/rig-player';

it('Порядок цепи сохранён до и после предусилителя, изменения не повреждают другой канал', () => {
  const original = initialRig(),
    od = add(original, 'drive', 'input'),
    a = add(od, 'delay', 'loop');
  const order = (r: Rig) => chain(r).map((p) => (p === preamp ? p : p.type));
  const b = move(a, 2, -1);
  expect(order(a)).toEqual(['drive', preamp, 'delay']);
  expect(order(b)).toEqual(['drive', 'delay', preamp]);
  expect(b.split).toBe(2);
  const c = move(b, 2, -1);
  expect(c).toEqual(a);
  expect(move(a, 0, -1)).toBe(a);
  expect(change(a, 1, null)).toBe(a);
  expect(change(a, 0, null).split).toBe(0);
  const off = change(a, 2, { ...a.pedals[1], on: false });
  expect(off.pedals[1].on).toBe(false);
  expect(a.pedals[1].on).toBe(true);
  expect(original.pedals).toHaveLength(0);
  const full = effectList.reduce((rig, key) => add(rig, key, 'loop'), original);
  expect(full.pedals).toHaveLength(maxPedals);
  expect(add(full, 'boost', 'input')).toBe(full);
});

it('Все авторские пресеты, ручки и границы параметров восстанавливаются из JSON', () => {
  expect(new Set(factory.map((v) => v.style)).size).toBe(12);
  expect(new Set(factory.map((v) => JSON.stringify(v.rig))).size).toBe(12);
  expect(effectList).toHaveLength(15);
  for (const { rig, name } of factory) expect(readPreset(writePreset({ rig, name }))).toEqual({ rig, name });
  for (const type of effectList) {
    const definition = effects[type];
    expect(definition.knobs).toHaveLength(3);
    for (const key of ['min', 'initial', 'max'] as const) {
      const rig = add(initialRig(), type, 'input');
      definition.knobs.forEach((k, i) => {
        rig.pedals[0].values[i] = k[key];
      });
      const preset = { name: definition.name, rig };
      expect(readPreset(writePreset(preset)), type).toEqual(preset);
    }
  }
});

it('Импорт не принимает ссылки, произвольные объекты, неверные диапазоны, неполные настройки и дубли', () => {
  const preset = { name: 'Соло №3', rig: add(initialRig(), 'chorus', 'input') };
  const clean = writePreset(preset);
  expect(readBank(null)).toEqual([]);
  expect(readBank(JSON.stringify([preset]))).toEqual([preset]);
  expect(readBank(JSON.stringify([preset, preset]))).toBeUndefined();
  expect(
    readBank(
      JSON.stringify(Array.from({ length: bankSize + 1 }, (_, name) => ({ ...preset, name: String(name) }))),
    ),
  ).toBeUndefined();
  const invalid = [
    'null',
    'not JSON',
    clean + ' '.repeat(jsonLimit),
    clean.replace('Соло №3', '<a>'),
    clean.replace('Соло №3', 'https://example.com'),
    clean.replace('"preset":', '"__proto__":{}, "preset":'),
    clean.replace('"amp":', '"ir":"someFile.wav","amp":'),
    clean.replace('"chorus"', '"constructor"'),
    clean.replace('"source"', '"__proto__"'),
    clean.replace('"gain": 3', '"gain": 3.01'),
    clean.replace('"split": 1', '"split": 3'),
    clean.replace('"on": true', '"on": 1'),
    clean.replace('4.5', '-1'),
    clean.replace('4.5', '4.51'),
    clean.replace('4.5', '1e9999'),
    clean.replace('rig-v1', 'rig-v2'),
  ];
  for (const text of invalid) expect(readPreset(text), text.slice(0, 35)).toBeUndefined();
  expect(() =>
    writePreset({ ...preset, rig: { ...preset.rig, pedals: Array(9).fill(pedal('drive')) } }),
  ).toThrow();
});

it('В викторине ровно одна включённая педаль и четыре разных ответа без повтора прошлой задачи', () => {
  for (const previous of attempts)
    for (let i = 0; i < 20; i++) {
      const item = question(previous, () => i / 20);
      expect(item.correct).not.toBe(previous);
      expect(item.options).toContain(item.correct);
      expect(new Set(item.options).size).toBe(4);
      expect(item.rig.pedals).toHaveLength(1);
      expect(item.rig.pedals[0]).toMatchObject({ on: true, type: item.correct });
      expect(item.rig.amp.type).toBe('off');
      expect(item.rig.cabinet).toBe('off');
    }
});
it('У выровненных каналов одинаковый RMS и достаточный запас для пиков обоих сигналов', () => {
  const a = measure(new Float32Array([0.1, 0.1, -0.1, 0.1]));
  const b = measure(new Float32Array([7, ...Array(99).fill(0)]));
  const gain = compare(a, b, true);
  expect(gain.equal).toBe(true);
  expect(gain.A * a.rms).toBeCloseTo(gain.B * b.rms, 12);
  expect(gain.B * b.peak).toBeCloseTo(peakLimit, 10);
  expect(gain.A * a.peak).toBeLessThanOrEqual(peakLimit);
  const flat = compare(a, b, false);
  expect(flat.equal).toBe(false);
  expect(flat.A).toEqual(flat.B);
  expect(compare(a, { rms: 0, peak: 0 }, true)).toEqual({ equal: false, A: 1, B: 1 });
  expect(toDb(toGain(-9))).toBeCloseTo(-9, 12);
  expect(peaks(Float32Array.of(0, 1, -0.5, 0), 2)).toEqual([0.94, 0.47]);
  expect(() => measure(Float32Array.of(NaN))).toThrow();
});
it('Свёртка отбрасывает начальную тишину импульса и нормирует энергию', () => {
  const ir = normalizeIR(Float32Array.of(0, 0, 0.0001, 3, 4));
  expect(ir.length).toBe(2);
  expect(ir[0]).toBeCloseTo(0.6, 6);
  expect(ir[1]).toBeCloseTo(0.8, 6);
  expect(() => normalizeIR(new Float32Array(100))).toThrow();
  const room = chamber(24000, 0.5);
  const first = speakerImpulse(24000, 'open', 'axis'),
    stack = speakerImpulse(24000, 'stack', 'axis'),
    distant = speakerImpulse(24000, 'open', 'room');
  for (const signal of [room, first, stack, distant])
    expect(signal.reduce((n, x) => n + x * x, 0)).toBeCloseTo(1, 6);
  expect(room).toEqual(chamber(24000, 0.5));
  expect(distant.length).toBeGreaterThan(first.length);
  expect(stack).not.toEqual(first);
});
it('Нелинейные модели различают мягкую и жёсткую границу и асимметричный фузз', () => {
  const soft = shape(2, 'soft'),
    clip = shape(2, 'clip'),
    fuzz = shape(50, 'fuzz', 0.02);
  expect(soft[6144]).toBeCloseTo(Math.tanh(1), 6);
  expect(clip[6144]).toEqual(1);
  expect(soft[2048]).toEqual(-soft[6144]);
  expect(fuzz[4112]).toEqual(0);
  expect(fuzz[0]).toBeCloseTo(-0.74, 5);
  expect(fuzz[8192]).toEqual(1);
});
it('Затухания учитывают петлю задержки и IR, пропускают выключенные педали, имеют общий предел', () => {
  const rig = add(bypassRig(), 'delay', 'input');
  rig.pedals[0].values = [370, 0, 50];
  expect(tail(rig)).toBeCloseTo(0.37);
  rig.pedals[0].values = [900, 78, 100];
  expect(tail(rig)).toBe(4);
  rig.pedals[0].on = false;
  expect(tail(rig)).toBe(0);
  expect(tail({ ...rig, cabinet: 'ir' }, 0.82)).toBe(0.82);
});
it('Локальная запись определяется по заголовку, а не расширению имени', () => {
  expect(localKind(Buffer.from('RIFF****WAVE'))).toBe('wav');
  expect(localKind(Buffer.from('ID3'))).toBe('mp3');
  expect(localKind(Uint8Array.of(255, 251, 144, 100))).toBe('mp3');
  for (const raw of [Buffer.from('RIFF****WEBP'), Buffer.from('not.wav'), Uint8Array.of(255, 241, 80, 128)])
    expect(localKind(raw)).toBeUndefined();
});
