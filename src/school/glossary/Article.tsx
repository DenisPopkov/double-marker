import { AddToBook } from '../textbook/AddToBook';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { studyFetch, siteUrl } from '../../lib/host';
import { urlFor, type Word } from './model';
import { Voice } from './Voice';
import { demoFor, plucks } from './sounds';

function useSamples(word: Word) {
  const ctx = useRef<AudioContext | null>(null);
  const current = useRef<AbortController | null>(null);
  const source = useRef<AudioBufferSourceNode | null>(null);
  const [button, mark] = useState('');
  const [playing, started] = useState(false);
  const [failure, warn] = useState(false);
  function stop() {
    current.current?.abort();
    current.current = null;
    if (source.current) {
      source.current.onended = null;
      source.current.stop();
      source.current.disconnect();
      source.current = null;
    }
    mark('');
    started(false);
    warn(false);
  }
  useEffect(() => {
    const pause = () => stop();
    window.addEventListener('pagehide', pause);
    return () => {
      window.removeEventListener('pagehide', pause);
      stop();
      if (ctx.current?.state !== 'closed') void ctx.current?.close();
      ctx.current = null;
    };
  }, []);
  const demo = demoFor(word);
  async function play(id: string) {
    stop();
    window.dispatchEvent(new Event('dm:practice-sound'));
    if (button === id) return;
    const token = new AbortController();
    current.current = token;
    mark(id);
    try {
      const player = (ctx.current ??= new AudioContext());
      await player.resume();
      if (token.signal.aborted) return;
      if (player.state !== 'running') throw Error('Воспроизведение заблокировано');
      let buffer: AudioBuffer;
      if (id === 'tone' && demo) {
        const data = plucks(demo, player.sampleRate);
        buffer = player.createBuffer(1, data.length, player.sampleRate);
        buffer.copyToChannel(data, 0);
      } else {
        const { lesson } = word;
        const url =
          '/api/editions/' + lesson.id + '/chapters/' + lesson.index + '/audio/' + id + '.wav?part=both';
        const response = await studyFetch(url, {
          signal: token.signal,
          credentials: 'omit',
          mode: 'same-origin',
        });
        if (!response.ok) throw Error('Запись недоступна');
        const bytes = await response.arrayBuffer();
        if (token.signal.aborted) return;
        buffer = await player.decodeAudioData(bytes);
      }
      if (token.signal.aborted) return;
      const node = player.createBufferSource();
      source.current = node;
      node.buffer = buffer;
      node.onended = () => {
        if (current.current === token) stop();
      };
      node.connect(player.destination);
      node.start();
      started(true);
    } catch {
      if (!token.signal.aborted) {
        stop();
        warn(true);
      }
    }
  }
  function listen(id: string, label: string) {
    const active = button === id;
    const prefix = active ? (playing ? 'Остановить' : 'Отменить загрузку') : 'Слушать';
    return (
      <button
        type="button"
        className="gl-play"
        data-sample={id}
        key={id}
        aria-label={prefix + ' · ' + label}
        aria-pressed={active}
        onClick={() => play(id)}
      >
        <b aria-hidden="true">{active ? (playing ? '■' : '×') : '▶'}</b>
        <span>{active && !playing ? 'Загружаем…' : label}</span>
      </button>
    );
  }
  return { demo, stop, listen, failure };
}
type Props = {
  word: Word;
  active: boolean;
  toggle: () => void;
  near: Word[];
  open: (e: MouseEvent<HTMLAnchorElement>, word: Word) => void;
};
export function Article({ word, active, toggle, near, open }: Props) {
  const { lesson } = word;
  const sounds = useSamples(word);
  const [fallback, show] = useState('');
  const [copied, notice] = useState(false);
  async function copy() {
    const target = new URL(siteUrl(urlFor(word.id)), location.href).href;
    try {
      await navigator.clipboard.writeText(target);
      notice(true);
    } catch {
      show(target);
    }
  }
  return (
    <article className="gl-article" data-gloss={word.id} aria-labelledby="gl-title">
      <div className="gl-meta">
        <span className="dm-tag">{word.section}</span>
        <button className="gl-save" type="button" aria-pressed={active} onClick={toggle}>
          <span aria-hidden="true">{active ? '★' : '☆'}</span>
          {active ? 'В избранном' : 'Сохранить'}
        </button>
      </div>
      <h2 id="gl-title" tabIndex={-1}>
        {word.name}
      </h2>
      <p className="gl-alias">
        {word.aliases
          .split(', ')
          .filter((a) => a.toLowerCase() !== word.name.toLowerCase())
          .join(', ')}
      </p>
      <p className="gl-brief">{word.brief}</p>
      <AddToBook item={'word.'+word.id}/>
      <Voice id={word.id} name={word.name} voice={word.voice} before={sounds.stop} />
      <p className="gl-tts">Синтезированная речь · загружается по запросу</p>
      <section className="gl-try">
        <h3>Попробуйте</h3>
        <p>{word.example}</p>
        {sounds.demo && sounds.listen('tone', sounds.demo.listen)}
        {['shift', 'fingerstyle', 'pick', 'posture', 'barre'].includes(word.id) && (
          <p>
            <a href={'/school/hands/?lesson=' + word.id}>Посмотреть с трёх ракурсов ↗</a>
          </p>
        )}
      </section>
      <section className="gl-book">
        <div>
          <span className="dm-tag">
            {lesson.id.toUpperCase()} · гл. {lesson.index} · с. {lesson.page}
          </span>
          <h3>
            <a href={lesson.href}>{lesson.chapter} ↗</a>
          </h3>
          <p>{lesson.title}</p>
        </div>
        <div className="gl-examples">
          <span>Аудио из главы</span>
          {lesson.clips.map((label, i) => sounds.listen(String(i + 1), label))}
        </div>
      </section>
      {sounds.failure && (
        <p role="alert">Пример не загрузился. Повторите попытку или откройте главу по ссылке.</p>
      )}
      <nav className="gl-near" aria-label="Связанные термины">
        <span className="dm-tag">Рядом по смыслу</span>
        <div>
          {near.map((t) => (
            <a href={urlFor(t.id)} key={t.id} onClick={(e) => open(e, t)}>
              {t.name} →
            </a>
          ))}
        </div>
      </nav>
      <div className="gl-after">
        {word.atlas && <a href={word.atlas.href}>Энциклопедия · глава {word.atlas.chapter} ↗</a>}
        <button type="button" onClick={copy}>
          {copied ? 'Ссылка скопирована' : 'Скопировать ссылку'}
        </button>
      </div>
      {fallback && (
        <label className="gl-fallback">
          Скопируйте адрес статьи
          <input readOnly type="url" value={fallback} onFocus={(e) => e.target.select()} />
        </label>
      )}
    </article>
  );
}
