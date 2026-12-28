// Use the same schemas, teaching material, answer keys, and audio synthesis
// as the local edition. No account, cookies, or learner input leaves this worker.
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { registerStudy } from '../../server/study';
import { registerSchool } from '../../server/school';
import { Problem, missing, invalid } from '../../server/common';
import { editions, sku } from '../../src/data/catalog';
import { packs } from '../../src/data/packs';
import { SampleNeeded } from './media';

type RequestData = { id: number; path: string; method: string; body?: string };
type Handler = (req: unknown, reply: unknown) => Promise<unknown>;
type Route = { pattern: RegExp; names: string[]; method: string; run: Handler };
const routes: Route[] = [];
function register(method: string) {
  return (url: string, ...args: unknown[]) => {
    const names: string[] = [];
    const pattern = new RegExp(
      '^' +
        url.replaceAll('.', '\\.').replace(/:(\w+)/g, (_, key) => {
          names.push(key);
          return '([a-zA-Z0-9_-]+)';
        }) +
        '$',
    );
    routes.push({ pattern, names, method, run: args.at(-1) as Handler });
  };
}
const router = { get: register('GET'), post: register('POST'), route() {} };
router.get('/api/editions', async () => [
  ...editions.map((b) => ({ id: sku(b), title: b.title, kind: 'book' })),
  ...packs.map((b) => ({ id: b.id, title: b.title, kind: 'workbook' })),
]);
await registerStudy(router as unknown as FastifyInstance);
await registerSchool(router as unknown as FastifyInstance);

async function handle({ id, path, method, body }: RequestData) {
  const url = new URL(path, location.origin);
  if (url.origin !== location.origin) throw missing();
  const route = routes.find((r) => r.method === method && r.pattern.test(url.pathname));
  if (!route) throw missing();
  const match = route.pattern.exec(url.pathname)!;
  const params = Object.fromEntries(route.names.map((name, i) => [name, match[i + 1]]));
  const req = {
    params,
    query: Object.fromEntries(url.searchParams),
    body: body ? JSON.parse(body) : undefined,
  };
  let status = 200,
    type = 'application/json';
  const reply = {
    header() {
      return this;
    },
    type(value: string) {
      type = value;
      return this;
    },
    status(value: number) {
      status = value;
      return this;
    },
    send(value: unknown) {
      return value;
    },
  };
  for (;;) {
    try {
      const result = await route.run(req, reply);
      const payload = result instanceof Uint8Array ? new Uint8Array(result).buffer : JSON.stringify(result);
      self.postMessage(
        { id, status, type, payload },
        { transfer: typeof payload === 'string' ? [] : [payload] },
      );
      return;
    } catch (e) {
      if (!(e instanceof SampleNeeded)) throw e;
      await e.load();
    }
  }
}
self.onmessage = ({ data }: MessageEvent<RequestData>) => {
  void handle(data).catch((e) => {
    const error =
      e instanceof Problem
        ? e
        : e instanceof z.ZodError
          ? invalid()
          : new Problem(500, 'worker', 'Не удалось подготовить упражнение.');
    self.postMessage({
      id: data.id,
      status: error.status,
      type: 'application/json',
      payload: JSON.stringify({ error: error.message, code: error.code }),
    });
  });
};
