import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { directory, type Index } from './catalog';
import { batch, liked } from './data';
import { Editor } from './Editor';
import { Library, Dialog } from './Library';
import { prefix, uid, type Textbook } from './model';
import { jsonBook } from './offline';
import { Preview } from './Paper';
import { persist, shelf, stale } from './storage';
import './textbook.css';

function reset(id?: string, atTop = true) {
  const dest = location.pathname + (id ? '?id=' + id : '');
  if (dest !== location.pathname + location.search + location.hash)
    history.replaceState(history.state, '', dest);
  if (atTop)
    requestAnimationFrame(() => {
      document.querySelector<HTMLElement>('.tv-app')?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: 'instant' });
    });
}
function Workshop({ index }: { index: Index }) {
  const map = useMemo(() => directory(index), [index]);
  const rows = useMemo(() => Array.from(map.values()), [map]);
  const known = useMemo(() => new Set(map.keys()), [map]);
  const [query] = useState(() => new URLSearchParams(location.search));
  const [entry, suggest] = useState((query.get('from') === 'saved' ? 'saved' : query.get('program')) ?? '');
  const [library, populate] = useState(shelf);
  const [saved, fill] = useState(() => new Set([...liked(index)].filter((r) => known.has(r))));
  const [book, set] = useState(() => library.books.find((b) => b.id === query.get('id')));
  const base = useRef(book);
  const [stack, remember] = useState<Textbook[]>([]);
  const [mode, preview] = useState<string>();
  const [warn, tell] = useState(
    query.get('id') && !book ? 'В этом браузере такого учебника нет. Для переноса откройте его JSON.' : '',
  );
  const [dirty, protect] = useState(false),
    [discard, ask] = useState(false);
  useLayoutEffect(() => {
    // A second tab can write between the first read and mount, or while
    // the browser has suspended this page. Keep the open draft intact.
    function refresh() {
      const data = shelf();
      populate(data);
      const stored = base.current;
      if (stored && JSON.stringify(data.books.find((v) => v.id === stored.id)) !== JSON.stringify(stored))
        tell(stale);
    }
    function onStorage(e: Event) {
      const key = (e as StorageEvent).key;
      if (!key || key.startsWith(prefix)) refresh();
      else if (key.startsWith('dm.')) fill(new Set([...liked(index)].filter((r) => known.has(r))));
    }
    function onVisible() {
      if (!document.hidden) refresh();
    }
    window.addEventListener('storage', onStorage);
    window.addEventListener('dm:sync', onStorage);
    window.addEventListener('pageshow', refresh);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', onVisible);
    refresh();
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('dm:sync', onStorage);
      window.removeEventListener('pageshow', refresh);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [index, known]);
  useEffect(() => {
    if (!dirty) return;
    function onClose(e: BeforeUnloadEvent) {
      e.preventDefault();
    }
    window.addEventListener('beforeunload', onClose);
    return () => window.removeEventListener('beforeunload', onClose);
  }, [dirty]);
  function write(next: Textbook) {
    set(next);
    try {
      persist(next, base.current);
      base.current = next;
      protect(false);
      tell('');
    } catch (e) {
      tell((e as Error).message);
      protect(true);
      requestAnimationFrame(() => document.getElementById('tv-preserve')?.scrollIntoView({ block: 'center' }));
    }
  }
  function open(v: Textbook, fresh = false) {
    base.current = fresh ? undefined : v;
    remember([]);
    suggest('');
    preview(undefined);
    tell('');
    protect(false);
    if (fresh) write(v);
    else set(v);
    reset(v.id);
  }
  function home() {
    base.current = undefined;
    suggest('');
    preview(undefined);
    tell('');
    protect(false);
    ask(false);
    set(undefined);
    remember([]);
    populate(shelf());
    reset();
  }
  function change(next: Textbook) {
    remember((items) => [book!, ...items.slice(0, 19)]);
    write({ ...next, updated: Date.now() });
  }
  function undo() {
    if (!stack.length) return;
    remember(stack.slice(1));
    write({ ...stack[0], updated: Date.now() });
  }
  function fork() {
    if (!book) return;
    const text = Array.from(book.title).slice(0, 70);
    while (text.join('').length > 70) text.pop();
    open({ ...book, id: uid(), title: text.join('') + ' · копия', updated: Date.now() }, true);
  }
  function drop() {
    try {
      if (base.current) persist(undefined, base.current);
      home();
    } catch (e) {
      tell((e as Error).message);
    }
  }
  const reading = mode !== undefined && book;
  return (
    <>
      {library.lost > 0 && (
        <p role="alert">Не удалось прочесть часть записей на полке · {library.lost}. Данные не изменены.</p>
      )}
      {library.blocked && !book && (
        <p role="alert">Браузер запретил сохранение. Скачайте JSON или HTML перед уходом со страницы.</p>
      )}
      {warn && (
        <div id="tv-preserve" role="alert">
          <p>
            {warn} {dirty && 'Последние правки пока только в этой вкладке.'}
          </p>
          {book && (
            <div className="tv-row">
              <button type="button" className="tv-btn" onClick={() => jsonBook(book, true)}>
                Скачать JSON с пометками
              </button>
              <button type="button" className="tv-link" onClick={fork}>
                Сохранить отдельно
              </button>
              <button type="button" className="tv-link" onClick={() => (dirty ? ask(true) : home())}>
                Вернуться на полку
              </button>
            </div>
          )}
        </div>
      )}
      {!book ? (
        <Library
          index={index}
          known={known}
          saved={[...saved]}
          books={library.books}
          entry={entry}
          open={open}
        />
      ) : reading ? (
        <>
          <h1 className="tv-hidden">Чтение учебника · {book.title}</h1>
          <Preview
            book={book}
            map={map}
            back={() => {
              preview(undefined);
              reset(book.id);
            }}
            check={(id) =>
              change({ ...book, pages: book.pages.map((p) => (p.id === id ? { ...p, done: !p.done } : p)) })
            }
            start={mode || undefined}
          />
        </>
      ) : (
        <Editor
          book={book}
          rows={rows}
          map={map}
          index={index}
          saved={saved}
          edit={change}
          undo={stack.length ? undo : undefined}
          drop={drop}
          fork={fork}
          read={(start) => {
            preview(start ?? '');
            reset(book.id);
          }}
          back={() => (dirty ? ask(true) : home())}
        />
      )}
      {discard && (
        <Dialog title="Остались несохранённые правки" close={() => ask(false)}>
          <p>Скачайте копию с пометками, если хотите продолжить работу позже.</p>
          <div className="tv-row">
            <button
              type="button"
              className="tv-btn tv-dark"
              onClick={() => {
                jsonBook(book!, true);
                ask(false);
              }}
            >
              Скачать JSON
            </button>
            <button type="button" className="tv-link" onClick={home}>
              Выйти без сохранения
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}
export function Textbooks() {
  const [index, set] = useState<Index>(),
    [error, fail] = useState(false),
    [attempt, retry] = useState(0);
  useEffect(() => {
    const c = new AbortController();
    fail(false);
    void batch<Index>('catalog', c.signal)
      .then((i) => {
        if (!c.signal.aborted) set(i);
      })
      .catch(() => {
        if (!c.signal.aborted) fail(true);
      });
    return () => c.abort();
  }, [attempt]);
  return (
    <div className="tv-app wrap" tabIndex={-1}>
      {index ? (
        <Workshop index={index} />
      ) : (
        <>
          <h1>Мой учебник</h1>
          {error ? (
            <div role="alert">
              Каталог не открылся. Проверьте соединение.{' '}
              <button className="tv-link" type="button" onClick={() => retry((n) => n + 1)}>
                Повторить
              </button>
            </div>
          ) : (
            <p role="status">Открываем каталог…</p>
          )}
          <noscript>Для сборки учебника включите JavaScript. Готовую книгу можно читать без него.</noscript>
        </>
      )}
    </div>
  );
}
