import { compactPDF } from '../pdfs/compact';
import { editions, sku } from '../../src/data/catalog';
import { sourcePDF } from '../pdfs/shelf';
import { writeFile, mkdir } from 'node:fs/promises';

const sizes: Record<string, [number, number]> = {};
let base = 0,
  packed = 0;
for (const book of editions) {
  const id = sku(book);
  const b = await compactPDF(sourcePDF(book));
  const p = await compactPDF('private/paper/' + id + '-print.pdf');
  sizes[book.id] = [b.length, p.length];
  base += book.facts!.bytes + book.facts!.paperBytes!;
  packed += b.length + p.length;
}
await mkdir('.work', { recursive: true });
await writeFile('.work/pages-bytes.json', JSON.stringify(sizes));
console.log('PDF · исходные', base, 'байт, для Pages', packed, 'байт, освободили', base - packed);
