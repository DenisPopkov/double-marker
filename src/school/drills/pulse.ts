import { clickBuffer, type ClickSettings } from '../../music/metronome';
import { meters } from '../../music/rhythm';
import type { Level } from './questions';

export type Cycle = ClickSettings & { bars: boolean[] };
export type Run = {
  bpm: number;
  level: Level;
  calibration: boolean;
  targets: { ms: number; bar: number; part: number }[];
  beats: number;
  interval: number;
  window: number;
  bars: boolean[];
};

export const stepMs = (bpm: number) => 60000 / bpm;
export const sampleAt = (beat: number, bpm: number, rate: number) => Math.round((beat * 60 * rate) / bpm);
export const guideFor = (level: Level) =>
  level === 1 ? [0, 2, 4, 6] : level === 2 ? [0, 1, 2, 3, 4, 5, 6, 7] : [0, 3, 6];

export function createRun(level: Level, bpm: number, calibration = false): Run {
  if (calibration) {
    level = 1;
    bpm = 80;
  }
  if (!Number.isInteger(bpm) || bpm < 40 || bpm > 200) throw new RangeError('Темп от 40 до 200');
  const interval = stepMs(bpm);
  // The first measure gives the pulse. Only the following measures count.
  const bars = calibration
    ? [true, true, true, true]
    : level === 4
      ? [true, true, false, false, true]
      : [true, true, true, true, true];
  const targets = bars.slice(1).flatMap((_, i) =>
    guideFor(level).map((part) => ({
      bar: i + 1,
      part,
      ms: ((i + 1) * 4 + part / 2) * interval,
    })),
  );
  const minGap = level === 2 ? interval / 2 : interval;
  const window = Math.min(calibration ? 265 : 200, Math.floor(minGap * 0.48));
  return { level, bpm, calibration, targets, window, bars, beats: bars.length * 4, interval };
}

export function renderCycle(cycle: Cycle, rate: number, tailSeconds = 0) {
  if (
    !cycle.bars.some(Boolean) ||
    cycle.bars.length > 8 ||
    !Number.isFinite(tailSeconds) ||
    tailSeconds < 0 ||
    tailSeconds > 1
  )
    throw new RangeError('Проверьте цикл');
  const bar = clickBuffer(cycle, rate);
  const duration = cycle.meter.beats;
  const at = (index: number) => sampleAt(index * duration, cycle.bpm, rate);
  const out = new Float32Array(at(cycle.bars.length) + Math.round(rate * tailSeconds));
  // Round each boundary from the origin. Accumulating rounded bar lengths
  // would gradually move the last click relative to a long reference cycle.
  cycle.bars.forEach((audible, index) => {
    if (audible) out.set(bar.subarray(0, at(index + 1) - at(index)), at(index));
  });
  return out;
}
export function renderRun(r: Run, rate: number) {
  return renderCycle(
    { meter: meters[2], bpm: r.bpm, parts: 1, volume: 85, accents: [true, false, false, false], bars: r.bars },
    rate,
    0.45,
  );
}

export const median = (numbers: number[]) => {
  if (!numbers.length) return 0;
  const values = [...numbers].sort((a, b) => a - b);
  return (values[Math.floor((values.length - 1) / 2)] + values[Math.floor(values.length / 2)]) / 2;
};
export type Verdict = {
  offsets: (number | null)[];
  extra: number;
  matched: number;
  missed: number;
  early: number;
  late: number;
  bias: number;
  absolute: number;
  score: number;
};

export function assess(run: Run, taps: number[], correction = 0): Verdict {
  const { targets, window } = run;
  const offsets = targets.map((): number | null => null);
  let counted = 0;
  // Windows never intersect. A repeated strike can replace a less accurate
  // one at the same target, but still costs an extra. Order cannot bias matches.
  for (const time of taps) {
    if (!Number.isFinite(time)) continue;
    const t = time - correction;
    if (t < targets[0].ms - window || t > run.beats * run.interval) continue;
    counted++;
    const i = targets.findIndex((mark) => Math.abs(t - mark.ms) <= window);
    if (i < 0) continue;
    const error = t - targets[i].ms;
    const previous = offsets[i];
    if (previous === null || Math.abs(previous) > Math.abs(error)) offsets[i] = error;
  }
  const valid = offsets.filter((n): n is number => n !== null);
  const matched = valid.length;
  const extra = counted - matched;
  const credit = valid.reduce(
    (a, n) => a + 1 - Math.pow(Math.max(0, (Math.abs(n) - 18) / (window - 18)), 1.3),
    0,
  );
  return {
    offsets: offsets.map((n) => (n === null ? null : Math.round(n))),
    extra,
    matched,
    missed: targets.length - matched,
    early: valid.filter((n) => n < -18).length,
    late: valid.filter((n) => n > 18).length,
    bias: Math.round(median(valid)),
    absolute: matched ? Math.round(valid.reduce((a, n) => a + Math.abs(n), 0) / matched) : 0,
    score: Math.round((100 * credit) / (targets.length + extra)),
  };
}
export function calibrate(v: Verdict) {
  const values = v.offsets.filter((n): n is number => n !== null);
  if (v.extra > 3)
    return { reason: 'Слишком много лишних касаний. После отсчёта нажимайте ровно один раз на каждый щелчок.' };
  if (values.length < 8)
    return {
      reason: 'Для поправки нужны хотя бы 8 ровных попаданий из 12. Отбивайте только доли после отсчёта.',
    };
  const center = median(values);
  const deviations = values.map((n) => Math.abs(n - center));
  if (Math.abs(center) > 220 || median(deviations) > 42 || deviations.filter((d) => d <= 75).length < 8) {
    return {
      reason:
        'Разброс или задержка слишком велики. Уберите беспроводные наушники, проверьте ритм и пройдите пробу ещё раз.',
    };
  }
  return { ms: Math.round(center) };
}
export function tipFor(run: Run, result: Verdict) {
  if (!result.matched)
    return 'Совпадений пока нет. Хлопните четыре доли вместе с отсчётом, затем начните касаться площадки со следующего «раз».';
  if (result.extra >= 3)
    return 'Лишних нажатий несколько. Проговорите пустые шаги, не касаясь площадки. Сначала пройдите медленнее.';
  if (run.level === 4 && run.targets.some((target, i) => !run.bars[target.bar] && result.offsets[i] === null)) {
    return 'В тактах без клика потерялись удары. Попробуйте один немой такт в метрономе и отметьте первое совпадение после него.';
  }
  if (result.missed >= 3)
    return 'Часть ударов пропала. Уменьшите темп на 8–12 ударов и сначала пройдите вслух только одну группу.';
  if (result.bias > 24)
    return 'Чаще приходите позже. Не ждите звукового сигнала, приготовьте движение на предыдущей половине доли.';
  if (result.bias < -24)
    return 'Чаще опережаете. Добавьте между ударами негромкое «и» и не сокращайте последнюю часть группы.';
  if (result.absolute > 35)
    return 'Несколько ударов далеко от доли. Потренируйте ровные пары в более медленном темпе.';
  return result.score >= 80
    ? 'Пульс сохраняется. Повторите без зрительной подсказки или переходите к следующему рисунку.'
    : 'Выберите слабую долю на графике и отработайте переход к ней дважды.';
}
