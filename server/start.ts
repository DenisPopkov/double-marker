import {prepareLan,serveLan} from './lan-https';
import { loadConfig } from './config';
import { application } from './app';

async function boot() {
  if (process.argv.slice(2).some((arg) => !['--dev', '--api'].includes(arg)))
    throw Error('Проверьте параметры запуска.');
  const api = process.argv.includes('--api');
  const cfg = loadConfig();
  const lan=prepareLan(cfg,!api);
  const app = await application(cfg, !api,lan);
  const port = api ? cfg.apiPort : cfg.port;
  await app.listen({ host: api ? '127.0.0.1' : cfg.webHost, port });
  console.info(
    'Двойная метка · библиотека · ' + (api ? 'http://127.0.0.1:' + port + '/api/health' : cfg.site + '/'),
  );
  if (!api) {
    for (const host of cfg.lanHosts) console.info('В локальной сети · http://' + host + ':' + cfg.port + '/');
  }
  await serveLan(app,cfg,lan);
  let stopping = false;
  async function stop() {
    if (stopping) return;
    stopping = true;
    if(lan?.server.listening){lan.server.close();lan.server.closeAllConnections()}
    await app.close();
  }
  for (const signal of ['SIGINT', 'SIGTERM'] as const)
    process.once(signal, () => void stop().then(() => process.exit(0)));
}
boot().catch((e: unknown) => {
  const detail =
    e instanceof Error && e.message.startsWith('Проверьте')
      ? e.message
      : e instanceof Error && 'code' in e && e.code === 'EADDRINUSE'
        ? 'Порт уже занят. Проверьте работающую копию сайта.'
        : 'Проверьте настройки сети и сборку. Выполните npm run build.';
  console.error('Не удалось запустить библиотеку.', detail);
  process.exit(1);
});
