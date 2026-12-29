import { build } from 'esbuild';
import { resolve, join } from 'node:path';

export async function bundle(destination: string) {
  for (const module of ['engine', 'practice', 'full']) {
    const result = await build({
      entryPoints: ['scripts/pages/' + module + '.ts'],
      outfile: join(destination, 'school-' + module + '.js'),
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
    const size = Object.values(result.metafile.outputs)[0].bytes;
    if ((module === 'engine' && size > 25000) || (module === 'practice' && size > 450000))
      throw Error('Неожиданный размер модуля ' + module + ' ' + size);
    console.log('Учебный модуль', module, size, 'байт');
  }
}
