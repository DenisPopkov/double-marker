import { isIPv4 } from 'node:net';
import { hostname, networkInterfaces } from 'node:os';

const privateIPv4 = (ip: string) => isIPv4(ip) && /^(?:10\.|172\.(?:1[6-9]|2\d|3[01])\.|192\.168\.)/.test(ip);
const localPeer = (ip: string) => ip === '::1' || (isIPv4(ip) && ip.startsWith('127.'));

function currentLanHosts() {
  const ips = new Set<string>();
  for (const [name, addresses] of Object.entries(networkInterfaces())) {
    if (/^(?:utun|tun|tap|wg|ppp|docker|veth)\d*/.test(name)) continue;
    for (const { address, internal } of addresses || [])
      if (!internal && privateIPv4(address)) ips.add(address);
  }
  const name = hostname().toLowerCase();
  // Prefer the Bonjour name for bookmarks. The router can reassign any of the IPs.
  return ips.size && /^[a-z0-9-]+\.local$/.test(name) ? [name, ...ips] : [...ips];
}

// Accept only addresses of active local interfaces, even when DHCP reassigns them.
export function webNetwork(env: Record<string, string | undefined>) {
  const port = Number(env.DM_PORT || 4321);
  const apiPort = Number(env.DM_API_PORT || 4381);
  if (![port, apiPort].every((n) => Number.isSafeInteger(n) && n > 0 && n <= 65535))
    throw Error('Проверьте настройку DM_PORT и DM_API_PORT.');
  const enabled =
    (env.DM_LAN ?? 'true') === 'true' &&
    env.TRUST_LOCAL_PROXY !== 'true' &&
    new URL(env.PUBLIC_SITE_URL || 'http://localhost:4321').protocol === 'http:';
  const lan = enabled && env.DM_HOST !== '127.0.0.1';
  return {
    port,
    apiPort,
    webHost: lan ? '0.0.0.0' : '127.0.0.1',
    // Keep the listener, but drop expired DHCP addresses even on existing connections.
    get lanHosts() {
      return lan ? currentLanHosts() : [];
    },
  };
}

// Evaluate the interface list once per LAN request, after the local fast path.
export function requestScope(
  host: string,
  socket: { remoteAddress?: string; localAddress?: string },
  network: { port: number; lanHosts: string[] },
) {
  const peer = (socket.remoteAddress || '').replace(/^::ffff:/, '');
  const address = socket.localAddress?.replace(/^::ffff:/, '');
  const local = localPeer(peer) && (!address || localPeer(address));
  if (local && /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/i.test(host)) return 'local';
  if (!local && !privateIPv4(peer)) return null;
  const { port, lanHosts } = network;
  if (!local && address && !lanHosts.includes(address)) return null;
  const suffix = port === 80 ? '' : ':' + port;
  if (lanHosts.some((name) => host.toLowerCase() === name + suffix)) return 'lan';
  return null;
}
