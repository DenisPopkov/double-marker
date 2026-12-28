import { useEffect, useMemo, useState } from 'react';
import type { EditionRef } from './edition-index';
import type { Chapter } from '../../academy/model';
import { api } from '../../lib/api';
import { storeLocal, today } from '../local';
import { readNote } from '../notes';
import { download } from '../practice/recording';
import {
  annotations,
  excerpts,
  filterPages,
  report,
  type PageMarks,
  type Query,
  type Extract,
} from './archive';
import { inks } from './ink';
import '../school.css';
import './appearance.css';
import './archive.css';
const filters = {
  all: 'Все записи',
  text: 'С заметкой',
  saved: 'В избранном',
  colored: 'С выделениями',
  ...inks,
};
const initial: Query = { book: '', q: '', filter: 'all', sort: 'new' };
function Entry({ record, refresh }: { record: PageMarks; refresh: () => void }) {
  const { note, book, index, href, extracts, title, key } = record;
  const [draft, edit] = useState<string>(),
    [fault, warn] = useState('');
  const [original, track] = useState('');
  function save() {
    const recent = readNote(key);
    if (recent.body !== original) {
      warn('В другой вкладке заметка изменилась. Скопируйте свой текст и откройте её заново.');
      return;
    }
    if (draft === undefined) return;
    if (!storeLocal(key, { ...recent, body: draft, updated: today() })) {
      warn('Браузер не смог сохранить заметку. Скопируйте текст перед выходом.');
      return;
    }
    edit(undefined);
    warn('');
    refresh();
  }
  return (
    <article className="rd-entry">
      <div>
        <div className="dm-tag">
          {book.id.toUpperCase()} · Раздел {index}
        </div>
        <h3>
          <a href={href}>{title} ↗</a>
        </h3>
        <p className="dm-caption">{book.title}</p>
        <p className="dm-caption">
          {note.updated} {note.saved ? ' · В избранном' : ''}
        </p>
      </div>
      <div>
        {extracts.map((x) => (
          <blockquote key={x.section + '-' + x.offset}>
            <a href={x.href}>
              <span>
                {x.name} · {inks[x.ink]} ↗
              </span>
              <mark data-ink={x.ink}>{x.text || 'Перейти к выделению'}</mark>
            </a>
          </blockquote>
        ))}
        {draft === undefined ? (
          <>
            {note.body && <p className="rd-writing">{note.body}</p>}
            <div className="rd-edit">
              <button
                type="button"
                onClick={() => {
                  track(note.body);
                  edit(note.body);
                }}
              >
                {note.body ? 'Изменить заметку' : 'Написать заметку'}
              </button>
              <a href={href + '#my-note'}>К заметке в книге ↗</a>
            </div>
          </>
        ) : (
          <>
            <label>
              Заметка к разделу {index}
              <textarea
                autoFocus
                rows={5}
                maxLength={3000}
                value={draft}
                onChange={(e) => edit(e.target.value)}
              />
            </label>
            <div className="rd-edit">
              <button type="button" onClick={save}>
                Сохранить
              </button>
              <button
                type="button"
                onClick={() => {
                  edit(undefined);
                  warn('');
                }}
              >
                Отменить
              </button>
              <small>{draft.length} / 3000</small>
            </div>
            {fault && <p role="alert">{fault}</p>}
          </>
        )}
      </div>
    </article>
  );
}
export function Annotations({ books }: { books: EditionRef[] }) {
  const [query, set] = useState(initial),
    [limit, more] = useState(24),
    [version, revise] = useState(0);
  const [passages, receive] = useState<Record<string, Extract[]>>({});
  const [status, tell] = useState(''),
    [issue, error] = useState('');
  function refresh() {
    revise((v) => v + 1);
  }
  const all = useMemo(() => (version ? annotations(books) : []), [books, version]);
  useEffect(() => {
    const book = new URLSearchParams(location.search).get('book');
    if (book && books.some((b) => b.id === book)) set({ ...initial, book });
    refresh();
    const sync = (e: StorageEvent) => {
      if (!e.key || e.key.startsWith('dm.note.v1.')) refresh();
    };
    window.addEventListener('storage', sync);
    window.addEventListener('dm:sync', refresh);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('dm:sync', refresh);
    };
  }, [books]);
  const toRead = useMemo(() => all.filter((e) => Object.keys(e.note.highlights).length > 0), [all]);
  useEffect(() => {
    const ctrl = new AbortController();
    receive({});
    error('');
    if (!toRead.length) {
      tell('');
      return;
    }
    const queue = toRead.slice();
    let failed = 0,
      done = 0;
    tell('Открываем выделенные фразы…');
    async function load() {
      while (queue.length && !ctrl.signal.aborted) {
        const entry = queue.shift()!;
        try {
          const chapter = await api<Chapter>(
            `/api/editions/${entry.book.id}/chapters/${entry.index}`,
            undefined,
            ctrl.signal,
          );
          if (ctrl.signal.aborted) return;
          const list = excerpts(entry, chapter);
          if (list.some((x) => !x.text)) failed++;
          receive((prev) => ({ ...prev, [entry.key]: list }));
        } catch {
          if (!ctrl.signal.aborted) failed++;
        }
        done++;
        if (!ctrl.signal.aborted && done < toRead.length)
          tell('Открыто разделов ' + done + ' из ' + toRead.length);
        if (done >= 100 && queue.length) await new Promise((r) => setTimeout(r, 650));
      }
    }
    void Promise.all([load(), load()]).then(() => {
      if (ctrl.signal.aborted) return;
      tell('');
      if (failed)
        error('Не все выделенные фразы удалось открыть. Ссылки на разделы и ваши записи сохранились.');
    });
    return () => ctrl.abort();
  }, [toRead]);
  const records = useMemo(
    () => all.map((e) => ({ ...e, extracts: passages[e.key] ?? excerpts(e) })),
    [all, passages],
  );
  const result = useMemo(() => filterPages(records, query), [records, query]);
  function change(patch: Partial<Query>) {
    const next = { ...query, ...patch };
    set(next);
    more(24);
    if ('book' in patch)
      history.replaceState(null, '', location.pathname + (next.book ? '?book=' + next.book : ''));
  }
  const count = records.reduce((n, e) => n + e.extracts.length, 0);
  const booksWithNotes = new Set(all.map((v) => v.book.id));
  return (
    <div className="dm-school rd-saved" data-own-controls="">
      <header className="dm-band dark grain">
        <div className="wrap">
          <div>
            <a className="dm-tag" href="/school/#saved">
              Мои занятия
            </a>
            <h1>
              Заметки <em>из книг</em>
            </h1>
            <p>
              Нажмите на цветную фразу, чтобы вернуться к её месту в тексте. Здесь собраны записи из этого
              браузера.
            </p>
          </div>
          <div className="rd-counts">
            {[
              ['Книги', booksWithNotes.size],
              ['Разделы', all.length],
              ['Выделения', count],
            ].map(([label, n]) => (
              <div key={label}>
                <b>{n}</b>
                <span>{label}</span>
              </div>
            ))}
          </div>
        </div>
      </header>
      <div className="wrap rd-archive">
        <div className="rd-search">
          <label>
            Найти запись
            <input
              type="search"
              placeholder="Фраза, книга, моя заметка"
              value={query.q}
              maxLength={150}
              onChange={(e) => change({ q: e.target.value })}
            />
          </label>
          <label>
            Книга
            <select value={query.book} onChange={(e) => change({ book: e.target.value })}>
              <option value="">Все книги</option>
              {books
                .filter((b) => booksWithNotes.has(b.id) || query.book === b.id)
                .map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.id.toUpperCase()} · {b.title}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Тип или цвет
            <select
              value={query.filter}
              onChange={(e) => change({ filter: e.target.value as Query['filter'] })}
            >
              {Object.entries(filters).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Порядок
            <select value={query.sort} onChange={(e) => change({ sort: e.target.value as Query['sort'] })}>
              <option value="new">Сначала свежие</option>
              <option value="book">По книгам</option>
            </select>
          </label>
        </div>
        <div className="rd-summary">
          <div role="status">
            {version === 0 ? 'Открываем записи…' : status || 'Найдено разделов · ' + result.length}
          </div>
          <div className="rd-edit">
            <button type="button" onClick={() => change(initial)}>
              Сбросить фильтры
            </button>
            <button
              type="button"
              disabled={!result.length || !!status}
              onClick={() =>
                download(
                  new Blob([report(result, location.origin)], { type: 'text/plain;charset=utf-8' }),
                  'double-marker-notes-' + today() + '.txt',
                )
              }
            >
              Скачать конспект · TXT
            </button>
            <button type="button" disabled={!result.length || !!status} onClick={() => window.print()}>
              Печать
            </button>
          </div>
        </div>
        {issue && (
          <p role="alert">
            {issue}{' '}
            <button type="button" onClick={refresh}>
              Повторить
            </button>
          </p>
        )}
        {result.length > 0 ? (
          <>
            <p className="dm-caption">
              В файл и на печать попадут все найденные разделы с вашими записями. При выборе цвета сохранятся
              только выделения этого цвета.
            </p>
            <div className="rd-results">
              {result.map((e, i) =>
                i < limit ? (
                  <Entry record={e} key={e.key} refresh={refresh} />
                ) : (
                  <article key={e.key} className="rd-print-extra">
                    <h3>
                      {e.book.title} · {e.index}. {e.title}
                    </h3>
                    <p>{e.note.body}</p>
                    {e.extracts.map((x) => (
                      <p key={x.section + x.offset}>
                        {inks[x.ink]} · {x.text}
                      </p>
                    ))}
                  </article>
                ),
              )}
            </div>
            {result.length > limit && (
              <button type="button" onClick={() => more((v) => v + 24)}>
                Показать ещё
              </button>
            )}
          </>
        ) : (
          !!version &&
          !status && (
            <section className="rd-blank">
              <h2>{all.length ? 'Совпадений нет' : 'С чего начать'}</h2>
              <p>
                {all.length
                  ? 'Попробуйте убрать одно из условий поиска.'
                  : 'Откройте главу книги и выделите пальцем или мышью несколько слов. Выберите цвет. Для своих мыслей используйте «Добавить заметку».'}
              </p>
              <a href={books.find((b) => b.id === query.book)?.url || '/books/'} className="btn ink">
                {query.book ? 'Открыть книгу' : 'В библиотеку'} ↗
              </a>
            </section>
          )
        )}
        <p className="rd-backup">
          На другом устройстве откройте <a href="/school/#sync">перенос прогресса</a>. Чтобы перенести свои
          слова, включите текст заметок при создании копии.
        </p>
      </div>
    </div>
  );
}
