import { afterAll, beforeAll, expect, it } from 'vitest';
import { openLibrary, request } from '../support/library';
import { loadConfig } from '../../server/config';
import { academySets, setLink } from '../../src/data/academy-sets';
import { editions, sku } from '../../src/data/catalog';
import { packs } from '../../src/data/packs';

let server: Awaited<ReturnType<typeof openLibrary>>;
beforeAll(async () => {
  server = await openLibrary();
});
afterAll(async () => {
  await server?.close();
});

it('Сайт работает без ключей, базы данных и сессии. Настройки предыдущей версии игнорируются', async () => {
  const cfg = { PUBLIC_SITE_URL: 'http://localhost:4321', DM_LAN: 'false' };
  expect(
    loadConfig({
      ...cfg,
      DATABASE_URL: 'disabled',
      STORE_MODE: 'live',
      TOKEN_SECRET: 'disabled',
      MARKETING_SCHEDULER: 'true',
    }),
  ).toEqual(loadConfig(cfg));
  const health = await request(server.app, '/api/health');
  expect(health.statusCode).toBe(200);
  expect(health.json()).toEqual({ ok: true, service: 'double-marker', mode: 'free' });
  expect(health.headers['set-cookie']).toBeUndefined();
  const index = await request(server.app, '/api/editions');
  expect(index.json()).toEqual([
    ...editions.map((b) => ({ id: sku(b), title: b.title, kind: 'book' })),
    ...packs.map((w) => ({ id: w.id, title: w.title, kind: 'workbook' })),
  ]);
  expect(index.json()).toHaveLength(editions.length + packs.length);
  expect(index.headers['set-cookie']).toBeUndefined();
  const other = await request(server.app, '/api/editions', {
    headers: { cookie: 'dm_session=unused; dm_cart=unused' },
  });
  expect(other.body).toBe(index.body);
  expect(other.headers['set-cookie']).toBeUndefined();
});

it('Старые ссылки на подборки ведут на соответствующую программу без параметров', async () => {
  const redirects = new Map<string, string>([
    ['shop', '/programs/'],
    ['collection', '/programs/'],
    ['shop/starter-set', setLink('first-set')],
    ['shop/grip-set', setLink('solo-set')],
    ['shop/gear-set', setLink('tone-set')],
    ...academySets.map(({ id }): [string, string] => ['shop/' + id, setLink(id)]),
  ]);
  for (const [path, target] of redirects) {
    for (const end of ['', '/']) {
      const response = await request(server.app, '/' + path + end + '?token=obsolete');
      expect(response.statusCode, path).toBe(301);
      expect(response.headers.location).toBe(target);
    }
    expect((await request(server.app, target)).statusCode).toBe(200);
  }
  expect((await request(server.app, '/shop/unknown/')).statusCode).toBe(404);
});
it('Корзина, платёж, доступ по письму и кабинет продавца выведены из работы', async () => {
  for (const path of [
    'cart',
    'checkout',
    'order',
    'mock',
    'gift',
    'gate',
    'admin',
    'newsletter',
    'login',
    'recover',
    'restore',
    'private',
    'server',
    'private/web',
    'workbooks',
    '404.html',
  ]) {
    const result = await request(server.app, '/' + path + (path.endsWith('.html') ? '' : '/'));
    expect(result.statusCode, path).toBe(404);
    expect(result.headers['set-cookie']).toBeUndefined();
  }
  for (const action of [
    'access',
    'session',
    'cart',
    'checkout',
    'orders',
    'order',
    'store',
    'gift',
    'pay',
    'webhook',
    'mock',
    'restore',
    'recovery',
    'newsletter',
    'studio',
    'admin',
    'school/sync',
    'school/recover',
    'school/login',
    'marketing',
    'coupons',
    'entitlements',
  ]) {
    for (const body of [undefined, {}]) {
      const result = await request(server.app, '/api/' + action, { body });
      expect(result.statusCode, action).toBe(404);
      expect(result.json()).toEqual({ error: 'Не найдено', code: 'missing' });
      expect(result.headers['set-cookie']).toBeUndefined();
    }
  }
});
it('Открытые страницы сохраняют границы локальной сети и не выдают исходники', async () => {
  for (const path of ['/', '/library/', '/downloads/', '/books/', '/school/tuner/', '/programs/']) {
    const result = await request(server.app, path);
    expect(result.statusCode).toBe(200);
    expect(result.headers['x-frame-options']).toBe('DENY');
    expect(result.headers['content-security-policy']).toContain("default-src 'self'");
    expect(result.headers['permissions-policy']).toContain(
      path.includes('tuner') ? 'microphone=(self)' : 'microphone=()',
    );
    expect(result.headers['set-cookie']).toBeUndefined();
    expect(result.body).not.toMatch(
      /₽|оплатить|купить книгу|корзин[аеу]|восстановить покупки|priceCurrency|["']offers["']/i,
    );
  }
  for (const file of [
    '.env',
    'private/books.html',
    'private/editions/p24.pdf',
    '.local/backups/',
    'server/app.ts',
    'package.json',
    'src/data/catalog.ts',
    'tests/support/library.ts',
    'docs/owner.md',
    'site-review/index.html',
  ]) {
    expect((await request(server.app, '/' + file)).statusCode, file).toBe(404);
  }
  for (const headers of [
    { host: 'www.example.org' },
    { origin: 'https://example.org' },
    { 'sec-fetch-site': 'cross-site' },
    { 'content-type': 'text/plain' },
  ] as Record<string, string>[]) {
    const crossSite = await request(server.app, '/api/school/find', { body: { query: 'аккорд' }, headers });
    expect(crossSite.statusCode).toBe(403);
  }
});
