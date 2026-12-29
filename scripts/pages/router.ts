import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { Problem, missing, invalid } from '../../server/common';
import { SampleNeeded } from './media';

export type Query = { url: URL; method: string; body?: string };
export type Result = { status: number; type: string; value: unknown };
export type Task = (query: Query) => Promise<Result>;

type Handler = (req: unknown, reply: unknown) => Promise<unknown>;
type Route = { pattern: RegExp; names: string[]; method: string; run: Handler };

export function createRouter() {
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

  async function handle({ url, method, body }: Query): Promise<Result> {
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
        return { status, type, value: result };
      } catch (e) {
        if (!(e instanceof SampleNeeded)) throw e;
        await e.load();
      }
    }
  }

  return {
    app: router as unknown as FastifyInstance,
    handle: async (query: Query): Promise<Result> => {
      try {
        return await handle(query);
      } catch (e) {
        const error =
          e instanceof Problem
            ? e
            : e instanceof z.ZodError
              ? invalid()
              : new Problem(500, 'worker', 'Не удалось подготовить упражнение.');
        return {
          status: error.status,
          type: 'application/json',
          value: { error: error.message, code: error.code },
        };
      }
    },
  };
}
