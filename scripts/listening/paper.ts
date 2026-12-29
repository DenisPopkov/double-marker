import { strict as assert } from 'node:assert';
import { readFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { PDFDocument, PDFHexString, PDFName, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import type { Card } from './cards';
import { scanCode } from '../pdfs/scan-code';
import { earPacket } from '../../src/data/ear-packet';

const styles = {
  name: { label: 'Имя', max: 31, sample: 'Александра' },
  date: { label: 'Дата', max: 12, sample: '18.04.2027' },
  result: { label: 'Мой ответ', max: 52, sample: 'Третий звук короче остальных' },
  reason: {
    label: 'Как я это услышал',
    max: 146,
    sample: 'Я услышал паузу после третьего щипка. Повторил вслух и проверил по нотам.',
  },
};
const readerOptions = {
  verbosity: 0,
  stopAtErrors: true,
  standardFontDataUrl: resolve('node_modules/pdfjs-dist/standard_fonts') + sep,
};

// Place fields using the actual text positions in the PDF. In particular, a long
// question or an extra line in a table must move the response box on that page.
export async function preparePaper(raw: Uint8Array, kind: 'task' | 'key', cards: Card[]) {
  const pdf = await PDFDocument.load(raw, { updateMetadata: false });
  assert.equal(pdf.getPageCount(), cards.length);
  pdf.setTitle('Проверка на слух · ' + (kind === 'task' ? 'Листы ученика' : 'Ответы и разборы'));
  pdf.setSubject('Гитара · 117 слуховых заданий по 44 книгам. QR-коды открывают карточки с записями.');
  pdf.setAuthor('Двойная метка');
  pdf.setCreator('Двойная метка');
  pdf.setLanguage('ru-RU');
  const context = pdf.context;
  const outline = context.nextRef();
  const refs = cards.map(() => context.nextRef());
  context.assign(
    outline,
    context.obj({ Type: 'Outlines', Count: refs.length, First: refs[0], Last: refs.at(-1) }),
  );
  pdf.catalog.set(PDFName.of('Outlines'), outline);
  for (const [i, c] of cards.entries()) {
    const leaf = pdf.getPage(i);
    const entry = context.obj({
      Parent: outline,
      Title: PDFHexString.fromText(c.no + ' · ' + c.title + ' · ' + c.topic),
      Dest: [leaf.ref, PDFName.of('Fit')],
    });
    if (i > 0) entry.set(PDFName.of('Prev'), refs[i - 1]);
    if (i + 1 < refs.length) entry.set(PDFName.of('Next'), refs[i + 1]);
    context.assign(refs[i], entry);
  }
  if (kind === 'key') return pdf.save();
  const form = pdf.getForm();
  pdf.registerFontkit(fontkit);
  const data = await readFile(
    new URL(import.meta.resolve('pdfjs-dist/standard_fonts/LiberationSans-Regular.ttf')),
  );
  const font = await pdf.embedFont(data, { subset: false, customName: 'LiberationSans' });
  form.acroForm.dict.set(PDFName.of('DR'), context.obj({ Font: { [font.name]: font.ref } }));
  const source = getDocument({ ...readerOptions, data: Uint8Array.from(raw) });
  try {
    const doc = await source.promise;
    for (const [i, c] of cards.entries()) {
      const page = await doc.getPage(i + 1),
        leaf = pdf.getPage(i);
      const words = (await page.getTextContent()).items.flatMap((x) => ('str' in x ? [x] : []));
      for (const [name, style] of Object.entries(styles)) {
        const match = words.find((word) => word.str === style.label || word.str.startsWith(style.label + ' _'));
        assert(match, c.ref + ' · ' + name);
        const [, , , , left, baseline] = match.transform;
        const small = name === 'date' || name === 'name',
          long = name === 'reason';
        const x = long ? left + 4 : small ? left + 27 : left + match.width + 6;
        const width = small ? match.width - 28 : leaf.getWidth() - x - 51;
        const height = long ? 61 : small ? 14 : 18;
        const y = baseline - (long ? height + 21 : small ? 1 : 6);
        assert(y > 35 && x > 38 && width > 62 && y + height < leaf.getHeight() - 30, c.ref + ' · ' + name);
        const input = form.createTextField(name + '-' + c.no);
        input.setMaxLength(style.max);
        input.disableScrolling();
        if (long) input.enableMultiline();
        input.addToPage(leaf, {
          x,
          y,
          width,
          height,
          font,
          borderWidth: 0,
          borderColor: undefined,
          backgroundColor: undefined,
          textColor: rgb(0.07, 0.18, 0.37),
        });
        input.setFontSize(small ? 9.5 : 11);
        input.updateAppearances(font);
        const label = PDFHexString.fromText('Задание ' + c.no + ' · ' + style.label);
        input.acroField.dict.set(PDFName.of('TU'), label);
        for (const widget of input.acroField.getWidgets()) widget.dict.set(PDFName.of('TU'), label);
      }
      page.cleanup();
    }
  } finally {
    await source.destroy();
  }
  assert.equal(form.getFields().length, 4 * cards.length);
  return pdf.save();
}

export async function checkPaper(
  bytes: Uint8Array,
  kind: 'task' | 'key',
  cards: Card[],
  texts: string[],
  clean: (s: string) => string,
) {
  const job = getDocument({ ...readerOptions, data: Uint8Array.from(bytes) });
  const expected = new Map<string, string>();
  try {
    const doc = await job.promise;
    assert.equal(doc.numPages, cards.length);
    const toc = await doc.getOutline();
    assert.equal(toc?.length, cards.length);
    for (const [i, c] of cards.entries()) {
      const page = await doc.getPage(i + 1);
      const entry = toc![i];
      assert(entry.title.startsWith(c.no + ' · ' + c.title));
      assert(Array.isArray(entry.dest) && entry.dest[0].num === page.ref?.num);
      const text = (await page.getTextContent()).items.flatMap((t) => ('str' in t ? [t.str] : [])).join('');
      assert.equal(clean(text), texts[i], kind + ' · повторите npm run pdf:listening · ' + c.ref);
      const annotations = await page.getAnnotations();
      const links = annotations.filter((a) => a.subtype === 'Link');
      assert.equal(links.length, 1, c.no);
      const url = 'https://denispopkov.github.io/double-marker' + earPacket.route + '#n' + c.no;
      assert.equal(links[0].url, url);
      // The clickable rectangle also covers the caption and left gutter.
      const [left, bottom, right, top] = links[0].rect,
        side = (26 * 72) / 25.4;
      assert(right - left >= side && top - bottom >= side);
      await scanCode(page, [right - side, top - side, right, top], url);
      const widgets = annotations.filter((a) => a.subtype === 'Widget');
      assert.equal(widgets.length, kind === 'task' ? 4 : 0);
      if (kind === 'task')
        for (const [name, style] of Object.entries(styles)) {
          const expectedName = name + '-' + c.no;
          const a = widgets.find((x) => x.fieldName === expectedName);
          assert(
            a &&
              a.alternativeText?.includes(style.label) &&
              a.fieldType === 'Tx' &&
              !a.readOnly &&
              !a.hidden &&
              !a.fieldValue,
            expectedName,
          );
          assert.equal(a.defaultAppearanceData.fontName, 'LiberationSans');
          doc.annotationStorage.setValue(a.id, { value: style.sample });
          expected.set(expectedName, style.sample);
        }
      page.cleanup();
    }
    if (kind === 'task') {
      const copy = await PDFDocument.load(await doc.saveDocument());
      const form = copy.getForm();
      assert.equal(form.getFields().length, 4 * cards.length);
      for (const [field, text] of expected) assert.equal(form.getTextField(field).getText(), text, field);
    }
    console.log(
      kind,
      '· распознано QR-кодов',
      doc.numPages,
      '· закладок',
      toc?.length,
      '· проверено полей с сохранением',
      expected.size,
    );
  } finally {
    await job.destroy();
  }
}
