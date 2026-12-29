import { useEffect, useState } from 'react';
import { readLocal } from '../local';
import { fileSize } from '../../lib/file-size';
import type { EditionRef } from './edition-index';
import { voiceKey, voicePath, playTime, type Place } from './listening';
import '../school.css';
import './archive.css';
import './audiobooks.css';

type RecordBook = EditionRef & {
  starts: number[];
  duration: number;
  size: number;
  image: string;
  colour: string;
  series: string;
};
const normalized = (s: string) =>
  s
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replace(/[^\p{L}0-9♯♭]+/gu, ' ')
    .trim();
function href(book: RecordBook, n: number) {
  return book.url + '?chapter=' + n + '&listen=1#audiobook';
}
const resume = (b: RecordBook) => {
  const { position } = readLocal<Partial<Place>>(voiceKey(b.id), {});
  return position && Number.isInteger(position) && position > 0 && position < b.duration ? position : 0;
};
export function Audiobooks({ books }: { books: RecordBook[] }) {
  // Server HTML arrives before the filters have handlers. Only enable them
  // once the first local listening positions have been read.
  const [times, setTimes] = useState<Record<string, number> | null>(null);
  const [q, search] = useState(''),
    [series, filter] = useState(''),
    [order, sort] = useState('all');
  const [limit, show] = useState(12);
  useEffect(() => {
    const refresh = () => setTimes(Object.fromEntries(books.map((b) => [b.id, resume(b)])));
    refresh();
    window.addEventListener('storage', refresh);
    window.addEventListener('pageshow', refresh);
    return () => {
      window.removeEventListener('storage', refresh);
      window.removeEventListener('pageshow', refresh);
    };
  }, [books]);
  const needle = normalized(q);
  const match = (s: string) => needle.split(' ').every((piece) => normalized(s).includes(piece));
  const available = books
    .filter((b) => !series || b.series === series)
    .filter((b) => order !== 'started' || times?.[b.id])
    .flatMap((b) => {
      const chapters = b.chapters.map((label, i) => ({ label, n: i + 1 })).filter(({ label }) => match(label));
      return match(b.title + ' ' + b.id) || chapters.length ? [{ b, chapters }] : [];
    });
  if (order === 'short') available.sort((a, b) => a.b.duration - b.b.duration);
  if (order === 'long') available.sort((a, b) => b.b.duration - a.b.duration);
  const duration = books.reduce((s, b) => s + b.duration, 0);
  return (
    <div className="dm-school rd-saved vb-library" data-own-controls="">
      <header className="dm-band dark grain">
        <div className="wrap">
          <div>
            <a className="dm-tag" href="/school/#saved">
              Мои занятия
            </a>
            <h1>
              Гитара <em>на слух</em>
            </h1>
            <p>
              Найдите главу и включите голос в читалке. Если гитара под рукой, поставьте запись на паузу и
              сыграйте пример.
            </p>
          </div>
          <div className="rd-counts">
            <div>
              <b>{books.length}</b>
              <span>Аудиокниги</span>
            </div>
            <div>
              <b>{books.reduce((n, b) => n + b.chapters.length, 0)}</b>
              <span>Главы</span>
            </div>
            <div>
              <b>
                {Math.floor(duration / 3600000)} ч {Math.floor(duration / 60000) % 60} мин
              </b>
              <span>Время звучания</span>
            </div>
          </div>
        </div>
      </header>
      <div className="wrap rd-archive">
        <div className="rd-search" aria-busy={!times}>
          <label>
            Книга или глава
            <input
              type="search"
              disabled={!times}
              maxLength={128}
              value={q}
              onChange={(e) => {
                search(e.target.value);
                show(12);
              }}
              placeholder="Например, каподастр"
            />
          </label>
          <label>
            Серия
            <select
              disabled={!times}
              value={series}
              onChange={(e) => {
                filter(e.target.value);
                show(12);
              }}
            >
              <option value="">Все серии</option>
              {[...new Set(books.map((b) => b.series))].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Показать
            <select
              disabled={!times}
              value={order}
              onChange={(e) => {
                sort(e.target.value);
                show(12);
              }}
            >
              <option value="all">По порядку</option>
              <option value="started">Только начатые</option>
              <option value="short">Сначала короткие</option>
              <option value="long">Сначала длинные</option>
            </select>
          </label>
          <button
            type="button"
            disabled={!times}
            onClick={() => {
              filter('');
              sort('all');
              search('');
              show(12);
            }}
          >
            Сбросить
          </button>
        </div>
        <div className="rd-summary">
          <strong role="status">
            Найдено книг — {available.length} из {books.length}
          </strong>
          <a className="dm-under" href="/school/notes/">
            Мои заметки ↗
          </a>
        </div>
        {!available.length && (
          <p>
            {order === 'started'
              ? 'Здесь появятся аудиокниги, которые вы начали слушать в этом браузере.'
              : 'Попробуйте одно слово или выберите все серии.'}
          </p>
        )}
        {available.slice(0, limit).map(({ b, chapters }) => {
          const position = times?.[b.id] || 0;
          const ch = b.starts.filter((v) => position >= v).length;
          return (
            <article className="vb-book" key={b.id}>
              <div className="vb-art" style={{ backgroundColor: b.colour }} aria-hidden="true">
                <img src={b.image} loading="lazy" width="76" height="92" alt="" />
              </div>
              <div>
                <p className="vb-meta">
                  {b.id.toUpperCase()} · {b.series} · {playTime(b.duration)}
                </p>
                <h2>
                  <a href={href(b, ch)}>{b.title}</a>
                </h2>
                {position > 0 && (
                  <a className="vb-time" href={href(b, ch)}>
                    Продолжить главу {ch} с {playTime(position - b.starts[ch - 1])} ↗
                  </a>
                )}
                <details key={needle}>
                  <summary>
                    {needle && chapters.length
                      ? 'Совпадения в главах · ' + chapters.length
                      : 'Оглавление · ' + b.chapters.length}
                  </summary>
                  <ol>
                    {(chapters.length ? chapters : b.chapters.map((label, i) => ({ label, n: i + 1 }))).map(
                      ({ label, n }) => (
                        <li key={n}>
                          <a href={href(b, n)}>
                            <span>
                              {n}. {label}
                            </span>
                            <small>{playTime((b.starts[n] ?? b.duration) - b.starts[n - 1])}</small>
                          </a>
                        </li>
                      ),
                    )}
                  </ol>
                </details>
              </div>
              <div className="vb-links">
                <a href={href(b, ch)}>Открыть плеер ↗</a>
                <a download={'DoubleMarker-' + b.id + '.mp3'} href={voicePath(b.id)}>
                  MP3 · {fileSize(b.size)} ↓
                </a>
              </div>
            </article>
          );
        })}
        {!times && (
          <section className="vb-downloads" aria-label="Все аудиокниги в MP3">
            <h2>Скачать запись без плеера</h2>
            <p>Выберите книгу по номеру или найдите её название через поиск на странице.</p>
            <ul>
              {books.map((book) => (
                <li key={book.id}>
                  <a download={'DoubleMarker-' + book.id + '.mp3'} href={voicePath(book.id)}>
                    {book.id.toUpperCase()} · {book.title}{' '}
                    <small>
                      MP3 · {playTime(book.duration)} · {fileSize(book.size)} ↓
                    </small>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
        {times && available.length > limit && (
          <div className="vb-more">
            <button type="button" onClick={() => show(limit + 12)}>
              Ещё {Math.min(12, available.length - limit)}
            </button>
            <button type="button" onClick={() => show(books.length)}>
              Показать все
            </button>
          </div>
        )}
        <p className="rd-backup">
          Речь синтезирована на русском. В MP3 входят теория, примеры и формулировки заданий. Ноты, записи
          гитары, тренажёры и проверка ответов — в читалке. Плеер помнит место остановки в этом браузере.
        </p>
      </div>
    </div>
  );
}
