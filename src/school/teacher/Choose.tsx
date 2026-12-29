import { useMemo, useEffect, useState } from 'react';
import { filterRows, rows, type Selection, type Volume, recordAt } from './model';
type Props = { latest: number; books: Volume[]; seed?: Selection; add: (selections: Selection[]) => void };
export function Choose({ books, seed, add, latest }: Props) {
  const [q, query] = useState(''),
    [book, select] = useState(seed?.book ?? ''),
    [limit, setLimit] = useState(30);
  useEffect(() => {
    if (seed) select(seed.book);
  }, [seed?.book]);
  const chapters = useMemo(() => rows(books), [books]);
  const results = useMemo(() => filterRows(chapters, book, q), [chapters, q, book]);
  const source = seed && recordAt(books, seed);
  const bookData = books.find((b) => b.id === book);
  return (
    <section id="tc-catalogue" className="tc-find" aria-labelledby="tc-search">
      <p className="dm-tag">01 · Библиотека</p>
      <h2 id="tc-search">Добавьте главы</h2>
      {source && (
        <div className="tc-seed">
          <b>
            Из читалки · {source.book.id.toUpperCase()} / {seed!.chapter}
          </b>
          <p>{source.title}</p>
          <button type="button" className="btn mini" onClick={() => add([seed!])}>
            Добавить эту главу ↓
          </button>
        </div>
      )}
      <label>
        Книга
        <select
          value={book}
          onChange={(e) => {
            select(e.target.value);
            setLimit(30);
          }}
        >
          <option value="">Все книги · {books.length}</option>
          {books.map((b) => (
            <option key={b.id} value={b.id}>
              {b.id.toUpperCase()} · {b.title}
            </option>
          ))}
        </select>
      </label>
      <label>
        Поиск главы
        <input
          type="search"
          placeholder="Например, пульс или P07"
          value={q}
          onChange={(e) => {
            query(e.target.value);
            setLimit(30);
          }}
        />
      </label>
      <div className="tc-between">
        <small role="status">Найдено глав · {results.length}</small>
        {(q || book) && (
          <button
            className="tc-line"
            onClick={() => {
              query('');
              select('');
              setLimit(30);
            }}
          >
            Сбросить
          </button>
        )}
      </div>
      {bookData && !!results.length && (
        <button className="tc-line" data-add-book onClick={() => add(results)}>
          Добавить {q.trim() ? 'совпадения' : 'всю книгу'} · {results.length} ↓
        </button>
      )}
      {latest >= 0 && (
        <div className="tc-next">
          <a className="tc-line" href={'#tc-step-' + latest}>
            К заданию № {latest + 1} ↓
          </a>
          <a className="tc-line" href="#my-syllabus">
            К плану ↓
          </a>
        </div>
      )}
      <div className="tc-results" key={book + '-' + q}>
        {results.slice(0, book ? results.length : limit).map((r) => (
          <article key={r.book + '.' + r.chapter}>
            <div>
              <small>
                {r.book.toUpperCase()} · Глава {r.chapter} · С. {r.volume.starts[r.chapter - 1]}
              </small>
              <h3>{r.title}</h3>
              <p>{r.volume.title}</p>
              <a
                href={r.volume.url + '?chapter=' + r.chapter}
                className="tc-line"
                target="_blank"
                rel="noopener noreferrer"
              >
                Прочитать ↗
              </a>
            </div>
            <button
              type="button"
              className="tc-add"
              aria-label={'Добавить ' + r.book.toUpperCase() + ' · главу ' + r.chapter + ' · ' + r.title}
              title="Добавить в план"
              data-add-chapter={r.book + '.' + r.chapter}
              onClick={() => add([r])}
            >
              +
            </button>
          </article>
        ))}
        {!book && limit < results.length && (
          <button className="tc-line" onClick={() => setLimit(limit + 30)}>
            Следующие главы ↓
          </button>
        )}
        {!results.length && <p>Проверьте запрос или вернитесь ко всем книгам.</p>}
      </div>
    </section>
  );
}
