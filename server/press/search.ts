import { atlasDirectory } from './books/atlas';
import { roots } from './books/voicing';
import { simplify } from '../../src/academy/chord-symbol';
export function searchCards({
  query = '',
  bass,
  position,
  top,
  from = 0,
}: {
  query?: string;
  bass?: number;
  position?: number;
  top?: number;
  from?: number;
}) {
  const parts = query.split('/');
  if (
    parts.some((part) => /^\s*(?:♭|♯|диез|бемоль)/i.test(part)) ||
    parts.length > 2 ||
    (parts.length === 2 && parts.some((s) => !s.trim()))
  )
    return { count: 0, items: [] };
  const [symbol, below] = parts.map(simplify);
  const list = atlasDirectory.filter(
    (c) =>
      (!symbol || simplify(c.symbol) === symbol) &&
      (!below || simplify(roots[c.bass % 12]) === below) &&
      (position === undefined || c.position === position) &&
      (bass === undefined || c.bass % 12 === bass) &&
      (top === undefined || c.melody % 12 === top),
  );
  return { count: list.length, items: list.slice(from, from + 15) };
}
