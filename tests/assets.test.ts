import { readFile, readdir } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { editions } from '../src/data/catalog';
import { coverFor, sampleFor } from '../src/data/presentation';
import { routes } from '../src/data/gear';
import { packs } from '../src/data/packs';

describe('Локальные материалы', () => {
  it('использует разные иллюстраций правильного размера', async () => {
    const designs = editions.map(coverFor);
    expect(new Set(designs.map((item) => item.image)).size).toBe(editions.length);
    for (const { image, width, height } of designs) {
      const data = await sharp('public' + image).metadata();
      expect([data.width, data.height], image).toEqual([width, height]);
    }
  });

  it('хранит все подключённые гарнитуры и соответствующие лицензии', async () => {
    const css =
      (await readFile('src/styles/type.css', 'utf8')) + (await readFile('src/score/score.css', 'utf8'));
    const files = await readdir('public/fonts');
    const fonts = files.filter((f) => f.endsWith('.woff2'));
    expect(fonts.length).toBeGreaterThan(0);
    for (const font of fonts) {
      expect(css).toContain('/fonts/' + font);
      const binary = await readFile('public/fonts/' + font);
      expect(binary.toString('ascii', 0, 4)).toBe('wOF2');
      const license = await readFile(
        font === 'bravura.woff2'
          ? 'public/licenses/Bravura-OFL.txt'
          : 'public/fonts/' + font.replace('.woff2', '-LICENSE.txt'),
        'utf8',
      );
      expect(license).toMatch(/SIL OPEN FONT LICENSE Version 1\.1/i);
    }
  });

  it('содержит иллюстрации наборов и всех устройств на схемах подключения', async () => {
    // Наушники отрисованы вектором в самой схеме.
    const icons = routes
      .flatMap((route) => route.steps.map(([icon]) => icon))
      .filter((icon) => icon !== 'phones')
      .map((icon) => '/assets/etch-' + icon + '.webp');
    const files = new Set([...packs.map((p) => p.illustration), ...icons]);
    for (const file of files) {
      const info = await sharp('public' + file).metadata();
      expect(info.format, file).toBe('webp');
      expect(info.width, file).toBeGreaterThan(0);
      expect(info.height, file).toBeGreaterThan(0);
    }
  });

  it('проверяет две вводные книги и все короткие образцы рядом с полными изданиями', async () => {
    const printable = editions.map(sampleFor).filter((s) => s !== undefined);
    expect(printable.map((s) => s.file)).toContain('/samples/P01.pdf');
    expect((await readdir('public/samples')).filter((f) => f.endsWith('.pdf')).sort()).toEqual(
      printable
        .filter((s) => s.file.startsWith('/samples/'))
        .map((s) => s.code + '.pdf')
        .sort(),
    );
    for (const item of printable) {
      const pdf = (await readFile('public' + item.file)).toString('latin1');
      expect(pdf.slice(0, 5)).toBe('%PDF-');
      const title = pdf.match(/\/Title <FEFF([a-f0-9]+)>/i)?.[1];
      expect(
        Buffer.from(title ?? '', 'hex')
          .swap16()
          .toString('utf16le'),
      ).toContain(item.code);
      // Simple regression check for the page dictionaries produced by Chromium.
      expect(pdf.match(/\/Type\s*\/Page\b/g), item.code).toHaveLength(item.pages);
      expect(pdf.trimEnd().endsWith('%%EOF')).toBe(true);
    }
  });
});
