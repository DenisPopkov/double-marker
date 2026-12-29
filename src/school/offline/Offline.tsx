import {useLeft} from '../orientation/useLeft';
import { useState, useRef, useEffect } from 'react';
import { api, problem, ApiError } from '../../lib/api';
import type { Entry as Example } from '../practice/model';
import {
  create,
  unlock,
  exists,
  erase,
  files,
  put,
  content,
  discard,
  bookmark,
  type Entry,
  type Shelf,
} from './library';
import {
  available,
  choices,
  copy,
  sound,
  size,
  loaded,
  compatible,
  prepare,
  removeShell,
  type Edition,
  type Choice,
} from './source';
import { Reader, type FileView } from './Reader';
import '../school.css';
import './offline.css';

type Prompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
const failure = (e: unknown) =>
  e instanceof ApiError
    ? problem(e)
    : e instanceof Error && /^[А-ЯЁ]/.test(e.message)
      ? e.message
      : 'Не удалось завершить действие. Проверьте соединение, доступ к файлам и свободное место.';
const id = (p: Edition) => p.book + '-' + p.version;
function clean(t: string) {
  return t.toLowerCase().replaceAll('ё', 'е');
}
export function Offline() {
  const [supported, allow] = useState<boolean>(),
    [connected, network] = useState(true),
    [ready, enable] = useState(false);
  const [registered, init] = useState(false),
    [vault, set] = useState<Shelf>(),
    [entries, list] = useState<Entry[]>([]);
  const [view, show] = useState<FileView>(),
    [pending, wait] = useState(false),
    [message, tell] = useState(''),
    [error, fail] = useState('');
  const [editions, supply] = useState<Edition[]>([]),
    [current, pick] = useState(''),
    [part, choose] = useState('book'),
    [clips, load] = useState<Example[]>([]);
  const [sourceError, sourceFail] = useState(''),
    [refresh, again] = useState(0),
    [ask, confirm] = useState(''),
    [q, search] = useState('');
  const [prompt, install] = useState<Prompt>();
  const work = useRef<AbortController | undefined>(undefined),
    channel = useRef<BroadcastChannel | undefined>(undefined);
  const pass = useRef<HTMLInputElement>(null),
    repeat = useRef<HTMLInputElement>(null);
  const edition = editions.find((p) => id(p) === current) ?? editions[0];
  const left=useLeft();
  const selection = edition ? choices(edition,left) : [];
  if (edition && clips[0]?.id === edition.book) selection.push(...clips.map((c) => sound(edition.book, c)));
  const file = selection.find((x) => x.part === part) ?? selection[0];
  function forget() {
    if (pass.current) pass.current.value = '';
    if (repeat.current) repeat.current.value = '';
  }
  function lock() {
    work.current?.abort();
    wait(false);
    set(undefined);
    list([]);
    show(undefined);
    search('');
    forget();
    confirm('');
    tell('');
    fail('');
  }
  useEffect(() => {
    const update = () => network(navigator.onLine);
    const hide = () => {
      lock();
      supply([]);
      load([]);
    };
    const visibility = () => {
      if (document.hidden) hide();
      else {
        update();
        again((n) => n + 1);
        if (compatible())
          void exists()
            .then(init)
            .catch(() => {});
      }
    };
    const back = (e: PageTransitionEvent) => {
      if (e.persisted) visibility();
    };
    const ready = (e: Event) => {
      e.preventDefault();
      install(e as Prompt);
    };
    const installed = () => {
      install(undefined);
      tell('Приложение установлено.');
    };
    update();
    allow(compatible());
    if (compatible()) {
      void Promise.all([exists(), loaded()])
        .then(([has, ok]) => {
          init(has);
          enable(ok);
        })
        .catch(() => allow(false));
      if (typeof BroadcastChannel !== 'undefined') {
        const pipe = (channel.current = new BroadcastChannel('dm.offline.changes'));
        pipe.onmessage = () => {
          lock();
          void exists().then(init);
          void loaded().then(enable);
        };
      }
    }
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    window.addEventListener('beforeinstallprompt', ready);
    window.addEventListener('appinstalled', installed);
    window.addEventListener('pagehide', hide);
    window.addEventListener('pageshow', back);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      work.current?.abort();
      channel.current?.close();
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
      window.removeEventListener('beforeinstallprompt', ready);
      window.removeEventListener('appinstalled', installed);
      window.removeEventListener('pagehide', hide);
      window.removeEventListener('pageshow', back);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, []);
  useEffect(() => {
    const c = new AbortController();
    sourceFail('');
    if (connected && !document.hidden)
      available(c.signal)
        .then((rows) => {
          if (c.signal.aborted) return;
          const wanted = new URLSearchParams(location.search).get('book');
          const found = rows.find((p) => p.book === wanted);
          supply(rows);
          pick((last) => (rows.some((p) => id(p) === last) ? last : found ? id(found) : ''));
          if (wanted && !found) sourceFail('Издание не найдено. Выберите другое в списке.');
        })
        .catch(() => {
          if (!c.signal.aborted)
            sourceFail('Сервер недоступен. Уже загруженные файлы можно открыть с устройства.');
        });
    else supply([]);
    return () => c.abort();
  }, [connected, refresh]);
  useEffect(() => {
    const c = new AbortController();
    load([]);
    choose('book');
    if (edition?.practice && connected)
      api<Example[]>(`/api/editions/${edition.book}/practice`, undefined, c.signal)
        .then((rows) => {
          if (!c.signal.aborted) load(rows);
        })
        .catch(() => {
          if (!c.signal.aborted)
            sourceFail('Не удалось загрузить список упражнений. Проверьте соединение и обновите список.');
        });
    return () => c.abort();
  }, [edition?.book, edition?.version, connected, refresh]);
  async function busy(fn: (signal: AbortSignal) => Promise<void>) {
    if (pending) return;
    work.current?.abort();
    const ctrl = (work.current = new AbortController());
    wait(true);
    tell('');
    fail('');
    confirm('');
    try {
      await fn(ctrl.signal);
    } catch (e) {
      if (!ctrl.signal.aborted) fail(failure(e));
    } finally {
      if (!ctrl.signal.aborted) wait(false);
    }
  }
  async function openShelf(signal: AbortSignal) {
    const secret = pass.current?.value ?? '',
      second = repeat.current?.value;
    forget();
    if (!registered && secret !== second) throw Error('Пароли не совпадают. Введите их ещё раз.');
    const shelf = registered ? await unlock(secret) : await create(secret);
    signal.throwIfAborted();
    init(true);
    const rows = await files(shelf);
    signal.throwIfAborted();
    list(rows);
    set(shelf);
    tell(registered ? 'Полка открыта.' : 'Полка готова. Теперь выберите нужные файлы.');
  }
  function save(item: Choice) {
    if (!vault || !edition) return;
    void busy(async (signal) => {
      const bytes = await copy(item, signal);
      signal.throwIfAborted();
      const same = entries.find(
        (e) => e.book === edition.book && e.version === edition.version && e.part === item.part,
      );
      const info = {
        book: edition.book,
        title: edition.title + ' · ' + item.title,
        version: edition.version,
        part: item.part,
        kind: item.kind,
      };
      const entry = await put(vault, info, bytes, same?.id);
      signal.throwIfAborted();
      list([entry, ...entries.filter((e) => e.id !== entry.id)]);
      tell('Добавлено в полку · ' + entry.title);
    });
  }
  function open(item: Entry) {
    if (!vault) return;
    void busy(async (signal) => {
      const data = await content(vault, item.id);
      signal.throwIfAborted();
      show({ item, data });
    });
  }
  function savePage(page: number) {
    if (!vault || !view) return;
    void busy(async (signal) => {
      await bookmark(vault, view.item, page);
      signal.throwIfAborted();
      list(entries.map((v) => (v.id === view.item.id ? { ...v, page } : v)));
      tell('При следующем открытии перейдём на страницу ' + page + '.');
    });
  }
  const filtered = entries.filter((item) => clean(item.title + ' ' + item.book).includes(clean(q.trim())));
  const existing = entries.some(
    (e) => e.book === edition?.book && e.version === edition?.version && e.part === file?.part,
  );
  const total = entries.reduce((n, e) => n + e.bytes, 0);
  return (
    <div className="dm-school of-page">
      <header className="dm-band dark grain">
        <div className="wrap">
          <div>
            <p className="dm-tag">Учебные материалы</p>
            <h1>
              Без <em>интернета</em>
            </h1>
            <p>
              Сохраните книги, тетради и нужные записи до поездки. Откройте эту страницу в том же браузере,
              когда сети не будет.
            </p>
          </div>
          <a className="dm-under" href="/school/">
            Кабинет ученика ↗
          </a>
        </div>
      </header>
      <div className="wrap of-main">
        <section className="of-kit">
          <div>
            <h2>Весь курс одним архивом</h2>
            <p>
              Для компьютера можно скачать любую из 30 программ вместе с озвучкой, видео и тренажёрами. После
              распаковки откройте index.html в браузере.
            </p>
          </div>
          <a className="btn ink" href="/school/courses/">
            Выбрать курс ↗
          </a>
        </section>
        <div className="dm-row of-banner">
          <div>
            <b>{connected ? 'Сеть подключена' : 'Без сети'}</b>
            <span>
              {' '}
              ·{' '}
              {ready
                ? 'Приложение готово к работе без сети'
                : supported === false
                  ? 'Сохранение в файлы'
                  : 'Автономный режим не подготовлен'}
            </span>
          </div>
          {vault && (
            <div className="dm-options">
              <button onClick={lock}>Закрыть полку</button>
            </div>
          )}
        </div>
        <div className="of-feedback">
          <p role="status">{pending ? 'Подождите…' : message}</p>
          {error && (
            <p role="alert" className="dm-fault">
              {error}
            </p>
          )}
        </div>
        {view ? (
          <Reader
            file={view}
            close={() => {
              show(undefined);
              tell('');
            }}
            mark={savePage}
          />
        ) : (
          <>
            <div className="of-content">
              <section>
                {supported === false ? (
                  <>
                    <h2>Забрать файлы</h2>
                    <p>
                      Для приложения нужен HTTPS или localhost и разрешение сохранять данные сайта. Здесь можно
                      скачать PDF и WAV. Они будут в папке загрузок устройства.{' '}
                      <a href="/school/device/">Помощь с подключением ↗</a>
                    </p>
                  </>
                ) : !ready ? (
                  <>
                    <h2>Возьмите с собой</h2>
                    <p>
                      PDF и аудио можно скачать сразу. Для чтения внутри приложения без сети подготовьте его и
                      придумайте пароль для локальных копий.
                    </p>
                    {supported && (
                      <button
                        disabled={pending || !connected}
                        className="btn ink"
                        onClick={() =>
                          void busy(async () => {
                            await prepare();
                            enable(true);
                            tell('Приложение сохранено. Теперь подготовьте файлы.');
                          })
                        }
                      >
                        Подготовить приложение
                      </button>
                    )}
                  </>
                ) : !vault ? (
                  <>
                    <h2>{registered ? 'Открыть полку' : 'Новая полка'}</h2>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void busy(openShelf);
                      }}
                    >
                      <label>
                        Локальный пароль
                        <input
                          required
                          autoComplete="off"
                          type="password"
                          minLength={10}
                          maxLength={200}
                          ref={pass}
                        />
                      </label>
                      {!registered && (
                        <label>
                          Повторите пароль
                          <input
                            required
                            autoComplete="off"
                            type="password"
                            minLength={10}
                            maxLength={200}
                            ref={repeat}
                          />
                        </label>
                      )}
                      <p>
                        Минимум 10 символов. Пароль не отправляется на сервер. Если забудете его, придётся
                        удалить местные копии и скачать файлы заново.
                      </p>
                      <button className="btn ink" disabled={pending} type="submit">
                        {registered ? 'Открыть полку' : 'Создать полку'}
                      </button>
                    </form>
                  </>
                ) : (
                  <>
                    <h2>На устройстве</h2>
                    <p className="dm-tag">
                      Файлов · {entries.length} · {size(total)}
                    </p>
                    {entries.length > 3 && (
                      <label>
                        Найти сохранённое
                        <input
                          type="search"
                          value={q}
                          onChange={(e) => search(e.currentTarget.value)}
                          maxLength={80}
                        />
                      </label>
                    )}
                    {!filtered.length && (
                      <p>{entries.length ? 'Совпадений нет.' : 'Добавьте файл из списка изданий.'}</p>
                    )}
                    <div className="of-entries">
                      {filtered.map((item) => (
                        <div key={item.id} className="of-item">
                          <b>{item.title}</b>
                          <small>
                            {item.book.toUpperCase()} · v{item.version} · {item.kind.toUpperCase()} ·{' '}
                            {size(item.bytes)}
                            {item.page ? ' · с. ' + item.page : ''}
                          </small>
                          <div className="dm-options">
                            <button disabled={pending} onClick={() => open(item)}>
                              {item.kind === 'wav' ? 'Слушать' : 'Читать'}
                            </button>
                            {ask === item.id ? (
                              <>
                                <button
                                  disabled={pending}
                                  onClick={() =>
                                    void busy(async (signal) => {
                                      await discard(vault, item.id);
                                      signal.throwIfAborted();
                                      list(entries.filter((e) => e.id !== item.id));
                                      tell('Копия удалена.');
                                    })
                                  }
                                >
                                  Подтвердить удаление
                                </button>
                                <button onClick={() => confirm('')}>Отмена</button>
                              </>
                            ) : (
                              <button disabled={pending} onClick={() => confirm(item.id)}>
                                Удалить
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </section>
              <section className="of-choice">
                <h2>Скачать материалы</h2>
                {!connected ? (
                  <p>
                    Подключитесь к сети, чтобы добавить материалы. Сохранённые копии уже можно читать и слушать.
                  </p>
                ) : (
                  <>
                    {sourceError && <p role="alert">{sourceError}</p>}
                    {!sourceError && !edition && <p role="status">Загружаем список…</p>}
                    {edition && (
                      <>
                        <label>
                          Издание
                          <select
                            disabled={pending}
                            value={id(edition)}
                            onChange={(e) => pick(e.currentTarget.value)}
                          >
                            {[true, false].map((practice) => (
                              <optgroup key={String(practice)} label={practice ? 'Книги' : 'Тетради'}>
                                {editions
                                  .filter((x) => x.practice === practice)
                                  .map((x) => (
                                    <option key={id(x)} value={id(x)}>
                                      {practice ? x.book.toUpperCase() + ' · ' : ''}
                                      {x.title}
                                    </option>
                                  ))}
                              </optgroup>
                            ))}
                          </select>
                        </label>
                        <label>
                          Материал
                          <select
                            disabled={pending}
                            value={file?.part}
                            onChange={(e) => choose(e.currentTarget.value)}
                          >
                            {selection.map((x) => (
                              <option key={x.part} value={x.part}>
                                {x.kind.toUpperCase()} · {x.title}
                              </option>
                            ))}
                          </select>
                        </label>
                        <div className="dm-options">
                          {vault && (
                            <button
                              type="button"
                              disabled={pending}
                              className="of-save"
                              onClick={() => save(file)}
                            >
                              {existing ? 'Обновить копию' : 'На полку'}
                            </button>
                          )}
                          <a
                            className="of-export"
                            data-orientation-fixed="" href={file.url}
                            download={edition.book + '-' + file.part + '.' + file.kind}
                          >
                            Скачать {file.kind.toUpperCase()}
                          </a>
                        </div>
                        {edition.practice && (
                          <p>
                            <a href={'/api/editions/' + edition.book + '/audio.zip'}>
                              Всё аудио к книге · ZIP ↗
                            </a>
                          </p>
                        )}
                      </>
                    )}
                    <button
                      type="button"
                      className="dm-under"
                      disabled={pending}
                      onClick={() => again((n) => n + 1)}
                    >
                      Обновить список
                    </button>
                  </>
                )}
              </section>
            </div>
            {supported && (
              <section className="of-help">
                <h2>На главном экране</h2>
                {prompt && ready && (
                  <div className="dm-options">
                    <button
                      onClick={() =>
                        void busy(async () => {
                          await prompt.prompt();
                          const answer = await prompt.userChoice;
                          install(undefined);
                          tell(
                            answer.outcome === 'accepted'
                              ? 'Запрос на установку принят.'
                              : 'Установка отменена.',
                          );
                        })
                      }
                    >
                      Установить приложение
                    </button>
                  </div>
                )}
                <p>
                  Если браузер предлагает установку, выберите её в меню. На iPhone откройте эту страницу в
                  Safari, нажмите «Поделиться», затем «На экран “Домой”». Запустите приложение с иконки и
                  подготовьте полку внутри него.
                </p>
                <p>
                  Перед поездкой откройте сохранённую книгу с выключенной сетью. Приложение установлено для
                  этого адреса и браузера. Другой адрес, приватная вкладка или отдельная иконка могут
                  использовать другое хранилище.
                </p>
                <details>
                  <summary>Что хранится на устройстве</summary>
                  <p>
                    Сохранённые файлы, список и закладки зашифрованы локальным паролем. При сворачивании вкладки
                    полка закрывается. На общем устройстве удалите копии перед передачей.
                  </p>
                  <p>
                    На полке хранятся только выбранные PDF и записи WAV. Очистка данных браузера или нехватка
                    места могут удалить эти копии.
                  </p>
                  <p>
                    Кнопка «Скачать» создаёт отдельный файл без локального пароля. Удаление полки не затрагивает
                    скачанные файлы, прогресс занятий и сохранённые дубли.
                  </p>
                </details>
                {(registered || ready) && (
                  <details>
                    <summary>Управление данными</summary>
                    {ready && (
                      <div className="dm-options">
                        <button
                          disabled={!connected || pending}
                          onClick={() =>
                            void busy(async () => {
                              await prepare();
                              tell('Приложение проверено. Для обновления откройте его снова.');
                            })
                          }
                        >
                          Проверить обновление
                        </button>
                      </div>
                    )}
                    {ask === 'erase' ? (
                      <>
                        <p>
                          Все офлайн-копии, закладки полки и сохранённая оболочка приложения в этом браузере
                          будут удалены.
                        </p>
                        <div className="dm-options">
                          <button
                            disabled={pending}
                            onClick={() =>
                              void busy(async () => {
                                await erase();
                                await removeShell();
                                channel.current?.postMessage('cleared');
                                lock();
                                init(false);
                                enable(false);
                                tell('Локальные копии и кеш приложения удалены.');
                              })
                            }
                          >
                            Удалить все локальные копии
                          </button>
                          <button onClick={() => confirm('')}>Отмена</button>
                        </div>
                      </>
                    ) : (
                      <div className="dm-options">
                        <button disabled={pending} onClick={() => confirm('erase')}>
                          Очистить полку и кеш
                        </button>
                      </div>
                    )}
                  </details>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
