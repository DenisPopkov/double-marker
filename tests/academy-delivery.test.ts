import { it, expect } from 'vitest';
import { readFile } from 'node:fs/promises';
import { unzipSync, zipSync } from 'fflate';
import { PDFDict, PDFName, PDFDocument, PDFString } from 'pdf-lib';
import { verifyMovie, verifyNotebook, verifyTracks } from '../scripts/pdfs/verify-school';
import { bookForProduct } from '../src/data/catalog';
import { readPath } from '../src/data/presentation';
import { octavePairs } from '../src/data/study-diagrams';

it('У тетради верны все главы, включая последний проект. При смене домена или номера главы сборка останавливается', async () => {
  const book = bookForProduct('p01')!;
  const bytes = await readFile('private/notebooks/p01.pdf');
  const { origin, pages } = await verifyNotebook(book, bytes);
  expect(pages).toBe(book.contents.length + 2);
  await expect(verifyNotebook(book, bytes, 'https://example.invalid')).rejects.toThrow(/Пересоберите тетради/);
  const doc = await PDFDocument.load(bytes);
  const ref = doc.getPage(1).node.Annots()!.asArray()[0];
  const link = doc.context.lookup(ref, PDFDict);
  const action = link.lookup(PDFName.of('A'), PDFDict);
  action.set(PDFName.of('URI'), PDFString.of(origin + readPath(book) + '?chapter=1'));
  await expect(verifyNotebook(book, await doc.save())).rejects.toThrow(/с\. 2/);
});
it('Оборванное при копировании видео не попадает в выпуск', async () => {
  const bytes = await readFile('private/demos/p01.mp4');
  expect(() => verifyMovie(bytes, 'p01')).not.toThrow();
  expect(() => verifyMovie(bytes.subarray(0, bytes.length - 1), 'p01')).toThrow(/MP4/);
});
it('У партий проекта общий старт и длина, опорная смесь хранится в стерео', async () => {
  const bytes = await readFile('private/tracks/p45.zip');
  expect(verifyTracks('p45', bytes)).toBe(4);
  const parts = unzipSync(bytes);
  parts['REF.wav'] = parts['HIGH.wav'];
  expect(() => verifyTracks('p45', zipSync(parts, { level: 0 }))).toThrow(/REF.wav/);
});
it('Табулатуры учебного листа показывают три унисона и три октавы', () => {
  const names = (id: string) => [...octavePairs(id)!.svg.matchAll(/>([AC]\d)<\/text>/g)].map((x) => x[1]);
  expect(names('notes-04')).toEqual(['A2', 'A2', 'A3', 'A3', 'A4', 'A4']);
  expect(names('notes-05')).toEqual(['A2', 'A3', 'A2', 'A3', 'C3', 'C4']);
  expect(octavePairs('notes-06')).toBeUndefined();
});
