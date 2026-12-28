import type { Fieldwork } from './field';
import { processors } from './processors';
import { pedals } from './pedals';
import { amps } from './amps';
import { cables } from './cables';
import { harmony } from './harmony';
import { notes } from './notes';
import { rhythm } from './rhythm';
import { hands } from './hands';
import { guitars } from './guitars';
import { sound } from './sound';

export const studies: Fieldwork[] = [
  ...guitars,
  ...hands,
  ...rhythm,
  ...notes,
  ...harmony,
  ...cables,
  ...amps,
  ...pedals,
  ...processors,
  ...sound,
];
const fields = new Map(studies.map((s) => [s.id, s]));
export function studyFor(id: string) {
  const study = fields.get(id);
  if (!study) throw new Error('Не найден дополнительный разбор ' + id);
  return study;
}
