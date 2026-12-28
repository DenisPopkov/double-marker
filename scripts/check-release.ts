import { buildPrograms } from './pdfs/programs';
import { readFile, stat } from 'node:fs/promises';
import { PDFDocument } from 'pdf-lib';
import { verifyFonts } from './pdfs/font-check';
import { archives } from '../server/archives';
import { editions, sku } from '../src/data/catalog';
import { packs, workbookPages } from '../src/data/packs';
import { inStart } from '../src/academy/model';
import { works, workById } from '../server/press';
import { audioIndex, paginate, starts, rev } from '../server/press/pagination';
import { checkBook } from './pdfs/manuscripts';
import { verifyAudio } from './pdfs/recordings';
import { trial } from '../server/press/samples';
import { verifyEdition, verifyWorkbook, verifySupplement } from './pdfs/verify';
import { verifySchoolAssets } from './pdfs/verify-school';

// A listing is published only if the matching physical assets and source
// exist. Stale metadata must stop a build before it replaces either tree.
export async function checkRelease(expectedSite?: string) {
  let compared = 0,
    audio = 0;
  if (editions.length !== works.length || new Set(works.map((w) => w.id)).size !== works.length)
    throw Error('Число рукописей и паспортов не совпадает');
  for (const b of editions) {
    const id = sku(b),
      w = workById(id),
      f = b.facts!;
    if (
      !w ||
      w.units.length < 6 ||
      starts(paginate(w)).join() !== f.starts?.join() ||
      audioIndex(w).length !== f.tracks ||
      rev(w) !== f.revision ||
      w.units.flatMap((u) => u.sheets).length !== f.sheets ||
      w.units.flatMap((u) => u.tasks).length !== f.tasks ||
      f.tasks < 6 ||
      w.question !== f.question ||
      w.goal !== f.goal ||
      w.requires !== f.requires ||
      w.tool !== f.tool ||
      w.series !== f.series ||
      w.units.map((u) => u.title).join('|') !== b.contents.join('|')
    )
      throw Error('Пересоберите паспорт ' + id);
    checkBook(w);
    if (!inStart(id)) trial(w);
    audio += await verifyAudio(w, f.audioBytes ?? 0, process.env.DM_VERIFY_WAV === 'all');
    const raw = await readFile(
      inStart(id) ? 'public/samples/' + b.id + '.pdf' : 'private/editions/' + id + '.pdf',
    );
    const doc = await PDFDocument.load(raw);
    if (
      raw.length !== f.bytes ||
      doc.getPageCount() !== b.pages ||
      !doc.getTitle()?.includes(b.title) ||
      (!inStart(id) && (await stat('public/previews/' + id + '.pdf')).size !== f.previewBytes)
    )
      throw Error('Несовпадение PDF ' + id);
    verifyFonts(doc, id);
    compared += await verifyEdition(w, b.title, raw);
    const paper = await readFile('private/paper/' + id + '-print.pdf');
    if (paper.length !== f.paperBytes) throw Error('Пересоберите версию для печати ' + id);
    verifyFonts(await PDFDocument.load(paper), id + ' для печати');
    compared += await verifyEdition(w, b.title, paper);
    for (let n = 1; n <= b.pages; n++) {
      if ((await stat('private/print/' + id + '/' + n + '.webp')).size < 15000)
        throw Error('Пустая страница ' + id + ' / ' + n);
    }
  }
  for (const p of packs) {
    const raw = await readFile('private/workbooks/' + p.id + '.pdf');
    const doc = await PDFDocument.load(raw);
    if (doc.getPageCount() !== workbookPages(p)) throw Error('Сверьте тетрадь ' + p.id);
    compared += await verifyWorkbook(p, raw);
  }
  console.log(
    'Сверено фрагментов текста с рукописями · ' +
      compared +
      ' · оригиналов PDF · ' +
      (editions.length + packs.length) +
      ' · WAV · ' +
      audio,
  );
  await verifySchoolAssets(expectedSite);
  const supplements = [
    ...editions.map((book) => 'private/notebooks/' + sku(book) + '.pdf'),
    ...editions.filter((book) => !inStart(book.id)).map((book) => 'public/previews/' + sku(book) + '.pdf'),
    ...packs.map((pack) => 'public/previews/' + pack.id + '.pdf'),
    'private/DoubleMarker-Practice.pdf',
  ];
  let pages = 0;
  for (const filename of supplements) pages += await verifySupplement(await readFile(filename), filename);
  console.log('Проверено дополнительных PDF · ' + supplements.length + ' · страниц · ' + pages);
  await buildPrograms();
  for (const { file } of archives) {
    const info = await stat('private/' + file);
    if (!info.isFile() || info.size < 1024) throw Error('Проверьте файл библиотеки ' + file);
  }
  for (const id of [...packs.map((p) => p.id), ...editions.map(sku)]) {
    for (const bit of ['cover', '1', '2'])
      if ((await stat('public/previews/' + id + '/' + bit + '.webp')).size < 3000)
        throw Error('Нет иллюстрации образца ' + id);
  }
}
