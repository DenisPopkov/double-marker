import { editions, sku } from '../../data/catalog';
import { readPath } from '../../data/presentation';
export const entries = editions.map((b) => ({
  id: sku(b),
  title: b.title,
  url: readPath(b),
  chapters: b.contents,
}));
export type EditionRef = (typeof entries)[number];
