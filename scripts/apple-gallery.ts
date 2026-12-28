// Import only named, successful attachments from the local simulator tests.
// The last folder wins, so a single UI test can be rerun on top of a complete run.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { z } from 'zod';

import { safari } from './review/safari';
import { mkdir } from 'node:fs/promises';
const labels = new Map<string, string>(safari.map(([name, id]) => [name, id]));
const groups = z.array(
  z.object({
    attachments: z.array(
      z.object({
        isAssociatedWithFailure: z.boolean(),
        suggestedHumanReadableName: z.string(),
        exportedFileName: z.string(),
      }),
    ),
  }),
);
const photos = new Map<string, string>();
for (const dir of process.argv.slice(2)) {
  const input = groups.parse(JSON.parse(await readFile(join(dir, 'manifest.json'), 'utf8')));
  for (const file of input.flatMap((group) => group.attachments)) {
    const id = labels.get(file.suggestedHumanReadableName.normalize('NFC').split('_')[0]);
    if (!id || file.isAssociatedWithFailure || !/^[a-fA-F\d-]+\.png$/.test(file.exportedFileName)) continue;
    photos.set(id, join(dir, file.exportedFileName));
  }
}
if (photos.size !== labels.size)
  throw Error(
    'Проверьте оба теста Safari. Не хватает кадров ' +
      [...labels.values()].filter((k) => !photos.has(k)).join(', '),
  );
await mkdir('docs/academy/safari', { recursive: true });
for (const [id, file] of photos) {
  const image = sharp(file);
  const { width, height } = await image.metadata();
  if (width !== 1170 || height !== 2532) throw Error('Проверьте размер экрана ' + id);
  await image.webp({ quality: 88, smartSubsample: true }).toFile('docs/academy/safari/1170-' + id + '.webp');
}
console.log('Снимки Safari готовы · ' + photos.size);
