import type { AtlasCard } from '../../src/academy/model';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { missing } from '../common';
import { throttle } from '../http';
import { roots } from './books/voicing';
import { simplify } from '../../src/academy/chord-symbol';
export function findCards(
  atlasDirectory: AtlasCard[],
  {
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
  },
) {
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

export function registerAtlas(app: FastifyInstance, cards: AtlasCard[] | undefined) {
  app.get('/api/editions/p20/lookup', throttle(160), async (req) => {
    if (!cards) throw missing();
    const pc = z.coerce.number().int().min(0).max(11).optional();
    const input = z
      .strictObject({
        query: z.string().max(24).optional(),
        position: pc,
        bass: pc,
        top: pc,
        from: z.coerce.number().int().min(0).max(999).optional(),
      })
      .parse(req.query);
    return findCards(cards, input);
  });
}
