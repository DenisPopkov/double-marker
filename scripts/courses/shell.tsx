import { searchCourse } from './search';
import { useState, useEffect } from 'react';
import type { BookDetails } from '../../src/academy/model';
import type { Lesson } from '../../src/data/lessons';
import { countForm, countText } from '../../src/data/topics';
import { readProgress, saveProgress } from '../../src/lib/progress';
import { programKey, stageRef, completedStages } from '../../src/school/program-model';
import { storeLocal } from '../../src/school/local';
import { Sync } from '../../src/school/Sync';
import { viewSettings } from '../../src/school/orientation/settings';
import { tools, videoFile, remote, courseDocument } from './manifest';
import { kit, siteUrl, current } from './host';
const n = (value: number) => String(value).padStart(2, '0');
const desktop = kit.plan;
const stages = desktop.stages;
const label = (s: string) => (s === 'index' ? 'План занятий' : (tools[s as keyof typeof tools] ?? 'Материал'));
export function Frame({ children }: { children: React.ReactNode }) {
  const [offline, set] = useState(!navigator.onLine);
  useEffect(() => {
    const change = () => set(!navigator.onLine);
    window.addEventListener('online', change);
    window.addEventListener('offline', change);
    viewSettings();
    const mark = (anchor: HTMLAnchorElement) => {
      const href = anchor.getAttribute('href') ?? '';
      const local = courseDocument(href, document.documentElement.dataset.dmHand === 'left');
      if (local !== href) anchor.setAttribute('href', local);
      if (!/^https?:/.test(anchor.getAttribute('href') ?? '')) return;
      anchor.title = 'Ссылка в интернете';
      anchor.setAttribute('rel', 'noreferrer noopener');
      anchor.target = '_blank';
    };
    const documents = () => document.querySelectorAll('a').forEach(mark);
    documents();
    window.addEventListener('dm:hand', documents);
    const links = new MutationObserver((entries) => {
      for (const entry of entries) {
        if (entry.type === 'attributes' && entry.target instanceof HTMLAnchorElement) mark(entry.target);
        for (const node of entry.addedNodes) {
          if (node instanceof HTMLAnchorElement) mark(node);
          else if (node instanceof HTMLElement) node.querySelectorAll('a').forEach(mark);
        }
      }
    });
    links.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['href'],
    });
    if (location.hash)
      requestAnimationFrame(() => document.getElementById(location.hash.slice(1))?.scrollIntoView());
    return () => {
      window.removeEventListener('online', change);
      window.removeEventListener('offline', change);
      window.removeEventListener('dm:hand', documents);
      links.disconnect();
    };
  }, []);
  return (
    <>
      <a className="skip" href="#content">
        К содержанию
      </a>
      <header className="dk-bar dark">
        <div className="wrap">
          <a href="index.html" className="dk-brand">
            <img alt="" src="mark.svg" width={35} height={38} />
            <span>
              Двойная метка<small>Курс без сети</small>
            </span>
          </a>
          <nav aria-label="В курсе">
            <a href="index.html#program">План</a>
            <a href="index.html#books">Книги</a>
            <a href="index.html#lessons">Уроки</a>
            <a href="index.html#practice">Тренажёры</a>
            <a href="progress.html">Прогресс</a>
            <button type="button" className="dm-view-english" data-dm-view="" aria-label="Вид и доступность">
              Вид
            </button>
          </nav>
        </div>
      </header>
      <main id="content">{children}</main>
      <footer className="dk-floor dark">
        <div className="wrap">
          <a href="index.html">← Курс «{desktop.title}»</a>
          <a href="index.html#transfer">Перенести прогресс</a>
          <span>
            {offline ? 'Без сети' : 'Локальная копия'} · {label(current)}
          </span>
        </div>
      </footer>
    </>
  );
}
export function Heading({ book }: { book: BookDetails }) {
  return (
    <header className="dk-reader dark">
      <div className="wrap">
        <div>
          <p className="dm-tag">
            {book.id.toUpperCase()} · {book.series}
          </p>
          <h1>{book.title}</h1>
        </div>
        <a href={'media/' + book.id + '/book.pdf'} target="_blank" rel="noreferrer">
          Открыть PDF ↗
        </a>
      </div>
    </header>
  );
}
function Chapters({ book: b }: { book: BookDetails }) {
  const lessons = kit.films.filter((x) => x.book === b.id);
  const dem = kit.demos[b.id];
  return (
    <article className="dk-volume">
      <p className="dm-tag">
        {b.id.toUpperCase()} · {countText(b.contents.length, 'глава', 'главы', 'глав')}
      </p>
      <h3>
        <a href={b.id + '.html'}>{b.title}</a>
      </h3>
      <p>{b.goal}</p>
      <div className="dk-open">
        <a href={b.id + '.html'}>Читать и играть</a>
        <a href={b.id + '.html?listen=1#audiobook'}>Слушать</a>
        <a href={b.id + '.html?chapter=' + dem + '&film=1#video-practice'}>Видео</a>
      </div>
      <details>
        <summary>Главы и файлы</summary>
        <p className="dk-open">
          {[
            ['book.pdf', 'Книга'],
            ['notebook.pdf', 'Тетрадь'],
            ['print.pdf', 'Для печати'],
            ['speech.mp3', 'MP3'],
            ['demo.mp4', 'MP4'],
          ].map(([path, title]) => (
            <a key={path} href={'media/' + b.id + '/' + path} target="_blank" rel="noreferrer">
              {title}
            </a>
          ))}
        </p>
        <ol>
          {b.contents.map((title, i) => (
            <li key={i}>
              <a href={b.id + '.html?chapter=' + (i + 1)}>{title}</a>
            </li>
          ))}
        </ol>
        {!!lessons.length && (
          <p className="dk-open">
            <a
              href={'#videos-' + b.id}
              onClick={() => {
                const el = document.getElementById('videos-' + b.id);
                if (el instanceof HTMLDetailsElement) el.open = true;
              }}
            >
              Видеоуроки ↓
            </a>
          </p>
        )}
      </details>
    </article>
  );
}
function Catalogue() {
  const [query, change] = useState('');
  const { books, hit, ref, status } = searchCourse(kit.books, query);
  const example = kit.books[0].id.toUpperCase();
  return (
    <section id="books" className="dk-block">
      <div className="dk-row">
        <h2>Книги курса</h2>
        <label>
          Поиск по названию и главам
          <input
            type="search"
            value={query}
            onChange={(e) => change(e.target.value)}
            placeholder={'Аккорд или ' + example + ' гл. 1'}
            aria-describedby="dk-example"
            maxLength={140}
          />
        </label>
      </div>
      <p id="dk-example">
        Введите название, номер главы ({example} гл. 1) или страницу ({example} с. 12).
      </p>
      <p role="status">{status}</p>
      {query && (
        <p className="dk-open dk-match">
          {hit &&
            (ref?.part === 'chapter' ? (
              <a href={siteUrl(hit.href)}>
                Открыть главу {ref.number} · {hit.title}
              </a>
            ) : (
              <a href={siteUrl(hit.href)} target="_blank" rel="noreferrer">
                Страница {ref?.number} в PDF ↗
              </a>
            ))}
          <button type="button" className="btn ink" onClick={() => change('')}>
            Все книги
          </button>
        </p>
      )}
      <div className="dk-grid">
        {books.map((b) => (
          <Chapters book={b} key={b.id} />
        ))}
      </div>
      {!!kit.notes.length && (
        <div className="dk-work">
          <h3>{desktop.id === 'all-set' ? 'Тетради по темам и уровням' : 'Тематические тетради'} · PDF</h3>
          <p className="dk-open">
            {kit.notes.map((item) => (
              <a href={'media/' + item.id + '/book.pdf'} key={item.id}>
                {item.title}
              </a>
            ))}
          </p>
        </div>
      )}
    </section>
  );
}
function Lessons() {
  const done = readProgress();
  return (
    <section id="lessons" className="dk-block">
      <h2>Уроки и видео</h2>
      <p>Откройте видео к книге. Меняйте скорость, зацикливайте фразу и сверяйтесь с табулатурой.</p>
      <div className="dk-items">
        {kit.books.map((b) => (
          <details id={'videos-' + b.id} key={b.id}>
            <summary>
              {b.id.toUpperCase()} · {b.title}
            </summary>
            <a href={b.id + '.html?chapter=' + kit.demos[b.id] + '&film=1#video-practice'}>
              Разбор в книге · глава {kit.demos[b.id]} ↗
            </a>
            {kit.films
              .filter((x) => x.book === b.id)
              .map((f) => (
                <a href={videoFile(f.number)} key={f.number}>
                  {done.has('practice-' + f.number) ? '✓ ' : ''}
                  {f.number} · {f.title} ↗
                </a>
              ))}
          </details>
        ))}
        {kit.notes.map((b) => (
          <details key={b.id}>
            <summary>{b.title} · основные уроки</summary>
            {kit.lessons
              .filter((l) => l.topic.id === b.id)
              .map((l) => (
                <a href={l.id + '.html'} key={l.id}>
                  {done.has(l.id) ? '✓ ' : ''}
                  {l.position} · {l.title} ↗
                </a>
              ))}
          </details>
        ))}
      </div>
    </section>
  );
}
function Path() {
  const [done, show] = useState(completedStages),
    [problem, tell] = useState(false);
  useEffect(() => {
    const read = () => show(completedStages());
    const events = ['pageshow', 'dm:sync', 'storage', 'focus'];
    events.forEach((e) => window.addEventListener(e, read));
    return () => events.forEach((e) => window.removeEventListener(e, read));
  }, []);
  const next = stages.findIndex((_, i) => !done.has(stageRef(desktop.id, i)));
  const ready = stages.filter((_, i) => done.has(stageRef(desktop.id, i))).length;
  function toggle(ref: string) {
    const value = problem ? new Set(done) : completedStages();
    if (value.has(ref)) value.delete(ref);
    else value.add(ref);
    tell(!storeLocal(programKey, [...value]));
    show(value);
  }
  return (
    <>
      <header className="dk-lead dark" style={{ '--tone': kit.art.tone } as React.CSSProperties}>
        <div className="wrap">
          <div>
            <p className="dm-tag">
              Программа · {desktop.level} · {countText(desktop.weeks, 'неделя', 'недели', 'недель')}
            </p>
            <h1>{desktop.title}</h1>
            <p>{kit.description}</p>
            <a
              className="btn"
              href={next === -1 ? 'achievements.html?program=' + desktop.id : '#stage-' + next}
            >
              {next === -1 ? 'Получить сертификат' : ready ? 'Продолжить занятия ↓' : 'К первому заданию ↓'}
            </a>
          </div>
          <div className="dk-art" aria-hidden="true">
            <img width="360" height="360" src={kit.art.src} alt="" />
          </div>
          <dl>
            {[
              [kit.books.length, countForm(kit.books.length, 'книга', 'книги', 'книг')],
              [kit.chapters, countForm(kit.chapters, 'глава', 'главы', 'глав')],
              [kit.examples, countForm(kit.examples, 'аудиопример', 'аудиопримера', 'аудиопримеров')],
              [kit.books.length + kit.films.length, 'видео'],
            ].map(([x, s]) => (
              <div key={s}>
                <dt>{s}</dt>
                <dd>{x}</dd>
              </div>
            ))}
          </dl>
        </div>
      </header>
      <section id="program" className="wrap dk-block">
        <div className="dk-row">
          <h2>План занятий</h2>
          <b role="status">
            Пройдено {ready} из {stages.length}
          </b>
        </div>
        <p>{desktop.result}</p>
        {problem && <p role="alert">Браузер запретил хранилище. Отметки видны до закрытия страницы.</p>}
        <ol className="dk-steps">
          {stages.map((s, i) => {
            const ref = stageRef(desktop.id, i),
              ok = done.has(ref);
            return (
              <li key={ref} id={'stage-' + i} data-next={next === i}>
                <span className="dk-step">{ok ? '✓' : n(i + 1)}</span>
                <div>
                  <p className="dm-tag">
                    {s.period} · {s.id.toUpperCase()} · Глава {s.chapter}
                  </p>
                  <h3>{s.unit}</h3>
                  <p>{s.work.task}</p>
                  <p className="dk-check">
                    <b>Самопроверка</b> {s.work.pass}
                  </p>
                  <div className="dk-open">
                    <a href={s.id + '.html?chapter=' + s.chapter}>Открыть главу ↗</a>
                    <a href={s.id + '.html?chapter=' + s.chapter + '&listen=1#audiobook'}>Послушать</a>
                    <a href={'practice.html?book=' + s.id + '&chapter=' + s.chapter}>Поиграть</a>
                    <a href={'coach.html?book=' + s.id + '&chapter=' + s.chapter}>Объяснить проще</a>
                  </div>
                </div>
                <button
                  aria-pressed={ok}
                  className={'btn ' + (ok ? 'ink' : 'line')}
                  onClick={() => toggle(ref)}
                >
                  {ok ? 'Снять отметку' : 'Этап пройден'}
                </button>
              </li>
            );
          })}
        </ol>
      </section>
    </>
  );
}
export function Home() {
  return (
    <div className="dm-school dk-home">
      <Path />
      <div className="wrap">
        <Catalogue />
        <Lessons />
        <section id="practice" className="dk-block">
          <h2>Тренажёры и мастерские</h2>
          <p>
            Упражнения работают в браузере. Для заданий с микрофоном можно открыть собственный WAV.
            Подготовленная подборка хранится в папке курса. Ссылки с подписью «онлайн» требуют сети.
          </p>
          <div className="dk-chips">
            {Object.entries(tools).map(([tool, title]) => (
              <a key={tool} href={siteUrl('/school/' + tool + '/')}>
                {title} ↗
              </a>
            ))}
          </div>
        </section>
        <div id="transfer" className="dk-block">
          <Sync />
        </div>
        <details>
          <summary>Об этой копии</summary>
          <p>
            Храните папку целиком. Браузеры могут разделять отметки разных файлов и адресов. Для переноса
            сохраните JSON и откройте его в кабинете на сайте. Сделайте копию перед перемещением папки.
          </p>
          <p>
            <a href="README.txt">Памятка и источники</a> ·{' '}
            <a href={remote + '/programs/' + desktop.id + '/'} target="_blank" rel="noreferrer">
              Школа в интернете ↗
            </a>
          </p>
        </details>
      </div>
    </div>
  );
}
export function ShortLesson({ lesson: l }: { lesson: Lesson }) {
  const [ok, set] = useState(() => readProgress().has(l.id)),
    [failed, err] = useState(false);
  function toggle() {
    const setOf = readProgress();
    if (ok) setOf.delete(l.id);
    else setOf.add(l.id);
    err(!saveProgress(setOf));
    set(!ok);
  }
  return (
    <article className="wrap dm-school dk-short">
      <p className="dm-tag">
        {l.topic.title} · Урок {l.position} · {l.minutes} мин
      </p>
      <h1>{l.title}</h1>
      <p className="lead">{l.lead}</p>
      {l.body.map((s, i) => (
        <p key={i}>{s}</p>
      ))}
      <h2>Попробуйте</h2>
      <ol>
        {l.steps.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ol>
      <p className="dk-check">
        <b>Частая ошибка</b> {l.mistake}
      </p>
      <h2>Самопроверка</h2>
      <p>{l.question}</p>
      <details>
        <summary>Сверить ответ</summary>
        <p>{l.answer}</p>
      </details>
      <div className="dk-open">
        <button className="btn" aria-pressed={ok} onClick={toggle}>
          {ok ? 'Снять отметку' : 'Урок пройден'}
        </button>
        <a href="index.html#lessons">Все уроки</a>
        <a href="index.html#practice">К тренажёрам</a>
      </div>
      {failed && <p role="alert">Отметка доступна только до закрытия страницы.</p>}
    </article>
  );
}
