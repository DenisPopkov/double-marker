import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { missing } from '../common';
import { throttle } from '../http';
import { bookForProduct } from '../../src/data/catalog';
import { readPath } from '../../src/data/presentation';
import { lessonById } from '../../src/data/lessons';
import type { DoctorCard, DoctorIndexItem, DoctorSession } from '../../src/school/doctor-model';
import { photosFor } from './hands';
import { doctorCases } from './doctor-data';
import { audioForIssue, doctorWav } from './doctor-audio';

// Only titles and terms are needed to index the diagnostic guide.
export const doctorIndex: DoctorIndexItem[] = doctorCases.map(({ id, title, tags }) => ({
  id,
  title,
  tags,
}));
const byId = new Map(doctorCases.map((entry) => [entry.id, entry]));
const route = '/api/school/doctor';
const issueParam = z.object({ id: z.string().regex(/^[a-z][a-z0-9-]{0,40}$/) });
function cards(): DoctorCard[] {
  return doctorIndex.map((entry) => {
    const item = byId.get(entry.id)!;
    const sources = item.links.map(([key, chapter]) => {
      const book = bookForProduct(key);
      if (book)
        return {
          title: book.id + ' · ' + book.title,
          href: readPath(book) + (chapter ? '?chapter=' + chapter : ''),
        };
      const lesson = lessonById(key);
      return { title: lesson.title, href: lesson.href };
    });
    return {
      ...entry,
      group: item.group,
      sound: !!item.audio,
      sources,
    };
  });
}

export async function registerDoctor(app: FastifyInstance) {
  function issue(req: FastifyRequest) {
    const { id } = issueParam.parse(req.params);
    const item = byId.get(id);
    if (!item) throw missing();
    return item;
  }
  app.get(route, throttle(120), async (_req, reply) => {
    reply.header('Cache-Control', 'private, no-store');
    return cards();
  });
  app.get(route + '/:id', throttle(160), async (req, reply): Promise<DoctorSession> => {
    reply.header('Cache-Control', 'private, no-store');
    const item = issue(req);
    const { id, first, audio, reference, warning } = item;
    const hands = ['Первые звуки', 'Техника', 'Аккорды'].includes(item.group)
      ? item.links
          .map(([key, chapter]) =>
            chapter ? (photosFor(key + '-' + chapter) ?? photosFor(key + '-1')) : photosFor(key),
          )
          .find(Boolean)
      : undefined;
    return { id, first, reference, warning, hands, audio: audio ? audioForIssue(id, audio) : undefined };
  });
  app.get(route + '/:id/:side.wav', throttle(220), async (req, reply) => {
    reply.header('Cache-Control', 'private, no-store');
    const item = issue(req);
    const { side } = z.object({ side: z.enum(['a', 'b']) }).parse(req.params);
    if (!item.audio) throw missing();
    return reply.type('audio/wav').send(doctorWav(item.audio, side === 'a' ? 0 : 1));
  });
}
