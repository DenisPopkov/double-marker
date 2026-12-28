import { expect, it } from 'vitest';
import { degreeNotes } from '../server/press/series/studio/hear';

it('Слуховые задачи сохраняют написание третьей и пятой ступеней', () => {
  expect(degreeNotes(48, ['1', 'b3', '5'])).toEqual(['C3', 'E♭3', 'G3']);
  expect(degreeNotes(53, ['1', '4', '8'])).toEqual(['F3', 'B♭3', 'F4']);
  for (let root = 36; root <= 80; root++)
    for (const third of ['3', 'b3']) {
      const labels = degreeNotes(root, ['1', third, '5']);
      const letters = labels.map((v) => 'CDEFGAB'.indexOf(v[0]));
      expect(letters.map((i) => (i - letters[0] + 7) % 7)).toEqual([0, 2, 4]);
      expect(
        labels.map(
          (p, i) =>
            12 * (1 + Number(p.slice(-1))) +
            [0, 2, 4, 5, 7, 9, 11][letters[i]] +
            (p.includes('♭') ? -1 : 1) * (p.length - 2),
        ),
      ).toEqual([0, third === '3' ? 4 : 3, 7].map((n) => root + n));
    }
});
