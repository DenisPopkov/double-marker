import { strokes, type Stroke } from '../academy/strokes';
import { incomingScore, sendToListener } from './transfer';
import { useEffect, useRef, useState } from 'react';
import { note, type Point } from '../academy/model';
import { readLocal, storeLocal } from '../school/local';
import { phrases } from '../performance/phrases';
import { Grid, Paper, type EditPosition } from './Paper';
import {
  array,
  barAction,
  bars,
  convertMeter,
  describe,
  emptyScore,
  fromPhrase,
  lengths,
  marks,
  maxBars,
  maxTracks,
  noteAt,
  part,
  place,
  positionFor,
  safeScore,
  sampleScore,
  scoreKey,
  signatures,
  size,
  tunings,
  units,
  voices,
  type Cell,
  type Chart,
  type Mark,
  type Signature,
} from './model';
import { download, outputs, readFile, type Output } from './io';
import { scorePlayer } from './player';
import '../performance/perform.css';
import './score.css';
const start: EditPosition = { at: 0, k: 0, wire: 1 };
const message = (e: unknown) => (e instanceof Error ? e.message : 'Проверьте файл.');
function useChart() {
  const [c, show] = useState(sampleScore),
    [ready, open] = useState(false),
    [warn, warning] = useState(''),
    [count, pulse] = useState(0);
  const past = useRef<Chart[]>([]),
    next = useRef<Chart[]>([]);
  useEffect(() => {
    const data = readLocal<Chart | null>(scoreKey, null);
    if (safeScore(data)) show(data);
    open(true);
  }, []);
  useEffect(() => {
    if (!count) return;
    warning(storeLocal(scoreKey, c) ? '' : 'Нет места в браузере. Скачайте проект перед закрытием.');
  }, [c, count]);
  function edit(fn: (d: Chart) => void, replace?: Chart) {
    const d = replace ?? structuredClone(c);
    fn(d);
    if (!safeScore(d)) {
      warning('Проверьте значения в партии.');
      return;
    }
    past.current = [...past.current.slice(-34), c];
    next.current = [];
    show(d);
    pulse((x) => x + 1);
  }
  function undo(reverse = false) {
    const source = reverse ? next : past,
      d = source.current.pop();
    if (!d) return;
    (reverse ? past : next).current.push(c);
    show(d);
    pulse((x) => x + 1);
  }
  return { c, ready, warn, edit, undo, past: past.current.length, next: next.current.length };
}
export function Composer() {
  const { c, ready, warn, edit, undo, past, next } = useChart();
  const [position, move] = useState(start),
    [line, switchLine] = useState(0),
    [tempoNote, selectLen] = useState(2),
    [tech, mark] = useState<Mark>('normal'),
    [auto, advance] = useState(false),
    [busy, set] = useState(''),
    [notice, tell] = useState(''),
    [copied, copy] = useState<Cell[]>(),
    [solo, soloing] = useState(false);
  const [from, setFrom] = useState(0),
    [to, setTo] = useState(maxBars),
    [loop, repeating] = useState(false),
    [click, metronome] = useState(false);
  const [full, expand] = useState(false),
    [all, parts] = useState(true),
    [player] = useState(scorePlayer),
    [pending, ask] = useState<{ score: Chart; notice: string }>();
  const file = useRef<HTMLInputElement>(null),
    paper = useRef<HTMLDivElement>(null);
  const index = Math.min(line, c.tracks.length - 1),
    t = c.tracks[index],
    total = size(c),
    count = bars(c);
  const k = Math.min(count - 1, position.k),
    at = Math.min(position.at, total - 1),
    wire = position.wire,
    row = t.bars[k],
    here = noteAt(row, at);
  const [stroke, selectStroke] = useState<Stroke | ''>('');
  const pick = here ? (here.stroke ?? '') : stroke;
  const duration = here?.len ?? tempoNote,
    fx = here?.fx ?? tech;
  const lo = Math.min(from, count - 1),
    hi = Math.max(lo, Math.min(to, count - 1));
  const change = (fn: (d: Chart) => void) => {
    tell('');
    edit(fn);
  };
  const running = busy === 'play',
    lock = !!busy || !ready;
  useEffect(() => {
    const key = new URLSearchParams(location.search).get('exercise');
    if (key === 'own') {
      const score = incomingScore();
      if (score) ask({ score, notice: 'Получена учебная партитура' });
    }
    const p = phrases.find((f) => f.key === key);
    if (p) ask({ score: fromPhrase(p), notice: 'Загружен учебный пример.' });
    const onHide = () => {
      if (document.hidden) {
        player.stop();
        set((w) => (w === 'play' ? '' : w));
      }
    };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      player.release();
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [player]);
  useEffect(() => {
    if (pending) document.querySelector<HTMLElement>('.sc-prompt')?.scrollIntoView({ block: 'center' });
  }, [pending]);
  function load(incoming: Chart, reason: string) {
    edit(() => {}, incoming);
    switchLine(0);
    move(start);
    setFrom(0);
    setTo(maxBars);
    copy(undefined);
    ask(undefined);
    tell(reason);
    expand(false);
    if (new URLSearchParams(location.search).has('exercise')) history.replaceState(null, '', location.pathname);
  }
  async function upload(f: File) {
    if (lock) return;
    set('file');
    tell('Проверяю файл…');
    try {
      ask(await readFile(f));
      tell('');
    } catch (e) {
      tell(message(e));
    } finally {
      set('');
    }
  }
  function stop() {
    player.stop();
    set('');
  }
  async function play(first = lo, last = hi) {
    set('play');
    tell('');
    try {
      await player.play(
        c,
        first,
        last,
        loop,
        solo ? index : -1,
        click,
        (j, i) => move({ wire, k: j, at: i }),
        () => {
          move({ wire, k: first, at: 0 });
          set('');
        },
      );
    } catch {
      stop();
      tell('Звук не включился. Проверьте разрешение браузера.');
    }
  }
  function jump(i: number, w = wire, j = k) {
    move({ at: Math.max(0, Math.min(total - 1, i)), wire: w, k: Math.min(count - 1, Math.max(0, j)) });
  }
  function put(fingers: Point[], len = duration, how = fx, cursor = false, action = pick, which = here?.left) {
    const left = Object.fromEntries(fingers.filter(([s, f]) => f && which?.[s]).map(([s]) => [s, which![s]]));
    const cells = place(
      row,
      {
        at,
        len,
        fingers,
        ...(Object.keys(left).length ? { left } : {}),
        fx: how,
        ...(action ? { stroke: action } : {}),
      },
      total,
    );
    change((d) => {
      d.tracks[index].bars[k] = cells;
    });
    const x = noteAt(cells, at);
    if (x) {
      if (x.len < len) tell('Длительность ограничена следующей нотой или тактовой чертой.');
      if (cursor) void player.preview(t, x).catch(() => tell('Предпрослушивание недоступно.'));
      if (cursor && auto) {
        if (at + x.len < total) jump(at + x.len);
        else if (k < count - 1) jump(0, wire, k + 1);
      }
    }
  }
  function write(f: number | null) {
    const fingers = here?.fingers.filter(([s]) => s !== wire) ?? [];
    if (f !== null) fingers.push([wire, f]);
    else if (!here) return;
    put(fingers, duration, fx, f !== null);
  }
  function setTone(n: number) {
    const p = positionFor(n, t.tuning, here?.fingers ?? [], here?.fingers[0]?.[1] ?? 2);
    if (!p) {
      tell('Эту высоту нельзя сыграть на свободных струнах.');
      return;
    }
    put([...(here?.fingers ?? []), p], duration, fx, true);
    if (!auto) jump(at, p[0]);
  }
  function bar(action: 'clone' | 'insert' | 'remove') {
    change((d) => {
      barAction(d, k, action);
    });
    move({ at: 0, wire, k: action === 'remove' ? Math.max(0, k - 1) : k + 1 });
    setTo(maxBars);
  }
  async function exportFile(out: Output) {
    set('file');
    try {
      await download(c, out);
      tell('Файл подготовлен · ' + outputs[out]);
    } catch (e) {
      tell(message(e));
    } finally {
      set('');
    }
  }
  async function printReady() {
    if (!paper.current?.querySelector('svg')) {
      tell('Дождитесь появления нот и снова нажмите «Печать / PDF».');
      return;
    }
    await document.fonts.ready;
    window.print();
  }
  function print() {
    expand(true);
    paper.current?.scrollIntoView({ block: 'start' });
  }
  return (
    <div className="performance score-editor">
      <header className="pf-head dark grain">
        <div className="wrap">
          <p className="eyebrow">Студия · нотный редактор</p>
          <h1 className="display">
            Ноты <em>и табы</em>
          </h1>
          <p className="lead">
            Наберите свою партию по ладам или нотам. Подберите второй голос, послушайте вместе и распечатайте
            партитуру.
          </p>
        </div>
      </header>
      <div className="wrap sc-work">
        <div className="sc-tools actions">
          <button
            type="button"
            disabled={lock}
            onClick={() => ask({ score: emptyScore(), notice: 'Новая пьеса.' })}
          >
            Новая пьеса
          </button>
          <button type="button" disabled={lock} onClick={() => file.current?.click()}>
            Открыть файл
          </button>
          <input
            type="file"
            hidden
            ref={file}
            aria-label="Импорт партитуры"
            accept=".json,.musicxml,.mxl,.xml,.gp,.gp3,.gp4,.gp5,.gpx,.mid,.midi"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void upload(f);
            }}
          />
          <button type="button" disabled={lock || !past} onClick={() => undo()}>
            ↶ Отменить
          </button>
          <button type="button" disabled={lock || !next} onClick={() => undo(true)}>
            ↷ Вернуть
          </button>
          <button type="button" onClick={print}>
            Партитура и печать ↓
          </button>
          <a href="#export-score">Скачать ↓</a>
        </div>
        {pending && (
          <section className="sc-prompt">
            <strong>Открыть «{pending.score.title}»?</strong>
            <p>
              {pending.notice} · {pending.score.tracks.length} парт. · {bars(pending.score)} такт. ·{' '}
              {pending.score.meter}
            </p>
            <p>Переход можно отменить в истории последних 35 правок до перезагрузки страницы.</p>
            <div className="actions">
              <button
                type="button"
                className="btn mini ink"
                onClick={() => load(pending.score, pending.notice)}
                disabled={lock}
              >
                Открыть в редакторе
              </button>
              <button type="button" className="btn mini line" onClick={() => ask(undefined)}>
                Оставить текущую
              </button>
            </div>
          </section>
        )}
        <fieldset disabled={lock} className="sc-main-options pf-options">
          <legend className="sr-only">Параметры пьесы</legend>
          <label>
            Название
            <input
              value={c.title}
              maxLength={70}
              onChange={(e) =>
                change((d) => {
                  d.title = e.target.value;
                })
              }
            />
          </label>
          <label>
            Размер
            <select
              value={c.meter}
              onChange={(e) => {
                const m = e.target.value as Signature;
                if (
                  signatures[m] < total &&
                  c.tracks.some((z) => z.bars.some((b) => b.some((x) => x.at + x.len > signatures[m]))) &&
                  !confirm('Ноты за новой тактовой чертой будут обрезаны. Изменить размер?')
                )
                  return;
                change((d) => convertMeter(d, m));
              }}
            >
              {Object.keys(signatures).map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
          <label>
            Темп · {c.tempo} уд/мин
            <input
              type="range"
              min={36}
              max={240}
              value={c.tempo}
              onChange={(e) =>
                change((d) => {
                  d.tempo = +e.target.value;
                })
              }
            />
          </label>
        </fieldset>
        <div className="sc-trans dark">
          <div className="actions">
            <button
              type="button"
              className="btn mini"
              disabled={lock && !running}
              onClick={() => (running ? stop() : void play())}
            >
              {running ? '■ Стоп' : '▶ Играть'}
            </button>
            <button type="button" className="btn mini line" disabled={lock} onClick={() => void play(k, k)}>
              Такт {k + 1}
            </button>
            <label>
              С{' '}
              <select
                disabled={lock}
                value={lo}
                aria-label="С такта"
                onChange={(e) => setFrom(+e.target.value)}
              >
                {array(count).map((n) => (
                  <option value={n} key={n}>
                    {n + 1}
                  </option>
                ))}
              </select>
            </label>
            <label>
              по{' '}
              <select disabled={lock} value={hi} aria-label="По такт" onChange={(e) => setTo(+e.target.value)}>
                {array(count).map((n) => (
                  <option value={n} disabled={n < lo} key={n}>
                    {n + 1}
                  </option>
                ))}
              </select>
            </label>
            {[
              ['Цикл', loop, repeating],
              ['Метроном', click, metronome],
              ['Соло', solo, soloing],
            ].map(([name, on, toggle]) => (
              <label key={String(name)}>
                <input
                  disabled={lock}
                  type="checkbox"
                  checked={!!on}
                  onChange={(e) => (toggle as (b: boolean) => void)(e.target.checked)}
                />
                {String(name)}
              </label>
            ))}
          </div>
        </div>
        <fieldset disabled={lock} className="sc-lines">
          <legend className="sr-only">Дорожки</legend>
          {c.tracks.map((tr, i) => (
            <button type="button" key={i} aria-pressed={index === i} onClick={() => switchLine(i)}>
              <span>0{i + 1}</span>
              {tr.name || 'Партия'}
              {tr.mute ? ' · выкл.' : ''}
            </button>
          ))}
          <button
            type="button"
            disabled={c.tracks.length >= maxTracks}
            onClick={() => {
              change((d) => d.tracks.push(part('Гитара ' + (d.tracks.length + 1), count)));
              switchLine(c.tracks.length);
            }}
          >
            + Дорожка
          </button>
        </fieldset>
        <details className="sc-track">
          <summary>
            Настройки дорожки · {t.name} · {t.tuning.map((n) => note(n)).join(' ')} ·{' '}
            {t.mute ? 'выкл.' : t.level + '%'}
          </summary>
          <fieldset disabled={lock} className="pf-options">
            <legend className="sr-only">Звучание</legend>
            <label>
              Имя дорожки
              <input
                type="text"
                maxLength={50}
                value={t.name}
                onChange={(e) =>
                  change((d) => {
                    d.tracks[index].name = e.target.value;
                  })
                }
              />
            </label>
            <label>
              Звук
              <select
                value={t.voice}
                onChange={(e) =>
                  change((d) => {
                    d.tracks[index].voice = e.target.value as keyof typeof voices;
                  })
                }
              >
                {Object.entries(voices).map(([v, n]) => (
                  <option value={v} key={v}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Громкость · {t.level}%
              <input
                type="range"
                min="0"
                max="100"
                value={t.level}
                onChange={(e) =>
                  change((d) => {
                    d.tracks[index].level = +e.target.value;
                  })
                }
              />
            </label>
            <label>
              Строй
              <select
                value={Object.keys(tunings).find((q) => String(tunings[q]) === String(t.tuning)) ?? ''}
                onChange={(e) =>
                  change((d) => {
                    d.tracks[index].tuning = tunings[e.target.value].slice();
                  })
                }
              >
                <option value="" disabled>
                  Свой
                </option>
                {Object.keys(tunings).map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
          </fieldset>
          <p>Настройка меняет высоты на тех же ладах. Здесь струны от толстой к тонкой.</p>
          <fieldset className="sc-tune actions" disabled={lock}>
            <legend className="sr-only">Свой строй</legend>
            {t.tuning.map((n, j) => (
              <label key={j}>
                {6 - j} стр.
                <select
                  value={n}
                  onChange={(e) =>
                    change((d) => {
                      d.tracks[index].tuning[j] = +e.target.value;
                    })
                  }
                >
                  {array(59).map((i) => (
                    <option value={i + 24} key={i}>
                      {note(i + 24)}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <button
              className="btn mini ink"
              type="button"
              aria-pressed={t.mute}
              onClick={() =>
                change((d) => {
                  d.tracks[index].mute = !t.mute;
                })
              }
            >
              {t.mute ? 'Включить' : 'Выключить'} дорожку
            </button>
            <button
              className="btn mini line"
              type="button"
              disabled={c.tracks.length < 2}
              onClick={() => {
                if (confirm('Убрать дорожку «' + t.name + '» из проекта?')) {
                  change((d) => d.tracks.splice(index, 1));
                  switchLine(Math.max(0, index - 1));
                }
              }}
            >
              Удалить дорожку
            </button>
          </fieldset>
        </details>
        <div className="sc-bars sc-tools actions">
          <button
            type="button"
            disabled={lock || k === 0}
            onClick={() => jump(0, wire, k - 1)}
            aria-label="Предыдущий такт"
          >
            ←
          </button>
          <label>
            Такт{' '}
            <select value={k} onChange={(e) => jump(0, wire, +e.target.value)} disabled={lock}>
              {array(count).map((n) => (
                <option key={n} value={n}>
                  {n + 1} из {count}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            disabled={lock || k >= count - 1}
            onClick={() => jump(0, wire, k + 1)}
            aria-label="Следующий такт"
          >
            →
          </button>
          <button type="button" disabled={lock || count >= maxBars} onClick={() => bar('insert')}>
            + Такт
          </button>
          <button type="button" disabled={lock || count >= maxBars} onClick={() => bar('clone')}>
            Дублировать такт
          </button>
          <button type="button" disabled={lock || count < 2} onClick={() => bar('remove')}>
            Убрать такт
          </button>
          <button
            type="button"
            disabled={lock}
            onClick={() => {
              copy(structuredClone(row));
              tell('Партия в такте скопирована.');
            }}
          >
            Копировать
          </button>
          <button
            type="button"
            disabled={lock || !copied}
            onClick={() => {
              if (copied)
                change((d) => {
                  d.tracks[index].bars[k] = structuredClone(copied)
                    .filter((x) => x.at < total)
                    .map((x) => ({ ...x, len: Math.min(x.len, total - x.at) }));
                });
            }}
          >
            Вставить
          </button>
        </div>
        <Grid c={c} index={index} pos={{ k, at, wire }} jump={jump} write={write} busy={lock} />
        <div className="sc-caption">
          <p>
            {'Струна ' + wire + ' · шаг ' + (at + 1)}
            {here ? ' / ' + describe(here, t) : ' / новая атака'}
          </p>
          <p role="status">{warn || notice}</p>
        </div>
        <fieldset className="sc-input" disabled={lock}>
          <legend className="sr-only">Запись в выбранную ячейку</legend>
          <div className="actions">
            <label>
              Длительность
              <select
                value={duration}
                onChange={(e) => {
                  const n = +e.target.value;
                  selectLen(n);
                  if (here) put(here.fingers, n);
                }}
              >
                {!units.includes(duration) && <option value={duration}>{duration}/16</option>}
                {units.map((x, i) => (
                  <option key={x} value={x}>
                    {lengths[i]} · {x}/16
                  </option>
                ))}
              </select>
            </label>
            <label>
              Приём
              <select
                value={fx}
                onChange={(e) => {
                  const f = e.target.value as Mark;
                  mark(f);
                  if (here) put(here.fingers, duration, f);
                }}
              >
                {Object.entries(marks).map(([v, n]) => (
                  <option key={v} value={v}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Звукоизвлечение
              <select
                value={pick}
                onChange={(e) => {
                  const x = e.target.value as Stroke | '';
                  selectStroke(x);
                  if (here) put(here.fingers, duration, fx, false, x);
                }}
              >
                <option value="">Без указания</option>
                {Object.entries(strokes).map(([v, n]) => (
                  <option key={v} value={v}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Палец на грифе
              <select
                disabled={!here?.fingers.some(([w, f]) => w === wire && f > 0)}
                value={here?.left?.[wire] ?? 0}
                onChange={(e) => {
                  if (here)
                    put(here.fingers, duration, fx, false, pick, { ...here.left, [wire]: +e.target.value });
                }}
              >
                <option value="0">Без указания</option>
                {['Указательный', 'Средний', 'Безымянный', 'Мизинец'].map((s, i) => (
                  <option key={i} value={i + 1}>
                    {i + 1} · {s}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Ввести ноту
              <select value="" onChange={(e) => setTone(+e.target.value)}>
                <option value="" disabled>
                  Выберите высоту
                </option>
                {array(1 + Math.max(...t.tuning) + 24 - Math.min(...t.tuning))
                  .map((i) => Math.min(...t.tuning) + i)
                  .map((n) => (
                    <option value={n} key={n}>
                      {note(n)}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              <input type="checkbox" checked={auto} onChange={(e) => advance(e.target.checked)} />
              Шагать после ввода
            </label>
          </div>
          <div className="sc-fret">
            {array(25).map((f) => (
              <button
                key={f}
                type="button"
                aria-label={'Лад ' + f}
                aria-pressed={here?.fingers.some(([w, l]) => w === wire && l === f) ?? false}
                onClick={() => write(f)}
              >
                {f}
              </button>
            ))}
          </div>
          <div className="actions sc-tools">
            <button
              type="button"
              onClick={() => write(null)}
              disabled={!here?.fingers.some(([w]) => w === wire)}
            >
              Убрать звук
            </button>
            <button type="button" onClick={() => put([])} disabled={!here}>
              Пауза вместо атаки
            </button>
            <button
              type="button"
              onClick={() => {
                if (at + duration < total) jump(at + duration);
                else if (k + 1 < count) jump(0, wire, k + 1);
              }}
            >
              Следующий шаг →
            </button>
          </div>
        </fieldset>
        <p>
          Выберите клетку, затем лад. В столбце можно собрать аккорд. Тире показывает продолжение звука. Клавиши
          со стрелками перемещают курсор, цифры вводят лад, Backspace снимает ноту. Запись слайда и легато
          связывает соседние атаки на одной струне.
        </p>
        <Paper chart={c} track={index} measure={k} />
        {row.length > 0 && (
          <button
            className="text-cta"
            type="button"
            disabled={lock}
            onClick={() => {
              if (!sendToListener(c, index, k)) tell('Разрешите хранение в этой вкладке.');
            }}
          >
            Проверить этот такт с микрофоном ↗
          </button>
        )}
        <section ref={paper} id="export-score" className="sc-output">
          <h2 className="display subhead">Вся партитура</h2>
          <div className="actions">
            <button className="btn mini ink" type="button" onClick={() => expand(!full)}>
              {full ? 'Свернуть' : 'Посмотреть целиком'}
            </button>
            <label>
              <input type="checkbox" checked={all} onChange={(e) => parts(e.target.checked)} />
              Все дорожки
            </label>
            {full && (
              <button className="btn mini" type="button" onClick={() => void printReady()}>
                Печать / PDF
              </button>
            )}
          </div>
          {full && <Paper chart={c} track={all ? null : index} />}
        </section>
        <section className="sc-output">
          <h2 className="display subhead">Скачать</h2>
          <p>
            Последний проект сохраняется в этом браузере. Для переноса всех настроек скачайте «Проект». MIDI
            сохраняет высоты и длительности. В MusicXML и Guitar Pro сохраняются и номера струн. Отдельные
            приёмы при переносе могут измениться.
          </p>
          <div className="actions">
            {(Object.keys(outputs) as Output[]).map((ext) => (
              <button
                className="btn mini ink"
                type="button"
                disabled={lock}
                key={ext}
                onClick={() => void exportFile(ext)}
              >
                {outputs[ext]}
              </button>
            ))}
          </div>
          <p>
            Для своих материалов используйте JSON проекта, MIDI до 1 МБ, MusicXML или Guitar Pro до 4 МБ. До 8
            партий шестиструнной гитары, 128 тактов, один размер и темп. Один голос на дорожке, минимальный шаг
            1/16. Триоли округляются, длинные ноты на границе тактов делятся. Оригинал остаётся у вас.
          </p>
          <div className="actions">
            <label>
              Учебный материал{' '}
              <select
                value=""
                disabled={lock}
                onChange={(e) => {
                  const f = phrases.find((p) => p.key === e.target.value);
                  ask({ score: f ? fromPhrase(f) : sampleScore(), notice: 'Учебная пьеса.' });
                  window.scrollTo(0, 0);
                }}
              >
                <option value="" disabled>
                  Начать с образца
                </option>
                <option value="duo">Тёплое окно · дуэт</option>
                {phrases.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.title}
                  </option>
                ))}
              </select>
            </label>
            <a className="text-cta" href="/school/studio/">
              Сведение и запись в студии ↗
            </a>
          </div>
          <details>
            <summary>Нотная графика и лицензии</summary>
            <p>
              <a href="https://github.com/CoderLine/alphaTab/tree/v1.9.0">alphaTab 1.9.0 · исходный код</a> ·{' '}
              <a href="/licenses/alphaTab-MPL.txt">MPL 2.0</a> ·{' '}
              <a href="/licenses/Bravura-OFL.txt">Bravura OFL</a> ·{' '}
              <a href="/licenses/midi-file-MIT.txt">midi-file</a> ·{' '}
              <a href="/licenses/DOMPurify.txt">DOMPurify</a>
            </p>
          </details>
        </section>
      </div>
    </div>
  );
}
