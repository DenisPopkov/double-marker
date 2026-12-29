import { useDeferredValue, useMemo, useRef, useState } from 'react';
import { find, initial, kinds, type Filters, type Index, type Row } from './catalog';
import { limit, type Textbook } from './model';
import { Dialog } from './Library';
import { useWording } from '../orientation/useLeft';

const size = 8;
export function Picker({
  book,
  index,
  rows,
  saved,
  add,
  close,
}: {
  book: Textbook;
  index: Index;
  rows: Row[];
  saved: Set<string>;
  add: (list: string[]) => void;
  close: () => void;
}) {
  const w = useWording();
  const [filters, apply] = useState<Filters>(initial);
  const deferred = useDeferredValue(filters);
  const [page, go] = useState(0),
    [list, update] = useState<string[]>([]);
  const container = useRef<HTMLDivElement>(null);
  const existing = new Set(book.pages.map((p) => p.ref));
  const room = limit - book.pages.length;
  const all = useMemo(() => find(rows, deferred, saved), [rows, deferred, saved]);
  const max = Math.max(1, Math.ceil(all.length / size));
  const pos = Math.min(page, max - 1);
  const results = all.slice(pos * size, (pos + 1) * size);
  function jump(n: number) {
    go(n);
    container.current?.scrollTo(0, 0);
    container.current?.focus({ preventScroll: true });
  }
  function set(delta: Partial<Filters>) {
    apply({ ...filters, ...delta });
    go(0);
    container.current?.scrollTo(0, 0);
  }
  function toggle(ref: string) {
    update((values) =>
      values.includes(ref)
        ? values.filter((r) => r !== ref)
        : values.length >= room
          ? values
          : values.concat(ref),
    );
  }
  const stage = filters.kind === 'stage';
  return (
    <Dialog wide title="Добавить материалы" close={close}>
      <div className="tv-pick-controls">
        <label>
          Поиск
          <input
            placeholder="Например, медиатор или p01.1"
            type="search"
            maxLength={100}
            value={filters.q}
            onChange={(e) => set({ q: e.target.value })}
          />
        </label>
        <label>
          Материал
          <select
            value={filters.kind}
            onChange={(e) => set({ kind: e.target.value as Filters['kind'], book: '', program: '', level: '' })}
          >
            <option value="all">Все виды</option>
            <option value="saved">Моё избранное · {saved.size}</option>
            {Object.entries(kinds).map(([id, name]) => (
              <option value={id} key={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        {stage ? (
          <label>
            Программа
            <select value={filters.program} onChange={(e) => set({ program: e.target.value })}>
              <option value="">Все программы</option>
              {index.programs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <label>
            Книга
            <select
              disabled={['word', 'lesson'].includes(filters.kind)}
              value={filters.book}
              onChange={(e) => set({ book: e.target.value })}
            >
              <option value="">Все книги</option>
              {index.books.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.id.toUpperCase()} · {b.title}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Уровень
          <select
            disabled={filters.kind === 'word'}
            value={filters.level}
            onChange={(e) => set({ level: e.target.value })}
          >
            <option value="">Любой</option>
            {[0, 1, 2, 3, 4].map((n) => (
              <option key={n} value={n}>
                {'L' + n}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="tv-pick-numbers">
        <span role="status">Найдено · {all.length.toLocaleString('ru-RU')}</span>
        <button className="tv-link" type="button" onClick={() => set(initial)}>
          Сбросить фильтры
        </button>
      </div>
      <div ref={container} tabIndex={0} role="region" aria-label="Найденные материалы" className="tv-results">
        {results.map((r) => {
          const stored = existing.has(r.ref),
            i = list.indexOf(r.ref);
          return (
            <div className="tv-result" key={r.ref}>
              <label>
                <input
                  type="checkbox"
                  checked={i >= 0 || stored}
                  disabled={stored || (i < 0 && list.length >= room)}
                  onChange={() => toggle(r.ref)}
                />
                <span className="tv-descr">
                  <small>
                    {kinds[r.kind]} · {w(r.about)}
                  </small>
                  <strong>{w(r.title)}</strong>
                  {stored ? <small>Уже в учебнике</small> : i >= 0 ? <small>В очереди · {i + 1}</small> : null}
                </span>
              </label>
              <a
                title="Открыть источник"
                aria-label={'Открыть источник · ' + w(r.title)}
                href={r.href}
                target="_blank"
                rel="noreferrer"
              >
                ↗
              </a>
            </div>
          );
        })}
        {!results.length && (
          <p>
            {filters.kind === 'saved' && !saved.size
              ? 'В избранном пока нет материалов. Нажмите «На репетицию» в уроке или сохраните термин.'
              : 'Совпадений нет. Попробуйте другое слово или снимите ограничение по книге.'}
          </p>
        )}
      </div>
      <div className="tv-pick-end">
        <div className="tv-stepper">
          <button type="button" aria-label="Предыдущая страница" disabled={!pos} onClick={() => jump(pos - 1)}>
            ←
          </button>
          <span>
            {pos + 1} / {max}
          </span>
          <button
            type="button"
            aria-label="Следующая страница"
            disabled={pos + 1 >= max}
            onClick={() => jump(pos + 1)}
          >
            →
          </button>
        </div>
        <div className="tv-row">
          {list.length > 0 && (
            <button type="button" className="tv-link" onClick={() => update([])}>
              Снять выбор
            </button>
          )}
          <button
            className="tv-btn tv-dark"
            type="button"
            disabled={list.length === 0}
            onClick={() => add(list)}
          >
            Добавить · {list.length} из {room}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
