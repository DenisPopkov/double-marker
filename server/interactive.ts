import { extension } from './press/second-pass';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { clickPattern } from './press/metre';
import { playExample } from './press/audio';
import { evaluateListening } from './press/listening';
import { rigAudio } from './school/rig-source';
import type { Fieldwork } from './workshops/field';
import type { Unit } from './press/kit';
import type { sessionExample } from './press/lab';
import { missing, invalid } from './common';
import { throttle } from './http';

const product = z.object({ id: z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/) });
const chapterRoute = '/api/editions/:id/chapters/:n';
export type LabAudio = Pick<NonNullable<ReturnType<typeof sessionExample>>, 'figure' | 'audio'>;
export type LessonKey = Pick<Fieldwork, 'key' | 'why' | 'follow'>;

// These handlers run on Fastify and in the static site's small practice worker.
// Only the source of the exercise changes. Grading and synthesis stay identical.
export function registerInteractive(
  app: FastifyInstance,
  read: (req: FastifyRequest) => { entry: Unit; lab: () => LabAudio | undefined },
  lesson: (id: string) => LessonKey | undefined,
) {
  app.get('/api/school/rig/:bank/:track.wav', throttle(180), async (req, reply) => {
    const { bank, track } = z
      .object({
        bank: z.enum(['direct', 'nylon', 'electric', 'steel', 'twelve']),
        track: z.coerce.number().int().min(1).max(3),
      })
      .parse(req.params);
    return reply.type('audio/wav').send(rigAudio(bank, track));
  });
  app.post('/api/lessons/:id/fieldwork', throttle(160), async (req) => {
    const { id } = product.parse(req.params);
    const task = lesson(id);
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
    return { answer: item.answer, extra: extension(req.params, 's' + k) };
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
    const ear = question.ear;
    return {
      trace: ear ? { bpm: ear.bpm, beat: ear.beat, events: ear.events, second: ear.second } : undefined,
      extra: extension(req.params, 'q' + k),
      right: 'choice' in input && input.choice === question.correct,
      correct: question.correct,
      why: question.why,
    };
  });
  app.get(chapterRoute + '/audio/:track.wav', throttle(360), async (req, reply) => {
    const { entry, lab } = read(req);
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
      ? lab()?.audio[Number(track.slice(3)) - 1]
      : track.startsWith('b')
        ? entry.sheets.flatMap((s) => s.audio)[Number(track.slice(1)) - 1]
        : track.startsWith('q')
          ? entry.tasks[Number(track.slice(1)) - 1]?.ear
          : entry.audio[Number(track) - 1];
    if (!clip || (!clip.second && part !== 'both')) throw missing();
    const spacing =
      click === '1' ? clickPattern(entry, clip, track.startsWith('lab') ? lab()?.figure : undefined) : 0;
    return reply.type('audio/wav').send(playExample(clip, part, tempo, spacing, timbre));
  });
}
