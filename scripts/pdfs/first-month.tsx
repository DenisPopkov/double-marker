import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { existsSync } from 'node:fs';
import { readFile, writeFile, mkdir, rename, rm } from 'node:fs/promises';
import { dirname } from 'node:path';
import { strict as assert } from 'node:assert';
import { PDFDocument, PDFDict, PDFName, PDFHexString, type PDFField, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { chromium } from '@playwright/test';
import { MonthPages } from './month-pages';
import { sheetFonts } from './shelf';
import { preparation } from '../../src/pathway/preparation';
import { monthFile, monthSheets } from '../../src/data/month-book';

const preview = process.argv.includes('--proof');
const dest = preview ? '.work/month-proof/month.pdf' : 'public' + monthFile;
const folder = dirname(dest);
await mkdir(folder, { recursive: true });
const img: Record<string, string> = {};
const images = new Map<string, string>([
  ['mark', 'mark.svg'],
  ['hero', 'assets/hero-1122.webp'],
  ['choice', 'assets/etch-guitars.webp'],
]);
for (const [, , , , file] of preparation) images.set(file, 'assets/' + file);
for (const [k, file] of images) {
  const type = file.endsWith('.svg') ? 'svg+xml' : file.split('.').at(-1);
  img[k] = 'data:image/' + type + ';base64,' + (await readFile('public/' + file)).toString('base64');
}
const css = await readFile('scripts/pdfs/month.css', 'utf8');
const { assets } = await sheetFonts();
const markup = renderToStaticMarkup(React.createElement(MonthPages, { img }));
const html =
  '<!doctype html><html lang="ru"><meta charset="UTF-8"><title>Первые 30 дней с гитарой</title><style>' +
  assets +
  css +
  '</style><body>' +
  markup +
  '</body></html>';
const executablePath =
  process.env.PDF_BROWSER_PATH ||
  [
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    chromium.executablePath(),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].find((p) => existsSync(p));
const browser = await chromium.launch({ executablePath });
try {
  const tab = await browser.newPage({ offline: true, locale: 'ru-RU' });
  await tab.emulateMedia({ media: 'print' });
  await tab.setContent(html, { waitUntil: 'load' });
  const pages = await tab.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((i) => i.decode()));
    return [...document.querySelectorAll('section')].map((sheet, i) => {
      const page = i + 1;
      const last =
        sheet.querySelector('.score,.composition') ??
        sheet.querySelector('.steps,.fallback,.endline,.prep,.tip');
      const bottom = sheet.querySelector('.companion,.note,footer');
      const layout = {
        get margin() {
          return last && bottom ? bottom.getBoundingClientRect().top - last.getBoundingClientRect().bottom : 0;
        },
      };
      if (i >= 4) {
        sheet.classList.add('roomy');
        if (layout.margin < 9) sheet.classList.remove('roomy');
        if (layout.margin < 9) sheet.classList.add('compact');
      }
      const r = sheet.getBoundingClientRect();
      const items = [...sheet.querySelectorAll<HTMLElement>('[data-check],[data-goto],[data-entry]')].map(
        (el) => {
          const box = el.getBoundingClientRect();
          return {
            check: el.dataset.check,
            entry: el.dataset.entry,
            title: el.dataset.label,
            target: el.dataset.goto ? Number(el.dataset.goto) : 0,
            x: (box.left - r.left) / r.width,
            y: (box.bottom - r.top) / r.height,
            w: box.width / r.width,
            h: box.height / r.height,
          };
        },
      );
      const excess = [...sheet.querySelectorAll<HTMLElement>('*')]
        .filter((el) => {
          const b = el.getBoundingClientRect();
          return (
            b.width > 0 &&
            (b.left < r.left - 1 || b.right > r.right + 1 || b.top < r.top - 1 || b.bottom > r.bottom + 1)
          );
        })
        .map((el) => el.tagName + '.' + el.className);
      return { page, mode: sheet.className, items, space: Math.floor(layout.margin), excess };
    });
  });
  assert.equal(pages.length, monthSheets);
  const problems = pages.filter((p) => (p.page > 1 && p.space < 5) || p.excess.length);
  if (problems.length)
    console.log(
      'Проверить поля',
      problems.map(({ page, space, mode, excess }) => [page, mode, space, excess.slice(0, 2)]),
    );
  if (preview) await writeFile(folder + '/check.json', JSON.stringify(pages));
  else assert.equal(problems.length, 0, 'Проверьте разрывы страниц');
  const raw = await tab.pdf({ preferCSSPageSize: true, printBackground: true, outline: true, tagged: true });
  const pdf = await PDFDocument.load(raw, { updateMetadata: false });
  assert.equal(pdf.getPageCount(), monthSheets);
  pdf.setTitle('Первые 30 дней с гитарой · Рабочая тетрадь');
  pdf.setAuthor('Двойная метка');
  pdf.setCreator('Двойная метка');
  pdf.setSubject('Занятия с акустической, классической и электрогитарой. План, практика и самопроверка.');
  pdf.setLanguage('ru-RU');
  // Chromium omits spaces around hard line breaks in the bookmark for the cover.
  const heading = pdf.catalog.lookup(PDFName.of('Outlines'), PDFDict).lookup(PDFName.of('First'), PDFDict);
  heading.set(PDFName.of('Title'), PDFHexString.fromText('Первые 30 дней с гитарой'));
  const form = pdf.getForm();
  // Form text may be added after distribution. Keep a full Cyrillic font
  // available in the form's resources, including in offline PDF readers.
  pdf.registerFontkit(fontkit);
  const family = await readFile(
    new URL(import.meta.resolve('pdfjs-dist/standard_fonts/LiberationSans-Regular.ttf')),
  );
  const font = await pdf.embedFont(family, { subset: false, customName: 'LiberationSans' });
  form.acroForm.dict.set(PDFName.of('DR'), pdf.context.obj({ Font: { [font.name]: font.ref } }));
  function label(control: PDFField, title: string) {
    assert(title);
    const text = PDFHexString.fromText(title);
    control.acroField.dict.set(PDFName.of('TU'), text);
    for (const widget of control.acroField.getWidgets()) widget.dict.set(PDFName.of('TU'), text);
  }
  let links = 0;
  for (const { page, items } of pages) {
    const leaf = pdf.getPage(page - 1);
    const { width, height } = leaf.getSize();
    for (const field of items) {
      const x = width * field.x,
        y = height * (1 - field.y),
        w = width * field.w,
        h = height * field.h;
      assert(x > 0 && w > 5 && y > 0 && h > 4 && x + w <= width && y + h <= height);
      if (field.check) {
        const mark = form.createCheckBox(field.check);
        mark.addToPage(leaf, {
          x,
          y,
          width: w,
          height: h,
          borderWidth: 0.8,
          borderColor: rgb(0.22, 0.22, 0.2),
          backgroundColor: rgb(1, 1, 1),
          textColor: rgb(0.12, 0.22, 0.48),
        });
        label(mark, field.title!);
      } else if (field.entry) {
        const input = form.createTextField(field.entry);
        const long = field.entry.startsWith('answer-');
        const date = field.entry.startsWith('date-');
        const bar = field.entry.startsWith('bar-');
        if (long) input.enableMultiline();
        input.setMaxLength(long ? 125 : date ? 14 : bar ? 19 : 52);
        input.disableScrolling();
        input.addToPage(leaf, {
          x,
          y: y + 1,
          width: w,
          height: h - 1,
          font,
          borderWidth: 0,
          borderColor: undefined,
          backgroundColor: undefined,
          textColor: rgb(0.06, 0.15, 0.31),
        });
        input.setFontSize(long ? 11 : 10);
        input.updateAppearances(font);
        label(input, field.title!);
      } else {
        assert(field.target > 0 && field.target <= monthSheets);
        const ref = pdf.context.register(
          pdf.context.obj({
            Type: 'Annot',
            Subtype: 'Link',
            Rect: [x, y, x + w, y + h],
            Border: [0, 0, 0],
            A: { Type: 'Action', S: 'GoTo', D: [pdf.getPage(field.target - 1).ref, PDFName.of('Fit')] },
          }),
        );
        leaf.node.addAnnot(ref);
        links++;
      }
    }
  }
  assert.equal(form.getFields().length, 248);
  const bytes = await pdf.save();
  const tmp = dest + '.' + process.pid + '.tmp';
  try {
    await writeFile(tmp, bytes, { flag: 'wx' });
    await rename(tmp, dest);
  } finally {
    await rm(tmp, { force: true });
  }
  console.log(
    dest,
    pages.length,
    'страницы',
    form.getFields().length,
    'полей',
    links,
    'переходов',
    bytes.length,
    'байт',
  );
} finally {
  await browser.close();
}
