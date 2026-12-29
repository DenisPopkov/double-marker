import { useState, type SubmitEvent } from 'react';
import { BookForm, Dialog } from './Library';
import { Picker } from './Picker';
import { kinds, type Index, type Row } from './catalog';
import { isLesson, limit, movePage, pageOf, progress, safeText, type Textbook, type Page } from './model';
import { jsonBook } from './offline';
import { useWording } from '../orientation/useLeft';

function EditPage({
  page,
  n,
  total,
  original,
  close,
  save,
}: {
  page: Page;
  n: number;
  total: number;
  original?: string;
  close: () => void;
  save: (p: Page, to: number) => void;
}) {
  const [title, rename] = useState(page.title),
    [note, write] = useState(page.note),
    [at, place] = useState(String(n));
  const [error, warn] = useState('');
  const material = isLesson(page);
  function commit(e: SubmitEvent) {
    e.preventDefault();
    const dest = Number(at);
    if (!Number.isInteger(dest) || dest < 1 || dest > total)
      return warn('Укажите место от 1 до ' + total + '.');
    if (!safeText(title, 96) || (!material && !title.trim()) || !safeText(note, 1000))
      return warn('Укажите название раздела и уберите длинные ссылки или данные доступа.');
    save({ ...page, title: title.trim(), note: note.trim() }, dest - 1);
  }
  return (
    <Dialog title={material ? 'Настроить запись' : 'Раздел учебника'} close={close}>
      <form onSubmit={commit} className="tv-form">
        {material && <p>{original}</p>}
        <label>
          {material ? 'Свой заголовок' : 'Название раздела'}
          <input
            value={title}
            onChange={(e) => rename(e.target.value)}
            maxLength={96}
            placeholder={material ? 'Оставить исходный' : 'Например, первая неделя'}
            required={!material}
          />
        </label>
        <label>
          Моя пометка
          <textarea
            value={note}
            rows={4}
            maxLength={1000}
            onChange={(e) => write(e.target.value)}
            placeholder="Что повторить? В каком темпе получилось?"
          />
        </label>
        <label>
          Место в учебнике · от 1 до {total}
          <input
            type="number"
            min={1}
            max={total}
            value={at}
            required
            onChange={(e) => place(e.target.value)}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button type="submit" className="tv-btn tv-dark">
          Сохранить запись
        </button>
      </form>
    </Dialog>
  );
}
type Props = {
  book: Textbook;
  map: Map<string, Row>;
  rows: Row[];
  index: Index;
  saved: Set<string>;
  edit: (newBook: Textbook) => void;
  undo?: () => void;
  drop: () => void;
  fork: () => void;
  read: (id?: string) => void;
  back: () => void;
};
export function Editor({ book, map, index, rows, saved, edit, undo, drop, fork, read, back }: Props) {
  const w = useWording();
  const [modal, show] = useState<'edit' | 'remove' | 'json' | 'add' | ''>('');
  const [editing, change] = useState<Page>();
  const [personal, include] = useState(false);
  const { pages } = book;
  const count = pages.length,
    { done, total, next } = progress(book);
  const missing = pages.some((p) => isLesson(p) && !map.has(p.ref));
  const allowed = total > 0 && !missing;
  const current = editing ? pages.indexOf(editing) : -1;
  const list = (pages: Page[]) => edit({ ...book, pages });
  const close = () => show('');
  function save(p: Page, to: number) {
    const copy = pages.slice();
    if (current < 0) copy.push(p);
    else copy[current] = p;
    list(movePage(copy, current < 0 ? count : current, to));
    change(undefined);
  }
  function move(i: number, to: number) {
    list(movePage(pages, i, to));
    requestAnimationFrame(() =>
      document.getElementById('tv-row-' + pages[i].id)?.scrollIntoView({ block: 'nearest' }),
    );
  }
  function copy(i: number) {
    if (count >= limit) return;
    const item = pages[i];
    const next = pages.slice();
    next.splice(i + 1, 0, { ...pageOf(item.ref, item.title), note: item.note });
    list(next);
  }
  return (
    <div className="tv-editor">
      <div className="tv-nav">
        <button type="button" className="tv-link" onClick={back}>
          ← Моя полка
        </button>
        <div className="tv-row">
          <button type="button" className="tv-link" onClick={() => show('edit')}>
            Обложка
          </button>
          <button type="button" className="tv-link" onClick={fork}>
            Создать копию
          </button>
          <button
            type="button"
            className="tv-link"
            onClick={() => {
              include(false);
              show('json');
            }}
          >
            Сохранить JSON
          </button>
          <button type="button" className="tv-link tv-danger" onClick={() => show('remove')}>
            Удалить учебник
          </button>
        </div>
      </div>
      <div className="tv-cover" data-hue={book.color}>
        <div>
          <div className="tv-kicker">● ● &nbsp; Личный учебник</div>
          <h1>{book.title}</h1>
          {book.goal && <p>{book.goal}</p>}
        </div>
        <div className="tv-read">
          <span>
            Пройдено {done} из {total}
          </span>
          <progress max={total || 1} value={done} aria-label="Пройденные материалы" />
          {next && (
            <button type="button" disabled={!allowed} className="tv-btn tv-dark" onClick={() => read(next)}>
              {done ? 'Продолжить' : 'Начать занятие'} →
            </button>
          )}
          <button type="button" className="tv-btn" disabled={!allowed} onClick={() => read()}>
            Читать и скачать
          </button>
        </div>
      </div>
      <section className="tv-composition">
        <div className="tv-head">
          <h2>
            Состав{' '}
            <small>
              {count} / {limit}
            </small>
          </h2>
          <div className="tv-row">
            <button type="button" className="tv-link" disabled={!undo} onClick={undo}>
              ↶ Отменить
            </button>
            <button
              type="button"
              className="tv-btn"
              disabled={count >= limit}
              onClick={() => change(pageOf('section'))}
            >
              Добавить раздел
            </button>
            <button
              type="button"
              className="tv-btn tv-dark"
              disabled={count >= limit}
              onClick={() => show('add')}
            >
              + Материалы
            </button>
          </div>
        </div>
        <p>
          {count >= limit
            ? 'Том заполнен. Для следующих занятий создайте второй учебник.'
            : total
              ? 'Меняйте порядок стрелками. Через «Править» можно задать номер в списке, свой заголовок и пометку.'
              : 'Выберите материалы для первого занятия. Разделом можно отделить одну тему или неделю от другой.'}
        </p>
        {missing && (
          <p role="alert">
            Некоторых материалов уже нет в каталоге. Уберите недоступные записи, чтобы читать и печатать книгу.
          </p>
        )}
        <ol className="tv-list">
          {pages.map((p, i) => {
            const row = map.get(p.ref);
            const title = p.title || (row ? w(row.title) : p.ref);
            return (
              <li key={p.id} className={isLesson(p) ? '' : 'tv-group'} id={'tv-row-' + p.id} data-ref={p.ref}>
                <span className="tv-id">{String(i + 1).padStart(2, '0')}</span>
                <div className="tv-descr">
                  <small>
                    {row
                      ? kinds[row.kind] + ' · ' + w(row.about)
                      : isLesson(p)
                        ? 'Материал недоступен'
                        : 'Раздел'}
                  </small>
                  <strong>{title}</strong>
                  {p.note && <p>{p.note}</p>}
                  {row && (
                    <div className="tv-row">
                      <label>
                        <input
                          type="checkbox"
                          checked={p.done}
                          onChange={() => list(pages.map((v) => (v === p ? { ...p, done: !p.done } : v)))}
                        />
                        Пройдено
                      </label>
                      <a href={row.href} className="tv-link" target="_blank" rel="noreferrer">
                        Источник ↗
                      </a>
                    </div>
                  )}
                </div>
                <div className="tv-controls" role="group" aria-label={'Запись ' + (i + 1) + ' · ' + title}>
                  <div className="tv-stepper">
                    <button
                      type="button"
                      aria-label="Переместить выше"
                      disabled={!i}
                      onClick={() => move(i, i - 1)}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      aria-label="Переместить ниже"
                      disabled={i === count - 1}
                      onClick={() => move(i, i + 1)}
                    >
                      ↓
                    </button>
                  </div>
                  <button type="button" className="tv-link" onClick={() => change(p)}>
                    Править
                  </button>
                  <button type="button" className="tv-link" disabled={count >= limit} onClick={() => copy(i)}>
                    Повторить
                  </button>
                  <button
                    type="button"
                    className="tv-link tv-danger"
                    onClick={() => list(pages.filter((v) => v !== p))}
                  >
                    Убрать
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
        {count > 5 && (
          <div className="tv-row">
            <button className="tv-btn tv-dark" type="button" disabled={!allowed} onClick={() => read()}>
              Читать и скачать
            </button>
            <button className="tv-btn" type="button" disabled={count >= limit} onClick={() => show('add')}>
              + Материалы
            </button>
            <button type="button" className="tv-link" disabled={!undo} onClick={undo}>
              ↶ Отменить
            </button>
          </div>
        )}
      </section>
      <p className="tv-foot">
        Изменения сохраняются в этом браузере. Отметки действуют только в этой подборке. При чтении можно
        скачать HTML со звуком или распечатать учебник с QR-кодами.
      </p>
      {modal === 'edit' && (
        <BookForm
          draft={book}
          heading="Обложка учебника"
          submit="Сохранить обложку"
          ok={(v) => {
            edit(v);
            close();
          }}
          close={close}
        />
      )}
      {modal === 'add' && (
        <Picker
          book={book}
          rows={rows}
          index={index}
          saved={saved}
          close={close}
          add={(values) => {
            list(pages.concat(values.map((ref) => pageOf(ref))));
            close();
          }}
        />
      )}
      {editing && (
        <EditPage
          page={editing}
          original={map.get(editing.ref)?.title}
          n={current < 0 ? count + 1 : current + 1}
          total={current < 0 ? count + 1 : count}
          close={() => change(undefined)}
          save={save}
        />
      )}
      {modal === 'json' && (
        <Dialog title="Сохранить состав" close={close}>
          <p>
            JSON открывается в разделе «Мой учебник». Он содержит название, цель, порядок материалов и ваши
            заголовки. Для чтения без интернета выберите «Читать и скачать».
          </p>
          <label className="tv-row">
            <input type="checkbox" checked={personal} onChange={(e) => include(e.target.checked)} />
            Включить пометки и отметки о прохождении
          </label>
          <button
            className="tv-btn tv-dark"
            type="button"
            onClick={() => {
              jsonBook(book, personal);
              close();
            }}
          >
            Скачать JSON
          </button>
        </Dialog>
      )}
      {modal === 'remove' && (
        <Dialog title="Удалить учебник?" close={close}>
          <p>
            «{book.title}» и пометки в нём исчезнут из этого браузера. Удаление нельзя отменить. Остальные книги
            и избранное сохранятся.
          </p>
          <div className="tv-row">
            <button type="button" className="tv-btn" onClick={close}>
              Оставить
            </button>
            <button
              type="button"
              className="tv-btn tv-dark"
              onClick={() => {
                close();
                drop();
              }}
            >
              Да, удалить
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
