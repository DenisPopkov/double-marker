import { useCallback, useEffect, useRef, useState, useMemo } from 'react';
import { renderComparison, type Experiment } from '../music/string-physics';

export type Playback = 'a' | 'b' | 'pair' | 'solo';

/** Runs only after a button press. Each new request invalidates a pending
 * resume(), a running sound and any scheduled second tone. */
export function useStringAudio(a: Experiment, b: Experiment, harmonic: number) {
  const generate = useMemo(() => (rate: number, solo: number) => renderComparison(a, b, rate, solo), [a, b]);
  return useStringPlayer(generate, harmonic);
}
export function useStringPlayer(
  generate: (rate: number, solo: number) => ReturnType<typeof renderComparison>,
  harmonic = 0,
) {
  const context = useRef<AudioContext | undefined>(undefined);
  const active = useRef<AudioBufferSourceNode | undefined>(undefined);
  const version = useRef(0);
  const [playing, mark] = useState<Playback>();
  const [error, fail] = useState('');
  const [rate, setRate] = useState(44100);
  const stop = useCallback(() => {
    version.current++;
    const node = active.current;
    active.current = undefined;
    if (node) {
      node.onended = null;
      node.stop();
      node.disconnect();
    }
    mark(undefined);
  }, []);
  useEffect(() => {
    stop();
    fail('');
  }, [generate, harmonic, stop]);
  useEffect(() => {
    const hide = () => {
      if (document.hidden) stop();
    };
    window.addEventListener('pagehide', stop);
    document.addEventListener('visibilitychange', hide);
    return () => {
      window.removeEventListener('pagehide', stop);
      document.removeEventListener('visibilitychange', hide);
      stop();
      void context.current?.close().catch(() => {});
      context.current = undefined;
    };
  }, [stop]);
  async function play(kind: Playback) {
    stop();
    fail('');
    const request = version.current;
    try {
      const ctx = (context.current ??= new AudioContext());
      setRate(ctx.sampleRate);
      mark(kind);
      await ctx.resume();
      if (request !== version.current) return;
      const { a: first, b: second } = generate(ctx.sampleRate, kind === 'solo' ? harmonic : 0);
      const pair = kind === 'pair';
      const gap = Math.round(0.35 * ctx.sampleRate);
      const buffer = ctx.createBuffer(
        1,
        pair ? first.length + gap + second.length : first.length,
        ctx.sampleRate,
      );
      const data = buffer.getChannelData(0);
      data.set(kind === 'a' || pair ? first : second);
      if (pair) data.set(second, first.length + gap);
      if (!data.some((v) => v !== 0)) {
        mark(undefined);
        fail('У этой гармоники нет слышимого сигнала при текущих настройках.');
        return;
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.onended = () => {
        source.disconnect();
        if (request === version.current) {
          active.current = undefined;
          mark(undefined);
        }
      };
      active.current = source;
      source.start();
    } catch {
      if (request !== version.current) return;
      stop();
      fail('Звук сейчас недоступен. Проверьте разрешение браузера или продолжайте по графику.');
    }
  }
  return { play, stop, playing, error, rate };
}
