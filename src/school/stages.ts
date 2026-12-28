import type { AcademySet } from '../data/academy-sets';
// Keep the reader and progress export independent of the full course texts.
// Tests compare these limits with every actual chapter and program.
export const stageCounts: Record<AcademySet['id'], number> = {
  'first-set': 7,
  'days-set': 13,
  'solo-set': 7,
  'acoustic-set': 7,
  'rock-set': 7,
  'metal-set': 7,
  'tone-set': 7,
  'studio-set': 7,
  'composer-set': 7,
  'resonance-set': 6,
  'rehearse-set': 6,
  'roots-set': 6,
  'pick-set': 6,
  'independent-set': 6,
  'color-set': 6,
  'dance-set': 6,
  'space-set': 6,
  'odd-set': 6,
  'cinema-set': 6,
  'chain-set': 6,
  'microphone-set': 6,
  'switch-set': 6,
  'take-set': 6,
  'voices-set': 6,
  'jazz-set': 6,
  'sight-set': 6,
  'trio-set': 6,
  'melody-set': 6,
  'concert-set': 6,
  'all-set': 12,
};
export const possibleStages = new Set(
  Object.entries(stageCounts).flatMap(([id, n]) => Array.from({ length: n }, (_, i) => id + '.' + (i + 1))),
);
