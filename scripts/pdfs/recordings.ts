import { strict as assert } from 'node:assert';
import { readFile } from 'node:fs/promises';
import { unzipSync, strFromU8 } from 'fflate';
import { bookById, type BookId } from '../../src/data/catalog';
import { offlinePlayer, trackPages } from './listen';
import { audioIndex } from '../../server/press/pagination';
import { playExample } from '../../server/press/audio';
import type { Work } from '../../server/press/kit';

// Always validate the whole archive. A release rehearsal additionally compares
// every sample with the reader's actual synthesizer (DM_VERIFY_WAV=all).
export async function verifyAudio(w: Work, size: number, deep = false) {
  const raw = await readFile('private/audio/' + w.id.toLowerCase() + '.zip');
  assert.equal(raw.length, size, w.id + ' · неверный размер архива');
  const files = unzipSync(raw),
    index = audioIndex(w);
  const text = strFromU8(files['index.txt']),
    html = strFromU8(files['index.html']),
    pages = trackPages(w);
  assert.equal(pages.size, index.length);
  assert.equal(
    html === offlinePlayer(w, bookById(w.id as BookId).title),
    true,
    w.id + ' · версия автономного плеера',
  );
  assert.equal(html.match(/href="[^"]+\.wav"/g)?.length, index.length);
  assert(!html.includes('https://') && !html.includes('http://'));
  assert.equal(Object.keys(files).length, index.length + 2, w.id + ' · число записей');
  for (const [i, { code, clip, caption }] of index.entries()) {
    const name = code + '.wav',
      label = w.id + ' · ' + name;
    assert(
      text.includes(
        name + '   ' + caption + '   ·   ' + clip.bpm + ' уд/мин   ·   стр. ' + pages.get(code)!.page + '\r\n',
      ),
      label,
    );
    assert(html.includes('href="' + name + '" data-code="' + code + '" data-bpm="' + clip.bpm + '"'), label);
    assert(pages.has(code), label);
    const track = files[name];
    assert(track, label);
    const bytes = Buffer.from(track.buffer, track.byteOffset, track.byteLength);
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF', label);
    assert.equal(bytes.toString('ascii', 8, 16), 'WAVEfmt ', label);
    assert.equal(bytes.toString('ascii', 36, 40), 'data', label);
    assert.equal(bytes.readUInt32LE(4), bytes.length - 8, label);
    assert.equal(bytes.readUInt16LE(20), 1, label);
    assert.equal(bytes.readUInt16LE(22), 1, label);
    assert.equal(bytes.readUInt32LE(24), 24000, label);
    assert.equal(bytes.readUInt16LE(34), 16, label);
    assert.equal(bytes.readUInt32LE(40), bytes.length - 44, label);
    const frames = clip.events.reduce((n, e) => n + e[1], 0) * ((30 * 24000) / clip.bpm);
    assert.equal(bytes.length, 44 + 2 * Math.round(frames), label);
    assert(
      bytes.subarray(44).some((x) => x !== 0),
      label + ' · тишина',
    );
    if (deep || !i || i === index.length - 1)
      assert(playExample(clip).equals(bytes), 'Звук в читалке отличается от архива · ' + label);
  }
  return index.length;
}
