import { useEffect, useRef, useState } from 'react';
import type { Shot } from './scenes';
import { commonSpan } from './timeline';

const time = (t: number) => t.toFixed(2).replace('.', ',') + ' с';
type Source = { file?: File; url: string; error?: boolean; length: number; zero: number; mirror: boolean };
function Compare({ shot }: { shot: Shot }) {
  const sample: Source = { url: shot.src, length: 0, zero: 0, mirror: false };
  const blank: Source = { url: '', length: 0, zero: 0, mirror: false };
  const [sources, set] = useState([sample, blank]);
  const [running, play] = useState(false);
  const [speed, rate] = useState(0.5);
  const [elapsed, at] = useState(0);
  const [failure, warn] = useState(false);
  const elements = useRef<(HTMLVideoElement | null)[]>([]);
  const files = useRef(['', '']);
  const selectors = useRef<(HTMLInputElement | null)[]>([]);
  const sequence = useRef(0);
  const { start, end } = commonSpan(
    sources.map((s) => s.length),
    sources.map((s) => s.zero),
  );
  const ok = sources.every((s) => !s.error && s.length > 0);
  function halt() {
    sequence.current++;
    play(false);
    elements.current.forEach((v) => v?.pause());
  }
  function patch(i: number, data: Partial<Source>) {
    set((v) => v.map((s, n) => (n === i ? { ...s, ...data } : s)));
  }
  function replace(i: number, file?: File) {
    halt();
    warn(false);
    at(0);
    if (!file && selectors.current[i]) selectors.current[i]!.value = '';
    if (files.current[i]) URL.revokeObjectURL(files.current[i]);
    const url = (files.current[i] = file ? URL.createObjectURL(file) : '');
    patch(
      i,
      file ? { ...blank, file, url, error: false } : { ...(i ? blank : sample), file: undefined, error: false },
    );
    const other = elements.current[1 - i];
    if (other && other.readyState >= 1) other.currentTime = sources[1 - i].zero;
  }
  function move(n: number) {
    halt();
    warn(false);
    const t = Math.max(start, Math.min(end, n));
    at(t);
    elements.current.forEach((v, i) => {
      if (v && v.readyState >= 1) v.currentTime = sources[i].zero + t;
    });
  }
  function align(i: number, n: number) {
    halt();
    warn(false);
    at(0);
    const t = Math.max(0, Math.min(n, sources[i].length - 0.01));
    patch(i, { zero: t });
    elements.current.forEach((v, j) => {
      if (v && v.readyState >= 1) v.currentTime = i === j ? t : sources[j].zero;
    });
  }
  function together() {
    if (running) {
      halt();
      return;
    }
    const videos = elements.current;
    if (!ok || !videos[0] || !videos[1]) return;
    window.dispatchEvent(new CustomEvent('dm:footage', { detail: videos }));
    const t = elapsed >= end - 0.03 ? start : elapsed;
    move(t);
    const id = sequence.current;
    play(true);
    const orders = videos.map((v) => {
      v!.playbackRate = speed;
      return v!.play();
    });
    Promise.all(orders).catch(() => {
      if (sequence.current === id) {
        halt();
        warn(true);
      }
    });
  }
  useEffect(() => {
    if (!running) return;
    const [v, w] = elements.current;
    if (!v || !w) return;
    let id = 0;
    const tick = () => {
      const t = v.currentTime - sources[0].zero;
      if (v.ended || w.ended || t >= end - 0.006) {
        move(end);
        return;
      }
      if (!v.seeking && !w.seeking && v.readyState >= 2 && w.readyState >= 2) {
        if (Math.abs(w.currentTime - sources[1].zero - t) > 0.065)
          w.currentTime = Math.max(0, sources[1].zero + t);
        at(Math.max(start, Math.min(t, end)));
      }
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [sources, running, start, end]);
  useEffect(() => {
    const respond = (e: Event) => {
      if ((e as CustomEvent).detail !== elements.current) halt();
    };
    const hide = () => {
      if (document.hidden) halt();
    };
    const urls = files.current,
      videos = elements.current;
    window.addEventListener('dm:footage', respond);
    window.addEventListener('pagehide', halt);
    document.addEventListener('visibilitychange', hide);
    return () => {
      sequence.current++;
      videos.forEach((v) => v?.pause());
      urls.forEach((url) => {
        if (url) URL.revokeObjectURL(url);
      });
      window.removeEventListener('dm:footage', respond);
      window.removeEventListener('pagehide', halt);
      document.removeEventListener('visibilitychange', hide);
    };
  }, []);
  return (
    <div className="hv-private">
      <p>
        Сравните свою игру с образцом или откройте две съёмки одного дубля. Поставьте обе метки на первое
        касание струны и запустите просмотр. Для точной сверки остановите видео и двигайте общий ползунок.
      </p>
      <p>
        Записи открываются без звука на вашем устройстве. Сайт их не отправляет и не сохраняет. При закрытии
        панели или смене ракурса файлы нужно будет выбрать снова.
      </p>
      <div className="hv-takes">
        {sources.map((s, i) => (
          <div key={i} className="hv-take">
            <label>
              {i ? 'Вторая запись' : 'Первая запись · ' + (s.file ? 'ваше видео' : 'образец')}
              <input
                ref={(v) => {
                  selectors.current[i] = v;
                }}
                type="file"
                accept="video/*"
                aria-label={i ? 'Открыть вторую запись' : 'Заменить образец своим видео'}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) replace(i, f);
                }}
              />
            </label>
            {s.file && (
              <p>
                <button type="button" onClick={() => replace(i)}>
                  {i ? 'Убрать файл' : 'Вернуть образец'}
                </button>
              </p>
            )}
            <div className="hv-clipbox">
              {s.url && !s.error ? (
                <video
                  ref={(v) => {
                    elements.current[i] = v;
                  }}
                  key={s.url}
                  src={s.url}
                  preload="auto"
                  playsInline
                  muted
                  className={s.file ? (s.mirror ? 'hv-flip' : '') : 'hv-example'}
                  aria-label={s.file ? 'Личная запись ' + (i + 1) : 'Пример · ' + shot.description}
                  onLoadedMetadata={(e) => {
                    const v = e.currentTarget;
                    if (Number.isFinite(v.duration) && v.duration > 0.03) {
                      patch(i, { length: v.duration });
                      v.currentTime = 0.001;
                    } else patch(i, { error: true });
                  }}
                  onError={() => {
                    halt();
                    patch(i, { error: true, length: 0 });
                  }}
                  onEnded={() => {
                    if (running) move(end);
                  }}
                />
              ) : s.error ? (
                <p role="alert">Браузер не прочитал видео. Попробуйте MP4 с кодеком H.264.</p>
              ) : (
                <p>Здесь появится ваша запись</p>
              )}
            </div>
            <label>
              Метка {i + 1} · {time(s.zero)}
              <input
                type="range"
                min={0}
                max={Math.max(0, s.length - 0.01)}
                step=".01"
                value={s.zero}
                disabled={!s.length}
                aria-valuetext={time(s.zero)}
                onChange={(e) => align(i, e.target.valueAsNumber)}
              />
            </label>
            <div className="hv-utils">
              <button
                type="button"
                aria-label={'−0,04 с · метка ' + (i + 1) + ' раньше'}
                disabled={s.zero <= 0}
                onClick={() => align(i, s.zero - 0.04)}
              >
                −0,04 с
              </button>
              <button
                type="button"
                aria-label={'+0,04 с · метка ' + (i + 1) + ' позже'}
                disabled={s.zero >= s.length - 0.01}
                onClick={() => align(i, s.zero + 0.04)}
              >
                +0,04 с
              </button>
              {s.file && (
                <button type="button" aria-pressed={s.mirror} onClick={() => patch(i, { mirror: !s.mirror })}>
                  Отразить
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
      {ok && (
        <>
          <label>
            От меток · {time(elapsed)}
            <input
              type="range"
              min={start}
              max={end}
              step="any"
              value={elapsed}
              aria-valuetext={time(elapsed)}
              onInput={(e) => move(e.currentTarget.valueAsNumber)}
            />
          </label>
          <div className="hv-utils">
            <button className="hv-main" type="button" onClick={together}>
              {running ? 'Пауза в обеих записях' : 'Смотреть вместе'}
            </button>
            <button type="button" onClick={() => move(0)}>
              К меткам
            </button>
            <button type="button" onClick={() => move(start)}>
              К началу
            </button>
            <label>
              Скорость{' '}
              <select
                value={speed}
                onChange={(e) => {
                  halt();
                  rate(Number(e.target.value));
                }}
              >
                <option value={0.25}>0,25×</option>
                <option value={0.5}>0,5×</option>
                <option value={1}>1×</option>
              </select>
            </label>
          </div>
          {failure && <p role="alert">Не удалось запустить оба видео. Используйте общий ползунок.</p>}
        </>
      )}
    </div>
  );
}

export function LocalTakes({ shot }: { shot: Shot }) {
  const [open, expand] = useState(false);
  return (
    <details id="my-takes" className="hv-compare" open={open} onToggle={(e) => expand(e.currentTarget.open)}>
      <summary>Сравнить со своей записью или открыть две камеры</summary>
      {open && <Compare shot={shot} />}
    </details>
  );
}
