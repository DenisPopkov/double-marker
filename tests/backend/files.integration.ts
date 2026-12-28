import { videoLessons } from '../../src/data/studies';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { readFile, open, stat } from 'node:fs/promises';
import { unzipSync, strFromU8 } from 'fflate';
import { openLibrary, request } from '../support/library';
import { inStart } from '../../src/academy/model';
import { academySets } from '../../src/data/academy-sets';
import { academyPaths } from '../../src/data/academy-paths';
import { editions, sku, bookForProduct } from '../../src/data/catalog';
import { packs } from '../../src/data/packs';
import { archives, downloadLink } from '../../server/archives';

let server: Awaited<ReturnType<typeof openLibrary>>;
beforeAll(async () => {
  server = await openLibrary();
});
afterAll(async () => {
  await server?.close();
});

const pdfs = [
  ...editions.map((b) => ({
    id: sku(b),
    file: inStart(sku(b)) ? 'public/samples/' + b.id + '.pdf' : 'private/editions/' + sku(b) + '.pdf',
  })),
  ...packs.map((w) => ({ id: w.id, file: 'private/workbooks/' + w.id + '.pdf' })),
];

it('Все ссылки возвращают полные PDF. Проверка каждого байта без авторизации', async () => {
  expect(pdfs).toHaveLength(editions.length + packs.length);
  // Each loopback reader downloads one title. The limit itself is covered separately.
  for (const [i, { id, file }] of pdfs.entries()) {
    const remoteAddress = '127.0.2.' + (i + 1);
    const source = await readFile(file);
    expect(source.subarray(0, 5).toString()).toBe('%PDF-');
    const url = '/api/editions/' + id + '/file';
    for (const method of ['GET', 'HEAD'] as const) {
      const reply = await request(server.app, url, { method, remoteAddress });
      expect(reply.statusCode, id).toBe(200);
      expect(reply.headers['content-type']).toBe('application/pdf');
      expect(reply.headers['content-length']).toBe(String(source.length));
      expect(reply.headers['content-disposition']).toMatch(/^attachment; filename="[a-zA-Z\d-]+\.pdf"$/);
      expect(reply.headers['set-cookie']).toBeUndefined();
      expect(reply.rawPayload.equals(method === 'HEAD' ? Buffer.alloc(0) : source), id).toBe(true);
    }
  }
});

async function checkMedia(url: string, file: string, type: string, remoteAddress?: string) {
  const size = (await stat(file)).size;
  const head = await request(server.app, url, { method: 'HEAD', remoteAddress });
  expect(head.statusCode, url).toBe(200);
  expect(head.headers['content-length']).toBe(String(size));
  expect(head.headers['content-type']).toBe(type);
  expect(head.headers['accept-ranges']).toBe('bytes');
  expect(head.rawPayload.length).toBe(0);
  const handle = await open(file, 'r');
  try {
    for (const start of [0, size - 175]) {
      const count = 175;
      const end = start + count - 1;
      const block = Buffer.alloc(count);
      await handle.read(block, 0, count, start);
      const range = start === 0 ? 'bytes=0-174' : 'bytes=-175';
      const reply = await request(server.app, url, {
        remoteAddress,
        headers: { range, ...(head.headers.etag ? { 'if-range': head.headers.etag } : {}) },
      });
      expect(reply.statusCode, url).toBe(206);
      expect(reply.headers['content-range']).toBe('bytes ' + start + '-' + end + '/' + size);
      expect(reply.headers['content-length']).toBe(String(count));
      expect(reply.rawPayload.equals(block), url).toBe(true);
    }
  } finally {
    await handle.close();
  }
}
it('Работают печатные версии, блокноты, WAV, видео и проекты для монтажа всех книг', async () => {
  for (const [i, book] of editions.entries()) {
    const reader = '127.0.3.' + (i + 1);
    const id = sku(book);
    const prefix = '/api/editions/' + id + '/';
    await checkMedia(prefix + 'print.pdf', 'private/paper/' + id + '-print.pdf', 'application/pdf', reader);
    await checkMedia(prefix + 'notebook.pdf', 'private/notebooks/' + id + '.pdf', 'application/pdf', reader);
    await checkMedia(prefix + 'audio.zip', 'private/audio/' + id + '.zip', 'application/zip', reader);
    await checkMedia(prefix + 'speech.mp3', 'private/voice/' + id + '.mp3', 'audio/mpeg', reader);
    await checkMedia(prefix + 'demo.mp4', 'private/demos/' + id + '.mp4', 'video/mp4', reader);
    if (['p45', 'p46'].includes(id))
      await checkMedia(prefix + 'tracks.zip', 'private/tracks/' + id + '.zip', 'application/zip', reader);
  }
});
it('Все видеоуроки поддерживают перемотку и закрывают адреса вне диапазона', async () => {
  for (const [i, l] of videoLessons.entries())
    await checkMedia(
      l.video,
      'private/studies/' + l.number + '.mp4',
      'video/mp4',
      '127.0.' + (5 + Math.floor(i / 240)) + '.' + (1 + (i % 240)),
    );
  for (const item of ['100', '501', '0', '0101', '1000', 'a101', '101.extra']) {
    const res = await request(server.app, '/api/studies/' + item + '.mp4');
    expect(res.statusCode, item).toBe(404);
  }
}, 60000);
it('Доступны все форматы раздела скачиваний, в том числе возобновление большого архива', async () => {
  expect(archives).toHaveLength(6);
  for (const { key, file } of archives)
    await checkMedia(
      downloadLink(key),
      'private/' + file,
      file.endsWith('.zip') ? 'application/zip' : 'application/pdf',
    );
  const url = downloadLink('complete.zip');
  const size = (await stat('private/DoubleMarker-Complete.zip')).size;
  expect(size).toBeGreaterThan(1_000_000_000);
  for (const range of ['bytes=0-1,4-5', 'bytes=4-3', 'bytes=-0', 'bytes=' + size + '-']) {
    const reply = await request(server.app, url, { headers: { range } });
    expect(reply.statusCode).toBe(416);
    expect(reply.headers['content-range']).toBe('bytes */' + size);
    expect(reply.rawPayload.length).toBe(0);
  }
  const outdated = await request(server.app, '/api/editions/p01/file', {
    headers: { range: 'bytes=10-12', 'if-range': '"old"' },
  });
  expect(outdated.statusCode).toBe(200);
  expect(outdated.rawPayload.equals(await readFile(pdfs[0].file))).toBe(true);
});
it('В каждой программе на диске есть оглавление, главы и самопроверка со ссылками на страницы PDF', async () => {
  for (const set of academySets) {
    const reply = await request(server.app, '/api/school/programs/' + set.id + '/files.zip');
    expect(reply.statusCode).toBe(200);
    expect(reply.headers['content-type']).toBe('application/zip');
    const files = unzipSync(reply.rawPayload);
    const html = strFromU8(files['index.html']);
    expect(html).toContain(set.title);
    const links = Array.from(html.matchAll(/href="([^"]+)#page=(\d+)"/g));
    const stages = academyPaths[set.id].stages;
    expect(links).toHaveLength(stages.length);
    expect(html.match(/Самопроверка/g)).toHaveLength(stages.length);
    for (const [index, [, entry, start]] of links.entries()) {
      const part = stages[index];
      const book = bookForProduct(part.id)!;
      const file = decodeURIComponent(entry);
      expect(file).toBe(book.id + '-' + book.slug + '.pdf');
      expect(Number(start)).toBe(book.facts!.starts![part.chapter - 1]);
      expect(files[file].length).toBe(book.facts!.bytes);
    }
    const names = Object.keys(files);
    expect(names.filter((p) => p.endsWith('.pdf'))).toHaveLength(set.parts.length);
    expect(names.some((x) => x.includes('/') || x.startsWith('.'))).toBe(false);
    if (set.parts.some((id) => !bookForProduct(id))) expect(names).toContain('План занятий.html');
  }
});
it('Неизвестные номера и неподходящие форматы не возвращают файлы', async () => {
  for (const p of [
    'editions/p101/file',
    'editions/P24/file',
    'editions/p24/tracks.zip',
    'editions/guitars/notebook.pdf',
    'editions/p00/demo.mp4',
    'editions/p101/speech.mp3',
    'editions/p00/speech.mp3',
    'editions/unknown/file',
    'downloads/storage.zip',
    'school/programs/p03/files.zip',
    'school/programs/old-set/files.zip',
  ]) {
    const reply = await request(server.app, '/api/' + p);
    expect(reply.statusCode, p).toBe(404);
    expect(reply.headers['content-disposition']).toBeUndefined();
  }
});

it('Лимит скачивания общего архива действует отдельно для каждого читателя', async () => {
  const url = downloadLink('complete.zip');
  const head = (remoteAddress: string) => request(server.app, url, { method: 'HEAD', remoteAddress });
  for (let i = 0; i < 45; i++) expect((await head('127.0.4.1')).statusCode).toBe(200);
  const blocked = await head('127.0.4.1');
  expect(blocked.statusCode).toBe(429);
  expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
  expect((await head('127.0.4.2')).statusCode).toBe(200);
});
