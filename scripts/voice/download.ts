import { createHash } from 'node:crypto';
import {
  appendFileSync,
  closeSync,
  fstatSync,
  ftruncateSync,
  lstatSync,
  openSync,
  readFileSync,
  renameSync,
} from 'node:fs';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { releaseAudio } from '../../src/school/reader/listening';

type FileInfo = { id: string; size: number; sha256: string };
type Options = { request?: typeof fetch; retryMs?: number };
const digest = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex');

export async function downloadVoice(
  folder: string,
  { id, size, sha256 }: FileInfo,
  { request = fetch, retryMs = 1000 }: Options = {},
) {
  if (!/^p(?:0[1-9]|[1-9]\d|100)$/.test(id) || !Number.isSafeInteger(size) || size <= 0)
    throw Error('Неизвестная запись');
  const file = join(folder, id + '.mp3');
  const part = file + '.part';
  const url = releaseAudio + '/' + id + '.mp3';
  const saved = lstatSync(part, { throwIfNoEntry: false });
  if (saved && (!saved.isFile() || saved.nlink !== 1)) throw Error('Проверьте временный файл ' + part);
  if (lstatSync(file, { throwIfNoEntry: false })) throw Error('Запись уже существует ' + id);
  const fd = openSync(part, saved ? 'a+' : 'ax+');
  let ready = false;
  try {
    const complete = () => fstatSync(fd).size === size && digest(part) === sha256;
    ready = complete();
    if (fstatSync(fd).size >= size && !ready) ftruncateSync(fd);
    for (let attempt = 0; attempt < 4 && !ready; attempt++) {
      if (attempt) await delay(retryMs * 2 ** (attempt - 1));
      const start = fstatSync(fd).size;
      let permanent = false;
      try {
        const response = await request(url, {
          headers: start ? { Range: 'bytes=' + start + '-' } : {},
          signal: AbortSignal.timeout(300000),
        });
        const range = response.headers.get('content-range');
        const partial = response.status === 206;
        if (!response.body || (response.status !== 200 && !partial)) {
          await response.body?.cancel();
          if (response.status === 416 && start) ftruncateSync(fd);
          else permanent = response.status < 500 && ![408, 429].includes(response.status);
          throw Error('HTTP ' + response.status);
        }
        if (partial && range !== 'bytes ' + start + '-' + (size - 1) + '/' + size) {
          await response.body.cancel();
          throw Error('Неверный диапазон байтов');
        }
        // Some mirrors ignore Range and send the original file from its beginning.
        if (!partial && start) ftruncateSync(fd);
        const reader = response.body.getReader();
        let received = fstatSync(fd).size;
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          received += value.length;
          if (received > size) {
            await reader.cancel();
            throw Error('Файл больше ожидаемого');
          }
          appendFileSync(fd, value);
        }
        if (received < size) throw Error('Запись загружена не полностью');
        ready = complete();
        if (!ready) {
          ftruncateSync(fd);
          throw Error('Не совпала сумма SHA-256');
        }
      } catch (error) {
        // A disconnect can occur just after the last byte has been flushed.
        if (complete()) {
          ready = true;
          break;
        }
        if (permanent || attempt === 3)
          throw Error('Загрузка ' + id + ' прервана. Повторите npm run voice:fetch.', { cause: error });
      }
    }
  } finally {
    closeSync(fd);
  }
  if (!ready) throw Error('Не удалось проверить ' + id);
  renameSync(part, file);
}
