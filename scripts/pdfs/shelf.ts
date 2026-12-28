import type { LibraryPart } from '../../src/lib/volumes';
import { readFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { workById } from '../../server/press';
import { readerPages } from '../../server/press/pagination';
import { atlasDirectory } from '../../server/press/books/atlas';
import { roots } from '../../server/press/books/voicing';
import { simplify } from '../../src/academy/chord-symbol';
import type { VolumeIndex } from './shelf-locator';
import { editions, sku, type Book } from '../../src/data/catalog';
import { coverFor, fileSize } from '../../src/data/presentation';
import { groupFor, levelText } from '../../src/data/shelf';
import { inStart } from '../../src/academy/model';
import { words } from '../../server/press/books/author';
import first from '../../server/press/first-editions.json' with { type: 'json' };
import baseline from '../../docs/academy/baseline-pages.json' with { type: 'json' };

export const previous: Record<string, { pages: number }> = { p01: { pages: 9 }, p02: { pages: 8 }, ...first };
const escape = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const pad = (n: number) => String(n).padStart(2, '0');
export const sourcePDF = (b: Book) =>
  inStart(b.id) ? 'public/samples/' + b.id + '.pdf' : 'private/editions/' + sku(b) + '.pdf';
export const packedPDF = (b: Book) => 'books/' + b.id + '-' + b.slug + '.pdf';
type Mode = 'local' | 'books' | 'complete';
const bytes = new Map<string, Buffer>();
async function cached(file: string) {
  if (!bytes.has(file)) bytes.set(file, await readFile(file));
  return bytes.get(file)!;
}
export async function sheetFonts() {
  const assets = (
    await Promise.all(
      ['golos', 'oswald'].map(async (font) => {
        const f = await cached('public/fonts/' + font + '.woff2');
        return `@font-face{font-family:${font};font-weight:400 900;src:url(data:font/woff2;base64,${f.toString('base64')}) format('woff2');font-display:swap}`;
      }),
    )
  ).join('');
  const licenses = (
    await Promise.all(
      ['golos', 'oswald'].map(async (font) =>
        escape((await cached('public/fonts/' + font + '-LICENSE.txt')).toString()),
      ),
    )
  ).join('\n\n');
  return { assets, licenses };
}
export function volumeIndex() {
  const chords: NonNullable<VolumeIndex['chords']> = Object.create(null);
  for (const f of atlasDirectory) {
    const entry = (chords[simplify(f.symbol)] ??= { page: f.page, bass: [] });
    if (entry.page !== f.page || entry.bass.length !== f.item) throw Error('Порядок аппликатур · ' + f.symbol);
    entry.bass.push(simplify(roots[f.bass % 12]));
  }
  const index: VolumeIndex[] = editions.map((b) => ({
    id: sku(b),
    contents: b.facts!.contents,
    starts: b.facts!.starts,
    paper: readerPages(workById(sku(b))!),
    ...(b.id === 'P20' ? { chords } : {}),
  }));
  return index;
}
async function finder() {
  const code = await build({
    entryPoints: ['scripts/pdfs/shelf-client.ts'],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: 'es2020',
    minify: true,
    write: false,
  });
  const css = await readFile('scripts/pdfs/shelf-finder.css', 'utf8');
  const index = volumeIndex();
  return { css, script: code.outputFiles[0].text, index: JSON.stringify(index).replaceAll('<', '\\u003c') };
}
let prepared: ReturnType<typeof finder> | undefined;
export async function shelf(mode: Mode, part?: LibraryPart) {
  const directory = await (prepared ??= finder());
  const local = mode === 'local',
    sound = mode !== 'books';
  const pages = editions.reduce((a, b) => a + b.pages, 0);
  const sum = (k: 'sheets' | 'tracks' | 'tasks') => editions.reduce((s, b) => s + b.facts![k]!, 0);
  const chapters = editions.reduce((s, b) => s + b.contents.length, 0);
  const sections = [
    'Основы звука и занятий',
    'Техника игры',
    'Музыкальные стили',
    'Оборудование',
    'Профессия и справочники',
  ];
  const section = (id: string) => {
    const n = Number(id.slice(1));
    return n < 49
      ? ''
      : n < 59
        ? sections[0]
        : n < 69
          ? sections[1]
          : n < 79
            ? sections[2]
            : n < 89
              ? sections[3]
              : sections[4];
  };
  const original = new Set(editions.map(sku).filter((id) => Object.hasOwn(baseline, id)));
  const title = 'Полное собрание' + (part ? ' · Аудио ' + part.range : '');
  const soundCount = editions.reduce((n, b) => n + (!part || part.includes(b.id) ? b.facts!.tracks! : 0), 0);
  const { assets, licenses } = await sheetFonts();
  const cards = await Promise.all(
    editions.map(async (b) => {
      const f = b.facts!,
        id = sku(b),
        art = coverFor(b);
      const cover = (await cached('public' + art.image)).toString('base64');
      const pdf = local
        ? sourcePDF(b)
            .replace(/^private\//, '')
            .replace(/^public\//, '../public/')
        : packedPDF(b);
      const paper = local ? 'paper/' + id + '-print.pdf' : packedPDF(b).replace('books/', 'paper/');
      const audio = local ? 'audio/' + id + '.zip' : 'audio/' + b.id + '/index.html';
      const resource = local ? id : b.id;
      const series = original.has(id) ? 'first' : 'new';
      const revision = (series === 'first' ? 'Первая серия' : 'Вторая серия') + ' · Редакция ' + f.revision;
      const level = levelText(b.level);
      return `<article style="--ink:${art.colour}" id="${b.id}" data-ed="${f.revision}" data-series="${series}" data-section="${section(id)}" data-intro="${Number(inStart(id))}" data-search="${escape([b.topic, b.level, b.format, f.series, f.tool, ...b.keywords].join(' '))}">
     <a href="${pdf}" class="picture" aria-label="${escape(b.title)} · PDF"><span>${b.id}</span><img width="250" height="220" src="data:image/webp;base64,${cover}" alt=""><small>${escape(groupFor(b))}</small></a>
     <div class="copy">
      <div class="meta"><span>${revision}</span><span>${b.level}</span></div>
      <h2><a href="${pdf}">${escape(b.title)}</a></h2>
      <section class="matches" aria-label="Страницы книги ${b.id}" hidden></section>
      <p>${escape(f.goal)}</p>
      <div class="meta nums"><strong>${local && previous[id] ? previous[id].pages + ' → ' : ''}${b.pages} стр.</strong><span>${words(f.contents.length, 'глава', 'главы', 'глав')}</span></div>
      <div class="buttons"><a class="read" href="${pdf}">PDF <span>${fileSize(f.bytes)}</span> ↗</a>
      ${sound ? `<a class="paper" href="${paper}">Для печати ↗</a>` : ''}
      ${sound && (!part || part.includes(b.id)) ? `<a class="listen" href="${audio}">${local ? 'Аудио ZIP' : 'Слушать'} <span>${local ? fileSize(f.audioBytes!) : f.tracks + ' WAV'}</span> ↗</a>` : part ? `<span>Аудио в томе ${part.name === 'A' ? 'B' : 'A'}</span>` : ''}
      ${sound ? `<a href="notebooks/${resource}.pdf">Тетрадь ↗</a><a href="demos/${resource}.mp4">Видео ↗</a>` : ''}
      ${mode === 'complete' && id === 'p86' ? '<a href="impulses/index.html">Лаборатория IR ↗</a>' : ''}
      ${mode === 'complete' && id === 'p97' ? '<a href="pocket/index.html">Ритм-секция ↗</a>' : ''}
      ${mode === 'complete' && id === 'p96' ? '<a href="reading/index.html">Пюпитр с метрономом ↗</a>' : ''}
      ${mode === 'complete' && id === 'p91' ? '<a href="orchestra/index.html">Камерный ансамбль ↗</a><a href="orchestra/Tram-score.musicxml" download>Партитура MusicXML ↓</a>' : ''}
      ${mode === 'complete' && id === 'p89' ? '<a href="session/index.html">Учебная сессия ↗</a><a href="session/Rain_T01_v01_DI.wav">Чистая гитара ↗</a><a href="session/Rain_T01_v01_AMP.wav">С усилителем ↗</a><a href="session/Rain_T01_v01_BED.wav">Сопровождение ↗</a><a href="session/Rain_T01_v01_REF.wav">Микс ↗</a>' : ''}
      ${mode === 'complete' && id === 'p78' ? '<a href="film/signal.mp4">Немая сцена ↗</a><a href="film/theme.wav">Тема ↗</a><a href="film/bed.wav">Опора ↗</a><a href="film/mix.wav">Дуэт ↗</a>' : ''}
      ${sound && ['p45', 'p46'].includes(id) ? `<a href="tracks/${resource}${local ? '.zip' : '/index.html'}">Дорожки ${local ? 'ZIP' : 'WAV'} ↗</a>` : ''}
      </div>
      <details>
      <summary>Оглавление и практика</summary>
      <p><b>${escape(level)}.</b> ${escape(f.requires)}</p>
      <p>${words(f.sheets!, 'практический лист', 'практических листа', 'практических листов')}, ${words(f.tasks, 'вопрос', 'вопроса', 'вопросов')} с разбором${sound && (!part || part.includes(b.id)) ? ', ' + words(f.tracks!, 'запись', 'записи', 'записей') : ''}.</p>
      <ol>${f.contents.map((t, i) => `<li><a href="${pdf}#page=${f.starts![i]}"><i>${pad(i + 1)}</i><span>${escape(t)}</span><b>${pad(f.starts![i])}</b></a></li>`).join('')}</ol></details>
     </div></article>`;
    }),
  );
  return String.raw`<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <meta http-equiv="Content-Security-Policy" content="default-src 'none';font-src data:;img-src data:;script-src 'unsafe-inline';style-src 'unsafe-inline';base-uri 'none'">
 <title>Двойная метка · ${title}</title>
 <style>${assets}
 *{box-sizing:border-box}body{background:#f4f0e4;color:#171717;margin:0;font:16px/1.48 golos,system-ui,sans-serif;--rule:#bebbae;--red:#ff6534}
 header{background:#171717;color:#f9f4e6}header>div,main,footer{width:min(1480px,91%);margin:auto}
 .brand,.meta,.category,.picture small,.picture>span,.figures,.tags,summary{font-weight:600}a{color:inherit}button,input{font:inherit}a:focus-visible,button:focus-visible,input:focus-visible,summary:focus-visible{outline:3px solid #3164ed;outline-offset:3px}
 .brand{display:flex;align-items:center;justify-content:space-between;gap:24px;padding:20px 0 16px;border-bottom:1px solid #625f56;font-family:oswald,Arial,sans-serif;text-transform:uppercase;letter-spacing:.025em;font-size:22px}.brand span:first-child::before{content:'';display:inline-block;width:10px;height:10px;border-radius:50%;background:var(--red);box-shadow:14px 0 var(--red);margin:0 24px 4px 0}.brand small{font:500 14px/1.3 golos,Arial;text-transform:none;text-align:right}
 .lead{padding:36px 0 42px;display:flex;align-items:center;justify-content:space-between;gap:42px}
 .category{font:600 14px/1.45 ui-monospace,Menlo,monospace;text-transform:uppercase;letter-spacing:.08em;color:var(--red);margin:0 0 12px}
 h1,h2{font-family:oswald,Arial,sans-serif;margin:0;letter-spacing:-.025em;line-height:1.07}
 h1{font-size:clamp(48px,5vw,82px);text-transform:uppercase}h1 span{color:#ffdb17}
 .figures{display:flex;gap:clamp(18px,3vw,52px);font-size:15px;min-width:fit-content;line-height:1.35}
 .figures b{font:600 38px/1.3 oswald,Arial,sans-serif;letter-spacing:-.02em;display:block}
 nav{display:flex;gap:12px;justify-content:space-between;align-items:center;flex-wrap:wrap;padding:26px 0 18px}
 .tags{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
 button,input{appearance:none;background:transparent;color:inherit;min-height:44px;border:1px solid #77766d;border-radius:6px;padding:7px 14px}button,summary{cursor:pointer}button:hover{background:#ebe4d0}button[aria-pressed=true]{color:#fff;background:#171717;border-color:#171717}
 input{width:min(400px,100%);background:#fffdf7}
 .line{border-bottom:1px solid var(--rule);margin:0 0 22px;padding:0 0 16px;display:flex;justify-content:space-between;align-items:baseline;gap:16px;color:#54534c;font-size:14px}
 [role=status]{font-weight:600;color:#1d1c1a;white-space:nowrap}
 #shelf{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:start;gap:22px}
 article{display:grid;grid-template-columns:30% minmax(0,1fr);border:1px solid var(--rule);background:#fffdf7;border-radius:12px;overflow:hidden}
 [hidden]{display:none!important}.picture{display:flex;flex-direction:column;align-items:flex-start;justify-content:space-between;background:var(--ink);text-decoration:none;padding:18px;position:relative;max-height:490px;min-height:300px}
 .picture img{width:100%;height:auto;max-height:195px;align-self:center;object-fit:contain;mix-blend-mode:multiply;margin:16px 0;transition:transform .2s}
 .picture>span,.picture small{font:600 16px/1.25 ui-monospace,monospace;letter-spacing:.03em;background:#141414;color:#fffcf4;padding:4px 8px}
 .picture small{font:500 13px/1.25 golos,sans-serif;letter-spacing:0;padding:4px 7px}
 .copy{display:flex;flex-direction:column;padding:clamp(16px,1.7vw,28px);min-width:0}
 .meta{display:flex;justify-content:space-between;flex-wrap:wrap;gap:4px 15px;color:#6a5945;font-size:13px}
 h2{font-size:clamp(25px,2.15vw,36px);line-height:1.16;margin:11px 0 0;text-wrap:balance}
 h2 a{text-decoration:none}h2 a:hover,ol a:hover span{color:#a4310c;text-decoration:underline}
 .copy p{font-size:15px;margin:13px 0 18px}.copy .nums{margin-top:auto;justify-content:flex-start;color:#171717;font-size:14px}.nums strong{font-weight:700}
 .buttons{display:flex;gap:8px;flex-wrap:wrap;margin:14px 0 12px}
 .buttons a{display:inline-flex;align-items:center;gap:7px;text-decoration:none;border:1px solid #242424;min-height:44px;border-radius:5px;padding:5px 11px;font-size:15px;font-weight:600}
 .buttons a span{font-size:13px;font-weight:400}.buttons .paper{font-size:14px}.buttons{column-gap:7px}.buttons a{gap:5px;padding-inline:9px}
 .buttons .read{background:var(--red);border-color:var(--red)}
 .buttons a:hover{background:#151515;border-color:#151515;color:#fff}.buttons a:active{transform:translateY(1px)}
 summary{font-size:14px;min-height:32px;padding-top:5px;color:#17409c}details[open] summary{border-bottom:1px solid var(--rule);padding-bottom:10px}
 ol{list-style:none;padding:0;margin:0}li a{display:grid;grid-template-columns:1.5em 1fr auto;align-items:baseline;gap:6px;padding:7px 0;border-top:1px solid #dcdbd4;text-decoration:none;font-size:14px}
 li i,li b{font-style:normal;font-variant-numeric:tabular-nums;color:#644b32}
 #empty{min-height:20vh;font-size:18px}footer{margin:28px auto 0;padding:22px 0 42px;border-top:2px solid #222;display:flex;align-items:start;justify-content:space-between;gap:18px;font-size:14px}footer details{max-width:70%}pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px}
 @media(max-width:1170px){#shelf{grid-template-columns:1fr}.picture{align-self:stretch}article{grid-template-columns:minmax(170px,26%) minmax(0,1fr)}.lead{flex-wrap:wrap;gap:24px}input{width:min(100%,350px)}.figures{gap:28px}.copy{padding:22px}.figures b{font-size:32px}}
 @media(max-width:720px){.brand{font-size:18px;gap:10px}.brand small{font-size:12px;max-width:42%}.brand span:first-child::before{width:7px;height:7px;box-shadow:10px 0 var(--red);margin-right:16px}.category{font-size:12px}header>div,footer,main{width:91%}.lead{padding:23px 0 26px;gap:14px}h1{font-size:clamp(38px,10vw,54px)}.figures{width:100%;min-width:0;display:grid;grid-template-columns:repeat(3,1fr);gap:8px;font-size:13px}.figures b{font-size:26px}.tags{gap:6px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));width:100%}button{font-size:14px;padding:5px 10px;min-height:40px}nav{padding:16px 0 10px}input{width:100%}.line{font-size:13px;flex-wrap:wrap;gap:5px}.picture{padding:14px 16px;min-height:0;height:125px;justify-content:start;gap:10px}.picture img{position:absolute;right:20px;top:5px;width:40%;height:115px;margin:0}.picture small{max-width:52%}article{grid-template-columns:1fr}.copy{padding:17px}.buttons a{font-size:14px;gap:6px;padding-inline:9px}.buttons a span{font-size:12px}.copy p{margin:12px 0}.buttons{margin-bottom:8px}h2{margin-top:7px}.meta{font-size:13px}}
 @media(prefers-reduced-motion:no-preference){.picture:hover img{transform:scale(1.05)}}
 @media print{header{color:#111;background:#fff}nav,footer,.buttons,.line,summary{display:none}#shelf{display:block}.picture img{height:90px}.picture{min-height:0;justify-content:start;gap:3px}.copy,.picture{padding:10px}article{break-inside:avoid;margin-bottom:10px;grid-template-columns:25% 1fr}h2{font-size:22px}.lead{padding:15px 0}}
 ${sound ? '.extras{display:flex;align-items:baseline;justify-content:space-between;gap:4px 22px;flex-wrap:wrap;border-bottom:1px solid #b1aea2;padding:10px 0}.extras a{font-size:16px;font-weight:600;display:inline-block;text-decoration:none;color:#17409c;padding:5px 0}.extras a:hover{text-decoration:underline;text-underline-offset:4px}@media print{.extras{display:none}}' : ''}
 ${directory.css}
 </style></head><body>
 <header id="top"><div><div class="brand"><span>Двойная метка</span><small>${local ? 'Локальная библиотека' : sound ? 'Книги, практика, аудио и видео' : 'Коллекция PDF'}</small></div>
 <div class="lead"><div><p class="category">${part ? 'Том ' + part.name + ' · Аудио ' + part.range : 'Гитара · от первых нот до аранжировки'}</p><h1>Полное <span>собрание</span></h1></div>
 <div class="figures"><span><b>${pages.toLocaleString('ru-RU')}</b>страниц</span><span><b>${chapters}</b>глав</span><span><b>${sound ? soundCount.toLocaleString('ru-RU') : sum('sheets')}</b>${sound ? 'записей' : 'листов практики'}</span></div></div>
 </div></header><main>
 ${local ? '<div class="extras"><a href="workbooks.html" class="notebooks">Рабочие тетради · 100 уроков ↗</a><a href="practice.html">С чего начать занятие ↗</a></div>' : sound ? '<div class="extras"><a href="lessons/index.html" class="notebooks">Рабочие тетради · 100 уроков ↗</a><a href="practice.pdf">С чего начать занятие ↗</a></div>' : ''}
 <nav aria-label="Поиск по книгам" hidden>
 <div class="tags">${[
   ['all', 'Все ' + editions.length],
   ['intro', 'Старт'],
   ['first', 'Первая серия · ' + original.size],
   ['new', 'Вторая серия · ' + (editions.length - original.size)],
   ...sections.flatMap((tag) => {
     const count = editions.filter((b) => section(b.id) === tag).length;
     return count ? [[tag, tag + ' · ' + count]] : [];
   }),
   ['1', 'Редакция 1 · ' + editions.filter((b) => b.facts!.revision === 1).length],
   ['2', 'Редакция 2 · ' + editions.filter((b) => b.facts!.revision === 2).length],
   ['3', 'Редакция 3 · ' + editions.filter((b) => b.facts!.revision === 3).length],
 ]
   .map(
     ([key, text]) =>
       `<button type="button" data-filter="${key}" aria-pressed="${key === 'all'}">${text}</button>`,
   )
   .join('')}</div>
 <div class="lookup">
 <input type="search" id="find-book" enterkeyhint="search" maxlength="160" placeholder="Тема, страница или код WAV" aria-label="Найти тему, главу, страницу или код WAV">
 <div class="example-row"><button type="button" data-example="P04 стр. 25">P04 стр. 25</button><button type="button" data-example="P20 14-B06">P20 14-B06</button><button type="button" data-example="P21 день 30">P21 день 30</button></div>
 </div></nav>
 <noscript><p>Выберите книгу и раскройте оглавление. Для поиска по страницам включите JavaScript.</p></noscript>
 <div class="line"><span role="status">Показано ${editions.length} из ${editions.length}</span><span>${local ? 'Слева от стрелки — прежний объём. Для занятий без сети распакуйте ZIP и откройте index.html.' : part ? 'В каждом томе есть все книги. В этом томе есть записи ' + part.range + '.' : sound ? 'Нажмите на название листа, чтобы открыть PDF. Код записи ведёт в плеер.' : 'Выберите книгу или нажмите на название главы в оглавлении. Номер справа указывает страницу в PDF.'}</span></div>
 <section id="shelf" aria-label="Все книги">${cards.join('')}</section>
 <p id="empty" hidden>Попробуйте другое слово или <button type="button">сбросьте фильтры</button></p>
 </main><footer><details><summary>Лицензии шрифтов</summary><pre>${licenses}</pre></details><a href="#top">К началу ↑</a></footer>
 <script type="application/json" id="volume-index">${directory.index}</script>
 <script>${directory.script}
 </script></body></html>`;
}
