import { useEffect, useRef, useState } from 'react';
import { siteUrl } from '../../lib/host';
import { Handed } from '../HandView';
import { license, type Shot } from './scenes';
import { clock, fps, limit, linkFor, mark, shown, whole, type Selection, type Frame } from './timeline';

function Credit({ shot }: { shot: Shot }) {
  return (
    <a href={shot.source} target="_blank" rel="noreferrer">
      {shot.credit} ↗
    </a>
  );
}
function Still({ still, release }: { still: Frame; release: () => void }) {
  const { shot, frame } = still;
  const [error, failed] = useState(false);
  return (
    <figure className="hv-still">
      <div className="hv-frame">
        <video
          src={shot.src}
          muted
          playsInline
          preload="auto"
          aria-label={'Закреплено. ' + shot.title + '. ' + shown(frame, shot.frames) + '. ' + shot.description}
          onError={() => failed(true)}
          onLoadedMetadata={(e) => {
            e.currentTarget.currentTime = (frame + 0.25) / fps;
          }}
        />
        {error && <p role="alert">Кадр не загрузился</p>}
      </div>
      <figcaption>
        <div>
          <b>Закреплено · {shot.title}</b>{' '}
          <span>
            № {frame + 1} · {clock(frame)}
          </span>
        </div>
        <button type="button" onClick={release}>
          Убрать кадр
        </button>
        <small>
          {shot.description} <Credit shot={shot} />
        </small>
      </figcaption>
    </figure>
  );
}
type Props = {
  value: Selection;
  ready: boolean;
  pin: (next?: Frame) => void;
  rate: number;
  changeRate: (n: number) => void;
};
export function Player({ value, ready, pin, rate, changeRate }: Props) {
  const { shot, frame: initial, still } = value;
  const film = useRef<HTMLVideoElement>(null);
  const [cut, range] = useState(() => whole(shot));
  const [loop, repeat] = useState(false);
  const [frame, setFrame] = useState(initial);
  const [playing, started] = useState(false);
  const [error, failed] = useState('');
  const [copied, copying] = useState('');
  const [loaded, metadata] = useState(false);
  const [cue, tell] = useState(-1);
  const [big, enlarge] = useState(false);
  const latest = useRef(initial);
  const change = (n: number) => {
    latest.current = n;
    setFrame(n);
  };
  function seek(n: number, at = -1) {
    const v = film.current;
    if (!v) return;
    v.pause();
    const f = limit(shot, n);
    change(f);
    if (v.readyState >= 1) v.currentTime = (f + 0.25) / fps;
    tell(at);
    copying('');
  }
  function start(v: HTMLVideoElement) {
    failed('');
    tell(-1);
    copying('');
    window.dispatchEvent(new CustomEvent('dm:footage', { detail: v }));
    v.playbackRate = rate;
    v.play().catch((e) => {
      if (e.name !== 'AbortError')
        failed('Видео не запустилось. Попробуйте другой ракурс или загрузите ролик ещё раз.');
    });
  }
  function toggle() {
    const v = film.current;
    if (!v) return;
    if (!v.paused) {
      v.pause();
      return;
    }
    if (latest.current >= cut.end || latest.current < cut.start) seek(cut.start);
    start(v);
  }
  useEffect(() => {
    const v = film.current!;
    const stop = () => v.pause();
    const respond = (e: Event) => {
      if ((e as CustomEvent).detail !== v) stop();
    };
    const hide = () => {
      if (document.hidden) stop();
    };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', stop);
    window.addEventListener('dm:footage', respond);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', stop);
      window.removeEventListener('dm:footage', respond);
    };
  }, []);
  useEffect(() => {
    if (!playing) return;
    const v = film.current!;
    let id = 0;
    const tick = () => {
      if (v.paused) return;
      const now = Math.floor(v.currentTime * fps + 0.00001);
      if (now > cut.end && !v.seeking) {
        if (loop) {
          v.currentTime = (cut.start + 0.25) / fps;
          change(cut.start);
        } else {
          v.pause();
          v.currentTime = (cut.end + 0.25) / fps;
          change(cut.end);
          return;
        }
      } else if (!v.seeking) change(limit(shot, now));
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [playing, shot, cut, loop]);
  useEffect(() => {
    copying('');
  }, [still]);
  const trimmed = cut.start !== 0 || cut.end !== shot.frames - 1;
  function bound(which: 'start' | 'end') {
    const next = mark(shot, cut, which, frame);
    range(next);
    repeat(true);
    seek(next[which]);
  }
  async function share() {
    seek(frame);
    const link = new URL(siteUrl(linkFor({ ...value, frame })), location.href).href;
    try {
      await navigator.clipboard.writeText(link);
      copying('ok');
    } catch {
      copying(link);
    }
  }
  return (
    <section className={'hv-player' + (big ? ' hv-big' : '')} aria-label="Просмотр движения">
      <div className={'hv-stage' + (still ? ' hv-pair' : '')}>
        <div className="hv-frame">
          <video
            ref={film}
            playsInline
            muted
            preload={ready ? 'auto' : 'none'}
            src={ready ? shot.src : undefined}
            poster={loaded ? undefined : shot.poster}
            aria-label={shot.title + ' · видео без звука'}
            aria-describedby="hv-scene"
            onLoadedMetadata={(e) => {
              const v = e.currentTarget;
              v.playbackRate = rate;
              v.currentTime = (latest.current + 0.25) / fps;
            }}
            onLoadedData={() => metadata(true)}
            onPlay={() => started(true)}
            onPause={() => started(false)}
            onEnded={(e) => {
              if (loop) {
                const v = e.currentTarget;
                v.currentTime = (cut.start + 0.25) / fps;
                change(cut.start);
                start(v);
              } else change(cut.end);
            }}
            onError={() => {
              if (ready) failed('Не удалось открыть видео. Проверьте подключение или выберите другой ракурс.');
            }}
          />
          <span className="hv-caption">
            {shot.title}
            <span className="dm-mirror"> · зеркально</span>
          </span>
          <button
            className="hv-overlay"
            data-open={playing || frame > 0 || !!still ? '' : undefined}
            type="button"
            onClick={toggle}
            disabled={!ready || !!error}
            aria-label={playing ? 'Остановить видео' : 'Смотреть видео'}
          >
            <span aria-hidden="true">{playing ? 'Ⅱ' : '▶'}</span>
          </button>
        </div>
        {still && <Still key={still.shot.id + ':' + still.frame} still={still} release={() => pin()} />}
      </div>
      {cue >= 0 && (
        <p className="hv-note" role="status">
          {shot.cues[cue].text}
        </p>
      )}
      {error && (
        <p role="alert">
          {error}{' '}
          <button
            type="button"
            onClick={() => {
              failed('');
              film.current?.load();
            }}
          >
            Загрузить снова
          </button>
        </p>
      )}
      <div className="hv-controls">
        <div className="hv-track">
          <span aria-hidden="true">
            № {frame + 1} / {shot.frames}
          </span>
          <div>
            <input
              type="range"
              min={0}
              max={shot.frames - 1}
              step={1}
              value={frame}
              aria-label="Кадр видео"
              aria-valuetext={shown(frame, shot.frames)}
              disabled={!ready}
              onPointerDown={() => film.current?.pause()}
              onChange={(e) => seek(e.target.valueAsNumber)}
            />
            {trimmed && (
              <i
                style={{
                  left: (cut.start / shot.frames) * 100 + '%',
                  right: ((shot.frames - 1 - cut.end) / shot.frames) * 100 + '%',
                }}
              />
            )}
          </div>
          <span>{clock(frame)}</span>
        </div>
        <div className="hv-buttons">
          <div role="group" aria-label="Воспроизведение">
            <button
              type="button"
              aria-label="−1 · предыдущий кадр"
              disabled={!frame}
              onClick={() => seek(frame - 1)}
            >
              −1
            </button>
            <button type="button" className="hv-play" onClick={toggle} disabled={!ready || !!error}>
              {playing ? 'Пауза' : 'Смотреть'}
            </button>
            <button
              type="button"
              aria-label="+1 · следующий кадр"
              disabled={frame >= shot.frames - 1}
              onClick={() => seek(frame + 1)}
            >
              +1
            </button>
          </div>
          <div role="group" aria-label="Скорость">
            {[0.25, 0.5, 1].map((n) => (
              <button
                type="button"
                key={n}
                aria-pressed={rate === n}
                onClick={() => {
                  if (film.current) film.current.playbackRate = n;
                  changeRate(n);
                }}
              >
                {String(n).replace('.', ',')}×
              </button>
            ))}
          </div>
          <button type="button" aria-pressed={loop} onClick={() => repeat(!loop)}>
            Повтор
          </button>
        </div>
        <div className="hv-edit">
          <button type="button" disabled={!loaded || frame > shot.frames - 5} onClick={() => bound('start')}>
            Начало · {cut.start + 1}
          </button>
          <button type="button" disabled={!loaded || frame < 4} onClick={() => bound('end')}>
            Конец · {cut.end + 1}
          </button>
          {trimmed && (
            <button
              type="button"
              onClick={() => {
                range(whole(shot));
                repeat(false);
                seek(0);
              }}
            >
              Весь ролик
            </button>
          )}
          <button
            type="button"
            className="hv-lock"
            disabled={!loaded || !!error}
            onClick={() => {
              seek(frame);
              pin({ shot, frame });
            }}
          >
            {still ? 'Заменить кадр' : 'Закрепить кадр'}
          </button>
        </div>
      </div>
      <div className="hv-utils">
        <Handed />
        <button type="button" className="hv-expand" aria-pressed={big} onClick={() => enlarge(!big)}>
          {big ? 'Свернуть' : 'Увеличить'}
        </button>
        <button type="button" onClick={share}>
          Ссылка на кадр
        </button>
      </div>
      <div role="status">
        {copied === 'ok'
          ? 'Ссылка скопирована'
          : copied && (
              <label>
                Скопируйте ссылку{' '}
                <input type="url" readOnly value={copied} onFocus={(e) => e.target.select()} />
              </label>
            )}
      </div>
      {still && (
        <p className="hv-hint">Кадр останется рядом при смене ракурса. У каждого дубля своя шкала времени.</p>
      )}
      <div className="hv-guide">
        <h3>Посмотрите по кадрам</h3>
        <p id="hv-scene">{shot.description}</p>
        {shot.cues.map((c, i) => (
          <button
            className="hv-cue"
            type="button"
            key={c.frame}
            aria-pressed={cue === i}
            onClick={() => {
              seek(c.frame, i);
              const frame = film.current?.closest('.hv-stage');
              if (frame && frame.getBoundingClientRect().top < 90)
                frame.scrollIntoView({ block: 'start', behavior: 'instant' });
            }}
          >
            <b>{clock(c.frame)}</b>
            <span>{c.text}</span>
          </button>
        ))}
      </div>
      <p className="hv-credit">
        Видео без звука · <Credit shot={shot} /> ·{' '}
        <a href={license} target="_blank" rel="noreferrer">
          Pexels License
        </a>
      </p>
    </section>
  );
}
