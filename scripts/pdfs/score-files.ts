import { build } from 'esbuild';
import { allParts } from '../../src/school/orchestra/xml';
import { assemble, desks, players } from '../../src/school/orchestra/parts';
import { chamber, mix } from '../../src/school/orchestra/sound';
import { pcmWav } from '../../src/school/practice/recording';
import { assembleTakes, encode24, parts, takeFile, titles, memo } from '../../src/school/session/takes';
import type { Chart } from '../../src/score/model';

export async function scoreFiles(
  id: 'P89' | 'P91' | 'P96' | 'P97',
  score: Chart,
  add: (name: string, data: Uint8Array) => void,
  rows: Chart[] = [],
) {
  const panel = id === 'P89' ? 'Session' : id === 'P91' ? 'Orchestra' : id === 'P97' ? 'Pocket' : 'Reading';
  const component = id === 'P97' ? 'PocketBook' : panel;
  const directory = panel.toLowerCase() + '/';
  const links: string[] = [];
  const asset = (name: string, what: string, data: Uint8Array) => {
    add(directory + name, data);
    links.push('<a download href="' + name + '">' + what + ' ↓</a>');
  };
  if (id === 'P89') {
    const tracks = assembleTakes(score);
    for (const part of parts) asset(takeFile(part), part + ' · ' + titles[part], encode24(tracks[part]));
    asset('README.txt', 'Лист сессии', Buffer.from(memo));
  } else if (id === 'P91') {
    const lines = assemble(score);
    allParts(lines).forEach(([name, data], i) =>
      asset(name, i ? players[desks[i - 1]].name : 'Партитура', Buffer.from(data)),
    );
    asset('Tram.wav', 'Демонстрация WAV', new Uint8Array(await pcmWav(mix(chamber(lines))).arrayBuffer()));
  }
  const html = await build({
    stdin: {
      contents:
        'import {createRoot} from "react-dom/client"; import {' +
        component +
        '} from "./src/school/' +
        directory +
        panel +
        '"; createRoot(document.getElementById("panel")).render(<' +
        component +
        (id === 'P97'
          ? ' rows={' + JSON.stringify(rows) + '} cycle={' + JSON.stringify(score) + '}'
          : id === 'P96'
            ? ' chapter={1}'
            : ' chapter={18} score={' + JSON.stringify(score) + '}') +
        '/>);',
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
    outfile: 'study.js',
  });
  const content = (ext: string) => html.outputFiles.find((f) => f.path.endsWith(ext))!.text;
  const title =
    id === 'P89'
      ? 'Учебная сессия'
      : id === 'P91'
        ? 'Партитура для секстета'
        : id === 'P97'
          ? 'Микшер ритм-секции'
          : 'Чтение с листа';
  const heading = id === 'P89' ? 'Дорожки WAV · 48 кГц, 24 бита' : 'Партии MusicXML и запись';
  const index = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'unsafe-inline';style-src 'unsafe-inline';base-uri 'none'">
 <title>Двойная метка · ${title}</title><style>
 *{box-sizing:border-box}body{margin:28px auto 45px;max-width:1040px;padding:0 3vw;font:17px/1.5 system-ui,sans-serif;color:#142234;background:#f8f5eb}a{color:#163ea9}
 nav{display:flex;gap:8px;flex-wrap:wrap}nav a{display:inline-block;color:#132c56;text-decoration:none;background:#fff;border:1px solid #76869a;border-radius:6px;padding:12px}nav a:hover{background:#ffda54}
 ${content('.css')}</style></head><body>
 <a href="../index.html#${id}">← К книге ${id.slice(1)}</a>
 <main><h1>${title}</h1><p>${id === 'P96' ? 'Нотные упражнения с метрономом.' : id === 'P97' ? '20 упражнений и итоговый этюд.' : 'Главы 18–20.'} Все звуки и ноты доступны без сети.</p><div id="panel"></div>
 ${links.length ? '<h2>' + heading + '</h2><nav>' + links.join('') + '</nav>' : ''}</main>
 <script>${content('.js').replaceAll('</script', '<\\/script')}</script></body></html>`;
  add(directory + 'index.html', Buffer.from(index));
}
