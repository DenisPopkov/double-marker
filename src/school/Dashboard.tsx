import {checkLink, upcoming} from './recall/queue';
import { PracticeStats } from './PracticeStats';
import { useEffect, useState, useMemo } from 'react';
import { api, problem } from '../lib/api';
import { countText } from '../data/topics';
import { readProgress } from '../lib/progress';
import { bookmark, began } from '../academy/continuation';
import { historyStats, parseHistory, practiceHistoryKey } from '../music/history';
import { readNote, noteKey } from './notes';
import { monthState, readLocal, today, storeLocal } from './local';
import {
  profile,
  profileKey, setHand,
  practiceLog,
  logKey,
  skills,
  goals,
  goalSkills,
  defaults,
  favorites,
  savedKey,
  schoolInstruments as instruments,
  type Profile,
  type PracticeLog,
} from './profile';
import { schedule, suggest, type StudentShelf } from './plan';
import { completedStages, stageRef } from './program-model';
import { SkillMap } from './SkillMap';
import { activities } from './directory';
import { Sync } from './Sync';
import './school.css';
import './dashboard.css';

const empty: StudentShelf = { books: [], lessons: [], month: [] };
const labels = ['Первое знакомство', 'Первые навыки', 'Уверенная игра', 'Продвинутый'];
const qualities = ['Пока трудно', 'С подсказкой', 'Самостоятельно'];
const modes = ['Сегодня', 'Мой прогресс', 'Избранное', 'Библиотека', 'Перенос'];
const hashes = ['today', 'results', 'saved', 'library', 'sync'];
type Link = { title: string; url: string; sub: string; body?: string; ref?: string };
function collect(shelf: StudentShelf, active: boolean) {
  const done = active ? readProgress() : new Set<string>(),
    positions: Record<string, number> = {},
    marks: Link[] = [],
    recent: Link[] = [];
  const month: ReturnType<typeof monthState> = active
    ? monthState()
    : { day: 1, instrument: 'acoustic', checks: {}, done: {} };
  for (const day of Object.keys(month.done)) done.add('day-' + day);
  for (const b of shelf.books) {
    if (!began(b.id)) continue;
    const progress = bookmark(b.id, b.chapters?.length);
    positions[b.id] = progress.chapter;
    if (progress.finished || progress.done.length >= b.size) done.add(b.id);
    recent.push({
      title: b.title,
      sub: 'Глава ' + progress.chapter + ' · ответов ' + progress.done.length + ' из ' + b.size,
      url: b.href,
    });
    b.chapters?.forEach((topic, i) => {
      const ch = i + 1,
        entry = readNote(noteKey(b.id, ch));
      if (entry.saved || entry.body || Object.values(entry.highlights).some((x) => x.length))
        marks.push({
          title: topic,
          url: b.href + '?chapter=' + ch + (entry.body ? '#my-note' : ''),
          sub: b.title + ' · ' + ch,
          body: entry.body,
        });
    });
  }
  const saved = favorites();
  for (const token of saved.slice().reverse()) {
    const [id, ch, exercise] = token.split('.');
    const book = shelf.books.find((b) => b.id === id);
    const lesson = shelf.lessons.find((l) => l.id === id);
    if (lesson) marks.unshift({ title: lesson.title, sub: 'Урок', url: lesson.href, ref: token });
    if (book && exercise && book.chapters?.[Number(ch) - 1]) {
      const isQ = exercise.startsWith('q'),
        n = isQ ? exercise.slice(1) : exercise;
      marks.unshift({
        title: book.chapters[Number(ch) - 1],
        sub: book.title + ' · ' + (isQ ? 'задание ' : 'лист ') + n,
        url: book.href + '?chapter=' + ch + (isQ ? '&task=' : '&sheet=') + n,
        ref: token,
      });
    }
  }
  const history = parseHistory(active ? JSON.stringify(readLocal(practiceHistoryKey, [])) : '[]');
  const stages = completedStages();
  const programs = (shelf.programs ?? [])
    .map((p) => {
      const count = Array.from({ length: p.size }, (_, i) => stages.has(stageRef(p.id, i))).filter(
        Boolean,
      ).length;
      return { title: p.title, sub: 'Пройдено этапов ' + count + ' из ' + p.size, url: p.href, count };
    })
    .sort((a, b) => b.count - a.count);
  const completed = shelf.lessons.filter((l) => done.has(l.id));
  return {
    done,
    month,
    marks,
    recent,
    positions,
    history,
    stats: historyStats(history),
    log: active ? practiceLog() : [],
    programs,
    completed,
  };
}
function JumpList({ items, onRemove }: { items: Link[]; onRemove?: (s: string) => void }) {
  return (
    <div className="dm-my-list">
      {items.map((item, i) => (
        <div key={item.url + '-' + i}>
          <a href={item.url}>
            <small>{item.sub}</small>
            <strong>{item.title} ↗</strong>
            {item.body && <p>{item.body}</p>}
          </a>
          {item.ref && onRemove && (
            <button
              type="button"
              onClick={() => onRemove(item.ref!)}
              aria-label={'Убрать ' + item.title}
              title="Убрать из избранного"
            >
              ×
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
export function Dashboard() {
  const [shelf, replace] = useState<StudentShelf>(empty),
    [fault, fail] = useState(''),
    [refresh, fetchAgain] = useState(0),
    [update, refreshLocal] = useState(0);
  const [opts, set] = useState<Profile>(defaults),
    [screen, view] = useState(0);
  const [used, minutes] = useState(15),
    [quality, choose] = useState(0),
    [skill, setSkill] = useState<PracticeLog['skill']>('technique');
  const [notice, tell] = useState(''),
    [active, step] = useState(0),
    [newPlan, resetPlan] = useState(0);
  const [staged, review] = useState<PracticeLog[]>([]);
  // Start from the same empty journal on the server and during hydration.
  const data = useMemo(() => collect(shelf, update > 0), [shelf, update]);
  const day = today();
  const checks = useMemo(() => shelf.books.length ? upcoming(shelf, day).filter(row => row.next?.status === 'due') : [], [shelf, day, update]);
  useEffect(() => {
    const next = new Date();
    next.setHours(24, 0, 1, 0);
    const timer = setTimeout(() => refreshLocal((n) => n + 1), Math.max(10, next.getTime() - Date.now()));
    return () => clearTimeout(timer);
  }, [day]);
  const queue = useMemo(
    () => suggest(shelf, opts, data.done, staged, day, data.positions),
    [shelf, opts, staged, day, newPlan],
  );
  const blocks = schedule(opts, queue);
  const primary = queue[0];
  const total = data.log.reduce((n, e) => n + e.minutes, 0);
  const earned = [
    data.month.done[1] && 'Первый день',
    Object.keys(data.month.done).length >= 7 && 'Семь занятий',
    data.recent.length && 'Читатель',
    data.history.length && 'Первая проверка',
    total >= 60 && 'Час с гитарой',
    data.log.some((x) => x.quality === 3) && 'Без подсказки',
    Object.keys(data.month.done).length === 30 && 'Первый месяц',
  ].filter((x) => typeof x === 'string');
  useEffect(() => {
    const load = () => {
      const p = profile();
      set(p);
      minutes(p.minutes);
      setSkill(goalSkills[p.goal]);
      review(practiceLog());
      refreshLocal((n) => n + 1);
    };
    const align=()=>set(old=>({...old,hand:profile().hand}));
    const jump = () => {
      view(Math.max(0, hashes.indexOf(location.hash.slice(1))));
    };
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) {
        load();
      }
    };
    load();
    jump();
    window.addEventListener('dm:hand',align);
    window.addEventListener('hashchange', jump);
    window.addEventListener('pageshow', restore);
    window.addEventListener('dm:sync', load);
    window.addEventListener('storage', load);
    return () => {
      window.removeEventListener('dm:hand',align);
      window.removeEventListener('hashchange', jump);
      window.removeEventListener('pageshow', restore);
      window.removeEventListener('dm:sync', load);
      window.removeEventListener('storage', load);
    };
  }, []);
  useEffect(() => {
    const c = new AbortController();
    fail('');
    api<StudentShelf>('/api/school/me', undefined, c.signal)
      .then((result) => {
        if (!c.signal.aborted) replace(result);
      })
      .catch((e) => {
        if (!c.signal.aborted) fail(problem(e));
      });
    return () => c.abort();
  }, [refresh]);
  function tab(i: number) {
    history.pushState(null, '', '#' + hashes[i]);
    view(i);
    requestAnimationFrame(() => document.getElementById('desk-jump')?.scrollIntoView({ block: 'start' }));
  }
  function adjust(patch: Partial<Profile>) {
    const p = { ...opts, ...patch };
    set(p);
    choose(0);
    minutes(p.minutes);
    setSkill(goalSkills[p.goal]);
    step(0);
    tell('');
    if (!(patch.hand ? setHand(patch.hand==='left') : storeLocal(profileKey, p))) tell('Браузер не сохранил настройки. Они действуют до перезагрузки.');
  }
  function complete() {
    if (!quality || !Number.isInteger(used) || used < 1 || used > 240) return;
    const log = practiceLog();
    log.push({
      date: today(),
      minutes: used,
      source: primary.ref,
      quality: quality as PracticeLog['quality'],
      skill,
    });
    if (!storeLocal(logKey, log.slice(-360))) {
      tell('Нет места для новой записи. Экспортируйте историю на вкладке «Перенос».');
      return;
    }
    refreshLocal((n) => n + 1);
    choose(0);
    tell(
      'Запись добавлена в историю занятий. Следующее повторение через ' +
        ['', '1 день', '3 дня', '7 дней'][quality] +
        '.',
    );
  }
  function closeDay() {
    step(0);
    tell('');
    review(practiceLog());
    resetPlan((n) => n + 1);
  }
  const opened = shelf.books.length > 0;
  return (
    <div className="dm-school dm-desk">
      <header className="dm-band dark grain">
        <div className="wrap">
          <div>
            <p className="dm-tag">Кабинет ученика</p>
            <h1>
              Время <em>играть</em>
            </h1>
            <div className="dm-brief">
              <span>{total} мин практики</span>
              <span>
                {countText(new Set(data.log.map((x) => x.date)).size, 'день', 'дня', 'дней')} в журнале
              </span>
              <span>{data.marks.length} в избранном</span>
              <a className="jm-link" href={checkLink()}>
                Проверка по памяти ↗
              </a>
              <a className="jm-link" href="/academy/">
                Карта обучения ↗
              </a>
            </div>
          </div>
          <a className="dm-first" href="/school/month/">
            <b>
              {Object.keys(data.month.done).length}
              <i>/30</i>
            </b>
            <span>Первые 30 дней ↗</span>
          </a>
        </div>
      </header>
      <div className="wrap">
        <nav id="desk-jump" className="dm-tabs" aria-label="Кабинет">
          {modes.map((name, i) => (
            <a
              id={hashes[i]}
              href={'#' + hashes[i]}
              key={i}
              onClick={(e) => {
                e.preventDefault();
                tab(i);
              }}
              aria-current={screen === i ? 'page' : undefined}
            >
              {name}
            </a>
          ))}
        </nav>
        {fault && (
          <p className="dm-fault" role="alert">
            {fault} <button onClick={() => fetchAgain((x) => x + 1)}>Повторить</button>
          </p>
        )}
        {!opened && !fault && screen !== 4 && <p role="status">Загружаем материалы…</p>}
        {screen === 0 && !!checks.length && (
          <a className="dm-review-soon" href={checkLink(checks[0].ref)}>
            <b>Пора проверить · {countText(checks.length,'тема','темы','тем')}</b>
            <span>{checks[0].title} →</span>
          </a>
        )}
        {screen === 0 && (
          <div className="dm-desk-body">
            <div>
              <div className="dm-row">
                <h2>План на сегодня</h2>
                <div className="dm-options" role="group" aria-label="Длительность">
                  {([5, 15, 30, 60] as const).map((n) => (
                    <button
                      type="button"
                      key={n}
                      aria-pressed={opts.minutes === n}
                      onClick={() => adjust({ minutes: n })}
                    >
                      {n} мин
                    </button>
                  ))}
                </div>
              </div>
              <div className="dm-setup">
                <label>
                  Цель{' '}
                  <select
                    value={opts.goal}
                    onChange={(e) => adjust({ goal: e.target.value as Profile['goal'] })}
                  >
                    {Object.entries(goals).map(([v, name]) => (
                      <option key={v} value={v}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Инструмент
                  <select
                    value={opts.instrument}
                    onChange={(e) => adjust({ instrument: e.target.value as Profile['instrument'] })}
                  >
                    {Object.entries(instruments).map(([v, name]) => (
                      <option key={v} value={v}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Уровень
                  <select
                    value={opts.level}
                    onChange={(e) => adjust({ level: Number(e.target.value) as Profile['level'] })}
                  >
                    {labels.map((name, i) => (
                      <option key={i} value={i}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Положение гитары
                  <select
                    value={opts.hand}
                    onChange={(e) => adjust({ hand: e.target.value as Profile['hand'] })}
                  >
                    <option value="right">Для правши</option>
                    <option value="left">Для левши</option>
                  </select>
                </label>
              </div>
              {opened && (
                <>
                  <div className="dm-focus">
                    <p className="dm-tag">{primary.type === 'repeat' ? 'Пора повторить' : goals[opts.goal]}</p>
                    <h3>{primary.title}</h3>
                    <p>{primary.detail}</p>
                    <a className="btn" href={primary.href}>
                      Открыть занятие ↗
                    </a>
                  </div>
                  <div className="dm-timeline">
                    {blocks.map((b, i) => (
                      <details
                        key={i}
                        open={active === i}
                        onToggle={(e) => {
                          if (e.currentTarget.open)
                            setTimeout(() => {
                              if (e.target instanceof HTMLDetailsElement && e.target.open) step(i);
                            }, 0);
                        }}
                      >
                        <summary>
                          <b>{b.time} мин</b>
                          <span>{b.title}</span>
                        </summary>
                        <p>{b.tip}</p>
                        <div className="dm-row">
                          <a href={b.href}>К материалу ↗</a>
                          {i < blocks.length - 1 && (
                            <button type="button" className="btn ink" onClick={() => step(i + 1)}>
                              Дальше →
                            </button>
                          )}
                        </div>
                      </details>
                    ))}
                  </div>
                  <section className="dm-jot">
                    <h3>Как прошло занятие?</h3>
                    <div className="dm-setup">
                      <label>
                        Фактические минуты
                        <input
                          type="number"
                          min="1"
                          max="240"
                          value={used || ''}
                          onChange={(e) => minutes(Number(e.target.value))}
                        />
                      </label>
                      <label>
                        Навык
                        <select
                          value={skill}
                          onChange={(e) => setSkill(e.target.value as PracticeLog['skill'])}
                        >
                          {Object.entries(skills).map(([k, v]) => (
                            <option key={k} value={k}>
                              {v}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <div className="dm-options">
                      {qualities.map((label, i) => (
                        <button
                          key={i}
                          type="button"
                          aria-pressed={quality === i + 1}
                          onClick={() => choose(i + 1)}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <div className="dm-row">
                      <button
                        className="btn ink"
                        type="button"
                        disabled={!quality || !Number.isInteger(used) || used < 1 || used > 240}
                        onClick={complete}
                      >
                        Записать в журнал
                      </button>
                      {notice && (
                        <button type="button" className="dm-under" onClick={closeDay}>
                          Обновить план
                        </button>
                      )}
                    </div>
                    <p role="status">{notice}</p>
                  </section>
                </>
              )}
            </div>
            <aside>
              <h3>Быстрый вход</h3>
              <div className="dm-quick">
                <a href="/read/odna-nota/?chapter=1&intro=1">Первые 15 минут ↗</a>
                <a href="/academy/">Карта обучения · 7 уровней ↗</a>
                <a href="/school/month/">Календарь на 30 дней ↗</a>
                <a href="/learn/">Маршруты обучения ↗</a>
                <a href="/programs/">Программы по целям ↗</a>
                <a href="/school/glossary/">Музыкальный словарь ↗</a>
                <a href="/school/textbook/">Мой учебник ↗</a>
                <a href="/school/teacher/">Режим преподавателя ↗</a>
                {activities.map((a) => (
                  <a key={a.href} href={a.href}>
                    {a.title} ↗
                  </a>
                ))}
                <a href="/school/progress/">Динамика занятий ↗</a>
                <a href="/school/achievements/">Достижения и сертификаты ↗</a>
                <a href="/tools/">Все тренажёры ↗</a>
                <a href="/search/">Найти материал ↗</a>
                <a href="/library/">Моя полка ↗</a>
              </div>
              {!!data.recent.length && (
                <>
                  <h3>Продолжить чтение</h3>
                  <JumpList items={data.recent.slice(0, 4)} />
                </>
              )}
              <p className="dm-caption">
                План учитывает цель, уровень и ваши отметки в журнале. Повторения назначаются через один, три
                или семь дней. История занятий хранится в этом браузере.
              </p>
              <button className="dm-under" onClick={() => tab(4)}>
                Перенести на другое устройство
              </button>
            </aside>
          </div>
        )}
        {screen === 1 && (
          <div className="dm-desk-body">
            <section>
              <h2>Паспорт гитариста</h2>
              <p>
                Сколько минут вы уделили каждому навыку. Длина полосы показывает долю времени относительно
                самого частого занятия.
              </p>
              <div className="dm-skills">
                {Object.entries(skills).map(([id, name]) => {
                  const rows = data.log.filter((d) => d.skill === id),
                    time = rows.reduce((n, r) => n + r.minutes, 0);
                  const max = Math.max(
                    1,
                    ...Object.keys(skills).map((k) =>
                      data.log.filter((r) => r.skill === k).reduce((n, r) => n + r.minutes, 0),
                    ),
                  );
                  return (
                    <div key={id}>
                      <div className="dm-row">
                        <strong>{name}</strong>
                        <span>{time} мин</span>
                      </div>
                      <progress value={time} max={max} />
                      <small>
                        {rows.length
                          ? 'Последняя проба · ' + qualities[rows.at(-1)!.quality - 1]
                          : 'Нет записей'}
                      </small>
                    </div>
                  );
                })}
              </div>
              <SkillMap
                shelf={shelf}
                done={data.done}
                initial={goalSkills[opts.goal]}
                instrument={opts.instrument}
                level={opts.level}
              />
              <PracticeStats />
              <h3>История занятий</h3>
              {!data.log.length ? (
                <p>Оцените свою первую попытку на вкладке «Сегодня».</p>
              ) : (
                <div className="dm-logs">
                  {[...data.log].reverse().map((row, i) => (
                    <div key={i}>
                      <time>{row.date.split('-').reverse().join('.')}</time>
                      <span>
                        {skills[row.skill]} · {row.minutes} мин
                      </span>
                      <span>{qualities[row.quality - 1]}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
            <aside>
              <h3>Достижения</h3>
              {!earned.length ? (
                <p>Чтобы начать, откройте книгу или пройдите первое занятие.</p>
              ) : (
                <div className="dm-awards">
                  {earned.map((text) => (
                    <span key={String(text)}>✓ {text}</span>
                  ))}
                </div>
              )}
              <h3>Практика</h3>
              <p>
                Пройдено уроков — {data.completed.length} из {shelf.lessons.length}.
              </p>
              <p>
                Правильных ответов в тренажёрах — {data.history.reduce((n, r) => n + r.points, 0)} из{' '}
                {data.history.reduce((n, r) => n + r.total, 0)} за последние {data.history.length} попыток.
              </p>
              <a className="dm-under" href="/diagnostic/">
                Пройти проверку знаний ↗
              </a>
            </aside>
          </div>
        )}
        {screen === 2 && (
          <section className="dm-folder">
            <h2>На репетицию</h2>
            <a href="/school/textbook/?from=saved" className="dm-under">Собрать учебник из избранного ↗</a>{' '}
            <a href="/school/audiobooks/" className="dm-under">
              Все аудиокниги ↗
            </a>{' '}
            <a href="/school/notes/" className="dm-under">
              Все заметки и выделения ↗
            </a>
            <p>
              Здесь собраны ваши заметки, выделения и сохранённые упражнения. Сами книги и тетради ждут вас на{' '}
              <a className="dm-under" href="/library/">
                полке
              </a>
              .
            </p>
            {data.marks.length ? (
              <JumpList
                items={data.marks}
                onRemove={(ref) => {
                  storeLocal(
                    savedKey,
                    favorites().filter((k) => k !== ref),
                  );
                  refreshLocal((n) => n + 1);
                }}
              />
            ) : (
              <a className="btn ink" href="/books/">
                Выбрать первую книгу →
              </a>
            )}
          </section>
        )}
        {screen === 3 && (
          <div className="dm-desk-body">
            <section>
              <h2>Книги в работе</h2>
              <p>
                Сохранённые книги и тетради собраны на{' '}
                <a href="/library/" className="dm-under">
                  вашей полке ↗
                </a>
                .
              </p>
              {data.recent.length ? (
                <JumpList items={data.recent} />
              ) : (
                <p>
                  <a className="btn ink" href="/books/">
                    Выбрать книгу →
                  </a>
                </p>
              )}
              {!!data.programs.length && (
                <>
                  <h2>Программы по целям</h2>
                  <JumpList items={data.programs} />
                </>
              )}
            </section>
            <aside>
              <h3>Самостоятельные уроки</h3>
              <p>
                Завершено {data.completed.length} из {shelf.lessons.length}.
              </p>
              <div className="dm-quick">
                <a href="/packs/">Выбрать тетрадь ↗</a>
                <a href="/school/offline/">Заниматься без сети ↗</a>
                <a href="/search/">Поиск по материалам ↗</a>
              </div>
              {!!data.completed.length && (
                <details>
                  <summary>Повторить пройденное</summary>
                  <JumpList
                    items={data.completed.map((l) => ({
                      title: l.title,
                      sub: l.goal + ' · ' + l.size + ' мин',
                      url: l.href,
                    }))}
                  />
                </details>
              )}
            </aside>
          </div>
        )}
        {screen === 4 && (
          <div className="dm-folder">
            <Sync />
          </div>
        )}
      </div>
    </div>
  );
}
