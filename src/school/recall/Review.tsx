import { useEffect, useMemo, useRef, useState } from 'react';
import { api, problem } from '../../lib/api';
import { storeLocal, today } from '../local';
import { useWording } from '../orientation/useLeft';
import type { StudentShelf } from '../plan';
import {
  plans,
  recallKey,
  recordChanges,
  trial,
  schedule,
  passed,
  validDate,
  plus,
  type Round,
  type Trial,
  type Plan,
} from './clock';
import { library, upcoming, dateText, type Row, type Topic } from './queue';
import { Quiz } from './Quiz';
import '../school.css';
import './review.css';

type Run = { item: Row; round: Round; practice: boolean };
type Result = Run & { knew: boolean; did: boolean; plan?: Plan; error?: string };
const periods = { week: '7 дней', month: '30 дней' };
const filters = {
  all: 'Все темы',
  due: 'Пора проверить',
  next: 'Впереди',
  passed: 'Закреплено',
  undated: 'Без даты',
};
type Filter = keyof typeof filters;
const pad = (n: number) => String(n).padStart(2, '0');
const status = (row: Row) => row.next?.status ?? 'undated';
const format = (t?: Trial) =>
  t ? (passed(t) ? 'Зачёт' : 'Повтор') + ' · ' + dateText(t.date) + ' · попыток ' + t.attempts : '';
function History({ plan }: { plan: Plan }) {
  return (
    <dl className="rc-history">
      <div>
        <dt>Завершение темы</dt>
        <dd>{dateText(plan.start)}</dd>
      </div>
      {(['week', 'month'] as const).map((r) => (
        <div key={r}>
          <dt>{periods[r]}</dt>
          <dd>{format(plan[r]) || dateText(plus(plan.start, r === 'week' ? 7 : 30))}</dd>
          {plan[r] && !passed(plan[r]) && (
            <dd>Доработать {plan[r].knew ? 'практику' : plan[r].did ? 'ответ' : 'обе части'}</dd>
          )}
        </div>
      ))}
    </dl>
  );
}
type EntryProps = { row: Row; now: string; begin: (run: Run) => void; put: (value: string) => void };
function Entry({ row, now, begin, put }: EntryProps) {
  const [started, pick] = useState('');
  const word = useWording(),
    next = row.next;
  const due = next?.status === 'due',
    passedAll = next?.status === 'passed';
  const label = next
    ? passedAll
      ? 'Две проверки пройдены'
      : (next.retry ? 'Ещё одна попытка' : periods[next.round]) +
        ' · ' +
        (next.date === now ? 'сегодня' : dateText(next.date))
    : 'Дата завершения неизвестна';
  return (
    <article className="rc-row" data-ref={row.ref} data-state={status(row)}>
      <div className="rc-row-head">
        <div>
          <p className="dm-tag">{row.about}</p>
          <h3>{word(row.title)}</h3>
          <p className="rc-when">{label}</p>
        </div>
        {due && (
          <button
            className="btn ink"
            type="button"
            onClick={() => begin({ item: row, round: next.round, practice: false })}
          >
            Проверить<span className="rc-sr"> · {word(row.title)}</span> →
          </button>
        )}
      </div>
      {!row.plan && (
        <div className="rc-date">
          <label>
            Когда вы закончили тему?
            <input
              type="date"
              min="1900-01-01"
              max={now}
              value={started}
              onChange={(e) => pick(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="rc-link"
            disabled={!validDate(started) || started > now}
            onClick={() => put(started)}
          >
            Составить график
          </button>
          <button type="button" className="rc-link" onClick={() => put(now)}>
            Начать сегодня
          </button>
        </div>
      )}
      <details>
        <summary>График и тренировка</summary>
        {row.plan && <History plan={row.plan} />}
        {next && row.plan && !passedAll && (
          <p>
            Ближайшая проверка — {dateText(next.date)}.{' '}
            {next.round === 'week' &&
              now >= plus(row.plan.start, 29) &&
              'После неё вторую часть можно будет пройти со следующего дня.'}
          </p>
        )}
        <p className="rc-muted">Тренировка не меняет график. Ответы здесь такие же, как на проверке.</p>
        <div className="rc-actions">
          {(['week', 'month'] as const).map((r) => (
            <button
              className="rc-link"
              key={r}
              type="button"
              onClick={() => begin({ item: row, round: r, practice: true })}
            >
              Тренировка · {periods[r]}
            </button>
          ))}
          <a className="rc-link" href={row.href}>
            К материалу ↗
          </a>
        </div>
      </details>
    </article>
  );
}
function Summary({ result, close, next }: { result: Result; close: () => void; next?: () => void }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const { knew, did, practice, item, plan, error } = result;
  const word = useWording(),
    ok = knew && did;
  useEffect(() => ref.current?.focus(), []);
  const upcoming = plan ? schedule(plan) : null;
  return (
    <section className="rc-result">
      <p className="dm-tag">
        {word(item.title)} · {periods[result.round]}
      </p>
      <h2 ref={ref} tabIndex={-1}>
        {ok
          ? 'Обе части получились'
          : knew
            ? 'Повторите практику'
            : did
              ? 'Вернитесь к вопросу'
              : 'Разберите тему ещё раз'}
      </h2>
      <p>
        Ответ — {knew ? 'верный' : 'нужна подсказка'}. Практика — {did ? 'получилась' : 'нужно повторить'}.
      </p>
      {error ? (
        <p role="alert">{error}</p>
      ) : practice ? (
        <p>Это была тренировка. График не изменился.</p>
      ) : (
        upcoming && (
          <p role="status">
            {upcoming.status === 'passed'
              ? 'Тема закреплена. Обе проверки пройдены.'
              : (ok ? 'Следующая проверка' : 'Новая попытка') + ' — ' + dateText(upcoming.date) + '.'}
          </p>
        )
      )}
      {plan && <History plan={plan} />}
      <div className="rc-actions">
        <button className="btn ink" type="button" onClick={close}>
          К списку
        </button>
        {next && (
          <button type="button" className="rc-link" onClick={next}>
            Следующая тема →
          </button>
        )}
        <a href={item.href} className="rc-link">
          Открыть материал ↗
        </a>
      </div>
    </section>
  );
}
function Agenda({ shelf }: { shelf: StudentShelf }) {
  const [refresh, change] = useState(0),
    [group, setGroup] = useState<Filter>('all'),
    [query, find] = useState(''),
    [limit, more] = useState(12);
  const [run, start] = useState<Run>(),
    [result, report] = useState<Result>(),
    [warn, fail] = useState('');
  const title = useRef<HTMLHeadingElement>(null);
  const now = today(),
    all = useMemo(() => library(shelf), [shelf]);
  const rows = useMemo(() => upcoming(shelf, now), [shelf, now, refresh]);
  const [chosen, select] = useState(() => new URL(location.href).searchParams.get('topic') || '');
  const top = rows.find((r) => r.ref === chosen);
  const samples = ['sound-01', 'p01.1', 'practice-101'].map((id) => all.find((row) => row.ref === id)!);
  const totals = { due: 0, next: 0, passed: 0, undated: 0, all: rows.length };
  for (const row of rows) totals[status(row)]++;
  const clean = (s: string) => s.toLowerCase().replaceAll('ё', 'е');
  const subset = rows.filter(
    (row) =>
      (group === 'all' || status(row) === group) &&
      clean(row.title + ' ' + row.about + ' ' + row.ref).includes(clean(query.trim())),
  );
  if (top && subset.includes(top)) {
    subset.splice(subset.indexOf(top), 1);
    subset.unshift(top);
  }
  const due = rows.find((r) => status(r) === 'due' && r.ref !== result?.item.ref);
  const update = () => change((v) => v + 1);
  useEffect(() => {
    const reload = () => {
      if (document.visibilityState === 'visible') update();
    };
    const d = new Date();
    d.setHours(24, 0, 1, 0);
    const timer = setTimeout(update, Math.max(10, d.getTime() - Date.now()));
    const events = ['storage', 'pageshow', 'dm:sync', 'dm:learn', 'focus'];
    events.forEach((e) => window.addEventListener(e, reload));
    document.addEventListener('visibilitychange', reload);
    return () => {
      clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, reload));
      document.removeEventListener('visibilitychange', reload);
    };
  }, [now]);
  const focus = () => requestAnimationFrame(() => title.current?.focus());
  function begin(run: Run) {
    start(run);
    report(undefined);
    fail('');
  }
  function close() {
    report(undefined);
    start(undefined);
    fail('');
    focus();
  }
  function finish(knew: boolean, did: boolean) {
    if (!run) return;
    const { item, round, practice } = run;
    let error = '',
      plan: Plan | undefined;
    if (!practice) {
      const date = today(),
        data = plans(),
        latest = upcoming(shelf, date, data).find((r) => r.ref === item.ref);
      if (
        latest?.plan &&
        latest.plan.start === item.plan?.start &&
        JSON.stringify(latest.plan) === JSON.stringify(item.plan)
      )
        plan = trial(latest.plan, round, date, knew, did);
      if (!plan)
        error =
          'График изменился в другой вкладке или изменена дата. Результат не записан. Сверьте график в списке.';
      else if (!storeLocal(recallKey, { ...data, [item.ref]: plan })) {
        plan = undefined;
        error =
          'Не удалось сохранить результат. Проверьте свободное место и разрешение на хранение данных сайта.';
      }
    }
    report({ ...run, knew, did, plan, error });
    start(undefined);
    update();
  }
  function assign(ref: string, date: string) {
    const latest = upcoming(shelf).find((row) => row.ref === ref);
    fail('');
    if (!latest || latest.plan || !validDate(date) || date > today())
      fail('График изменился. Проверьте дату и выберите тему снова.');
    else if (!recordChanges([[ref, true]], date))
      fail('Браузер не разрешил сохранить дату. Проверьте настройки сайта.');
    else {
      select(ref);
      setGroup('all');
      find('');
      more(12);
    }
    update();
    focus();
  }
  if (run) return <Quiz key={run.item.ref} {...run} close={close} finish={finish} />;
  if (result)
    return (
      <Summary
        result={result}
        close={close}
        next={due ? () => begin({ item: due, round: due.next!.round, practice: false }) : undefined}
      />
    );
  return (
    <div className="rc-list">
      <aside className="rc-filters" aria-label="Отбор по сроку">
        <p className="dm-tag">Ваш график</p>
        {(Object.keys(filters) as Filter[]).map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={f === group}
            onClick={() => {
              setGroup(f);
              more(12);
              select('');
            }}
          >
            {filters[f]}
            <span>{pad(totals[f])}</span>
          </button>
        ))}
        <p className="rc-muted">
          Даты и результаты остаются в этом браузере. Перенести их можно через{' '}
          <a href="/school/#sync">кабинет</a>.
        </p>
      </aside>
      <div className="rc-main">
        <h2 ref={title} tabIndex={-1}>
          {!rows.length ? 'Первая проверка' : filters[group]}
        </h2>
        {warn && <p role="alert">{warn}</p>}
        {rows.length > 0 ? (
          <>
            <label className="rc-search">
              Найти среди завершённых тем
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  find(e.target.value);
                  more(12);
                }}
                placeholder="Название урока, книги или главы"
              />
            </label>
            <p role="status" className="rc-muted">
              {subset.length
                ? 'Найдено тем — ' + subset.length + '.'
                : group === 'due' && !query
                  ? 'На сегодня проверок нет.'
                  : 'Нет подходящих тем.'}
            </p>
            {subset.slice(0, limit).map((row) => (
              <Entry key={row.ref} row={row} now={now} begin={begin} put={(v) => assign(row.ref, v)} />
            ))}
            {limit < subset.length && (
              <button type="button" className="rc-link" onClick={() => more((n) => n + 12)}>
                Показать ещё {Math.min(12, subset.length - limit)}
              </button>
            )}
          </>
        ) : (
          <p>
            Пройдите{' '}
            <a className="rc-link" href="/lessons/sound-01/">
              первый урок
            </a>{' '}
            и нажмите «Отметить пройденным». Здесь появятся две даты. Пока можно попробовать задания без записи
            в календарь.
          </p>
        )}
        <details className="rc-demo" open={!rows.length}>
          <summary>Попробовать без зачёта</summary>
          {samples.map((item: Topic) => (
            <div className="rc-line" key={item.ref}>
              <b>{item.title}</b>
              <button
                className="rc-link"
                type="button"
                onClick={() => begin({ item, round: 'week', practice: true })}
              >
                Попробовать<span className="rc-sr"> · {item.title}</span> →
              </button>
            </div>
          ))}
        </details>
        <details className="rc-rules">
          <summary>Когда появится следующая проверка?</summary>
          <p>
            Завершите урок, этап программы, день первого месяца или навык на карте. В книге нужно правильно
            решить оба задания главы. После снятия отметки тема уходит из графика.
          </p>
          <p>
            На седьмой и тридцатый день после завершения темы ответьте на вопрос и выполните практику. Сроки
            считаются по местным календарным дням. Пропущенные проверки остаются в списке.
          </p>
          <p>
            Если не получилось, попробуйте снова завтра. После запоздалой первой проверки вторая откроется не
            раньше следующего дня. Досрочная тренировка не даёт зачёта.
          </p>
          <p>
            У старых отметок без даты можно указать день завершения или начать отсчёт сегодня. Рассылок и
            уведомлений вне сайта нет.
          </p>
        </details>
      </div>
    </div>
  );
}
export function Review() {
  const [shelf, ready] = useState<StudentShelf>(),
    [error, fail] = useState(''),
    [retry, load] = useState(0);
  useEffect(() => {
    const c = new AbortController();
    fail('');
    void api<StudentShelf>('/api/school/me', undefined, c.signal)
      .then((s) => {
        if (!c.signal.aborted) ready(s);
      })
      .catch((e) => {
        if (!c.signal.aborted) fail(problem(e));
      });
    return () => c.abort();
  }, [retry]);
  return (
    <div className="dm-school rc-page">
      <header className="dm-band dark grain">
        <div className="wrap">
          <div>
            <p className="dm-tag">Неделя и месяц</p>
            <h1>
              Проверка <em>по памяти</em>
            </h1>
            <p>
              Вернитесь к пройденной теме через 7 и 30 дней. Сначала ответьте без подсказки, затем проверьте
              себя на практике.
            </p>
          </div>
          <a className="dm-under" href="/school/">
            Кабинет ученика ↗
          </a>
        </div>
      </header>
      <div className="wrap" data-own-controls="">
        {error ? (
          <p role="alert">
            {error}{' '}
            <button type="button" className="rc-link" onClick={() => load((n) => n + 1)}>
              Повторить
            </button>
          </p>
        ) : shelf ? (
          <Agenda shelf={shelf} />
        ) : (
          <p role="status">Собираем завершённые темы…</p>
        )}
      </div>
    </div>
  );
}
