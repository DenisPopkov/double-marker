import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { compare } from './compare';
import { audioBuffer, download, envelope, importWave, measured, pcmWav, type Wave } from './recording';
import { saveTake, loadTake, eraseTake, listTakes, type Take } from './vault';
import type { Expected } from './model';
import { reportTool, type ToolName } from '../tool-report';
import './takes.css';

export type Review = { wave: Wave; shift: number; label: string; origin: string };
export type Pair = [Review?, Review?];
const letter = (i: number) => (i ? 'Б' : 'А');
const ms = (n: number) => (n > 0 ? '+' : '') + n;
function Chart({
  wave,
  peaks,
  targets,
  shift,
}: {
  wave: Wave;
  peaks: number[];
  targets: Expected[];
  shift: number;
}) {
  const data = useMemo(() => envelope(wave, 250), [wave]);
  const length = wave.samples.length / wave.rate;
  const ratio = 1000 / length;
  const scale = 50 / Math.max(0.02, Math.max(...data));
  return (
    <svg
      viewBox="0 0 1000 134"
      preserveAspectRatio="none"
      className="tk-chart"
      role="img"
      aria-label="Форма записи. Синие метки обозначают ожидаемые удары, оранжевые — найденные."
    >
      <path d="M0 67H1000" stroke="currentColor" strokeWidth="1" />
      {Array.from(data, (x, i) => (
        <path
          key={i}
          d={'M' + (i * 4 + 2) + ' ' + (67 - x * scale) + 'v' + 2 * x * scale}
          stroke="currentColor"
          strokeWidth="3"
        />
      ))}
      {targets.map((event, i) => (
        <path
          key={'goal' + i}
          d={'M' + (event.at + shift) * ratio + ' 0v65'}
          stroke="var(--blue)"
          strokeWidth="3"
        />
      ))}
      {peaks.slice(0, 800).map((t, i) => (
        <path key={'struck' + i} d={'M' + t * ratio + ' 69v65'} stroke="#ef511a" strokeWidth="3" />
      ))}
    </svg>
  );
}
function Analysis({
  take,
  targets,
  bpm,
  exercise,
  tool,
  onShift,
  again,
}: {
  take: Review;
  targets: Expected[];
  bpm: number;
  exercise: string;
  tool: ToolName;
  onShift: (s: number) => void;
  again?: (n: number) => void;
}) {
  const [precision, limit] = useState(70),
    [notice, note] = useState('');
  useEffect(() => note(''), [take.wave]);
  const { wave, shift } = take;
  const result = useMemo(() => compare(wave, targets, shift, precision), [wave, targets, shift, precision]);
  const m = useMemo(() => measured(wave), [wave]);
  const first = result.earliest;
  const off = (v: number) => {
    onShift(Math.round(v * 1000) / 1000);
    note('');
  };
  const issue = result.rows.find(
    (r) =>
      r.offset === undefined ||
      Math.abs(r.offset) > r.window ||
      (r.pitch !== undefined && Math.abs(r.pitch) > 35),
  );
  if (!targets.length)
    return (
      <>
        <Chart wave={wave} peaks={result.peaks} targets={targets} shift={shift} />
        <p>В выбранном диапазоне нет атак для сравнения.</p>
      </>
    );
  return (
    <div className="tk-analysis">
      <Chart wave={wave} peaks={result.peaks} targets={targets} shift={shift} />
      <p className="tk-key">
        <span>Сверху · план</span>
        <span>Снизу · удары в записи</span>
      </p>
      <div className="tk-cal">
        <label>
          Сдвиг плана, мс
          <input
            type="number"
            min={-180000}
            max={180000}
            step={1}
            value={Math.round(shift * 1000)}
            onChange={(e) => off(Math.min(180, Math.max(-180, +e.target.value / 1000)))}
          />
        </label>
        <label>
          Допуск, мс
          <select
            value={precision}
            onChange={(e) => {
              limit(+e.target.value);
              note('');
            }}
          >
            {[35, 50, 70, 100, 140].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        {first !== undefined && (
          <button type="button" onClick={() => off(first - targets[0].at)}>
            Совместить первый удар
          </button>
        )}
        <button type="button" onClick={() => off(0)}>
          Сбросить сдвиг
        </button>
      </div>
      <p className="dm-caption">
        Если файл записан без отсчёта, совместите первый удар. Постоянную задержку устройства можно указать
        вручную. На быстрых переходах допуск сужается, чтобы соседняя атака не засчитывалась дважды.
      </p>
      {m.top > 0.995 && (
        <p className="tk-warn">Есть пики у предела записи. Попробуйте снизить входной уровень.</p>
      )}
      {!result.matched ? (
        <p className="tk-warn">
          Совпадений пока нет. Проверьте сдвиг и наличие звука. Для оценки нужна отдельная гитара без фоновой
          музыки.
        </p>
      ) : (
        <>
          <div className="tk-numbers">
            <div>
              <b>{result.score}%</b>В ритме · {result.pulse} из {result.count}
            </div>
            <div>
              <b>{ms(result.latency)} мс</b>Медиана сдвига
            </div>
            <div>
              <b>
                {result.count - result.matched} / {result.extra}
              </b>
              Пропуски / лишние
            </div>
            {result.judged > 0 && (
              <div>
                <b>
                  {result.inTune} из {result.judged}
                </b>
                Высота в пределах ±35 центов
              </div>
            )}
          </div>
          <p>
            {issue
              ? 'Проверьте повтор ' +
                issue.lap +
                ', позицию ' +
                issue.number +
                '. ' +
                (issue.offset === undefined
                  ? 'Не удалось найти начало ноты.'
                  : Math.abs(issue.offset) > issue.window
                    ? issue.offset > 0
                      ? 'Удар после доли.'
                      : 'Удар до доли.'
                    : 'Сначала сверьте высоту с образцом.')
              : 'Все найденные атаки укладываются в допуск. Попробуйте убрать подсказку.'}
          </p>
          {issue && again && (
            <button type="button" className="tk-link" onClick={() => again(issue.number)}>
              Повторить трудный переход ↑
            </button>
          )}
        </>
      )}
      <details>
        <summary>Разбор по ударам</summary>
        <p>
          Оценка ритма показывает долю ожидаемых атак в допуске. Минус означает ранний удар или низкую ноту,
          плюс — поздний удар или высокую ноту. Высоту проверяем по A4 = 440 Гц только у устойчивых одиночных
          звуков. Реверберация, шум, аккорды и легато могут исказить результат.
        </p>
        <div className="tk-table" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th>Круг</th>
                <th>№</th>
                <th>Сдвиг</th>
                <th>Высота</th>
              </tr>
            </thead>
            <tbody>
              {result.rows.slice(0, 360).map((r, i) => (
                <tr key={i}>
                  <td>{r.lap}</td>
                  <td>{r.number}</td>
                  <td data-off={r.offset === undefined || Math.abs(r.offset) > r.window}>
                    {r.offset === undefined ? 'Пропуск' : ms(r.offset) + ' мс'}
                  </td>
                  <td data-off={r.pitch !== undefined && Math.abs(r.pitch) > 35}>
                    {r.pitch !== undefined ? ms(r.pitch) + ' ц.' : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {result.rows.length > 360 && <p>Здесь первые 360 атак. В оценке учтены все.</p>}
      </details>
      {result.matched > 0 && (
        <div className="tk-actions">
          <button
            type="button"
            onClick={() => {
              const ok = reportTool({
                tool,
                bpm,
                score: result.score,
                exercise,
                detail:
                  'В ритме ' +
                  result.pulse +
                  ' из ' +
                  result.count +
                  ' · допуск до ' +
                  precision +
                  ' мс · медиана ' +
                  ms(result.latency) +
                  ' мс' +
                  (result.judged ? ' · высота ' + result.inTune + ' из ' + result.judged : ''),
              });
              note(ok ? 'Результат сохранён в кабинете.' : 'Не удалось сохранить в браузере.');
            }}
            disabled={notice.startsWith('Результат')}
          >
            Записать оценку в журнал
          </button>
          <span role="status">{notice}</span>
        </div>
      )}
    </div>
  );
}
function LocalAudio({
  take,
  disabled,
  beforePlay,
  onReady,
}: {
  take: Review;
  disabled: boolean;
  beforePlay: () => void;
  onReady?: (wave: Wave) => void;
}) {
  const ref = useRef<HTMLAudioElement>(null);
  const stats = useMemo(() => measured(take.wave), [take.wave]);
  useEffect(() => {
    const audio = ref.current!,
      url = URL.createObjectURL(pcmWav(take.wave));
    audio.src = url;
    return () => {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      URL.revokeObjectURL(url);
    };
  }, [take.wave]);
  useEffect(() => {
    const stop = () => {
      if (document.hidden) ref.current?.pause();
    };
    if (disabled) ref.current?.pause();
    document.addEventListener('visibilitychange', stop);
    return () => document.removeEventListener('visibilitychange', stop);
  }, [disabled]);
  return (
    <div className="tk-audio">
      <audio
        controls
        preload="metadata"
        ref={ref}
        aria-label="Послушать свой дубль"
        onPlay={() => {
          if (disabled) {
            ref.current?.pause();
            return;
          }
          beforePlay();
        }}
      />
      <small>
        {stats.seconds.toFixed(1).replace('.', ',')} с · {take.wave.rate} Гц · Пик{' '}
        {stats.top ? Math.round(20 * Math.log10(stats.top)) + ' дБFS' : 'тишина'}
      </small>
      {onReady && (
        <button type="button" className="tk-link" onClick={() => onReady(take.wave)}>
          Открыть в микшере ↗
        </button>
      )}
    </div>
  );
}
function TakeCompare({ a, b, disabled }: { a: Wave; b: Wave; disabled: boolean }) {
  const [playing, set] = useState(false),
    [side, select] = useState(0),
    [error, warn] = useState('');
  const audio = useRef<AudioContext | null>(null),
    pair = useRef<GainNode[]>([]);
  const stop = () => {
    if (audio.current) {
      void audio.current.close();
      audio.current = null;
    }
    pair.current = [];
    set(false);
  };
  useEffect(() => {
    if (disabled) stop();
    const hide = () => {
      if (document.hidden) stop();
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', hide);
    };
  }, [a, b, disabled]);
  async function play(i: number) {
    select(i);
    warn('');
    if (audio.current) {
      pair.current.forEach((gain, j) =>
        gain.gain.setTargetAtTime(i === j ? 1 : 0, audio.current!.currentTime, 0.008),
      );
      return;
    }
    document.querySelectorAll<HTMLAudioElement>('.tk-audio audio').forEach((el) => el.pause());
    try {
      const ctx = (audio.current = new AudioContext());
      await ctx.resume();
      if (audio.current !== ctx) return;
      const sources = [a, b].map((wave, j) => {
        const source = ctx.createBufferSource(),
          vol = ctx.createGain(),
          out = ctx.createGain();
        source.buffer = audioBuffer(ctx, wave);
        vol.gain.value = measured(wave).gain;
        out.gain.value = Number(i === j);
        source.connect(vol).connect(out).connect(ctx.destination);
        pair.current.push(out);
        return source;
      });
      const start = ctx.currentTime + 0.05,
        duration = Math.min(a.samples.length / a.rate, b.samples.length / b.rate);
      sources[0].onended = () => {
        if (audio.current === ctx) stop();
      };
      for (const node of sources) node.start(start, 0, duration);
      set(true);
    } catch {
      stop();
      warn('Браузер не запустил сравнение.');
    }
  }
  return (
    <div className="tk-compare">
      <p>
        Сравнить с общей точки старта. Громкость выровнена приблизительно. Переключайтесь, пока звучат обе
        записи.
      </p>
      <div className="tk-actions">
        {['А', 'Б'].map((s, i) => (
          <button
            type="button"
            key={s}
            aria-pressed={playing && i === side}
            disabled={disabled}
            onClick={() => void play(i)}
          >
            Слушать {s}
          </button>
        ))}
        {playing && (
          <button type="button" onClick={stop}>
            Остановить сравнение
          </button>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
    </div>
  );
}
export function Takes({
  pair,
  slot,
  setSlot,
  replace,
  locked,
  name,
  origin,
  targets,
  bpm,
  tool,
  again,
  onReady,
}: {
  pair: Pair;
  slot: number;
  setSlot: (i: number) => void;
  replace: (item: Review | undefined) => void;
  locked: boolean;
  name: string;
  origin: string;
  targets: Expected[];
  bpm: number;
  tool: ToolName;
  again?: (n: number) => void;
  onReady?: (wave: Wave) => void;
}) {
  const [saved, set] = useState<Take[]>([]),
    [failed, fail] = useState(''),
    [message, tell] = useState(''),
    [busy, hold] = useState(false);
  const [confirm, ask] = useState('');
  const take = pair[slot];
  const [single, play] = useState(0);
  const refresh = () =>
    listTakes()
      .then(set)
      .catch(() => fail('Браузер запретил хранить дубли. Текущую запись можно скачать в WAV.'));
  useEffect(() => {
    void refresh();
  }, []);
  useEffect(() => {
    ask('');
    tell('');
    play((n) => n + 1);
  }, [slot, take?.wave]);
  async function local(fn: () => Promise<void>) {
    if (busy || locked) return;
    hold(true);
    fail('');
    tell('');
    try {
      await fn();
    } catch (e) {
      fail(
        e instanceof Error && /^[А-ЯЁ]/.test(e.message)
          ? e.message
          : 'Невозможно сохранить или прочитать дубль. Проверьте свободное место и настройки браузера.',
      );
    } finally {
      hold(false);
    }
  }
  async function fileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;
    await local(async () => {
      const ctx = new AudioContext();
      try {
        const wave = await importWave(ctx, file);
        replace({ label: name + ' · ' + letter(slot), origin, wave, shift: 0 });
      } finally {
        await ctx.close();
      }
    });
  }
  return (
    <section className="tk-desk" id="takes">
      <div className="tk-heading">
        <h2>Мои дубли</h2>
        <div className="tk-actions">
          {[0, 1].map((i) => (
            <button
              type="button"
              key={i}
              disabled={locked || busy}
              onClick={() => setSlot(i)}
              aria-pressed={slot === i}
            >
              Дубль {letter(i)}
              {pair[i] ? ' •' : ''}
            </button>
          ))}
        </div>
      </div>
      <p>
        Новая запись или файл займёт выбранное место. Чтобы оставить дубль после закрытия страницы, сохраните
        его на устройстве или скачайте WAV.
      </p>
      <fieldset disabled={locked || busy}>
        <label className="tk-upload">
          Открыть аудиофайл в слоте {letter(slot)}
          <input type="file" accept="audio/*,.wav,.m4a,.mp3,.ogg,.webm" onChange={fileChange} />
        </label>
        {take && (
          <>
            <LocalAudio
              take={take}
              disabled={locked || busy}
              beforePlay={() => play((n) => n + 1)}
              onReady={onReady}
            />
            <label>
              Название дубля
              <input
                type="text"
                autoComplete="off"
                maxLength={100}
                value={take.label}
                onChange={(e) => replace({ ...take, label: e.target.value })}
              />
            </label>
            <div className="tk-actions">
              <button
                type="button"
                onClick={() =>
                  void local(async () => {
                    await saveTake(take.wave, take.label, take.origin, take.shift);
                    await refresh();
                    tell('Дубль сохранён в этом браузере.');
                  })
                }
              >
                Сохранить на устройстве
              </button>
              <button
                type="button"
                onClick={() => download(pcmWav(take.wave), 'take-' + (slot ? 'b' : 'a') + '.wav')}
              >
                Скачать WAV
              </button>
              <button type="button" onClick={() => replace(undefined)}>
                Освободить слот
              </button>
            </div>
          </>
        )}
        {pair[0] && pair[1] && <TakeCompare key={single} a={pair[0].wave} b={pair[1].wave} disabled={locked} />}
        {!!saved.length && (
          <details className="tk-library">
            <summary>На этом устройстве · {saved.length}</summary>
            <ul>
              {saved.map((s) => (
                <li key={s.id}>
                  <div>
                    <b>{s.label}</b>
                    <small>
                      {new Date(s.time).toLocaleString('ru-RU')} · {Math.round(s.frames / s.rate)} с
                    </small>
                  </div>
                  <div className="tk-actions">
                    <button
                      type="button"
                      onClick={() =>
                        void local(async () => {
                          const data = await loadTake(s.id);
                          replace({ wave: data, origin: data.origin, shift: data.shift, label: data.label });
                        })
                      }
                    >
                      В слот {letter(slot)}
                    </button>
                    {confirm === s.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            void local(async () => {
                              await eraseTake(s.id);
                              ask('');
                              await refresh();
                              tell('Дубль удалён с устройства. Открытые слоты доступны до закрытия.');
                            })
                          }
                        >
                          Удалить с устройства
                        </button>
                        <button type="button" onClick={() => ask('')}>
                          Отмена
                        </button>
                      </>
                    ) : (
                      <button type="button" onClick={() => ask(s.id)}>
                        Удалить
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </details>
        )}
        <span role="status">{busy ? 'Обработка записи…' : message}</span>
        {failed && <p role="alert">{failed}</p>}
        {take && targets.length > 0 && (
          <>
            <h3>Совпадение с планом</h3>
            {take.origin !== origin && (
              <p className="tk-warn">
                Настройки репетиции изменились. Сейчас дубль сравнивается с выбранной выше фразой и темпом.
              </p>
            )}
            <Analysis
              key={slot + '-' + origin}
              take={take}
              targets={targets}
              bpm={bpm}
              exercise={name}
              tool={tool}
              onShift={(shift) => replace({ ...take, shift })}
              again={again}
            />
          </>
        )}
      </fieldset>
      <small className="dm-caption">
        До 3 минут и 32 МБ. Файл обрабатывается локально. Очистка данных сайта удалит сохранённые дубли из этого
        браузера.
      </small>
    </section>
  );
}
