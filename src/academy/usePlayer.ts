import { studyFetch } from '../lib/host';
import { useEffect, useRef, useState } from 'react';
import { duetGain, type Chapter } from './model';

type Cursor = { key: string; event: number; progress: number; waiting?: boolean };
const idle = { key: '', event: -1, progress: 0 };
type Options = { tempo?: number; click?: boolean; loop?: boolean };
export type Player = ReturnType<typeof usePlayer>;

// Stems start at the same audio time. Switching one on/off doesn't restart the other.
export function usePlayer(chapter: Chapter) {
  const [timbre, setTimbre] = useState<'model' | 'electric' | 'nylon'>(() => {
    try {
      const selected = localStorage.getItem('dm.timbre');
      return selected === 'electric' || selected === 'nylon' ? selected : 'model';
    } catch {
      return 'model';
    }
  });
  function tone(next: typeof timbre) {
    stop();
    setTimbre(next);
    try {
      localStorage.setItem('dm.timbre', next);
    } catch {
      /* Optional preference */
    }
  }
  const [cursor, setCursor] = useState<Cursor>(idle);
  const [error, setError] = useState('');
  const [muted, setMuted] = useState([false, false]);
  const mix = useRef([false, false]);
  const current = useRef<AbortController | null>(null);
  const context = useRef<AudioContext | null>(null);
  const sources = useRef<AudioBufferSourceNode[]>([]);
  const gains = useRef<GainNode[]>([]);
  const frame = useRef(0);
  function stop() {
    current.current?.abort();
    current.current = null;
    cancelAnimationFrame(frame.current);
    for (const node of sources.current) {
      node.onended = null;
      node.stop();
      node.disconnect();
    }
    for (const node of gains.current) node.disconnect();
    sources.current = [];
    gains.current = [];
    setCursor(idle);
  }
  function toggle(part: number) {
    const flags = [...mix.current];
    flags[part] = !flags[part];
    if (flags.every(Boolean)) flags[1 - part] = false;
    mix.current = flags;
    setMuted(flags);
    if (gains.current.length === 2)
      gains.current.forEach((g, i) =>
        g.gain.setTargetAtTime(flags[i] ? 0 : duetGain, g.context.currentTime, 0.008),
      );
  }
  async function play(key: string, options: Options = {}) {
    stop();
    setError('');
    if (key === cursor.key) return;
    window.dispatchEvent(new Event('dm:practice-sound'));
    const signal = new AbortController();
    current.current = signal;
    const url = '/api/editions/' + chapter.id + '/chapters/' + chapter.index + '/audio/' + key + '.wav';
    const sound = key.startsWith('lab')
      ? chapter.unit.lab?.audio[Number(key.slice(3)) - 1]
      : key.startsWith('b')
        ? chapter.unit.sheets.flatMap((s) => s.audio)[Number(key.slice(1)) - 1]
        : chapter.unit.audio[Number(key) - 1];
    const lane = sound?.duet ? ['first', 'second'] : ['both'];
    const durations = sound?.durations ?? [];
    setCursor({ ...idle, key, waiting: true });
    try {
      const ctx = (context.current ??= new AudioContext());
      if (ctx.state !== 'running') await ctx.resume();
      const buffers = await Promise.all(
        lane.map(async (part, i) => {
          const query = new URLSearchParams({ part });
          if (timbre !== 'model') query.set('timbre', timbre);
          if (options.tempo) query.set('tempo', String(options.tempo));
          if (options.click && i === 0) query.set('click', '1');
          const res = await studyFetch(url + '?' + query, {
            signal: signal.signal,
            cache: 'no-store',
            credentials: 'omit',
            mode: 'same-origin',
          });
          if (!res.ok) throw Error(String(res.status));
          return ctx.decodeAudioData(await res.arrayBuffer());
        }),
      );
      if (signal.signal.aborted) return;
      const origin = ctx.currentTime + 0.035;
      const duration = buffers[0].duration;
      const total = durations.reduce((a, b) => a + b, 0);
      buffers.forEach((buf, i) => {
        const source = ctx.createBufferSource(),
          gain = ctx.createGain();
        source.buffer = buf;
        source.loop = !!options.loop;
        gain.gain.value = lane.length === 2 ? (mix.current[i] ? 0 : duetGain) : 1;
        source.connect(gain).connect(ctx.destination);
        if (!i)
          source.onended = () => {
            if (!signal.signal.aborted) stop();
          };
        sources.current.push(source);
        gains.current.push(gain);
        source.start(origin);
      });
      let last = -1;
      function update() {
        if (signal.signal.aborted) return;
        const elapsed = Math.max(0, ctx.currentTime - origin);
        const progress = options.loop ? (elapsed / duration) % 1 : Math.min(1, elapsed / duration);
        if (last !== Math.floor(progress * 100)) {
          let time = 0;
          const event = durations.findIndex((d) => (time += d) > progress * total);
          setCursor({ key, event, progress });
          last = Math.floor(progress * 100);
        }
        frame.current = requestAnimationFrame(update);
      }
      update();
    } catch {
      if (signal.signal.aborted) return;
      stop();
      setError('Не удалось воспроизвести звук. Проверьте соединение и повторите.');
    }
  }
  useEffect(() => {
    const leave = () => {
      if (document.hidden) stop();
    };
    window.addEventListener('dm:narration', stop);
    document.addEventListener('visibilitychange', leave);
    return () => {
      window.removeEventListener('dm:narration', stop);
      document.removeEventListener('visibilitychange', leave);
      stop();
      if (context.current) void context.current.close();
      context.current = null;
    };
  }, []);
  return {
    play,
    stop,
    toggle,
    muted,
    cursor,
    error,
    timbre,
    tone,
    chapterId: chapter.id,
    chapterNumber: chapter.index,
  };
}
