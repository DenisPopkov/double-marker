import { useState, useMemo, useEffect, useRef } from 'react';
import type { Chart } from '../../score/model';
import type { Player } from '../../academy/usePlayer';
import { useParts } from '../practice/useParts';
import { download, pcmWav } from '../practice/recording';
import { studioParts, partsFor, sum, roles, rate, channels, type Span, type Role } from './desk';
import { slotCount } from './section';
import './pocket.css';

const spans = ['Такт А', 'Такт Б', 'А + Б', 'Весь этюд'];
type Props = { score: Chart; cycle?: Chart; chapter: number; player?: Player };
export function Pocket({ score, cycle, chapter, player }: Props) {
  const [span, setSpan] = useState<Span>(cycle ? 3 : 2),
    [tempo, speed] = useState(score.tempo),
    [shift, move] = useState(0);
  const data = span === 3 ? cycle! : score;
  const segments = useMemo(() => partsFor(data, chapter, span), [data, chapter, span]);
  const bus = useMemo(() => studioParts(segments, tempo, shift), [segments, tempo, shift]);
  const { pos, selected, select, playing, error, play, seek, stop } = useParts(bus, roles, rate, player, true);
  const time = bus.bass.length / rate / segments.length;
  const current = Math.min(segments.length - 1, Math.floor(pos / time)),
    part = segments[current];
  const slots = slotCount(part.chapter);
  const cell = Math.max(1, Math.min(slots, Math.floor((pos / time - current) * slots) + 1));
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (location.hash === '#pocket') ref.current?.scrollIntoView({ block: 'start' });
  }, []);
  function reset() {
    stop();
    seek(0);
  }
  function toggle(k: Role) {
    if (selected.includes(k)) select(selected.filter((s) => s !== k));
    else select([...selected, k]);
  }
  const nudge = shift === 0 ? 'По сетке' : Math.abs(shift) + ' мс ' + (shift > 0 ? 'позже' : 'раньше');
  return (
    <section ref={ref} className="pocket" id="pocket" aria-label="Микшер трио">
      <div className="pocket-h">
        <b>Трио · {data.meter}</b>
        <span>{segments.length === 8 ? data.title : 'Глава ' + chapter}</span>
      </div>
      <h3>Попадите в ритм группы</h3>
      <p>
        Оставьте бас и бочку. Послушайте их вместе, затем сдвиньте бас и сравните. Верните остальные партии по
        одной. Громкость подготовлена с запасом для всех пяти дорожек.
      </p>
      <div className="pocket-controls">
        <label>
          Фрагмент
          <select
            value={span}
            onChange={(e) => {
              reset();
              setSpan(+e.target.value as Span);
            }}
          >
            {spans.slice(0, cycle ? 4 : 3).map((s, i) => (
              <option key={s} value={i}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label>
          Четверть · {tempo}
          <input
            aria-label="Темп трио"
            type="range"
            value={tempo}
            min={48}
            max={150}
            onChange={(e) => {
              reset();
              speed(Number(e.target.value));
            }}
          />
        </label>
        <label>
          Бас · {nudge}
          <input
            aria-label="Сдвиг баса в мс"
            type="range"
            value={shift}
            min={-60}
            step={5}
            max={60}
            onChange={(e) => {
              reset();
              move(+e.target.value);
            }}
          />
        </label>
      </div>
      <div className="pocket-buttons">
        <button className="go" onClick={() => (playing ? stop() : void play())}>
          {playing ? 'Ⅱ Пауза' : '▶ Играть по кругу'}
        </button>
        <button onClick={() => select(['kick', 'bass'])}>Бочка + бас</button>
        <button onClick={() => select(['kick', 'snare', 'hat', 'bass'])}>Без гитары</button>
        <button onClick={() => select(roles)}>Все партии</button>
        <button
          onClick={() => {
            reset();
            speed(score.tempo);
            move(0);
          }}
        >
          Исходный темп и бас
        </button>
      </div>
      <div className="pocket-meta">
        <b>
          Такт {current + 1} из {segments.length}
        </b>
        <span>
          {part.chapter}
          {part.index % 2 ? 'Б' : 'А'} · {time.toFixed(2).replace('.', ',')} с
        </span>
      </div>
      <div
        className="pocket-grid"
        style={{ gridTemplateColumns: 'minmax(80px,1fr) repeat(' + slots + ',minmax(0,1fr))' }}
      >
        <span>1/16</span>
        {Array.from({ length: slots }, (_, i) => (
          <span key={i} className={playing && i === cell - 1 ? 'here' : ''}>
            {i + 1}
          </span>
        ))}
        {roles.map((k, i) => (
          <div key={k} className={'pocket-row ' + k} data-on={selected.includes(k)}>
            <button
              aria-pressed={selected.includes(k)}
              disabled={selected.includes(k) && selected.length === 1}
              onClick={() => toggle(k)}
            >
              {channels[i]}
            </button>
            {Array.from({ length: slots }, (_, t) => (
              <i
                key={t}
                className={
                  (t === cell - 1 && playing ? 'here ' : '') + (part.hits[i].includes(t + 1) ? 'dot' : '')
                }
                aria-hidden="true"
              />
            ))}
          </div>
        ))}
      </div>
      <p>
        Здесь отмечены начала звуков до сдвига. Изменение темпа или сдвига остановит цикл. В минусовой позиции
        атака с первой доли переместится в конец предыдущего круга.
      </p>
      <div className="pocket-buttons">
        <button onClick={() => seek(0)}>В начало</button>
        <button
          onClick={() =>
            download(
              pcmWav(sum(bus, selected)),
              'Trio-' +
                chapter +
                '-' +
                tempo +
                '-' +
                ['A', 'B', 'AB', 'study'][span] +
                '-' +
                (shift === 0 ? 'grid-' : (shift < 0 ? 'early' : 'late') + Math.abs(shift) + 'ms-') +
                selected.join('-') +
                '.wav',
            )
          }
        >
          Скачать микс WAV ↓
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      <details>
        <summary>Удары и вступления по клеткам</summary>
        {segments.map((m, i) => (
          <p key={i}>
            <b>Такт {i + 1}.</b> {m.hits.map((h, j) => channels[j] + ' — ' + h.join(', ')).join('. ')}.
          </p>
        ))}
      </details>
    </section>
  );
}

// Stand-alone version in the downloadable edition.
export function PocketBook({ rows, cycle }: { rows: Chart[]; cycle: Chart }) {
  const [chapter, set] = useState(18);
  return (
    <div>
      <label>
        Глава{' '}
        <select
          style={{ padding: 10, maxWidth: '100%', font: 'inherit' }}
          value={chapter}
          onChange={(e) => set(+e.target.value)}
        >
          {rows.map((c, k) => (
            <option key={k} value={k + 1}>
              {c.title.replace(/^P97 · /, '')}
            </option>
          ))}
        </select>
      </label>
      <Pocket
        key={chapter}
        chapter={chapter}
        score={rows[chapter - 1]}
        cycle={chapter >= 18 ? cycle : undefined}
      />
    </div>
  );
}
