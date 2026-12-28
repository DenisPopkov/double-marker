import { useCallback, useEffect, useRef, useState } from 'react';
import { eventTime, outputTime, voiceBank, type Voice } from './sound';

type Job = {
  label: string;
  render: (rate: number, voice: Voice) => Float32Array;
  loop?: boolean;
  start?: () => void;
  frame?: (ms: number, duration: number) => void;
  finish?: () => void;
};

export function useAudio(volume: number) {
  const context = useRef<AudioContext | undefined>(undefined);
  const bank = useRef<Voice | undefined>(undefined);
  const active = useRef<{ source: AudioBufferSourceNode; gain: GainNode; begin: number } | undefined>(
    undefined,
  );
  const version = useRef(0),
    frame = useRef(0);
  const [playing, setPlaying] = useState('');
  const [fault, error] = useState('');
  const loudness = useRef(volume);
  useEffect(() => {
    loudness.current = volume;
    const ctx = context.current;
    if (ctx && active.current) active.current.gain.gain.setTargetAtTime(volume / 100, ctx.currentTime, 0.015);
  }, [volume]);
  const stop = useCallback(() => {
    version.current++;
    cancelAnimationFrame(frame.current);
    setPlaying('');
    const current = active.current;
    if (!current) return;
    active.current = undefined;
    const ctx = current.source.context;
    current.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.004);
    current.source.stop(ctx.currentTime + 0.022);
  }, []);
  useEffect(() => {
    const hide = () => {
      if (document.hidden) stop();
    };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', stop);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', stop);
      stop();
      void context.current?.close().catch(() => {});
      context.current = undefined;
    };
  }, [stop]);
  const elapsed = useCallback((timestamp?: number) => {
    const ctx = context.current,
      current = active.current;
    if (!ctx || !current) return -Infinity;
    const now = performance.now();
    const when = timestamp === undefined ? now : eventTime(timestamp, now, performance.timeOrigin);
    return (outputTime(ctx, when, now) - current.begin) * 1000;
  }, []);
  const play = useCallback(
    async (job: Job) => {
      stop();
      error('');
      const key = version.current;
      setPlaying(job.label);
      try {
        const ctx = (context.current ??= new AudioContext({ latencyHint: 'interactive' }));
        await ctx.resume();
        if (key !== version.current) return;
        const signal = job.render(ctx.sampleRate, (bank.current ??= voiceBank()));
        const buffer = ctx.createBuffer(1, signal.length, ctx.sampleRate);
        buffer.getChannelData(0).set(signal);
        const source = ctx.createBufferSource(),
          gain = ctx.createGain();
        source.buffer = buffer;
        source.loop = !!job.loop;
        source.onended = () => {
          source.disconnect();
          gain.disconnect();
        };
        gain.gain.value = loudness.current / 100;
        source.connect(gain);
        gain.connect(ctx.destination);
        const begin = ctx.currentTime + 0.085,
          duration = buffer.duration * 1000;
        source.start(begin);
        active.current = { source, gain, begin };
        job.start?.();
        // Clicks and exercises already live in a single audio buffer. Animation
        // follows that buffer and never schedules an audible event.
        const tick = () => {
          if (key !== version.current) return;
          const t = elapsed();
          if (!job.loop && t >= duration) {
            stop();
            job.finish?.();
            return;
          }
          if (t >= 0) job.frame?.(job.loop ? t % duration : t, duration);
          frame.current = requestAnimationFrame(tick);
        };
        frame.current = requestAnimationFrame(tick);
      } catch {
        if (key !== version.current) return;
        stop();
        error('Не удалось запустить звук. Проверьте вывод звука и разрешение браузера, затем повторите.');
      }
    },
    [elapsed, stop],
  );
  return { play, playing, stop, elapsed, fault };
}

export type Player = ReturnType<typeof useAudio>;
