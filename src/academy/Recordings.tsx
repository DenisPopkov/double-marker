import { linkFor } from '../school/practice/model';
import { useState } from 'react';
import type { Recording } from './model';
import type { Player } from './usePlayer';
export function AudioButton({
  player,
  id,
  label,
  click = false,
  tempo,
  loop,
  select,
}: {
  player: Player;
  id: string;
  label: string;
  click?: boolean;
  tempo?: number;
  loop?: boolean;
  select?: () => void;
}) {
  const now = player.cursor.key === id;
  return (
    <button
      className="ac-sound"
      data-recording={id}
      type="button"
      aria-pressed={now}
      onClick={() => {
        select?.();
        void player.play(id, { click, tempo, loop });
      }}
    >
      <span className="sound-mark" aria-hidden="true">
        {now ? (player.cursor.waiting ? '…' : '■') : '▶'}
      </span>
      {now ? 'Остановить · ' : ''}
      {label}
    </button>
  );
}
export function Recordings({
  tracks,
  player,
  bar = false,
  prefix = '',
  offset = 0,
  rehearse = true,
  onTrack,
}: {
  tracks: Recording[];
  player: Player;
  bar?: boolean;
  prefix?: string;
  offset?: number;
  rehearse?: boolean;
  onTrack?: (i: number) => void;
}) {
  const [tempo, speed] = useState<number | undefined>(undefined);
  const [index, pick] = useState(0);
  const [settings, expand] = useState(bar);
  const original = tracks[index]?.bpm ?? tracks[0]?.bpm ?? 72;
  const here = tracks.some((_, i) => prefix + (i + 1 + offset) === player.cursor.key);
  const [click, tick] = useState(bar);
  const [loop, repeat] = useState(false);
  if (!tracks.length) return null;
  return (
    <div className="ac-deck">
      <div className="sound-items">
        {tracks.map((a, i) => (
          <AudioButton
            key={i}
            player={player}
            label={a.label}
            id={prefix + (offset + i + 1)}
            select={() => {
              pick(i);
              onTrack?.(i);
            }}
            tempo={tempo ?? (bar ? a.bpm : undefined)}
            click={click}
            loop={loop}
          />
        ))}
      </div>
      {tracks.some((a) => a.duet) && (
        <div className="ac-mixer" role="group" aria-label="Партии">
          <span>В миксе</span>
          {[0, 1].map((k) => (
            <button key={k} type="button" aria-pressed={!player.muted[k]} onClick={() => player.toggle(k)}>
              {'Партия ' + (k + 1)} <b>{player.muted[k] ? 'Выкл' : 'Вкл'}</b>
            </button>
          ))}
        </div>
      )}
      <div className="ac-controls">
        {!bar && (
          <button type="button" aria-expanded={settings} className="ac-text" onClick={() => expand(!settings)}>
            Темп и метроном{!settings ? ' · ' + (tempo ?? original) + ' BPM' : ''}
          </button>
        )}
        {settings && (
          <>
            <label className="speed">
              <span>Четверть</span>
              <input
                type="range"
                min={40}
                max={156}
                value={tempo ?? original}
                aria-label="Темп в четвертях в минуту"
                onChange={(e) => {
                  player.stop();
                  speed(Number(e.target.value));
                }}
              />
              <output>{tempo ?? original} BPM</output>
            </label>
            {tempo !== undefined && (
              <button
                type="button"
                className="ac-text"
                onClick={() => {
                  player.stop();
                  speed(undefined);
                }}
              >
                Исходный темп
              </button>
            )}
            <label>
              <input
                type="checkbox"
                checked={click}
                onChange={(e) => {
                  player.stop();
                  tick(e.target.checked);
                }}
              />
              Метроном
            </label>
          </>
        )}
        <label>
          <input
            type="checkbox"
            checked={loop}
            onChange={(e) => {
              player.stop();
              repeat(e.target.checked);
            }}
          />
          Повторять
        </label>
      </div>
      {rehearse && (
        <a
          className="ac-practice-link"
          href={linkFor(
            player.chapterId,
            player.chapterNumber,
            prefix + (offset + Math.min(index, tracks.length - 1) + 1),
          )}
          onClick={player.stop}
        >
          Повторить с табулатурой и записью ↗
        </a>
      )}
      <div className="ac-time">
        <i style={{ width: (here ? player.cursor.progress * 100 : 0) + '%' }} />
      </div>
    </div>
  );
}
