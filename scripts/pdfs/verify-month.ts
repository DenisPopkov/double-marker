import { strict as assert } from 'node:assert';
import { readFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { createCanvas } from '@napi-rs/canvas';
import { PDFDocument } from 'pdf-lib';
import { getDocument, type PDFPageProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import jsQR from 'jsqr';
import { month } from '../../server/school/month';
import { dayPage, monthFile, monthSheets } from '../../src/data/month-book';
import { preparation } from '../../src/pathway/preparation';
import { checkFreeText } from '../content-check';
import { challenges } from './month-lab';

const site = 'https://denispopkov.github.io/double-marker';
const target = site + '/school/month/';
const label = (d: number) => String(d).padStart(2, '0');
const normalize = (s: string) =>
  s
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}↑↓·♭♯?#]/gu, '');
const numbered = (a: number[]) => [...a].sort((x, y) => x - y);
const expected = new Map<string, boolean | string>();
const codes = new Set<string>();
let links = 0;

// Crop the printed QR code from the PDF itself, independently of the SVG generator.
async function scan(page: PDFPageProxy, bounds: number[], href: string) {
  const scale = 3;
  const [left, bottom, right, top] = bounds;
  const w = Math.ceil((right - left) * scale),
    h = Math.ceil((top - bottom) * scale);
  assert(w > 175 && Math.abs(w - h) < 3, 'Размер кода');
  const canvas = createCanvas(w, h);
  const ctx = canvas.getContext('2d');
  try {
    await page.render({
      canvas: null,
      canvasContext: ctx as unknown as CanvasRenderingContext2D,
      viewport: page.getViewport({ scale, offsetX: -left * scale, offsetY: -(page.view[3] - top) * scale }),
      background: '#fff',
    }).promise;
    const qr = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' });
    assert.equal(qr?.data, href, 'QR-код на странице ' + page.pageNumber);
    codes.add(href);
  } finally {
    canvas.height = canvas.width = 1;
  }
}

const job = getDocument({
  data: new Uint8Array(await readFile('public' + monthFile)),
  useSystemFonts: false,
  standardFontDataUrl: resolve('node_modules/pdfjs-dist/standard_fonts') + sep,
  stopAtErrors: true,
  verbosity: 0,
});
try {
  const doc = await job.promise;
  assert.equal(doc.numPages, monthSheets);
  assert.equal(month.length, 30);
  assert.equal(challenges.length, 30);
  const toc = (await doc.getOutline())?.[0];
  assert.equal(toc?.title, 'Первые 30 дней с гитарой');
  assert.equal(toc.items.length, 33);
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const at = 'Страница ' + n;
    const { width, height } = page.getViewport({ scale: 1 });
    assert(Math.abs(width - 595) < 2 && Math.abs(height - 842) < 2, at + ' · A4');
    const text = (await page.getTextContent()).items.map((x) => ('str' in x ? x.str : '')).join('');
    checkFreeText(text, at);
    const actual = normalize(text);
    const includes = (...parts: string[]) => {
      for (const s of parts) assert(actual.includes(normalize(s)), at + ' · ' + s.slice(0, 64));
    };
    const annotations = await page.getAnnotations();
    const local: number[] = [],
      outgoing: string[] = [],
      names: string[] = [];
    for (const a of annotations) {
      const [x, y, right, top] = a.rect;
      assert(x >= 0 && right > x && right <= width && y >= 0 && top > y && top <= height, at + ' · Координаты');
      if (a.subtype === 'Link') {
        if (a.url) {
          assert(a.url.startsWith('https://'), at);
          outgoing.push(a.url);
        } else {
          assert(Array.isArray(a.dest) && a.dest[1].name === 'Fit', at);
          local.push(1 + (await doc.getPageIndex(a.dest[0])));
          links++;
        }
        continue;
      }
      assert.equal(a.subtype, 'Widget', at);
      assert(
        a.alternativeText?.trim() && !a.readOnly && !a.hidden && !expected.has(a.fieldName),
        at + ' · ' + a.fieldName,
      );
      names.push(a.fieldName);
      const box = a.fieldType === 'Btn';
      if (box) assert(a.checkBox && a.fieldValue === 'Off', at);
      else
        assert(
          a.fieldType === 'Tx' && !a.fieldValue && a.defaultAppearanceData.fontName === 'LiberationSans',
          at,
        );
      const value = box
        ? true
        : a.fieldName.startsWith('date-')
          ? '15.03.2026'
          : a.fieldName.startsWith('bar-')
            ? '6/0 1/0 1/3 ·'
            : 'Ещё раз сыграть на третьей струне';
      expected.set(a.fieldName, value);
      doc.annotationStorage.setValue(a.id, { value });
    }
    function verify(want: number[], external: string[] = [], fields: string[] = []) {
      assert.deepEqual(numbered(local), numbered(want), at + ' · Переходы');
      assert.deepEqual(outgoing.sort(), external.sort(), at + ' · Адреса');
      assert.deepEqual(names.sort(), fields.sort(), at + ' · Поля');
    }
    async function verifyQR(href: string) {
      const a = annotations.find((a) => a.url === href && a.rect[3] - a.rect[1] > 50);
      assert(a, at + ' · Отсутствует ссылка на коде');
      await scan(page, a.rect, href);
    }
    if (n === 1) {
      includes('Первые 30 дней с гитарой');
      verify([], [target, target]);
      await verifyQR(target);
    } else if (n === 2) {
      includes(...month.map((d) => d.title));
      verify(
        [1, 3, 4, 5, ...month.map((d) => dayPage(d.day))],
        [],
        month.map((d) => 'done-' + label(d.day)),
      );
      for (const d of month) assert.equal(local[d.day - 1], dayPage(d.day), at + ' · День ' + d.day);
    } else if (n === 3) {
      for (const [title, body] of preparation) includes(title, body);
      verify([2, 4], [site + '/school/tuner/', ...preparation.map((p) => site + '/lessons/' + p[2] + '/')]);
    } else if (n === 4) {
      includes('Струна, лад и время', 'x02210', 'Адрес одной ноты', 'Четыре доли');
      verify([2, 5], [site + '/school/glossary/']);
    } else {
      const d = month[Math.floor((n - 5) / 2)];
      const tag = label(d.day);
      if (n % 2) {
        assert.equal(dayPage(d.day), n);
        const bookmark = toc.items[2 + d.day];
        assert.equal(normalize(bookmark.title), normalize(d.title));
        assert(Array.isArray(bookmark.dest) && bookmark.dest[0]?.num === page.ref?.num, at + ' · Закладка');
        includes(d.title, d.goal, d.intro, ...d.steps.map((s) => s.text));
        if (d.score) {
          assert(
            actual.lastIndexOf(normalize(d.score.title)) > actual.indexOf(normalize(d.steps.at(-1)!.text)),
            at + ' · Схема следует за инструкцией',
          );
          includes(d.score.title, d.score.legend, d.score.bars.map((b, i) => String(i + 1) + b).join(''));
        }
        const href = target + '?day=' + d.day;
        verify(
          [2, 4, n + 1],
          [href, href],
          d.steps.map((_, i) => 'do-' + tag + '-' + (i + 1)),
        );
        await verifyQR(href);
      } else {
        const manuals = Object.values(d.manuals ?? {});
        includes(
          ...challenges[d.day - 1],
          ...Object.values(d.variants),
          d.mistake,
          d.fix,
          d.check,
          d.fallback,
          ...manuals.map((m) => m.title),
        );
        const external = manuals.map((m) => m.href);
        if (n === monthSheets) external.push(site + '/academy/');
        const other = d.day >= 24 && d.day !== 26 ? 56 : n - 1;
        const bars = d.day === 26 ? Array.from({ length: 8 }, (_, i) => 'bar-' + (i + 1)) : [];
        if (d.day === 26) includes('Моя пьеса', 'Запишите четыре доли в каждой ячейке', '6/0 1/0 1/3 ·');
        verify(n === monthSheets ? [2, n - 1, other] : [2, n - 1, other, n + 1], external, [
          ...bars,
          'answer-' + tag,
          'date-' + tag,
          'next-' + tag,
        ]);
      }
    }
    page.cleanup();
  }
  assert.equal(codes.size, 31);
  assert.equal(expected.size, 248);
  // A second library opens the completed copy. Never write the test answers to the published file.
  const saved = await PDFDocument.load(await doc.saveDocument());
  const form = saved.getForm();
  assert.equal(form.getFields().length, expected.size);
  for (const [name, value] of expected) {
    assert.equal(
      typeof value === 'boolean' ? form.getCheckBox(name).isChecked() : form.getTextField(name).getText(),
      value,
      name,
    );
  }
  console.log(
    'Проверено',
    doc.numPages,
    'страницы ·',
    links,
    'переходов ·',
    codes.size,
    'QR-код · сохранены и прочитаны все',
    expected.size,
    'полей',
  );
} finally {
  await job.destroy();
}
