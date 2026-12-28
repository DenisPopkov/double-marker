import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { api, problem } from '../../lib/api';
import { Definition } from '../Notebook';
import { toolLinks } from '../tool-report';
import type { StudentShelf } from '../plan';
import { advice } from './personal';
import { prompts, type ChapterRef, type Answer } from './types';
import '../school.css';
import './coach.css';

export function Coach() {
  const [shelf, show] = useState<StudentShelf>(),
    [tip, personalize] = useState<ReturnType<typeof advice>>();
  const [attempt, retry] = useState(0);
  const [message, write] = useState(''),
    [last, save] = useState(''),
    [context, focus] = useState<ChapterRef>();
  const [result, update] = useState<Answer>(),
    [error, fail] = useState(''),
    [busy, wait] = useState(false);
  const [listen, hear] = useState(false),
    [mode, view] = useState(0);
  const task = useRef<AbortController | undefined>(undefined);
  const reference = useRef<HTMLDivElement | null>(null);
  const focusAnswer = useRef(false);
  const edited = useRef(false);
  // Move focus in the commit that displays this answer. A delayed animation
  // frame can otherwise steal the caret from a new question in Safari.
  useLayoutEffect(() => {
    if (result && focusAnswer.current) {
      focusAnswer.current = false;
      reference.current?.focus();
    }
  }, [result]);
  function reset() {
    task.current?.abort();
    focusAnswer.current = false;
    update(undefined);
    hear(false);
    wait(false);
    fail('');
    save('');
    view(0);
  }
  async function ask(s: string, scope = context) {
    const query = s.trim();
    if (query.length < 2 || query.length > 100 || busy) return;
    reset();
    wait(true);
    write(query);
    save(query);
    focusAnswer.current = true;
    if (scope && /покажи пример/i.test(query)) view(3);
    else if (scope && /как выполнить упражнение/i.test(query)) view(1);
    const ctrl = (task.current = new AbortController());
    try {
      const answer = await api<Answer>('/api/school/coach', { query, context: scope }, ctrl.signal);
      if (ctrl.signal.aborted) return;
      update(answer);
    } catch (e) {
      if (!ctrl.signal.aborted) fail(problem(e));
    } finally {
      if (!ctrl.signal.aborted) wait(false);
    }
  }
  useEffect(() => {
    let item: AbortController | undefined;
    const open = async () => {
      item?.abort();
      const ctrl = (item = new AbortController());
      try {
        const booklist = await api<StudentShelf>('/api/school/me', undefined, ctrl.signal);
        if (ctrl.signal.aborted) return;
        show(booklist);
        personalize(advice(booklist));
        if (!task.current && !edited.current) {
          const query = new URLSearchParams(location.search);
          const id = query.get('book'),
            chapter = Number(query.get('chapter'));
          if (id && chapter) {
            const book = booklist.books.find((b) => b.id === id);
            if (!Number.isInteger(chapter) || !book?.chapters?.[chapter - 1]) {
              fail('Такой главы нет. Выберите книгу и главу в списке.');
              return;
            }
            const scope = { book: id, chapter };
            focus(scope);
            void ask('О чём эта глава?', scope);
          }
        }
      } catch (e) {
        if (!ctrl.signal.aborted) fail(problem(e));
      }
    };
    void open();
    return () => item?.abort();
  }, [attempt]);
  useEffect(() => () => task.current?.abort(), []);
  useEffect(() => {
    if (!shelf) return;
    const refresh = () => personalize(advice(shelf));
    window.addEventListener('pageshow', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('pageshow', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [shelf]);
  const book = shelf?.books.find((b) => b.id === context?.book);
  const card = result?.card,
    weak = tip?.weak;
  return (
    <div className="dm-school co-page">
      <header className="dm-band dark grain">
        <div className="wrap">
          <div>
            <p className="dm-tag">Вопрос гитариста</p>
            <h1>
              Разберём <em>вместе</em>
            </h1>
            <p>
              Опишите, что слышите или что не получается. Помощник подберёт объяснение и упражнение по вашей
              теме.
            </p>
          </div>
          <a className="dm-under" href="/school/">
            Кабинет ученика ↗
          </a>
        </div>
      </header>
      <div className="wrap co-grid">
        <div className="co-main">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const value = new FormData(e.currentTarget).get('question');
              if (typeof value === 'string') void ask(value);
            }}
          >
            <div className="co-scope">
              <label>
                Где искать
                <select
                  value={book?.id ?? ''}
                  disabled={busy}
                  onChange={(e) => {
                    reset();
                    focus(e.currentTarget.value ? { book: e.currentTarget.value, chapter: 1 } : undefined);
                  }}
                >
                  <option value="">Во всей библиотеке</option>
                  {shelf?.books.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.id.toUpperCase()} · {b.title}
                    </option>
                  ))}
                </select>
              </label>
              {book && (
                <label>
                  Глава
                  <select
                    disabled={busy}
                    value={context?.chapter}
                    onChange={(e) => {
                      reset();
                      focus({ book: book.id, chapter: Number(e.currentTarget.value) });
                    }}
                  >
                    {book.chapters?.map((t, k) => (
                      <option key={k} value={k + 1}>
                        {k + 1}. {t}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            <label>
              Ваш вопрос
              <textarea
                name="question"
                required
                minLength={2}
                maxLength={100}
                value={message}
                rows={2}
                placeholder="Например, почему глохнет соседняя струна?"
                onFocus={() => {
                  focusAnswer.current = false;
                }}
                onChange={(e) => {
                  focusAnswer.current = false;
                  edited.current = true;
                  write(e.currentTarget.value);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    void ask(e.currentTarget.value);
                  }
                }}
              />
            </label>
            <div className="dm-row">
              <button type="submit" className="btn ink" disabled={busy || message.trim().length < 2}>
                {busy ? 'Ищу…' : 'Найти ответ ↗'}
              </button>
              {message && (
                <button
                  type="button"
                  className="dm-under"
                  onClick={() => {
                    write('');
                    reset();
                  }}
                >
                  Очистить
                </button>
              )}
            </div>
            <p className="dm-caption">
              Поиск по тексту и словарю сайта. Вопрос отправляется только на этот сервер. Журнал, записи и
              заметки к вопросу не прикладываются.
            </p>
          </form>
          {error && (
            <p role="alert" className="dm-fault">
              {error}{' '}
              {last ? (
                <button type="button" onClick={() => void ask(last)}>
                  Повторить вопрос
                </button>
              ) : (
                !shelf && (
                  <button
                    type="button"
                    onClick={() => {
                      fail('');
                      retry((x) => x + 1);
                    }}
                  >
                    Загрузить список ещё раз
                  </button>
                )
              )}
            </p>
          )}
          {result && (
            <div ref={reference} tabIndex={-1} className="co-result">
              {card ? (
                <article>
                  <p className="dm-tag">По вопросу «{last}»</p>
                  <h2>{card.title}</h2>
                  <p>
                    <a href={card.href}>{card.source} ↗</a>
                  </p>
                  <div className="dm-options">
                    {['Коротко', 'Попробовать', 'Проверить', 'Пример'].map(
                      (m, k) =>
                        (k !== 3 || card.example) && (
                          <button onClick={() => view(k)} aria-pressed={mode === k} key={m}>
                            {m}
                          </button>
                        ),
                    )}
                  </div>
                  <div aria-live="polite" className="co-answer">
                    <p>
                      {mode === 1
                        ? card.exercise
                        : mode === 2
                          ? card.check
                          : mode === 3 && card.example
                            ? card.example
                            : card.body}
                    </p>
                  </div>
                  {card.term && (
                    <div className="dm-options">
                      <button onClick={() => hear(true)}>Слушать пример</button>
                    </div>
                  )}
                  {card.term && listen && <Definition term={card.term} close={() => hear(false)} />}
                  <div className="co-links">
                    <a className="dm-under" href={card.practice}>
                      {card.href.includes('/doctor/') ? 'Пройти диагностику' : 'Открыть практику'} ↗
                    </a>
                    {card.context && (
                      <a
                        className="dm-under"
                        href={
                          '/school/practice/?book=' + card.context.book + '&chapter=' + card.context.chapter
                        }
                      >
                        Репетиция по TAB ↗
                      </a>
                    )}
                    {card.next && (
                      <button
                        className="dm-under"
                        onClick={() => {
                          focus(card.next);
                          void ask('О чём следующая глава?', card.next);
                        }}
                      >
                        Следующая глава →
                      </button>
                    )}
                  </div>
                </article>
              ) : (
                <article>
                  <h2>Точного ответа нет</h2>
                  <p>Уточните приём, номер струны или устройство. Попробуйте короткий вопрос из списка.</p>
                  <p>
                    <a href={'/search/?q=' + encodeURIComponent(last)}>Поискать в материалах ↗</a>
                  </p>
                </article>
              )}
              {!!result.also.length && (
                <div className="co-related">
                  <h3>Ещё по теме</h3>
                  {result.also.map((h) => (
                    <a key={h.href} href={h.href}>
                      <small>{h.label}</small>
                      <b>{h.title} ↗</b>
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
          <div className="co-examples">
            <h3>{book ? 'Вопросы по главе' : 'Часто спрашивают'}</h3>
            <div className="dm-options">
              {(book ? ['О чём эта глава?', 'Покажи пример', 'Как выполнить упражнение?'] : prompts).map(
                (t) => (
                  <button
                    key={t}
                    disabled={busy}
                    onClick={() => {
                      void ask(t);
                    }}
                  >
                    {t}
                  </button>
                ),
              )}
            </div>
          </div>
        </div>
        <aside className="co-side">
          <p className="dm-tag">По вашему журналу</p>
          <h2>Что дальше</h2>
          {tip && (
            <>
              <p>
                {tip.instrument} · {tip.focus} · {tip.minutes} мин
              </p>
              {weak && (
                <div className="co-retry">
                  <b>
                    {toolLinks[weak.tool][0]} · {weak.latest.score}%
                  </b>
                  <p>{toolLinks[weak.tool][2]}</p>
                  <a className="dm-under" href={toolLinks[weak.tool][1]}>
                    Повторить ↗
                  </a>
                </div>
              )}
              {!weak && tip.repeat && (
                <p>
                  За последние занятия вы отметили трудность в разделе «{tip.repeat}». Начните с короткого
                  повтора.
                </p>
              )}
              {tip.plan.map((row, i) => (
                <a className="co-step" key={i} href={row.href}>
                  <small>{row.time} мин</small>
                  <b>{row.title} ↗</b>
                  <span>{row.tip}</span>
                </a>
              ))}
              <a className="dm-under" href="/school/#today">
                Изменить цель и время ↗
              </a>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
