import { describe, expect, it } from 'vitest';
import { frequency } from '../src/music/guitar';
import {
  bar,
  beatCount,
  capacity,
  describeLength,
  eventAt,
  exampleBar,
  fitBar,
  meters,
  quarter,
  renderBar,
  rhythmFromQuery,
  rhythmTone,
  seconds,
  ticks,
  values,
} from '../src/music/rhythm';

const [duple, triple, common, compound] = meters;
const size = Object.keys(values);

describe('Один такт, три синхронные записи', () => {
  it('задаёт 24 деления в четверти и точные отношения длительностей', () => {
    expect(quarter).toBe(24);
    expect(Object.fromEntries(size.map((id) => [id, ticks(id, common)]))).toEqual({
      whole: 96,
      half: 48,
      quarter: 24,
      eighth: 12,
      sixteenth: 6,
      'dotted-half': 72,
      'dotted-quarter': 36,
      'dotted-eighth': 18,
      triplet: 24,
      rest: 96,
      'rest-half': 48,
      'rest-quarter': 24,
      'rest-eighth': 12,
      'rest-sixteenth': 6,
    });
    expect(meters.map((m) => capacity(m))).toEqual([48, 72, 96, 72]);
    expect(meters.map((m) => ticks('rest', m))).toEqual([48, 72, 96, 72]);
    expect(meters.map((m) => seconds(capacity(m), m, 60))).toEqual([2, 3, 4, 2]);
    expect(seconds(quarter, common, 120)).toBe(0.5);
    expect(seconds(quarter * 1.5, compound, 120)).toBe(0.5);
    expect(seconds(quarter, compound, 120)).toBeCloseTo(1 / 3, 10);
  });
  it('отмечает все три восьмые триоли на отдельных позициях той же четверти', () => {
    const score = bar(['quarter', 'triplet', 'dotted-eighth', 'sixteenth', 'rest-quarter'], common);
    expect(score.events.map((e) => e.start)).toEqual([0, 24, 32, 40, 48, 66, 72]);
    expect(score.events.map((e) => e.duration)).toEqual([24, 8, 8, 8, 18, 6, 24]);
    expect(score.events.map((e) => e.index)).toEqual([0, 1, 1, 1, 2, 3, 4]);
    expect(score.events.map((e) => e.part)).toEqual([0, 0, 1, 2, 0, 0, 0]);
    expect(score.remaining).toBe(0);
    expect(eventAt(score.events, 23.999)).toBe(0);
    expect(eventAt(score.events, 24)).toBe(1);
    expect(eventAt(score.events, 32)).toBe(2);
    expect(eventAt(score.events, 96)).toBe(-1);
    expect(eventAt([], 0)).toBe(-1);
    expect(beatCount(8, common)).toBe('1/3');
    expect(beatCount(8, compound)).toBe('2/9');
    expect(beatCount(36, common)).toBe('3/2');
    expect(beatCount(36, compound)).toBe('1');
    expect(beatCount(0, compound)).toBe('0');
  });
  it.each(meters)('для размера $name проверяет все длительности и все временные границы', (meter) => {
    for (const id of size) {
      if (ticks(id, meter) > capacity(meter)) {
        expect(() => exampleBar(id, meter)).toThrow(RangeError);
        continue;
      }
      const seq = exampleBar(id, meter);
      expect(seq[0]).toBe(id);
      const { events, remaining, used } = bar(seq, meter);
      expect(remaining).toBe(0);
      expect(used).toBe(capacity(meter));
      for (const [index, event] of events.entries()) {
        expect(describeLength(event, meter).length).toBeGreaterThan(28);
        expect(eventAt(events, event.start)).toBe(index);
        expect(eventAt(events, event.start + event.duration - 1e-4)).toBe(index);
        expect(event.start + event.duration).toBe(events[index + 1]?.start ?? used);
      }
    }
    expect(() => bar(['rest', 'sixteenth'], meter)).toThrow(RangeError);
    expect(bar([], meter)).toEqual({ events: [], used: 0, remaining: capacity(meter) });
  });
  it('при смене размера сохраняет возможное начало собственного такта и перестраивает примеры', () => {
    expect(exampleBar('dotted-quarter', compound)).toEqual(['dotted-quarter', 'dotted-quarter']);
    const original = ['half', 'eighth', 'eighth', 'quarter'];
    expect(fitBar(original, triple, true)).toEqual(['half', 'eighth', 'eighth']);
    expect(fitBar(original, duple, true)).toEqual(['half']);
    expect(fitBar(original, common, false)).toEqual(['half', 'half']);
    expect(fitBar(['whole'], duple, false)).toEqual(['quarter', 'quarter']);
    expect(fitBar(['whole'], duple, true)).toEqual([]);
    expect(fitBar(['rest'], triple, true)).toEqual(['rest']);
    expect(original).toHaveLength(4);
  });
  it('безопасно читает настройки и игнорирует невозможные значения', () => {
    const read = (q: string) => rhythmFromQuery(new URLSearchParams(q));
    const defaults = read('');
    expect(read('meter=6/8&value=dotted-quarter&bpm=120')).toEqual({
      meter: compound,
      sequence: ['dotted-quarter', 'dotted-quarter'],
      bpm: 120,
    });
    expect(read('meter=4/4&value=eighth&bpm=40').sequence).toHaveLength(8);
    expect(read('meter=2/4&value=whole&bpm=200')).toEqual({
      meter: duple,
      sequence: ['quarter', 'quarter'],
      bpm: 200,
    });
    expect(read('meter=9/16&value=__proto__&bpm=201')).toEqual(defaults);
    expect(read('bpm=55.5&value=constructor')).toEqual(defaults);
    expect(() => ticks('toString', common)).toThrow(RangeError);
    expect(() => seconds(-1, common, 80)).toThrow(RangeError);
    expect(() => beatCount(1.5, common)).toThrow(RangeError);
    for (const bpm of [NaN, Infinity, 39, 200.1, 500, 85.5])
      expect(() => seconds(0, common, bpm)).toThrow(RangeError);
  });
});

describe('Синтез одной ля и метронома', () => {
  const rate = 12000;
  const audible = (data: Float32Array) => data.some((n) => Math.abs(n) > 0.0001);
  const crossings = (data: Float32Array) => data.reduce((n, v, i) => n + Number(v > 0 && data[i - 1] <= 0), 0);
  it('использует второй лад третьей струны, 220 Гц и реальную продолжительность ноты', () => {
    expect(rhythmTone).toMatchObject({ string: 3, fret: 2, midi: 57 });
    expect(frequency(rhythmTone.midi)).toBe(220);
    const wave = renderBar(['quarter', 'rest-quarter', 'half'], common, 60, false, true, rate);
    expect(wave.length).toBe(4 * rate);
    expect(crossings(wave.slice(0, rate))).toBe(220);
    expect(audible(wave.slice(rate, rate * 2))).toBe(false);
    expect(audible(wave.slice(2 * rate, 3 * rate))).toBe(true);
    expect(wave[wave.length - 1]).toBeCloseTo(0, 6);
  });
  it.each(meters)('отделяет звук от щелчков в $name и выделяет первую долю', (meter) => {
    const wave = renderBar(['rest'], meter, 60, true, true, rate);
    expect(wave.length).toBe(meter.beats * rate);
    for (let beat = 0; beat < meter.beats; beat++) {
      const start = beat * rate;
      expect(audible(wave.slice(start, start + rate * 0.045))).toBe(true);
      expect(audible(wave.slice(start + rate * 0.045, start + rate))).toBe(false);
      expect(crossings(wave.slice(start, start + rate * 0.04))).toBe(beat === 0 ? 60 : 40);
    }
    expect(audible(renderBar(['rest'], meter, 40, false, true, rate))).toBe(false);
    expect(audible(renderBar(exampleBar('eighth', meter), meter, 200, false, false, rate))).toBe(false);
  });
  it('не обрезает триоли, не выходит за пределы амплитуды и не запускает незаполненный такт', () => {
    const sequence = exampleBar('triplet', common);
    for (const bpm of [40, 87, 131, 200]) {
      const wave = renderBar(sequence, common, bpm, true, true, 22050);
      expect(wave.length).toBe(Math.round((22050 * 240) / bpm));
      expect(wave.every((v) => Number.isFinite(v) && Math.abs(v) < 1)).toBe(true);
      const notes = renderBar(sequence, common, bpm, false, true, rate);
      for (const event of bar(sequence, common).events) {
        const start = Math.round(seconds(event.start, common, bpm) * rate);
        expect(notes[start]).toBeCloseTo(0, 6);
        expect(audible(notes.slice(start + 1, start + 200))).toBe(true);
      }
    }
    expect(() => renderBar(['quarter'], common, 120, true, true, rate)).toThrow(RangeError);
    expect(() => renderBar(['whole'], common, 120, true, true, 0)).toThrow(RangeError);
  });
});
