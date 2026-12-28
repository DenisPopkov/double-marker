import {siteUrl} from '../../lib/host';
import { useEffect, useRef, useState } from 'react';
import { nextTap } from '../../music/metronome';
import { readLocal, storeLocal } from '../local';
import { reportTool } from '../tool-report';
import { useAudio } from './audio';
import {
  drillKey,
  drillPath,
  initialSettings,
  modes,
  practiceModes,
  restore,
  type Navigate,
  type Progress,
  type RecordProgress,
  type Settings,
} from './progress';
import { levels, ladder, names } from './questions';
import { Meter } from './Meter';
import { Tap } from './Tap';
import { Listening } from './Listening';
import '../school.css';
import './drills.css';

function Tempo({ bpm, set, disabled }: { bpm: number; set: (n: number) => void; disabled: boolean }) {
  const [value, setValue] = useState(String(bpm));
  const taps = useRef<number[]>([]);
  const [tapping, label] = useState(false);
  useEffect(() => setValue(String(bpm)), [bpm]);
  const commit = (n: number) => {
    const next = Math.round(Math.min(200, Math.max(40, Number.isFinite(n) ? n : bpm)));
    setValue(String(next));
    if (next !== bpm) set(next);
  };
  const tap = () => {
    const result = nextTap(taps.current, performance.now());
    taps.current = result.taps;
    label(!result.bpm && taps.current.length === 1);
    if (result.bpm) commit(result.bpm);
  };
  return (
    <div className="dr-group">
      <label className="dm-tag" htmlFor="dr-tempo">
        Темп · уд/мин
      </label>
      <div className="dr-adjust dm-options">
        <button aria-label="Убавить темп" disabled={disabled || bpm <= 40} onClick={() => commit(bpm - 1)}>
          −
        </button>
        <input
          id="dr-tempo"
          aria-label="Темп, ударов в минуту"
          inputMode="numeric"
          type="number"
          min={40}
          max={200}
          value={value}
          onChange={(e) => setValue(e.currentTarget.value)}
          disabled={disabled}
          onBlur={() => commit(value.trim() ? Number(value) : bpm)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
            if (e.key === 'Escape') setValue(String(bpm));
          }}
        />
        <button aria-label="Прибавить темп" disabled={disabled || bpm >= 200} onClick={() => commit(bpm + 1)}>
          +
        </button>
      </div>
      <input
        type="range"
        aria-label="Регулятор темпа"
        min={40}
        max={200}
        value={bpm}
        disabled={disabled}
        onChange={(e) => commit(+e.target.value)}
      />
      <button className="dm-under" disabled={disabled} onClick={tap}>
        {tapping ? 'Ещё раз в такт' : 'Настучать темп'}
      </button>
    </div>
  );
}
function History({ progress: p, go }: { progress: Progress; go: Navigate }) {
  return (
    <section className="dr-history">
      <div className="dm-row">
        <h2>Мой прогресс</h2>
        <a className="dm-under" href="/school/#results">
          Журнал занятий ↗
        </a>
      </div>
      <p>
        От 80 баллов рекомендуем следующий уровень. Любой из четырёх доступен сразу. Здесь хранятся последние 40
        серий и до 32 вопросов для повтора на этом устройстве.
      </p>
      <div className="dr-paths">
        {practiceModes.map((mode) => {
          const last = p.sessions.findLast((x) => x.mode === mode);
          return (
            <button key={mode} onClick={() => go(mode)}>
              <b>
                {names[mode]} <span aria-hidden="true">↗</span>
              </b>
              <span className="dr-dashes" aria-hidden="true">
                {levels.map((level) => (
                  <i
                    key={level}
                    data-pass={p.sessions.some((x) => x.mode === mode && x.level === level && x.score >= 80)}
                  />
                ))}
              </span>
              <span>
                Уровень {p.next[mode]} · {ladder[mode][p.next[mode] - 1]}
              </span>
              <small>{last ? 'Последний результат · ' + last.score + ' / 100' : 'Пока без попыток'}</small>
            </button>
          );
        })}
      </div>
      {p.sessions.length > 0 && (
        <details>
          <summary>История серий · {p.sessions.length}</summary>
          <ol>
            {p.sessions
              .slice()
              .reverse()
              .map((s, i) => (
                <li key={i}>
                  <span>{new Date(s.at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}</span>
                  <b>
                    {names[s.mode]}
                    {s.mode !== 'review' ? ' · ' + s.level : ''}
                  </b>
                  <span>{s.bpm === null ? 'Разный темп' : s.bpm + ' уд/мин'}</span>
                  <b>{s.score} / 100</b>
                </li>
              ))}
          </ol>
        </details>
      )}
    </section>
  );
}

export function Drills() {
  const [settings, configure] = useState<Settings>();
  const [volume, setVolume] = useState(55);
  const [p, update] = useState(() => restore(null));
  const progress = useRef(p);
  const audio = useAudio(volume);
  const [warning, warn] = useState('');
  const [open, setOpen] = useState(false);
  const nav = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const local = restore(readLocal<unknown>(drillKey, null));
    progress.current = local;
    update(local);
    configure(initialSettings(new URLSearchParams(location.search), local));
  }, []);
  useEffect(() => {
    if (!settings) return;
    const path = siteUrl(drillPath(settings));
    if (location.pathname + location.search === path) return;
    const timer = setTimeout(() => {
      try {
        history.replaceState(history.state, '', path);
      } catch {
        /* Embedded views can block URL changes. */
      }
    }, 120);
    return () => clearTimeout(timer);
  }, [settings]);
  const save: RecordProgress = (change, reports = []) => {
    const data = change(progress.current);
    progress.current = data;
    update(data);
    const local = storeLocal(drillKey, data);
    const journal = reports.map((row) => reportTool(row)).every(Boolean);
    warn(
      !local
        ? 'Память браузера недоступна. Прогресс показан до закрытия страницы.'
        : !journal
          ? 'Серия учтена здесь. Запись в журнал не удалась.'
          : '',
    );
  };
  const go: Navigate = (mode, level) => {
    if (!settings) return;
    const desired = level ?? (mode === 'metro' || mode === 'review' ? 1 : progress.current.next[mode]);
    if (nav.current && nav.current.getBoundingClientRect().top < 0)
      nav.current.scrollIntoView({ block: 'start' });
    if (settings.mode === mode && settings.level === desired) return;
    audio.stop();
    if (mode !== settings.mode) setOpen(false);
    configure({ ...settings, mode, level: desired });
  };
  const { mode, level, bpm } = settings ?? { mode: 'metro', level: 1, bpm: 80 };
  const canLevel = mode !== 'metro' && mode !== 'review';
  const latest = p.sessions.at(-1);
  return (
    <div className="dm-school dr-lab">
      <div className="dm-band dark grain">
        <div className="wrap">
          <div>
            <p className="dm-tag">Практика · тренажёр</p>
            <h1>
              Ритм <em>и слух</em>
            </h1>
            <p>Удержите пульс, узнайте созвучие или соберите короткую мелодию по памяти. Нужен только звук.</p><a href="/school/ear/" className="dm-under">Подбор на слух, тембры и приёмы ↗</a>
          </div>
          <div className="dr-summary">
            <div>
              <b>{latest ? latest.score + ' / 100' : '—'}</b>
              <span>Последняя серия</span>
            </div>
            <div>
              <b>{p.misses.length}</b>
              <span>К повтору</span>
            </div>
          </div>
        </div>
      </div>
      <div className="wrap">
        <div className="dr-nav" ref={nav} role="group" aria-label="Режим тренажёра">
          {modes.map((m) => (
            <button
              key={m}
              aria-pressed={mode === m}
              disabled={!settings}
              onClick={() => {
                if (m !== mode) go(m);
              }}
            >
              {names[m]}
              {m === 'review' && p.misses.length > 0 && <sup aria-hidden="true">{p.misses.length}</sup>}
            </button>
          ))}
        </div>
        {settings && (
          <>
            {warning && (
              <p className="dm-fault" role="alert">
                {warning}
              </p>
            )}
            <div className="dr-split">
              <button
                className="dr-settings-toggle"
                aria-controls="dr-settings"
                aria-expanded={open}
                onClick={() => setOpen(!open)}
              >
                <span>Настройки {open ? '−' : '+'}</span>
                <span>
                  {canLevel ? 'Ур. ' + level + ' · ' : ''}
                  {bpm} уд/мин
                </span>
              </button>
              <aside className="dr-knobs" id="dr-settings" data-open={open} aria-label="Настройки тренировки">
                {canLevel && (
                  <div className="dr-group" role="group" aria-label="Уровень">
                    <span className="dm-tag">Уровень</span>
                    <div className="dm-options">
                      {levels.map((l) => (
                        <button
                          key={l}
                          disabled={!!audio.playing}
                          aria-label={'Уровень ' + l + ' · ' + ladder[mode][l - 1]}
                          aria-pressed={level === l}
                          onClick={() => go(mode, l)}
                        >
                          {l}
                        </button>
                      ))}
                    </div>
                    <b>{ladder[mode][level - 1]}</b>
                  </div>
                )}
                <Tempo bpm={bpm} disabled={!!audio.playing} set={(n) => configure({ ...settings, bpm: n })} />
                <div className="dr-group">
                  <label className="dm-tag" htmlFor="dr-volume">
                    Громкость · {volume}%
                  </label>
                  <input
                    id="dr-volume"
                    type="range"
                    min={5}
                    max={100}
                    value={volume}
                    onChange={(e) => setVolume(+e.target.value)}
                  />
                </div>
                <div className="dr-side-note dm-caption">
                  {mode === 'tap'
                    ? 'Перед первой попыткой измерьте задержку. Подойдёт клавиатура или сенсорный экран.'
                    : mode === 'metro'
                      ? 'Темп от 40 до 200. В тишине считайте доли про себя.'
                      : mode === 'review'
                        ? 'По пять вопросов из очереди. Верный ответ снимает вопрос с повтора.'
                        : 'Пять вопросов в серии. При смене уровня или режима серия начнётся заново, ошибки останутся в списке повтора.'}
                </div>
              </aside>
              <section className="dr-work" aria-label={names[mode]} key={mode + '-' + level}>
                {audio.fault && (
                  <p role="alert" className="dm-fault">
                    {audio.fault}
                  </p>
                )}
                {mode === 'metro' ? (
                  <Meter bpm={bpm} audio={audio} go={go} />
                ) : mode === 'tap' ? (
                  <Tap bpm={bpm} level={level} audio={audio} go={go} correction={p.correction} save={save} />
                ) : (
                  <Listening
                    mode={mode}
                    misses={p.misses}
                    bpm={bpm}
                    level={level}
                    audio={audio}
                    save={save}
                    go={go}
                  />
                )}
              </section>
            </div>
            <History progress={p} go={go} />
          </>
        )}
      </div>
    </div>
  );
}
