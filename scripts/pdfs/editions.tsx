import { packedPDFBytes } from './compact';
import { leftEdition } from './left';
import { PrintedSide } from '../../src/school/orientation/useLeft';
import { byTerm, byBook, code } from '../../src/school/atlas/directory';
import { chapterLinks } from '../../src/school/atlas/links';
import React, { type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { mkdir, readFile, writeFile, rm, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import sharp from 'sharp';
import { format, resolveConfig } from 'prettier';
import { bookById, type BookId, type Book } from '../../src/data/catalog';
import { coverFor } from '../../src/data/presentation';
import { works } from '../../server/press';
import { trial } from '../../server/press/samples';
import { rev, paginate, starts, audioIndex, offset, type Page } from '../../server/press/pagination';
import { workbookCover } from './workbook-cover';
import { writeAudio } from './audio';
import { checkBook } from './manuscripts';
import { words } from '../../server/press/books/author';
import { type Work } from '../../server/press/kit';
import { Plate } from '../../src/academy/Figure';
import { inStart, type BookDetails } from '../../src/academy/model';
import { packs, workbookPages, type Pack } from '../../src/data/packs';
import { levels } from '../../src/data/topics';
const pad = (n: number) => String(n).padStart(2, '0');
const data = (name: string) => 'data:image/webp;base64,' + images.get(name);
const images = new Map<string, string>();
const css =
  (await readFile('src/academy/figure.css', 'utf8')) + (await readFile('scripts/pdfs/editions.css', 'utf8'));
const fonts = (
  await Promise.all(
    [
      ['golos', 'Golos'],
      ['oswald', 'Oswald'],
      ['plex-mono', 'Plex'],
    ].map(
      async ([name, family]) =>
        '@font-face{font-family:' +
        family +
        ';font-weight:400 900;src:url(data:font/woff2;base64,' +
        (await readFile('public/fonts/' + name + '.woff2')).toString('base64') +
        ') format("woff2")}',
    ),
  )
).join('');
function Print({
  book,
  work: w,
  sample = false,
  paper = false,
}: {
  book: Book;
  work: Work;
  sample?: boolean;
  paper?: boolean;
}) {
  const art = coverFor(book),
    pages = paginate(w),
    all = w.units.flatMap((u) => u.tasks),
    count = pages.length,
    first = (kind: Page['kind']) => pages.findIndex((p) => p.kind === kind) + 1,
    questionAt = (index: number) =>
      pages.findIndex((p) => p.kind === 'quiz' && p.index <= index && p.sub > index) + 1,
    checkAt = (index: number) =>
      pages.findIndex((p) => p.kind === 'keys' && p.index <= index && p.sub > index) + 1,
    anchor = (n: number, text: ReactNode = pad(n)) => <a href={'#p' + n}>{text}</a>,
    startsAt = starts(pages);
  const chapters = w.units.length;
  const style = {
    '--tint': art.colour,
    '--key': ['Ритм', 'Гармония', 'Группа'].includes(w.series) ? '#a32f10' : '#1d42a6',
  } as React.CSSProperties;
  const content = (n: number, children: ReactNode, extra = '') => (
    <article key={n} id={'p' + n} className={extra}>
      <header>
        <b>{leftOnly ? 'Двойная метка · для левшей' : 'Двойная метка'}</b>
        <span>
          {book.id} / {w.series} · {sample ? 'Фрагмент' : book.level}
        </span>
      </header>
      <div className="matter">{children}</div>
      <footer>
        <span>{book.title}</span>
        {!sample && n > 2 && anchor(2, 'К оглавлению')}
        <b>
          {pad(n)} / {pad(sample ? 2 : count)}
        </b>
      </footer>
    </article>
  );
  const common = (
    <>
      <div className="tag">
        {sample ? 'Пробный разворот' : book.format} · {chapters} гл. · {count} стр. ·{' '}
        {words(all.length, 'задание', 'задания', 'заданий')}
      </div>
      <h1>{book.title}</h1>
      <div className="cover-body">
        <div>
          <p className="lede">{w.question}</p>
          <p>{w.goal}</p>
          <h3>Что понадобится</h3>
          <p>{w.requires}</p>
        </div>
        <div className="stamp">
          {paper ? (
            <div className="colophon">
              <span>Имя</span>
              <span>Дата начала</span>
              <span>Моя цель</span>
            </div>
          ) : (
            <img src={data(art.image)} alt="" />
          )}
        </div>
      </div>
    </>
  );
  if (sample) {
    const trialPage = trial(w),
      u = w.units[0];
    return (
      <main className={paper ? 'press-book paper' : 'press-book'} style={style}>
        {content(
          1,
          <>
            {common}
            <h3>Внутри книги</h3>
            <div className="toc">
              {[...new Set([0, Math.floor(chapters / 3), Math.floor((2 * chapters) / 3), chapters - 1])].map(
                (i) => (
                  <div key={i}>
                    <b>{pad(i + 1)}</b>
                    {w.units[i].title}
                  </div>
                ),
              )}
            </div>
            <div className="block">
              <h3>Попробуйте на следующей странице</h3>
              <p>
                Одна самостоятельная задача. В полном издании есть занятия с гитарой, аудиопримеры и ответы с
                пояснениями.
              </p>
            </div>
          </>,
          'cover sample',
        )}
        {content(
          2,
          <>
            <div className="tag">Проба · {w.series}</div>
            <h2>{u.title}</h2>
            <p>{u.prose[0]}</p>
            <Plate fig={trialPage.fig} />
            <div className="block">
              <h3>Попробуйте сами</h3>
              <p>
                {leftOnly
                  ? trialPage.ask.replace(
                      'Слева шестая струна, справа первая.',
                      'Справа шестая струна, слева первая.',
                    )
                  : trialPage.ask}
              </p>
            </div>
            <div className="answer-space" />
            <small>Запишите ответ и его обоснование. Разворот можно распечатать отдельно.</small>
          </>,
          'sample',
        )}
      </main>
    );
  }
  const toc: { title: string; page: number; label: string }[] = w.units.map((u, i) => ({
    title: u.title,
    page: startsAt[i],
    label: pad(i + 1),
  }));
  const extras =
    w.id === 'P04'
      ? (['opening', undefined, 'practice', 'key', 'end'] as const)
      : (['opening', 'practice', 'key', 'end'] as const);
  for (const placement of extras) {
    const i = pages.findIndex((p) => p.kind === 'sheet' && p.sheet!.placement === placement);
    if (i < 0) continue;
    const title =
      placement === 'opening'
        ? w.id === 'P21'
          ? 'План трёх циклов'
          : 'Навигация и входная проверка'
        : placement === 'practice'
          ? 'Самостоятельная работа'
          : placement === 'key'
            ? 'Разбор ошибок'
            : placement === 'end'
              ? w.id === 'P04'
                ? 'Указатели и выходная проба'
                : w.id === 'P20'
                  ? 'Указатель по басу'
                  : pages[i].title
              : 'Сопоставление участков грифа';
    toc.push({ title, page: i + 1, label: '+' });
  }
  toc.push(
    { title: 'Проверочные задания', page: first('quiz'), label: '?' },
    { title: 'Ключи и объяснения', page: first('keys'), label: '✓' },
  );
  if (w.id === 'P20')
    toc.push({
      label: '+',
      title: 'Указатель по первому ладу',
      page: pages.findIndex((p) => p.sheet?.section === 'Указатель · по позиции') + 1,
    });
  if (w.id === 'P100')
    toc.push(
      { title: 'Предметный указатель', page: first('subject'), label: 'А' },
      { title: 'Книги и главы', page: first('volumes'), label: '+' },
    );
  toc.sort((a, b) => a.page - b.page);
  function body(p: Page, n: number) {
    const { kind, title, index: i, sub: j } = p,
      u = w.units[i];
    if (kind === 'cover')
      return content(
        n,
        <>
          {common}
          <div className="edition-nav">
            <div>
              <b>01</b>
              <strong>{anchor(2, 'Выберите главу')}</strong>
              <span>Содержание и номера страниц</span>
            </div>
            <div>
              <b>02</b>
              <strong>{anchor(first('quiz'), 'Проверьте себя')}</strong>
              <span>Задания по порядку глав</span>
            </div>
            <div>
              <b>03</b>
              <strong>{anchor(first('keys'), 'Разберите ошибки')}</strong>
              <span>Ответы с пояснениями</span>
            </div>
          </div>
          <div className="imprint">
            Редакция {rev(w)} ·{' '}
            {w.id === 'P61'
              ? 'Уточнены подсказки о вступлении и пауза при возврате к первому такту в главе 10.'
              : Number(w.id.slice(1)) >= 49 && rev(w) === 2
                ? 'Уточнены подсказки о вступлении. Нумерация глав сохранена.'
                : rev(w) >= 2
                  ? 'Обновлены разборы и практические листы. Нумерация глав сохранена.'
                  : 'Первое издание с практическими листами и записями.'}{' '}
            Если заметите ошибку, в читалке выберите «Сообщить об ошибке». Сверьте код {w.id}, страницу и номер
            примера перед сохранением.
          </div>
        </>,
        'cover',
      );
    if (kind === 'contents')
      return content(
        n,
        <>
          <div className="tag">Указатель глав · {w.series}</div>
          <h2>Оглавление</h2>
          <div className="index-grid">
            {toc.map(({ title, page, label }) => (
              <a key={page} href={'#p' + page}>
                <b>{label}</b>
                <span>{title}</span>
                <em>{pad(page)}</em>
              </a>
            ))}
          </div>
          <div className="block">
            <h3>Гитара, карандаш и звук</h3>
            <p>
              Сначала сыграйте пример, затем отложите книгу и повторите по памяти. На листах с разбором
              закрывайте полосу «Сверка» до первой попытки.
            </p>
            <p>
              В читалке откройте «Скачать аудио». Номер до дефиса указывает главу. A — пример, B — практический
              лист, Q — вопрос. Записи синтезированы по нотам издания. Для работы без звука сыграйте партии по
              схеме, для слуховой проверки попросите напарника сыграть ответ.
            </p>
          </div>
        </>,
        'directory' + (toc.length > 18 ? ' dense' : '') + (w.id === 'P100' ? ' contents100' : ''),
      );
    if (kind === 'subject' || kind === 'volumes') {
      const byCode = kind === 'volumes';
      return content(
        n,
        <>
          <div className="tag">{byCode ? 'По коду книги' : 'По алфавиту'} · указатель</div>
          <h2>{title}</h2>
          <div className="refjump">
            {pages.flatMap((x, k) =>
              x.kind === 'subject' || x.kind === 'volumes'
                ? [<React.Fragment key={k}>{anchor(k + 1, x.title.replace('Слова ', ''))}</React.Fragment>]
                : [],
            )}
          </div>
          <p>
            {byCode
              ? 'Слева код другой книги и глава в ней. Справа страница энциклопедии, где разобрана общая тема.'
              : 'Выберите термин, чтобы открыть разбор и упражнение. У каждой главы есть три ссылки на книги по теме.'}
          </p>
          <div className={byCode ? 'atlas-links rev-list' : 'atlas-links'}>
            {byCode
              ? byBook.map((x) => (
                  <a key={x.volume} href={'#p' + startsAt[x.chapter - 1]}>
                    <span>
                      {code(x.volume)} · гл. {pad(x.lesson)}
                    </span>
                    <b>{pad(startsAt[x.chapter - 1])}</b>
                  </a>
                ))
              : byTerm.slice(i, j).map((x) => (
                  <a key={x.term} href={'#p' + startsAt[x.chapter - 1]}>
                    <span>{x.term}</span>
                    <b>{pad(startsAt[x.chapter - 1])}</b>
                  </a>
                ))}
          </div>
        </>,
        'atlas-idx',
      );
    }
    if (kind === 'lesson') {
      const extras = pages.flatMap((x, k) => (x.kind === 'sheet' && x.index === i ? k + 1 : []));
      return content(
        n,
        <>
          <div className="tag">
            Глава {pad(i + 1)} / {pad(chapters)} · {w.series}
          </div>
          <h2 className={/[A-Ga-gx]/.test(title) ? 'literal' : ''}>{title}</h2>
          <p>{u.prose[0]}</p>
          <p>{u.prose[1]}</p>
          <Plate fig={u.figure} />
          <div className="block">
            <h3>Разбор</h3>
            <p>{u.example}</p>
          </div>
          <h3>Ваш ход</h3>
          <p>{u.tryIt}</p>
          <div className="links">
            {u.audio.length > 0 && (
              <span>
                Аудио · {pad(i + 1)}-A01{u.audio.length > 1 ? '–A' + pad(u.audio.length) : ''}
              </span>
            )}
            {anchor(
              questionAt(2 * i),
              'Задания ' + pad(2 * i + 1) + ' и ' + pad(2 * i + 2) + ' → ' + pad(questionAt(2 * i)),
            )}
            {extras.length > 0 && (
              <span>
                Листы ·{' '}
                {extras.length > 6
                  ? anchor(extras[0], pad(extras[0]) + '–' + pad(extras.at(-1)!))
                  : extras.map((x) => <React.Fragment key={x}>{anchor(x)} </React.Fragment>)}
              </span>
            )}
          </div>
          {w.id === 'P100' && (
            <div className="path-refs">
              <h3>Продолжить в библиотеке</h3>
              {chapterLinks(i + 1).map((x) => (
                <div key={x.id}>
                  <b>
                    {x.id} · гл. {pad(x.chapter)} · с. {x.page}
                  </b>{' '}
                  {x.name}
                </div>
              ))}
            </div>
          )}
          {(w.id === 'P20' || w.id === 'P21') && extras.length >= 10 && (
            <div className="page-index">
              {extras.map((n) => (
                <React.Fragment key={n}>
                  {anchor(
                    n,
                    w.id === 'P21'
                      ? 'День ' + pages[n - 1].sheet!.journal
                      : w.id === 'P20' && i < 16
                        ? pages[n - 1].title.split(' · ')[0]
                        : pages[n - 1].title,
                  )}
                </React.Fragment>
              ))}
            </div>
          )}
        </>,
        w.id === 'P100' ? 'lesson atlas-lesson' : 'lesson',
      );
    }
    if (kind === 'sheet') {
      const s = p.sheet!,
        track = offset(w, i, j) + 1;
      return content(
        n,
        <>
          <div className="tag">
            {s.section}
            {s.blind && (
              <>
                {' '}
                · Закройте схему до прослушивания {pad(i + 1)}-B{pad(track)}
              </>
            )}
          </div>
          <h2 className={/[A-Ga-gx]/.test(title) ? 'literal' : ''}>{title}</h2>
          <p>{s.intro}</p>
          <Plate
            fig={s.figure}
            blank={s.blank}
            indexLink={w.id === 'P20' && s.placement === 'end' ? (n) => '#p' + n : undefined}
          />
          {s.second && <Plate fig={s.second} />}
          <p>{s.walkthrough}</p>
          <h3>{s.journal ? 'Зачёт дня' : 'Попробуйте'}</h3>
          <p>{s.ask}</p>
          {s.journal ? (
            <div className="logline">
              Дата __________ Темп ______ Чисто ___ / ___ Сложное место ____________________
            </div>
          ) : s.blank || s.placement === 'practice' ? (
            <div className="ruled" />
          ) : null}
          <div className="checkline">
            <b>Сверка</b>
            <p>{s.answer}</p>
          </div>
          <div className="links">
            {s.audio.length > 0 && (
              <span>
                Аудио · {pad(i + 1)}-B{pad(track)}
                {s.audio.length > 1 ? '–B' + pad(track + s.audio.length - 1) : ''}
              </span>
            )}
            {anchor(startsAt[i], 'Глава ' + pad(i + 1) + ' → ' + pad(startsAt[i]))}
            {w.id === 'P20' && i >= 4 && i < 16 && (
              <>
                {anchor(startsAt[16], 'К басам')}
                {anchor(startsAt[17], 'К позициям')}
              </>
            )}
          </div>
        </>,
        'sheet' +
          (s.second ? ' pair' : '') +
          (s.blank ? ' outline' : '') +
          (s.journal ? ' day' : '') +
          (w.id === 'P20' && s.placement === 'end' ? ' locator' : ''),
      );
    }
    if (kind === 'quiz')
      return content(
        n,
        <>
          <div className="tag">Проверка · {w.series}</div>
          <h2 className={/[A-Ga-gx]/.test(title) ? 'literal' : ''}>{title}</h2>
          <p>
            Обведите ответ и запишите свой расчёт или аппликатуру. Сначала сыграйте пример, затем откройте ключ.
          </p>
          {all.slice(i, j).map((a, k) => (
            <section key={k} className="practice">
              <b>{pad(i + k + 1)}</b>
              <div>
                <strong>{a.ask}</strong>
                {a.ear && (
                  <small>
                    Сначала послушайте запись {pad(Math.floor((i + k) / 2) + 1)}-Q{pad(i + k + 1)}.
                  </small>
                )}
                <ul>
                  {[...a.choices]
                    .sort((left, right) => left.localeCompare(right, 'ru'))
                    .map((s, b) => (
                      <li key={b}>{s}</li>
                    ))}
                </ul>
                <div className="ruled" />
                <div className="task-links">
                  {anchor(
                    startsAt[Math.floor((i + k) / 2)],
                    'Повторить · ' + pad(startsAt[Math.floor((i + k) / 2)]),
                  )}
                  {anchor(checkAt(i + k), 'Сверить · ' + pad(checkAt(i + k)))}
                </div>
              </div>
            </section>
          ))}
        </>,
        'quiz',
      );
    return content(
      n,
      <>
        <div className="tag">Ключ · {w.series}</div>
        <h2 className={/[A-Ga-gx]/.test(title) ? 'literal' : ''}>{title}</h2>
        <div className="reasons">
          {all.slice(i, j).map((a, k) => (
            <section key={k}>
              <b>{anchor(questionAt(i + k), pad(i + k + 1))}</b>
              <div>
                <strong>{a.correct}</strong>
                <p>{a.why}</p>
              </div>
            </section>
          ))}
        </div>
        <small>
          Нажмите на номер, чтобы повторить задание. Для проверки на гитаре поменяйте исходный звук или
          начальную долю.
        </small>
      </>,
      'keys',
    );
  }
  return (
    <main className={paper ? 'press-book paper' : 'press-book'} style={style}>
      {pages.map((p, i) => body(p, i + 1))}
    </main>
  );
}

function WorkbookSample({ pack: p }: { pack: Pack }) {
  const row = p.items[0];
  return (
    <main style={{ '--tint': p.tint, '--key': '#1d42a6' } as React.CSSProperties}>
      {[1, 2].map((i) => (
        <article key={i}>
          <header>
            <b>Двойная метка</b>
            <span>{p.number} · Фрагмент</span>
          </header>
          <div className="matter">
            {i === 1 ? (
              <>
                <div className="tag">
                  {p.items.length} уроков · {workbookPages(p)} стр. · тетрадь для гитариста
                </div>
                <h1>{p.title}</h1>
                <div className="cover-body">
                  <div>
                    <p className="lede">{p.description}</p>
                    <h3>Уровень</h3>
                    <p>{levels[Math.min(...p.items.map((l) => l.level))]}</p>
                  </div>
                  <div className="stamp">
                    <img src={data(p.illustration)} alt="" />
                  </div>
                </div>
                <h3>Первые пять занятий</h3>
                <div className="toc">
                  {p.items.slice(0, 5).map((l, j) => (
                    <div key={l.id}>
                      <b>{pad(j + 1)}</b>
                      {l.title}
                    </div>
                  ))}
                </div>
                <div className="block">
                  <p>
                    На следующей странице один вопрос. В тетради на каждый урок отведено три страницы. Сначала
                    основа, затем разбор примеров и самостоятельная задача с ответом.
                  </p>
                </div>
              </>
            ) : (
              <>
                <div className="tag">Самостоятельная проба · вопрос из первого урока</div>
                <h2>{row.title}</h2>
                <p className="lede" style={{ marginTop: '20px' }}>
                  {row.lead}
                </p>
                <div className="block">
                  <h3>Задание</h3>
                  <p>{row.question}</p>
                </div>
                <h3>Мой ответ</h3>
                <div className="answer-space" />
                <h3>Как я это проверю</h3>
                <div className="answer-space" />
                <h3>Что хочу уточнить</h3>
                <div className="answer-space" />
              </>
            )}
          </div>
          <footer>
            <span>{p.title}</span>
            <b>{pad(i)} / 02</b>
          </footer>
        </article>
      ))}
    </main>
  );
}

const thumbOnly = process.argv.includes('--left-previews');
const leftOnly = process.argv.includes('--left') || thumbOnly;
if (leftOnly) {
  if (process.argv.slice(2).some((k) => k.startsWith('--') && k !== '--left' && k !== '--left-previews'))
    throw Error('Передайте --left отдельно');
  await mkdir('private/left', { recursive: true, mode: 0o700 });
}
const mirrorCss = leftOnly ? await readFile('src/school/orientation/mirror.css', 'utf8') : '';
const proof = process.argv.includes('--proof');
if (proof) await mkdir('.work/proofs', { mode: 0o700, recursive: true });
const browser = await chromium.launch({
  executablePath:
    process.env.CHROMIUM_PATH ||
    process.env.PDF_BROWSER_PATH ||
    [
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    ].find(existsSync),
});
const page = await browser.newPage({ viewport: { width: 794, height: 1123 }, deviceScaleFactor: 1.6 });
await page.route('**/*', (r) => r.abort());
await page.emulateMedia({ media: 'print' });
await mkdir('private/editions', { mode: 0o700, recursive: true });
await mkdir('public/samples', { recursive: true });
const allAudio = process.argv.includes('--audio');
const paperOnly = process.argv.includes('--paper');
if (!proof) await mkdir('private/paper', { recursive: true, mode: 0o700 });
const selections = process.argv
  .slice(2)
  .filter(
    (k) => k !== '--left-previews' && k !== '--left' && k !== '--proof' && k !== '--audio' && k !== '--paper',
  );
const facts: Record<string, BookDetails> = JSON.parse(await readFile('src/data/release-facts.json', 'utf8'));
async function makePDF(content: ReactNode, path: string, title: string, show?: string, print?: string) {
  const html = renderToStaticMarkup(
    leftOnly ? <PrintedSide.Provider value={true}>{content}</PrintedSide.Provider> : content,
  );
  await page.setContent(
    '<!doctype html><html lang="ru"' +
      (leftOnly ? ' data-dm-hand="left"' : '') +
      '><head><meta charset="UTF-8"><title>' +
      title +
      '</title><style>' +
      fonts +
      css +
      mirrorCss +
      '</style></head><body>' +
      html +
      '</body></html>',
  );
  const n = await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((i) => i.decode()));
    const articles = [...document.querySelectorAll('article')];
    if (document.querySelector('.press-book.paper')) {
      for (const item of document.querySelectorAll<HTMLElement>('.press-book.paper *')) {
        const computed = getComputedStyle(item);
        for (const c of [
          computed.color,
          computed.backgroundColor,
          computed.borderLeftColor,
          ...(item instanceof SVGElement ? [computed.fill, computed.stroke] : []),
          ...(item.matches('header b') ? [getComputedStyle(item, '::before').color] : []),
        ]) {
          const value = c.match(/^rgba?\((\d+), (\d+), (\d+)/);
          if (value && (value[1] !== value[2] || value[1] !== value[3]))
            throw Error(
              document.title +
                ' · цветная заливка ' +
                item.tagName +
                ' ' +
                item.getAttribute('class') +
                ' ' +
                c,
            );
        }
      }
    }
    const errors: string[] = [];
    for (const [i, e] of articles.entries()) {
      const matter = e.querySelector('.matter')!;
      const end = e.getBoundingClientRect().bottom - 98;
      if (matter.getBoundingClientRect().bottom > end) e.classList.add('compact');
      if (matter.getBoundingClientRect().bottom > end) e.classList.add('tight');
      if (
        matter.getBoundingClientRect().bottom > end + 6 &&
        document.documentElement.dataset.dmHand === 'left'
      ) {
        const header = e.querySelector<HTMLElement>('header b')!;
        header.style.cssText = 'font-size:19px;white-space:nowrap;line-height:1.48';
        const tag = e.querySelector<HTMLElement>('.matter .tag');
        if (tag) tag.style.marginBlock = '10px 6px';
      }
      if (matter.getBoundingClientRect().bottom > end + 6)
        errors.push(
          document.title +
            ' стр. ' +
            (i + 1) +
            ' низ ' +
            Math.round(matter.getBoundingClientRect().bottom - end),
        );
      for (const item of e.querySelectorAll<HTMLElement>(
        '.matter,.press-plate,.chart-pan,td,th,.grips>div,.atlas-links,.path-refs, .atlas-links>a',
      )) {
        if (item.scrollWidth > item.clientWidth + 4)
          errors.push(
            document.title +
              ' стр. ' +
              (i + 1) +
              ' ширина ' +
              item.className +
              ' ' +
              (item.scrollWidth - item.clientWidth),
          );
      }
    }
    if (errors.length) throw Error(errors.join('\n'));
    return articles.length;
  });
  if (thumbOnly && show) {
    const folder = 'public/assets/left-preview/' + show;
    await mkdir(folder, { recursive: true });
    for (let i = 0; i < 2; i++) {
      const bitmap = await page.locator('article').nth(i).screenshot();
      await sharp(bitmap)
        .webp({ quality: 88 })
        .toFile(folder + '/' + (i + 1) + '.webp');
    }
    console.log(folder);
    return { pages: n, bytes: 0 };
  }
  let bytes: Buffer;
  if (path.startsWith('public/previews/')) {
    // Compose two fresh bitmaps from purpose-made sample markup. No source PDF
    // objects, answers, annotations, attachments, hidden text or extra pages.
    if (n !== 2) throw Error('Длина образца ' + path);
    const pages = await PDFDocument.create({ updateMetadata: false });
    pages.setTitle(title);
    for (let i = 0; i < n; i++) {
      const bitmap = await page.locator('article').nth(i).screenshot({ type: 'jpeg', quality: 96 });
      const image = await pages.embedJpg(bitmap);
      const sheet = pages.addPage([595.28, 841.89]);
      sheet.drawImage(image, { x: 0, y: 0, width: sheet.getWidth(), height: sheet.getHeight() });
    }
    bytes = Buffer.from(await pages.save({ useObjectStreams: false }));
  } else
    bytes = await page.pdf({ preferCSSPageSize: true, printBackground: true, tagged: true, outline: true });
  if (leftOnly) bytes = Buffer.from(await packedPDFBytes(bytes));
  const check = await PDFDocument.load(bytes);
  if (check.getPageCount() !== n) throw Error(path + ' лишняя страница');
  if (proof) {
    await writeFile(
      '.work/proofs/' +
        path
          .split('/')
          .at(-1)!
          .replace('.pdf', show && !print ? '-sample.pdf' : '.pdf'),
      bytes,
      { mode: 0o600 },
    );
    console.log(path, n, bytes.length);
    return { pages: n, bytes: bytes.length };
  }
  await writeFile(path, bytes, { mode: path.startsWith('private/') ? 0o600 : 0o644 });
  if (print) {
    // Use the very same A4 DOM and column widths for the on-screen spreads.
    // Page images are served one at a time through the reading API.
    const sheets = 'private/print/' + print;
    await mkdir(sheets, { recursive: true, mode: 0o700 });
    for (let i = 1; i <= n; i++) {
      const bitmap = await page
        .locator('article')
        .nth(i - 1)
        .screenshot();
      const image = await sharp(bitmap).webp({ quality: 93, smartSubsample: true }).toBuffer();
      await writeFile(sheets + '/' + i + '.webp', image, { mode: 0o600 });
    }
  }
  if (show) {
    const folder = 'public/previews/' + show;
    await mkdir(folder, { recursive: true });
    for (let i = 1; i <= 2; i++) {
      const bitmap = await page
        .locator('article')
        .nth(i - 1)
        .screenshot();
      await sharp(bitmap)
        .webp({ quality: 88 })
        .toFile(folder + '/' + i + '.webp');
      if (i === 1 && !packs.some((p) => p.id === show))
        await sharp(bitmap)
          .resize(510)
          .webp({ quality: 84 })
          .toFile(folder + '/cover.webp');
    }
    for (const file of await readdir(folder))
      if (['3.webp', '4.webp'].includes(file)) await rm(folder + '/' + file);
  }
  console.log(path, n, bytes.length);
  return { pages: n, bytes: bytes.length };
}
async function prepare(img: string) {
  images.set(img, (await readFile('public' + img)).toString('base64'));
}
try {
  for (const work of works) {
    const code = work.id,
      id = code.toLowerCase(),
      book = bookById(code as BookId);
    if (selections.length && !selections.includes(id)) continue;
    checkBook(work);
    if (leftOnly) {
      const version = leftEdition(work);
      if (!version) continue;
      await prepare(coverFor(book).image);
      if (thumbOnly) {
        await makePDF(
          <Print book={book} work={version} sample={!inStart(id)} />,
          '',
          code + ' · ' + book.title,
          id,
        );
        continue;
      }
      for (const paper of [false, true]) {
        const file = 'private/left/' + id + '-left' + (paper ? '-print' : '') + '.pdf';
        const generated = await makePDF(
          <Print book={book} work={version} paper={paper} />,
          file,
          code + ' · ' + book.title + ' · Для левшей' + (paper ? ' · Печать' : ''),
        );
        if (generated.pages !== paginate(work).length) throw Error('Проверьте страницы адаптации ' + code);
      }
      continue;
    }
    const paper = async () => {
      const generated = await makePDF(
        <Print book={book} work={work} paper />,
        'private/paper/' + id + '-print.pdf',
        code + ' · ' + book.title + ' · Для печати',
      );
      if (generated.pages !== paginate(work).length) throw Error('Проверьте страницы печатной версии ' + code);
      return generated.bytes;
    };
    if (allAudio || paperOnly) {
      const existing = facts[code];
      if (
        !proof &&
        (!existing ||
          existing.revision !== rev(work) ||
          existing.tracks !== audioIndex(work).length ||
          existing.pages !== paginate(work).length)
      )
        throw Error('Нужна полная сборка ' + code);
      if (paperOnly) {
        const size = await paper();
        if (!proof) existing.paperBytes = size;
      }
      if (allAudio && !proof) {
        existing.audioBytes = await writeAudio(work, book.title);
        console.log('Аудиоприложение', code, existing.audioBytes);
      }
      continue;
    }
    await prepare(coverFor(book).image);
    const full = await makePDF(
      <Print book={book} work={work} />,
      inStart(id) ? 'public/samples/' + code + '.pdf' : 'private/editions/' + id + '.pdf',
      code + ' · ' + book.title,
      inStart(id) ? id : undefined,
      id,
    );
    const preview = inStart(id)
      ? full
      : await makePDF(
          <Print book={book} work={work} sample />,
          'public/previews/' + id + '.pdf',
          code + ' · ' + book.title + ' · Фрагмент',
          id,
        );
    facts[code] = {
      id,
      title: book.title,
      slug: book.slug,
      question: work.question,
      goal: work.goal,
      requires: work.requires,
      series: work.series,
      tool: work.tool,
      contents: work.units.map((u) => u.title),
      tasks: work.units.flatMap((u) => u.tasks).length,
      audioBytes: proof ? 0 : await writeAudio(work, book.title),
      paperBytes: proof ? 0 : await paper(),
      starts: starts(paginate(work)),
      sheets: work.units.flatMap((u) => u.sheets).length,
      tracks: audioIndex(work).length,
      revision: rev(work),
      ...full,
      previewBytes: preview.bytes,
    };
    if (!proof) {
      console.log('Готово', code, full.pages, 'стр.', facts[code].tracks, 'записей');
      const checkpoint = 'src/data/release-facts.json';
      await writeFile(checkpoint, JSON.stringify(facts, null, 2) + '\n');
    }
  }
  for (const p of leftOnly ? [] : packs) {
    if (
      allAudio ||
      paperOnly ||
      (selections.length && !selections.includes(p.id) && !selections.includes('packs'))
    )
      continue;
    await prepare(p.illustration);
    await makePDF(
      <WorkbookSample pack={p} />,
      'public/previews/' + p.id + '.pdf',
      p.title + ' · Фрагмент',
      p.id,
    );
    if (!proof) await workbookCover(p);
  }
  const path = 'src/data/release-facts.json';
  const json = JSON.stringify(Object.fromEntries(works.map((w) => [w.id, facts[w.id]]).filter((e) => e[1])));
  if (!proof && !leftOnly)
    await writeFile(path, await format(json, { ...(await resolveConfig(path)), filepath: path }));
} finally {
  await browser.close();
}
