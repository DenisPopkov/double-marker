import { atlasLookup, hintFor } from '../glossary/model';
import { useState, useRef, useEffect } from 'react';
import type { BookDetails } from '../../academy/model';
import { byTerm, directory, termKey } from './directory';
import './library-map.css';
type Props = { book: BookDetails; index: number; open: (index: number) => void };
export function LibraryMap({ book, index, open }: Props) {
  const library = book.library!;
  const [query, setQuery] = useState('');
  const [expanded, expand] = useState(false);
  const view = useRef<HTMLElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const raw = termKey(query);
  const match = (s: string) => termKey(s).includes(raw);
  const results = byTerm.filter((x) => match(x.term));
  const chapters = book.contents.flatMap((title, j) => (raw && match(title) ? [j + 1] : []));
  const volume = raw.match(/^p?(\d{1,2})$/);
  const further = raw
    ? library
        .flat()
        .filter((x) =>
          volume ? Number(x.id.slice(1)) === Number(volume[1]) : match([x.id, x.title, x.name].join(' ')),
        )
    : [];
  useEffect(() => {
    if (location.hash === '#guide') view.current?.scrollIntoView({ block: 'start' });
    setQuery('');
    expand(false);
  }, [index]);
  const route = (n: number) => (
    <span>
      гл. {n} · с. {book.starts?.[n - 1]}
    </span>
  );
  function jump(n: number) {
    if (location.hash === '#guide')
      history.replaceState(history.state, '', location.pathname + location.search);
    if (n === index) document.querySelector('.ac-lesson h2')?.scrollIntoView({ block: 'center' });
    else open(n);
  }
  return (
    <section className="library-map" id="guide" ref={view} aria-label="Указатель энциклопедии">
      <header>
        <b>Из главы {index} в библиотеку</b>
        <span>99 книг</span>
      </header>
      <div className="lm-refs">
        {library[index - 1].map((x) => (
          <a key={x.id} href={x.href}>
            <b>
              {x.id} · гл. {x.chapter} · с. {x.page}
            </b>
            <strong>{x.name} ↗</strong>
            <span>{x.title}</span>
          </a>
        ))}
      </div>
      <details>
        <summary>Предметный указатель · {byTerm.length} тем</summary>
        <label>
          Термин, глава или книга
          <input
            type="search"
            ref={field}
            placeholder="Например, бенд или P38"
            value={query}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || !raw || event.nativeEvent.isComposing) return;
              event.preventDefault();
              const exact = results.find(({ term }) => termKey(term) === raw);
              if (exact) jump(exact.chapter);
              else view.current?.querySelector<HTMLElement>('.lm-find button, .lm-find a')?.click();
            }}
            onChange={(e) => {
              setQuery(e.target.value);
              expand(false);
            }}
          />
        </label>
        {!raw && (
          <div className="lm-top">
            {directory[index - 1][1].map((t) => (
              <button
                key={t}
                onClick={() => {
                  setQuery(t);
                  field.current?.focus();
                }}
              >
                {t}
              </button>
            ))}
          </div>
        )}
        <p role="status">
          {raw
            ? 'Совпадений — ' + (results.length + chapters.length + further.length)
            : 'По алфавиту · выберите тему для перехода'}
        </p>
        {!!chapters.length && (
          <div className="lm-find">
            {chapters.map((n) => (
              <button key={n} onClick={() => jump(n)}>
                {book.contents[n - 1]}
                {route(n)}
              </button>
            ))}
          </div>
        )}
        <div className="lm-find">
          {results.slice(0, expanded ? results.length : 12).map(({ term, chapter }) => (
            <div className="lm-term" key={term}>
              <button onClick={() => jump(chapter)}>
                {term}
                {route(chapter)}
              </button>
              <a href={hintFor(atlasLookup(term))} aria-label={'Словарь · ' + term}>
                Словарь ↗
              </a>
            </div>
          ))}
        </div>
        {results.length > 12 && (
          <button className="lm-expand" onClick={() => expand(!expanded)}>
            {expanded ? 'Свернуть список' : 'Показать все темы (' + results.length + ')'}
          </button>
        )}
        {!!further.length && (
          <div className="lm-find">
            {further.map((x) => (
              <a href={x.href} key={x.id}>
                {x.name} ↗
                <span>
                  {x.id} · с. {x.page}
                </span>
              </a>
            ))}
          </div>
        )}
        {raw && !results.length && !chapters.length && !further.length && (
          <button
            className="lm-expand"
            onClick={() => {
              setQuery('');
              field.current?.focus();
            }}
          >
            Вернуться к указателю
          </button>
        )}
      </details>
    </section>
  );
}
