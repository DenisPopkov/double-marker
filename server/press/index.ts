import { diary as p21 } from './books/diary';
import { jazz as p17 } from './books/jazz';
import { palette as p16 } from './books/palette';
import { pentatonic as p14 } from './books/pentatonic';
import { colour as p13 } from './books/modes';
import { progressions as p10 } from './books/progressions';
import { caged as p09 } from './books/caged';
import { atlas as p20 } from './books/atlas';
import { steps as p08 } from './books/steps';
import { country as p23 } from './books/country';
import { riff as p19 } from './books/riff';
import { arrangement as p18 } from './books/arrangement';
import { hearing as p15 } from './books/listening';
import { signs as p22 } from './books/signs';
import { groove as p07 } from './books/groove';
import { sevenths as p12 } from './books/sevenths';
import { capo as p11 } from './books/capo';
import { intervals as p04 } from './books/intervals';
import { positions as p05 } from './books/positions';
import { circle as p03 } from './books/circle';
import { triads as p06 } from './books/triads';
import { firstNote as p01, firstRhythm as p02 } from './books/first';
import type { Work } from './kit';
import { series } from './series';
export const works: Work[] = [
  p01,
  p02,
  p03,
  p04,
  p05,
  p06,
  p07,
  p08,
  p09,
  p10,
  p11,
  p12,
  p13,
  p14,
  p15,
  p16,
  p17,
  p18,
  p19,
  p20,
  p21,
  p22,
  p23,
  ...series.map((s) => s.book),
];
export const workById = (id: string) => works.find((x) => x.id.toLowerCase() === id);
