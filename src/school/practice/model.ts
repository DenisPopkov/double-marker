import type { PitchMove } from '../../academy/model';
export type Slot = { at: number; until: number; attack: Hit[]; label: string; cue?: string };
export type Hit = {
  string?: number;
  fret?: number;
  harmonic?: import('../../music/partials').PartialMark;
  note: number;
  motion?: PitchMove;
  end: number;
  lane: number;
  noise?: boolean;
  drum?: import('../../music/body').BodyMark;
};
export type Entry = {
  id: string;
  chapter: number;
  key: string;
  code: string;
  title: string;
  unit: string;
  bpm: number;
  seconds: number;
  duet: boolean;
  demo: boolean;
  sheet?: number;
};
export type Score = Entry & {
  duration: number;
  strings: number[];
  capo: number;
  cells: Slot[];
  meter?: string;
  kind: 'manual' | 'chart' | 'variant' | 'notes';
  fixedTone: boolean;
  task?: string;
};
export const entryRef = (item: Pick<Entry, 'chapter' | 'key'>) => item.chapter + '.' + item.key;
export function linkFor(id: string, chapter?: number, key?: string) {
  const query = new URLSearchParams({ book: id });
  if (chapter) query.set('chapter', String(chapter));
  if (key) query.set('clip', key);
  return '/school/practice/?' + query;
}
export type Sequence = {
  start: number;
  end: number;
  bpm: number;
  step: number;
  cycles: number;
  every: number;
  count: number;
  respond: boolean;
};
export type Loop = {
  lap: number;
  bpm: number;
  start: number;
  end: number;
  from: number;
  length: number;
  response: boolean;
};
export function sequence(score: Score, s: Sequence): Loop[] {
  const begin = score.cells[s.start]?.at;
  const stop = score.cells[s.end]?.until;
  if (
    !(stop > begin) ||
    s.bpm < 40 ||
    s.bpm > 156 ||
    !Number.isInteger(s.cycles) ||
    s.cycles < 1 ||
    s.cycles > 24 ||
    s.every < 1 ||
    s.count < 0 ||
    !Number.isFinite(s.step)
  )
    return [];
  const loops: Loop[] = [];
  let time = (s.count * 60) / s.bpm;
  for (let lap = 1; lap <= s.cycles; lap++) {
    const index = s.respond ? Math.floor((lap - 1) / 2) : lap - 1;
    const bpm = Math.max(40, Math.min(156, s.bpm + Math.floor(index / s.every) * s.step));
    const unit = 30 / bpm,
      length = (stop - begin) * unit;
    const end = time + length;
    loops.push({
      lap,
      bpm,
      start: time,
      end,
      from: begin * unit,
      length,
      response: s.respond && lap % 2 === 0,
    });
    time = end;
  }
  return loops;
}
export function playhead(loops: Loop[], time: number, cells: Slot[], first: number, last: number) {
  const idx = loops.findIndex((loop) => loop.end > time);
  const loop = loops[idx];
  if (!loop)
    return {
      finished: true,
      lap: loops.length,
      cell: last,
      pulse: 1,
      bpm: loops.at(-1)?.bpm ?? 60,
      remaining: 0,
      response: false,
    };
  const elapsed = time - loop.start;
  const at = cells[first].at + (Math.max(0, elapsed) * loop.bpm) / 30;
  let cell = first;
  while (cell < last && cells[cell + 1].at <= at + 0.0000001) cell++;
  return {
    finished: false,
    lap: loop.lap,
    bpm: loop.bpm,
    cell,
    pulse: Math.max(0, elapsed / loop.length),
    remaining: Math.max(0, Math.ceil((-elapsed * loop.bpm) / 60)),
    response: loop.response,
  };
}
export function targetNotes(loops: Loop[], score: Score, start: number, end: number, lane = -1) {
  return loops.flatMap((loop) =>
    score.cells.slice(start, end + 1).flatMap((cell, i) => {
      const strikes = cell.attack.filter((a) => lane === -1 || a.lane === lane);
      if (!strikes.length) return [];
      const at = loop.start + ((cell.at - score.cells[start].at) * 30) / loop.bpm;
      const note =
        strikes.length === 1 && !strikes[0].motion && !strikes[0].noise ? strikes[0].note : undefined;
      return [
        {
          at,
          note,
          span: Math.min(0.45, ((cell.until - cell.at) * 30) / loop.bpm),
          lap: loop.lap,
          number: start + i + 1,
        },
      ];
    }),
  );
}
export type Expected = ReturnType<typeof targetNotes>[number];
