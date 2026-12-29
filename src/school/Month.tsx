import {recordChanges} from './recall/clock';
import {FieldPhoto} from '../pathway/FieldPhoto';
import {calendarPhoto} from '../data/field';
import {BeforePlaying,DaySounds} from '../pathway/MonthPractice';
import { useEffect, useState, useRef } from 'react';
import { api, problem } from '../lib/api';
import {
  instruments,
  monthKey,
  monthState,
  storeLocal,
  today,
  type MonthState,
  type Instrument,
} from './local';
import type { MonthDay, MonthCard } from './month-model';
import './school.css';
import { dayPage, monthSheets } from '../data/month-book';
import { siteUrl } from '../lib/host';
import './month.css';

type FullDay = MonthDay & { reference: { href: string; title: string } | null };
const pad = (n: number) => String(n).padStart(2, '0');
const empty: MonthState = { day: 1, instrument: 'acoustic', done: {}, checks: {} };
const queryDay = () => Number(new URL(location.href).searchParams.get('day'));
function Countdown({ minutes }: { minutes: number }) {
  const [seconds, set] = useState(minutes * 60);
  const [until, run] = useState(0);
  useEffect(() => {
    if (!until) return;
    const t = window.setInterval(() => {
      const n = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      set(n);
      if (n === 0) run(0);
    }, 250);
    return () => clearInterval(t);
  }, [until]);
  return (
    <div className="dm-tick">
      <button
        type="button"
        onClick={() => {
          if (until) run(0);
          else {
            const time = seconds || minutes * 60;
            set(time);
            run(Date.now() + time * 1000);
          }
        }}
      >
        {until ? 'Ⅱ Пауза' : seconds === 0 ? '↻ Ещё раз' : '▷ Таймер'}{' '}
        <time>
          {pad(Math.floor(seconds / 60))}∶{pad(seconds % 60)}
        </time>
      </button>
      {seconds !== minutes * 60 && (
        <button
          type="button"
          onClick={() => {
            run(0);
            set(minutes * 60);
          }}
        >
          Сбросить
        </button>
      )}
      <span role="status">{seconds === 0 ? 'Время вышло. Сверьтесь с контрольным заданием.' : ''}</span>
    </div>
  );
}
export function Month({ diary, intro, workbook }: { diary: string; intro: string; workbook?: string }) {
  const [state, update] = useState<MonthState>(empty);
  const [cards, list] = useState<MonthCard[]>([]);
  const [detail, show] = useState<FullDay>();
  const [error, fail] = useState('');
  const [retry, reload] = useState(0);
  const [noSave, warn] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const { day, instrument, done, checks } = state;
  const selected = cards.find((v) => v.day === day);
  const checked = checks[day] ?? [];
  const count = Object.keys(done).length;
  function save(changes: Partial<MonthState>) {
    const next = { ...state, ...changes };
    update(next);
    const stored = storeLocal(monthKey, next);
    if (stored && changes.done && !changes.done[day]) recordChanges([['month-' + day, false]]);
    warn(!stored);
  }
  function go(n: number) {
    if (n < 1 || n > 30) return;
    save({ day: n });
    history.replaceState(null, '', '?day=' + n);
    requestAnimationFrame(() => {
      panel.current?.scrollIntoView({ block: 'start' });
      panel.current?.focus({ preventScroll: true });
    });
  }
  useEffect(() => {
    const previous = monthState();
    const n = queryDay();
    if (Number.isInteger(n) && n > 0 && n <= 30) previous.day = n;
    update(previous);
    function resumed(e: PageTransitionEvent) {
      if (e.persisted) {
        list([]);
        show(undefined);
        reload((x) => x + 1);
      }
    }
    window.addEventListener('pageshow', resumed);
    return () => window.removeEventListener('pageshow', resumed);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    fail('');
    api<MonthCard[]>('/api/school/month', undefined, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) list(data);
      })
      .catch((e) => {
        if (!controller.signal.aborted) fail(problem(e));
      });
    return () => controller.abort();
  }, [retry]);
  useEffect(() => {
    show(undefined);
    if (!selected) return;
    fail('');
    const controller = new AbortController();
    api<FullDay>(`/api/school/month/${day}`, undefined, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) show(data);
      })
      .catch((e) => {
        if (!controller.signal.aborted) fail(problem(e));
      });
    return () => controller.abort();
  }, [day, selected]);
  const task = detail?.day === day ? detail : undefined;
  const manual = task?.manuals?.[instrument];
  return (
    <div className="dm-school dm-month">
      <header className="dm-band dark grain">
        <div className="wrap">
          <div>
            <a className="dm-tag" href="/start/">
              ← С чего начать
            </a>
            <h1>
              Первые <em>30 дней</em>
              <br />с гитарой
            </h1>
            <p>
              От чистого звука до целой пьесы. Выберите инструмент и занимайтесь в своём темпе. Пропущенные дни
              можно пройти позже.
            </p>
            <a className="btn" href={intro}>
              Впервые с гитарой · 15 минут ↗
            </a>
          </div>
          <div className="dm-count" aria-live="polite">
            <strong>
              {pad(count)}
              <span> / 30</span>
            </strong>
            <span>Занятий завершено</span>
            <progress max={30} value={count}>
              {count} из 30
            </progress>
          </div>
        </div>
      </header>
      <div className="wrap dm-month-body">
        <aside>
          <h2>Мой месяц</h2>
          <div className="dm-cal" role="group" aria-label="Календарь занятий">
            {cards.map((c) => (
              <button
                key={c.day}
                type="button"
                aria-current={day === c.day ? 'step' : undefined}
                title={c.title}
                aria-label={'День ' + pad(c.day) + '. ' + c.title + (done[c.day] ? '. Завершён' : '')}
                className={done[c.day] ? 'done' : undefined}
                onClick={() => go(c.day)}
              >
                {pad(c.day)}
                {done[c.day] && <small aria-hidden="true">✓</small>}
              </button>
            ))}
          </div>
          <p className="dm-caption">✓ Пройдено · Выберите день, чтобы открыть занятие.</p>
          {workbook && (
            <div className="dm-month-book">
              <h3>Тетрадь на месяц</h3>
              <p>Две страницы на занятие. Распечатайте их или впишите ответы в PDF и сохраните копию.</p>
              {selected && (
                <a href={siteUrl(workbook) + '#page=' + dayPage(day)} target="_blank" rel="noreferrer">
                  День {pad(day)} · стр. {dayPage(day)}–{dayPage(day) + 1} ↗
                </a>
              )}
              <a className="btn ink mini" href={siteUrl(workbook)} download>
                Скачать PDF · {monthSheets} стр.
              </a>
            </div>
          )}
          <details>
            <summary>Программа по дням</summary>
            {cards.map((c) => (
              <button type="button" className="dm-program" key={c.day} onClick={() => go(c.day)}>
                {pad(c.day)} · {c.title}
              </button>
            ))}
          </details>
          <details>
            <summary>Материалы для практики</summary>
            <p>
              Упражнения с первых дней собраны в <a href="/packs/level-0/">тетради «С нуля»</a>. Сравнивать
              записи и отмечать темп удобно в <a href={diary}>дневнике занятий</a>.
            </p>
          </details>
        </aside>
        <div ref={panel} tabIndex={-1} className="dm-day">
          {selected && (
            <header>
              <p className="dm-tag">
                День {pad(day)} · {selected.minutes} мин {done[day] ? ' · пройдено ✓' : ''}
              </p>
              <h2>{selected.title}</h2>
              <p className="dm-goal">{selected.goal}</p>
            </header>
          )}
          {error ? (
            <div className="dm-fault" role="alert">
              {error}{' '}
              <button
                type="button"
                onClick={() => {
                  list([]);
                  reload((x) => x + 1);
                }}
              >
                Повторить
              </button>
            </div>
          ) : !task ? (
            <p role="status">Открываем занятие…</p>
          ) : (
            <>
              {(day===1||day===4||day===5)&&<BeforePlaying instrument={instrument}/>}
<p>{task.intro}</p>
              <div className="dm-variant">
                <div className="dm-options" role="group" aria-label="Инструмент">
                  {Object.entries(instruments).map(([key, label]) => (
                    <button
                      type="button"
                      key={key}
                      aria-pressed={key === instrument}
                      onClick={() => save({ instrument: key as Instrument })}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <p>{task.variants[instrument]}</p>
                {manual && (
                  <a href={manual.href} target="_blank" rel="noreferrer">
                    {manual.title} ↗
                  </a>
                )}
              </div>
              {calendarPhoto[day]&&<FieldPhoto code={day===16&&instrument==='classical'?'tie':day===15&&instrument!=='classical'?'guitar':calendarPhoto[day]} fold/>}
<DaySounds key={day} day={day} instrument={instrument}/>
<div className="dm-row">
                <h3>За инструментом</h3>
                <Countdown key={day} minutes={task.minutes} />
              </div>
              <ul className="dm-steps">
                {task.steps.map((s, i) => (
                  <li key={i}>
                    <label>
                      <input
                        type="checkbox"
                        checked={checked.includes(i)}
                        onChange={(e) =>
                          save({
                            checks: {
                              ...checks,
                              [day]: e.target.checked ? [...checked, i] : checked.filter((x) => x !== i),
                            },
                          })
                        }
                      />
                      <span>
                        <small>{s.minutes} мин</small>
                        {s.text}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
              {task.score && (
                <figure className="dm-score">
                  <figcaption>{task.score.title}</figcaption>
                  <ol>
                    {task.score.bars.map((bar, i) => (
                      <li key={i}>{bar}</li>
                    ))}
                  </ol>
                  <p>{task.score.legend}</p>
                </figure>
              )}
              <details className="dm-miss">
                <summary>{task.mistake}</summary>
                <p>{task.fix}</p>
              </details>
              <div className="dm-check">
                <h3>Проверка на слух и в руках</h3>
                <p>{task.check}</p>
                <details>
                  <summary>Пока не получается</summary>
                  <p>{task.fallback}</p>
                </details>
                <button
                  className={'btn ' + (done[day] ? 'ink' : '')}
                  type="button"
                  onClick={() => {
                    const result = { ...done };
                    if (result[day]) delete result[day];
                    else result[day] = today();
                    save({ done: result });
                  }}
                >
                  {done[day] ? '✓ Занятие пройдено · отменить' : 'Получилось · отметить день'}
                </button>
                {count === 30 && (
                  <p role="status">
                    Вы прошли весь месяц. Сохраните запись итоговой пьесы и сравните её с первым исполнением.
                  </p>
                )}
              </div>
              {task.reference && (
                <a className="dm-under" href={task.reference.href}>
                  {task.reference.title} ↗
                </a>
              )}
            </>
          )}
          <div className="dm-row dm-day-nav">
            {day > 1 && (
              <button type="button" onClick={() => go(day - 1)}>
                ← День {pad(day - 1)}
              </button>
            )}
            {day < 30 ? (
              <button className="btn ink" type="button" onClick={() => go(day + 1)}>
                День {pad(day + 1)} →
              </button>
            ) : (
              <a className="btn ink" href="/learn/">
                Выбрать маршрут →
              </a>
            )}
          </div>
          <p className="dm-caption" role="status">
            {noSave
              ? 'Хранилище недоступно. Отметки сохранятся только до закрытия страницы.'
              : 'Вы сами оцениваете игру. Отметки хранятся в этом браузере.'}
          </p>
        </div>
      </div>
    </div>
  );
}
