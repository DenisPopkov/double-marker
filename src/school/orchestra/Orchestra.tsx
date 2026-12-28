import { useEffect, useRef, useMemo, useState, type CSSProperties } from 'react';
import type { Chart } from '../../score/model';
import type { Player } from '../../academy/usePlayer';
import { download, pcmWav } from '../practice/recording';
import { assemble, players, desks, named, prompt, seconds, unit, title, leads, type Desk } from './parts';
import { chamber, mix, rate } from './sound';
import { musicXML, xmlName } from './xml';
import { useParts } from '../practice/useParts';
import './orchestra.css';
const swatches = ['#99e1c8', '#ff9969', '#facb64', '#c4baff', '#74d0fa', '#feb4c1'];
const bars = Array.from({ length: 8 }, (_, i) => i);
const secondsText = (n: number) => String(Math.round(n * 1000) / 1000).replace('.', ',');
export function Orchestra({ score, chapter, player }: { score: Chart; chapter: number; player?: Player }) {
  const root = useRef<HTMLElement>(null);
  const [written, view] = useState(false),
    [part, focus] = useState<Desk>('clarinet');
  const voices = useMemo(() => assemble(score), [score]);
  const audio = useMemo(() => chamber(voices), [voices]);
  const { pos, seek, playing, play, stop, selected, select, error } = useParts(audio, desks, rate, player);
  const measure = Math.min(7, Math.floor(pos / (16 * unit)));
  const group = players[part],
    now = voices[part][measure];
  const tick = pos / unit - measure * 16;
  useEffect(() => {
    if (location.hash === '#orchestra') root.current?.scrollIntoView({ block: 'start' });
  }, []);
  const xml = (id?: Desk) =>
    download(new Blob([musicXML(voices, id)], { type: 'application/vnd.recordare.musicxml+xml' }), xmlName(id));
  function toggle(id: Desk) {
    focus(id);
    select(
      selected.includes(id)
        ? selected.length === 1
          ? desks
          : selected.filter((d) => d !== id)
        : [...selected, id],
    );
  }
  function pick(id: Desk) {
    focus(id);
    const start = voices[id].findIndex((row) => row.length > 0);
    if (!playing && !voices[id][measure].length && start >= 0) seek(start * unit * 16);
  }
  return (
    <section className="orchestra" id="orchestra" aria-label="Камерная партитура" ref={root}>
      <header>
        <small>Партитура · Секстет</small>
        <span>4/4 · 96 BPM</span>
      </header>
      <h3>{title}</h3>
      <p>{prompt[Math.max(0, Math.min(2, chapter - 18))]}</p>
      <div className="oc-wrap">
        <div className="oc-row">
          <span className="oc-caption">Такт</span>
          <div className="oc-numbers">
            {bars.map((i) => (
              <button
                key={i}
                aria-label={'Такт ' + (i + 1)}
                aria-current={i === measure ? 'true' : undefined}
                onClick={() => seek(i * 16 * unit)}
              >
                {i + 1}
              </button>
            ))}
          </div>
        </div>
        <div className="oc-lanes">
          {desks.map((id, i) => (
            <div className="oc-row" key={id} style={{ '--voice': swatches[i] } as CSSProperties}>
              <button className="oc-name" aria-pressed={selected.includes(id)} onClick={() => toggle(id)}>
                {players[id].name}
              </button>
              <button
                className="oc-track"
                data-active={selected.includes(id)}
                aria-label={'Выбрать партию · ' + players[id].name}
                onClick={() => pick(id)}
              >
                <svg
                  viewBox="0 0 768 40"
                  width="100%"
                  height="40"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  {bars.map((b) => (
                    <g key={b}>
                      <rect
                        x={96 * b}
                        y="0"
                        width="95"
                        height="40"
                        fill="currentColor"
                        opacity={measure === b ? 0.13 : 0.035}
                      />
                      {voices[id][b].map((n) => (
                        <rect
                          key={n.at}
                          x={96 * b + 6 * n.at + 1.6}
                          y={32 - (24 * (n.pitch - 43)) / 38}
                          rx="2.4"
                          width={6 * n.length - 2.8}
                          height={n.accent ? 7.8 : 5.8}
                          fill={
                            selected.includes(id) && b === measure && tick >= n.at && tick < n.at + n.length
                              ? '#ffffff'
                              : 'currentColor'
                          }
                        />
                      ))}
                    </g>
                  ))}
                </svg>
              </button>
            </div>
          ))}
          <div className="oc-cursor" aria-hidden="true">
            <span style={{ left: (100 * pos) / seconds + '%' }} />
          </div>
        </div>
      </div>
      <div className="oc-transport">
        <button className="oc-play" onClick={() => (playing ? stop() : void play())}>
          {playing ? 'Ⅱ Пауза' : '▶ Слушать'}
        </button>
        <input
          type="range"
          step=".005"
          min="0"
          max={seconds}
          value={pos}
          aria-label="Место в партитуре"
          aria-valuetext={'Такт ' + (measure + 1) + ', ' + secondsText(pos) + ' с'}
          onChange={(e) => seek(+e.currentTarget.value)}
        />
        <output aria-live="off">{secondsText(pos)} с</output>
      </div>
      <div className="oc-actions">
        <button aria-pressed={selected.length === 6} onClick={() => select(desks)}>
          Весь состав
        </button>
        <button
          aria-pressed={selected.length === 1 && selected[0] === part}
          onClick={() => {
            pick(part);
            select([part]);
          }}
        >
          Соло · {group.short}
        </button>
        <button onClick={() => download(pcmWav(mix(audio, selected)), 'Tram-mix.wav')}>Микс WAV ↓</button>
      </div>
      <p className="oc-tip">
        Название включает или выключает звук. Полоса выбирает партию для разбора. Тембры синтезированы.
      </p>
      {error && <p role="alert">{error}</p>}
      <div className="oc-parts">
        <div className="oc-chooser">
          <select
            aria-label="Партия для разбора"
            value={part}
            onChange={(e) => pick(e.currentTarget.value as Desk)}
          >
            {desks.map((k) => (
              <option key={k} value={k}>
                {players[k].name}
              </option>
            ))}
          </select>
          <div role="group" aria-label="Вид нот">
            <button aria-pressed={!written} onClick={() => view(false)}>
              Звучит
            </button>
            <button aria-pressed={written} onClick={() => view(true)}>
              Запись
            </button>
          </div>
        </div>
        <div className="oc-status">
          Такт {measure + 1} · Тему ведёт {players[leads[measure]].name.replace(/^./, (c) => c.toLowerCase())}
        </div>
        <div className="oc-notes">
          {now.length ? (
            now.map((n) => (
              <button
                key={n.at}
                aria-current={tick >= n.at && tick < n.at + n.length ? 'true' : undefined}
                onClick={() => seek((measure * 16 + n.at) * unit)}
              >
                <strong>{named(n.pitch, part, written)}</strong>
                <span>{secondsText((measure * 16 + n.at) * unit)} с</span>
              </button>
            ))
          ) : (
            <span>Пауза на весь такт</span>
          )}
        </div>
        <p>
          {group.shift
            ? 'В партии ноты записаны ' +
              (group.shift === 12 ? 'октавой' : group.shift === 7 ? 'чистой квинтой' : 'большой секундой') +
              ' выше звучания.'
            : 'В этой партии высоты совпадают со звучанием.'}{' '}
          Нажмите на ноту, чтобы перейти к её началу.
        </p>
        <div className="oc-actions">
          <button onClick={() => xml()}>Партитура ↓</button>
          <button onClick={() => xml(part)}>{group.name} ↓</button>
          <span>MusicXML</span>
        </div>
      </div>
    </section>
  );
}
