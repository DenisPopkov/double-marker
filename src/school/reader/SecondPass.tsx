import { useEffect, useMemo, useRef, useState } from 'react';
import type { EarTrace, Extension } from '../../academy/model';
import type { Player } from '../../academy/usePlayer';
import { useWording } from '../orientation/useLeft';
import { describeTrace } from './trace';
import './second-pass.css';

export function Further({ extra }: { extra: Extension }) {
  const word = useWording();
  return (
    <details className="sp-extra">
      <summary>Ещё один опыт · {word(extra.title)}</summary>
      <div>
        <p>{word(extra.action)}</p>
        <details>
          <summary>На что обратить внимание</summary>
          <p>{word(extra.check)}</p>
        </details>
      </div>
    </details>
  );
}

export function EarBreakdown({ sound, player, trace }: { sound: string; player: Player; trace: EarTrace }) {
  const { parts, duration } = useMemo(() => describeTrace(trace), [trace]);
  const [slow, slower] = useState(false),
    [click, tick] = useState(false),
    [loop, repeat] = useState(false);
  const active = player.cursor.key === sound;
  const ready = active && !player.cursor.waiting;
  const at = player.cursor.progress * duration;
  const tempo = slow ? Math.max(40, Math.round(trace.bpm * 0.75)) : trace.bpm;
  const cleanup = useRef(() => {});
  // End a loop even when "try again" removes the whole answer panel.
  cleanup.current = () => {
    if (active) player.stop();
  };
  useEffect(() => () => cleanup.current(), []);
  return (
    <details
      className="sp-trace"
      onToggle={(e) => {
        if (!e.currentTarget.open && active) player.stop();
      }}
    >
      <summary>Разобрать запись по нотам</summary>
      <div className="sp-inner">
        <div className="sp-actions">
          <button type="button" onClick={() => void player.play(sound, { tempo, click, loop })}>
            {active ? 'Остановить' : 'Прослушать'} · {tempo} уд/мин
          </button>
          <label>
            <input
              type="checkbox"
              checked={slow}
              onChange={(e) => {
                if (active) player.stop();
                slower(e.target.checked);
              }}
            />
            Медленнее
          </label>
          <label>
            <input
              type="checkbox"
              checked={click}
              onChange={(e) => {
                if (active) player.stop();
                tick(e.target.checked);
              }}
            />
            С метрономом
          </label>
          <label>
            <input
              type="checkbox"
              checked={loop}
              onChange={(e) => {
                if (active) player.stop();
                repeat(e.target.checked);
              }}
            />
            По кругу
          </label>
        </div>
        <p>Ширина полоски показывает длительность, высота — силу атаки. Пунктиром обозначена пауза.</p>
        {parts.map((line, i) => (
          <div key={i} className="sp-part">
            {parts.length > 1 && <strong>Партия {i + 1}</strong>}
            <div className="sp-strip" aria-hidden="true">
              {line.map((item, j) => (
                <span
                  key={j}
                  className={item.pause ? 'sp-rest' : undefined}
                  data-now={ready && at >= item.start && at < item.end}
                  style={{ flexGrow: item.end - item.start }}
                >
                  <span style={{ height: item.pause ? undefined : Math.round(item.weight * 100) + '%' }} />
                </span>
              ))}
            </div>
            <ol>
              {line.map((item, j) => (
                <li key={j} data-now={ready && at >= item.start && at < item.end}>
                  <span>{item.pitch}</span>
                  <b>
                    {item.duration}
                    {item.emphasis ? ' · ' + item.emphasis : ''}
                  </b>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </details>
  );
}
