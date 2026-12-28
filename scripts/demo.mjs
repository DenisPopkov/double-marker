import { existsSync, readFileSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import { parseEnv } from 'node:util';
import { setTimeout as wait } from 'node:timers/promises';
import { createConnection } from 'node:net';
import { webNetwork } from '../server/network.ts';
const active = (port) =>
  new Promise((done) => {
    const s = createConnection({ host: '127.0.0.1', port });
    s.once('connect', () => {
      s.destroy();
      done(true);
    }).once('error', () => done(false));
  });
const env = { ...(existsSync('.env') ? parseEnv(readFileSync('.env', 'utf8')) : {}), ...process.env };
const { port } = webNetwork(env);
const origin = 'http://localhost:' + port;
function visit() {
  if (process.argv.includes('--open') && process.platform === 'darwin') spawnSync('/usr/bin/open', [origin]);
  console.info('Двойная метка · библиотека · ' + origin + '/');
}
async function healthy(address = origin) {
  try {
    const r = await fetch(address + '/api/health', { redirect: 'error', signal: AbortSignal.timeout(2200) });
    if (!r.ok) return false;
    const x = await r.json();
    return x.ok && x.service === 'double-marker' && x.mode === 'free';
  } catch {
    return false;
  }
}
function run(exe, ...args) {
  const result = spawnSync(exe, args, {
    stdio: 'inherit',
    env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' },
  });
  if (result.status !== 0) throw Error('Остановлено. Проверьте шаг «' + args.join(' ') + '» в README.md.');
}
async function main() {
  const host = new URL(env.PUBLIC_SITE_URL || origin);
  if (!['localhost', '127.0.0.1'].includes(host.hostname) || host.protocol !== 'http:')
    throw Error('Ярлык открывает локальный сайт. Проверьте PUBLIC_SITE_URL.');
  if (await healthy()) {
    visit();
    // An already-running server may have different settings. Show only reachable addresses.
    const { lanHosts, port } = webNetwork(env);
    for (const host of lanHosts) {
      const address = `http://${host}:${port}`;
      if (await healthy(address)) console.info('В локальной сети · ' + address + '/');
    }
    return;
  }
  if (await active(port)) throw Error('Порт ' + port + ' уже занят. Проверьте работающую копию сайта.');
  if (!existsSync('node_modules/tsx')) run('npm', 'ci');
  if (!existsSync('private/workbooks/sound.pdf'))
    throw Error(
      'Добавьте локальные тетради в private/workbooks или выполните npm run pdf:packs. Подробнее в README.md.',
    );
  if (!existsSync('private/editions/p04.pdf') || !existsSync('private/print/p04/1.webp'))
    throw Error(
      'Проверьте папки private/editions и private/print. Для чистой установки выполните npm run pdf:editions.',
    );
  if (
    ![
      'dist/index.html',
      'dist/downloads/index.html',
      'dist/lessons/guitars-01/index.html',
      'dist/programs/index.html',
    ].every((p) => existsSync(p))
  )
    run('npm', 'run', 'build');
  const server = spawn(process.execPath, ['--import', 'tsx', 'server/start.ts'], { stdio: 'inherit' });
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => server.kill('SIGTERM'));
  const finished = new Promise((resolve) => server.once('exit', (code) => resolve(code ?? 1)));
  for (let n = 0; n < 75 && server.exitCode === null; n++) {
    if (await healthy()) {
      visit();
      break;
    }
    await wait(200);
  }
  process.exitCode = await finished;
}
main().catch((error) => {
  console.error(
    error instanceof Error && /^([А-Я]|Ярлык)/.test(error.message)
      ? error.message
      : 'Проверьте локальную конфигурацию по README.md.',
  );
  process.exitCode = 1;
});
