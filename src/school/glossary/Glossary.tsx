import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { siteUrl } from '../../lib/host';
import { countText } from '../../data/topics';
import {
  indexed,
  findWords,
  clear,
  selected,
  readSaved,
  initialOf,
  savedKey,
  fromURL,
  locationFor,
  type Word,
  type Filters,
} from './model';
import { Article } from './Article';
import '../school.css';
import './glossary.css';

const count = (n: number) => countText(n, 'статья', 'статьи', 'статей');
function reveal() {
  const card = document.querySelector<HTMLElement>('#gl-title');
  card?.focus({ preventScroll: true });
  const box = card?.closest('article');
  if (
    box &&
    (box.getBoundingClientRect().top < 80 || box.getBoundingClientRect().top > window.innerHeight * 0.44)
  )
    box.scrollIntoView({ behavior: 'instant', block: 'start' });
}
type Props = { words: Word[]; sections: string[] };
export function Glossary({ words, sections }: Props) {
  const dictionary = useMemo(() => indexed(words), [words]);
  const map = useMemo(() => new Map(words.map((w) => [w.id, w])), [words]);
  const letters = useMemo(() => [...new Set(words.map((w) => initialOf(w.name)))], [words]);
  const [ready, loaded] = useState(false);
  const [filter, change] = useState<Filters>(clear);
  const [saved, keep] = useState<string[]>([]);
  const [limit, size] = useState(14);
  const [warning, failed] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLElement>(null);
  const results = useMemo(() => findWords(dictionary, filter, saved), [dictionary, filter, saved]);
  const current = selected(words, results, filter);
  const expanded = !!filter.q || !!filter.section || !!filter.initial || filter.saved;
  const [listing, list] = useState(false);
  useEffect(() => {
    const detect = () => {
      const view = fromURL(location.search, words);
      change(view);
      size(14);
      list(false);
    };
    function stored() {
      try {
        keep(readSaved(localStorage.getItem(savedKey), words));
        failed(false);
      } catch {
        failed(true);
      }
    }
    const sync = (event: StorageEvent) => {
      if (event.key === savedKey || event.key === null) stored();
    };
    stored();
    detect();
    loaded(true);
    const deep = new URLSearchParams(location.search);
    if ((deep.has('word') || deep.has('q')) && window.matchMedia('(max-width:740px)').matches)
      requestAnimationFrame(reveal);
    window.addEventListener('popstate', detect);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('popstate', detect);
      window.removeEventListener('storage', sync);
    };
  }, [words]);
  useEffect(() => {
    if (!ready || !current) return;
    const row = panel.current?.querySelector<HTMLElement>('[aria-current="page"]');
    if (row && panel.current) {
      const top = row.offsetTop,
        bottom = top + row.offsetHeight;
      if (top < panel.current.scrollTop || bottom > panel.current.scrollTop + panel.current.clientHeight)
        panel.current.scrollTop = Math.max(0, top - panel.current.clientHeight / 5);
    }
  }, [current, ready, listing]);
  function update(f: Filters, push = false) {
    const url = siteUrl(locationFor(f));
    if (location.pathname + location.search + location.hash !== url) {
      if (push) history.pushState(history.state, '', url);
      else history.replaceState(history.state, '', url);
    }
    change(f);
  }
  function filterBy(f: Partial<Filters>) {
    size(14);
    list(false);
    if (panel.current) panel.current.scrollTop = 0;
    update({ ...filter, word: '', ...f });
  }
  function select(w: Word, reset = false) {
    list(false);
    if (reset) size(14);
    update({ ...(reset ? clear : filter), word: w.id }, true);
    requestAnimationFrame(reveal);
  }
  function open(e: MouseEvent<HTMLAnchorElement>, w: Word, reset = false) {
    if (e.button || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    e.preventDefault();
    select(w, reset);
  }
  function star() {
    if (!current) return;
    const next = saved.includes(current.id) ? saved.filter((id) => id !== current.id) : [...saved, current.id];
    keep(next);
    if (filter.saved && !next.includes(current.id)) filterBy({});
    try {
      localStorage.setItem(savedKey, JSON.stringify(next));
      failed(false);
    } catch {
      failed(true);
    }
  }
  function reset() {
    filterBy(clear);
    input.current?.focus();
  }
  function back() {
    list(true);
    requestAnimationFrame(() => panel.current?.querySelector<HTMLAnchorElement>('a[aria-current],a')?.focus());
  }
  const index = results.findIndex((w) => w.id === current?.id);
  const visible = Math.max(limit, index + 15);
  const near = current?.related.map((id) => map.get(id)!) ?? [];
  return (
    <div className="dm-school gl-app" data-own-controls="">
      <header className="dm-band dark grain">
        <div className="wrap">
          <div>
            <p className="dm-tag">
              {count(words.length)} · {countText(sections.length, 'тема', 'темы', 'тем')}
            </p>
            <h1>
              Музыкальный <em>словарь</em>
            </h1>
            <p>
              Услышьте разницу между двумя нотами, разберите знак в табах или найдите, за что отвечает ручка на
              педали.
            </p>
          </div>
          <div className="gl-printmark" aria-hidden="true">
            <img src="/assets/cut-p100.webp" alt="" width="210" height="210" />
          </div>
        </div>
      </header>
      <div className="wrap gl-desk">
        <form
          className="gl-filter"
          role="search"
          aria-label="Найти термин"
          onSubmit={(e) => {
            e.preventDefault();
            if (results[0]) select(results[0]);
          }}
        >
          <div className="gl-query">
            <label htmlFor="word-query">Термин или обозначение</label>
            <span>
              <input
                id="word-query"
                type="search"
                ref={input}
                value={filter.q}
                disabled={!ready}
                maxLength={100}
                aria-controls="gl-matches"
                placeholder="Баррэ, ♯, XLR…"
                autoComplete="off"
                onChange={(e) => filterBy({ q: e.target.value, initial: '', section: '', saved: false })}
              />
              <button
                type="submit"
                className="btn ink"
                disabled={!ready || !results.length}
                aria-label="Найти и открыть первый результат"
              >
                Найти <span aria-hidden="true">↗</span>
              </button>
            </span>
          </div>
          <label>
            Тема
            <select
              value={filter.section}
              disabled={!ready}
              onChange={(e) => filterBy({ section: e.target.value, initial: '', q: '', saved: false })}
            >
              <option value="">Все темы</option>
              {sections.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label className="gl-mobile">
            Буква
            <select
              value={filter.initial}
              disabled={!ready}
              onChange={(e) => filterBy({ ...clear, initial: e.target.value })}
            >
              <option value="">Все</option>
              {letters.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
          <button
            className="gl-stars"
            aria-label={'Избранное · ' + saved.length}
            disabled={!ready}
            type="button"
            aria-pressed={filter.saved}
            onClick={() => filterBy({ ...clear, saved: !filter.saved })}
          >
            <span aria-hidden="true">★</span>
            <span className="gl-star-name"> Избранное ·</span> {saved.length}
          </button>
        </form>
        <div className="gl-letters" role="group" aria-label="Первая буква">
          <button type="button" disabled={!ready} aria-pressed={!expanded} onClick={reset}>
            Все
          </button>
          {letters.map((l) => (
            <button
              type="button"
              key={l}
              disabled={!ready}
              aria-pressed={filter.initial === l}
              onClick={() => filterBy({ ...clear, initial: filter.initial === l ? '' : l })}
            >
              {l}
            </button>
          ))}
        </div>
        {warning && (
          <p role="alert">
            Браузер не смог сохранить или прочитать избранное. Скопируйте ссылки на нужные статьи.
          </p>
        )}
        {filter.saved && (
          <p className="gl-local">
            Избранное хранится в этом браузере. Нажмите на звезду в статье, чтобы изменить список.
          </p>
        )}
        <div className="gl-grid" data-list={listing ? 'yes' : 'no'}>
          <div className="gl-index">
            {current && (
              <button type="button" className="gl-skip" onClick={reveal}>
                Перейти к статье ↓
              </button>
            )}
            <div className="gl-count">
              <span role="status">{count(results.length)}</span>
              {expanded && (
                <button type="button" onClick={reset}>
                  Сбросить
                </button>
              )}
              {!!results.length && (
                <button
                  type="button"
                  className="gl-toggle-list"
                  aria-expanded={listing}
                  aria-controls="gl-matches"
                  onClick={() => (listing ? list(false) : back())}
                >
                  {listing ? 'К статье ↑' : 'Список ↓'}
                </button>
              )}
            </div>
            <nav id="gl-matches" ref={panel} aria-label="Статьи словаря">
              {results.slice(0, visible).map((w) => (
                <a
                  href={locationFor({ ...filter, word: w.id })}
                  key={w.id}
                  aria-current={current?.id === w.id ? 'page' : undefined}
                  onClick={(e) => open(e, w)}
                >
                  <span>
                    {w.name}
                    {saved.includes(w.id) && <span aria-label="сохранено"> ★</span>}
                  </span>
                  <span aria-hidden="true">↗</span>
                </a>
              ))}
              {results.length > visible && (
                <button
                  className="gl-more"
                  type="button"
                  onClick={() => {
                    size(visible + 18);
                    requestAnimationFrame(() =>
                      panel.current?.querySelectorAll<HTMLAnchorElement>('a')[visible]?.focus(),
                    );
                  }}
                >
                  Показать ещё {Math.min(18, results.length - visible)} ↓
                </button>
              )}
            </nav>
          </div>
          <div className="gl-body">
            {current ? (
              <>
                <Article
                  word={current}
                  key={current.id}
                  active={saved.includes(current.id)}
                  toggle={star}
                  open={(e, w) => open(e, w, true)}
                  near={near}
                />
                {results.length > 1 && index !== -1 && (
                  <nav className="gl-step" aria-label="По списку">
                    {[-1, 1].map((d) => {
                      const w = results[(index + results.length + d) % results.length];
                      return (
                        <a href={locationFor({ ...filter, word: w.id })} key={d} onClick={(e) => open(e, w)}>
                          <small>{d === -1 ? '← Назад' : 'Дальше →'}</small>
                          {w.name}
                        </a>
                      );
                    })}
                  </nav>
                )}
              </>
            ) : (
              <div className="gl-missing">
                <h2>
                  {filter.saved && !saved.length
                    ? 'Сохраните первую статью'
                    : filter.word
                      ? 'Такой статьи нет'
                      : 'Совпадений нет'}
                </h2>
                <p>
                  {filter.saved && !saved.length
                    ? 'В каждой статье есть звезда. Нажмите на неё, чтобы вернуться к слову после занятия.'
                    : 'Попробуйте часть слова, другое написание или одну из тем.'}
                </p>
                <button className="btn ink" type="button" onClick={reset}>
                  Ко всем статьям
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
