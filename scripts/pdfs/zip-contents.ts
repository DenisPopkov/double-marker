import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { crc32 } from 'node:zlib';
import { openPromise } from 'yauzl';

// Streaming ZIPs use a trailing data descriptor. Both its signature and the
// signature of the next header can also be part of a compressed WAV or PDF.
// Read the central directory to delimit each member, then stream one at a time.
export async function verifyZipContents(file: string, expected: ReadonlyMap<string, string>) {
  const zip = await openPromise(file, { autoClose: false, strictFileNames: true });
  try {
    assert.equal(zip.entryCount, expected.size, file + ' · число файлов');
    const pending = new Map(expected);
    for await (const entry of zip.eachEntry()) {
      const name = entry.fileName;
      const sum = pending.get(name);
      assert(sum, 'Лишний или повторный файл ' + name);
      assert(!entry.isEncrypted() && entry.canDecodeFileData(), name);
      const header = await zip.readLocalFileHeaderPromise(entry);
      assert.equal(header.fileName.toString('utf8'), name, name + ' · имя в локальном заголовке');
      assert.equal(header.compressionMethod, entry.compressionMethod, name);
      const sha = createHash('sha256');
      let crc = 0;
      const stream = await zip.openReadStreamPromise(entry);
      for await (const chunk of stream) {
        sha.update(chunk);
        crc = crc32(chunk, crc);
      }
      assert.equal(crc, entry.crc32, name + ' · CRC32');
      assert.equal(sha.digest('hex'), sum, name + ' · SHA-256');
      pending.delete(name);
    }
    assert.equal(pending.size, 0, file + ' · не все файлы прочитаны');
  } finally {
    zip.close();
  }
}
