import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { reportTool } from '../tool-report';
import { canRecord, fileHelp, audioBuffer, download, type Wave } from '../practice/recording';
import { Conductor } from '../practice/player';
import { Roll } from '../practice/Roll';
import { Takes, type Pair } from '../practice/Takes';
import type { Loop } from '../practice/model';
import { playhead } from '../practice/model';
import { Desk, Export } from '../band/Desk';
import { Paper } from '../band/Print';
import { accents, stereo, settings, extract } from '../band/mixer';
import { renderBand, trackNames, rate } from '../band/render';
import { Composer } from './Composer';
import {
  compose,
  defaultPiece,
  emptyPiece,
  dump,
  parseDraft,
  fromHarmony,
  harmonyKey,
  maxLength,
  type Draft,
} from './model';
import {
  append,
  compare,
  convert,
  drop,
  fetchParts,
  initial,
  label,
  lessons,
  load,
  place,
  remember,
  remove,
  save,
  saves,
  spliceTakes,
  timing,
  type Backing,
  type Edit,
  type Session,
  type Version,
} from './session';
import '../school.css';
import '../practice/practice.css';
import '../band/band.css';
import './studio.css';

const trackSources = Object.keys(lessons) as (keyof typeof lessons)[];
const warn = (e: unknown) =>
  e instanceof Error && /^[А-ЯЁ]/.test(e.message)
    ? e.message
    : 'Не удалось выполнить действие. Проверьте доступ к хранилищу и свободное место.';
const series = (length: number) => Array.from({ length }, (_, i) => i);
const tasks = [
  'Запишите замысел в одном предложении. Назовите темп и место, где изменится характер.',
  'Соберите вопрос и ответ. Измените ритм окончания второй фразы и оставьте место для баса.',
  'Проверьте форму под один клик. Запишите сквозной дубль и вторую попытку трудного места.',
  'Соберите одну партию из двух дублей. Проверьте стык без клика и в контексте группы.',
  'Сохраните исходный баланс. Уберите лишние партии и проверьте новый вариант на тихой громкости.',
  'Скачайте микс и дорожки. Послушайте WAV с начала до конца и запишите, что улучшите в следующей версии.',
];
export function Studio() {
  // The mixer synthesises audio on first render. Start it only in the browser.
  const [ready, show] = useState(false);
  useEffect(() => show(true), []);
  return (
    <div className="dm-school rp-page bn-page st-page">
      <header className="dm-band dark grain">
        <div className="wrap">
          <div>
            <p className="dm-tag">Итоговый проект</p>
            <h1>
              Моя <em>студия</em>
            </h1>
            <p>
              Соберите пьесу из отдельных тактов, сыграйте под свою аранжировку и сведите дубли. Звук и версии
              хранятся в вашем браузере.
            </p><a className="dm-under" href="/school/score/">Редактор нот и табулатур ↗</a>
          </div>
          <a className="dm-under" href="/school/band/">
            Игра с группой ↗
          </a>
        </div>
      </header>
      <div className="wrap rp-main">{ready ? <SessionDesk /> : <p role="status">Открываем студию…</p>}</div>
    </div>
  );
}
function SessionDesk() {
  const [s, send] = useState<Session>(() => initial()),
    [pending, wait] = useState(false),
    [note, tell] = useState(''),
    [error, fail] = useState('');
  const [library, list] = useState<Version[]>([]),
    [confirm, ask] = useState(''),
    [dirty, change] = useState(false),
    [flip, swap] = useState(false);
  const [pair, keep] = useState<Pair>([]),
    [slot, choose] = useState(0);
  const [sample, parts] = useState<Backing>(),
    [index, seek] = useState(0),
    [scope, crop] = useState(false),
    [cycles, repeat] = useState(1);
  const [status, run] = useState('idle'),
    [head, draw] = useState(0),
    [meter, reading] = useState(0),
    [click, setClick] = useState(0),
    [intro, count] = useState(true),
    [ready, can] = useState(false);
  const undo = useRef<Session[]>([]),
    redo = useRef<Session[]>([]),
    loaded = useRef(false);
  const pendingAudio = useRef<AbortController | undefined>(undefined);
  const [result, announce] = useState('');
  const runner = useMemo(() => new Conductor(), []);
  const live = status !== 'idle',
    mic = status === 'record',
    locked = live || pending;
  const own = s.source === 'own',
    clock = timing(s);
  const { bpm, meter: signature, count: bars, duration, length } = clock;
  const bar = Math.min(bars - 1, index);
  const start = scope ? bar * length : 0,
    span = scope ? length : duration;
  const countIn = intro ? length : 0;
  const plan: Loop[] = series(cycles).map((i) => ({
    lap: i + 1,
    bpm,
    start: countIn + i * span,
    end: countIn + (i + 1) * span,
    from: start,
    length: span,
    response: false,
  }));
  const scoreData = useMemo(() => compose(s.draft), [s.draft]);
  // The title and section text may change at each keystroke. Only render when a note, rhythm or grip changes.
  const renderKey = JSON.stringify({
    ...s.draft,
    title: '',
    bars: s.draft.bars.map((b) => [b.chord, b.line, b.part]),
  });
  const base = useMemo<Backing>(() => {
    if (!own && sample) return sample;
    const { piece, score, shape } = scoreData;
    return { waves: renderBand(piece, score, piece.bpm, shape), names: trackNames(2, true), help: '' };
  }, [renderKey, sample, own]);
  const tracks = useMemo(() => {
    const all = [...base.waves, ...s.layers.map((l) => l.wave)];
    return all.map((w, i) => place(w, s.edits[i], duration, bars));
  }, [s.layers, base, s.edits, duration, bars]);
  const names = [...base.names, ...s.layers.map((l) => l.label)].map((v, i) => s.edits[i].name || v);
  const mix = useMemo(() => settings(s.rows, s.volume, click), [s.rows, s.volume, click]);
  const before = s.before;
  const time = plan.at(-1)!.end;
  const current = Math.min(
    bars - 1,
    Math.floor((start + (Math.max(0, head - countIn) % span)) / length + 1e-7),
  );
  const active = live ? current : bar;
  const action = label(s),
    ref = [s.source, bpm, signature, bars, start, span, countIn, cycles].join('/');
  const score = scoreData.score;
  function reset() {
    run('idle');
    draw(0);
    reading(0);
  }
  function stop() {
    runner.stop();
    reset();
  }
  function replace(t: Pair[number]) {
    const v: Pair = [...pair];
    v[slot] = t;
    keep(v);
  }
  function history(next: Session) {
    undo.current = [...undo.current.slice(-19), s];
    redo.current = [];
    send(next);
    change(true);
    announce('');
  }
  function patch(v: Partial<Session>) {
    history({ ...s, ...v });
  }
  function alter(next: Draft) {
    patch({ draft: next });
    seek(Math.min(index, next.bars.length - 1));
  }
  function rewind(back: boolean) {
    const a = back ? undo : redo,
      b = back ? redo : undo;
    const next = a.current.at(-1);
    if (!next) return;
    a.current.pop();
    b.current.push(s);
    send(next);
    change(true);
    swap(false);
    seek(0);
  }
  function updateEdit(i: number, v: Partial<Edit>) {
    patch({ edits: s.edits.map((e, k) => (i === k ? { ...e, ...v } : e)) });
  }
  async function busy(task: () => Promise<void>) {
    if (pending) return;
    wait(true);
    fail('');
    tell('');
    announce('');
    try {
      await task();
    } catch (e) {
      fail(warn(e));
    } finally {
      wait(false);
    }
  }
  function libraryList() {
    return saves().then(list);
  }
  async function open(next: Session) {
    pendingAudio.current?.abort();
    const c = (pendingAudio.current = new AbortController());
    const data = next.source === 'own' ? undefined : await fetchParts(next.source, c.signal);
    c.signal.throwIfAborted();
    // Open only after an explicit choice to save or discard the current work.
    stop();
    parts(data);
    undo.current = [];
    redo.current = [];
    swap(false);
    send(next);
    change(false);
    seek(0);
    crop(false);
    repeat(1);
    setClick(0);
    tell('Открыта работа «' + label(next) + '».');
  }
  const [planned, confirmOpen] = useState<Session>();
  function openAsk(next: Session) {
    if (dirty) {
      confirmOpen(next);
      tell('Сохраните версию или подтвердите замену.');
      document.querySelector('.st-nav')?.scrollIntoView({ block: 'start' });
    } else void busy(() => open(next));
  }
  function fromSaved() {
    try {
      const data = localStorage.getItem(harmonyKey);
      if (!data) throw Error('Сначала сохраните работу в мастерской гармонии.');
      openAsk(initial(fromHarmony(data)));
    } catch (e) {
      fail(warn(e));
    }
  }
  useEffect(() => {
    if (!loaded.current) {
      loaded.current = true;
      const params = new URLSearchParams(location.search);
      const source = trackSources.find((id) => id === params.get('source'));
      if (params.get('from') === 'harmony') fromSaved();
      else if (source) openAsk(initial(defaultPiece(), source));
    }
    can(canRecord());
    void libraryList().catch(() =>
      fail('Браузер не предоставил хранилище. Скачайте WAV и ноты перед выходом.'),
    );
    const hide = () => {
      if (document.hidden) stop();
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      pendingAudio.current?.abort();
      runner.close();
    };
  }, [runner]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  useEffect(() => runner.setMix(mix), [mix, runner]);
  function play(record: boolean) {
    run(record ? 'record' : 'play');
    tell('');
    fail('');
    announce('');
    void runner.start({
      loops: plan,
      record,
      mix,
      count: intro ? 1 : 0,
      pulse: 2,
      accents: accents(signature),
      pick: async (ctx) => tracks.map((w) => audioBuffer(ctx, w)),
      tick: (t, v) => {
        draw(t);
        reading(v);
      },
      finish: (wave) => {
        reset();
        if (wave) {
          replace({ wave, origin: 'studio/' + ref, label: action + ' · ' + (slot ? 'Б' : 'А'), shift: 0 });
          announce('Дубль записан. Нажмите «Открыть в микшере» под записью, чтобы добавить его к группе.');
        } else announce('Дошли до конца. Выберите один такт для повторения или сохраните баланс.');
      },
      failure: (why) => {
        reset();
        announce(why);
      },
    });
  }
  function toDesk(wave: Wave) {
    void busy(async () => {
      const song = await convert(wave),
        take = pair[slot]!;
      const match = take.origin.startsWith('studio/') ? take.origin.split('/') : undefined;
      // Origin records both the original count-in and punch-in. Imported audio
      // starts from the selected bar. A positive measured latency is removed.
      const vals = match?.slice(6, 9).map(Number);
      const recorded = !!(
        vals &&
        match?.length === 10 &&
        vals.every((v) => Number.isFinite(v) && v >= 0 && v <= 240)
      );
      const seconds = recorded ? vals![0] : start;
      const offset = Math.round(1000 * ((Number.isFinite(seconds) ? seconds : 0) - take.shift));
      const range = recorded
        ? song.samples.slice(Math.round(vals![2] * rate), Math.round((vals![2] + vals![1]) * rate))
        : song.samples;
      if (!range.length) throw Error('Запись закончилась до вступления. Запишите дубль ещё раз.');
      history(append(s, { wave: { rate, samples: range }, label: take.label || 'Дубль' }, offset));
      swap(false);
      announce('Дубль в микшере. Сместите его вручную, если слышите задержку.');
      document.getElementById('st-mixer')?.scrollIntoView({ block: 'start' });
    });
  }
  function persist() {
    void busy(async () => {
      const version = await save(s);
      change(false);
      await libraryList();
      tell('Версия «' + version.title + '» сохранена в этом браузере.');
      reportTool({
        tool: 'studio',
        exercise: version.title,
        bpm,
        detail: version.parts + ' дор. · ' + bars + ' такт. · ' + s.steps.length + '/6 этапов проекта',
      });
    });
  }
  const first = scope ? score.bars[Math.min(bar, score.bars.length - 1)].from : 0;
  const last = scope ? score.bars[Math.min(bar, score.bars.length - 1)].to : score.cells.length - 1;
  const pointer =
    live && own
      ? playhead(plan, head, score.cells, first, last).cell
      : score.bars[Math.min(active, score.bars.length - 1)].from;
  const projectId = s.source + '-' + bpm + 'bpm';
  return (
    <>
      <div className="st-nav">
        <div className="dm-row">
          <div>
            <p className="dm-tag">
              {own ? 'Мой проект' : s.source.toUpperCase() + ' · мультитрек'} ·{' '}
              {dirty ? 'есть изменения' : 'открыт'} · {names.length} дор.
            </p>
            <h2>{action || 'Без названия'}</h2>
          </div>
          <div className="dm-options">
            <button type="button" disabled={locked || !undo.current.length} onClick={() => rewind(true)}>
              Отменить
            </button>
            <button type="button" disabled={locked || !redo.current.length} onClick={() => rewind(false)}>
              Повторить
            </button>
            <button type="button" disabled={locked} onClick={persist} className="st-save">
              Сохранить версию
            </button>
          </div>
        </div>
        <div className="dm-options st-choices">
          <button disabled={locked} onClick={() => openAsk(initial(emptyPiece()))}>
            С чистого такта
          </button>
          <button disabled={locked} onClick={() => openAsk(initial())}>
            Пример с мелодией
          </button>
          <button disabled={locked} onClick={fromSaved}>
            Из мастерской гармонии
          </button>
          {trackSources.map((v) => (
            <button
              disabled={locked}
              key={v}
              aria-pressed={s.source === v}
              onClick={() => openAsk(initial(defaultPiece(), v))}
            >
              {v.toUpperCase()} · {lessons[v].title}
            </button>
          ))}
          <a href="#versions" className="dm-under">
            Версии · {library.length}
          </a>
          <a href="#st-mixer" className="dm-under">
            К микшеру
          </a>
        </div>
        {planned && (
          <div className="rp-note" role="alert">
            <p>
              Открыть «{label(planned)}»? Несохранённые изменения текущего проекта пропадут. Дубли А и Б
              останутся в слотах до закрытия страницы.
            </p>
            <div className="dm-options">
              <button
                disabled={locked}
                onClick={() =>
                  void busy(async () => {
                    await save(s);
                    await libraryList();
                    await open(planned);
                    confirmOpen(undefined);
                  })
                }
              >
                Сохранить и открыть
              </button>
              <button
                disabled={locked}
                onClick={() =>
                  void busy(async () => {
                    await open(planned);
                    confirmOpen(undefined);
                  })
                }
              >
                Открыть без сохранения
              </button>
              <button
                disabled={locked}
                onClick={() => {
                  confirmOpen(undefined);
                  tell('');
                }}
              >
                Остаться
              </button>
            </div>
          </div>
        )}
        <div role="status">{pending ? 'Открываем данные…' : note}</div>
        {error && (
          <p className="dm-fault" role="alert">
            {error}
          </p>
        )}
      </div>
      {own ? (
        <Composer d={s.draft} set={alter} shapes={scoreData.shape} index={bar} select={seek} locked={locked} />
      ) : (
        <section className="st-session">
          <h3>1. Разбор сессии</h3>
          <p>{lessons[s.source as keyof typeof lessons].guide}</p>
          <p>
            Первые восемь тактов занимают 24 секунды, девятый оставлен под окончание. Для сравнения в браузере
            дорожка REF сведена в моно. Исходное стерео есть в архиве.
          </p>
          <details>
            <summary>Условия опыта и состав записи</summary>
            <div className="st-help">{sample?.help}</div>
          </details>
          <a href={'/api/editions/' + s.source + '/tracks.zip'} className="dm-under">
            Исходные WAV из книги ↗
          </a>
        </section>
      )}
      <h2 className="st-sub">2. Запись и сведение</h2>
      <p>
        Для сравнения запишите дубли в два слота с одинаковой громкостью. Наденьте наушники. Каждую попытку
        можно добавить в микшер отдельно.
      </p>
      <div className="rp-panel" id="st-mixer">
        <div className="rp-cap">
          <b>{own ? scoreData.shape[active].name : active + 1}</b>
          <span>
            Такт {active + 1}/{bars} · {signature} · {bpm} BPM
          </span>
          <span className="rp-sign">
            {live && head < countIn
              ? 'Отсчёт'
              : Math.max(0, head - countIn).toFixed(1) + ' / ' + (span * cycles).toFixed(1) + ' с'}
          </span>
        </div>
        {own && (
          <Roll
            score={score}
            first={first}
            last={last}
            active={pointer}
            playing={live}
            zoom={92}
            select={(n) => {
              stop();
              seek(
                Math.max(
                  0,
                  score.bars.findIndex((b) => b.from <= n && b.to >= n),
                ),
              );
            }}
          />
        )}
        <div className="rp-pulse">
          <i
            style={{ '--fill': Math.max(0, (head - countIn) / (time - countIn)) * 100 + '%' } as CSSProperties}
          />
        </div>
        <div className="bn-range">
          <label>
            Фрагмент
            <select
              value={scope ? bar + 1 : 0}
              disabled={locked}
              onChange={(e) => {
                const i = +e.currentTarget.value;
                crop(!!i);
                if (i) seek(i - 1);
              }}
            >
              <option value={0}>Вся запись</option>
              {series(bars).map((i) => (
                <option key={i} value={i + 1}>
                  Такт {i + 1}
                  {own ? ' · ' + scoreData.shape[i].name : ''}
                </option>
              ))}
            </select>
          </label>
          <label>
            Повторы
            <select value={cycles} disabled={locked} onChange={(e) => repeat(+e.target.value)}>
              {[1, 2, 3, 4, 6, 8].map((i) => (
                <option key={i} value={i}>
                  {i}
                </option>
              ))}
            </select>
          </label>
          <label>
            <input type="checkbox" checked={intro} disabled={locked} onChange={() => count(!intro)} />
            Такт отсчёта
          </label>
        </div>
        <div className="rp-controls">
          <button className="rp-play" disabled={pending} onClick={() => (live ? stop() : play(false))}>
            {live ? 'Стоп' : '▶ Играть'}
          </button>
          {ready &&
            (mic ? (
              <button className="rp-mic" onClick={() => runner.finishEarly()}>
                Завершить дубль
              </button>
            ) : (
              <button className="rp-mic" disabled={locked || time > 180} onClick={() => play(true)}>
                ● Записать {slot ? 'Б' : 'А'}
              </button>
            ))}
          {!mic &&
            [0, 1].map((i) => (
              <button aria-pressed={slot === i} disabled={locked} key={i} onClick={() => choose(i)}>
                Слот {i ? 'Б' : 'А'}
                {pair[i] ? ' •' : ''}
              </button>
            ))}
          {mic && <meter min="0" max="1" value={meter} aria-label="Уровень записи" />}
          {pair[slot] && <a href="#takes">К дублю ↓</a>}
        </div>
        <div className="rp-sliders">
          <label>
            Мастер <output>{Math.round(s.volume * 100)}%</output>
            <input
              aria-label="Мастер"
              type="range"
              min="0"
              max="100"
              value={Math.round(s.volume * 100)}
              onChange={(e) => patch({ volume: +e.target.value / 100 })}
            />
          </label>
          <label>
            Клик <output>{Math.round(click * 100)}%</output>
            <input
              aria-label="Клик"
              type="range"
              min="0"
              max="100"
              value={Math.round(click * 100)}
              onChange={(e) => setClick(+e.target.value / 100)}
            />
          </label>
        </div>
        <div className="rp-player-note">
          <span role="status">{live && head === 0 ? 'Подготовка…' : result}</span>
        </div>
        <div className="rp-controls">
          <button
            disabled={locked}
            onClick={() => {
              history(remember(s));
              swap(false);
              announce('Исходный вариант сохранён. Настройте новый баланс и сравните их.');
            }}
          >
            Запомнить «до»
          </button>
          <button
            disabled={!before || locked}
            onClick={() => {
              history(compare(s));
              swap(!flip);
              announce(flip ? 'Открыт новый баланс.' : 'Восстановлен исходный баланс.');
            }}
          >
            {flip ? 'Вернуть «после»' : 'Сравнить с «до»'}
          </button>
          <button
            disabled={locked}
            onClick={() => {
              const m = stereo(tracks, mix);
              announce(
                m.peak === 0
                  ? 'Микс без звука.'
                  : 'Пик ' +
                      (20 * Math.log10(m.peak)).toFixed(1) +
                      ' дБFS · средний уровень ' +
                      (20 * Math.log10(m.rms)).toFixed(1) +
                      ' дБFS. ' +
                      (m.peak > 0.98
                        ? 'Убавьте мастер. При экспорте уровень снизится автоматически.'
                        : 'Запас по уровню есть.'),
              );
            }}
          >
            Измерить уровень
          </button>
          {s.source === 'p46' && (
            <button
              disabled={locked}
              onClick={() => {
                history(spliceTakes(s));
                announce('В тактах 5 и 6 звучит T02. В остальных оставили T01.');
              }}
            >
              Собрать T01 + T02
            </button>
          )}
        </div>
        <Desk
          rows={s.rows}
          labels={names}
          waves={tracks}
          change={(rows) => patch({ rows })}
          extra={(i) => {
            const e = s.edits[i],
              added = i >= base.names.length;
            return (
              <details className="st-edit">
                <summary>
                  Монтаж · {e.offset ? e.offset + ' мс · ' : ''}
                  {bars - e.off.filter((k) => k < bars).length}/{bars} такт.
                </summary>
                <fieldset disabled={locked}>
                  <div className="st-cut">
                    <label>
                      Подпись
                      <input
                        type="text"
                        maxLength={35}
                        value={e.name}
                        placeholder={names[i]}
                        onChange={(ev) => updateEdit(i, { name: ev.currentTarget.value })}
                      />
                    </label>
                    <label>
                      Сдвиг, мс
                      <input
                        type="number"
                        step="1"
                        min={-180000}
                        max={240000}
                        value={e.offset}
                        onChange={(ev) =>
                          updateEdit(i, {
                            offset: Math.min(
                              240000,
                              Math.max(-180000, Math.round(+ev.currentTarget.value || 0)),
                            ),
                          })
                        }
                      />
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={e.flip}
                        onChange={() => updateEdit(i, { flip: !e.flip })}
                      />
                      Инвертировать полярность
                    </label>
                  </div>
                  <div className="rp-controls">
                    {[-20, -1, 1, 20].map((v) => (
                      <button
                        key={v}
                        onClick={() =>
                          updateEdit(i, { offset: Math.min(240000, Math.max(-180000, e.offset + v)) })
                        }
                      >
                        {v > 0 ? '+' : ''}
                        {v} мс
                      </button>
                    ))}
                    <button onClick={() => updateEdit(i, { off: [], offset: 0, flip: false })}>
                      Снять правки
                    </button>
                    {added && (
                      <button
                        onClick={() => {
                          history(drop(s, i));
                          swap(false);
                        }}
                      >
                        Убрать из микса
                      </button>
                    )}
                  </div>
                  <p>Выделите звучащие такты. Положительное смещение задерживает дорожку.</p>
                  <div className="bn-bars">
                    {series(bars).map((k) => (
                      <button
                        key={k}
                        aria-label={names[i] + ' · такт ' + (k + 1)}
                        aria-pressed={!e.off.includes(k)}
                        onClick={() =>
                          updateEdit(i, {
                            off: e.off.includes(k) ? e.off.filter((v) => v !== k) : [...e.off, k],
                          })
                        }
                      >
                        {k + 1}
                      </button>
                    ))}
                  </div>
                </fieldset>
              </details>
            );
          }}
        />
      </div>
      <p className="rp-note">
        {!ready
          ? fileHelp
          : time > 180
            ? 'Для записи выберите фрагмент до трёх минут.'
            : 'Запись идёт только по кнопке. Клик работает в наушниках. Выключайте дорожку CLICK перед экспортом.'}{' '}
        В микшер переносится первый проход без отсчёта. При изменении темпа свои записи сохраняют скорость. За
        пределами формы звук обрезается.
      </p>
      <Takes
        pair={pair}
        slot={slot}
        setSlot={choose}
        replace={replace}
        locked={locked}
        name={action}
        origin={ref}
        targets={[]}
        bpm={bpm}
        tool="studio"
        onReady={toDesk}
      />
      <section className="bn-result" id="versions">
        <h2 className="st-sub">3. Микс и версии</h2>
        <p>
          В файл попадёт {scope ? 'такт ' + (bar + 1) : 'вся форма'} без повторов. Монтаж учитывается на каждой
          дорожке. Все сессии работают в 24 кГц, WAV PCM 16 бит.
        </p>
        <Export
          source={() => extract(tracks, start, start + span)}
          base={projectId}
          labels={names}
          rows={s.rows}
          volume={s.volume}
          info={
            action + ' · ' + signature + ' · ' + bpm + ' BPM · ' + (scope ? 'такт ' + (bar + 1) : 'вся запись')
          }
          disabled={locked}
          notify={announce}
        />
        <p role="status">{result}</p>
        <div className="dm-options">
          <button disabled={locked} onClick={persist}>
            Сохранить новую версию
          </button>
          {own && (
            <>
              <button
                disabled={locked}
                onClick={() => {
                  try {
                    download(new Blob([dump(s.draft)], { type: 'application/json' }), projectId + '.json');
                    announce('Композиция сохранена в JSON.');
                  } catch {
                    announce('Введите название проекта и каждой части.');
                  }
                }}
              >
                Скачать ноты · JSON
              </button>
              <button disabled={locked} onClick={() => window.print()}>
                Печать мелодии
              </button>
            </>
          )}
        </div>
        <p>
          Браузер сохранит ноты, ваши дорожки и настройки микшера. Учебные дорожки загружаются заново при
          открытии проекта. В JSON входит только композиция. Перед очисткой данных сайта скачайте нужные файлы.
        </p>
        <label className="tk-upload">
          Открыть композицию
          <input
            type="file"
            disabled={locked}
            accept="application/json,.json"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              try {
                if (file.size > 4 * maxLength) throw Error('Файл слишком велик.');
                const text = await file.text();
                openAsk(initial(text.includes('dm.harmony.v1') ? fromHarmony(text) : parseDraft(text)));
              } catch (e) {
                announce(warn(e));
              }
            }}
          />
        </label>
        {library.map((v) => (
          <div key={v.id} className="st-version">
            <div>
              <b>{v.title}</b>
              <br />
              <small>
                {new Date(v.time).toLocaleString('ru-RU')} · {v.parts} дор.
              </small>
            </div>
            <div className="dm-options">
              <button
                disabled={locked}
                onClick={async () => {
                  try {
                    openAsk(await load(v.id));
                  } catch (e) {
                    announce(warn(e));
                  }
                }}
              >
                Открыть версию
              </button>
              {confirm === v.id ? (
                <>
                  <button
                    disabled={locked}
                    onClick={() =>
                      void busy(async () => {
                        await remove(v.id);
                        await libraryList();
                        ask('');
                        announce('Версия удалена с устройства.');
                      })
                    }
                  >
                    Удалить с устройства
                  </button>
                  <button onClick={() => ask('')}>Отмена</button>
                </>
              ) : (
                <button disabled={locked} onClick={() => ask(v.id)}>
                  Удалить версию
                </button>
              )}
            </div>
          </div>
        ))}
        {error && <p className="dm-fault">{error}</p>}
      </section>
      <section className="st-final">
        <p className="dm-tag">Итоговый проект · {s.steps.length} из 6</p>
        <h2>Моя первая пьеса</h2>
        {tasks.map((t, i) => (
          <label key={i}>
            <input
              type="checkbox"
              checked={s.steps.includes(i)}
              onChange={() =>
                patch({ steps: s.steps.includes(i) ? s.steps.filter((k) => k !== i) : [...s.steps, i] })
              }
            />
            <span>{t}</span>
          </label>
        ))}
        <label className="st-note">
          Мой замысел и выводы
          <textarea
            value={s.memo}
            rows={4}
            maxLength={1800}
            onChange={(e) => patch({ memo: e.currentTarget.value })}
          />
        </label>
        <div className="dm-options">
          <button disabled={locked} onClick={persist}>
            Сохранить работу и этапы
          </button>
          <button
            onClick={() =>
              download(
                new Blob(
                  [
                    [
                      action,
                      signature + ' · ' + bpm + ' BPM',
                      ...tasks.map((t, i) => (s.steps.includes(i) ? '[+] ' : '[ ] ') + t),
                      '',
                      s.memo,
                    ].join('\n'),
                  ],
                  { type: 'text/plain;charset=utf-8' },
                ),
                projectId + '-notes.txt',
              )
            }
          >
            Скачать лист проекта
          </button>
          <a href="/school/#results" className="dm-under">
            Мой журнал ↗
          </a>
        </div>
        <p role="status">{note || error}</p>
      </section>
      {own && (
        <Paper
          score={score}
          bpm={bpm}
          task="Мелодия проекта. Подпишите смену партий над первой долей каждого раздела."
        />
      )}
    </>
  );
}
