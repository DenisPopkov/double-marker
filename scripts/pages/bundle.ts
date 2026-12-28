import { build } from 'esbuild';
import { resolve, join } from 'node:path';

export async function bundle(destination: string) {
  const result = await build({
    entryPoints: ['scripts/pages/engine.ts'],
    outfile: join(destination, 'school-engine.js'),
    target: 'es2022',
    platform: 'browser',
    bundle: true,
    format: 'esm',
    metafile: true,
    inject: [resolve('scripts/pages/bytes.ts')],
    alias: {
      'node:fs': resolve('scripts/pages/media.ts'),
      'node:fs/promises': resolve('scripts/pages/media.ts'),
    },
    minify: true,
    charset: 'utf8',
    legalComments: 'eof',
  });
  for (const file of Object.keys(result.metafile.inputs)) {
    if (/^(?:\.env|private\/|server\/(?:config|network|start|app|materials)\.)/.test(file))
      throw Error('Недопустимый модуль ' + file);
  }
  console.log('Загружено в учебный модуль', Object.keys(result.metafile.inputs).length, 'файлов');
}
