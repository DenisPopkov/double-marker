import { useLeft } from '../orientation/useLeft';
import { leftFiles } from '../orientation/editions';
import { useEffect, useRef, useState } from 'react';
import { fileSize } from '../../lib/file-size';
import { readLocal, storeLocal } from '../local';
import {
  labels,
  locationInBook,
  passages,
  playTime,
  rates,
  restoreVoice,
  voiceKey,
  voicePath,
  type Place,
  type Voice,
} from './listening';
import './narration.css';

type Props = {
  id: string;
  voice: Voice;
  chapter: number;
  contents: string[];
  loaded: boolean;
  hasSheets: boolean;
  hasAudio: boolean;
  blind: boolean;
  turn: (chapter: number) => void;
  reveal: (chapter: number) => void;
  exercise: () => void;
};

export function Narration({
  id,
  voice,
  chapter,
  contents,
  loaded,
  hasSheets,
  hasAudio,
  blind,
  turn,
  reveal,
  exercise,
}: Props) {
  const key = voiceKey(id);
  const left = useLeft() && !!leftFiles(id.toLowerCase());
  const media = useRef<HTMLAudioElement>(null);
  const card = useRef<HTMLElement>(null);
  const [saved, setSaved] = useState(() => restoreVoice(voice, readLocal<Place | null>(key, null), chapter));
  const [position, display] = useState(() =>
    locationInBook(voice, saved.position).chapter === chapter ? saved.position : voice.offsets[chapter - 1][0],
  );
  const [playing, run] = useState(false),
    [waiting, load] = useState(false),
    [expanded, expand] = useState(false);
  const [fault, fail] = useState(false),
    [storage, warn] = useState(false),
    [follow, scroll] = useState(false);
  const [held, pin] = useState(false);
  const [notice, say] = useState('');
  const ref = useRef(position);
  const pending = useRef<number | null>(null);
  const preferences = useRef(saved);
  const clock = locationInBook(voice, position);
  const savedAt = locationInBook(voice, saved.position);
  const { rate, chapterOnly } = saved;
  const sound = voicePath(id);
  function save(change: Partial<Place> = {}) {
    const next = { ...preferences.current, ...change };
    preferences.current = next;
    setSaved(next);
    warn(!storeLocal(key, next));
  }
  function move(ms: number, manual = true) {
    const target = locationInBook(voice, ms);
    ref.current = target.at;
    display(target.at);
    if (manual) {
      say('');
      const player = media.current;
      pending.current = target.at;
      if (player && player.readyState >= 1) {
        player.currentTime = target.at / 1000;
        pending.current = null;
      }
      save({ position: target.at });
    }
    if (target.chapter !== chapter) turn(target.chapter);
  }
  function pause(hold = false) {
    pin(hold);
    const player = media.current;
    player?.pause();
    run(false);
    load(false);
  }
  function request(ms = ref.current) {
    const player = media.current;
    if (!player) return;
    if (fault || player.error) {
      player.load();
      fail(false);
    }
    window.dispatchEvent(new Event('dm:narration'));
    document.querySelectorAll<HTMLMediaElement>('.ac-main video,.ac-main audio').forEach((x) => x.pause());
    move(ms >= voice.duration ? 0 : ms);
    load(true);
    player.defaultPlaybackRate = player.playbackRate = preferences.current.rate;
    void player.play().catch((error: unknown) => {
      if ((error as Error).name === 'AbortError') return;
      fail(true);
      load(false);
      run(false);
    });
  }
  function unavailable() {
    fail(true);
    run(false);
    load(false);
  }
  useEffect(() => {
    // WebKit may stay at HAVE_METADATA after a failed range request without firing error.
    if (!waiting) return;
    const timer = window.setTimeout(() => {
      const player = media.current;
      if (!player || player.paused || player.readyState >= 3) return;
      player.pause();
      unavailable();
    }, 15000);
    return () => window.clearTimeout(timer);
  }, [waiting, chapter]);
  function finish(which: 'book' | 'chapter') {
    pause();
    move(locationInBook(voice, ref.current).start);
    say(
      which === 'book'
        ? 'Книга закончилась. Выберите главу для повторения.'
        : 'Глава закончилась. Можно перейти к заданиям или включить следующую.',
    );
  }
  function update() {
    const player = media.current;
    if (!player || player.paused || player.seeking || pending.current !== null) return;
    const at = Math.round(player.currentTime * 1000);
    const current = locationInBook(voice, ref.current);
    if (preferences.current.chapterOnly && at >= current.end - 280) {
      finish('chapter');
      return;
    }
    move(at, false);
    if (Math.abs(preferences.current.position - at) >= 4000) save({ position: at });
  }
  useEffect(() => {
    const player = media.current!;
    const controls = card.current?.closest('.reading')?.querySelector<HTMLElement>('.rd-controls');
    const size = () => {
      if (controls) card.current?.style.setProperty('--rd-toolbar', controls.offsetHeight + 'px');
    };
    const observer = typeof ResizeObserver !== 'undefined' && controls ? new ResizeObserver(size) : undefined;
    if (controls) observer?.observe(controls);
    size();
    if (new URLSearchParams(location.search).get('listen') === '1') {
      expand(true);
      requestAnimationFrame(() => card.current?.scrollIntoView({ block: 'start', behavior: 'instant' }));
    }
    function store() {
      if (!player.paused) save({ position: ref.current });
    }
    function interrupt(e: Event) {
      if (e.target !== player) pause();
    }
    window.addEventListener('pagehide', store);
    document.addEventListener('play', interrupt, true);
    window.addEventListener('dm:practice-sound', interrupt);
    return () => {
      observer?.disconnect();
      window.removeEventListener('pagehide', store);
      document.removeEventListener('play', interrupt, true);
      window.removeEventListener('dm:practice-sound', interrupt);
      if (!player.paused) storeLocal(key, { ...preferences.current, position: ref.current });
      player.pause();
    };
  }, [key]);
  useEffect(() => {
    if (locationInBook(voice, ref.current).chapter === chapter) return;
    pause();
    const previous = preferences.current.position;
    const target =
      locationInBook(voice, previous).chapter === chapter ? previous : voice.offsets[chapter - 1][0];
    ref.current = target;
    display(target);
    say('');
  }, [chapter]);
  useEffect(() => {
    if (playing && clock.chapter === chapter && loaded) reveal(chapter);
  }, [playing, chapter, loaded, clock.chapter]);
  useEffect(() => {
    if (!playing || !loaded || chapter !== clock.chapter) return;
    const reader = card.current?.closest<HTMLElement>('.ac-reader');
    if (!reader) return;
    const part = passages[clock.part];
    reader.dataset.spoken = part;
    const frame = requestAnimationFrame(() => {
      if (!follow) return;
      const element = reader.querySelector<HTMLElement>(
        part === 'title' ? '.ac-heading' : '[data-passage="' + part + '"]',
      );
      if (element) element.scrollIntoView({ block: 'center', behavior: 'instant' });
    });
    return () => {
      delete reader.dataset.spoken;
      cancelAnimationFrame(frame);
    };
  }, [playing, loaded, chapter, clock.chapter, clock.part, follow]);
  function work(action: 'task' | 'sheet' | 'sound') {
    pause();
    if (action === 'sheet') {
      exercise();
      return;
    }
    const selector = action === 'task' ? '.ac-explanation > .btn' : '[data-recording="1"]';
    const button = card.current?.closest('.ac-reader')?.querySelector<HTMLButtonElement>(selector);
    if (action === 'sound') {
      if (!button) {
        say('Выполните задание на слух. После этого откроется пример.');
        return;
      }
      button?.focus({ preventScroll: true });
      button?.scrollIntoView({ block: 'center', behavior: 'instant' });
    }
    if (action !== 'sound' || button?.getAttribute('aria-pressed') !== 'true') button?.click();
  }
  const link = clock.chapter !== savedAt.chapter && saved.position > 0;
  return (
    <section
      className="rd-voice"
      id="audiobook"
      ref={card}
      aria-label="Аудиокнига"
      data-running={((playing || held) && !expanded) || undefined}
    >
      <audio
        ref={media}
        preload="none"
        onLoadedMetadata={() => {
          const player = media.current!;
          player.playbackRate = preferences.current.rate;
          if (pending.current !== null) player.currentTime = pending.current / 1000;
          pending.current = null;
        }}
        onPlaying={() => {
          run(true);
          load(false);
          fail(false);
        }}
        onWaiting={() => {
          if (!media.current?.paused) load(true);
        }}
        onPause={() => {
          run(false);
          load(false);
          if (
            media.current &&
            !media.current.ended &&
            Math.abs(ref.current - media.current.currentTime * 1000) < 1200
          )
            save({ position: ref.current });
        }}
        onTimeUpdate={update}
        onEnded={() => finish('book')}
        onError={unavailable}
      >
        {/* Release downloads arrive as application/octet-stream. WebKit needs the decoder hint. */}
        <source src={sound} type="audio/mpeg" onError={unavailable} />
      </audio>
      <div className="rd-transport">
        <button
          className="rd-play"
          type="button"
          onClick={() => (playing || waiting ? pause(true) : request())}
          data-read-aloud
        >
          <span aria-hidden="true">{playing || waiting ? 'Ⅱ' : '▶'}</span>
          {waiting
            ? 'Остановить'
            : playing
              ? 'Пауза'
              : position === clock.start
                ? 'Слушать главу'
                : 'Продолжить'}
        </button>
        <span className="rd-clock">
          {playTime(clock.at - clock.start)} / {playTime(clock.end - clock.start)}
        </span>
        <input
          type="range"
          min={0}
          max={clock.end - clock.start - 1}
          step={1}
          value={Math.min(clock.at, clock.end - 1) - clock.start}
          aria-valuetext={playTime(clock.at - clock.start) + ' из ' + playTime(clock.end - clock.start)}
          aria-label="Позиция в главе"
          onChange={(e) => move(clock.start + Number(e.target.value))}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
              e.preventDefault();
              move(
                Math.max(
                  clock.start,
                  Math.min(clock.end - 1, clock.at + (e.key === 'ArrowRight' ? 5000 : -5000)),
                ),
              );
            }
          }}
        />
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls="rd-listen-more"
          onClick={() => {
            if (!expanded) {
              pin(false);
              if (playing || held)
                requestAnimationFrame(() =>
                  card.current?.scrollIntoView({ block: 'start', behavior: 'instant' }),
                );
            }
            expand(!expanded);
          }}
        >
          Аудиокнига · {playTime(voice.duration)} <span aria-hidden="true">{expanded ? '−' : '+'}</span>
        </button>
      </div>
      {left && <p>Диктор читает исходное издание. Для леворукой гитары сверяйте движения рук с текстом и схемами на странице.</p>}
      {blind && !playing && <p>Озвучка включает разбор задания на слух.</p>}
      {link && (
        <button type="button" className="rd-resume" onClick={() => request(saved.position)}>
          Вернуться к аудиозакладке · гл. {savedAt.chapter}, {playTime(savedAt.at - savedAt.start)}
        </button>
      )}
      <div id="rd-listen-more" hidden={!expanded}>
        <div className="rd-skip">
          <button
            aria-label="Предыдущая глава"
            type="button"
            disabled={clock.chapter === 1}
            onClick={() => move(voice.offsets[clock.chapter - 2][0])}
          >
            ←
          </button>
          <label>
            Глава
            <select
              aria-label="Глава аудиокниги"
              value={clock.chapter}
              onChange={(e) => move(voice.offsets[+e.target.value - 1][0])}
            >
              {contents.map((title, i) => (
                <option key={i} value={i + 1}>
                  {i + 1}. {title}
                </option>
              ))}
            </select>
          </label>
          <button
            aria-label="Следующая глава"
            type="button"
            disabled={clock.chapter === contents.length}
            onClick={() => move(voice.offsets[clock.chapter][0])}
          >
            →
          </button>
        </div>
        <div className="rd-parts" role="group" aria-label="Фрагменты главы">
          {labels.map((name, i) => (
            <button
              key={name}
              type="button"
              aria-current={clock.part === i ? 'step' : undefined}
              onClick={() => move(clock.row[i])}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="rd-speeds">
          <button
            type="button"
            onClick={() => move(Math.max(clock.start, position - 10000))}
            aria-label="−10 с, назад на 10 секунд"
          >
            −10 с
          </button>
          <button
            type="button"
            onClick={() => move(Math.min(clock.end - 310, position + 10000))}
            aria-label="+10 с, вперёд на 10 секунд"
          >
            +10 с
          </button>
          <label>
            Скорость
            <select
              aria-label="Скорость"
              value={rate}
              onChange={(e) => {
                const value = Number(e.target.value);
                media.current!.playbackRate = value;
                save({ rate: value });
              }}
            >
              {rates.map((r) => (
                <option value={r} key={r}>
                  {String(r).replace('.', ',')}×
                </option>
              ))}
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={chapterOnly}
              onChange={(e) => save({ chapterOnly: e.target.checked })}
            />
            Остановиться после главы
          </label>
          <label>
            <input
              type="checkbox"
              checked={follow}
              onChange={(e) => {
                scroll(e.target.checked);
                if (e.target.checked && playing) expand(false);
              }}
            />
            Листать за голосом
          </label>
        </div>
        <div className="rd-go">
          <a href="/school/audiobooks/">Все аудиокниги ↗</a>
          <button type="button" disabled={!loaded} onClick={() => work('task')}>
            Задания главы ↓
          </button>
          {hasSheets && (
            <button type="button" disabled={!loaded} onClick={() => work('sheet')}>
              Практикум ↓
            </button>
          )}
          {hasAudio && (
            <button type="button" disabled={!loaded} onClick={() => work('sound')}>
              Послушать пример ↓
            </button>
          )}
          <a href={sound} download={'DoubleMarker-' + id + '.mp3'}>
            Скачать MP3 · {fileSize(voice.size)}
          </a>
        </div>
        <p>
          Синтезированная речь на русском. В записи есть объяснения, примеры и задания. Схемы, звуки гитары и
          проверка ответов доступны в тексте главы.
        </p>
      </div>
      {(notice || waiting) && <p role="status">{waiting ? 'Загружаем запись…' : notice}</p>}
      {storage && <p>Браузер не сохранил позицию. В этой вкладке аудиокнига продолжит работать.</p>}
      {fault && (
        <p role="alert">
          Не удалось включить запись. Проверьте подключение или{' '}
          <a href={sound} download>
            скачайте аудиокнигу
          </a>
          . Текст и задания доступны ниже.
        </p>
      )}
    </section>
  );
}
