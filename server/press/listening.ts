import { note, earPalette, type Clip, type ListeningResult } from '../../src/academy/model';
import { invalid } from '../common';

// The first recording contains the melody. A pulse, if present, is a separate
// voice. Return only the learner's error positions, never the answer grid.
export function evaluateListening(clip: Clip, cells: string[]): ListeningResult {
  const expected = clip.events.flatMap(([pitches, length]) => {
    if (!Number.isInteger(length) || length < 1 || pitches.length > 1)
      throw Error('Нужен одноголосный диктант по восьмым.');
    return Array.from({ length }, (_, i) => (pitches.length ? (i ? '—' : pitches[0]) : '○'));
  });
  if (expected.length !== cells.length || cells.some((s) => s !== '' && !earPalette.includes(s)))
    throw invalid();
  const result: ListeningResult = { rhythm: [], pitch: [], unnamed: [] };
  for (const [i, n] of expected.entries()) {
    const input = cells[i],
      pos = i + 1;
    if (typeof n === 'string') {
      if (input !== n) result.rhythm.push(pos);
    } else if (!input || input === '○' || input === '—') result.rhythm.push(pos);
    else if (input === '●') result.unnamed.push(pos);
    else if (input !== note(n) && input !== note(n, true)) result.pitch.push(pos);
  }
  return result;
}
