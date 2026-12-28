import type { FastifyInstance } from 'fastify';
import { open } from 'node:fs/promises';
import { throttle } from '../http';
import { rigAudio } from './rig-source';
import { missing } from '../common';
import { listeningSample } from './audition';
import { playExample } from '../press/audio';
import { demos } from './demos';
import { z } from 'zod';

const input = z.object({ id: z.string().regex(/^[a-z][a-z0-9-]{1,48}$/) });
export function byteRange(header: string | undefined, length: number) {
  if (!header) return { start: 0, end: length - 1 };
  const found = header.match(/^bytes=(\d{0,12})-(\d{0,12})$/);
  if (!found || (!found[1] && !found[2])) return null;
  const start = found[1] ? Number(found[1]) : Math.max(0, length - Number(found[2]));
  const end = found[1] && found[2] ? Math.min(length - 1, Number(found[2])) : length - 1;
  return end < start || start >= length ? null : { start, end };
}
export function registerMedia(app: FastifyInstance) {
  app.get('/api/school/rig/:bank/:track.wav', throttle(180), async (req, reply) => {
    const { bank, track } = z
      .object({
        bank: z.enum(['direct', 'nylon', 'electric', 'steel', 'twelve']),
        track: z.coerce.number().int().min(1).max(3),
      })
      .parse(req.params);
    return reply.type('audio/wav').send(rigAudio(bank, track));
  });
  app.get('/api/school/sample/:id.wav', throttle(150), async (req, reply) => {
    const { id } = input.parse(req.params);
    const preview = listeningSample(id);
    if (!preview) throw missing();
    return reply.type('audio/wav').send(playExample(preview.clip, 'both', preview.clip.bpm, 0, preview.timbre));
  });
  for (const kind of ['study', 'lesson', 'voice'] as const)
    app.route({
      method: ['GET', 'HEAD'],
      url:
        kind === 'study'
          ? '/api/studies/:id.mp4'
          : '/api/editions/:id/' + (kind === 'voice' ? 'speech.mp3' : 'demo.mp4'),
      exposeHeadRoute: false,
      ...throttle(480),
      handler: async (req, reply) => {
        const { id } = z.object({ id: z.string() }).parse(req.params);
        if (
          kind === 'study'
            ? !/^[1-5][0-9]{2}$/.test(id) || Number(id) < 101 || Number(id) > 500
            : !Object.hasOwn(demos, id)
        )
          throw missing();
        const source =
          kind === 'voice'
            ? 'private/voice/' + id + '.mp3'
            : (kind === 'study' ? 'private/studies/' : 'private/demos/') + id + '.mp4';
        const file = await open(source, 'r').catch(() => {
          throw missing();
        });
        try {
          const { size } = await file.stat();
          const range = byteRange(req.headers.range, size);
          reply.header('Accept-Ranges', 'bytes');
          if (!range) {
            await file.close();
            return reply
              .status(416)
              .header('Content-Range', 'bytes */' + size)
              .send();
          }
          const { start, end } = range;
          if (req.headers.range)
            reply.status(206).header('Content-Range', 'bytes ' + start + '-' + end + '/' + size);
          if (kind === 'voice')
            reply.header('Content-Disposition', 'inline; filename="DoubleMarker-' + id + '.mp3"');
          reply.type(kind === 'voice' ? 'audio/mpeg' : 'video/mp4').header('Content-Length', end - start + 1);
          if (req.method === 'HEAD') {
            await file.close();
            return reply.send();
          }
          return reply.send(file.createReadStream({ start, end }));
        } catch (err) {
          await file.close();
          throw err;
        }
      },
    });
}
