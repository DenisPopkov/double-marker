import { useParts } from '../practice/useParts';
import { useState, useEffect, useMemo, useRef } from 'react';
import type { Player } from '../../academy/usePlayer';
import type { Chart } from '../../score/model';
import { download, envelope } from '../practice/recording';
import {
  studioRate,
  assembleTakes,
  stamp,
  parts,
  encode24,
  memo,
  takeFile,
  titles,
  type TakeName,
} from './takes';
import './session.css';

const times = [0, 3.125, 9.375, 21.25];
const names = ['С начала', 'Вход', 'Правка', 'Финал'];
const prompts = [
  'Оставьте только BED. Вступите на вторую долю первого такта. Верните AMP и сравните с первым щипком в 3,125 с.',
  'Сравните REF с парой BED и AMP. Слышна ли разница? Затем вместо AMP выберите DI. Как изменилось си в конце третьего такта?',
  'В последнем такте оставьте AMP. После 22,5 с бас уже остановился. Сравните окончание с DI и сохраните хвост эффекта.',
];
export function Session({ score, chapter, player }: { score: Chart; chapter: number; player?: Player }) {
  const audio = useMemo(() => assembleTakes(score), [score]);
  const plots = useMemo(
    () =>
      parts.map((id) => {
        const points = envelope({ samples: audio[id], rate: studioRate }, 320);
        const max = Math.max(...points) || 1;
        return Array.from(points, (v, i) => {
          const h = Number(((20 * v) / max).toFixed(1));
          return h ? 'M' + (i * 2 + 1) + ' ' + (23 - h) + 'v' + 2 * h : '';
        }).join('');
      }),
    [audio],
  );
  const {
    selected,
    select,
    pos: at,
    seek: go,
    playing,
    play,
    stop,
    error: audioError,
  } = useParts(audio, parts, studioRate, player);
  const [error, warn] = useState('');
  const [saving, busy] = useState(false);
  const root = useRef<HTMLElement>(null);
  function toggle(id: TakeName) {
    if (id === 'REF') {
      select(['REF']);
      return;
    }
    const result = selected.filter((k) => k !== 'REF' && k !== id && (k === 'BED' || id === 'BED'));
    if (!selected.includes(id)) result.push(id);
    if (result.length) select(result);
  }
  useEffect(() => {
    if (location.hash === '#session') root.current?.scrollIntoView({ block: 'start' });
  }, []);
  async function saveAll() {
    if (saving) return;
    busy(true);
    warn('');
    try {
      const { zipSync, strToU8 } = await import('fflate');
      const files: Record<string, Uint8Array> = { 'README.txt': strToU8(memo) };
      for (const id of parts) files[takeFile(id)] = encode24(audio[id]);
      const bytes = zipSync(files, { level: 0, mtime: new Date(2026, 11, 28) });
      download(new Blob([new Uint8Array(bytes)], { type: 'application/zip' }), 'Rain_T01_v01.zip');
    } catch {
      warn('Не удалось собрать архив. Скачайте четыре дорожки отдельно.');
    } finally {
      busy(false);
    }
  }
  const pairs = (ids: TakeName[]) => ids.length === selected.length && ids.every((x) => selected.includes(x));
  return (
    <section className="dm-session" aria-label="Сессионный проект" id="session" ref={root}>
      <div className="ss-header">
        <div>
          <small>Учебная сессия · 89</small>
          <h3>Полоса дождя</h3>
        </div>
        <b>96 BPM · 4/4</b>
      </div>
      <p>{prompts[Math.min(2, Math.max(0, chapter - 18))]}</p>
      <div className="ss-modes" role="group" aria-label="Варианты микса">
        {([['REF'], ['BED', 'AMP'], ['BED', 'DI'], ['BED']] as TakeName[][]).map((t, i) => (
          <button key={i} aria-pressed={pairs(t)} onClick={() => select(t)}>
            {['Образец', 'С усилителем', 'Чистая игра', 'Только фон'][i]}
          </button>
        ))}
      </div>
      <div className="ss-board">
        <div className="ss-line ss-ruler">
          <b>T01 · v01</b>
          <div>
            {['Сч.', '1', '2', '3', '4', '5', '6', '7', '8', '↘'].map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>
          <span>24 бит</span>
        </div>
        {parts.map((id, i) => (
          <div key={id} className="ss-line">
            <button
              className="ss-channel"
              title={titles[id]}
              aria-label={id + ' · ' + titles[id]}
              aria-pressed={selected.includes(id)}
              disabled={selected.length === 1 && selected.includes(id)}
              onClick={() => toggle(id)}
            >
              <b>{id}</b>
              <span>{titles[id]}</span>
            </button>
            <div className="ss-wave" data-on={selected.includes(id)}>
              <svg viewBox="0 0 640 46" aria-hidden="true" preserveAspectRatio="none">
                <path d={plots[i]} stroke="currentColor" strokeWidth="1.45" />
              </svg>
              <i style={{ left: Math.min(99.9, 4 * at) + '%' }} />
            </div>
            <button
              className="ss-download"
              aria-label={'Скачать ' + id + ' в WAV'}
              onClick={() => download(new Blob([encode24(audio[id])], { type: 'audio/wav' }), takeFile(id))}
            >
              WAV ↓
            </button>
          </div>
        ))}
        <div className="ss-line ss-play">
          <button onClick={() => (playing ? stop() : void play(at))}>
            {playing ? 'Ⅱ Пауза' : '▶ Слушать'}
          </button>
          <input
            type="range"
            aria-label="Точка в записи"
            min="0"
            step="0.005"
            max="25"
            value={at}
            aria-valuetext={stamp(Math.round(at * 1000) / 1000)}
            onChange={(e) => {
              go(Number(e.target.value));
            }}
          />
          <output aria-live="off">{at.toFixed(3).replace('.', ',')} с</output>
        </div>
      </div>
      <div className="ss-cues">
        {times.map((x, i) => (
          <button key={x} onClick={() => go(x)}>
            {names[i]} · {stamp(x)}
          </button>
        ))}
      </div>
      <div className="ss-help">
        <p>
          DI — чистая гитара, AMP — её обработка, BED — сопровождение. В REF уже есть AMP и BED. Переключайте
          дорожки прямо во время игры. Для перемотки остановите запись.
        </p>
        <p>
          Партии синтезированы по нотам этюда. Четыре монофайла по 25 с. Счёт слышен в BED и REF. При импорте
          положите все дорожки на одну точку.
        </p>
      </div>
      <button className="ss-all" disabled={saving} onClick={saveAll}>
        {saving ? 'Собираем…' : 'Скачать сессию · ZIP · 14,4 МБ'}
      </button>
      <small>48 кГц · 24 бита · 4 WAV и лист сессии</small>
      {(error || audioError) && <p role="alert">{error || audioError}</p>}
    </section>
  );
}
