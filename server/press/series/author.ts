import type { Work, Unit, Leaf } from '../kit';
import type { Figure, Clip, Beat, Tone } from '../../../src/academy/model';
import type { FinalExam } from '../../../src/school/exam-model';
import { standard, bar } from '../kit';
export * from '../kit';
export type { Figure, Clip, Beat, Tone, FinalExam };
export type Manuscript = { book: Work; sample: string; exam: FinalExam };
export function page(
  section: string,
  title: string,
  intro: string,
  figure: Figure,
  walkthrough: string,
  ask: string,
  answer: string,
  audio: Clip[] = [],
  extras: Partial<Pick<Leaf, 'blind' | 'blank' | 'second' | 'hints'>> = {},
): Leaf {
  return { section, title, intro, figure, walkthrough, ask, answer, audio, ...extras };
}
export function section(chapter: Unit, ...sheets: Leaf[]): Unit {
  if (!sheets.length) throw Error('В главе нет практики ' + chapter.title);
  return { ...chapter, sheets };
}
// Compact six-string tab. 3/2:2 sounds A3 for two eighths, -:1 is an eighth rest.
export function line(
  name: string,
  tab: string,
  meter = '4/4',
  accents: number[] = [0, 4],
  tuning: number[] = standard,
): Figure {
  const beats = tab
    .trim()
    .split(/\s+/)
    .map((token): Beat => {
      const m = token.match(/^(?:([1-6])\/(\d{1,2})|\-)(?::(\d+(?:\.5)?))?(?:~([a-z]+))?$/);
      if (!m) throw Error('Проверьте табулатуру ' + name + ' ' + token);
      const beat: Beat = [Number(m[1] ?? 0), Number(m[2] ?? 0), Number(m[3] ?? 1)];
      if (m[4]) beat.push(m[4]);
      return beat;
    });
  return bar(name, beats, meter, accents, tuning);
}
