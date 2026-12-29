import {useWording} from '../school/orientation/useLeft';
import {siteUrl} from '../lib/host';
import { useState } from 'react';
import type { BookDetails } from './model';
import { locate, type Destination } from './locator';

export function Contents({
  book,
  current,
  go,
  close,
}: {
  book: BookDetails;
  current?: number;
  go: (p: Destination) => void;
  close: () => void;
}) {
  const word=useWording();
  const [query, search] = useState('');
  const [limit, more] = useState(18);
  const results = locate(book, query);
  const filtering = !!query.trim();
  const link = (p: Destination) => '?view=print&paper=' + p.page;
  return (
    <nav className="ac-contents" id="ac-sections" aria-label="Оглавление">
      <div className="ac-find">
        <input
          type="search"
          aria-label="Найти в книге"
          enterKeyHint="search"
          autoComplete="off"
          spellCheck={false}
          placeholder="Тема, страница или код записи"
          value={query}
          onChange={(e) => {
            search(e.target.value);
            more(18);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === 'Escape' && !filtering) close();
            if (e.key === 'Enter' && filtering && results.length) {
              const first = results[0];
              if (first.printOnly) location.assign(siteUrl(link(first)));
              else go(first);
            }
          }}
        />
        <span role="status">
          {filtering
            ? results.length
              ? 'Найдено · ' + results.length
              : 'Совпадений нет. Проверьте название или номер.'
            : 'Например, «глава 2», «задание 3» или «01-A01»'}
        </span>
      </div>
      {results.slice(0, filtering ? limit : results.length).map((p) => {
        const number = String(p.chapter).padStart(2, '0');
        if (!filtering)
          return (
            <button
              type="button"
              key={p.chapter}
              aria-current={current === p.chapter ? 'step' : undefined}
              onClick={() => go(p)}
            >
              <b>{number}</b> {word(p.title)}
              <small>стр. {p.page}</small>
            </button>
          );
        return (
          <div className="ac-found" key={p.page}>
            {p.printOnly ? (
              <a className="ac-page-only" href={link(p)}>
                {word(p.title)}
                <small>стр. {p.page} ↗</small>
              </a>
            ) : (
              <>
                <button type="button" onClick={() => go(p)}>
                  <span>
                    <small>
                      {p.code ? 'Запись ' + p.code + ' · ' : ''}Глава {number}
                      {p.leaf ? ' · Лист ' + p.leaf : ''}
                    </small>
                    {word(p.title)}
                  </span>
                </button>
                <a href={link(p)} aria-label={'Открыть страницу ' + p.page + ' в PDF'}>
                  стр. {p.page} ↗
                </a>
              </>
            )}
          </div>
        );
      })}
      {filtering && results.length > limit && (
        <button className="ac-more" type="button" onClick={() => more(limit + 18)}>
          Показать ещё ↓
        </button>
      )}
    </nav>
  );
}
