import { application, type App } from '../../server/app';
import { loadConfig } from '../../server/config';

export async function openLibrary(port = 4375) {
  const cfg = loadConfig({
    PUBLIC_SITE_URL: 'http://127.0.0.1:' + port,
    DM_PORT: String(port),
    DM_LAN: 'false',
    TRUST_LOCAL_PROXY: 'false',
  });
  const app = await application(cfg);
  await app.ready();
  return { app, cfg, close: () => app.close() };
}
export async function serveLibrary(port: number) {
  const server = await openLibrary(port);
  try {
    await server.app.listen({ port, host: '127.0.0.1' });
    return server;
  } catch (e) {
    await server.close();
    throw e;
  }
}

export function request(
  app: App,
  url: string,
  options: {
    remoteAddress?: string;
    method?: 'GET' | 'POST' | 'HEAD';
    headers?: Record<string, string>;
    body?: Record<string, unknown>;
  } = {},
) {
  const host = '127.0.0.1:4375';
  return app.inject({
    url,
    remoteAddress: options.remoteAddress ?? '127.0.0.1',
    method: options.method ?? (options.body ? 'POST' : 'GET'),
    headers: { host, origin: 'http://' + host, ...options.headers },
    payload: options.body,
  });
}
