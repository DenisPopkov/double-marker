import { Script } from 'node:vm';
import { readFile, glob, mkdir, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { build, type Plugin, type BuildOptions } from 'esbuild';
import { pageLinks } from '../pages/paths.mjs';
import { strict as assert } from 'node:assert';
export const destination = '.work/courses/shared';
const src = resolve('scripts/courses');
const defaults: BuildOptions = {
  write: false,
  platform: 'browser',
  target: 'es2022',
  bundle: true,
  minify: true,
  charset: 'utf8',
  metafile: true,
  legalComments: 'eof',
};
async function output(entry: string, options: BuildOptions) {
  const out = await build({ ...defaults, entryPoints: [entry], format: 'iife', ...options });
  for (const name of Object.keys(out.metafile!.inputs)) {
    assert(
      !/^(?:\.env|private\/|server\/(?:config|network|start|app|materials)\.)/.test(name),
      'Вне курса ' + name,
    );
  }
  return out.outputFiles!;
}
function paths(): Plugin {
  const map = pageLinks();
  return {
    name: 'portable-media',
    setup(ctx) {
      ctx.onResolve({ filter: /\/host(?:\.ts)?$/ }, (args) =>
        resolve(args.resolveDir, args.path).replace(/\.ts$/, '') === resolve('src/lib/host')
          ? { path: join(src, 'host.ts') }
          : undefined,
      );
      ctx.onResolve({ filter: /\/ShareLink$/ }, () => ({ path: join(src, 'link.tsx') }));
      ctx.onResolve({ filter: /\/components\/reader\/Reader$/ }, () => ({ path: join(src, 'print.tsx') }));
      ctx.onResolve({ filter: /\.pcm\?url$/ }, (args) => ({
        path: resolve(args.resolveDir, args.path.slice(0, -4)),
        namespace: 'pcm',
      }));
      ctx.onLoad({ filter: /.*/, namespace: 'pcm' }, async (args) => ({
        loader: 'dataurl',
        contents: await readFile(args.path),
      }));
      ctx.onLoad({ filter: /\/src\/.*\.tsx$/ }, async (args) => {
        const code = await readFile(args.path, 'utf8');
        let contents = map.transform(code, args.path) ?? code;
        if (args.path.endsWith('/performance/Listener.tsx'))
          contents = contents.replace(
            "location.pathname.includes('/listener/')",
            "location.pathname.endsWith('/listener.html')",
          );
        return { contents, loader: 'tsx' };
      });
      // The ordinary score importer already uses a dedicated worker. Avoid file:// module requests by passing it through a blob.
      ctx.onLoad({ filter: /\/src\/score\/io\.ts$/ }, async (args) => {
        const code = await readFile(args.path, 'utf8');
        const url = "new URL('./import.worker.ts',import.meta.url)";
        assert(code.includes(url));
        const data = (await output('src/score/import.worker.ts', { supported: { 'import-meta': false } }))[0];
        new Script(data.text);
        const call = 'const worker=new Worker(' + url + ",{type:'module'});";
        assert(code.includes(call));
        const contents = code
          .replace(
            call,
            'const link=URL.createObjectURL(new Blob([' +
              JSON.stringify(data.text) +
              "],{type:'text/javascript'}));const worker=new Worker(link);",
          )
          .replaceAll('worker.terminate();', 'URL.revokeObjectURL(link);worker.terminate();');
        return { contents, loader: 'ts' };
      });
    },
  };
}
async function player() {
  const files = await output('scripts/courses/app.tsx', {
    outfile: 'course.js',
    jsx: 'automatic',
    plugins: [paths()],
    external: ['/assets/*', '/fonts/*'],
    define: { 'process.env.NODE_ENV': '"production"' },
    supported: { 'import-meta': false },
  });
  for (const file of files) {
    const css = file.path.endsWith('.css');
    const data = css ? file.text.replace(/url\((["']?)\/(assets|fonts)\//g, 'url($1$2/') : file.text;
    await writeFile(join(destination, css ? 'course.css' : 'course.js'), '\uFEFF' + data);
    console.log('Клиент', file.path.split('/').pop(), Buffer.byteLength(data));
  }
  const studies = await output('scripts/courses/studies.ts', {
    outfile: 'studies.js',
    define: { 'import.meta.env': '{}' },
    supported: { 'import-meta': false },
  });
  const js = studies.find((item) => item.path.endsWith('.js'))!.text;
  const styles = studies.find((item) => item.path.endsWith('.css'))!.text;
  await writeFile(join(destination, 'studies.js'), '\uFEFF' + js);
  const css = await Promise.all(
    ['src/styles/tokens.css', 'src/data/studies/disk.css', 'src/data/studies/player.css'].map((f) =>
      readFile(f, 'utf8'),
    ),
  );
  await writeFile(
    join(destination, 'studies.css'),
    '\uFEFF' + [...css, styles].join('\n').replace(/url\((['"]?)([\w-]+\.woff2)/g, 'url($1fonts/$2'),
  );
}
async function library() {
  const waves: Record<string, string> = {};
  for await (const f of glob('instruments/*/*.pcm', { cwd: 'server/press' }))
    waves[f] = (await readFile(join('server/press', f))).toString('base64');
  assert(Object.keys(waves).length > 40);
  const samples = resolve('scripts/courses/samples.ts');
  const [api] = await output('scripts/courses/engine.ts', {
    format: 'esm',
    inject: [resolve('scripts/pages/bytes.ts')],
    alias: { 'node:fs': samples, 'node:fs/promises': samples },
    define: {
      'import.meta.env': '{}',
      'location.origin': '"https://school.invalid"',
      'import.meta.url': '"https://school.invalid/engine.js"',
    },
    plugins: [
      {
        name: 'offline-samples',
        setup(ctx) {
          ctx.onResolve({ filter: /^\.\/media$/ }, (args) =>
            args.importer === resolve('scripts/pages/router.ts') ? { path: samples } : undefined,
          );
        },
      },
    ],
  });
  const source =
    '(async()=>{"use strict"; const DM_WAVES=' + JSON.stringify(waves) + ';\n' + api.text + '\n})();';
  new Script(source);
  assert(
    !source.includes('school-full.js') && !source.includes('school-practice.js'),
    'Внешний модуль в курсе',
  );
  const script = '\uFEFFwindow.courseEngine=' + JSON.stringify(source) + ';';
  await writeFile(join(destination, 'library.js'), script);
  const tracks = Object.fromEntries(
    await Promise.all(
      ['p45', 'p46'].map(async (k) => [k, (await readFile('private/tracks/' + k + '.zip')).toString('base64')]),
    ),
  );
  await writeFile(join(destination, 'multitrack.js'), 'window.courseTracks=' + JSON.stringify(tracks) + ';');
  console.log('Материалы', Object.keys(waves).length, 'образцов', Buffer.byteLength(script));
}
export async function bundles() {
  await mkdir(destination, { recursive: true });
  await Promise.all([player(), library()]);
}
