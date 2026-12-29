import { scoreFiles } from './score-files';
import { libraryParts } from '../../src/lib/volumes';
import { impulseFiles } from './ir-files';
import { stem, wave } from '../../src/school/film/signal';
import { cycleFor, lessonChart } from '../../server/school/score-books';
import { createReadStream, openSync, writeSync, closeSync } from 'node:fs';
import { readFile, mkdtemp, rename, stat, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { PDFDocument } from 'pdf-lib';
import { strict as assert } from 'node:assert';
import { dirname, resolve } from 'node:path';
import { Zip, ZipDeflate, Unzip, UnzipInflate, unzipSync } from 'fflate';
import { editions, sku } from '../../src/data/catalog';
import { workById } from '../../server/press';
import { fileSize } from '../../src/lib/file-size';
import { sourcePDF, packedPDF, shelf } from './shelf';
import { offlinePlayer } from './listen';
import { verifyEdition } from './verify';
import { checkFreeText } from '../content-check';
import { packs } from '../../src/data/packs';
import { localWorkbook, zipWorkbook, workbookShelf, zipName } from './workbook-shelf';

const verifyOnly = process.argv.includes('--verify');
const volumes = process.env.DM_LIBRARY_VOLUMES;
// On small disks, verify the existing collection and stage just one
// volume. Keep the previous file available until the new one passes.
const single = volumes === 'A' || volumes === 'B';

// Build and verify against the same list of files. In verification mode we never open a file for writing.
// Stream one book at a time so the combined WAV library needn't fit in memory.
const digest = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');
function archive(file: string, readOnly = verifyOnly) {
  const fd = readOnly ? undefined : openSync(file, 'wx', 0o600);
  const entries = new Map<string, string>();
  let done = false,
    closed = false;
  const zip =
    fd === undefined
      ? undefined
      : new Zip((error, b, final) => {
          if (error) throw error;
          let at = 0;
          while (at < b.byteLength) at += writeSync(fd, b, at, b.byteLength - at);
          done = !!final;
        });
  const add = (name: string, b: Uint8Array) => {
    assert(
      /^(?:index\.html|practice\.pdf|impulses\/(?:index\.html|DM-IR-[a-z0-9-]+\.wav)|(?:reading|pocket)\/index\.html|orchestra\/(?:index\.html|Tram\.wav|Tram-(?:score|cello|flute|guitar|clarinet|violin|horn)\.musicxml)|session\/(?:index\.html|README\.txt|Rain_T01_v01_(?:DI|AMP|BED|REF)\.wav)|film\/(?:signal\.mp4|(?:mix|theme|bed)\.wav)|lessons\/(?:index\.html|workbooks\/[TU]\d{2}-[a-z0-9-]+\.pdf)|notebooks\/P(?:\d{2}|100)\.pdf|demos\/P(?:\d{2}|100)\.mp4|tracks\/P4[56]\/(?:index\.html|README\.txt|[A-Z0-9_]+\.wav)|(?:books|paper)\/P(?:\d{2}|100)-[a-z0-9-]+\.pdf|audio\/P(?:\d{2}|100)\/(?:index\.(?:html|txt)|\d{2}-[ABQ]\d{2}\.wav))$/.test(
        name,
      ),
      name,
    );
    assert(!entries.has(name) && b.length, name);
    if (/\.(?:html|txt)$/.test(name)) checkFreeText(Buffer.from(b).toString('utf8'), name);
    entries.set(name, digest(b));
    if (!zip) return;
    const input = new ZipDeflate(name, { level: name.endsWith('.wav') ? 1 : 3 });
    input.mtime = new Date(2026, 11, 27);
    zip.add(input);
    input.push(b, true);
  };
  function close() {
    if (!closed && fd !== undefined) {
      closed = true;
      closeSync(fd);
    }
  }
  async function finish() {
    if (zip) {
      zip.end();
      close();
      assert(done);
    }
    const pending = new Map(entries);
    const input = new Unzip((part) => {
      if (!pending.has(part.name)) throw Error('Лишний файл ' + part.name);
      const hash = createHash('sha256');
      part.ondata = (err, b, eof) => {
        if (err) throw err;
        hash.update(b);
        if (eof) {
          assert.equal(hash.digest('hex'), pending.get(part.name), part.name);
          pending.delete(part.name);
        }
      };
      part.start();
    });
    input.register(UnzipInflate);
    for await (const chunk of createReadStream(file)) input.push(chunk);
    input.push(new Uint8Array(), true);
    assert.equal(pending.size, 0, 'Архив не читается');
    console.log(file.split('/').pop(), entries.size, 'файлов', fileSize((await stat(file)).size));
  }
  return { add, close, finish, contains: (name: string) => entries.has(name) };
}

const path = 'private';
const staging = verifyOnly ? undefined : await mkdtemp(path + '/.library-');
const main = single ? undefined : staging;
const lightFile = 'DoubleMarker-Books.zip',
  fullFile = 'DoubleMarker-Complete.zip';
const brief = archive((main ?? path) + '/' + lightFile, !main),
  combined = archive((main ?? path) + '/' + fullFile, !main);
const parts =
  volumes === '1' || single
    ? libraryParts(editions.length)
        .filter((part) => !single || volumes === part.name)
        .map((part) => ({
          part,
          pack: archive((staging ?? path) + '/' + part.file),
          index: '',
        }))
    : [];
const full = {
  ...combined,
  add: (name: string, b: Uint8Array) => {
    combined.add(name, b);
    const id = /^audio\/(P\d+)\//.exec(name)?.[1];
    for (const { part, pack } of parts) if (!id || part.includes(id)) pack.add(name, b);
  },
};
try {
  assert(editions.length >= 48 && editions.length <= 100);
  const direct = await shelf('local');
  const file = path + '/books.html';
  const links = [...direct.matchAll(/href="([^"#]+)(?:#page=([0-9]+))?"/g)];
  const companion = new Set(['workbooks.html', 'practice.html']);
  for (const name of companion) assert.equal(links.filter(([, href]) => href === name).length, 1);
  assert.equal(
    links.length - companion.size,
    editions.reduce((s, b) => s + b.contents.length + 7, 2),
  );
  const sources = new Map(editions.map((b) => [resolve(sourcePDF(b)), b]));
  for (const b of editions) sources.set(resolve(path + '/paper/' + sku(b) + '-print.pdf'), b);
  for (const b of editions) {
    const id = sku(b);
    sources.set(resolve(path + '/notebooks/' + id + '.pdf'), b);
    sources.set(resolve(path + '/demos/' + id + '.mp4'), b);
    if (['p45', 'p46'].includes(id)) sources.set(resolve(path + '/tracks/' + id + '.zip'), b);
  }
  const audio = new Map(editions.map((b) => [resolve(path + '/audio/' + sku(b) + '.zip'), b]));
  for (const [, link, target] of links) {
    const loc = resolve(dirname(file), link);
    if (companion.has(link)) {
      assert((await stat(loc)).isFile());
      continue;
    }
    const b = sources.get(loc) || audio.get(loc);
    assert(b, link);
    if (target) assert(b.facts!.starts!.includes(Number(target)), link);
  }
  if (main) await writeFile(main + '/books.html', direct, { mode: 0o600 });
  else assert((await readFile(file, 'utf8')) === direct, 'Устарел указатель books.html');
  brief.add('index.html', Buffer.from(await shelf('books')));
  const catalog = await shelf('complete');
  combined.add('index.html', Buffer.from(catalog));
  for (const v of parts) {
    v.index = await shelf('complete', v.part);
    v.pack.add('index.html', Buffer.from(v.index));
  }
  const lessons = unzipSync(await readFile('private/' + zipName));
  assert.equal(Object.keys(lessons).length, packs.length + 1);
  assert(
    Buffer.from(lessons['index.html']).toString('utf8') === (await workbookShelf(false)),
    'Устарел указатель тетрадей',
  );
  for (const p of packs) {
    const filename = zipWorkbook(p);
    const original = await readFile('private/' + localWorkbook(p));
    assert(lessons[filename] && original.equals(lessons[filename]), 'Пересоберите тетради · ' + filename);
  }
  const notebooks = unzipSync(await readFile('private/DoubleMarker-Notebooks.zip'));
  assert.equal(Object.keys(notebooks).length, editions.length);
  for (const [name, bytes] of Object.entries(lessons)) full.add('lessons/' + name, bytes);
  full.add('practice.pdf', await readFile('private/DoubleMarker-Practice.pdf'));
  for (const b of editions) {
    const w = workById(sku(b))!,
      pdf = await readFile(sourcePDF(b)),
      name = packedPDF(b);
    assert.equal(pdf.length, b.facts!.bytes, b.id);
    await verifyEdition(w, b.title, pdf);
    brief.add(name, pdf);
    full.add(name, pdf);
    const paper = await readFile('private/paper/' + sku(b) + '-print.pdf');
    assert.equal(paper.length, b.facts!.paperBytes, b.id);
    await verifyEdition(w, b.title, paper);
    full.add(name.replace('books/', 'paper/'), paper);
    const notes = await readFile('private/notebooks/' + sku(b) + '.pdf');
    assert.equal((await PDFDocument.load(notes)).getPageCount(), w.units.length + 2);
    const saved = notebooks[b.id + '.pdf'];
    assert(saved && notes.equals(saved), 'Пересоберите блокноты · ' + b.id);
    full.add('notebooks/' + b.id + '.pdf', notes);
    const demo = await readFile('private/demos/' + sku(b) + '.mp4');
    assert.equal(demo.toString('ascii', 4, 8), 'ftyp');
    full.add('demos/' + b.id + '.mp4', demo);
    if (b.id === 'P86') await impulseFiles(full.add);
    if (b.id === 'P89' || b.id === 'P91' || b.id === 'P96') await scoreFiles(b.id, cycleFor(w, 18)!, full.add);
    if (b.id === 'P97')
      await scoreFiles(
        b.id,
        cycleFor(w, 18)!,
        full.add,
        w.units.map((_, i) => lessonChart(w, i + 1)!),
      );
    if (b.id === 'P78') {
      const scene = cycleFor(w, 18)!;
      const theme = stem(scene, 0),
        bed = stem(scene, 1);
      full.add('film/signal.mp4', await readFile('public/films/signal.mp4'));
      for (const [part, sound] of [
        ['theme', theme],
        ['bed', bed],
        ['mix', theme.map((v, i) => v + bed[i])],
      ] as const)
        full.add('film/' + part + '.wav', new Uint8Array(await wave(sound).arrayBuffer()));
    }
    if (['P45', 'P46'].includes(b.id)) {
      const tracks = await readFile('private/tracks/' + sku(b) + '.zip');
      assert.equal(
        Object.keys(unzipSync(tracks)).filter((key) => key.endsWith('.wav')).length,
        b.id === 'P45' ? 4 : 8,
      );
      const sessions = unzipSync(tracks);
      const dir = 'tracks/' + b.id + '/';
      for (const [filename, bytes] of Object.entries(sessions)) full.add(dir + filename, bytes);
      const guide = Buffer.from(sessions['README.txt'])
        .toString()
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;');
      const players = Object.keys(sessions)
        .filter((k) => k.endsWith('.wav'))
        .map(
          (k) =>
            '<article><b>' +
            k +
            '</b><audio controls preload="none" src="' +
            k +
            '"></audio><a download href="' +
            k +
            '">Скачать</a></article>',
        )
        .join('');
      full.add(
        dir + 'index.html',
        Buffer.from(
          '<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Партии · ' +
            b.id +
            '</title><style>body{max-width:820px;margin:6vh auto;background:#f8f5ec;color:#191819;padding:0 4%;font:18px/1.6 system-ui}p{white-space:pre-line}article{display:flex;align-items:center;flex-wrap:wrap;border-top:1px solid;gap:12px;padding:14px 0}audio{width:min(370px,100%)}b{min-width:185px}a{color:#144dbe}</style><a href="../../index.html#' +
            b.id +
            '">← Полное собрание</a><h1>Дорожки · ' +
            b.id +
            '</h1><p>' +
            guide +
            '</p>' +
            players +
            '</html>',
        ),
      );
    }
    const zip = await readFile('private/audio/' + sku(b) + '.zip');
    assert.equal(zip.length, b.facts!.audioBytes, b.id);
    const audio = unzipSync(zip);
    assert.equal(Object.keys(audio).length, b.facts!.tracks! + 2);
    assert.equal(
      Buffer.from(audio['index.html']).toString(),
      offlinePlayer(w, b.title),
      b.id + ' · обновите аудиоприложение',
    );
    for (const [path, data] of Object.entries(audio)) full.add('audio/' + b.id + '/' + path, data);
    console.log(b.id, b.pages, 'стр.', b.facts!.tracks, 'WAV');
  }
  for (const [, href] of catalog.matchAll(/href="([^"#]+)(?:#page=[0-9]+)?"/g))
    assert(full.contains(href), href);
  await brief.finish();
  await full.finish();
  for (const { part, pack, index } of parts) {
    for (const [, href] of index.matchAll(/href="([^"#]+)(?:#page=[0-9]+)?"/g))
      assert(pack.contains(href), part.name + ' ' + href);
    for (const b of editions) {
      const url = 'audio/' + b.id + '/index.html';
      assert.equal(pack.contains(url), part.includes(b.id));
      assert.equal(index.includes('href="' + url + '"'), part.includes(b.id));
    }
    await pack.finish();
    assert(
      (await stat((staging ?? path) + '/' + part.file)).size < 2 ** 31,
      'Слишком большой том ' + part.name,
    );
  }
  if (staging) {
    const primary = main ? ['books.html', lightFile, fullFile] : [];
    for (const name of [...primary, ...parts.map((v) => v.part.file)])
      await rename(staging + '/' + name, path + '/' + name);
  } else {
    console.log('Проверены архивы, PDF занятий и соответствие файлов библиотеки.');
  }
} finally {
  brief.close();
  full.close();
  for (const v of parts) v.pack.close();
  if (staging) await rm(staging, { recursive: true, force: true });
}
