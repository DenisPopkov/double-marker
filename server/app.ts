import {TLSSocket} from 'node:tls';
import {registerDevice,type LanListener} from './lan-https';
import { registerMaterials } from './materials';
import { academySet, setLink } from '../src/data/academy-sets';
import { publicCSP } from './boundary';
import Fastify, { type FastifyInstance } from 'fastify';
import limiter from '@fastify/rate-limit';
import serve from '@fastify/static';
import { resolve } from 'node:path';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import type { Config } from './config';
import { loopback } from './config';
import { requestScope } from './network';
import { Problem, denied, missing } from './common';
import { registerSchool } from './school';
import { registerStudy } from './study';
export type App = FastifyInstance;
export async function application(cfg: Config, staticBuild = true, lan?:LanListener) {
  const site = new URL(cfg.site);
  const csp = staticBuild ? await publicCSP() : '';
  const app = Fastify({
    logger: false,
    bodyLimit: 32768,
    requestTimeout: 30000,
    trustProxy: cfg.proxy ? ['127.0.0.1', '::1'] : false,
    routerOptions: { maxParamLength: 130 },
  });
  await app.register(limiter, { global: false, max: 120, timeWindow: 60000, skipOnError: false });
  app.setErrorHandler((error, req, reply) => {
    const problem = error instanceof Problem ? error : undefined;
    const code = (error as { statusCode?: number } | undefined)?.statusCode;
    const status =
      problem?.status ?? (error instanceof z.ZodError ? 400 : code && code >= 400 && code < 500 ? code : 500);
    const message =
      problem?.message ??
      (status === 429
        ? 'Слишком много запросов. Подождите минуту.'
        : status === 413
          ? 'Слишком большой файл.'
          : status >= 500
            ? 'Сервис временно недоступен. Повторите попытку.'
            : 'Проверьте данные запроса.');
    if (status >= 500 && !problem)
      console.error('Запрос не завершён', req.method, req.routeOptions?.url || 'unknown', req.id);
    return reply
      .header('Cache-Control', 'no-store')
      .status(status)
      .send({
        error: message,
        code: problem?.code ?? (status === 429 ? 'too_many' : status >= 500 ? 'internal' : 'invalid'),
      });
  });
  app.addHook('onRequest', async (req, reply) => {
    const path = req.url.split('?')[0];
    const audioPage = /^\/school\/(?:tuner|practice|band|studio|listener|race|rig)(?:\/(?:index\.html)?)?$/.test(path);
    reply
      .header('X-Content-Type-Options', 'nosniff')
      .header('Referrer-Policy', 'strict-origin')
      .header('X-Frame-Options', 'DENY')
      .header('Cross-Origin-Resource-Policy', 'same-origin')
      .header(
        'Permissions-Policy',
        'camera=(),microphone=' + (audioPage ? '(self)' : '()') + ',geolocation=()',
      );
    if (csp && !path.startsWith('/api/')) reply.header('Content-Security-Policy', csp);
    if (path.startsWith('/api/') || path.startsWith('/admin'))
      reply.header('Cache-Control', 'no-store, private').header('X-Robots-Tag', 'noindex, nofollow');
    const host = req.headers.host || '';
    const encrypted=!!lan&&req.raw.socket instanceof TLSSocket&&req.raw.socket.encrypted;
    if (!loopback(site.hostname)) {
      if (host !== site.host) throw denied();
    } else if (!requestScope(host, req.raw.socket, encrypted&&lan?{port:lan.port,lanHosts:lan.hosts()}:cfg)) throw denied();
    if (!['GET', 'HEAD'].includes(req.method)) {
      if (
        req.headers.origin !== (cfg.secure||encrypted ? 'https://' : 'http://') + host ||
        req.headers['sec-fetch-site'] === 'cross-site'
      )
        throw denied();
      if (path.startsWith('/api/') && req.headers['content-type']?.split(';')[0].trim() !== 'application/json')
        throw denied();
    }
  });
  app.get('/api/health', async () => ({
    ok: true,
    service: 'double-marker',
    mode: 'free',
  }));
  if(lan)registerDevice(app,lan);
  registerMaterials(app);
  await registerStudy(app);
  await registerSchool(app);
  if (staticBuild) {
    // Keep bookmarks to the former study sets useful. Discard any query values.
    const moves = new Map([
      ['starter-set', 'first-set'],
      ['gear-set', 'tone-set'],
      ['grip-set', 'solo-set'],
    ]);
    for (const path of ['/shop', '/shop/', '/collection', '/collection/'])
      app.get(path, async (_req, reply) => reply.redirect('/programs/', 301));
    for (const path of ['/shop/:id', '/shop/:id/'])
      app.get<{ Params: { id: string } }>(path, async (req, reply) => {
        const id = moves.get(req.params.id) || req.params.id;
        if (!academySet(id)) throw missing();
        return reply.redirect(setLink(id), 301);
      });
    // A direct request for the error template must keep its status too.
    app.get('/404.html', (_request, reply) => reply.callNotFound());
    await app.register(serve, {
      root: resolve('dist'),
      redirect: true,
      index: ['index.html'],
      dotfiles: 'deny',
      allowedPath: (p) =>
        !p.split('/').some((segment) => segment.startsWith('.')) &&
        !/^(?:\/)?(?:private|server|workbooks|api|admin)(?:\/|$)/.test(p),
    });
  }
  // Serve the prebuilt missing page directly. Re-entering the static file
  // sender from its own missing-file hook opened a second stream for each 404.
  const missingPage = staticBuild ? await readFile(resolve('dist/404.html')) : null;
  app.setNotFoundHandler((request, reply) => {
    reply.status(404);
    if (missingPage && !/^\/(?:api|admin)(\/|$)/.test(request.url))
      return reply.type('text/html; charset=utf-8').header('Cache-Control', 'no-store').send(missingPage);
    return reply.send({ error: 'Не найдено', code: 'missing' });
  });
  return app;
}
