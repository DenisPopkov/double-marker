import { readFile, writeFile } from 'node:fs/promises';
import { createCanvas } from '@napi-rs/canvas';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import sharp from 'sharp';
import { brand } from '../../src/config/brand';
import { totalMinutes } from '../../src/data/lessons';
import { lessonCount, duration } from '../../src/data/topics';
import { type Pack, workbookRevision, workbookPages } from '../../src/data/packs';

const normalize = (s: string) =>
  s
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
// The product jacket is the first page of the actual bundled workbook.
// The excerpt remains a different, independently authored two-page file.
// Never extract a page or any PDF objects from an owner's uploaded file.
export async function workbookCover(p: Pack) {
  const file = await readFile('private/workbooks/' + p.id + '.pdf');
  const task = getDocument({
    data: new Uint8Array(file),
    stopAtErrors: true,
    useSystemFonts: false,
    verbosity: 0,
  });
  try {
    const doc = await task.promise;
    if (doc.numPages !== workbookPages(p)) throw Error('Требуется новая тетрадь ' + p.id);
    const page = await doc.getPage(1);
    const words = (await page.getTextContent()).items.map((item) => ('str' in item ? item.str : '')).join('');
    const heading = [
      brand.name,
      'Рабочая тетрадь',
      'Ред. ' + workbookRevision,
      p.kind === 'topic' ? 'Тема' : 'Уровень',
      p.number,
      p.title,
    ];
    const foot = [p.description, 'Основная часть', duration(totalMinutes(p.items)), 'Оглавление', '02'];
    const seal = lessonCount(p.items.length);
    const allowed = [
      [...heading, ...foot, seal],
      [...heading, seal, ...foot],
    ].map((row) => normalize(row.join('')));
    if (!allowed.includes(normalize(words))) throw Error('Неизвестный текст обложки ' + p.id);
    const viewport = page.getViewport({ scale: 2 });
    const canvas = createCanvas(Math.round(viewport.width), Math.round(viewport.height));
    await page.render({
      canvas: null,
      canvasContext: canvas.getContext('2d') as unknown as CanvasRenderingContext2D,
      viewport,
      background: '#fff',
    }).promise;
    const raster = await sharp(canvas.toBuffer('image/png'))
      .resize(1000)
      .webp({ quality: 89, smartSubsample: true })
      .toBuffer();
    await writeFile('public/previews/' + p.id + '/cover.webp', raster);
    page.cleanup();
    canvas.width = canvas.height = 1;
  } finally {
    await task.destroy();
  }
}
