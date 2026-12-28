import { watch } from 'node:fs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

let active,
  compiling,
  closing = false,
  again = false,
  delay;
const tasks = ['src', 'public', 'server', 'astro.config.mjs'].map((dir) =>
  watch(dir, { recursive: true }, (_, file) => {
    if (!file || file.endsWith('.DS_Store')) return;
    clearTimeout(delay);
    delay = setTimeout(() => void refresh(), 350);
  }),
);
async function stop(server) {
  if (!server || server.exitCode !== null || server.signalCode) return;
  const closed = once(server, 'exit');
  server.kill('SIGTERM');
  await closed;
}
async function refresh() {
  if (closing) return;
  if (compiling) {
    again = true;
    return;
  }
  compiling = spawn('npm', ['run', 'build'], { stdio: 'inherit' });
  const [code] = await once(compiling, 'exit');
  if (!closing && !code) {
    await stop(active);
    if (!closing) {
      active = spawn(process.execPath, ['--import', 'tsx', 'server/start.ts', '--dev'], { stdio: 'inherit' });
      active.once('exit', (code) => {
        if (code && !closing) console.error('Сервер остановлен. Проверьте порт и сборку сайта.');
      });
    }
  }
  compiling = undefined;
  if (again) {
    again = false;
    await refresh();
  }
}
async function end() {
  if (closing) return;
  closing = true;
  tasks.forEach((t) => t.close());
  clearTimeout(delay);
  await Promise.all([stop(active), stop(compiling)]);
}
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => void end());
await refresh();
