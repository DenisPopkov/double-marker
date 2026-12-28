import { useEffect, useRef, useState } from 'react';
import { harmonyPlayer, score, type Pattern } from './playback';
import type { Progression } from './model';

type Position = { kind: 'all' | 'one'; loading: boolean; bar: number; beat: number };
export function useTransport() {
  const player = useRef<ReturnType<typeof harmonyPlayer> | null>(null);
  const request = useRef(0);
  const [position, set] = useState<Position | null>(null);
  const [error, warn] = useState('');
  const [volume, changeVolume] = useState(72);
  const [pattern, setPattern] = useState<Pattern>('strum');
  const [click, setClick] = useState(false);
  const [loop, setLoop] = useState(false);
  function stop() {
    request.current++;
    player.current?.stop();
    set(null);
    warn('');
  }
  useEffect(() => {
    const hidden = () => {
      if (document.hidden) stop();
    };
    window.addEventListener('pagehide', stop);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      window.removeEventListener('pagehide', stop);
      document.removeEventListener('visibilitychange', hidden);
      request.current++;
      player.current?.dispose();
      player.current = null;
    };
  }, []);
  function setVolume(value: number) {
    changeVolume(value);
    player.current?.setVolume(value / 100);
  }
  async function play(progression: Progression, index?: number) {
    stop();
    const id = request.current;
    const service = (player.current ??= harmonyPlayer());
    service.setVolume(volume / 100);
    const kind = index === undefined ? 'all' : 'one';
    const plan =
      index === undefined
        ? score(progression, pattern, click)
        : score({ ...progression, bars: [progression.bars[index]] }, 'strum', false);
    set({ kind, bar: index ?? 0, beat: 0, loading: true });
    try {
      await service.play(
        plan,
        kind === 'all' && loop,
        (bar, beat) => {
          if (id === request.current) set({ kind, bar: index ?? bar, beat, loading: false });
        },
        () => {
          if (id === request.current) set(null);
        },
      );
    } catch {
      if (id === request.current) {
        service.stop();
        set(null);
        warn('Не удалось включить звук. Разрешите его для сайта и повторите попытку.');
      }
    }
  }
  return {
    position,
    error,
    stop,
    play,
    volume,
    setVolume,
    pattern,
    setPattern,
    loop,
    setLoop,
    click,
    setClick,
  };
}
