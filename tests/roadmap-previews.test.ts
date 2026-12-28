import { readFile } from 'node:fs/promises';
import { PDFDocument, PDFName, PDFRawStream } from 'pdf-lib';
import sharp from 'sharp';
import { describe, it, expect } from 'vitest';
import { editions, sku } from '../src/data/catalog';
import { packs } from '../src/data/packs';
import { inStart } from '../src/academy/model';

describe('Внутренние файлы разворотов книг и тетрадей', () => {
  it.each([
    ...packs.map((p) => [p.id, '/previews/' + p.id + '.pdf']),
    ...editions.filter((p) => !inStart(p.id)).map((b) => [sku(b), '/previews/' + sku(b) + '.pdf']),
  ])('%s содержит только два независимых отпечатка', async (id, href) => {
    expect(href).toBe('/previews/' + id + '.pdf');
    const sample = await PDFDocument.load(await readFile('public' + href), { updateMetadata: false });
    expect(sample.getPageCount()).toBe(2);
    for (const key of ['Outlines', 'OpenAction', 'Names', 'AcroForm', 'Dests', 'StructTreeRoot']) {
      expect(sample.catalog.has(PDFName.of(key))).toBe(false);
    }
    const resources = sample.context.enumerateIndirectObjects().map(([, o]) => o);
    const streams = resources.filter((o): o is PDFRawStream => o instanceof PDFRawStream);
    expect(streams.filter((s) => s.dict.get(PDFName.of('Subtype')) === PDFName.of('Image'))).toHaveLength(2);
    // Every image has just one drawing instruction stream. No orphaned pages or source attachments.
    expect(streams).toHaveLength(4);
    for (const [i, page] of sample.getPages().entries()) {
      expect(page.node.Annots()?.size() ?? 0).toBe(0);
      expect(page.node.Resources()?.lookup(PDFName.of('Font'))?.toString().trim()).toMatch(/^<<\s*>>$/);
      const image = await sharp('public/previews/' + id + '/' + (i + 1) + '.webp').metadata();
      expect(image.width).toBeGreaterThanOrEqual(1200);
      expect(image.height / image.width).toBeCloseTo(page.getHeight() / page.getWidth(), 2);
    }
    const cover = await sharp('public/previews/' + id + '/cover.webp').metadata();
    expect(cover.width).toBeGreaterThanOrEqual(460);
  });
});
