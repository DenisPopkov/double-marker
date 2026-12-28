import { build } from 'esbuild';
import { groups, exportIR, preset } from '../../src/school/impulses/bank';
import { pcmWav } from '../../src/school/practice/recording';

export async function impulseFiles(add: (path: string, data: Uint8Array) => void) {
  const files = await build({
    stdin: {
      contents: `import {createRoot} from 'react-dom/client'; import {ImpulseLab} from './src/school/impulses/ImpulseLab';
  createRoot(document.getElementById('lab')).render(<ImpulseLab chapter={18}/>);`,
      resolveDir: process.cwd(),
      loader: 'tsx',
    },
    write: false,
    bundle: true,
    format: 'iife',
    target: 'es2020',
    jsx: 'automatic',
    platform: 'browser',
    define: { 'import.meta.env': '{}', 'process.env.NODE_ENV': '"production"' },
    minify: true,
    outfile: 'lab.js',
  });
  const content = (ext: string) => files.outputFiles.find((f) => f.path.endsWith(ext))!.text;
  const table: string[] = [];
  for (const [j, group] of groups.entries()) {
    for (const k of [0, 1, 2]) {
      const { h, label, id } = preset(j, k);
      const links: string[] = [];
      for (const ms of [200, 500]) {
        const name = 'DM-IR-' + id + '-' + ms + 'ms.wav';
        const file = pcmWav(exportIR(h, ms));
        add('impulses/' + name, new Uint8Array(await file.arrayBuffer()));
        links.push('<a href="' + name + '" download>' + ms + ' мс ↓</a>');
      }
      table.push('<li><strong>' + group + ' · ' + label + '</strong>' + links.join(' ') + '</li>');
    }
  }
  const index = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'unsafe-inline';style-src 'unsafe-inline';base-uri 'none'">
 <title>Двойная метка · Лаборатория импульсов</title>
 <style>*{box-sizing:border-box}body{background:#f6f2e9;color:#101a2e;font:17px/1.5 system-ui,sans-serif;margin:4vh auto 60px;max-width:980px;padding:0 3vw}
 a{color:#173fa9}li{list-style:none;display:flex;gap:20px;flex-wrap:wrap;border-top:1px solid #9c9ca4;padding:12px 0}li strong{margin-right:auto}ul{padding:0}
 ${content('.css')}</style></head><body>
 <a href="../index.html#P86">← Вернуться к книге 86</a><main><h1>Лаборатория импульсов</h1>
 <div id="lab"></div>
 <h2>Все девять откликов</h2>
 <p>Моно WAV, 48 кГц, 16 бит. Для каждого отклика доступны две длины с добавленной тишиной. Импортируйте эти файлы в блок свёртки. Не проигрывайте их как обычные записи.</p>
 <ul>${table.join('')}</ul></main>
 <script>${content('.js').replaceAll('</script', '<\\/script')}</script></body></html>`;
  add('impulses/index.html', Buffer.from(index));
}
