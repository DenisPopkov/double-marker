import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { downloadVoice } from '../scripts/voice/download';
import { releaseAudio } from '../src/school/reader/listening';

const audio = 'abcdefgh';
const track = { id: 'p02', size: audio.length, sha256: createHash('sha256').update(audio).digest('hex') };
const partial = (body: string, range: string) =>
  new Response(body, { status: 206, headers: { 'Content-Range': range } });
let dir: string, file: string, part: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'school-audio-'));
  file = join(dir, track.id + '.mp3');
  part = file + '.part';
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

it('Забирает недостающие байты, проверяет запись и убирает временный файл', async () => {
  writeFileSync(part, 'abc');
  const request = vi.fn<typeof fetch>().mockResolvedValueOnce(partial('defgh', 'bytes 3-7/8'));
  await downloadVoice(dir, track, { request, retryMs: 0 });
  expect(request).toHaveBeenCalledWith(
    releaseAudio + '/p02.mp3',
    expect.objectContaining({ headers: { Range: 'bytes=3-' } }),
  );
  expect(readFileSync(file, 'utf8')).toBe(audio);
  expect(existsSync(part)).toBe(false);
});

it('При полном ответе на Range переписывает фрагмент с начала', async () => {
  writeFileSync(part, 'abc');
  const request = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(audio));
  await downloadVoice(dir, track, { request, retryMs: 0 });
  expect(request).toHaveBeenCalledTimes(1);
  expect(readFileSync(file, 'utf8')).toBe(audio);
});

it('Не повторяет готовую загрузку и не перезаписывает пользовательский MP3', async () => {
  const request = vi.fn<typeof fetch>();
  writeFileSync(part, audio);
  await downloadVoice(dir, track, { request, retryMs: 0 });
  expect(readFileSync(file, 'utf8')).toBe(audio);
  writeFileSync(file, 'mine');
  await expect(downloadVoice(dir, track, { request, retryMs: 0 })).rejects.toThrow('уже существует');
  expect(readFileSync(file, 'utf8')).toBe('mine');
  expect(request).not.toHaveBeenCalled();
});

it('После обрыва и временного отказа сервера сохраняет начало и запрашивает остаток', async () => {
  const request = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(new Response('ab'))
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockRejectedValueOnce(new TypeError('offline'))
    .mockResolvedValueOnce(partial('cdefgh', 'bytes 2-7/8'));
  await downloadVoice(dir, track, { request, retryMs: 0 });
  expect(request.mock.calls.map(([, options]) => new Headers(options?.headers).get('range'))).toEqual([
    null,
    'bytes=2-',
    'bytes=2-',
    'bytes=2-',
  ]);
  expect(readFileSync(file, 'utf8')).toBe(audio);
});

it('После ошибки контрольной суммы запрашивает всю запись заново', async () => {
  writeFileSync(part, 'bad');
  const request = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(partial('defgh', 'bytes 3-7/8'))
    .mockResolvedValueOnce(new Response(audio));
  await downloadVoice(dir, track, { request, retryMs: 0 });
  expect(request.mock.calls[1][1]?.headers).toEqual({});
  expect(readFileSync(file, 'utf8')).toBe(audio);
});

it('При неверном диапазоне или недоступном файле не портит загруженную часть', async () => {
  writeFileSync(part, 'abc');
  const request = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(partial('efgh', 'bytes 4-7/8'))
    .mockResolvedValueOnce(new Response(null, { status: 404 }));
  await expect(downloadVoice(dir, track, { request, retryMs: 0 })).rejects.toThrow('p02');
  expect(request).toHaveBeenCalledTimes(2);
  expect(readFileSync(part, 'utf8')).toBe('abc');
  expect(existsSync(file)).toBe(false);
});

it('Не выдаёт повреждённые или слишком большие данные за готовую книгу', async () => {
  const request = vi.fn<typeof fetch>().mockImplementation(async () => new Response(audio + 'X'));
  await expect(downloadVoice(dir, track, { request, retryMs: 0 })).rejects.toThrow('p02');
  expect(request).toHaveBeenCalledTimes(4);
  expect(existsSync(file)).toBe(false);
});
