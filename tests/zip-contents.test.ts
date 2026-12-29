import { expect, it } from 'vitest';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { Zip, ZipDeflate } from 'fflate';
import { verifyZipContents } from '../scripts/pdfs/zip-contents';

const sha = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');
const wav = Buffer.concat([
  Buffer.alloc(80000, 71),
  Buffer.from([80, 75, 7, 8]), // ZIP data descriptor signature inside the member
  Buffer.alloc(6000, 77),
  Buffer.from([80, 75, 1, 2]), // central directory signature inside the member
  Buffer.alloc(1000, 11),
]);
const expected = new Map([
  ['example.wav', sha(wav)],
  ['book.pdf', sha(Buffer.from('sample'))],
]);

function archive(names = ['example.wav', 'book.pdf']) {
  const chunks: Buffer[] = [];
  const zip = new Zip((err, data) => {
    if (err) throw err;
    chunks.push(Buffer.from(data));
  });
  for (const name of names) {
    const part = new ZipDeflate(name, { level: 0 });
    zip.add(part);
    part.push(name.endsWith('.wav') ? wav : Buffer.from('sample'), true);
  }
  zip.end();
  return Buffer.concat(chunks);
}

async function check(bytes: Buffer) {
  const dir = await mkdtemp(join(tmpdir(), 'dm-library-'));
  try {
    const file = join(dir, 'books.zip');
    await writeFile(file, bytes);
    await verifyZipContents(file, expected);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

it('Читает WAV целиком, даже если в звуке встретились сигнатуры ZIP', async () => {
  const zip = archive();
  expect(zip.indexOf(Buffer.from([80, 75, 7, 8]))).toBeLessThan(wav.length);
  await expect(check(zip)).resolves.toBeUndefined();
});
it('Не принимает подмену или повтор файла с тем же числом записей', async () => {
  await expect(check(archive(['example.wav', 'other.pdf']))).rejects.toThrow(/Лишний/);
  await expect(check(archive(['example.wav', 'example.wav']))).rejects.toThrow(/повторный/);
});
it('Находит повреждение внутри записи и отсутствие конца архива', async () => {
  const bytes = archive();
  await expect(check(bytes.subarray(0, -50))).rejects.toThrow();
  bytes[440] ^= 1;
  await expect(check(bytes)).rejects.toThrow(/CRC32/);
});
