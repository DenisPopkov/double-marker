import { useEffect, useRef, useState } from 'react';
import { siteUrl } from '../../lib/host';
import { mp3For, time, type Word } from './model';

export function Voice({
  id,
  name,
  voice,
  before,
}: {
  id: string;
  name: string;
  voice?: Word['voice'];
  before?: () => void;
}) {
  const ref = useRef<HTMLAudioElement>(null);
  const [state, set] = useState<'idle' | 'busy' | 'speaking' | 'error'>('idle');
  const [seconds, clock] = useState(0);
  const [speed, rate] = useState(1);
  const generation = useRef(0);
  const total = voice ? voice.ms / 1000 : 0;
  const active = state === 'speaking';
  useEffect(() => {
    const current = ref.current!;
    function stop() {
      generation.current++;
      current.pause();
      set('idle');
    }
    const interrupt = (e: Event) => {
      if ((e as CustomEvent).detail !== current) stop();
    };
    window.addEventListener('pagehide', stop);
    window.addEventListener('dm:practice-sound', interrupt);
    return () => {
      window.removeEventListener('pagehide', stop);
      window.removeEventListener('dm:practice-sound', interrupt);
      generation.current++;
      current.pause();
      current.removeAttribute('src');
      current.load();
    };
  }, []);
  async function toggle() {
    const audio = ref.current!;
    const key = ++generation.current;
    if (active || state === 'busy') {
      audio.pause();
      set('idle');
      return;
    }
    set('busy');
    before?.();
    window.dispatchEvent(new CustomEvent('dm:practice-sound', { detail: audio }));
    try {
      if (!audio.src || audio.error) audio.src = siteUrl(mp3For(id));
      audio.playbackRate = speed;
      if (audio.ended) audio.currentTime = 0;
      await audio.play();
      if (key === generation.current) set(audio.paused ? 'idle' : 'speaking');
    } catch {
      if (key === generation.current) set('error');
    }
  }
  const title = active
    ? 'Пауза'
    : state === 'busy'
      ? 'Отменить загрузку'
      : state === 'error'
        ? 'Повторить'
        : seconds
          ? 'Продолжить'
          : 'Слушать определение';
  return (
    <div className={voice ? 'gl-voice' : 'dm-hint-speech'} data-speech={id}>
      <audio
        ref={ref}
        preload="none"
        onPause={() => set((prev) => (prev === 'speaking' ? 'idle' : prev))}
        onTimeUpdate={(e) => clock(e.currentTarget.ended ? 0 : e.currentTarget.currentTime)}
        onEnded={() => {
          set('idle');
          clock(0);
        }}
        onError={() => {
          if (ref.current?.getAttribute('src')) set('error');
        }}
      />
      <button type="button" aria-label={title + ' · ' + name} aria-pressed={active} onClick={toggle}>
        <span aria-hidden="true">{active ? 'Ⅱ' : state === 'busy' ? '×' : '▶'}</span>
        {title}
      </button>
      {voice && (
        <>
          <span className="gl-signal" aria-hidden="true">
            {[...voice.peaks].map((p, i) => (
              <i
                key={i}
                className={(seconds / total) * 48 > i ? 'played' : ''}
                style={{ height: Math.max(7, (Number.parseInt(p, 36) / 35) * 100) + '%' }}
              />
            ))}
          </span>
          <span className="gl-clock">
            {time(seconds)} / {time(Math.ceil(total))}
          </span>
          <label>
            Темп речи
            <select
              value={speed}
              onChange={(e) => {
                const v = Number(e.target.value);
                rate(v);
                ref.current!.playbackRate = v;
              }}
            >
              {[0.75, 1, 1.25, 1.5].map((n) => (
                <option key={n} value={n}>
                  {String(n).replace('.', ',')}×
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      {state === 'error' && (
        <span role="alert">
          Запись не загрузилась.{' '}
          <a href={mp3For(id)} download>
            Скачать MP3
          </a>
        </span>
      )}
    </div>
  );
}
