import { recallCard } from './recall';
import { registerCoach } from './coach';
import { registerBand } from './band';
import { programFor } from './programs';
import { registerDoctor } from './doctor';
import { lookUp } from './find';
import { studentShelf } from './shelf';
import { registerMedia } from './media';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { missing } from '../common';
import { throttle } from '../http';
import { month, monthIndex } from './month';
import { bookForProduct } from '../../src/data/catalog';
import { readPath } from '../../src/data/presentation';
import { lessonById } from '../../src/data/lessons';

export async function registerSchool(app: FastifyInstance) {
  await registerDoctor(app);
  registerMedia(app);
  registerBand(app);
  registerCoach(app);
  app.post('/api/school/find', throttle(120), async (req) => {
    const { query } = z.strictObject({ query: z.string().trim().min(2).max(100) }).parse(req.body);
    return lookUp(query);
  });
  app.get('/api/school/programs/:id', throttle(120), async (req) => {
    const { id } = z.object({ id: z.string().regex(/^[a-z]+-set$/) }).parse(req.params);
    return programFor(id);
  });
  // Never include an answer in the first request. The same handler runs
  // inside the static Pages worker, including when the question uses audio.
  app.get('/api/school/review/:topic/:round/:side', throttle(180), async (req) => {
    const {topic, round, side} = z.object({
      topic: z.string().regex(/^[a-z0-9-]{1,35}(?:_[1-9][0-9]?)?$/),
      round: z.enum(['week', 'month']),
      side: z.enum(['prompt', 'solution']),
    }).parse(req.params);
    const {solution,...prompt} = recallCard(topic.replace('_','.'), round);
    return side === 'solution' ? solution : prompt;
  });
  const shelf = studentShelf();
  app.get('/api/school/me', throttle(120), async () => shelf);
  app.get('/api/school/month', throttle(120), async () => monthIndex);
  app.get('/api/school/month/:day', throttle(160), async (req) => {
    const { day } = z.object({ day: z.coerce.number().int().min(1).max(30) }).parse(req.params);
    const entry = month.find((x) => x.day === day);
    if (!entry) throw missing();
    const book = bookForProduct(entry.source);
    const source = book
      ? { title: book.title, href: readPath(book) + (day === 1 ? '?chapter=1&intro=1' : '') }
      : lessonById(entry.source);
    return { ...entry, reference: source ? { href: source.href, title: source.title } : null };
  });
}
