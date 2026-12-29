import { geometry } from '../../src/school/orientation/drawings';
import { leftText } from '../../src/school/orientation/text';
import type { Figure } from '../../src/academy/model';
import type { Work } from '../../server/press/kit';

export function leftEdition(book: Work) {
  // Adapt only authored passages. Plate handles its own geometry and labels.
  // Never modify the source manuscript or the reference edition's fingerprint.
  let adapted = false;
  function prepare(input: unknown): unknown {
    if (typeof input === 'string') {
      const text = leftText(input);
      if (text !== input) adapted = true;
      return text;
    }
    if (!input || typeof input !== 'object') return input;
    if (Array.isArray(input)) return input.map(prepare);
    const fig = input as Figure;
    if (fig.kind === 'grips' || fig.kind === 'map') {
      adapted = true;
      return input;
    }
    if (fig.kind === 'table' && 'cols' in fig) {
      if (fig.drawing && geometry(fig.drawing)) adapted = true;
      if (
        (fig.drawing && leftText(fig.drawing.alt) !== fig.drawing.alt) ||
        fig.cols.some((v) => v !== leftText(v)) ||
        fig.rows.flat().some((v) => v !== leftText(v))
      )
        adapted = true;
      return input;
    }
    return Object.fromEntries(Object.entries(input).map(([k, v]) => [k, prepare(v)]));
  }
  const copy = prepare(book) as Work;
  return adapted ? copy : null;
}
