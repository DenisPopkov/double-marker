import { strict as assert } from 'node:assert';
import { readFile, rename, rm, writeFile, mkdir } from 'node:fs/promises';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ReactNode } from 'react';
import { build } from 'esbuild';
import { zipSync, unzipSync, strToU8, strFromU8, type Zippable } from 'fflate';
import { videoLessons, volumes, sections } from '../../src/data/studies';
import { duration, levels } from '../../src/data/topics';
import { movie, rate } from '../../server/school/study-movie';
import { sourcesFor } from '../../server/press/series/sources';
import StudyPanel from '../../src/components/learn/StudyPanel';

const archive = 'private/DoubleMarker-Studies.zip';
const files: Record<string, Uint8Array> = {};
function html(label: string, body: ReactNode, home = false) {
  const content = (
    <html lang="ru">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{label + ' · Двойная метка'}</title>
        <link rel="stylesheet" href="studies.css" />
        <script defer src="studies.js"></script>
      </head>
      <body>
        <header className="off-bar">
          <nav>
            <a href="index.html">{home ? '● ●  ДВОЙНАЯ МЕТКА' : '← Все видеоуроки'}</a>
            <span>{home ? 'Гитарная школа без интернета' : label}</span>
            {!home && (
              <button type="button" data-print-study="">
                Печать
              </button>
            )}
          </nav>
        </header>
        <main>{body}</main>
      </body>
    </html>
  );
  return strToU8('<!doctype html>' + renderToStaticMarkup(content));
}
const dir = 'src/data/studies/';
files['studies.css'] = strToU8(
  (
    await Promise.all(
      ['src/styles/tokens.css', dir + 'disk.css', dir + 'player.css'].map((f) => readFile(f, 'utf8')),
    )
  ).join('\n'),
);
files['studies.js'] = (
  await build({
    entryPoints: [dir + 'disk.ts'],
    write: false,
    platform: 'browser',
    bundle: true,
    format: 'iife',
    minify: true,
    target: 'es2022',
  })
).outputFiles[0].contents;
for (const font of ['golos', 'oswald', 'plex-mono'])
  for (const ext of ['.woff2', '-LICENSE.txt'])
    files[font + ext] = await readFile('public/fonts/' + font + ext);
files['index.html'] = html(
  'Практические уроки',
  <>
    <div className="off-head">
      <h1>{videoLessons.length} видеоуроков</h1>
      <p>
        Слушайте, играйте по табулатуре и проверяйте ответы. Перед началом распакуйте весь архив в одну папку.
        Интернет потребуется только для ссылок на источники.
      </p>
      <div className="off-filters">
        <input type="search" id="term" placeholder="Тема, книга или номер урока" aria-label="Найти урок" />
        <select id="area" aria-label="Серия">
          <option value="">Все серии</option>
          {sections.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title}
            </option>
          ))}
        </select>
        <select id="level" aria-label="Уровень">
          <option value="">Все уровни</option>
          {levels.map((s, i) => (
            <option key={s} value={i}>
              {s}
            </option>
          ))}
        </select>
        <button type="button" id="reset">
          Сбросить
        </button>
      </div>
      <output id="matches" aria-live="polite"></output>
    </div>
    {volumes.map((v) => (
      <section key={v.id} className="off-group" data-area={v.family}>
        <h2>
          {v.book.id} · {v.book.title}
        </h2>
        <ul>
          {v.items.map((l) => (
            <li key={l.number} data-level={l.level} data-terms={l.lead + ' ' + l.topic.tags}>
              <a href={l.number + '.html'}>
                <span className="num">{l.number}</span>
                <b>{l.title}</b>
                <small>
                  {levels[l.level]} · {duration(l.minutes)}
                </small>
              </a>
            </li>
          ))}
        </ul>
      </section>
    ))}
  </>,
  true,
);
for (const [i, l] of videoLessons.entries()) {
  const n = l.number;
  const b = volumes[Math.floor(i / 8)].book;
  const prev = videoLessons[i - 1],
    next = videoLessons[i + 1];
  const sources = sourcesFor(b.id, l.chapter) ?? [];
  files[n + '.mp4'] = await readFile('private/studies/' + n + '.mp4');
  files[n + '.webp'] = await readFile('public' + l.poster);
  files[n + '.html'] = html(
    'Урок ' + n + ' · ' + l.title,
    <>
      <StudyPanel l={l} scene={movie(n)} rate={rate} offline />
      <p className="off-info">
        <b>
          {b.id} · {b.title}
        </b>{' '}
        · Глава {l.chapter}
      </p>
      {sources.length > 0 && (
        <details>
          <summary>Источники к книге · онлайн</summary>
          <ul>
            {sources.map(([name, url]) => (
              <li key={url}>
                <a href={url} rel="noreferrer" target="_blank">
                  {name} ↗
                </a>
              </li>
            ))}
          </ul>
        </details>
      )}
      <nav className="off-nav">
        {prev && <a href={prev.number + '.html'}>← {prev.title}</a>}
        <a href="index.html">Оглавление</a>
        {next && <a href={next.number + '.html'}>{next.title} →</a>}
      </nav>
    </>,
  );
}
files['README.txt'] = strToU8(
  'Двойная метка · Практика по книгам\n\nРаспакуйте все файлы. Откройте index.html в браузере. Уроки, замедление и повтор, ноты и самопроверка работают без подключения к сети. Внешние источники требуют доступа в интернет. При ограничениях браузера откройте MP4 отдельно, а для самопроверки разверните ответ под заданием. На некоторых устройствах отметка о прохождении хранится только в этом файле и в текущем браузере.\n',
);
function check(data: Uint8Array) {
  const extracted = unzipSync(data);
  assert.deepEqual(Object.keys(extracted).sort(), Object.keys(files).sort());
  for (const [path, expected] of Object.entries(files)) {
    assert(Buffer.from(extracted[path]).equals(expected), path);
    if (!path.endsWith('.html')) continue;
    const doc = strFromU8(extracted[path]);
    for (const [, key, url] of doc.matchAll(/ (src|poster|href)="([^"]*)"/g)) {
      if (key === 'href' && /^(https:\/\/|#)/.test(url)) continue;
      assert(Object.hasOwn(extracted, url), path + ' ' + url);
    }
  }
  console.log(
    'Автономный практикум ·',
    videoLessons.length,
    'уроков,',
    Object.keys(extracted).length,
    'файлов,',
    data.length,
    'байт',
  );
}
if (process.argv.includes('--verify')) check(await readFile(archive));
else {
  const input: Zippable = {};
  for (const [name, b] of Object.entries(files))
    input[name] = /\.(mp4|webp|woff2)$/.test(name) ? [b, { level: 0 }] : b;
  const data = zipSync(input, { level: 5, mtime: new Date(2001, 0, 1) });
  const part = archive + '.' + process.pid + '.tmp';
  await mkdir('private', { recursive: true });
  try {
    await writeFile(part, data);
    check(await readFile(part));
    await rename(part, archive);
  } finally {
    await rm(part, { force: true });
  }
}
