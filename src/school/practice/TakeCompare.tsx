import { useRef, useEffect, useState } from 'react';
import { audioBuffer, measured, type Wave } from './recording';
import './takes.css';
export function TakeCompare({ a, b, disabled }: { a: Wave; b: Wave; disabled: boolean }) {
  const [playing, set] = useState(false),
    [side, select] = useState(0),
    [error, warn] = useState('');
  const audio = useRef<AudioContext | null>(null),
    pair = useRef<GainNode[]>([]);
  const stop = () => {
    if (audio.current) {
      void audio.current.close().catch(() => {});
      audio.current = null;
    }
    pair.current = [];
    set(false);
  };
  useEffect(() => {
    if (disabled) stop();
    const hide = () => {
      if (document.hidden) stop();
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', hide);
    };
  }, [a, b, disabled]);
  async function play(i: number) {
    select(i);
    warn('');
    if (audio.current && pair.current.length === 2) {
      pair.current.forEach((gain, j) =>
        gain.gain.setTargetAtTime(i === j ? 1 : 0, audio.current!.currentTime, 0.008),
      );
      return;
    }
    if (audio.current) return;
    document.querySelectorAll<HTMLAudioElement>('.tk-audio audio').forEach((el) => el.pause());
    try {
      const ctx = (audio.current = new AudioContext());
      await ctx.resume();
      if (audio.current !== ctx) return;
      const sources = [a, b].map((wave, j) => {
        const source = ctx.createBufferSource(),
          vol = ctx.createGain(),
          out = ctx.createGain();
        source.buffer = audioBuffer(ctx, wave);
        vol.gain.value = measured(wave).gain;
        out.gain.value = Number(i === j);
        source.connect(vol).connect(out).connect(ctx.destination);
        pair.current.push(out);
        return source;
      });
      const start = ctx.currentTime + 0.05,
        duration = Math.min(a.samples.length / a.rate, b.samples.length / b.rate);
      sources[0].onended = () => {
        if (audio.current === ctx) stop();
      };
      for (const node of sources) node.start(start, 0, duration);
      set(true);
    } catch {
      stop();
      warn('Браузер не запустил сравнение.');
    }
  }
  return (
    <div className="tk-compare">
      <p>
        Сравнить с общей точки старта. Громкость выровнена приблизительно. Переключайтесь, пока звучат обе
        записи.
      </p>
      <div className="tk-actions">
        {['А', 'Б'].map((s, i) => (
          <button
            type="button"
            key={s}
            aria-pressed={playing && i === side}
            disabled={disabled}
            onClick={() => void play(i)}
          >
            Слушать {s}
          </button>
        ))}
        {playing && (
          <button type="button" onClick={stop}>
            Остановить сравнение
          </button>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
    </div>
  );
}
