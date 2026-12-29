import { leftFiles } from '../src/school/orientation/editions';
import { academySet } from '../src/data/academy-sets';
import { constants } from 'node:fs';
import { open } from 'node:fs/promises';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { inStart } from '../src/academy/model';
import { editions, sku, bookForProduct } from '../src/data/catalog';
import { packs } from '../src/data/packs';
import { missing } from './common';
import { throttle } from './http';
import { byteRange } from './school/media';
import { archives, downloadLink } from './archives';

interface FileSpec {
  path: string;
  name: string;
  expected?: number;
}
export const formatIndex = [
  ...editions.map((b) => ({ id: sku(b), title: b.title, kind: 'book' as const })),
  ...packs.map((w) => ({ id: w.id, title: w.title, kind: 'workbook' as const })),
];

type Route = (id: string) => FileSpec | undefined;
const formats: Record<string, Route> = {
  file: (id) => {
    const book = bookForProduct(id);
    if (book)
      return {
        path: inStart(id) ? 'public/samples/' + book.id + '.pdf' : 'private/editions/' + id + '.pdf',
        name: book.id + '-' + book.slug + '.pdf',
        expected: book.facts!.bytes,
      };
    const notebook = packs.find((p) => p.id === id);
    if (notebook)
      return { path: 'private/workbooks/' + notebook.id + '.pdf', name: 'workbook-' + notebook.id + '.pdf' };
  },
  'audio.zip': (id) => ({
    path: 'private/audio/' + id + '.zip',
    name: id + '-audio.zip',
    expected: bookForProduct(id)?.facts?.audioBytes,
  }),
  'left.pdf': (id) =>
    leftFiles(id)
      ? { path: 'private/left/' + id + '-left.pdf', name: id + '-left.pdf', expected: leftFiles(id)![0] }
      : undefined,
  'left-print.pdf': (id) =>
    leftFiles(id)?.[1]
      ? {
          path: 'private/left/' + id + '-left-print.pdf',
          name: id + '-left-print.pdf',
          expected: leftFiles(id)![1],
        }
      : undefined,
  'print.pdf': (id) => ({
    path: 'private/paper/' + id + '-print.pdf',
    name: id + '-print.pdf',
    expected: bookForProduct(id)?.facts?.paperBytes,
  }),
  'notebook.pdf': (id) => ({ path: 'private/notebooks/' + id + '.pdf', name: id + '-practice.pdf' }),
  'tracks.zip': (id) =>
    ['p45', 'p46'].includes(id)
      ? { path: 'private/tracks/' + id + '.zip', name: id + '-multitrack.zip' }
      : undefined,
};

// Stream large collections and let mobile clients resume interrupted downloads.
async function send(req: FastifyRequest, reply: FastifyReply, material: FileSpec) {
  const file = await open(material.path, constants.O_RDONLY | constants.O_NOFOLLOW).catch(() => {
    throw missing();
  });
  let streaming = false;
  try {
    const stats = await file.stat();
    const { size } = stats;
    if (!stats.isFile() || !size || (material.expected !== undefined && size !== material.expected))
      throw missing();
    const etag = '"' + size.toString(16) + '-' + Math.trunc(stats.mtimeMs).toString(16) + '"';
    const resume = req.headers['if-range'];
    const header = !resume || resume === etag ? req.headers.range : undefined;
    const range = byteRange(header, size);
    reply.header('Accept-Ranges', 'bytes').header('ETag', etag);
    if (!range)
      return reply
        .status(416)
        .header('Content-Range', 'bytes */' + size)
        .send();
    const { start, end } = range;
    if (header) reply.status(206).header('Content-Range', 'bytes ' + start + '-' + end + '/' + size);
    reply
      .header('Content-Length', end - start + 1)
      .header('Content-Disposition', 'attachment; filename="' + material.name + '"')
      .header('Content-Security-Policy', 'sandbox')
      .type(material.name.endsWith('.zip') ? 'application/zip' : 'application/pdf');
    if (req.method === 'HEAD') return reply.send();
    const stream = file.createReadStream({ start, end });
    streaming = true;
    return reply.send(stream);
  } finally {
    if (!streaming) await file.close();
  }
}

export function registerMaterials(app: FastifyInstance) {
  app.get('/api/editions', throttle(160), async () => formatIndex);
  for (const [kind, resource] of Object.entries(formats)) {
    app.route<{ Params: { id: string } }>({
      method: ['GET', 'HEAD'],
      exposeHeadRoute: false,
      url: '/api/editions/:id/' + kind,
      ...throttle(200),
      handler: async (req, reply) => {
        const { id } = req.params;
        if (kind !== 'file' && kind !== 'left.pdf' && !bookForProduct(id)) throw missing();
        const spec = resource(id);
        if (!spec) throw missing();
        return send(req, reply, spec);
      },
    });
  }
  app.route<{ Params: { id: string } }>({
    method: ['GET', 'HEAD'],
    exposeHeadRoute: false,
    url: '/api/school/programs/:id/files.zip',
    ...throttle(60),
    handler: async (req, reply) => {
      const plan = academySet(req.params.id);
      if (!plan) throw missing();
      return send(req, reply, {
        path: 'private/programs/' + plan.id + '.zip',
        name: 'DoubleMarker-' + plan.id + '.zip',
      });
    },
  });
  for (const archive of archives) {
    app.route({
      method: ['GET', 'HEAD'],
      exposeHeadRoute: false,
      url: downloadLink(archive.key),
      ...throttle(45),
      handler: async (req, reply) => send(req, reply, { path: 'private/' + archive.file, name: archive.file }),
    });
  }
}
