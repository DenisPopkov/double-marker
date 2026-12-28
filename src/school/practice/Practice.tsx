import {siteUrl} from '../../lib/host';
import { useEffect, useRef, useState, useMemo, type CSSProperties } from 'react';
import { api, problem } from '../../lib/api';
import { countText } from '../../data/topics';
import type { SchoolItem, StudentShelf } from '../plan';
import { readLocal, storeLocal } from '../local';
import { reportTool } from '../tool-report';
import {
  entryRef,
  linkFor,
  sequence,
  playhead,
  targetNotes,
  type Entry,
  type Score,
  type Sequence,
} from './model';
import { canRecord, fileHelp } from './recording';
import { Conductor, loadStems, pulseFor, type Mix, type Timbre } from './player';
import { Roll } from './Roll';
import { Takes, type Pair } from './Takes';
import '../school.css';
import './practice.css';

type Source = { book: string; chapter: number; key: string };
type LoopState = ReturnType<typeof playhead>;
const dataKey = 'dm.rehearsal.v1';
function initialSource() {
  const params = new URLSearchParams(location.search);
  const local = readLocal<Partial<Source>>(dataKey, {});
  const book = params.get('book') || local?.book || 'p01';
  if (!/^p(?:0[1-9]|[1-9]\d|100)$/.test(book)) return { book: 'p01', chapter: 0, key: '' };
  const chapter = params.has('book') ? Number(params.get('chapter')) : local?.chapter;
  const key = params.has('book') ? params.get('clip') : local?.key;
  return {
    book,
    chapter: Number(chapter) || 0,
    key: typeof key === 'string' && /^(?:b|lab)?[1-9]\d{0,2}$/.test(key) ? key : '',
  };
}
function findSource(list: Entry[], next: Source) {
  return (
    list.find((t) => t.chapter === next.chapter && t.key === next.key) ||
    list.find((t) => t.chapter === next.chapter) ||
    list.find((t) => t.demo) ||
    list[0]
  );
}
export function Practice() {
  const [books, show] = useState<SchoolItem[]>([]),
    [list, supply] = useState<Entry[]>([]),
    [score, set] = useState<Score>();
  const [error, fail] = useState(''),
    [q, search] = useState(''),
    [notice, note] = useState(''),
    [source, change] = useState<Source>();
  const [rev, refresh] = useState(0),
    [loading, load] = useState(false);
  const [pair, keep] = useState<Pair>([]),
    [slot, place] = useState(0);
  const [playing, hold] = useState(false);
  useEffect(() => {
    const c = new AbortController();
    api<StudentShelf>('/api/school/me', undefined, c.signal)
      .then((s) => {
        if (c.signal.aborted) return;
        const input = initialSource();
        const has = s.books.some((b) => b.id === input.book);
        show(s.books);
        if (!has) {
          set(undefined);
          supply([]);
          change({ book: 'p01', chapter: 0, key: '' });
          note('Такой книги нет в списке. Выберите другую в поле «Книга».');
        } else change((prev) => (prev?.book === input.book ? prev : input));
      })
      .catch((e) => {
        if (!c.signal.aborted) {
          show([]);
          set(undefined);
          supply([]);
          fail(problem(e));
        }
      });
    return () => c.abort();
  }, [rev]);
  useEffect(() => {
    if (!source) return;
    const c = new AbortController();
    const selected = source;
    async function update() {
      load(true);
      fail('');
      set(undefined);
      hold(false);
      const id = selected.book;
      const items =
        list[0]?.id === id ? list : await api<Entry[]>(`/api/editions/${id}/practice`, undefined, c.signal);
      if (c.signal.aborted) return;
      supply(items);
      const pick = findSource(items, selected);
      if (!pick) throw Error('Пустая подборка');
      if (selected.key && (pick.key !== selected.key || pick.chapter !== selected.chapter))
        note('Это упражнение выполняется в книге. Для репетиции выбран ближайший пример.');
      const data = await api<Score>(
        `/api/editions/${id}/chapters/${pick.chapter}/practice/${pick.key}`,
        undefined,
        c.signal,
      );
      if (c.signal.aborted) return;
      set(data);
      load(false);
      history.replaceState(null, '', siteUrl(linkFor(id, pick.chapter, pick.key)));
      storeLocal(dataKey, { book: id, chapter: pick.chapter, key: pick.key });
    }
    void update().catch((e) => {
      if (!c.signal.aborted) {
        load(false);
        supply([]);
        fail(problem(e));
      }
    });
    return () => c.abort();
  }, [source]);
  const shown = list.filter((t) =>
    [t.title, t.unit, t.code]
      .join(' ')
      .toLowerCase()
      .replaceAll('ё', 'е')
      .includes(q.trim().toLowerCase().replaceAll('ё', 'е')),
  );
  const book = books.find((b) => b.id === source?.book);
  function pick(t?: Entry) {
    if (t) {
      note('');
      change({ book: t.id, chapter: t.chapter, key: t.key });
    }
  }
  const index = score ? list.findIndex((t) => entryRef(t) === entryRef(score)) : -1;
  const here = !!score && shown.some((t) => entryRef(t) === entryRef(score));
  return (
    <div className="dm-school rp-page">
      <header className="dm-band dark grain">
        <div className="wrap">
          <div>
            <p className="dm-tag">Самостоятельная практика</p>
            <h1>
              Репетиция <em>по TAB</em>
            </h1>
            <p>
              Выберите отрывок. Послушайте, сыграйте следом и сравните свой дубль с ритмом и нотами примера.
            </p>
          </div>
          <a className="dm-under" href="/school/listener/">Разбор игры ↗</a>
          <a className="dm-under" href="/school/#results">
            Мои результаты ↗
          </a>
        </div>
      </header>
      <div className="wrap rp-main">
        {notice && (
          <p className="rp-note" role="status">
            {notice}
          </p>
        )}
        {!!books.length && (
          <fieldset className="rp-source" disabled={playing || loading}>
            <label>
              Книга
              <select
                aria-label="Книга"
                value={source?.book}
                onChange={(e) => {
                  search('');
                  note('');
                  supply([]);
                  change({ book: e.target.value, chapter: 0, key: '' });
                }}
              >
                {books.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.id.toUpperCase()} · {b.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Найти пример
              <input
                type="search"
                placeholder="Код или тема"
                value={q}
                maxLength={90}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            <label>
              Пример · {shown.length} из {list.length}
              <select
                aria-label="Пример"
                value={here ? entryRef(score!) : ''}
                onChange={(e) => pick(list.find((t) => entryRef(t) === e.currentTarget.value))}
              >
                {!here && (
                  <option value="" disabled>
                    {shown.length ? 'Выберите из списка' : 'Нет совпадений'}
                  </option>
                )}
                {shown.map((t) => (
                  <option value={entryRef(t)} key={entryRef(t)}>
                    {t.code} · {t.title}
                    {t.demo ? ' · видео' : ''}
                  </option>
                ))}
              </select>
            </label>
            <div className="rp-swaps">
              <button
                type="button"
                aria-label="Предыдущий пример"
                disabled={index <= 0}
                onClick={() => {
                  search('');
                  pick(list[index - 1]);
                }}
              >
                ←
              </button>
              <button
                type="button"
                aria-label="Следующий пример"
                disabled={index < 0 || index >= list.length - 1}
                onClick={() => {
                  search('');
                  pick(list[index + 1]);
                }}
              >
                →
              </button>
            </div>
          </fieldset>
        )}
        {error ? (
          <p className="rp-note" role="alert">
            {error}{' '}
            <button
              className="dm-under"
              onClick={() => {
                fail('');
                change(undefined);
                refresh((n) => n + 1);
              }}
            >
              Повторить
            </button>{' '}
          </p>
        ) : !score ? (
          <p role="status">Загружаем примеры…</p>
        ) : (
          book && (
            <Session
              key={score.id + score.code}
              score={score}
              book={book}
              hold={hold}
              pair={pair}
              keep={keep}
              slot={slot}
              place={place}
            />
          )
        )}
        <p className="rp-footer">
          В подборке — примеры из всех книг. Диктанты и проверочные вопросы выполняйте в читалке.{' '}
          <a href="/books/">К каталогу книг ↗</a>
        </p>
      </div>
    </div>
  );
}

const names = {
  manual: 'Табулатура из видеопрактики',
  chart: 'Аппликатура со схемы',
  variant: 'Вариант аппликатуры подобран автоматически',
  notes: 'Показаны звучащие ноты',
};
const defaultMix = (duet: boolean): Mix => ({ tracks: duet ? [0.77, 0.77] : [1], volume: 0.76, click: 0.38 });
function Session({
  score,
  book,
  hold,
  pair,
  keep,
  slot,
  place,
}: {
  score: Score;
  book: SchoolItem;
  hold: (b: boolean) => void;
  pair: Pair;
  keep: (p: Pair) => void;
  slot: number;
  place: (n: number) => void;
}) {
  const [mix, mixTo] = useState(() => defaultMix(score.duet));
  const [tempo, set] = useState<Sequence>({
    start: 0,
    end: score.cells.length - 1,
    bpm: score.bpm,
    step: 0,
    every: 2,
    cycles: 2,
    count: 4,
    respond: false,
  });
  const [tone, sound] = useState<Timbre>('model'),
    [pulse, beat] = useState(pulseFor(score));
  const [zoom, resize] = useState(100),
    [cursor, seek] = useState(0),
    [status, run] = useState<'idle' | 'busy' | 'live'>('idle');
  const [spot, draw] = useState<LoopState>(),
    [error, fail] = useState(''),
    [notice, note] = useState(''),
    [recording, record] = useState(false),
    [level, meter] = useState(0);
  const [large, enlarge] = useState(false),
    [ready, allow] = useState(false);
  const [lane, analyze] = useState(-1);
  const panel = useRef<HTMLDivElement>(null);
  const runner = useMemo(() => new Conductor(), []);
  const plan = useMemo(() => sequence(score, tempo), [score, tempo]);
  const targets = useMemo(
    () =>
      targetNotes(tempo.respond ? plan.filter((p) => p.response) : plan, score, tempo.start, tempo.end, lane),
    [score, plan, tempo, lane],
  );
  const live = status !== 'idle',
    at = spot?.cell ?? cursor;
  const length = plan.at(-1)?.end ?? 0;
  const name = score.id.toUpperCase() + ' · ' + score.code + ' · ' + (tempo.start + 1) + '–' + (tempo.end + 1);
  const origin = [
    name,
    tempo.bpm,
    tempo.cycles,
    tempo.step,
    tempo.every,
    tempo.count,
    Number(tempo.respond),
    lane,
  ].join('/');
  const done = () => {
    hold(false);
    run('idle');
    draw(undefined);
    meter(0);
    record(false);
  };
  function stop() {
    runner.stop();
    done();
  }
  function update(change: Partial<Sequence>) {
    if (live) stop();
    set((v) => ({ ...v, ...change }));
    note('');
  }
  function move(n: number) {
    if (live) stop();
    seek(Math.max(0, Math.min(score.cells.length - 1, n)));
  }
  function apply(update: Partial<Mix>) {
    const next = { ...mix, ...update };
    runner.setMix(next);
    mixTo(next);
  }
  function take(x: Pair[number]) {
    const current: Pair = [...pair];
    current[slot] = x;
    keep(current);
  }
  function open(yes: boolean) {
    enlarge(yes);
    if (!yes && document.fullscreenElement === panel.current && document.exitFullscreen)
      void document.exitFullscreen().catch(() => {});
    if (yes && panel.current?.requestFullscreen) void panel.current.requestFullscreen().catch(() => {});
  }
  useEffect(() => {
    if (!large) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const exit = () => {
      if (document.fullscreenElement !== panel.current) enlarge(false);
    };
    document.addEventListener('fullscreenchange', exit);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener('fullscreenchange', exit);
    };
  }, [large]);
  useEffect(() => {
    allow(canRecord());
    const hide = () => {
      if (document.hidden) {
        runner.stop();
        done();
        enlarge(false);
      }
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      runner.close();
    };
  }, [runner]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && large) {
        open(false);
        return;
      }
      if (
        e.metaKey ||
        e.altKey ||
        e.ctrlKey ||
        e.repeat ||
        (e.target instanceof HTMLElement &&
          e.target.closest('input,textarea,select,button,a,audio,[contenteditable]'))
      )
        return;
      const box = panel.current?.getBoundingClientRect();
      if (!box || box.bottom < 0 || box.top > innerHeight) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (live) stop();
        else start(false);
      }
      if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
        e.preventDefault();
        move(at + (e.code === 'ArrowLeft' ? -1 : 1));
      }
      if (e.code === 'BracketLeft') update({ start: at, end: Math.max(at, tempo.end) });
      if (e.code === 'BracketRight') update({ start: Math.min(tempo.start, at), end: at });
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  });
  function start(withMic: boolean) {
    if (live) return;
    hold(true);
    fail('');
    note('');
    record(withMic);
    run('busy');
    seek(tempo.start);
    void runner.start({
      loops: plan,
      pick: (ctx, bpm, signal) => loadStems(ctx, score, tone, bpm, signal),
      record: withMic,
      count: tempo.count,
      pulse,
      mix,
      tick(time, peak) {
        run('live');
        draw(playhead(plan, time, score.cells, tempo.start, tempo.end));
        meter(peak);
      },
      finish(wave) {
        done();
        seek(tempo.start);
        if (wave) {
          take({ origin, wave, label: name + ' · ' + (slot ? 'Б' : 'А'), shift: 0 });
          open(false);
          note('Дубль ' + (slot ? 'Б' : 'А') + ' готов. Сверьте его с планом ниже.');
          requestAnimationFrame(() => document.getElementById('takes')?.scrollIntoView({ block: 'start' }));
        } else note('Готово. Прослушайте ещё раз или смените темп.');
      },
      failure(message) {
        done();
        fail(message);
      },
    });
  }
  const read = book.href + '?chapter=' + score.chapter + (score.sheet ? '&sheet=' + score.sheet : '');
  const last = score.cells.length - 1;
  return (
    <>
      <div className="rp-top">
        <div>
          <p className="dm-tag">
            {score.id.toUpperCase()} · {score.code} · {score.unit}
          </p>
          <h2>{score.title}</h2>
        </div>
        <a href={read} className="dm-under">
          Вернуться к главе ↗
        </a>
      </div>
      {score.task && <p className="rp-task">{score.task}</p>}
      <div ref={panel} className={'rp-panel' + (large ? ' rp-full' : '')} data-rp-panel>
        <div className="rp-cap">
          <span>
            <b>{spot?.bpm ?? tempo.bpm}</b> BPM <i>·</i> {score.meter ? score.meter + ' · ' : ''}
            {spot
              ? 'Круг ' + spot.lap + ' из ' + plan.length
              : countText(plan.length, 'повтор', 'повтора', 'повторов')}
          </span>
          <span className="rp-sign" data-response={spot?.response}>
            {spot?.remaining
              ? 'Отсчёт · ' + spot.remaining
              : spot?.response
                ? 'Ваша очередь'
                : recording
                  ? '● Запись'
                  : live
                    ? 'Слушайте'
                    : 'А—Б · ' + (tempo.start + 1) + '–' + (tempo.end + 1)}
          </span>
          <div className="rp-view">
            <button
              type="button"
              aria-label="Уменьшить табулатуру"
              disabled={zoom <= 80}
              onClick={() => resize(zoom - 20)}
            >
              −
            </button>
            <button
              type="button"
              aria-label="Увеличить табулатуру"
              disabled={zoom >= 180}
              onClick={() => resize(zoom + 20)}
            >
              +
            </button>
            <button type="button" aria-pressed={large} onClick={() => open(!large)}>
              {large ? 'Свернуть' : 'На весь экран'}
            </button>
          </div>
        </div>
        <Roll
          first={tempo.start}
          last={tempo.end}
          active={at}
          score={score}
          playing={live}
          select={move}
          zoom={zoom}
        />
        <div className="rp-pulse" style={{ '--fill': (spot?.pulse ?? 0) * 100 + '%' } as CSSProperties}>
          <i />
        </div>
        <div className="rp-controls">
          <button type="button" className="rp-play" onClick={() => (live ? stop() : start(false))}>
            {live ? (recording ? 'Отменить запись' : '■ Стоп') : '▶ Играть'}
          </button>
          {live && recording ? (
            <button
              type="button"
              className="rp-mic"
              disabled={status !== 'live'}
              onClick={() => runner.finishEarly()}
            >
              Завершить дубль
            </button>
          ) : !live && ready ? (
            <button type="button" className="rp-mic" onClick={() => start(true)}>
              ● Записать {slot ? 'Б' : 'А'}
            </button>
          ) : (
            !live && (
              <a className="dm-under" href="#takes" onClick={() => open(false)}>
                Открыть запись
              </a>
            )
          )}
          <button
            type="button"
            className="rp-ab"
            onClick={() => update({ start: at, end: Math.max(at, tempo.end) })}
          >
            А · Начало
          </button>
          <button
            type="button"
            className="rp-ab"
            onClick={() => update({ end: at, start: Math.min(at, tempo.start) })}
          >
            Б · Конец
          </button>
          <button
            type="button"
            disabled={tempo.start === 0 && tempo.end === last}
            onClick={() => {
              move(0);
              update({ start: 0, end: last });
            }}
          >
            Вся фраза
          </button>
        </div>
        <div className="rp-sliders">
          <label>
            Темп <output>{tempo.bpm} BPM</output>
            <input
              aria-label="Темп репетиции"
              type="range"
              min={40}
              max={156}
              value={tempo.bpm}
              disabled={live}
              onChange={(e) => update({ bpm: +e.target.value })}
            />
          </label>
          <label>
            Метроном <output>{Math.round(mix.click * 100)}%</output>
            <input
              aria-label="Громкость метронома"
              type="range"
              min={0}
              max={100}
              value={Math.round(mix.click * 100)}
              onChange={(e) => apply({ click: +e.target.value / 100 })}
            />
          </label>
          {mix.tracks.map((v, i) => (
            <label key={i}>
              {score.duet ? 'Партия ' + (i + 1) : 'Гитара'} <output>{Math.round(v * 100)}%</output>
              <input
                aria-label={score.duet ? 'Громкость партии ' + (i + 1) : 'Громкость гитары'}
                type="range"
                min={0}
                max={100}
                value={Math.round(v * 100)}
                onChange={(e) =>
                  apply({ tracks: mix.tracks.map((n, j) => (i === j ? +e.target.value / 100 : n)) })
                }
              />
            </label>
          ))}
        </div>
        <div className="rp-player-note">
          {recording && (
            <label>
              Микрофон <meter min={0} max={1} value={level} high={0.89} low={0.01} optimum={0.45} />
            </label>
          )}
          <span role="status">{status === 'busy' ? 'Готовим звук…' : notice}</span>
          {error && <span role="alert">{error}</span>}
        </div>
      </div>
      <div className="rp-tip">
        <p>
          <strong>{names[score.kind]}.</strong> {score.capo ? 'Каподастр на ладу ' + score.capo + '. ' : ''}
          Длительности различаются. Начало каждой атаки отмечает движущаяся рамка. Выберите позицию, затем
          укажите ею начало или конец фразы.
        </p>
        <details>
          <summary>Как читать и управлять</summary>
          <p>
            Сверху первая, самая тонкая струна. Цифра на линии обозначает лад, 0 — открытую струну, «×» — глухой
            удар. При каподастре считайте от него. Одновременные ноты стоят в одной колонке. Черта означает
            продолжение звука, точка без цифры оставляет движение без новой атаки.
          </p>
          <p>
            В примерах с двумя партиями у второй цифры выделены синим. Если одновременные ноты не укладываются
            на инструмент, показана их высота. Для автоматически подобранных позиций попробуйте другую струну с
            той же нотой, если так удобнее.
          </p>
          <p>
            Пробел запускает и останавливает звук. Стрелки перемещают курсор. Клавиши [ и ] устанавливают
            границы. При выборе отрывка во время воспроизведения звук останавливается.
          </p>
        </details>
      </div>
      <fieldset className="rp-settings" disabled={live}>
        <legend>План повторов</legend>
        <div className="rp-grid">
          <label>
            Повторы
            <select
              aria-label="Повторы"
              value={tempo.cycles}
              onChange={(e) => update({ cycles: +e.target.value })}
            >
              {(tempo.respond ? [2, 4, 6, 8, 10, 12, 16, 24] : [1, 2, 3, 4, 6, 8, 10, 12, 16, 24]).map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label>
            Прибавлять
            <select
              aria-label="Шаг темпа"
              value={tempo.step}
              onChange={(e) => update({ step: +e.target.value })}
            >
              {[0, 1, 2, 3, 4, 5, 8].map((n) => (
                <option value={n} key={n}>
                  {n ? '+' + n + ' BPM' : 'Без ускорения'}
                </option>
              ))}
            </select>
          </label>
          <label>
            Через сколько {tempo.respond ? 'пар' : 'кругов'}
            <select
              disabled={!tempo.step}
              value={tempo.every}
              onChange={(e) => update({ every: +e.target.value })}
            >
              {[1, 2, 3, 4].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label>
            Отсчёт
            <select
              aria-label="Отсчёт"
              value={tempo.count}
              onChange={(e) => update({ count: +e.target.value })}
            >
              {[0, 2, 3, 4, 8].map((n) => (
                <option value={n} key={n}>
                  {n ? n + ' ♩' : 'Без отсчёта'}
                </option>
              ))}
            </select>
          </label>
          <label>
            Клик
            <select value={pulse} onChange={(e) => beat(+e.target.value)}>
              <option value="1">По восьмым</option>
              <option value="2">По четвертям</option>
              <option value="3">Пунктирная четверть</option>
              <option value="4">По половинным</option>
            </select>
          </label>
          <label>
            Звук
            <select value={tone} disabled={score.fixedTone} onChange={(e) => sound(e.target.value as Timbre)}>
              <option value="model">{score.fixedTone ? 'Тембр из книги' : 'Модель струны'}</option>
              <option value="electric">Электрогитара</option>
              <option value="nylon">Нейлон</option>
            </select>
          </label>
          {score.duet && (
            <label>
              Что проверяем
              <select value={lane} onChange={(e) => analyze(+e.target.value)}>
                <option value="-1">Обе партии</option>
                <option value="0">Первую партию</option>
                <option value="1">Вторую партию</option>
              </select>
            </label>
          )}
        </div>
        <label className="rp-check">
          <input
            type="checkbox"
            checked={tempo.respond}
            onChange={(e) =>
              update({
                respond: e.target.checked,
                cycles: e.target.checked ? Math.ceil(tempo.cycles / 2) * 2 : tempo.cycles,
              })
            }
          />{' '}
          Чередовать образец и мою игру
        </label>
        <p>
          {tempo.respond ? 'На чётных повторах останется только клик. Оценка учитывает ваши ответы. ' : ''}Всего{' '}
          {length.toFixed(1).replace('.', ',')} с · {tempo.bpm}
          {tempo.step ? ' → ' + plan.at(-1)?.bpm : ''} BPM{tempo.step ? ' · предел 156 BPM' : ''}.
        </p>
        <div className="dm-options">
          <button type="button" onClick={() => update({ bpm: Math.max(40, Math.round(score.bpm * 0.66)) })}>
            Замедлить до ⅔
          </button>
          <button type="button" onClick={() => update({ bpm: score.bpm, step: 0 })}>
            Темп из книги
          </button>
          <button
            type="button"
            onClick={() => apply({ tracks: mix.tracks.map(() => 0), click: Math.max(0.3, mix.click) })}
          >
            Один метроном
          </button>
          <button type="button" onClick={() => apply(defaultMix(score.duet))}>
            Вернуть партии
          </button>
          <button
            type="button"
            onClick={() =>
              note(
                reportTool({
                  tool: 'practice',
                  exercise: name,
                  bpm: tempo.bpm,
                  detail: 'План · ' + tempo.cycles + ' повторов до ' + plan.at(-1)?.bpm + ' BPM',
                })
                  ? 'План записан в журнал.'
                  : 'Не удалось сохранить план.',
              )
            }
          >
            Записать план в журнал
          </button>
        </div>
      </fieldset>
      <div className="rp-note">
        <b>{ready ? 'Перед записью наденьте наушники.' : 'Как записать свой дубль'}</b>
        <p>
          {ready
            ? 'Включите запись и сыграйте фразу после отсчёта. При записи в микрофон не попадёт цифровая копия образца. При прослушивании через колонки он может быть слышен в комнате.'
            : fileHelp}
        </p>
      </div>
      <Takes
        pair={pair}
        slot={slot}
        setSlot={place}
        replace={take}
        locked={live}
        name={name}
        origin={origin}
        targets={targets}
        bpm={tempo.bpm}
        tool="practice"
        again={(n) => {
          const start = Math.max(0, n - 2);
          update({ start, end: Math.min(last, n), bpm: Math.max(40, tempo.bpm - 8), step: 0, cycles: 4 });
          move(start);
          panel.current?.scrollIntoView({ block: 'center' });
        }}
      />
    </>
  );
}
