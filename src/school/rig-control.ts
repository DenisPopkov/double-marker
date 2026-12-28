import { useEffect, useRef, useState } from 'react';
import type { Side } from '../music/rig';
import { RigPlayer, type Pair, type RigPlan } from '../music/rig-player';

export function useRig(plan: RigPlan, side: Side, blind: boolean) {
  const [volume, level] = useState(55),
    [loop, repeat] = useState(true),
    [match, equalize] = useState(true);
  const [playing, mark] = useState(false),
    [busy, wait] = useState(false),
    [error, fail] = useState('');
  const [pair, setPair] = useState<Pair>();
  const [heard, listen] = useState({ A: false, B: false });
  const [time, clock] = useState(0);
  const player = useRef<RigPlayer | null>(null);
  const active = useRef(false),
    generation = useRef(0);
  const matched = blind || match;
  const currentMix = { volume, loop, side, match: matched };
  const latest = useRef(currentMix);
  latest.current = currentMix;
  const ensure = () => {
    return (player.current ??= new RigPlayer(() => {
      if (!active.current) return;
      active.current = false;
      generation.current++;
      mark(false);
      wait(false);
      clock(0);
    }));
  };
  function pause(reset = false) {
    const audio = player.current;
    active.current = false;
    generation.current++;
    clock(reset ? 0 : (audio?.position() ?? 0));
    audio?.stop();
    wait(false);
    mark(false);
  }
  function reset() {
    pause(true);
    listen({ A: false, B: false });
    setPair(undefined);
    fail('');
  }
  async function start(offset: number, edit = false) {
    const serial = ++generation.current;
    active.current = true;
    wait(true);
    fail('');
    const audio = ensure();
    audio.update(latest.current);
    try {
      const next = await audio.prepare(plan);
      if (serial !== generation.current || !active.current) return;
      const position = edit ? audio.position() : offset;
      audio.update(latest.current);
      audio.start(next, position >= next.duration ? 0 : position);
      mark(true);
      setPair(next);
      wait(false);
    } catch (e) {
      if (serial !== generation.current) return;
      pause(true);
      fail(
        e instanceof TypeError
          ? 'Проверьте соединение или выберите локальный файл.'
          : e instanceof Error
            ? e.message
            : 'Не удалось включить звук.',
      );
    }
  }
  function seek(value: number) {
    if (playing && pair) player.current?.start(pair, value);
    clock(value);
  }
  function restart() {
    if (playing && pair) seek(0);
    else void start(0);
  }
  function toggle() {
    if (active.current) pause();
    else void start(time);
  }
  useEffect(() => {
    player.current?.update(currentMix);
  }, [volume, loop, side, matched]);
  useEffect(() => {
    if (!active.current) {
      setPair(undefined);
      clock(0);
      return;
    }
    generation.current++;
    wait(true);
    const timer = window.setTimeout(() => {
      if (active.current) void start(0, true);
    }, 170);
    return () => clearTimeout(timer);
  }, [plan]);
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => clock(player.current?.position() ?? 0), 75);
    return () => clearInterval(timer);
  }, [playing]);
  useEffect(() => {
    if (!playing || busy || !volume || !pair || pair[side].level.rms < 1e-6) return;
    const timer = window.setTimeout(() => listen((old) => ({ ...old, [side]: true })), 180);
    return () => clearTimeout(timer);
  }, [side, playing, busy, !!volume, pair]);
  useEffect(() => {
    const release = () => {
      if (!player.current) return;
      generation.current++;
      active.current = false;
      player.current.dispose();
      player.current = null;
    };
    const hide = () => {
      release();
      reset();
    };
    window.addEventListener('pagehide', hide);
    return () => {
      release();
      window.removeEventListener('pagehide', hide);
    };
  }, []);
  return {
    volume,
    level,
    loop,
    repeat,
    match: matched,
    equalize,
    playing,
    busy,
    time,
    heard,
    pair,
    error,
    toggle,
    restart,
    seek,
    reset,
    load: (file: File, ir: boolean) => ensure().importFile(file, ir),
    forget: () => {
      player.current?.forget();
      reset();
    },
  };
}
export type Player = ReturnType<typeof useRig>;
