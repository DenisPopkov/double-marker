import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  readClick,
  clickPath,
  nextTap,
  accentsFor,
  clickBuffer,
  minimumTempo,
  maximumTempo,
  type ClickSettings,
} from '../../music/metronome';
import { meters } from '../../music/rhythm';
import { practicePath } from '../../music/practice';
import ShareLink from './ShareLink';
import { durationText } from '../tools/Score';
import './metronome.css';

const clamp = (n: number) => Math.max(minimumTempo, Math.min(maximumTempo, n));

export default function Metronome() {
  const [settings, setSettings] = useState(() => readClick(new URLSearchParams()));
  const { meter, bpm, accents, parts, volume } = settings;
  const [draft, setDraft] = useState<string>();
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pulse, setPulse] = useState(-1);
  const [tapLabel, setTapLabel] = useState('');
  const player = useRef<AudioContext | undefined>(undefined);
  const source = useRef<AudioBufferSourceNode | undefined>(undefined);
  const frame = useRef(0);
  const phase = useRef(0);
  const ticket = useRef(0);
  const taps = useRef<number[]>([]);
  const tapTimer = useRef(0);
  const previousVolume = useRef(55);
  useLayoutEffect(() => setSettings(readClick(new URLSearchParams(location.search))), []);
  function stop() {
    ++ticket.current;
    cancelAnimationFrame(frame.current);
    source.current?.stop();
    source.current?.disconnect();
    source.current = undefined;
    setPlaying(false);
    setPulse(-1);
  }
  useEffect(() => {
    function pause() {
      if (document.hidden) stop();
    }
    document.addEventListener('visibilitychange', pause);
    window.addEventListener('pagehide', stop);
    return () => {
      stop();
      window.clearTimeout(tapTimer.current);
      document.removeEventListener('visibilitychange', pause);
      window.removeEventListener('pagehide', stop);
      if (player.current) void player.current.close();
      player.current = undefined;
    };
  }, []);
  async function start(config: ClickSettings, offset = 0) {
    const key = ++ticket.current;
    setPlaying(true);
    setFailed(false);
    phase.current = offset;
    let period = (60 * config.meter.beats) / config.bpm;
    const startTime = performance.now();
    let elapsed = () => Math.max(0, performance.now() - startTime) / 1000;
    if (config.volume > 0) {
      try {
        const ctx = (player.current ??= new AudioContext());
        if (ctx.state !== 'running') await ctx.resume();
        if (key !== ticket.current) return;
        const rate = 22050;
        const data = clickBuffer(config, rate);
        const audio = ctx.createBuffer(1, data.length, rate);
        audio.getChannelData(0).set(data);
        const src = ctx.createBufferSource();
        src.buffer = audio;
        src.loop = true;
        src.connect(ctx.destination);
        const origin = ctx.currentTime + 0.02;
        period = audio.duration;
        src.start(origin, period * offset);
        source.current = src;
        elapsed = () => Math.max(0, ctx.currentTime - origin);
      } catch {
        if (key !== ticket.current) return;
        setFailed(true);
      }
    }
    let last = -1;
    function paint() {
      if (key !== ticket.current) return;
      const at = (elapsed() / period + offset) % 1;
      phase.current = at;
      const current = Math.floor(at * config.parts * config.meter.beats);
      if (current !== last) {
        setPulse(current);
        last = current;
      }
      frame.current = requestAnimationFrame(paint);
    }
    paint();
  }
  function adjust(values: Partial<ClickSettings>, fromTap = false) {
    const next = { ...settings, ...values };
    if (values.bpm) {
      setDraft(undefined);
      if (!fromTap) {
        taps.current = [];
        setTapLabel('');
      }
    }
    if (next.volume > 0) previousVolume.current = next.volume;
    setSettings(next);
    if (playing) {
      const offset = values.meter ? 0 : phase.current;
      stop();
      void start(next, offset);
    }
  }
  function tap() {
    const result = nextTap(taps.current, performance.now());
    taps.current = result.taps;
    if (result.bpm) adjust({ bpm: result.bpm }, true);
    setTapLabel(result.bpm ? 'Темп по нажатиям · ' + result.bpm + ' BPM' : 'Нажмите ещё раз в такт');
    window.clearTimeout(tapTimer.current);
    tapTimer.current = window.setTimeout(() => setTapLabel(''), 2300);
  }
  const beat = Math.floor(pulse / parts);
  const rhythmPath = practicePath('/tools/rhythm/', {
    meter: meter.name,
    bpm: Math.max(40, Math.min(bpm, 200)),
    value: meter.name === '6/8' ? 'dotted-quarter' : 'quarter',
  });
  return (
    <div className="mt dm-metronome">
      <div className="mn-deck mt-result">
        <div className="mn-sign">
          <span className="label">Темп · BPM</span>
          <span>{meter.name}</span>
        </div>
        <div className="mn-tempo">
          <button
            type="button"
            aria-label="На один удар медленнее"
            disabled={bpm === minimumTempo}
            onClick={() => adjust({ bpm: bpm - 1 })}
          >
            −
          </button>
          <strong>{bpm}</strong>
          <button
            type="button"
            aria-label="На один удар быстрее"
            disabled={bpm === maximumTempo}
            onClick={() => adjust({ bpm: bpm + 1 })}
          >
            +
          </button>
        </div>
        <input
          aria-label="Темп метронома"
          type="range"
          value={bpm}
          min={minimumTempo}
          max={maximumTempo}
          onChange={(e) => adjust({ bpm: +e.target.value })}
        />
        <div className="mn-beats" role="group" aria-label="Акценты на долях">
          {accents.map((on, i) => (
            <button
              type="button"
              key={i}
              aria-label={'Акцент на доле ' + (i + 1)}
              aria-pressed={on}
              data-current={beat === i || undefined}
              onClick={() => adjust({ accents: accents.map((v, j) => (j === i ? !v : v)) })}
            >
              <span>{i + 1}</span>
              <span aria-hidden="true">
                {Array.from({ length: parts }, (_, j) => (
                  <i key={j} data-now={pulse === i * parts + j || undefined} />
                ))}
              </span>
            </button>
          ))}
        </div>
        <div className="mn-transport">
          <button
            type="button"
            className="mn-start"
            aria-pressed={playing}
            onClick={() => (playing ? stop() : void start(settings))}
          >
            <svg width="17" height="17" viewBox="0 0 16 16" aria-hidden="true">
              <path fill="currentColor" d={playing ? 'M2 2h12v12H2z' : 'M3 1l11 7-11 7z'} />
            </svg>
            {playing ? 'Стоп' : 'Пуск'}
          </button>
          <button type="button" onClick={tap}>
            Настучать темп
          </button>
        </div>
        <p className="mt-hint" role="status">
          {failed
            ? 'Звук недоступен. Пульс виден на шкале.'
            : tapLabel || 'Повторите несколько нажатий в такт. Пауза сбросит счётчик.'}
        </p>
      </div>
      <div className="mn-controls">
        <div className="mn-cols">
          <label className="mt-field">
            Размер
            <select
              value={meter.name}
              onChange={(e) => {
                const choice = meters.find((m) => m.name === e.target.value)!;
                adjust({ meter: choice, accents: accentsFor(choice), parts: choice.name === '6/8' ? 3 : 1 });
              }}
            >
              {meters.map((m) => (
                <option key={m.name} value={m.name}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
          <label className="mt-field">
            Темп числом
            <input
              type="number"
              value={draft ?? bpm}
              min={minimumTempo}
              max={maximumTempo}
              onFocus={(e) => e.currentTarget.select()}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => {
                if (draft?.trim()) adjust({ bpm: clamp(Math.round(Number(draft))) });
                else setDraft(undefined);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur();
                if (e.key === 'Escape') setDraft(undefined);
              }}
            />
          </label>
        </div>
        <p className="mt-hint">
          От {minimumTempo} до {maximumTempo} ударов в минуту. Один удар —{' '}
          {meter.name === '6/8' ? 'четверть с точкой' : 'четверть'} ({durationText(60 / bpm)}).
        </p>
        <div className="mn-division">
          <span className="label">Деление доли</span>
          <div className="rf-choice" role="group" aria-label="Деление доли">
            {[1, 2, 3, 4].map((n) => (
              <button type="button" key={n} aria-pressed={parts === n} onClick={() => adjust({ parts: n })}>
                {n === 1 ? 'Целиком' : 'На ' + n}
              </button>
            ))}
          </div>
          <p className="mt-hint">
            Нажмите на номер доли, чтобы добавить или снять акцент. Чёрная метка сверху означает сильный щелчок.
            Дополнительные щелчки тише.
          </p>
        </div>
        <div className="mn-volume">
          <label className="label" htmlFor="mn-volume">
            Громкость · {volume}%
          </label>
          <input
            type="range"
            min="0"
            max="100"
            step="1"
            id="mn-volume"
            value={volume}
            onChange={(e) => adjust({ volume: +e.target.value })}
          />
          <button
            type="button"
            className="mt-link"
            onClick={() => adjust({ volume: volume ? 0 : previousVolume.current })}
          >
            {volume ? 'Оставить только пульс' : 'Включить звук'}
          </button>
        </div>
        <ShareLink path={clickPath(settings)} label="Ссылка на настройки метронома" />
        <a href={rhythmPath} className="mt-link">
          Отработать ритм при {Math.max(40, Math.min(bpm, 200))} BPM →
        </a>
      </div>
    </div>
  );
}
