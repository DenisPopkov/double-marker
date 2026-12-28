import {siteUrl} from '../lib/host';
import { useEffect, useId, useRef, useState, type RefObject } from 'react';
import { HandView } from './HandView';
import { api, problem } from '../lib/api';
import {
  doctorGroups,
  doctorMatches,
  type DoctorCard,
  type DoctorChoice,
  type DoctorSession,
  type DoctorTrack,
} from './doctor-model';
import './school.css';
import './doctor.css';

type Filter = 'all' | 'sound' | 'silent';
const pad = (n: number) => String(n).padStart(2, '0');
const filters: [Filter, string][] = [
  ['all', 'Все'],
  ['sound', 'Со звуком'],
  ['silent', 'Без аудио'],
];
const readIssue = () => new URL(window.location.href).searchParams.get('issue') ?? '';

function focusPanel(node: HTMLElement | null) {
  if (!node) return;
  node.focus({ preventScroll: true });
  const y = node.getBoundingClientRect().top;
  if (y < 0 || y > window.innerHeight * 0.35) node.scrollIntoView({ block: 'start', behavior: 'instant' });
}

function Wave({ track, progress }: { track: DoctorTrack; progress: number }) {
  const n = track.envelope.length;
  return (
    <svg aria-hidden="true" viewBox={'0 0 ' + n * 4 + ' 52'} preserveAspectRatio="none">
      {track.envelope.map((level, i) => {
        const height = Math.max(2, level * 0.5);
        return (
          <rect
            key={i}
            x={i * 4}
            y={(52 - height) / 2}
            width="2.5"
            height={height}
            rx="1"
            fill={(i + 0.5) / n <= progress ? 'var(--yellow)' : 'currentColor'}
          />
        );
      })}
    </svg>
  );
}

function Examples({ audio }: { audio: NonNullable<DoctorSession['audio']> }) {
  const player = useRef<HTMLAudioElement | null>(null);
  const [active, select] = useState(-1);
  const [progress, move] = useState(0);
  const [fault, fail] = useState(false);
  function stop() {
    const el = player.current;
    if (!el) return;
    player.current = null;
    el.onended = el.onerror = el.ontimeupdate = null;
    el.pause();
    el.removeAttribute('src');
    el.load();
  }
  useEffect(() => {
    const halt = () => {
      stop();
      select(-1);
      move(0);
    };
    window.addEventListener('pagehide', halt);
    return () => {
      window.removeEventListener('pagehide', halt);
      stop();
    };
  }, []);
  async function play(i: number) {
    stop();
    move(0);
    fail(false);
    if (active === i) {
      select(-1);
      return;
    }
    const track = audio.tracks[i];
    const el = new Audio(siteUrl(track.url));
    player.current = el;
    select(i);
    el.ontimeupdate = () => {
      if (player.current === el) move(el.currentTime / track.seconds);
    };
    el.onended = () => {
      if (player.current === el) {
        stop();
        select(-1);
        move(0);
      }
    };
    function onError() {
      if (player.current !== el) return;
      stop();
      fail(true);
      select(-1);
      move(0);
    }
    el.onerror = onError;
    try {
      await el.play();
    } catch {
      onError();
    }
  }
  return (
    <div className="dr-audio dark" role="group" aria-label="Сравнение на слух">
      <div className="dm-row">
        <h3>Сравните на слух</h3>
        <small>Синтез звука</small>
      </div>
      <div className="dr-pair">
        {audio.tracks.map((track, i) => {
          const running = active === i;
          const duration = (i === 0 ? 'А' : 'Б') + ' · ' + track.seconds.toFixed(1).replace('.', ',') + ' с';
          return (
            <button
              key={track.url}
              type="button"
              aria-pressed={running}
              aria-label={track.label + ' ' + duration + (running ? ' — остановить' : ' — слушать')}
              className="dr-play"
              onClick={() => void play(i)}
            >
              <span className="dr-play-label">
                <span aria-hidden="true" />
                {track.label}
              </span>
              <Wave track={track} progress={running ? progress : 0} />
              <small>{' ' + duration}</small>
            </button>
          );
        })}
      </div>
      {fault ? (
        <p role="alert">
          Не удалось открыть звук. Проверьте соединение. Задание можно выполнить на своей гитаре.
        </p>
      ) : (
        <p>{audio.tip}</p>
      )}
    </div>
  );
}

function Resources({ item }: { item: DoctorCard }) {
  return (
    <div className="dr-links">
      {item.sources.map(({ href, title }) => (
        <a key={href} href={href} className="dm-under">
          {title} <span aria-hidden="true">↗</span>
        </a>
      ))}
    </div>
  );
}

function Trial({
  guide,
  item,
  alternatives,
  choose,
}: {
  guide: DoctorSession;
  item: DoctorCard;
  alternatives: DoctorCard[];
  choose: (id: string) => void;
}) {
  const [answers, select] = useState<DoctorChoice[]>([]);
  const part = answers.at(-1)?.next ?? guide.first;
  const step = useRef<HTMLDivElement>(null);
  const changed = useRef(false);
  const next = (path: DoctorChoice[]) => {
    changed.current = true;
    select(path);
  };
  useEffect(() => {
    if (changed.current) {
      focusPanel(step.current);
      changed.current = false;
    }
  }, [answers]);
  return (
    <>
      {guide.warning && (
        <p className="dr-warning">
          <strong>Перед пробой. </strong>
          {guide.warning}
        </p>
      )}
      <div className="dr-step" ref={step} tabIndex={-1}>
        <div className="dr-stage dm-tag">
          <span>{part.kind === 'step' ? 'Проба ' + pad(answers.length + 1) : 'Ваш разбор'}</span>
          {answers.length > 0 && (
            <button type="button" onClick={() => next(answers.slice(0, -1))}>
              ← Шаг назад
            </button>
          )}
        </div>
        {answers.length > 0 && (
          <ol className="dr-trail" aria-label="Ваши наблюдения">
            {answers.map((v, i) => (
              <li key={i}>{v.label}</li>
            ))}
          </ol>
        )}
        {part.kind === 'step' ? (
          <>
            <p className="dr-do">{part.instruction}</p>
            <fieldset>
              <legend>{part.ask}</legend>
              <div className="dr-answers">
                {part.choices.map((branch, i) => (
                  <button type="button" key={i} onClick={() => next([...answers, branch])}>
                    <span>{branch.label}</span>
                    <span aria-hidden="true">→</span>
                  </button>
                ))}
              </div>
            </fieldset>
            <details>
              <summary>Пока не могу выбрать</summary>
              <p>
                Уберите лишние изменения. Сыграйте один короткий фрагмент два раза с одинаковой громкостью,
                меняя только условие этой пробы. Если разница неясна, сделайте паузу. Можно вернуться к
                исходному уроку.
              </p>
            </details>
          </>
        ) : (
          <>
            <h3>{part.title}</h3>
            <p className="dr-do">{part.action}</p>
            <div className="dr-retest">
              <p className="dm-tag">Как проверить результат</p>
              <p>{part.check}</p>
            </div>
            <div className="dm-row dr-restart">
              <button type="button" className="btn ink" onClick={() => next([])}>
                Повторить проверку
              </button>
              <button type="button" className="dr-back" onClick={() => choose('')}>
                Другой симптом →
              </button>
            </div>
          </>
        )}
      </div>
      {guide.audio && <Examples key={answers.length} audio={guide.audio} />}
      {guide.hands && <HandView set={guide.hands} />}
      <div className="dr-related">
        <h3>Продолжить в материале</h3>
        <Resources item={item} />
        {guide.reference && (
          <a className="dm-under dr-ref" rel="noreferrer" target="_blank" href={guide.reference.href}>
            {guide.reference.title} ↗
          </a>
        )}
      </div>
      {part.kind === 'end' && alternatives.length > 0 && (
        <div className="dr-related">
          <h3>Ещё по этой теме</h3>
          {alternatives.map((a) => (
            <button type="button" key={a.id} onClick={() => choose(a.id)}>
              {a.title} →
            </button>
          ))}
        </div>
      )}
    </>
  );
}

function CasePanel({
  item,
  all,
  choose,
  refresh,
}: {
  item: DoctorCard;
  all: DoctorCard[];
  choose: (id: string) => void;
  refresh: () => void;
}) {
  const [guide, show] = useState<DoctorSession>();
  const [error, fail] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    api<DoctorSession>(`/api/school/doctor/${item.id}`, undefined, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted && data.id === item.id) show(data);
      })
      .catch((e: unknown) => {
        if (controller.signal.aborted) return;
        fail(problem(e));
      });
    return () => controller.abort();
  }, [item]);
  const alternatives = all.filter((a) => a.id !== item.id && a.group === item.group).slice(0, 2);
  return (
    <>
      <div className="dr-kicker dm-tag">
        {item.group}
        {item.sound && ' · Сравнение A/B'}
      </div>
      <h2>{item.title}</h2>
      {error ? (
        <div role="alert" className="dm-fault">
          {error}{' '}
          <button type="button" onClick={refresh}>
            Обновить
          </button>
        </div>
      ) : guide ? (
        <Trial guide={guide} item={item} alternatives={alternatives} choose={choose} />
      ) : (
        <p role="status">Открываем проверку…</p>
      )}
    </>
  );
}

function ResultList({
  cards,
  issue,
  go,
  anchor,
}: {
  cards: DoctorCard[];
  issue: string;
  go: (id: string) => void;
  anchor: RefObject<HTMLDivElement | null>;
}) {
  const id = useId();
  const [query, search] = useState('');
  const [filter, change] = useState<Filter>('all');
  const [group, select] = useState('');
  const filtered = cards.filter(
    (v) =>
      (filter === 'all' || (filter === 'sound' ? v.sound : !v.sound)) &&
      (!group || group === v.group) &&
      doctorMatches(v, query),
  );
  function reset() {
    change('all');
    select('');
    search('');
  }
  const selectedHidden = !!issue && !filtered.some((v) => v.id === issue);
  return (
    <div ref={anchor} className="dr-picker" tabIndex={-1}>
      <h2>Что не получается?</h2>
      <label className="dr-field" htmlFor={id + '-search'}>
        <svg
          viewBox="0 0 24 24"
          width="22"
          height="22"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <circle cx="10" cy="10" r="7" />
          <path d="m15 15 6 6" />
        </svg>
        <input
          id={id + '-search'}
          type="search"
          aria-label="Найти проблему"
          placeholder="Например, комбик фонит"
          value={query}
          maxLength={120}
          onChange={(e) => search(e.target.value)}
        />
      </label>
      <select aria-label="Область проверки" value={group} onChange={(e) => select(e.target.value)}>
        <option value="">Все темы</option>
        {doctorGroups.map((g) => (
          <option key={g}>{g}</option>
        ))}
      </select>
      <div className="dm-options" role="group" aria-label="Фильтр проверок">
        {filters.map(([key, label]) => (
          <button type="button" key={key} aria-pressed={filter === key} onClick={() => change(key)}>
            {label}
          </button>
        ))}
      </div>
      <div className="dm-row dr-found">
        <p role="status">
          Найдено {filtered.length} из {cards.length}
        </p>
        {(filter !== 'all' || group || query) && (
          <button type="button" onClick={reset}>
            Сбросить
          </button>
        )}
      </div>
      {filtered.length === 0 ? (
        <p className="dr-empty">Попробуйте одно слово, например «ритм», «струна» или «гейт».</p>
      ) : (
        <div
          className="dr-results"
          key={[group, filter, query].join('/')}
          role="region"
          aria-label="Список проверок"
          tabIndex={0}
        >
          {filtered.map((v) => (
            <button
              type="button"
              className="dr-item"
              key={v.id}
              aria-current={issue === v.id ? 'true' : undefined}
              onClick={() => go(v.id)}
            >
              <span>{v.title}</span>
              <small>
                {v.group}
                {v.sound ? ' · Аудио' : ''}
              </small>
              <span className="dr-arrow" aria-hidden="true">
                ↗
              </span>
            </button>
          ))}
        </div>
      )}
      {selectedHidden && (
        <p className="dm-caption dr-hidden">
          Открытая проверка не входит в выборку.{' '}
          <button type="button" onClick={reset}>
            Показать все
          </button>
        </p>
      )}
      <p className="dm-caption dr-fine">
        В проверках со звуком можно по очереди послушать два примера и сравнить их со своей игрой.
      </p>
    </div>
  );
}

export function Doctor() {
  const [all, list] = useState<DoctorCard[]>();
  const [issue, setIssue] = useState('');
  const [error, fail] = useState(false);
  const [revision, retry] = useState(0);
  const panel = useRef<HTMLElement>(null);
  const picker = useRef<HTMLDivElement>(null);
  const moved = useRef<'' | 'detail' | 'list'>('');
  const refresh = () => {
    fail(false);
    list(undefined);
    retry((n) => n + 1);
  };
  useEffect(() => {
    const initial = readIssue();
    setIssue(initial);
    if (initial) moved.current = 'detail';
    const change = () => {
      const id = readIssue();
      moved.current = id ? 'detail' : 'list';
      setIssue(id);
    };
    function restore(e: PageTransitionEvent) {
      if (e.persisted) refresh();
    }
    window.addEventListener('pageshow', restore);
    window.addEventListener('popstate', change);
    return () => {
      window.removeEventListener('pageshow', restore);
      window.removeEventListener('popstate', change);
    };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    api<DoctorCard[]>('/api/school/doctor', undefined, controller.signal)
      .then((cards) => {
        if (!controller.signal.aborted) list(cards);
      })
      .catch(() => {
        if (!controller.signal.aborted) fail(true);
      });
    return () => controller.abort();
  }, [revision]);
  const item = issue ? all?.find((i) => i.id === issue) : all?.find((i) => i.id === 'buzz');
  function go(id: string) {
    if (id === issue) {
      focusPanel(id ? panel.current : picker.current);
      return;
    }
    const url = new URL(window.location.href);
    if (id) url.searchParams.set('issue', id);
    else url.searchParams.delete('issue');
    window.history.pushState({}, '', url.href);
    moved.current = id ? 'detail' : 'list';
    setIssue(id);
  }
  useEffect(() => {
    if (!all || !moved.current) return;
    focusPanel(moved.current === 'detail' ? panel.current : picker.current);
    moved.current = '';
  }, [issue, all]);
  return (
    <div className={'dm-school dm-doctor' + (issue ? ' dr-chosen' : '')}>
      <header className="dm-band dark grain">
        <div className="wrap">
          <div>
            <a href="/start/" className="dm-tag">
              Самопроверка с гитарой
            </a>
            <h1>
              Гитарный
              <br />
              <em>диагност</em>
            </h1>
            <p>
              Найдите знакомую проблему и проведите одну или две короткие пробы. По вашим ответам подберём
              упражнение и способ проверить результат.
            </p>
          </div>
        </div>
      </header>
      <div className="wrap dr-shell">
        {error ? (
          <div role="alert" className="dm-fault">
            Не удалось загрузить список проверок.{' '}
            <button type="button" onClick={refresh}>
              Повторить
            </button>
          </div>
        ) : !all ? (
          <p role="status">Загружаем проверки…</p>
        ) : (
          <>
            <ResultList cards={all} issue={item?.id ?? ''} go={go} anchor={picker} />
            <section className="dr-case" tabIndex={-1} ref={panel} aria-label="Выбранная проверка">
              <button type="button" className="dr-return" onClick={() => go('')}>
                ← Все проблемы
              </button>
              {item ? (
                <CasePanel key={issue || 'default'} item={item} all={all} choose={go} refresh={refresh} />
              ) : (
                <div className="dm-fault">
                  Такой проверки нет в списке.{' '}
                  <button type="button" onClick={() => go('')}>
                    Выбрать другую
                  </button>
                </div>
              )}
              <p className="dm-caption dr-help">
                Ориентируйтесь на то, что слышите сами. Микрофон здесь не используется. Для ремонта инструмента
                или аппаратуры обратитесь к специалисту.
              </p>
            </section>
          </>
        )}
      </div>
    </div>
  );
}

export default Doctor;
