import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  bar,
  beatCount,
  capacity,
  describeLength,
  eventAt,
  exampleBar,
  fitBar,
  meters,
  renderBar,
  rhythmFromQuery,
  seconds,
  ticks,
  values,
  type Meter,
} from '../../music/rhythm';
import { Practice } from './Practice';
import { Score, SymbolKey, durationText } from './Score';
import './rhythm.css';
import ShareLink from '../practice/ShareLink';
import { integer, readPracticeBar, practicePath } from '../../music/practice';

const initial = rhythmFromQuery(new URLSearchParams());
const durationIds = Object.keys(values);
type Settings = { bpm: number; clicks: boolean; notes: boolean; loop: boolean };
export default function Rhythm() {
  const [meter, setMeter] = useState<Meter>(initial.meter);
  const [bpm, setBpm] = useState(initial.bpm);
  const [sequence, setSequence] = useState(initial.sequence);
  const [selected, setSelected] = useState(0);
  const [notes, setNotes] = useState(true);
  const [clicks, setClicks] = useState(true);
  const [loop, setLoop] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [soundError, setSoundError] = useState(false);
  const [editing, setEditing] = useState(false);
  const player = useRef<AudioContext | undefined>(undefined);
  const source = useRef<AudioBufferSourceNode | undefined>(undefined);
  const head = useRef<HTMLDivElement>(null);
  const frame = useRef(0);
  const cursor = useRef(0);
  const request = useRef(0);
  const score = bar(sequence, meter);
  const active = score.events[selected];
  const total = capacity(meter);
  const complete = score.remaining === 0;
  const secondsPerBeat = seconds(meter.beatTicks, meter, bpm);
  const settings = { bpm, clicks, notes, loop };
  useLayoutEffect(() => {
    const params = new URLSearchParams(location.search);
    const data = rhythmFromQuery(params);
    const custom = readPracticeBar(params.get('bar'), data.meter);
    setSequence(custom ?? data.sequence);
    if (custom) {
      setEditing(params.get('edit') !== '0');
      setSelected(integer(params.get('pick'), 0, bar(custom, data.meter).events.length - 1, 0));
      setLoop(params.get('loop') === '1');
      setNotes(params.get('notes') !== '0');
      setClicks(params.get('clicks') !== '0');
    }
    setBpm(data.bpm);
    setMeter(data.meter);
  }, []);
  function stop() {
    ++request.current;
    cancelAnimationFrame(frame.current);
    if (source.current) {
      source.current.stop();
      source.current.disconnect();
      source.current = undefined;
    }
    setPlaying(false);
  }
  useEffect(() => {
    function pause() {
      if (document.hidden) stop();
    }
    window.addEventListener('pagehide', stop);
    document.addEventListener('visibilitychange', pause);
    return () => {
      window.removeEventListener('pagehide', stop);
      document.removeEventListener('visibilitychange', pause);
      stop();
      if (player.current) void player.current.close();
      player.current = undefined;
    };
  }, []);
  function adjust(changes: Partial<Settings>) {
    const next = { ...settings, ...changes };
    setBpm(next.bpm);
    setClicks(next.clicks);
    setNotes(next.notes);
    setLoop(next.loop);
    if (playing) {
      // Build the new sound at the chosen tempo. Changing playbackRate instead
      // would also change the string pitch and the frequencies of the clicks.
      const ratio = cursor.current;
      stop();
      void start(next, ratio);
    }
  }
  async function start({ bpm, clicks, notes, loop }: Settings, offset = 0) {
    if (!complete) return;
    setSoundError(false);
    if (!offset) setSelected(0);
    cursor.current = offset;
    setPlaying(true);
    const key = ++request.current;
    let elapsed: () => number;
    let length = seconds(total, meter, bpm);
    const silent = () => {
      const startTime = performance.now();
      return () => (performance.now() - startTime) / 1000;
    };
    if (!clicks && !notes) elapsed = silent();
    else
      try {
        const ctx = (player.current ??= new AudioContext());
        if (ctx.state !== 'running') await ctx.resume();
        if (request.current !== key) return;
        const rate = 22050;
        const samples = renderBar(sequence, meter, bpm, clicks, notes, rate);
        const buffer = ctx.createBuffer(1, samples.length, rate);
        buffer.getChannelData(0).set(samples);
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.loop = loop;
        src.connect(ctx.destination);
        const origin = ctx.currentTime + 0.025;
        src.start(origin, offset * buffer.duration);
        source.current = src;
        length = buffer.duration;
        elapsed = () => Math.max(0, ctx.currentTime - origin);
      } catch {
        if (request.current !== key) return;
        setSoundError(true);
        elapsed = silent();
      }
    let current = -1;
    function draw() {
      if (request.current !== key) return;
      const time = elapsed() + offset * length;
      if (!loop && time >= length) {
        setSelected(score.events.length - 1);
        stop();
        return;
      }
      const ratio = (time % length) / length;
      cursor.current = ratio;
      if (head.current) head.current.style.left = ratio * 100 + '%';
      const next = eventAt(score.events, total * ratio);
      if (next !== current && next >= 0) {
        current = next;
        setSelected(next);
      }
      frame.current = requestAnimationFrame(draw);
    }
    draw();
  }
  function choose(index: number) {
    stop();
    setSelected(index);
  }
  function load(next: string[], edit = editing, signature = meter, which = 0) {
    stop();
    setSequence(next);
    setEditing(edit);
    setMeter(signature);
    setSelected(Math.max(0, Math.min(which, bar(next, signature).events.length - 1)));
  }
  function changeMeter(signature: Meter) {
    load(fitBar(sequence, signature, editing), editing, signature);
  }
  function duration(id: string) {
    if (editing) load([...sequence, id], true, meter, score.events.length);
    else load(exampleBar(id, meter), false);
  }
  const wholeSeconds = active ? seconds(active.duration, meter, bpm) : 0;
  return (
    <Practice id="rhythm">
      <div className="mt-control" id="mt-player">
        <label className="mt-field">
          Размер
          <select
            value={meter.name}
            onChange={(e) => changeMeter(meters.find((m) => m.name === e.target.value)!)}
          >
            {meters.map((m) => (
              <option value={m.name} key={m.name}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
        <label className="mt-tempo">
          <span className="label">
            Темп <b>{bpm} BPM</b>
          </span>
          <input
            type="range"
            min={40}
            max={200}
            step={1}
            value={bpm}
            aria-label="Темп метронома"
            aria-valuetext={bpm + ' ударов в минуту'}
            onChange={(e) => adjust({ bpm: +e.target.value })}
          />
        </label>
        <div className="mt-switches">
          <label className="mt-toggle">
            <input type="checkbox" checked={clicks} onChange={(e) => adjust({ clicks: e.target.checked })} />
            Метроном
          </label>
          <label className="mt-toggle">
            <input type="checkbox" checked={notes} onChange={(e) => adjust({ notes: e.target.checked })} />
            Струна
          </label>
          <label className="mt-toggle">
            <input type="checkbox" checked={loop} onChange={(e) => adjust({ loop: e.target.checked })} />
            Повтор
          </label>
        </div>
        <button
          type="button"
          className="mt-listen"
          onClick={() => (playing ? stop() : void start(settings))}
          disabled={!complete}
          aria-pressed={playing}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path fill="currentColor" d={playing ? 'M2 2h12v12H2z' : 'M3 1l11 7-11 7z'} />
          </svg>
          {playing ? 'Стоп' : 'Пуск'}
        </button>
      </div>
      <p className="mt-hint">
        {meter.name === '6/8'
          ? 'Две доли по три восьмых. Удар метронома равен четверти с точкой.'
          : 'Метроном отмечает каждую четверть. Первый удар выше остальных.'}{' '}
        Доля длится {durationText(secondsPerBeat)}.
      </p>
      {soundError && (
        <p role="status" className="mt-attention">
          Браузер не смог включить звук. Время продолжает идти на схеме.
        </p>
      )}
      <div className="mt-split mt-reading">
        <div>
          <Score
            sequence={sequence}
            meter={meter}
            bpm={bpm}
            selected={selected}
            choose={choose}
            playing={playing}
            head={head}
          />
          <p className="mt-hint">
            Нажмите на ноту или паузу, чтобы узнать её длительность. В табулатуре двойка на третьей струне
            означает ля A3. В нотах для гитары её пишут октавой выше.
          </p>
        </div>
        <div className="mt-result">
          {active ? (
            <div aria-live={playing ? 'off' : 'polite'}>
              <p className="label">
                Событие {selected + 1} / {score.events.length}
              </p>
              <h2>{active.name}</h2>
              <div className="mt-time">{durationText(wholeSeconds)}</div>
              <p className="mt-type">Длительность в долях · {beatCount(active.duration, meter)}</p>
              <p>{describeLength(active, meter)}</p>
              <p className="mt-time-stamp">
                Начало {durationText(seconds(active.start, meter, bpm))} · Конец{' '}
                {durationText(seconds(active.start + active.duration, meter, bpm))}
              </p>
            </div>
          ) : (
            <>
              <h2>Пустой такт</h2>
              <p>
                Ниже выберите длительности в том порядке, в каком хотите их услышать. Для запуска заполните весь
                такт.
              </p>
            </>
          )}
          {sequence.length > 0 && (
            <ShareLink
              label="Ссылка на такт"
              path={practicePath('/tools/rhythm/', {
                meter: meter.name,
                bpm,
                bar: sequence.join('.'),
                clicks,
                notes,
                loop,
                edit: editing,
                pick: playing ? 0 : selected,
              })}
            />
          )}
        </div>
      </div>
      <div className="mt-editor">
        <div className="mt-edit-heading">
          <h2>{editing ? 'Соберите такт' : 'Примеры длительностей'}</h2>
          <div className="mt-radio">
            <button
              type="button"
              aria-pressed={!editing}
              onClick={() =>
                load(meter === initial.meter ? initial.sequence : exampleBar('quarter', meter), false, meter)
              }
            >
              Примеры
            </button>
            <button
              type="button"
              aria-pressed={editing}
              onClick={() => {
                if (!editing) load([], true);
              }}
            >
              Свой такт
            </button>
          </div>
        </div>
        {editing ? (
          <div className="mt-edit-row">
            <span role="status">
              {complete
                ? 'Такт заполнен. Нажмите «Пуск».'
                : 'Осталось долей · ' +
                  beatCount(score.remaining, meter) +
                  ' (' +
                  durationText(seconds(score.remaining, meter, bpm)) +
                  ')'}
            </span>
            {complete && (
              <a className="mt-link" href="#mt-player">
                К прослушиванию ↑
              </a>
            )}
            <button
              type="button"
              className="mt-link"
              disabled={!sequence.length}
              onClick={() => load(sequence.slice(0, -1), true, meter, score.events.length)}
            >
              Убрать последний
            </button>
            <button
              type="button"
              className="mt-link"
              disabled={!sequence.length}
              onClick={() => load([], true)}
            >
              Очистить
            </button>
          </div>
        ) : (
          <p className="mt-hint">
            Выберите знак. В примере одна длительность повторяется до конца такта или дополняется более
            короткими нотами. Слишком длинные для размера {meter.name} знаки отключены.
          </p>
        )}
        {editing && sequence.length > 0 && (
          <div className="mt-written" aria-label="Свой такт" role="group">
            {sequence.map((id, i) => (
              <button
                key={i}
                type="button"
                onClick={() => choose(score.events.findIndex((e) => e.index === i))}
                aria-pressed={active?.index === i}
                aria-label={i + 1 + '. ' + values[id].title}
              >
                <SymbolKey id={id} />
              </button>
            ))}
          </div>
        )}
        <div className="mt-values">
          {durationIds.map((id) => (
            <button
              key={id}
              type="button"
              disabled={ticks(id, meter) > (editing ? score.remaining : total)}
              onClick={() => duration(id)}
            >
              <SymbolKey id={id} />
              <span>{values[id].title}</span>
            </button>
          ))}
        </div>
        {editing && (
          <p className="mt-hint">
            Изменение размера убирает с конца знаки, которые больше не помещаются в такт. Восьмые триоли
            добавляются сразу по три звука.
          </p>
        )}
      </div>
    </Practice>
  );
}
