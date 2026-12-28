import {note as pitchName} from '../../academy/model';
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { api, problem } from '../../lib/api';
import { readLocal, storeLocal } from '../local';
import { reportTool } from '../tool-report';
import { Conductor } from '../practice/player';
import { sequence, targetNotes, playhead } from '../practice/model';
import { canRecord, fileHelp, audioBuffer } from '../practice/recording';
import { Roll } from '../practice/Roll';
import { Takes, type Pair } from '../practice/Takes';
import { layout, spelling, levels, styles, grades, type Title } from './model';
import { genres, type Piece } from './spec';
import { Desk, Export } from './Desk';
import { Paper } from './Print';
import { controls, settings, accents, extract } from './mixer';
import { renderBand, trackNames } from './render';
import '../school.css';
import '../practice/practice.css';
import './band.css';

const markKey = 'dm.band.marks.v1';
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
type Marks = { stars: string[]; done: string[] };
function readMarks(): Marks {
  const data = readLocal<Partial<Marks>>(markKey, {});
  const list = (a: unknown) =>
    Array.isArray(a) ? a.filter((v) => typeof v === 'string' && v.length < 55).slice(-1400) : [];
  return { stars: list(data.stars), done: list(data.done) };
}
export function Band() {
  const [titles, show] = useState<Title[]>([]),
    [piece, set] = useState<Piece>();
  const [filter, choose] = useState(''),
    [style, genre] = useState(''),
    [q, search] = useState(''),
    [requested, pick] = useState('');
 const [keyName,keyChange]=useState(''),[pace,beatRange]=useState(''),[skill,gradeChange]=useState(''),[size,meterChange]=useState('');
 function resetExtra(){keyChange('');beatRange('');gradeChange('');meterChange('')}
  const [error, fail] = useState(''),
    [loading, wait] = useState(true),
    [rev, refresh] = useState(0);
  const [marks, mark] = useState<Marks>({ stars: [], done: [] }),
    [storage, warning] = useState('');
  const [pair, keep] = useState<Pair>([]),
    [slot, place] = useState(0);
  useEffect(() => {
    const sync = () => mark(readMarks());
    const change = (e: StorageEvent) => {
      if (!e.key || e.key === markKey) sync();
    };
    sync();
    window.addEventListener('storage', change);
    window.addEventListener('pageshow', sync);
    return () => {
      window.removeEventListener('storage', change);
      window.removeEventListener('pageshow', sync);
    };
  }, []);
  useEffect(() => {
    const c = new AbortController();
    fail('');
    api<Title[]>('/api/school/band', undefined, c.signal)
      .then((list) => {
        if (c.signal.aborted) return;
        const params = new URLSearchParams(location.search);
        const ref = list.find((t) => t.id === params.get('piece'));
        const wanted = genres.find((g) => g === params.get('style'));
        genre(wanted && (!ref || ref.style === wanted) ? wanted : '');
        show(list);
        pick(ref?.id ?? '');
        wait(false);
      })
      .catch((e) => {
        if (!c.signal.aborted) {
          show([]);
          set(undefined);
          fail(problem(e));
          wait(false);
        }
      });
    return () => c.abort();
  }, [rev]);
  const shown = titles.filter(
    (t) =>
      (!style || t.style === style) && (!size||t.meter===size)&&
      (!keyName||t.key===keyName)&&(!skill||t.grade===+skill)&&
      (!pace||(pace==='slow'?t.bpm<80:pace==='medium'?t.bpm>=80&&t.bpm<=110:t.bpm>110))&&
      (!q ||
        [t.title, styles[t.style], t.key, t.meter].join(' ').toLowerCase().includes(q.trim().toLowerCase())) &&
      (filter === 'star'
        ? marks.stars.includes(t.id)
        : filter === 'new'
          ? !marks.done.some((s) => s.startsWith(t.id + '.'))
          : filter === 'played'
            ? marks.done.some((s) => s.startsWith(t.id + '.'))
            : true),
  );
  const selected = shown.find((t) => t.id === requested) ?? shown[0];
  const id = selected?.id ?? '';
  useEffect(() => {
    if (!selected) {
      set(undefined);
      if (titles.length) wait(false);
      return;
    }
    const c = new AbortController();
    wait(true);
    fail('');
    api<Piece>(`/api/school/band/${selected.id}`, undefined, c.signal)
      .then((p) => {
        if (!c.signal.aborted) {
          set(p);
          wait(false);
        }
      })
      .catch((e) => {
        if (!c.signal.aborted) {
          set(undefined);
          fail(problem(e));
          wait(false);
        }
      });
    return () => c.abort();
  }, [selected, titles]);
  function select(v: string, group = style) {
    pick(v);
    genre(group);
    fail('');
    const u = new URL(location.href);
    if (v) u.searchParams.set('piece', v);
    else u.searchParams.delete('piece');
    if (group) u.searchParams.set('style', group);
    else u.searchParams.delete('style');
    history.replaceState(null, '', u);
  }
  function clear() {
    choose('');
    search('');
    select('', ''); resetExtra();
  }
  function toggle(key: keyof Marks, v: string) {
    const next = readMarks(),
      list = next[key];
    next[key] = list.includes(v) ? list.filter((i) => i !== v) : [...list, v];
    mark(next);
    warning(storeLocal(markKey, next) ? '' : 'Браузер запретил сохранять отметки.');
  }
  return (
    <div className="dm-school rp-page bn-page">
      <header className="dm-band dark grain">
        <div className="wrap">
          <div>
            <p className="dm-tag">Репертуар · 300 пьес</p>
            <h1>
              Игра <em>с группой</em>
            </h1>
            <p>
              Начните с басовых нот. Добавьте ритм, подхватите тему и сыграйте своё соло. Для каждой пьесы есть
              четыре партии и минусовка.
            </p>
          </div>
          <a className="dm-under" href="/school/studio/">
            Моя студия ↗
          </a>
        </div>
      </header>
      <div className="wrap rp-main">
        {!!titles.length && (
          <div className="bn-picker">
            <label>
              Стиль
              <select value={style} onChange={(e) => select('', e.currentTarget.value)}>
                <option value="">Все 12</option>
                {genres.map((k) => (
                  <option value={k} key={k}>
                    {styles[k]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Список
              <select value={filter} onChange={(e) => choose(e.currentTarget.value)}>
                <option value="">Все пьесы</option>
                <option value="played">Уже играли</option>
                <option value="star">Избранное</option>
                <option value="new">Без отметок</option>
              </select>
            </label>
            <label>
              Поиск
              <input
                type="search"
                maxLength={72}
                value={q}
                placeholder="Название или размер"
                onChange={(e) => search(e.currentTarget.value)}
              />
            </label>
            <label>
              Тональность пьесы
              <select value={keyName} onChange={e=>keyChange(e.target.value)}><option value="">Любая</option>{Array.from(new Set(titles.map(t=>t.key))).sort().map(n=><option key={n}>{n}</option>)}</select>
            </label>
            <label>Скорость
              <select value={pace} onChange={e=>beatRange(e.target.value)}><option value="">Любая</option><option value="slow">До 79 BPM</option><option value="medium">80–110 BPM</option><option value="fast">От 111 BPM</option></select>
            </label>
            <label>Сложность пьесы
              <select value={skill} onChange={e=>gradeChange(e.target.value)}><option value="">Любая</option>{grades.map((n,i)=><option key={n} value={i}>{n}</option>)}</select>
            </label>
            <label>Размер
              <select value={size} onChange={e=>meterChange(e.target.value)}><option value="">Любой</option>{Array.from(new Set(titles.map(t=>t.meter))).map(m=><option key={m}>{m}</option>)}</select>
            </label>
            <label>
              Пьеса · {shown.length} из {titles.length}
              <select aria-label="Пьеса" value={id} onChange={(e) => select(e.currentTarget.value)}>
                <option value="" disabled>
                  {shown.length ? 'Выберите пьесу' : 'Нет совпадений'}
                </option>
                {shown.map((t) => (
                  <option value={t.id} key={t.id}>
                    {marks.stars.includes(t.id) ? '★ ' : ''}
                    {t.title} · {t.key} · {t.bpm}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
        {!!shown.length&&<div className="actions bn-pickactions">
        <button type="button" className="dm-under" disabled={shown.length<2} onClick={()=>{const rest=shown.filter(t=>t.id!==id);if(rest.length)select(rest[Math.floor(Math.random()*rest.length)].id)}}>Случайная из найденных</button>
        {(style||keyName||pace||q||skill||size||filter)&&<button type="button" className="dm-under" onClick={clear}>Все пьесы</button>}
        </div>}
        {error && (
          <p className="dm-fault" role="alert">
            {error} <button onClick={() => refresh((n) => n + 1)}>Повторить</button>
          </p>
        )}
        {storage && <p role="alert">{storage}</p>}
        {!!titles.length && !shown.length && (
          <p className="rp-note" role="status">
            Совпадений нет.{' '}
            <button className="dm-under" type="button" onClick={clear}>
              Сбросить фильтры
            </button>
          </p>
        )}
        {selected && (
          <div className="rp-top">
            <div>
              <p className="dm-tag">
                {styles[selected.style]} · {selected.meter}
                {selected.swing ? ' · свинг' : ''} · {selected.size} такт. · {selected.key} · {selected.bpm} BPM · {grades[selected.grade]}
              </p>
              <h2>{selected.title}</h2>
            </div>
            <div className="dm-options">
              <button aria-pressed={marks.stars.includes(id)} onClick={() => toggle('stars', id)}>
                {marks.stars.includes(id) ? '★ В избранном' : '☆ В избранное'}
              </button>
            </div>
          </div>
        )}
        {loading && <p role="status">Открываем партии…</p>}
        {selected && piece?.id === id && piece && (
          <Stage
            key={piece.id}
            piece={piece}
            pair={pair}
            keep={keep}
            slot={slot}
            place={place}
            done={marks.done}
            toggle={(s) => toggle('done', s)}
          />
        )}
        <details className="bn-index">
          <summary>Все пьесы по стилям · {titles.length}</summary>
          {genres.map((g) => (
            <div className="bn-row" key={g}>
              <b>{styles[g]}</b>
              {titles
                .filter((t) => t.style === g)
                .map((t) => (
                  <button
                    key={t.id}
                    onClick={() => {
                      select(t.id, '');resetExtra();
                      choose('');
                      search('');
                      document.querySelector('.bn-picker')?.scrollIntoView();
                    }}
                  >
                    {t.title} · {t.meter} · {marks.done.filter((s) => s.startsWith(t.id + '.')).length} из 4
                  </button>
                ))}
            </div>
          ))}
        </details>
      </div>
    </div>
  );
}
function Stage({
  piece,
  pair,
  slot,
  place,
  keep,
  done,
  toggle,
}: {
  piece: Piece;
  pair: Pair;
  slot: number;
  place: (i: number) => void;
  keep: (p: Pair) => void;
  done: string[];
  toggle: (s: string) => void;
}) {
  const [level, pick] = useState(0),
    [shift, transpose] = useState(0),
    [bpm, tempo] = useState(piece.bpm);
  const [from, begin] = useState(0),
    [to, end] = useState(piece.chords.length - 1),
    [cycles, repeat] = useState(1),
    [count, intro] = useState(true);
  const [click, metronome] = useState(0),
    [volume, gain] = useState(0.82),
    [rows, setRows] = useState(() => controls());
  const [mode, change] = useState('listen'),
    [status, run] = useState('idle'),
    [ready, allow] = useState(false),
    [notice, tell] = useState('');
  const [cursor, seek] = useState(0),
    [position, draw] = useState<ReturnType<typeof playhead>>(),
    [input, meter] = useState(0);
  const score = useMemo(() => layout(piece, level, shift), [piece, level, shift]);
  const waves = useMemo(() => renderBand(piece, score, bpm), [score, piece, bpm]);
  const first = score.bars[from].from,
    last = score.bars[to].to;
  const answer = mode === 'answer',
    jam = mode === 'jam';
  const plan = useMemo(
    () =>
      sequence(score, {
        start: first,
        end: last,
        bpm,
        cycles: cycles * (answer ? 2 : 1),
        respond: answer,
        step: 0,
        every: 1,
        count: count ? score.size / 4 : 0,
      }),
    [score, first, last, bpm, cycles, answer, count],
  );
  const targets = useMemo(
    () => (jam ? [] : targetNotes(answer ? plan.filter((p) => p.response) : plan, score, first, last)),
    [plan, score, answer, jam, first, last],
  );
  const name = [piece.title, levels[level], score.keyName, from + 1 + '–' + (to + 1)].join(' · '),
    origin = [piece.id, name, bpm, cycles, mode, +count].join('/');
  const lap = plan[0],
    length = plan.at(-1)?.end ?? 0,
    live = status !== 'idle',
    writing = status === 'mic';
  const labels = trackNames(level),
    mark = piece.id + '.' + level,
    task = jam ? piece.improv : piece.tasks[level];
  const at = position?.cell ?? Math.min(cursor, score.cells.length - 1);
  const current = score.bars.findIndex((b) => b.from <= at && b.to >= at);
  const runner = useMemo(() => new Conductor(), []);
  const mix = useMemo(() => settings(rows, volume, click), [rows, volume, click]);
  useEffect(() => runner.setMix(mix), [runner, mix]);
  function reset() {
    run('idle');
    draw(undefined);
    meter(0);
  }
  function stop() {
    runner.stop();
    reset();
  }
  useEffect(() => {
    allow(canRecord());
    const hide = () => {
      if (document.hidden) {
        runner.stop();
        reset();
      }
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      runner.close();
    };
  }, [runner]);
  function replace(t: Pair[number]) {
    const next: Pair = [...pair];
    next[slot] = t;
    keep(next);
  }
  function start(withMic: boolean) {
    run(withMic ? 'mic' : 'play');
    tell('');
    void runner.start({
      loops: plan,
      record: withMic,
      mix,
      responseMute: 3,
      count: count ? 1 : 0,
      pulse: 2,
      accents: accents(piece.meter),
      pick: async (ctx) => waves.map((w) => audioBuffer(ctx, w)),
      tick: (t, v) => {
        draw(playhead(plan, t, score.cells, first, last));
        meter(v);
      },
      finish: (wave) => {
        reset();
        if (wave) {
          replace({ wave, origin, label: name + ' · ' + (slot ? 'Б' : 'А'), shift: 0 });
          tell('Запись готова. Сравните дубли ниже.');
        } else tell('Готово. Сверьте свою партию с заданием и отметьте освоенный уровень.');
      },
      failure: (why) => {
        reset();
        tell(why);
      },
    });
  }
  function section(a: number, b: number) {
    stop();
    begin(a);
    end(b);
    seek(score.bars[a].from);
    tell('');
  }
  function setMode(v: string) {
    if(v==='jam'&&level===1){pick(2);seek(layout(piece,2,shift).bars[from].from)}

    change(v);
    setRows(rows.map((r, i) => ({ ...r, solo: false, mute: i === 3 ? v === 'minus' || v === 'jam' : false })));
  }
  function levelTo(i: number) {
    stop();
    pick(i);
    seek(layout(piece, i, shift).bars[from].from);
    tell('');
    setMode('listen');
  }
  const doneHere = done.includes(mark);
  const chord = score.bars[current];
  const after=score.bars[current>=to?from:current+1];
  const target=chord.grip.notes.map(({note,string,fret})=>{
   const near=after.grip.notes.map(n=>({...n,dist:Math.abs(n.note-note)})).sort((a,b)=>a.dist-b.dist)[0];
   return {note,string,fret,near}
  }).sort((a,b)=>a.near.dist-b.near.dist)[0];

  return (
    <>
      <p className="rp-task">{piece.leadIn}</p>
      <div className="dm-options bn-levels">
        {levels.map((l, i) => (
          <button key={l} type="button" disabled={live} aria-pressed={level === i} onClick={() => levelTo(i)}>
            {i + 1}. {l}
            {done.includes(piece.id + '.' + i) ? ' ✓' : ''}
          </button>
        ))}
      </div>
      <p className="bn-task">{task}</p>
      {jam&&<aside className="bn-jam">
      <div><small>Сейчас · {current+1} такт</small><strong>{chord.name}</strong><span>{[...new Set(chord.grip.notes.map(p=>pitchName(p.note)))].join(' · ')}</span></div>
      <div><small>На смене · {after.name}</small><strong>{pitchName(target.note)} → {pitchName(target.near.note)}</strong><span>Струна {target.string}, лад {target.fret} → струна {target.near.string}, лад {target.near.fret}</span></div>
      <p>Первый круг сыграйте по одному опорному звуку на смену. Во втором соедините их короткой фразой. В третьем оставьте каждый второй такт для ответа баса.</p>
      </aside>}
      {shift !== 0 && (
        <p className="rp-note">
          Подсказки написаны для {piece.key}. Для {score.keyName} используйте аккорды и TAB ниже.
        </p>
      )}
      <fieldset className="bn-grid rp-grid" disabled={live}>
        <label>
          Тональность
          <select value={shift} onChange={(e) => transpose(+e.target.value)}>
            {range(12).map((n) => (
              <option key={n} value={n - 5}>
                {spelling(piece.key, n - 5).name} · {n === 5 ? 'исходная' : (n > 5 ? '+' : '') + (n - 5)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Темп, четверть
          <select value={bpm} onChange={(e) => tempo(+e.currentTarget.value)}>
            {range(117).map((i) => (
              <option key={i} value={i + 40}>
                {i + 40} BPM{i + 40 === piece.bpm ? ' · исходный' : ''}
              </option>
            ))}
          </select>
        </label>
        <label>
          Режим
          <select value={mode} onChange={(e) => setMode(e.currentTarget.value)}>
            <option value="listen">Вся группа</option>
            <option value="minus">Без моей партии</option>
            <option value="answer">Сначала группа, затем я</option>
            <option value="jam">Импровизация</option>
          </select>
        </label>
        <label>
          Круги
          <select value={cycles} onChange={(e) => repeat(+e.currentTarget.value)}>
            {[1, 2, 3, 4, 6, 8, 12].map((i) => (
              <option key={i} value={i}>
                {i}
                {answer ? ' × 2' : ''}
              </option>
            ))}
          </select>
        </label>
      </fieldset>
      <div className="bn-form dm-options">
        <button disabled={live} onClick={() => section(0, score.bars.length - 1)}>
          Вся пьеса
        </button>
        {piece.form.map(([title, n], j) => {
          const a = piece.form.slice(0, j).reduce((sum, x) => sum + x[1], 0);
          return (
            <button
              key={j}
              disabled={live}
              aria-pressed={from === a && to === a + n - 1}
              onClick={() => section(a, a + n - 1)}
            >
              {title} · {a + 1}–{a + n}
            </button>
          );
        })}
      </div>
      <div className="rp-panel">
        <div className="rp-cap">
          <b>{chord.name}</b>
          <span>
            {chord.part} · такт {current + 1}/{score.bars.length}
          </span>
          <i className="rp-sign" data-response={position?.response}>
            {position?.remaining
              ? 'Отсчёт'
              : position?.response
                ? 'Ваш ход'
                : jam
                  ? 'Импровизация'
                  : levels[level]}
            {position ? ' · ' + position.lap + '/' + plan.length : ''}
          </i>
        </div>
        <div className="bn-bars">
          {score.bars.map((b, i) => (
            <button
              type="button"
              key={i}
              aria-pressed={current === i}
              data-in={i >= from && i <= to}
              title={'Такт ' + (i + 1) + ' · ' + b.part}
              onClick={() => section(i, i)}
            >
              <small>{i + 1}</small>
              {b.name}
            </button>
          ))}
        </div>
        <div className="bn-range">
          <label>
            От такта
            <select
              value={from}
              disabled={live}
              onChange={(e) => section(+e.currentTarget.value, Math.max(+e.currentTarget.value, to))}
            >
              {range(score.bars.length).map((i) => (
                <option key={i} value={i}>
                  {i + 1}
                </option>
              ))}
            </select>
          </label>
          <label>
            До такта
            <select
              value={to}
              disabled={live}
              onChange={(e) => section(Math.min(from, +e.currentTarget.value), +e.currentTarget.value)}
            >
              {range(score.bars.length).map((i) => (
                <option key={i} value={i}>
                  {i + 1}
                </option>
              ))}
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={count}
              disabled={live}
              onChange={(e) => intro(e.currentTarget.checked)}
            />
            Такт отсчёта
          </label>
        </div>
        <Roll
          score={score}
          first={first}
          last={last}
          active={at}
          playing={live}
          select={(n) => {
            stop();
            seek(n);
          }}
          zoom={92}
        />
        <div className="rp-pulse">
          <i style={{ '--fill': (position?.pulse ?? 0) * 100 + '%' } as CSSProperties} />
        </div>
        <div className="rp-controls">
          <button className="rp-play" onClick={() => (live ? stop() : start(false))}>
            {live ? 'Стоп' : '▶ Играть'}
          </button>
          {ready &&
            (writing ? (
              <button className="rp-mic" onClick={() => runner.finishEarly()}>
                Завершить дубль
              </button>
            ) : (
              <button className="rp-mic" disabled={live || length > 180} onClick={() => start(true)}>
                ● Записать {slot ? 'Б' : 'А'}
              </button>
            ))}
          <button type="button" disabled={live} onClick={() => section(0, score.bars.length - 1)}>
            Вся пьеса
          </button>
          <span>
            {Math.round(length * 10) / 10} с · {bpm} BPM
          </span>
          {writing && <meter min={0} max={1} value={input} aria-label="Вход" />}
        </div>
        <div className="rp-sliders">
          <label>
            Громкость <output>{Math.round(volume * 100)}%</output>
            <input
              aria-label="Общая громкость"
              type="range"
              min="0"
              max="100"
              value={Math.round(volume * 100)}
              onChange={(e) => gain(+e.target.value / 100)}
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
              onChange={(e) => metronome(+e.target.value / 100)}
            />
          </label>
        </div>
        <div className="rp-player-note">
          <span role="status">{live && !position ? 'Собираем группу…' : notice}</span>
        </div>
        <Desk rows={rows} labels={labels} change={setRows} waves={waves} />
      </div>
      <div className="rp-tip">
        <p>
          Кнопка аккорда выделяет один такт. Для фрагмента задайте границы.{' '}
          {answer ? 'На каждом втором проходе ведущая партия замолкает. ' : ''}Цифры в TAB показывают лады.
          Вариант аппликатуры подобран автоматически. Звук синтезирован.
        </p>
        <p>
          {!ready
            ? fileHelp
            : length > 180
              ? 'Для записи сократите повторы до трёх минут.'
              : 'Перед записью наденьте наушники. Дубли остаются на этом устройстве.'}
        </p>
      </div>
      <section className="bn-result">
        <h3>Проверьте себя</h3>
        <p>{piece.check}</p>
        <div className="dm-options">
          <button
            type="button"
            aria-pressed={doneHere}
            onClick={() => {
              toggle(mark);
              if (!doneHere) {
                const ok = reportTool({
                  tool: 'band',
                  exercise: name,
                  bpm,
                  detail:
                    'Самопроверка · ' +
                    levels[level] +
                    ' · ' +
                    (jam ? 'импровизация' : answer ? 'ответ группе' : score.keyName),
                });
                tell(ok ? 'Уровень отмечен. Результат добавлен в журнал.' : 'Браузер не сохранил результат.');
              } else tell('Отметка снята. Предыдущие занятия остались в журнале.');
            }}
          >
            {doneHere ? '✓ Освоено' : 'Отметить уровень'}
          </button>
          <button onClick={() => window.print()}>Печать TAB</button>
          <a className="dm-under" href="/school/#results">
            К журналу
          </a>
        </div>
        <h3>
          Забрать такты {from + 1}–{to + 1}
        </h3>
        <Export
          source={() => extract(waves, lap.from, lap.from + lap.length)}
          base={piece.id + '-' + score.level + '-' + bpm + '-' + (from + 1) + '-' + (to + 1)}
          labels={labels}
          rows={rows}
          volume={volume}
          info={name + ' · ' + bpm + ' BPM · ' + piece.meter}
          disabled={live}
          notify={tell}
          minus={3}
        />
        <p role="status">{notice}</p>
      </section>
      <Takes
        pair={pair}
        slot={slot}
        setSlot={place}
        replace={replace}
        locked={live}
        name={name}
        origin={origin}
        targets={targets}
        bpm={bpm}
        tool="band"
        again={(n) => {
          const bar = score.bars.findIndex((b) => b.from <= n - 1 && b.to >= n - 1);
          if (bar >= 0) {
            section(bar, bar);
            tempo(Math.max(40, bpm - 6));
            repeat(3);
            document.querySelector('.rp-panel')?.scrollIntoView();
          }
        }}
      />
      <Paper score={score} bpm={bpm} task={task} />
    </>
  );
}
