import {clickPattern} from './press/metre';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { practiceIndex, practiceScore } from './school/rehearsal';
import { earFirst } from './school/ear-pages';
import { project } from './school/teaching';
import { films } from './press/videos';
import { evaluateListening } from './press/listening';
import { searchCards } from './press/search';
import { workById } from './press';
import { sessionExample, audioCard, comparison, recording } from './press/lab';
import { playExample } from './press/audio';
import { studies } from './workshops';
import { missing, invalid } from './common';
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
  app.post('/api/lessons/:id/fieldwork', throttle(160), async (req) => {
    const { id } = product.parse(req.params);
    const task = studies.find((s) => s.id === id);
    if (!task) throw missing();
    const body = z
      .union([
        z.strictObject({ choice: z.number().int().min(0).max(2) }),
        z.strictObject({ reveal: z.literal(true) }),
      ])
      .parse(req.body);
    // A first miss leaves the other alternatives open. The key is available
    // only on a correct attempt or an explicit request for the explanation.
    if ('choice' in body && body.choice !== task.key) return { correct: false };
    return { correct: 'choice' in body ? true : null, key: task.key, why: task.why, follow: task.follow };
  });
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
    const audio = comparison(entry.audio,figure);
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
  app.post(chapterRoute + '/sheets/:k/check', throttle(220), async (req) => {
    const { entry } = read(req);
    const { k } = z.object({ k: z.coerce.number().int().positive().max(200) }).parse(req.params);
    const item = entry.sheets[k - 1];
    if (!item) throw missing();
    const input = z
      .union([
        z.strictObject({ hint: z.number().int().positive().max(6).optional() }),
        z.strictObject({ cells: z.array(z.string().max(4)).min(8).max(16) }),
      ])
      .parse(req.body ?? {});
    if ('cells' in input) {
      if (!item.dictation || item.dictation !== input.cells.length) throw invalid();
      return evaluateListening(item.audio[0], input.cells);
    }
    if (input.hint) {
      const hint = item.hints?.[input.hint - 1];
      if (!hint) throw invalid();
      return { hint: hint.text };
    }
    return { answer: item.answer };
  });
  app.post(chapterRoute + '/answers/:k', throttle(220), async (req) => {
    const { entry } = read(req);
    const { k } = z.object({ k: z.coerce.number().int().positive().max(20) }).parse(req.params);
    const question = entry.tasks[k - 1];
    if (!question) throw missing();
    const input = z
      .union([
        z.strictObject({ choice: z.string().min(1).max(300) }),
        z.strictObject({ reveal: z.literal(true) }),
        z.strictObject({ hint: z.number().int().positive().max(10) }),
      ])
      .parse(req.body);
    if ('hint' in input) {
      const text = question.hints?.[input.hint - 1];
      if (!text) throw missing();
      return { text };
    }
    if ('choice' in input && !question.choices.includes(input.choice)) throw invalid();
    return {
      right: 'choice' in input && input.choice === question.correct,
      correct: question.correct,
      why: question.why,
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
  app.get(chapterRoute + '/audio/:track.wav', throttle(360), async (req, reply) => {
    const { entry, id, n } = read(req);
    const { track } = z.object({ track: z.string().regex(/^(?:q|b|lab)?[1-9]\d{0,2}$/) }).parse(req.params);
    const { part, tempo, click, timbre } = z
      .strictObject({
        timbre: z.enum(['model', 'electric', 'nylon']).default('model'),
        part: z.enum(['first', 'second', 'both']).default('both'),
        tempo: z.coerce.number().int().min(40).max(156).optional(),
        click: z.enum(['0', '1']).default('0'),
      })
      .parse(req.query);
    const clip = track.startsWith('lab')
      ? sessionExample(id, n, entry)?.audio[Number(track.slice(3)) - 1]
      : track.startsWith('b')
        ? entry.sheets.flatMap((s) => s.audio)[Number(track.slice(1)) - 1]
        : track.startsWith('q')
          ? entry.tasks[Number(track.slice(1)) - 1]?.ear
          : entry.audio[Number(track) - 1];
    if (!clip || (!clip.second && part !== 'both')) throw missing();
    const spacing=click==='1'?clickPattern(entry,clip,track.startsWith('lab')?sessionExample(id,n,entry)?.figure:undefined):0;
    return reply.type('audio/wav').send(playExample(clip, part, tempo, spacing, timbre));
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
  app.get('/api/editions/p20/lookup', throttle(160), async (req) => {
    if (!bookForProduct('p20')) throw missing();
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
    return searchCards(input);
  });
}
