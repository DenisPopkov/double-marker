import { useEffect, useState } from 'react';
import type { SearchResult } from './results';
import { api } from '../lib/api';
import './deep.css';
export function DeepSearch() {
  const [q, set] = useState(''),
    [expanded, show] = useState(false),
    [attempt, retry] = useState(0),
    [state, status] = useState<'loading' | 'error' | 'ready'>('ready'),
    [result, save] = useState<SearchResult>();
  useEffect(() => {
    const field = document.getElementById('topic') as HTMLInputElement | null;
    const search = () => set(field?.value.trim() || '');
    const reset = () => set('');
    search();
    field?.addEventListener('input', search);
    field?.form?.addEventListener('reset', reset);
    window.addEventListener('popstate', search);
    window.addEventListener('pageshow', search);
    return () => {
      field?.removeEventListener('input', search);
      field?.form?.removeEventListener('reset', reset);
      window.removeEventListener('popstate', search);
      window.removeEventListener('pageshow', search);
    };
  }, []);
  useEffect(() => {
    save(undefined);
    show(false);
    if (q.length < 2) {
      status('ready');
      return;
    }
    status('loading');
    const c = new AbortController();
    const timer = window.setTimeout(
      () =>
        api<SearchResult>('/api/school/find', { query: q }, c.signal)
          .then((r) => {
            if (!c.signal.aborted) {
              save(r);
              status('ready');
            }
          })
          .catch(() => {
            if (!c.signal.aborted) status('error');
          }),
      210,
    );
    return () => {
      clearTimeout(timer);
      c.abort();
    };
  }, [q, attempt]);
  if (state === 'loading')
    return (
      <p className="dm-deep dm-query" role="status">
        Ищу внутри книг и уроков…
      </p>
    );
  if (state === 'error')
    return (
      <div className="dm-deep dm-query">
        <p role="alert">Не удалось открыть тексты книг и уроков. Поиск по названиям и словарю доступен.</p>
        <button type="button" onClick={() => retry((n) => n + 1)}>
          Повторить поиск
        </button>
      </div>
    );
  if (result?.exact && !result.hits.length)
    return (
      <p className="dm-deep dm-query" role="status">
        Такого номера нет. Проверьте книгу, главу или страницу. Например, «P04 гл. 1» или «P04 с. 25».
      </p>
    );
  if (!result?.hits.length) return null;
  return (
    <section className="dm-deep">
      <div>
        <h2>Внутри материалов</h2>
        {result.hits.length > 4 && (
          <button type="button" aria-expanded={expanded} onClick={() => show(!expanded)}>
            {expanded ? 'Свернуть' : 'Ещё ' + (result.hits.length - 4) + ' ↓'}
          </button>
        )}
      </div>
      {result.hits.slice(0, expanded ? undefined : 4).map((h) => (
        <a href={h.href} key={h.href}>
          <small>{h.label}</small>
          <strong>{h.title} ↗</strong>
          <span>{h.preview}</span>
        </a>
      ))}
    </section>
  );
}
