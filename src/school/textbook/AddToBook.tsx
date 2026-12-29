import { useEffect, useId, useRef, useState, type SubmitEvent } from 'react';
import { address, makeBook, pageOf, limit, safeText, sourceCode, type Textbook } from './model';
import { persist, shelf } from './storage';
import './add.css';

export function AddToBook({ item }: { item: string }) {
  const [ready, activate] = useState(false);
  useEffect(() => activate(true), []);
  const dialog = useRef<HTMLDialogElement>(null);
  const [books, setBooks] = useState<Textbook[]>([]);
  const [id, select] = useState(''),
    [name, change] = useState('Мои занятия');
  const [error, tell] = useState(''),
    [created, show] = useState<Textbook>();
  const label = useId();
  const target = books.find((v) => v.id === id);
  const duplicate = target?.pages.some((p) => p.ref === item);
  function open() {
    const { books, blocked } = shelf();
    setBooks(books);
    select(books[0]?.id ?? '');
    show(undefined);
    change('Мои занятия');
    tell(
      blocked
        ? 'Здесь нельзя записывать данные в браузере. Учебник можно собрать на отдельной странице и скачать сразу.'
        : '',
    );
    dialog.current?.showModal();
  }
  function save(e: SubmitEvent) {
    e.preventDefault();
    if (duplicate) return;
    if (!sourceCode(item)) return tell('Этого материала пока нет в каталоге.');
    if (!target && (!safeText(name, 80) || !name.trim()))
      return tell('Введите название без ссылок и данных доступа.');
    const current = target ?? makeBook(name);
    if (current.pages.length >= limit)
      return tell('В этом учебнике уже ' + limit + ' записи. Создайте второй том.');
    const next = { ...current, updated: Date.now(), pages: current.pages.concat(pageOf(item)) };
    try {
      persist(next, target);
      show(next);
      tell('');
    } catch (e) {
      tell((e as Error).message);
    }
  }
  return (
    <>
      <button className="tv-add" disabled={!ready} type="button" aria-haspopup="dialog" onClick={open}>
        + В учебник
      </button>
      <dialog ref={dialog} className="tv-dialog" aria-labelledby={label}>
        <div className="tv-d-head">
          <h2 id={label}>{created ? 'Материал добавлен' : 'В какой учебник?'}</h2>
          <button type="button" aria-label="Закрыть" onClick={() => dialog.current?.close()}>
            ×
          </button>
        </div>
        {created ? (
          <div role="status">
            <p>
              «{created.title}» · запись {created.pages.length}
            </p>
            <a href={address + '?id=' + created.id}>Открыть учебник ↗</a>
          </div>
        ) : (
          <form onSubmit={save}>
            {books.length > 0 && (
              <label>
                Мои учебники
                <select
                  value={id}
                  onChange={(e) => {
                    select(e.target.value);
                    tell('');
                  }}
                >
                  {books.map((b) => (
                    <option value={b.id} key={b.id}>
                      {b.title} · {b.pages.length}
                    </option>
                  ))}
                  <option value="">Создать новый</option>
                </select>
              </label>
            )}
            {!target && (
              <label>
                Название
                <input value={name} maxLength={80} required onChange={(e) => change(e.target.value)} />
              </label>
            )}
            <p>Подборка сохранится в этом браузере. Чтобы перенести её, скачайте файл учебника.</p>
            {error && <p role="alert">{error}</p>}
            {duplicate ? (
              <p role="status">Материал уже есть в этом учебнике.</p>
            ) : (
              <button className="tv-d-submit" type="submit">
                {target ? 'Добавить в конец' : 'Создать и добавить'}
              </button>
            )}
            <a href={target ? address + '?id=' + target.id : address}>
              {target ? 'Открыть учебник' : 'Все учебники'} ↗
            </a>
          </form>
        )}
      </dialog>
    </>
  );
}
