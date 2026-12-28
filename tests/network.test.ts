import { describe, expect, it, vi } from 'vitest';
import { loadConfig } from '../server/config';
import { requestScope, webNetwork } from '../server/network';

const wifi = vi.hoisted(() => ({ address: '192.168.1.5' }));
vi.mock('node:os', () => ({
  hostname: () => 'Guitar.local',
  networkInterfaces: () => ({
    lo0: [{ address: '127.0.0.1', internal: true }],
    en0: [{ address: wifi.address }, { address: '2001:db8::5' }],
    en1: [{ address: '203.0.113.33' }],
    utun6: [{ address: '10.42.0.1' }],
  }),
}));

describe('Просмотр сайта из домашней сети', () => {
  const network = webNetwork({ DM_PORT: '4322' });
  const phone = { remoteAddress: '192.168.1.27', localAddress: '192.168.1.5' };
  const proxy = { remoteAddress: '127.0.0.1', localAddress: '127.0.0.1' };
  it('Печатает адреса локальных интерфейсов и принимает свой IP или имя .local', () => {
    expect(network.webHost).toBe('0.0.0.0');
    expect(network.lanHosts).toEqual(['guitar.local', '192.168.1.5']);
    expect(requestScope('192.168.1.5:4322', phone, network)).toBe('lan');
    expect(requestScope('Guitar.local:4322', phone, network)).toBe('lan');
    expect(requestScope('192.168.1.5:4322', proxy, network)).toBe('lan');
    expect(requestScope('localhost:4322', proxy, network)).toBe('local');
  });
  it('После смены IP сохраняет доступ по имени и принимает только новые адреса этого Mac', () => {
    const config = loadConfig({
      DM_PORT: '4322',
      DM_LAN: 'true',
      TRUST_LOCAL_PROXY: 'false',
      PUBLIC_SITE_URL: 'http://localhost:4322',
    });
    const next = { ...phone, localAddress: '192.168.1.6' };
    expect(requestScope('192.168.1.5:4322', phone, config)).toBe('lan');
    try {
      wifi.address = '';
      expect(config.lanHosts).toEqual([]);
      expect(requestScope('guitar.local:4322', phone, config)).toBeNull();
      expect(requestScope('localhost:4322', proxy, config)).toBe('local');
      wifi.address = next.localAddress;
      expect(config.lanHosts).toEqual(['guitar.local', next.localAddress]);
      expect(requestScope('guitar.local:4322', next, config)).toBe('lan');
      expect(requestScope('192.168.1.6:4322', next, config)).toBe('lan');
      expect(requestScope('192.168.1.5:4322', next, config)).toBeNull();
      expect(requestScope('guitar.local:4322', phone, config)).toBeNull();
      expect(requestScope('guitar.local:4322', { ...next, localAddress: '10.42.0.1' }, config)).toBeNull();
    } finally {
      wifi.address = phone.localAddress;
    }
  });
  it('Отклоняет чужой адрес, другой порт, внешний IP и подмену localhost', () => {
    for (const host of [
      '192.168.1.6:4322',
      'guitar.local:4321',
      'outside.test:4322',
      '127.0.0.1',
      'localhost:4322',
    ])
      expect(requestScope(host, phone, network)).toBeNull();
    expect(requestScope('guitar.local:4322', { ...phone, remoteAddress: '203.0.113.5' }, network)).toBeNull();
    expect(requestScope('guitar.local:4322', { ...phone, localAddress: '10.42.0.1' }, network)).toBeNull();
  });
  it('Слушает только loopback при отключённой локальной сети, HTTPS или включённом обратном прокси', () => {
    for (const env of [
      { DM_LAN: 'false' },
      { DM_HOST: '127.0.0.1' },
      { TRUST_LOCAL_PROXY: 'true' },
      { PUBLIC_SITE_URL: 'https://localhost:4321' },
    ]) {
      const closed = webNetwork(env);
      expect(closed.webHost).toBe('127.0.0.1');
      expect(closed.lanHosts).toHaveLength(0);
    }
  });
});
