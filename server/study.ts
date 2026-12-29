import type { FastifyInstance, FastifyRequest } from 'fastify';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { practiceIndex, practiceScore } from './school/rehearsal';
import { earFirst } from './school/ear-pages';
import { project } from './school/teaching';
import { films } from './press/videos';
import { registerAtlas } from './press/atlas-query';
import { atlasDirectory } from './press/books/atlas';
import { workById } from './press';
import { sessionExample, audioCard, comparison, recording } from './press/lab';
import { studies } from './workshops';
import { registerInteractive } from './interactive';
import { missing } from './common';
import { throttle } from './http';
import type { Chapter } from '../src/academy/model';
import { bookForProduct } from '../src/data/catalog';

const product = z.object({ id: z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/) });
const section = product.extend({ n: z.coerce.number().int().min(1).max(1500) });
const route = '/api/editions/:id';
const chapterRoute = route + '/chapters/:n';

export async function registerStudy(app: FastifyInstance) {
  function read(req: FastifyRequest) {
    const { id, n } = section.parse(req.params);
    const book = workById(id);
    if (!book || !bookForProduct(id)) throw missing();
    const entry = book.units[n - 1];
    if (!entry) throw missing();
    return { entry, id, n, count: book.units.length };
  }
  registerInteractive(
    app,
    (req) => {
      const { entry, id, n } = read(req);
      return { entry, lab: () => sessionExample(id, n, entry) };
    },
    (id) => studies.find((s) => s.id === id),
  );
  app.get('/samples/P04.pdf', async (_req, reply) => reply.redirect('/api/editions/p04/file'));
  app.get(route, throttle(150), async (req) => {
    const { id } = product.parse(req.params);
    const book = bookForProduct(id);
    if (!book) throw missing();
    return book.facts!;
  });
  app.get(chapterRoute, throttle(240), async (req): Promise<Chapter> => {
    const { entry, id, n, count } = read(req);
    const { title, prose, figure, example, tryIt } = entry;
    const tasks = entry.tasks.map((q) => ({
      ask: q.ask,
      ear: !!q.ear,
      steps: q.hints?.length || 0,
      // Stable across refresh without passing the manuscript's ordering or keys.
      choices: [...q.choices].sort((a, b) => a.localeCompare(b, 'ru')),
    }));
    const audio = comparison(entry.audio, figure);
    const sheets = entry.sheets.map(({ answer: _, hints, audio, ...s }, i) => ({
      ...s,
      blind: s.blind || (!s.blank && audio.length > 0 && earFirst(id, n, i + 1)) || undefined,
      levels: hints?.map((h) => h.label),
      audio: audio.map((a) => recording(a, s.figure)),
    }));
    const drill = sessionExample(id, n, entry);
    const lab = drill ? { ...drill, audio: drill.audio.map(audioCard) } : undefined;
    return {
      id,
      index: n,
      count,
      unit: {
        project: project(workById(id)!, n),
        sheets,
        video: films[id + '-' + n],
        title,
        prose,
        figure,
        example,
        tryIt,
        tasks,
        audio,
        lab,
      },
    };
  });
  app.get(route + '/practice', throttle(120), async (req) => {
    const { id } = product.parse(req.params);
    if (!bookForProduct(id)) throw missing();
    return practiceIndex(id);
  });
  app.get(chapterRoute + '/practice/:track', throttle(240), async (req) => {
    const { id, n } = read(req);
    const { track } = z.object({ track: z.string().regex(/^(?:b|lab)?[1-9]\d{0,2}$/) }).parse(req.params);
    return practiceScore(id, n, track);
  });
  app.get(route + '/pages/:n.webp', throttle(360), async (req, reply) => {
    const { id, n } = section.parse(req.params);
    const book = bookForProduct(id);
    if (!book?.facts || n > book.facts.pages) throw missing();
    const page = await readFile(`private/print/${id}/${n}.webp`).catch(() => {
      throw missing();
    });
    return reply.header('Cache-Control', 'private, no-store').type('image/webp').send(page);
  });
  registerAtlas(app, bookForProduct('p20') ? atlasDirectory : undefined);
}
