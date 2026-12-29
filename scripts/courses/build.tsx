import { strict as assert } from 'node:assert';
import { readFile, writeFile, stat, glob, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { renderToStaticMarkup } from 'react-dom/server';
import { doctorWav } from '../../server/school/doctor-audio';
import { doctorCases } from '../../server/school/doctor-data';
import { programArt } from '../../src/data/program-art';
import { skills } from '../../src/pathway/course';
import { files } from '../../server/workbook-files';
import { workById } from '../../server/press';
import { readerPages } from '../../server/press/pagination';
import { programFor } from '../../server/school/programs';
import { demos } from '../../server/school/demos';
import { movie, rate } from '../../server/school/study-movie';
import { leftFiles } from '../../src/school/orientation/editions';
import { sourcePDF } from '../pdfs/shelf';
import { academySets, type AcademySet } from '../../src/data/academy-sets';
import { lessons } from '../../src/data/lessons';
import { volumes, videoLessons } from '../../src/data/studies';
import { bookForProduct } from '../../src/data/catalog';
import { countAtlas } from '../../src/score/grips';
import { directory } from '../../src/school/atlas/directory';
import { chapterLinks } from '../../src/school/atlas/links';
import narration from '../../src/data/narration.json' with { type: 'json' };
import StudyPanel from '../../src/components/learn/StudyPanel';
import { type Kit, type Film, tools, videoFile } from './manifest';
import { bundles, destination } from './bundles';

const root = '.work/courses',
  args = process.argv.slice(2);
const selected = args.filter((x) => !x.startsWith('--'));
const plans = selected.length ? academySets.filter((p) => selected.includes(p.id)) : academySets;
if (!plans.length || selected.some((k) => !plans.some((p) => p.id === k)))
  throw Error('Проверьте коды программ');
const map = skills.map(({ source }) => {
  const l = lessons.find((x) => x.id === source);
  if (l) return { title: l.title, href: l.href };
  const [id, c] = source.split('.');
  const book = bookForProduct('p' + id.padStart(2, '0'))!;
  return { title: book.contents[+c - 1], href: '/read/' + book.slug + '/?chapter=' + c };
});
const totalChords = countAtlas().total;
const title = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
function html(name: string, body?: string) {
  const policy =
    "default-src 'none'; script-src 'self' file:; worker-src blob:; style-src 'self' file: 'unsafe-inline'; media-src 'self' file: blob: data:; font-src 'self' file: data:; img-src 'self' file: data: blob:; object-src 'none'; base-uri 'none'; form-action 'none'; connect-src 'none'";
  return (
    '<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="' +
    policy +
    '"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>' +
    title(name) +
    ' · Двойная метка</title><link rel="icon" href="mark.svg">' +
    (body
      ? '<link rel="stylesheet" href="studies.css"><script src="studies.js" defer></script>'
      : '<link rel="stylesheet" href="course.css"><script src="plan.js" defer></script><script src="course.js" defer></script>') +
    '</head><body id="top">' +
    (body ??
      '<div id="kit"><p>Открываем курс… Распакуйте всю папку, затем откройте index.html в браузере с поддержкой JavaScript.</p></div>') +
    '</body></html>'
  );
}
function materials(set: AcademySet): Kit {
  const plan = programFor(set.id);
  const ids = new Set(set.parts);
  // The complete offline shelf also includes the four level-based workbooks.
  if (set.id === 'all-set') for (const { id } of files) ids.add(id);
  const books = set.parts
    .filter((x) => /^p\d+$/.test(x))
    .map((id) => {
      const b = bookForProduct(id)!,
        work = workById(id)!,
        facts = b.facts!;
      const { duration, offsets, size } = narration.find((t) => t.id === id)!;
      const series = volumes.find((v) => v.id === id);
      assert.equal(facts.contents.length, offsets.length);
      return {
        ...facts,
        audioBytes: undefined,
        library: id === 'p100' ? directory.map((_, i) => chapterLinks(i + 1)) : undefined,
        voice: { duration, offsets, size },
        paper: readerPages(work),
        videoLessons:
          series &&
          Object.fromEntries(
            series.items.map(({ chapter, href, title, number }) => [chapter, { href, title, number }]),
          ),
      };
    });
  const notes = files.filter((f) => ids.has(f.id)).map((f) => ({ id: f.id, title: f.name }));
  const films: Film[] = videoLessons
    .filter((f) => ids.has(f.topic.id))
    .map((f) => ({ number: f.number, chapter: f.chapter, title: f.title, book: f.topic.id }));
  assert.equal(books.length + notes.length, ids.size);
  assert(books.length > 0 && plan.stages.every((s) => books.some((b) => b.id === s.id)));
  const art = programArt[set.id];
  return {
    map,
    art: { src: art.art.slice(1), tone: art.tone },
    books,
    notes,
    films,
    plan: { ...plan, id: set.id, title: set.title, level: set.level },
    description: set.description,
    lessons: lessons.filter((l) => ids.has(l.topic.id)),
    totalChords,
    chapters: books.reduce((n, b) => n + b.contents.length, 0),
    examples: books.reduce((n, b) => n + b.tracks!, 0),
    demos: Object.fromEntries(books.map((b) => [b.id, demos[b.id].chapter])),
  };
}
function intro(kit: Kit) {
  return [
    'Двойная метка · ' + kit.plan.title,
    '',
    'Распакуйте весь архив. Откройте index.html в обычном браузере. Сеть и сервер не нужны. В системном просмотре ZIP или в окне предпросмотра JavaScript может быть выключен.',
    '',
    'На главной странице собраны этапы, книги и тренажёры. Из каждого этапа можно перейти к чтению главы, озвучке, репетиции или простому объяснению. Откройте звук кнопкой плеера. При работе с микрофоном или записью можно выбрать свой файл. Ссылки с пометкой «онлайн» и источники в книгах требуют сети.',
    '',
    'Книг — ' +
      kit.books.length +
      '. Глав — ' +
      kit.chapters +
      '. Звуковых примеров — ' +
      kit.examples +
      '. Видео к книгам — ' +
      kit.books.length +
      '. Дополнительных видеоуроков — ' +
      kit.films.length +
      '. Базовых уроков — ' +
      kit.lessons.length +
      '.',
    'В «Книгах курса» найдите название или укажите точный адрес. Для первой главы введите ' +
      kit.books[0].id.toUpperCase() +
      ' гл. 1, для страницы 12 в PDF — ' +
      kit.books[0].id.toUpperCase() +
      ' с. 12.',
    'Откройте «Вид», чтобы изменить контраст, увеличить текст или выбрать леворукую гитару. В этом режиме ссылки на адаптированные книги и тетради открывают файлы left.pdf и left-print.pdf. Цифры в табулатурах читаются слева направо.',
    'Отдельные PDF, MP3 и видео к книгам лежат в папке media. Номер папки соответствует коду книги. Аудиопримеры собираются при воспроизведении из нот и локальных образцов.',
    'Для переноса отметок используйте «Перенести прогресс». Экспортируйте JSON до перемещения каталога или очистки браузера. Личные аудиодубли выгружаются отдельно в WAV. В некоторых браузерах локальное хранение данных файла ограничено.',
    '',
    'Эта копия предназначена для бесплатных занятий. Учебные материалы и код доступны по адресу https://github.com/DenisPopkov/double-marker . Источники иллюстраций и условия использования сторонних компонентов находятся в папке licenses и рядом с материалами.',
    '',
  ].join('\n');
}
async function prepare(set: AcademySet, shared: Map<string, string>) {
  const kit = materials(set);
  const dir = join(root, set.id),
    paths = new Map(shared);
  await mkdir(dir, { recursive: true });
  const add = (name: string, path: string) => {
    assert(!paths.has(name), name);
    paths.set(name, path);
  };
  async function text(file: string, data: string) {
    assert(/^[a-z0-9._-]+$/i.test(file));
    if (/\/Users\/|\/\.codex\/|192\.168\.\d+\./.test(data)) throw Error('Локальный путь в ' + file);
    const path = join(dir, file);
    await writeFile(path, '\uFEFF' + data);
    add(file, path);
  }
  add(kit.art.src, 'public/' + kit.art.src);
  await text('index.html', html(set.title));
  await text('README.txt', intro(kit));
  await text('plan.js', 'window.coursePack=' + JSON.stringify(kit) + ';');
  for (const [id, name] of Object.entries(tools)) await text(id + '.html', html(name));
  for (const l of kit.lessons) await text(l.id + '.html', html(l.title));
  for (const b of kit.books) {
    await text(b.id + '.html', html(b.title));
    const at = 'media/' + b.id + '/';
    add(at + 'book.pdf', sourcePDF(bookForProduct(b.id)!));
    add(at + 'print.pdf', 'private/paper/' + b.id + '-print.pdf');
    add(at + 'notebook.pdf', 'private/notebooks/' + b.id + '.pdf');
    add(at + 'demo.mp4', 'private/demos/' + b.id + '.mp4');
    add(at + 'speech.mp3', 'private/voice/' + b.id + '.mp3');
    assert.equal((await stat(paths.get(at + 'book.pdf')!)).size, b.bytes);
    assert.equal((await stat(paths.get(at + 'speech.mp3')!)).size, b.voice!.size);
  }
  for (const n of kit.notes) add('media/' + n.id + '/book.pdf', 'private/workbooks/' + n.id + '.pdf');
  for (const { id } of [...kit.books, ...kit.notes]) {
    const sizes = leftFiles(id) ?? [];
    for (const [index, size] of sizes.entries()) {
      const name = index === 0 ? 'left.pdf' : 'left-print.pdf';
      const path = 'private/left/' + id + '-' + name;
      assert.equal((await stat(path)).size, size, id + ' ' + name);
      add('media/' + id + '/' + name, path);
    }
  }
  for (const f of kit.films) {
    const l = videoLessons.find((x) => x.number === f.number)!;
    add(f.number + '.webp', 'public' + l.poster);
    add(f.number + '.mp4', 'private/studies/' + f.number + '.mp4');
    const body = renderToStaticMarkup(
      <>
        <header className="off-bar">
          <nav>
            <a href="index.html#lessons">← Программа</a>
            <span>Урок {l.number}</span>
            <button type="button" className="dm-view-english" data-dm-view="" aria-label="Вид и доступность">
              Вид
            </button>
            <button type="button" data-print-study="">
              Печать
            </button>
          </nav>
        </header>
        <main>
          <StudyPanel l={l} scene={movie(f.number)} rate={rate} offline />
          <nav className="off-nav">
            <a href={f.book + '.html?chapter=' + f.chapter}>В книгу · глава {f.chapter}</a>
            <a href="index.html#lessons">Все уроки</a>
          </nav>
        </main>
      </>,
    );
    await text(videoFile(f.number), html(l.title, body));
  }
  for (const [file, path] of paths) {
    assert((await stat(path)).isFile(), path);
    if (!file.endsWith('.html')) continue;
    const content = await readFile(path, 'utf8');
    for (const [, url] of content.matchAll(/ (?:href|src|poster)="([^"]+)"/g)) {
      if (!url.startsWith('#')) assert(paths.has(url.split(/[?#]/)[0]), file + ' · ' + url);
    }
  }
  const summary = {
    id: set.id,
    title: set.title,
    books: kit.books.length,
    chapters: kit.chapters,
    clips: kit.examples,
    videos: kit.films.length + kit.books.length,
    lessons: kit.lessons.length + kit.films.length,
    tools: Object.keys(tools).length,
  };
  const settings = join(dir, 'files.json');
  await writeFile(settings, JSON.stringify({ summary, files: Object.fromEntries(paths) }));
  console.log(set.id, paths.size, 'файлов ·', kit.chapters, 'глав ·', kit.examples, 'примеров');
  if (!args.includes('--index-only')) {
    const packed = spawnSync(
      'python3',
      ['scripts/courses/pack.py', settings, ...(args.includes('--preview') ? ['--preview'] : [])],
      { stdio: 'inherit' },
    );
    assert.equal(packed.status, 0);
  }
}
if (!args.includes('--reuse')) await bundles();
const shared = new Map<string, string>();
for (const file of ['course.css', 'course.js', 'library.js', 'multitrack.js', 'studies.css', 'studies.js'])
  shared.set(file, join(destination, file));
for (const dir of ['assets/field', 'assets/hands-study', 'films', 'licenses', 'fonts'])
  for await (const item of glob(dir + '/*', { cwd: 'public' })) shared.set(item, 'public/' + item);
for (const path of ['mark.svg', 'record-pcm.js']) shared.set(path, 'public/' + path);
const css = await readFile(join(destination, 'course.css'), 'utf8');
for (const [, path] of css.matchAll(/url\((?:["']?)((?:fonts|assets)\/[\w./-]+)(?:["']?)\)/g))
  shared.set(path, 'public/' + path);
for (const id of ['p45', 'p46']) shared.set('media/' + id + '/tracks.zip', 'private/tracks/' + id + '.zip');
for (const item of doctorCases)
  if (item.audio) {
    for (const side of ['a', 'b']) {
      const name = 'api/school/doctor/' + item.id + '/' + side + '.wav';
      const dir = join(destination, 'api/school/doctor/' + item.id);
      await mkdir(dir, { recursive: true });
      await writeFile(join(destination, name), doctorWav(item.audio, side === 'a' ? 0 : 1));
      shared.set(name, join(destination, name));
    }
  }
shared.set('licenses/CC0.txt', 'server/press/instruments/CC0.txt');
for (const name of ['hands', 'sound', 'voice'])
  shared.set('licenses/' + name + '.md', 'docs/academy/' + name + '.md');
for (const name of ['react', 'react-dom', 'pdf-lib', 'zod'])
  shared.set(
    'licenses/' + name + '.txt',
    'node_modules/' + name + '/LICENSE' + (name === 'pdf-lib' ? '.md' : ''),
  );
for (const file of ['course.js', 'library.js', 'multitrack.js', 'studies.js']) {
  const content = await readFile(join(destination, file), 'utf8');
  assert(
    !/\/Users\/|\/\.codex\/|192\.168\.\d+\.|localhost:\d{4}|gh[pousr]_[a-zA-Z0-9]{36}/.test(content),
    file,
  );
}
console.log(
  'Сборка',
  createHash('sha256')
    .update(await readFile(join(destination, 'course.js')))
    .digest('hex')
    .slice(0, 16),
);
for (const p of plans) await prepare(p, shared);
