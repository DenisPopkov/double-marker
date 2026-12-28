import { useEffect, useRef, useState } from 'react';
import type { Player } from '../../academy/usePlayer';
import { audioBuffer } from './recording';
type Track<K> = { node: AudioBufferSourceNode; fader: GainNode; id: K };
export function useParts<K extends string>(
  channels: Record<K, Float32Array>,
  ids: readonly K[],
  rate: number,
  player?: Player,
  loop = false,
) {
  const end = channels[ids[0]].length / rate;
  const clock = useRef<AudioContext | null>(null),
    sources = useRef<Track<K>[]>([]);
  const token = useRef(0),
    frame = useRef(0);
  const [selected, set] = useState<readonly K[]>(ids);
  const audible = useRef<readonly K[]>(ids);
  const [pos, mark] = useState(0),
    [playing, on] = useState(false),
    [error, warn] = useState('');
  const silence = () => {
    token.current++;
    cancelAnimationFrame(frame.current);
    for (const { node, fader } of sources.current) {
      node.onended = null;
      node.stop();
      node.disconnect();
      fader.disconnect();
    }
    sources.current = [];
  };
  const stop = () => {
    silence();
    on(false);
  };
  useEffect(() => {
    const idle = (e: Event) => {
      if (e.target instanceof HTMLMediaElement || document.hidden) stop();
    };
    document.addEventListener('visibilitychange', idle);
    document.addEventListener('play', idle, true);
    return () => {
      silence();
      document.removeEventListener('visibilitychange', idle);
      document.removeEventListener('play', idle, true);
      void clock.current?.close();
      clock.current = null;
    };
  }, []);
  useEffect(() => {
    if (player?.cursor.key) stop();
  }, [player?.cursor.key]);
  const select = (next: readonly K[]) => {
    if (!next.length) return;
    audible.current = next;
    set(next);
    for (const { id, fader } of sources.current)
      fader.gain.setTargetAtTime(next.includes(id) ? 1 : 0, clock.current?.currentTime || 0, 0.008);
  };
  const play = async (start: number = pos) => {
    stop();
    warn('');
    player?.stop();
    on(true);
    const i = token.current;
    try {
      const ctx = (clock.current ??= new AudioContext());
      await ctx.resume();
      if (i !== token.current) return;
      for (const id of ids) {
        const node = ctx.createBufferSource(),
          fader = ctx.createGain();
        node.loop = loop;
        node.buffer = audioBuffer(ctx, { samples: channels[id], rate });
        fader.gain.value = audible.current.includes(id) ? 1 : 0;
        node.connect(fader);
        fader.connect(ctx.destination);
        sources.current.push({ node, fader, id });
      }
      const origin = ctx.currentTime + 0.024,
        offset = start >= end - 0.002 ? 0 : start;
      sources.current[0].node.onended = () => {
        if (token.current === i) {
          stop();
          mark(0);
        }
      };
      for (const { node } of sources.current) node.start(origin, offset);
      const tick = () => {
        if (i !== token.current) return;
        const at = offset + Math.max(0, ctx.currentTime - origin);
        mark(loop ? at % end : Math.min(end, at));
        frame.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      if (token.current === i) {
        stop();
        warn('Браузер не начал воспроизведение. Скачайте выбранные партии в WAV.');
      }
    }
  };
  function seek(t: number) {
    mark(t);
    if (playing && sources.current.length) void play(t);
  }
  return { selected, select, pos, seek, stop, playing, play, error };
}
