import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { SearchResult } from '../../src/school/results';
import { throttle } from '../http';

export function findEndpoint(app: FastifyInstance, search: (query: string) => SearchResult) {
  app.post('/api/school/find', throttle(120), async (req) => {
    const { query } = z.strictObject({ query: z.string().trim().min(2).max(100) }).parse(req.body);
    return search(query);
  });
}
