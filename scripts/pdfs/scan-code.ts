import { strict as assert } from 'node:assert';
import { createCanvas } from '@napi-rs/canvas';
import type { PDFPageProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import jsQR from 'jsqr';

// Crop the printed QR code from the PDF itself, independently of the SVG generator.
export async function scanCode(page: PDFPageProxy, bounds: number[], href: string) {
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
  } finally {
    canvas.height = canvas.width = 1;
  }
}
