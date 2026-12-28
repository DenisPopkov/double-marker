import { strict as assert } from 'node:assert';
import { readFile } from 'node:fs/promises';
import { PDFDict, PDFDocument, PDFName, PDFString } from 'pdf-lib';
import { unzipSync } from 'fflate';
import { editions, sku, type Book } from '../../src/data/catalog';
import { readPath } from '../../src/data/presentation';
import { verifyFonts } from './font-check';

// Test the links actually embedded in the exported PDF. Each chapter has its
// own link, then the project and assessment both lead to the final exam.
export async function verifyNotebook(book: Book, bytes: Uint8Array, expectedOrigin?: string) {
  const doc = await PDFDocument.load(bytes);
  const count = book.contents.length;
  const context = book.id + ' · Рабочая тетрадь';
  assert.equal(doc.getTitle(), book.title + ' · Рабочая тетрадь', context);
  assert.equal(doc.getPageCount(), count + 2, context);
  verifyFonts(doc, context);
  const name = PDFName.of;
  let origin = expectedOrigin;
  for (const [index, page] of doc.getPages().entries()) {
    const label = context + ' · с. ' + (index + 1);
    const { width, height } = page.getSize();
    assert(Math.abs(width - 595) < 1 && Math.abs(height - 842) < 1, label);
    const links = page.node.Annots()?.asArray() ?? [];
    assert.equal(links.length, 1, label);
    const link = doc.context.lookup(links[0], PDFDict);
    assert.equal(link.get(name('Subtype')), name('Link'), label);
    const action = link.lookup(name('A'), PDFDict);
    assert.equal(action.get(name('S')), name('URI'), label);
    const raw = action.lookup(name('URI'), PDFString).decodeText();
    const url = new URL(raw);
    // Local builds are portable between the author's Mac and test machines.
    // Never accept a changed origin partway through a set, or user credentials.
    assert(['http:', 'https:'].includes(url.protocol), label);
    origin ??= url.origin+(url.pathname.startsWith('/double-marker/read/')?'/double-marker':'');
    const target = index < count ? String(index + 1) : count + '&exam=1';
    assert.equal(raw, origin + readPath(book) + '?chapter=' + target, label + ' · Пересоберите тетради');
  }
  return { origin, pages: doc.getPageCount() };
}

// Verify the complete outer MP4 structure, including the last media block.
// Frame-accurate cursor and soundtrack checks live in books:demos -- --verify.
export function verifyMovie(file: Buffer, id: string) {
  const label = id + ' · MP4';
  const boxes: string[] = [];
  for (let offset = 0; offset < file.length;) {
    assert(file.length - offset >= 8, label);
    const size = file.readUInt32BE(offset);
    assert(size >= 8 && offset + size <= file.length, label);
    const type = file.toString('ascii', offset + 4, offset + 8);
    boxes.push(type);
    if (type === 'moov') {
      const metadata = file.subarray(offset + 8, offset + size);
      assert(metadata.includes('avc1') && metadata.includes('mp4a'), label);
    }
    if (type === 'mdat') assert(size > 10000, label);
    offset += size;
  }
  assert.equal(boxes[0], 'ftyp', label);
  assert(boxes.includes('moov') && boxes.indexOf('moov') < boxes.indexOf('mdat'), label);
}

const files = {
  p45: ['LOW', 'HIGH', 'CLICK', 'REF'],
  p46: ['LOW', 'GRID', 'OFF', 'LEAD_T01', 'LEAD_T02', 'SEND', 'CLICK', 'REF'],
};
export function verifyTracks(id: keyof typeof files, zip: Uint8Array) {
  const parts = unzipSync(zip);
  const names = files[id].map((n) => n + '.wav');
  assert.deepEqual(Object.keys(parts).sort(), [...names, 'README.txt'].sort(), id);
  assert(parts['README.txt'].length > 0, id);
  for (const name of names) {
    const wav = Buffer.from(parts[name]);
    const label = id + ' · ' + name;
    const channels = name === 'REF.wav' ? 2 : 1;
    const bytes = 27 * 24000 * 2 * channels;
    assert.equal(wav.length, bytes + 44, label);
    assert.equal(wav.toString('ascii', 0, 4), 'RIFF', label);
    assert.equal(wav.readUInt32LE(4), bytes + 36, label);
    assert.equal(wav.toString('ascii', 8, 16), 'WAVEfmt ', label);
    assert.equal(wav.readUInt16LE(20), 1, label);
    assert.equal(wav.readUInt16LE(22), channels, label);
    assert.equal(wav.readUInt32LE(24), 24000, label);
    assert.equal(wav.readUInt16LE(34), 16, label);
    assert.equal(wav.toString('ascii', 36, 40), 'data', label);
    assert.equal(wav.readUInt32LE(40), bytes, label);
    assert(
      wav.subarray(44).some((x) => x !== 0),
      label,
    );
  }
  return names.length;
}

export async function verifySchoolAssets(expectedSite?: string) {
  let origin = expectedSite ? new URL(expectedSite).href.replace(/\/$/,'') : undefined;
  let pages = 0,
    tracks = 0;
  for (const book of editions) {
    const id = sku(book);
    const check = await verifyNotebook(book, await readFile('private/notebooks/' + id + '.pdf'), origin);
    origin = check.origin;
    pages += check.pages;
    verifyMovie(await readFile('private/demos/' + id + '.mp4'), id);
    if (id === 'p45' || id === 'p46')
      tracks += verifyTracks(id, await readFile('private/tracks/' + id + '.zip'));
  }
  console.log(
    'Страниц тетрадей и ссылок · ' +
      pages +
      ' · MP4 · ' +
      editions.length +
      ' · дорожек для студии · ' +
      tracks,
  );
}
