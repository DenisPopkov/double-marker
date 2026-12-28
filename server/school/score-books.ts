import { bodyHit } from '../../src/music/body';
import { harmonic } from '../../src/music/partials';
import { type Unit, type Work } from '../press/kit';
import { type Point, type Figure, type Tone, fingering, pitch } from '../../src/academy/model';
import {
  emptyScore,
  part,
  safeScore,
  signatures,
  size,
  type Cell,
  type Chart,
  type Signature,
} from '../../src/score/model';
import { accompanimentPatterns, chordVoicings } from '../press/series/studio/ensemble';

type Bar = Extract<Figure, { kind: 'bar' }>;
function melody(fig: Bar, events: Tone[] = []): Cell[] {
  let at = 0;
  return fig.beats.flatMap(([s, f, n, kind], i): Cell[] => {
    const pos = at,
      len = n * 2;
    at += len;
    if (!s && kind !== 'x') return [];
    const fx = bodyHit(kind)
      ? kind
      : kind === 'D'
        ? 'dip'
        : kind === 'W'
          ? 'vibrato'
          : kind === 'S'
            ? 'glide'
            : kind === 'H' || kind === 'P'
              ? 'legato'
              : kind === 'x'
                ? 'dead'
                : harmonic(kind)
                  ? kind
                  : events[i]?.[3] === 'muted'
                    ? fig.accents.includes(pos / 2)
                      ? 'pmAccent'
                      : 'pm'
                    : fig.accents.includes(pos / 2)
                      ? 'accent'
                      : events[i]?.[2] !== undefined && events[i][2]! > 0 && events[i][2]! < 0.55
                        ? 'soft'
                        : 'normal';
    return [
      {
        at: pos,
        len,
        fx,
        fingers: [[s || 6, f]],
        ...(fig.left?.[i] ? { left: { [s]: fig.left[i] } } : {}),
        ...(fig.strokes?.[i] ? { stroke: fig.strokes[i] } : {}),
      },
    ];
  });
}
function support(unit: Unit, fig: Bar): Cell[] | undefined {
  const row = unit.sheets[3],
    pattern = accompanimentPatterns.get(row);
  const events = row?.audio[0]?.events;
  if (!pattern || !events) return;
  let at = 0;
  const words = pattern.split(' ');
  if (words.length !== events.length) throw Error('Длина опоры ' + unit.title);
  return events.flatMap(([notes, d], j): Cell[] => {
    const pos = at,
      len = d * 2;
    at += len;
    if (!notes.length) return [];
    const id = words[j].split(':')[0];
    const shape = chordVoicings[id] ?? (id.includes('x') ? id : '');
    const fingers: Point[] = shape
      ? fingering(shape).flatMap((v, i): Point[] => (v === 'x' ? [] : [[6 - i, Number(v)]]))
      : [[Number(id[0]), Number(id.slice(1))]];
    const low = row.audio[0]?.rhythmSection?.isolated ? 12 : 0;
    if (
      fingers.length !== notes.length ||
      !fingers.every(([s, f], k) => pitch(s, f, fig.tuning) - low === notes[k])
    )
      throw Error('Аппликатура опоры ' + unit.title);
    return [{ at: pos, len, fx: 'normal', fingers }];
  });
}
const rows = new WeakMap<Unit, Chart>();
export function lessonChart(work: Work, n: number) {
  const u = work.units[n - 1],
    fig = u.figure;
  const saved = rows.get(u);
  if (saved) return saved;
  if (fig.kind !== 'bar' || !Object.hasOwn(signatures, fig.meter)) return;
  const extension = Number(work.id.slice(1)) >= 49;
  const c = emptyScore(
    (work.id + ' · ' + n + ' · ' + u.title).slice(0, 70),
    fig.meter as Signature,
    u.audio[0]?.bpm ?? 80,
  );
  const bar = melody(fig, u.audio[0]?.events);
  if (!bar.length || fig.beats.reduce((acc, b) => acc + b[2] * 2, 0) !== size(c)) return;
  const t = part(extension ? 'Мотив и ответ' : 'Табулатура', 1, fig.tuning);
  t.bars = [bar];
  c.tracks = [t];
  if (extension) {
    const second = u.sheets[1],
      base = support(u, fig);
    if (second?.figure.kind !== 'bar' || !base) return;
    const r = part('Опора', 2, fig.tuning);
    r.level = 62;
    r.voice = 'round';
    t.bars.push(melody(second.figure, second.audio[0]?.events));
    if (work.id === 'P97') {
      t.name = 'Гитара';
      r.name = 'Бас · четыре низких струны';
      r.tuning = r.tuning.map((m) => m - 12);
    }
    if (work.id === 'P70' && n >= 18) {
      t.name = 'Бас · p';
      r.name = 'Аккорды · i m a';
    }
    if (work.id === 'P68' && n >= 16) {
      t.name = 'Мелодия · i и m';
      r.name = 'Бас · p';
      for (const cell of base) cell.stroke = 'p';
    }
    if (work.id === 'P66' && n >= 16) {
      t.name = 'Верх · T';
      r.name = 'Бас · F';
      for (const cell of base) cell.stroke = 'F';
    }
    if (work.id === 'P65' && n >= 17) {
      t.name = 'Верх и перкуссия';
      r.name = 'Басы · большой палец';
      for (const cell of base) cell.stroke = 'p';
    }
    if (work.id === 'P61' && n >= 11) {
      t.name = 'Верх · пальцы';
      r.name = n === 15 ? 'На третьей · m' : n === 16 ? 'Медиатор и средний' : 'Бас · медиатор';
      if (n !== 16) for (const p of base) p.stroke = n === 15 ? 'm' : 'd';
    }
    r.bars = [base, structuredClone(base)];
    c.tracks.push(r);
  }
  if (!safeScore(c)) return;
  rows.set(u, c);
  return c;
}
const full = new WeakMap<Work, Chart>();
const scores: Record<string, [string, number[]]> = {
  P55: ['Середина и возврат', [18, -18, -18, 18]],
  P56: ['Домашний концерт', [18, -18, 18, -18]],
  P100: ['Обратный адрес', [31, -31, 32, -32, 31, -32, 33, -33]],
  P99: ['По знаку', [18, -18, 19, -19, 18, -18, 20, -20]],
  P98: ['Три минуты до выхода', [18, -18, 19, -19, 18, -18, 20, -20]],
  P97: ['Третий выход', [18, -18, 19, -19, 18, -19, 20, -20]],
  P96: ['До открытия', [18, -18, 19, -19, 18, -19, 20, -20]],
  P95: ['Ключ от чердака', [18, -18, 19, -19, 18, -19, 20, -20]],
  P94: ['Лестница у клуба', [18, -18, 19, -19, 18, -19, 20, -20]],
  P93: ['Два фонаря', [18, -18, 19, -19, 18, -19, 20, -20]],
  P92: ['На обратном пути', [18, -18, 19, -19, 18, 20, -18, -20]],
  P91: ['Трамвай на мосту', [18, -18, 19, -19, 18, -18, 20, -20]],
  P90: ['Сад на крыше', [18, -18, 19, -19, 18, -18, 20, -20]],
  P89: ['Полоса дождя', [18, -18, 19, -19, 18, -18, 20, -20]],
  P88: ['Место у окна', [18, -18, 19, -19, 18, -18, 20, -20]],
  P87: ['Вторая комната', [18, -18, 19, -19, 18, -18, 20, -20]],
  P86: ['После щипка', [18, -18, 19, -19, 18, -19, 20, -20]],
  P85: ['Три кнопки', [18, -18, 18, 19, -19, 19, 20, -20]],
  P84: ['Смена маршрута', [18, -18, 19, -19, 18, -19, 20, -20]],
  P83: ['Две метки на решётке', [18, -18, 19, -19, 18, -18, 20, -20]],
  P82: ['Место в зале', [18, -18, 19, -19, 18, -18, 20, -20]],
  P81: ['На соседнем канале', [18, -18, 19, -19, 18, -19, 20, -20]],
  P80: ['Кромка света', [18, -18, 19, -19, 18, -19, 20, -20]],
  P79: ['Три положения', [18, -18, 19, -19, 18, -19, 20, -20]],
  P78: ['Сигнал у мола', [18, -18, 19, -19, 18, -19, 20, -20]],
  P77: ['Сдвиг ворот', [18, -18, 19, -19, 18, -19, 20, -20]],
  P76: ['Зубчатый край', [18, -18, 19, -19, 18, -19, 20, -20]],
  P75: ['Лестничный пролёт', [18, -18, 19, -19, 18, -19, 20, -20]],
  P74: ['Отлив', [18, -18, 19, -19, 19, 20, 18, -20]],
  P73: ['Лампа в тумане', [18, -18, 19, -19, 18, -19, 20, -20]],
  P72: ['Свет в подъезде', [18, -18, 18, 19, -19, -18, 20, -20]],
  P71: ['Последний паром', [18, -18, 19, -19, 18, -19, 20, -20]],
  P70: ['Автобус к заливу', [18, -18, 19, -19, 18, -19, 20, -20]],
  P69: ['Внутренний двор', [18, -18, 19, -19, 18, -19, 20, -20]],
  P68: ['Нить', [18, -18, 19, -19, 18, -19, 20, -20]],
  P67: ['Зыбь', [18, -18, 19, -19, 18, -19, 20, -20]],
  P66: ['Два окна', [18, -18, 19, -19, 18, -19, 20, -20]],
  P65: ['Шаг и ответ', [18, -18, 19, -19, 18, -19, 20, -20]],
  P64: ['Старый причал', [18, -18, 19, -19, 18, -19, 20, -20]],
  P63: ['Стеклянная вода', [18, -18, 19, -19, 18, -19, 20, -20]],
  P62: ['Перекрытие', [18, -18, 19, -19, 18, -19, 20, -20]],
  P61: ['Вдоль реки', [18, -18, 19, -19, 18, -19, 20, -20]],
  P60: ['Сменный свет', [18, -18, 19, -19, 18, -19, 20, -20]],
  P59: ['Сигналы', [19, -19, 20, -20, 21, -21, 19, -21]],
  P57: ['Вечерний трамвай', Array.from({ length: 16 }, (_, j) => (1 + Math.floor(j / 2)) * (j % 2 ? -1 : 1))],
};
export function cycleFor(work: Work, n: number) {
  const spec = scores[work.id];
  if (!spec) return;
  const [title, order] = spec;
  if (work.id !== 'P57' && !order.some((k) => Math.abs(k) === n)) return;
  const cached = full.get(work);
  if (cached) return cached;
  const start = lessonChart(work, Math.abs(order[0]));
  if (!start) return;
  const c = structuredClone(start);
  c.title = title;
  for (const [index, t] of c.tracks.entries()) {
    if (
      work.id !== 'P97' &&
      work.id !== 'P61' &&
      work.id !== 'P65' &&
      work.id !== 'P66' &&
      work.id !== 'P68' &&
      work.id !== 'P70'
    )
      t.name = index ? 'Гитара 2 · опора' : 'Гитара 1 · тема';
    t.bars = order.map((k) => {
      const source = lessonChart(work, Math.abs(k));
      if (
        !source ||
        source.meter !== start.meter ||
        source.tempo !== start.tempo ||
        source.tracks[index].tuning.join() !== t.tuning.join()
      )
        throw Error('Проверьте сборную пьесу ' + work.id + ' №' + k);
      return structuredClone(source.tracks[index].bars[Number(k < 0)]);
    });
  }
  if (!safeScore(c)) throw Error('Проверьте пьесу ' + work.id);
  full.set(work, c);
  return c;
}
