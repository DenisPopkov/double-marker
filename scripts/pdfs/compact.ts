import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { PDFDocument, PDFArray, PDFDict, PDFRef, PDFRawStream, PDFStreamWriter, type PDFObject } from 'pdf-lib';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { join } from 'node:path';

const hash = (data: Uint8Array) => createHash('sha256').update(data).digest('hex');
// Chromium embeds many byte-for-byte identical glyph streams. Share these
// objects and compress the cross-reference table. No image or glyph re-encoding.
export async function packedPDFBytes(original: Uint8Array) {
  const doc = await PDFDocument.load(original, { updateMetadata: false });
  const ctx = doc.context;
  const alias = new Map<PDFRef, PDFRef>();
  const seen = new Map<string, PDFRef>();
  const objects = ctx.enumerateIndirectObjects();
  for (const [ref, v] of objects) {
    if (!(v instanceof PDFRawStream)) continue;
    const dict = v.dict.toString();
    if (/\/(?:StructParent|Metadata|OC|Type\s*\/ObjStm|Type\s*\/XRef)/.test(dict)) continue;
    const key = dict + ' ' + hash(v.contents);
    const prev = seen.get(key);
    if (prev) alias.set(ref, prev);
    else seen.set(key, ref);
  }
  const visited = new Set<PDFObject>();
  function visit(obj: PDFObject) {
    if (visited.has(obj)) return;
    if (obj instanceof PDFRawStream) visit(obj.dict);
    else if (obj instanceof PDFArray) {
      visited.add(obj);
      for (let i = 0; i < obj.size(); i++) {
        const v = obj.get(i),
          prior = v instanceof PDFRef && alias.get(v);
        if (prior) obj.set(i, prior);
        else visit(v);
      }
    } else if (obj instanceof PDFDict) {
      visited.add(obj);
      for (const [k, v] of obj.entries()) {
        const prior = v instanceof PDFRef && alias.get(v);
        if (prior) obj.set(k, prior);
        else visit(v);
      }
    }
  }
  for (const [, v] of objects) visit(v);
  for (const ref of alias.keys()) ctx.delete(ref);
  const packed = await PDFStreamWriter.forContext(ctx, Infinity, true, 480).serializeToBuffer();
  if (packed.length >= original.length) return original;
  const next = await PDFDocument.load(packed, { updateMetadata: false });
  assert.equal(next.getPageCount(), doc.getPageCount());
  assert.equal(next.getTitle(), doc.getTitle());
  assert.deepEqual(
    next.getPages().map((p) => [p.ref.tag, p.node.Annots()?.size(), p.getSize()]),
    doc.getPages().map((p) => [p.ref.tag, p.node.Annots()?.size(), p.getSize()]),
  );
  return packed;
}

const cache = '.work/compact';
export async function compactPDF(file: string) {
  const src = await readFile(file);
  const name = join(cache, hash(src) + '-v1.pdf');
  try {
    const data = await readFile(name);
    const check = await readFile(name + '.sha256', 'utf8');
    if (hash(data) === check) return data;
  } catch {
    /* Generate or repair the cache. */
  }
  const packed = Buffer.from(await packedPDFBytes(src));
  await mkdir(cache, { mode: 0o700, recursive: true });
  const path = name + '.' + process.pid;
  await writeFile(path, packed, { mode: 0o600 });
  await rename(path, name);
  await writeFile(name + '.sha256', hash(packed), { mode: 0o600 });
  return packed;
}
