import { cents, STEP_SECONDS, type Frame, type Pitch } from './pitch';
import {
  decimal,
  detected,
  modes,
  note,
  preset,
  signed,
  target,
  targetName,
  type Settings,
  type Target,
} from './settings';

type Voiced = Frame & { pitch: Pitch };
type Sample = Voiced & { error: number };
export type Metric = [name: string, value: string];
export type Result = {
  score: number | null;
  title: string;
  comment: string;
  metrics: Metric[];
  goal: Target;
  hz?: number;
  from: number;
  until: number;
  warning: string;
};
const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
const ct = (n: number) => signed(n, 1) + ' ц.';
const sec = (n: number) => decimal(n, 2) + ' с';
function quantile(numbers: number[], q = 0.5) {
  const sorted = numbers.slice().sort((a, b) => a - b);
  const k = q * (sorted.length - 1),
    i = Math.floor(k);
  return sorted[i]! + (sorted[Math.ceil(k)]! - sorted[i]!) * (k - i);
}
function segments(frames: Frame[]) {
  const parts: Voiced[][] = [];
  let part: Voiced[] = [];
  for (const frame of frames) {
    const prev = part.at(-1);
    if (
      !frame.pitch ||
      (prev &&
        (frame.at - prev.at > STEP_SECONDS * 1.5 || Math.abs(cents(frame.pitch.hz, prev.pitch.hz)) > 145))
    ) {
      if (part.length) parts.push(part);
      part = [];
    }
    if (frame.pitch) part.push({ ...frame, pitch: frame.pitch });
  }
  if (part.length) parts.push(part);
  return parts;
}
function longestRun(row: Sample[], tolerance: number) {
  let best = 0,
    current = 0;
  for (const p of row) {
    current = Math.abs(p.error) <= tolerance ? current + 1 : 0;
    best = Math.max(best, current);
  }
  return best * STEP_SECONDS;
}
function wideError(s: Settings, t: Target, hz: number) {
  const offset = cents(hz, t.hz);
  const octaves = Math.round(offset / 1200);
  const diff = offset - octaves * 1200;
  if (octaves && Math.abs(diff) < 45)
    return (
      'Слышно ' +
      detected(hz, s) +
      ', цель ' +
      note(t.midi) +
      '. Отличается октава. Возможно, выделился обертон. Проверьте струну и сравните с эталоном до движения колка.'
    );
  return (
    'Слышно ' +
    detected(hz, s) +
    ', цель ' +
    note(t.midi) +
    '. Проверьте ' +
    (s.mode === 'tuner'
      ? 'строй, номер открытой струны и октаву до движения колка.'
      : 'струну, лад и строй. Снова сыграйте одну ноту.')
  );
}
export function direction(error: number, tolerance: number) {
  return Math.abs(error) <= tolerance ? 'В пределах цели' : error < 0 ? 'Ниже цели' : 'Выше цели';
}
export function evaluate(frames: Frame[], s: Settings): Result {
  const parts = segments(frames);
  const voiced = parts.findLast((p) => p.length >= 8) ?? parts.at(-1) ?? [];
  const peak = frames.reduce((n, f) => Math.max(n, f.peak), 0);
  const warning =
    frames.filter((f) => f.peak >= 0.998).length > 2
      ? 'В записи есть пики у предела. Уменьшите входной уровень или отодвиньте микрофон.'
      : '';
  const missing: Result = {
    score: null,
    title: 'Нет устойчивой ноты',
    comment:
      peak < 0.003
        ? 'Слишком тихо. Убедитесь, что выбран нужный вход, и сыграйте ближе к микрофону.'
        : 'Заглушите соседние струны и сыграйте без фона и эффектов. Нужна одна нота длительностью хотя бы полсекунды.',
    metrics: [],
    from: 0,
    until: 0,
    warning,
    goal: target(s),
  };
  if (voiced.length < 8) return missing;
  // Drop the onset. The tuner follows the most recent settled string. The other
  // exercises use the last continuous phrase to avoid combining different takes.
  const usable = voiced.slice(2);
  const segment = s.mode === 'tuner' ? usable.slice(-10) : usable;
  const hz = quantile(segment.map((p) => p.pitch.hz));
  const goal = target(s, hz);
  const row = segment.map((p) => ({ ...p, error: cents(p.pitch.hz, goal.hz) }));
  const base = {
    ...missing,
    goal,
    hz,
    from: segment[0]!.at - 0.5 * STEP_SECONDS,
    until: segment.at(-1)!.at + 0.5 * STEP_SECONDS,
  };
  const tol = s.tolerance,
    center = cents(hz, goal.hz);
  const errors = row.map((x) => x.error);
  const width = quantile(errors, 0.9) - quantile(errors, 0.1);
  const seconds = segment.length * STEP_SECONDS;
  if (s.mode === 'bend') return bend(row, s, base);
  if (Math.abs(center) > 95) {
    return {
      ...base,
      title: 'Проверьте высоту',
      comment: wideError(s, goal, hz),
      metrics: [
        ['Слышно', detected(hz, s)],
        ['Цель', note(goal.midi)],
        ['Расстояние', ct(center)],
      ],
    };
  }
  if (s.mode === 'stability') {
    const longest = longestRun(row, tol);
    const drift = quantile(errors.slice(-4)) - quantile(errors.slice(0, 4));
    const score = clamp((100 * longest) / s.hold);
    const title =
      score === 100
        ? 'Ровно до конца'
        : Math.abs(center) > tol
          ? 'Опора смещена'
          : seconds < s.hold
            ? 'Продлите ноту'
            : 'Удержите высоту';
    const comment =
      score === 100
        ? 'Нота оставалась в выбранной полосе нужное время. Сравните второй дубль с более узким допуском.'
        : Math.abs(center) > tol
          ? 'Середина ноты ' +
            (center < 0 ? 'ниже' : 'выше') +
            ' цели на ' +
            decimal(Math.abs(center)) +
            ' ц. Сверьте открытую струну, затем лад.'
          : seconds < s.hold
            ? 'Дайте звуку запас в полсекунды после атаки. Если затухание мешает, сократите время задания.'
            : Math.abs(drift) > tol
              ? 'К концу высота ушла ' +
                (drift < 0 ? 'вниз' : 'вверх') +
                ' на ' +
                decimal(Math.abs(drift)) +
                ' ц. Проверьте, не меняется ли нажим.'
              : 'Изменения высоты прерывают отсчёт. Повторите без вибрато, сохраняя одинаковый нажим.';
    return {
      ...base,
      score,
      title,
      comment,
      metrics: [
        ['Подряд в цели', sec(longest)],
        ['От центра цели', ct(center)],
        ['Размах 10–90%', decimal(width) + ' ц.'],
        ['Сдвиг к концу', ct(drift)],
      ],
    };
  }
  const score = clamp((100 * row.filter((p) => Math.abs(p.error) <= tol).length) / row.length);
  const title =
    score >= 90 ? 'Точно в цель' : Math.abs(center) > tol ? direction(center, tol) : 'Высота меняется';
  const comment =
    score >= 90
      ? s.mode === 'tuner'
        ? 'Заглушите эту струну, проверьте следующую и затем вернитесь к первой.'
        : 'Повторите без подсказки. Сравните первую устойчивую ноту с эталоном на слух.'
      : Math.abs(center) <= tol
        ? 'Средняя точка внутри допуска, отдельные звуки выходят за границы. Смягчите атаку и попробуйте без вибрато.'
        : s.mode === 'tuner'
          ? 'Сначала проверьте номер струны и октаву. Если они верны, ' +
            (center < 0 ? 'слегка повысьте' : 'слегка понизьте') +
            ' строй этой струны и извлеките звук заново.'
          : s.fret === 0
            ? 'Сначала настройте открытую струну в режиме тюнера. Повторите без сильной атаки.'
            : 'Проверьте открытую струну, затем сыграйте ближе к ладовому порожку. Не смещайте струну вбок.';
  return {
    ...base,
    title,
    comment,
    score,
    metrics: [
      ['От цели', ct(center)],
      ['В допуске', score + '%'],
      ['Размах 10–90%', decimal(width) + ' ц.'],
      ['Время оценки', sec(seconds)],
    ],
  };
}

function bend(row: Sample[], s: Settings, base: Result): Result {
  const goal = base.goal;
  const start = row.slice(0, 5);
  const offset = quantile(start.map((p) => p.error));
  const aboveStart = offset + s.interval * 100;
  const startMetric: Metric = ['Ошибка старта', ct(aboveStart)];
  const startGoal =
    'Сыграйте ' +
    note(goal.start) +
    ' на ладу ' +
    goal.fret +
    ', дайте ноте полсекунды и только затем подтягивайте до ' +
    note(goal.midi) +
    '.';
  if (Math.abs(aboveStart) > 35)
    return {
      ...base,
      hz: quantile(start.map((p) => p.pitch.hz)),
      title: 'Проверьте начало бенда',
      comment: startGoal,
      metrics: [startMetric],
    };
  if (row.length < 13)
    return {
      ...base,
      title: 'Пока слишком коротко',
      comment: startGoal + ' Не отпускайте сразу.',
      metrics: [startMetric],
    };
  const after = row.slice(5);
  // A single overshoot or a momentary crossing is not an arrival. Use a moving
  // three-frame median for the highest pitch, check the hold separately.
  const peaks = after.slice(2).map((_, i) => quantile(after.slice(i, i + 3).map((p) => p.error)));
  const top = Math.max(...peaks);
  const span = top - offset;
  const longest = longestRun(after, s.tolerance);
  const landed = longest >= 0.4;
  const hasRise =
    span > 30 && after.some((p) => p.error > offset + 0.1 * span && p.error < offset + 0.9 * span);
  const hz = goal.hz * 2 ** (top / 1200);
  const metrics: Metric[] = [
    startMetric,
    ['Подъём', decimal(span) + ' ц.'],
    ['Вершина от цели', ct(top)],
    ['Подряд в цели', sec(longest)],
  ];
  if (!hasRise)
    return {
      ...base,
      hz,
      title: 'Подъём не прослеживается',
      comment: 'Нужен слышимый переход от начальной ноты к верхней без паузы. Попробуйте двигаться медленнее.',
      metrics,
    };
  const tol = s.tolerance;
  const score = clamp(
    25 * Math.max(0, 1 - Math.max(0, Math.abs(aboveStart) - tol) / 35) +
      35 * Math.max(0, 1 - Math.max(0, Math.abs(top) - tol) / (s.interval * 100)) +
      40 * Math.min(1, longest / 0.4),
  );
  const title =
    top > tol
      ? 'Выше вершины'
      : top < -tol
        ? 'Ниже вершины'
        : !landed
          ? 'Задержитесь наверху'
          : Math.abs(aboveStart) > tol
            ? 'Уточните начало'
            : 'Бенд в цель';
  const comment =
    top > tol
      ? 'Вершина выше эталона на ' +
        decimal(top) +
        ' ц. Сначала сыграйте целевую ноту на ладу ' +
        (goal.fret + s.interval) +
        ' и попробуйте остановить подтяжку чуть раньше.'
      : top < -tol
        ? 'До цели осталось ' +
          decimal(-top) +
          ' ц. Сравните с высотой лада ' +
          (goal.fret + s.interval) +
          '. Отработайте небольшой подъём без рывка.'
        : !landed
          ? 'Высота достигнута. Останьтесь на ней хотя бы 0,4 с без вибрато, потом погасите струну.'
          : Math.abs(aboveStart) > tol
            ? 'Цель достигнута, но начальная нота смещена. Проверьте настройку и начальный нажим.'
            : 'Слышны начало, переход и удержание верхней ноты. Повторите по памяти и проверьте результат.';
  return { ...base, hz, score, title, comment, metrics };
}

export function reportData(s: Settings, result: Result) {
  const t = result.goal;
  return {
    tool: 'tuner' as const,
    exercise:
      modes[s.mode] +
      ' · ' +
      targetName(t) +
      ' · ' +
      s.count +
      ' стр. · № ' +
      t.string +
      ' · лад ' +
      t.fret +
      ' · ±' +
      s.tolerance +
      ' ц.' +
      (s.mode === 'stability' ? ' · ' + s.hold + ' с' : '') +
      ' · ' +
      s.a4 +
      ' Гц',
    score: result.score ?? 0,
    detail: [
      preset(s).name,
      'A4 ' + s.a4 + ' Гц',
      '±' + s.tolerance + ' ц.',
      ...result.metrics.map(([k, v]) => k + ' ' + v),
    ]
      .join(' · ')
      .slice(0, 160),
  };
}
