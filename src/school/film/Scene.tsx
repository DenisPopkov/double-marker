import { useEffect, useRef, useState } from 'react';
import type { Chart } from '../../score/model';
import type { Player } from '../../academy/usePlayer';
import { siteUrl } from '../../lib/host';
import { atFrame, fps, frames, rate, shots, stem, timecode, wave } from './signal';
import { harbour } from './harbour';
import './film.css';

const choices = ['Без музыки', 'Тема', 'Опора', 'Дуэт'];
export function Scene({ score, player }: { score: Chart; player: Player }) {
  const image = useRef<HTMLCanvasElement>(null);
  const [frame, move] = useState(0),
    [playing, run] = useState(false),
    [parts, channels] = useState(0),
    [failed, error] = useState(false);
  const source = useRef<AudioBufferSourceNode[]>([]),
    gains = useRef<GainNode[]>([]),
    clock = useRef<AudioContext | null>(null);
  const pointer = useRef(0),
    token = useRef(0),
    raf = useRef(0),
    audio = useRef<Float32Array[]>([]);
  function pcm(n: number) {
    return (audio.current[n] ??= stem(score, n));
  }
  function halt() {
    token.current++;
    cancelAnimationFrame(raf.current);
    for (const node of source.current) {
      node.stop();
      node.disconnect();
    }
    for (const gain of gains.current) gain.disconnect();
    source.current = [];
    gains.current = [];
  }
  function pause() {
    halt();
    run(false);
  }
  function go(n: number) {
    pause();
    const v = Math.max(0, Math.min(n, frames - 1));
    pointer.current = v;
    move(v);
  }
  function setTracks(n: number) {
    channels(n);
    gains.current.forEach((g, i) => g.gain.setTargetAtTime(n & (1 << i) ? 1 : 0, g.context.currentTime, 0.006));
  }
  async function start() {
    halt();
    player.stop();
    document.querySelectorAll<HTMLVideoElement>('.dm-film video').forEach((v) => v.pause());
    error(false);
    const k = token.current,
      offset = pointer.current === frames - 1 ? 0 : pointer.current;
    let now = () => performance.now() / 1000;
    let base = now();
    try {
      const ctx = (clock.current ??= new AudioContext());
      if (ctx.state !== 'running') await ctx.resume();
      if (k !== token.current) return;
      for (let i = 0; i < 2; i++) {
        const samples = pcm(i),
          node = ctx.createBufferSource(),
          gain = ctx.createGain();
        const buffer = ctx.createBuffer(1, samples.length, rate);
        buffer.getChannelData(0).set(samples);
        node.buffer = buffer;
        gain.gain.value = parts & (1 << i) ? 1 : 0;
        node.connect(gain).connect(ctx.destination);
        source.current.push(node);
        gains.current.push(gain);
      }
      now = () => ctx.currentTime;
      base = now() + 0.06;
      for (const node of source.current) node.start(base, offset / fps);
    } catch {
      if (k !== token.current) return;
      error(true);
      now = () => performance.now() / 1000;
      base = now();
      channels(0);
      for (const node of source.current) node.disconnect();
    }
    run(true);
    function tick() {
      if (k !== token.current) return;
      const pos = offset + Math.floor(Math.max(0, now() - base) * fps);
      if (pos >= frames) {
        go(frames - 1);
        return;
      }
      if (pointer.current !== pos) {
        pointer.current = pos;
        move(pos);
      }
      raf.current = requestAnimationFrame(tick);
    }
    tick();
  }
  useEffect(() => {
    const ctx = image.current?.getContext('2d');
    if (ctx) harbour(ctx, frame);
  }, [frame]);
  useEffect(() => {
    if (location.hash === '#signal') image.current?.closest('section')?.scrollIntoView({ block: 'start' });
    const stopForVideo = (e: Event) => {
      if (e.target instanceof HTMLVideoElement) pause();
    };
    const hidden = () => {
      if (document.hidden) pause();
    };
    document.addEventListener('play', stopForVideo, true);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      halt();
      void clock.current?.close();
      clock.current = null;
      document.removeEventListener('play', stopForVideo, true);
      document.removeEventListener('visibilitychange', hidden);
    };
  }, []);
  useEffect(() => {
    if (player.cursor.key) pause();
  }, [player.cursor.key]);
  function download(i: number) {
    const mix = i === 2 ? pcm(0).map((n, j) => n + pcm(1)[j]) : pcm(i);
    const a = document.createElement('a'),
      url = URL.createObjectURL(wave(mix));
    a.href = url;
    a.download = 'Signal-24fps-' + ['Theme', 'Bed', 'Mix'][i] + '.wav';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  return (
    <section id="signal" className="dm-signal" aria-label="Сцена для озвучивания">
      <div className="signal-head">
        <h3>{score.title}</h3>
        <span>24 кадра/с · 80 уд/мин · 4/4</span>
      </div>
      <div className="signal-split">
        <div>
          <canvas width="960" height="540" ref={image} role="img" aria-label={atFrame(frame)} />
          <div className="signal-code">
            <b>{timecode(frame)}</b>
            <span>Кадр {frame}</span>
            <span>
              Такт {1 + Math.floor(frame / 72)} · доля {1 + Math.floor((frame % 72) / 18)}
            </span>
          </div>
          <input
            aria-label="Кадр фильма"
            type="range"
            min="0"
            max={frames - 1}
            step="1"
            value={frame}
            aria-valuetext={'Кадр ' + frame + '. ' + atFrame(frame)}
            onChange={(e) => go(e.target.valueAsNumber)}
          />
          <div className="signal-controls">
            <button type="button" onClick={playing ? pause : start}>
              {playing ? 'Пауза' : frame === frames - 1 ? 'Сначала' : 'Смотреть'}
            </button>
            <button type="button" onClick={() => go(0)} aria-label="Вернуться в начало">
              ↤
            </button>
            <button type="button" onClick={() => go(frame - 1)} disabled={!frame} aria-label="Предыдущий кадр">
              −1
            </button>
            <button
              type="button"
              onClick={() => go(frame + 1)}
              disabled={frame === frames - 1}
              aria-label="Следующий кадр"
            >
              +1
            </button>
          </div>
          <div className="signal-parts" role="group" aria-label="Партии гитар">
            {choices.map((v, i) => (
              <button type="button" key={v} onClick={() => setTracks(i)} aria-pressed={parts === i}>
                {v}
              </button>
            ))}
          </div>
          {failed && (
            <p role="alert">Не удалось включить звук. Можно смотреть без музыки и скачать партии отдельно.</p>
          )}
        </div>
        <div className="signal-marks" role="group" aria-label="Метки сцены">
          {shots.map(([n, name]) => (
            <button type="button" key={n} aria-pressed={atFrame(frame) === name} onClick={() => go(n)}>
              <span>{String(n).padStart(3, '0')}</span>
              {name}
            </button>
          ))}
        </div>
      </div>
      <details>
        <summary>Забрать сцену для монтажа</summary>
        <p>
          Поставьте немой фильм и дорожки на общий ноль. Сравните дуэт с суммой темы и опоры. Во всех файлах
          сохранены паузы и полная длина 24 секунды. WAV записаны в моно, 24 кГц, 16 бит. Контрольная запись
          синтезирована по нотам пьесы.
        </p>
        <div>
          <a href={siteUrl('/films/signal.mp4')} download>
            Немая сцена · MP4
          </a>
          {[0, 1, 2].map((n) => (
            <button type="button" key={n} onClick={() => download(n)}>
              {choices[n + 1]} · WAV
            </button>
          ))}
        </div>
      </details>
    </section>
  );
}
