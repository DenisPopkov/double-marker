import { frequency, noteAt } from './guitar';

export const quarter = 24;
export const meters = [
  { name: '2/4', beats: 2, beatTicks: quarter },
  { name: '3/4', beats: 3, beatTicks: quarter },
  { name: '4/4', beats: 4, beatTicks: quarter },
  { name: '6/8', beats: 2, beatTicks: quarter * 1.5 },
] as const;
export type Meter = (typeof meters)[number];

type SymbolKind = 'whole' | 'half' | 'quarter' | 'eighth' | 'sixteenth';
type Notation = {
  title: string;
  kind: SymbolKind;
  dots?: boolean;
  rest?: boolean;
  triplet?: boolean;
  fullBar?: boolean;
};
export const values: Record<string, Notation> = {
  whole: { title: 'Целая', kind: 'whole' },
  half: { title: 'Половинная', kind: 'half' },
  quarter: { title: 'Четверть', kind: 'quarter' },
  eighth: { title: 'Восьмая', kind: 'eighth' },
  sixteenth: { title: 'Шестнадцатая', kind: 'sixteenth' },
  'dotted-half': { title: 'Половинная с точкой', kind: 'half', dots: true },
  'dotted-quarter': { title: 'Четверть с точкой', kind: 'quarter', dots: true },
  'dotted-eighth': { title: 'Восьмая с точкой', kind: 'eighth', dots: true },
  triplet: { title: 'Триоль восьмыми', kind: 'eighth', triplet: true },
  rest: { title: 'Пауза на такт', kind: 'whole', rest: true, fullBar: true },
  'rest-half': { title: 'Половинная пауза', kind: 'half', rest: true },
  'rest-quarter': { title: 'Четвертная пауза', kind: 'quarter', rest: true },
  'rest-eighth': { title: 'Пауза на восьмую', kind: 'eighth', rest: true },
  'rest-sixteenth': { title: 'Пауза на шестнадцатую', kind: 'sixteenth', rest: true },
};

const lengths: Record<SymbolKind, number> = { whole: 96, half: 48, quarter: 24, eighth: 12, sixteenth: 6 };
export const capacity = (meter: Meter) => meter.beats * meter.beatTicks;
export function ticks(id: string, meter: Meter) {
  if (!Object.hasOwn(values, id)) throw new RangeError('Неизвестная длительность');
  const value = values[id];
  if (value.fullBar) return capacity(meter);
  if (value.triplet) return quarter;
  return lengths[value.kind] * (value.dots ? 1.5 : 1);
}

export type Moment = {
  start: number;
  duration: number;
  index: number;
  name: string;
  item: Notation;
  part: number;
};

export function bar(sequence: readonly string[], meter: Meter) {
  const events: Moment[] = [];
  let at = 0;
  for (const [index, id] of sequence.entries()) {
    const size = ticks(id, meter);
    if (at + size > capacity(meter)) throw new RangeError('В такте нет места для этой длительности');
    const item = values[id];
    const count = item.triplet ? 3 : 1;
    for (let part = 0; part < count; part++) {
      events.push({
        start: at,
        duration: size / count,
        index,
        item,
        part,
        name: item.triplet ? 'Нота триоли ' + (part + 1) : item.title,
      });
      at += size / count;
    }
  }
  return { events, used: at, remaining: capacity(meter) - at };
}

export function exampleBar(id: string, meter: Meter) {
  const out: string[] = [];
  let left = capacity(meter);
  const n = ticks(id, meter);
  if (n > left) throw new RangeError('Длительность больше такта');
  while (left >= n) {
    out.push(id);
    left -= n;
    if (values[id].rest) break;
    if (values[id].dots && left % n !== 0 && left >= lengths[values[id].kind] / 2) {
      const next =
        values[id].kind === 'half' ? 'quarter' : values[id].kind === 'quarter' ? 'eighth' : 'sixteenth';
      out.push(next);
      left -= ticks(next, meter);
    }
  }
  for (const unit of ['quarter', 'eighth', 'sixteenth'])
    while (left >= ticks(unit, meter)) {
      out.push(unit);
      left -= ticks(unit, meter);
    }
  return out;
}

export function seconds(tick: number, meter: Meter, bpm: number) {
  if (!Number.isFinite(tick) || tick < 0) throw new RangeError('Неверное время');
  if (!Number.isInteger(bpm) || bpm < 40 || bpm > 200) throw new RangeError('Темп от 40 до 200');
  return ((tick / meter.beatTicks) * 60) / bpm;
}

export function eventAt(events: Moment[], tick: number) {
  return events.findIndex((e) => e.start <= tick && tick < e.start + e.duration);
}

export const rhythmTone = noteAt(3, 2);

// A single pitch (A3) is repeated with a gate for each written duration.
// Ticks, playhead, tab and notation all use the same map of starts and ends.
export function renderBar(
  sequence: string[],
  meter: Meter,
  bpm: number,
  clicks: boolean,
  notes: boolean,
  rate: number,
) {
  if (!Number.isInteger(rate) || rate < 8000 || rate > 192000)
    throw new RangeError('Неверная частота дискретизации');
  const score = bar(sequence, meter);
  if (score.remaining !== 0) throw new RangeError('Сначала заполните такт');
  const sampleAt = (tick: number) => Math.round(seconds(tick, meter, bpm) * rate);
  const wave = new Float32Array(sampleAt(capacity(meter)));
  const tau = 2 * Math.PI;
  const hz = frequency(rhythmTone.midi);
  if (notes)
    for (const e of score.events) {
      if (e.item.rest) continue;
      const from = sampleAt(e.start),
        to = sampleAt(e.start + e.duration);
      for (let n = from; n < to; n++) {
        const t = (n - from) / rate;
        const env = Math.min(1, t / 0.003, (to - 1 - n) / rate / 0.016) * Math.exp(-1.2 * t);
        wave[n] = env * (0.27 * Math.sin(t * tau * hz) + 0.085 * Math.sin(t * tau * hz * 2));
      }
    }
  if (clicks)
    for (let beat = 0; beat < meter.beats; beat++) {
      const start = sampleAt(beat * meter.beatTicks);
      for (let n = 0; n < rate * 0.045; n++) {
        const t = n / rate;
        wave[start + n] += 0.23 * Math.sin(tau * (beat === 0 ? 1480 : 980) * t) * Math.exp(-125 * t);
      }
    }
  return wave;
}

export function rhythmFromQuery(params: URLSearchParams) {
  const meter = meters.find((m) => m.name === params.get('meter')) ?? meters[2];
  const value = params.get('value') ?? '';
  const inRange = Object.hasOwn(values, value) && ticks(value, meter) <= capacity(meter);
  const bpm = Number(params.get('bpm'));
  return {
    meter,
    bpm: Number.isInteger(bpm) && bpm >= 40 && bpm <= 200 ? bpm : 80,
    sequence: inRange
      ? exampleBar(value, meter)
      : meter === meters[2]
        ? ['quarter', 'eighth', 'eighth', 'rest-quarter', 'triplet']
        : exampleBar('quarter', meter),
  };
}

export function describeLength(event: Moment, meter: Meter) {
  const item = event.item;
  const note = {
    whole: 'Овал без штиля длится четыре четверти.',
    half: 'Пустой овал со штилем даёт две четверти.',
    quarter: 'Закрашенный овал со штилем даёт четверть.',
    eighth: 'Один флажок на штиле обозначает половину четверти.',
    sixteenth: 'Два флажка на штиле обозначают четверть от четвертной ноты.',
  }[item.kind];
  if (item.fullBar)
    return (
      'Прямоугольник под четвёртой линией обозначает паузу на весь такт ' +
      meter.name +
      '. На табулатуре в это время нет цифр.'
    );
  if (item.rest)
    return 'Пауза длится столько же, сколько соответствующая нота. В табулатуре здесь нет цифры. Продолжайте отсчёт без звука струны.';
  if (item.triplet)
    return 'Скобка с цифрой 3 объединяет три равных звука на месте двух обычных восьмых. Каждый длится треть четверти.';
  if (item.dots) return note + ' Точка справа прибавляет ещё половину этой длительности.';
  return note;
}

// Keep time exact for triplets and compound meters. Decimal display is only
// used for elapsed seconds, never to locate a note in the bar.
export function beatCount(duration: number, meter: Meter) {
  if (!Number.isInteger(duration) || duration < 0) throw new RangeError('Неверная длительность');
  let a = duration,
    b: number = meter.beatTicks;
  while (b) {
    const r = a % b;
    a = b;
    b = r;
  }
  const denominator = meter.beatTicks / a;
  return denominator === 1 ? String(duration / a) : duration / a + '/' + denominator;
}

export function fitBar(sequence: string[], meter: Meter, editing: boolean) {
  if (!editing) {
    const first = sequence[0];
    return exampleBar(first && ticks(first, meter) <= capacity(meter) ? first : 'quarter', meter);
  }
  let free = capacity(meter);
  const next: string[] = [];
  for (const id of sequence) {
    const n = ticks(id, meter);
    if (n > free) break;
    next.push(id);
    free -= n;
  }
  return next;
}
