import { useEffect, useState } from 'react';
import { direction, type Result } from './analysis';
import { cents, STEP_SECONDS, WINDOW_SECONDS, type Frame } from './pitch';
import { decimal, detected, note, signed, target, type Settings, type Target } from './settings';
import { type PracticeAudio } from './use-practice-audio';

export function Icon({ name }: { name: 'mic' | 'file' | 'start' | 'stop' | 'pause' | 'clear' | 'speaker' }) {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {name === 'mic' ? (
        <>
          <rect x="9" y="2" width="6" height="13" rx="3" />
          <path d="M5 11a7 7 0 0 0 14 0M12 18v4M9 22h6" />
        </>
      ) : name === 'file' ? (
        <path d="M3 16v5h18v-5M12 3v13M7 8l5-5 5 5" />
      ) : name === 'start' ? (
        <path fill="currentColor" d="M6 4l13 8-13 8Z" />
      ) : name === 'pause' ? (
        <path strokeWidth="4" d="M8 5v14M16 5v14" />
      ) : name === 'stop' ? (
        <rect x="5" y="5" width="14" height="14" rx="1" fill="currentColor" />
      ) : name === 'clear' ? (
        <path d="M3 6h18M5 6l1 15h12l1-15M9 6V3h6v3M10 10v7M14 10v7" />
      ) : (
        <path d="M3 9h4l6-5v16l-6-5H3ZM16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12" />
      )}
    </svg>
  );
}

function ruler(error: number | null, tol: number) {
  return (
    <div className="tn-ruler" aria-hidden="true">
      <div className="tn-range" style={{ left: 50 - tol + '%', width: tol * 2 + '%' }} />
      <div className="tn-teeth">
        {Array.from({ length: 41 }, (_, i) => (
          <i key={i} className={i === 20 ? 'center' : i % 10 === 0 ? 'large' : i % 2 === 0 ? 'medium' : ''} />
        ))}
      </div>
      {error !== null && (
        <i className="tn-needle" style={{ left: Math.min(100, Math.max(0, 50 + error)) + '%' }} />
      )}
      <div className="tn-numbers">
        <span>−50</span>
        <span>−25</span>
        <span>0</span>
        <span>+25</span>
        <span>+50</span>
      </div>
    </div>
  );
}

function pathFor(frames: Frame[], t: Target, start: number, duration: number, min: number, max: number) {
  let line = '',
    active = false;
  let outside = false;
  for (const f of frames) {
    if (f.at < start || f.at > start + duration) continue;
    if (!f.pitch) {
      active = false;
      continue;
    }
    const off = cents(f.pitch.hz, t.hz);
    if (off > max || off < min) {
      active = false;
      outside = true;
      continue;
    }
    const x = (1000 * (f.at - start)) / duration;
    const y = (160 * (max - off)) / (max - min);
    line += (active ? ' L' : ' M') + x.toFixed(1) + ' ' + y.toFixed(1);
    active = true;
  }
  return { line, outside };
}

type PlotProps = { s: Settings; audio: PracticeAudio; t: Target; current: number; error: number | null };
function Trace({ s, audio, t, current, error }: PlotProps) {
  const live = audio.activity === 'live';
  const duration = live ? 6 : audio.duration || 4;
  const offset = live ? Math.max(0, audio.elapsed - duration) : 0;
  const bend = s.mode === 'bend';
  const min = bend ? -(s.interval * 100 + 50) : -50;
  const max = 50;
  const ticks = bend
    ? [max, 0, ...Array.from({ length: s.interval }, (_, i) => -(i + 1) * 100), min]
    : [max, 25, 0, -25, min];
  const y = (v: number) => ((max - v) / (max - min)) * 100;
  const x = Math.max(0, Math.min(100, ((current - offset) / duration) * 100));
  const { line, outside } = pathFor(audio.frames, t, offset, duration, min, max);
  const hasData = audio.frames.length > 0;
  const cursor = hasData && (live || audio.activity === 'replay' || audio.cursor > 0);
  return (
    <div
      className="tn-plot"
      role="img"
      aria-label={
        'Отклонение от ' +
        note(t.midi) +
        ' в центах. ' +
        (line
          ? 'Время от ' + decimal(offset) + ' до ' + decimal(offset + duration) + ' секунд.'
          : 'В выбранном диапазоне пока нет ноты.')
      }
    >
      <div className="tn-chart">
        <div
          className="tn-band"
          style={{ top: y(s.tolerance) + '%', height: y(-s.tolerance) - y(s.tolerance) + '%' }}
        />
        {ticks.map((v) => (
          <div
            key={v}
            className={'tn-xline ' + (v === 0 ? 'tn-center' : v === -s.interval * 100 && bend ? 'tn-base' : '')}
            style={{ top: y(v) + '%' }}
          >
            <span>{signed(v)}</span>
            {bend && (v === 0 || v === -s.interval * 100) && <b>{v === 0 ? note(t.midi) : note(t.start)}</b>}
          </div>
        ))}
        {!hasData && !live && <div className="tn-empty">Здесь появится линия высоты</div>}
        <svg viewBox="0 0 1000 160" preserveAspectRatio="none" aria-hidden="true">
          {line && (
            <path
              data-testid="pitch-trace"
              d={line}
              fill="none"
              vectorEffect="non-scaling-stroke"
              stroke="currentColor"
              strokeWidth="2.7"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}
        </svg>
        {cursor && (
          <i className="tn-cursor" style={{ left: x + '%' }}>
            {error !== null && error >= min && error <= max && <i style={{ top: y(error) + '%' }} />}
          </i>
        )}
        <div className="tn-times">
          <span>{decimal(offset)} с</span>
          <span>{outside ? 'Часть звука вне шкалы' : '±' + s.tolerance + ' ц.'}</span>
          <span>{decimal(offset + duration)} с</span>
        </div>
      </div>
    </div>
  );
}

const sourceName = { file: 'Файл', microphone: 'Ваш дубль', good: 'Демо · точно', mistake: 'Демо · ошибка' };
function sourceLabel(audio: PracticeAudio) {
  switch (audio.activity) {
    case 'asking':
      return 'Доступ к микрофону';
    case 'live':
      return 'Запись · ' + decimal(Math.floor(audio.elapsed)) + ' с';
    case 'decoding':
      return 'Читаю файл';
    case 'replay':
      return 'Воспроизведение';
    case 'goal':
      return 'Эталон';
    case 'start':
      return 'Старт бенда';
    default:
      return audio.take ? sourceName[audio.take.source] : 'Готов к работе';
  }
}
function Level({ peak }: { peak: number }) {
  const active = Math.min(10, Math.ceil(10 + (20 * Math.log10(Math.max(0.00001, peak))) / 6));
  return (
    <div
      className="tn-level"
      aria-label={peak > 0.998 ? 'Громкий сигнал' : peak > 0.003 ? 'Есть входной сигнал' : 'Тихо'}
      role="img"
    >
      {Array.from({ length: 10 }, (_, i) => (
        <i key={i} data-on={i < active} />
      ))}
    </div>
  );
}
function LiveMessage({ message }: { message: string }) {
  const [summary, setSummary] = useState('');
  useEffect(() => {
    const id = setTimeout(() => setSummary(message), 550);
    return () => clearTimeout(id);
  }, [message]);
  return (
    <span className="tn-visually" role="status">
      {summary}
    </span>
  );
}

export function Monitor({ s, audio, result }: { s: Settings; audio: PracticeAudio; result: Result | null }) {
  const live = audio.activity === 'live';
  const inspect = audio.activity === 'replay' || audio.cursor > 0;
  const replayFrame = Math.min(
    audio.frames.length - 1,
    Math.max(0, Math.round((audio.cursor - WINDOW_SECONDS * 0.5) / STEP_SECONDS)),
  );
  const current = live ? audio.frames.at(-1) : inspect ? audio.frames[replayFrame] : undefined;
  const hz = live || inspect ? current?.pitch?.hz : result?.hz;
  const goal = hz ? target(s, hz) : (result?.goal ?? target(s));
  const error = hz ? cents(hz, goal.hz) : null;
  const hit = error !== null && Math.abs(error) <= s.tolerance;
  const name = hz ? detected(hz, s) : note(goal.midi);
  const now = live ? (current?.at ?? 0) : audio.cursor;
  const describing = !live && !inspect && result?.hz !== undefined;
  const caption =
    error === null
      ? live
        ? current && current.peak > 0.01
          ? 'Одна нота'
          : 'Играйте'
        : audio.take
          ? 'Нет ноты'
          : 'Ожидание'
      : Math.abs(error) > 95 && s.mode !== 'bend'
        ? 'Вне шкалы'
        : direction(error, s.tolerance);
  return (
    <section className="tn-monitor" aria-label="Показания тюнера">
      <div className="tn-meta">
        <span data-live={live}>{sourceLabel(audio)}</span>
        {live ? <Level peak={current?.peak ?? 0} /> : <span>Центы · Гц</span>}
      </div>
      <div className="tn-reading" data-ok={hit}>
        <div>
          <strong data-testid="tuner-note">{name}</strong>
          <span>{decimal(hz ?? goal.hz, 2)} Гц</span>
        </div>
        <div>
          <strong data-testid="tuner-offset">
            {error === null ? '—' : signed(error, 1)}
            <small>{error !== null ? ' ц.' : ''}</small>
          </strong>
          <span>{caption}</span>
        </div>
      </div>
      {live && <LiveMessage message={hz ? name + ' · ' + caption : caption} />}
      {ruler(error, s.tolerance)}
      <div className="tn-subhead">
        <span>
          {s.mode === 'tuner' && s.auto ? 'Авто · ' : ''}№ {goal.string} · {note(goal.midi)} ·{' '}
          {decimal(goal.hz, 2)} Гц
        </span>
        <span>{describing ? (s.mode === 'bend' ? 'Вершина' : 'Медиана') : live ? 'Сейчас' : 'Цель'}</span>
      </div>
      <Trace s={s} audio={audio} t={goal} current={now} error={error} />
      {audio.take && (
        <div className="tn-transport">
          <button
            type="button"
            disabled={audio.busy || audio.duration < 0.04}
            onClick={() => (audio.activity === 'replay' ? audio.stop() : audio.replay())}
            aria-label={audio.activity === 'replay' ? 'Пауза' : 'Слушать запись'}
          >
            <Icon name={audio.activity === 'replay' ? 'pause' : 'start'} />
          </button>
          <input
            aria-label="Место в записи"
            type="range"
            step=".01"
            min="0"
            max={audio.duration}
            value={audio.cursor}
            disabled={audio.busy}
            aria-valuetext={decimal(audio.cursor) + ' секунды'}
            onChange={(ev) => {
              audio.stop();
              audio.seek(Number(ev.target.value));
            }}
          />
          <span>
            {decimal(audio.cursor)} / {decimal(audio.duration)} с
          </span>
          <button type="button" disabled={audio.busy} onClick={audio.reset} aria-label="Удалить запись">
            <Icon name="clear" />
          </button>
        </div>
      )}
    </section>
  );
}
