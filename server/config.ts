import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { webNetwork } from './network';

export const loopback = (host: string) =>
  ['localhost', '127.0.0.1', '[::1]', '::1', '::ffff:127.0.0.1'].includes(host);

export function loadConfig(extra: Record<string, string | undefined> = {}) {
  const env = {
    ...(existsSync('.env') ? parseEnv(readFileSync('.env', 'utf8')) : {}),
    ...process.env,
    ...extra,
  };
  const site = new URL(env.PUBLIC_SITE_URL || 'http://localhost:4321');
  const local = loopback(site.hostname);
  if (
    !['http:', 'https:'].includes(site.protocol) ||
    site.href !== site.origin + '/' ||
    (!local && site.protocol !== 'https:')
  )
    throw Error('Проверьте настройку PUBLIC_SITE_URL.');
  const network = webNetwork(env);
  const lanHttpsPort=Number(env.DM_HTTPS_PORT??(network.port===4321?4323:0));
  if(!Number.isSafeInteger(lanHttpsPort)||lanHttpsPort<0||lanHttpsPort>65535||[network.port,network.apiPort].includes(lanHttpsPort))throw Error('Проверьте DM_HTTPS_PORT.');
  if (local) site.port = String(network.port);
  return {
    ...network,
    get lanHosts() {
      return network.lanHosts;
    },
    lanHttpsPort,
    site: site.origin,
    secure: site.protocol === 'https:',
    proxy: env.TRUST_LOCAL_PROXY === 'true',
  };
}
export type Config = ReturnType<typeof loadConfig>;
