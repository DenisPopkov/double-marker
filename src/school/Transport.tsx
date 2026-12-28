import type { CSSProperties } from 'react';
import type { Side } from '../music/rig';
import { sides } from '../music/rig-player';
import { compare, toDb } from '../music/rig-signal';
import type { Player } from './rig-control';
export const modes = { lab: 'Собрать звук', blind: 'Сравнить вслепую', quiz: 'Угадай эффект' };
export type Mode = keyof typeof modes;
export const other = (side: Side) => (side === 'A' ? 'B' : 'A');
export const num = (n: number) => n.toLocaleString('ru-RU', { maximumFractionDigits: 1 });
export const seconds = (n: number) => num(Math.max(0, n)) + ' с';
const markDb = (n: number) => (n <= 0 ? '−∞' : (n > 1 ? '+' : '') + num(toDb(n)) + ' дБ');
export const variable = (k: string, v: string) => ({ ['--rig-' + k]: v }) as CSSProperties;
export function Transport({
  mode,
  player: p,
  blocked,
  side,
  pick,
  flipped,
}: {
  mode: Mode;
  player: Player;
  blocked: string;
  side: Side;
  pick: (side: Side) => void;
  flipped: boolean;
}) {
  const blind = mode === 'blind',
    quiz = mode === 'quiz',
    duration = p.pair?.duration ?? 0;
  const capture = p.pair?.[side];
  const relative = p.pair ? compare(p.pair.A.level, p.pair.B.level, p.match) : undefined;
  const active = blind && flipped ? other(side) : side;
  const options = blind ? ['X', 'Y'] : quiz ? ['Вход', 'Эффект'] : ['A', 'B'];
  const played = duration ? Math.min(100, (100 * p.time) / duration) : 0;
  const bars = blind || quiz ? undefined : capture?.peaks;
  return (
    <section className="rig-transport" aria-label="Прослушивание">
      <div className="wrap">
        <div className="rig-deck">
          <button
            type="button"
            className="rig-play"
            disabled={!!blocked}
            onClick={p.toggle}
            aria-label={p.playing ? 'Пауза' : p.busy ? 'Отменить обработку' : 'Слушать'}
            title={p.playing ? 'Пауза' : 'Слушать'}
          >
            {p.playing || p.busy ? (
              <svg viewBox="0 0 24 24" width="22" aria-hidden="true" fill="currentColor">
                <path d="M5 3h5v18H5zM14 3h5v18h-5z" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" width="24" aria-hidden="true" fill="currentColor">
                <path d="M6 3v18l15-9z" />
              </svg>
            )}
          </button>
          <button
            type="button"
            className="rig-rewind"
            onClick={p.restart}
            title="Сначала"
            aria-label="Сначала"
            disabled={p.busy || !!blocked}
          >
            <svg viewBox="0 0 24 24" width="19" fill="currentColor" aria-hidden="true">
              <path d="M3 4h2.5v16H3zM20 4L7 12l13 8z" />
            </svg>
          </button>
          <div className="rig-ab" role="group" aria-label="Выберите, что слушать">
            {sides.map((s, i) => (
              <button
                type="button"
                key={s}
                aria-pressed={active === s}
                onClick={() => pick(blind && flipped ? other(s) : s)}
              >
                {options[i]}
              </button>
            ))}
          </div>
          <div className="rig-track" style={variable('played', played + '%')}>
            <div className="rig-wave" aria-hidden="true">
              {bars && (
                <svg viewBox={'0 0 ' + bars.length + ' 100'} preserveAspectRatio="none">
                  <path
                    d={bars.map((v, i) => 'M' + i + ' ' + (50 - v * 50) + 'v' + v * 100).join(' ')}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth=".74"
                  />
                </svg>
              )}
              <i />
            </div>
            <input
              type="range"
              min="0"
              step=".01"
              max={duration || 1}
              value={duration ? Math.min(duration, p.time) : 0}
              aria-label="Место воспроизведения"
              aria-valuetext={seconds(p.time)}
              disabled={!duration}
              onChange={(e) => p.seek(Number(e.currentTarget.value))}
            />
          </div>
          <span className="rig-time">
            {p.busy ? 'Обработка…' : duration ? num(p.time) + ' / ' + seconds(duration) : 'Готово'}
          </span>
          <button
            type="button"
            className="rig-loop"
            disabled={!!blocked}
            aria-label="Повторять по кругу"
            title="Повторять по кругу"
            aria-pressed={p.loop}
            onClick={() => p.repeat(!p.loop)}
          >
            <svg
              viewBox="0 0 24 24"
              width="23"
              stroke="currentColor"
              fill="none"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 10V9a4 4 0 0 1 4-4h12l-3-3m3 3-3 3m5 6v1a4 4 0 0 1-4 4H5l3 3m-3-3 3-3" />
            </svg>
          </button>
          <label className="rig-volume">
            Громкость{' '}
            <input
              type="range"
              min={0}
              max={100}
              value={p.volume}
              disabled={!!blocked}
              aria-valuetext={p.volume + ' %'}
              onChange={(e) => p.level(Number(e.currentTarget.value))}
            />
          </label>
        </div>
        {blocked && (
          <div className="rig-level" role="status">
            <span>
              {blocked === 'input'
                ? 'Живой вход · управление уровнем в разделе «Гитара вживую»'
                : 'Идёт сборка кабелей. Завершите соединение или нажмите «Отменить сборку».'}
            </span>
          </div>
        )}
        {mode === 'lab' && !blocked && (
          <div className="rig-level">
            <label>
              <input type="checkbox" checked={p.match} onChange={(e) => p.equalize(e.currentTarget.checked)} />{' '}
              Выровнять громкость
            </label>
            <span>
              {relative && p.pair && p.match
                ? relative.equal
                  ? 'Поправка RMS · A ' + markDb(relative.A) + ' · B ' + markDb(relative.B)
                  : 'В одном канале тишина. Проверьте Gain и Master.'
                : p.match
                  ? 'Сравнение по среднему уровню RMS'
                  : 'Общий запас до пика · слышно разницу уровней'}
            </span>
          </div>
        )}
        {p.error && (
          <p className="rig-error" role="alert">
            {p.error}
          </p>
        )}
      </div>
    </section>
  );
}
