import { useEffect, useState, useMemo, useRef } from 'react';
import { TakeCompare } from '../practice/TakeCompare';
import { eraseTake, listTakes, loadTake } from '../practice/vault';
import { importWave, pcmWav, download, measured, envelope, type Wave } from '../practice/recording';
import { dateWords, monthName, stamp } from './model';
import { today } from '../local';

type Item = { id: string; label: string; month: string; date: string; source: 'take' | 'studio' };
type Clip = { id?: string; date: string; label: string; wave: Wave; origin?: string; offset: number };
function WaveView({ wave }: { wave: Wave }) {
  const peaks = useMemo(() => envelope(wave, 205), [wave]);
  const stats = useMemo(() => measured(wave), [wave]);
  const dB = (x: number) => (x ? Math.round(20 * Math.log10(x)) + ' дБFS' : 'тишина');
  const path = Array.from(peaks, (h, i) => {
    const size = Math.max(0.5, (h * 32) / Math.max(stats.top, 0.001));
    return 'M' + (2 + i * 2) + ' ' + (34 - size) + 'v' + size * 2;
  }).join('');
  return (
    <div className="gp-wave">
      <svg
        viewBox="0 0 414 68"
        width="100%"
        height="68"
        preserveAspectRatio="none"
        aria-label={'Огибающая записи длительностью ' + stats.seconds.toFixed(2) + ' с'}
        role="img"
      >
        <path d={path} fill="none" stroke="currentColor" strokeWidth={1.4} />
      </svg>
      <p>
        {stats.seconds.toFixed(2).replace('.', ',')} с · пик {dB(stats.top)} · средний уровень {dB(stats.power)}
      </p>
    </div>
  );
}
function Source({
  letter,
  defaultMonth,
  items,
  onPick,
  cut,
  clip,
  deleted,
}: {
  letter: string;
  defaultMonth: string;
  items: Item[];
  onPick: (x?: Clip) => void;
  cut: number;
  clip?: Clip;
  deleted: (id: string) => void;
}) {
  const [filter, choose] = useState<string>();
  const [error, warn] = useState(''),
    [pending, wait] = useState(false);
  const [confirm, ask] = useState(false);
  const [layers, show] = useState<{ id: string; clips: Clip[] }>();
  const months = [...new Set(items.map((s) => s.month))];
  const month = filter !== undefined && (!filter || months.includes(filter)) ? filter : defaultMonth;
  const available = items.filter((x) => !month || x.month === month);
  const generation = useRef(0);
  useEffect(
    () => () => {
      generation.current++;
    },
    [],
  );
  async function open(item?: Item, file?: File) {
    warn('');
    ask(false);
    show(undefined);
    const g = ++generation.current;
    wait(true);
    try {
      if (file) {
        const wave = await importWave(new OfflineAudioContext(1, 1, 44100), file);
        if (g === generation.current)
          onPick({
            label: file.name,
            date: file.lastModified > 0 ? stamp(file.lastModified) : today(),
            wave,
            offset: 0,
          });
      } else if (item?.source === 'take') {
        const w = await loadTake(item.id);
        if (g === generation.current)
          onPick({
            id: item.id,
            date: item.date,
            label: item.label,
            wave: w,
            origin: w.origin,
            offset: Math.max(
              0,
              Math.min(
                Math.round(100 * w.shift) / 100,
                Math.max(0, Math.floor((w.frames / w.rate - 0.05) * 100) / 100),
              ),
            ),
          });
      } else if (item) {
        const { load } = await import('../studio/session');
        const session = await load(item.id);
        if (!session.layers.length)
          throw Error('В этой версии только сопровождение. Выберите проект со своей записью.');
        const clips = session.layers.map((l, i) => ({
          label: item.label + ' · ' + (l.label || 'Партия ' + (i + 1)),
          wave: l.wave,
          date: item.date,
          offset: 0,
        }));
        if (g === generation.current) {
          show({ id: item.id, clips });
          onPick(clips[0]);
        }
      }
    } catch (e) {
      if (g === generation.current) warn(e instanceof Error ? e.message : 'Не удалось открыть запись.');
    } finally {
      if (g === generation.current) wait(false);
    }
  }
  return (
    <section className="gp-slot">
      <h3>Дубль {letter}</h3>
      <fieldset disabled={pending} aria-label={'Источник ' + letter}>
        {!!items.length && (
          <>
            <label>
              Месяц записи {letter}
              <select value={month} onChange={(e) => choose(e.currentTarget.value)}>
                <option value="">Все месяцы</option>
                {months.map((m) => (
                  <option key={m} value={m}>
                    {monthName(m)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Открыть на устройстве · {letter}
              <select value="" onChange={(e) => void open(available.find((x) => x.id === e.target.value))}>
                <option value="">Выберите запись</option>
                {available.map((x) => (
                  <option key={x.id} value={x.id}>
                    {dateWords(x.date)} · {x.label}
                  </option>
                ))}
              </select>
            </label>
            {layers && layers.clips.length > 1 && (
              <label>
                Партия студии · {letter}
                <select
                  value={layers.clips.findIndex((x) => x.wave === clip?.wave)}
                  onChange={(e) => onPick(layers.clips[+e.currentTarget.value])}
                >
                  {layers.clips.map((l, i) => (
                    <option value={i} key={i}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </>
        )}
        <label className="gp-upload">
          Из аудиофайла · {letter}
          <input
            type="file"
            accept="audio/*,.wav,.mp3,.m4a,.ogg,.webm"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void open(undefined, file);
            }}
          />
        </label>
        {clip && (
          <>
            <p>
              <b>{clip.label}</b>
            </p>
            {clip.id || layers ? (
              <p>{dateWords(clip.date)} · сохранено в браузере</p>
            ) : (
              <label>
                Дата файла · {letter}
                <input
                  type="date"
                  value={clip.date}
                  onChange={(e) => onPick({ ...clip, date: e.target.value })}
                />
              </label>
            )}
            <WaveView wave={clip.wave} />
            <label>
              Начать с отметки, с · {letter}
              <input
                type="number"
                step="0.01"
                min={0}
                max={Math.max(0, clip.wave.samples.length / clip.wave.rate - 0.05)}
                value={cut}
                onChange={(e) => {
                  const v = Math.max(
                    0,
                    Math.min(
                      +e.target.value,
                      Math.max(0, Math.floor((clip.wave.samples.length / clip.wave.rate - 0.05) * 100) / 100),
                    ),
                  );
                  onPick({ ...clip, offset: v });
                }}
              />
            </label>
            <div className="dm-options">
              <button onClick={() => download(pcmWav(clip.wave), letter === 'А' ? 'take-A.wav' : 'take-B.wav')}>
                Скачать WAV
              </button>
              <button
                onClick={() => {
                  ask(false);
                  show(undefined);
                  onPick();
                }}
              >
                Убрать из пары
              </button>
              {clip.id && !confirm && <button onClick={() => ask(true)}>Удалить с устройства…</button>}
            </div>
            {clip.id && confirm && (
              <div className="gp-erase">
                <p>Удалить «{clip.label}» из сохранённых дублей этого браузера? Вернуть его будет нельзя.</p>
                <div className="dm-options">
                  <button onClick={() => ask(false)}>Отмена</button>
                  <button
                    onClick={async () => {
                      const id = clip.id!;
                      wait(true);
                      try {
                        await eraseTake(id);
                        deleted(id);
                        ask(false);
                      } catch {
                        warn('Не получилось удалить дубль.');
                      } finally {
                        wait(false);
                      }
                    }}
                  >
                    Удалить запись
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </fieldset>
      {pending && <p role="status">Открываем звук…</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
function cropped(c: Clip): Wave {
  return { rate: c.wave.rate, samples: c.wave.samples.subarray(Math.round(c.wave.rate * c.offset)) };
}
export function Duos({ active }: { active: boolean }) {
  const [items, list] = useState<Item[]>([]);
  const [warning, warn] = useState('');
  const [tick, refresh] = useState(0);
  const [pair, set] = useState<(Clip | undefined)[]>([undefined, undefined]);
  const [a, b] = pair;
  const trimmed = useMemo(() => (a && b ? [cropped(a), cropped(b)] : []), [a, b]);
  useEffect(() => {
    let active = true;
    const update = () => refresh((x) => x + 1);
    window.addEventListener('pageshow', update);
    void Promise.allSettled([listTakes(), import('../studio/session').then((m) => m.saves())]).then(
      ([takes, versions]) => {
        if (!active) return;
        const files: Item[] = [];
        if (takes.status === 'fulfilled')
          for (const row of takes.value) {
            if (!Number.isFinite(new Date(row.time).getTime())) continue;
            const date = stamp(row.time);
            files.push({ id: row.id, label: row.label, date, month: date.slice(0, 7), source: 'take' });
          }
        if (versions.status === 'fulfilled')
          for (const row of versions.value) {
            if (
              !row ||
              typeof row.title !== 'string' ||
              typeof row.id !== 'string' ||
              !Number.isFinite(new Date(row.time).getTime())
            )
              continue;
            const date = stamp(row.time);
            files.push({
              id: row.id,
              label: 'Студия · ' + row.title,
              date,
              month: date.slice(0, 7),
              source: 'studio',
            });
          }
        warn(
          takes.status === 'rejected' || versions.status === 'rejected'
            ? 'Часть хранилища недоступна. Можно открыть два файла вручную.'
            : '',
        );
        list(files.sort((x, y) => y.date.localeCompare(x.date)));
      },
    );
    return () => {
      active = false;
      window.removeEventListener('pageshow', update);
    };
  }, [tick]);
  const months = [...new Set(items.map((x) => x.month))];
  const different = a && b && a.date && b.date && a.date.slice(0, 7) !== b.date.slice(0, 7);
  return (
    <section className="gp-duos" id={active ? 'takes' : undefined}>
      <p className="dm-tag">Сравнение на слух</p>
      <h2>Два дубля рядом</h2>
      <p>
        Выберите запись из «Разбора игры», репетиции, игры с группой или свою партию из студии. Для сравнения по
        месяцам берите одну фразу при одном темпе.
      </p>
      <p className="gp-small">
        На устройстве · {items.length}.{' '}
        <button className="dm-under" onClick={() => refresh(tick + 1)}>
          Обновить список
        </button>
      </p>
      {warning && <p role="status">{warning}</p>}
      <div className="gp-duo">
        {['А', 'Б'].map((letter, i) => (
          <Source
            key={i}
            letter={letter}
            items={items}
            defaultMonth={months[i ? 0 : 1] ?? months[0] ?? ''}
            clip={pair[i]}
            cut={pair[i]?.offset ?? 0}
            onPick={(clip) => set((prev) => prev.map((x, j) => (i === j ? clip : x)))}
            deleted={(id) => {
              list((prev) => prev.filter((x) => x.id !== id));
              set((prev) => prev.map((x) => (x?.id === id ? undefined : x)));
            }}
          />
        ))}
      </div>
      {a && b && trimmed.length > 0 && (
        <div className="gp-player">
          <p>
            <b>
              {different
                ? monthName(a.date.slice(0, 7)) + ' → ' + monthName(b.date.slice(0, 7))
                : 'Сравнение А и Б'}
            </b>
          </p>
          {a.id && a.id === b.id ? (
            <p>В обоих местах одна запись. Поменяйте один из дублей.</p>
          ) : a.origin && b.origin && a.origin !== b.origin ? (
            <p>В этих дублях разные исходные настройки. Проверьте темп и точки начала.</p>
          ) : null}
          <TakeCompare
            a={trimmed[0]}
            b={trimmed[1]}
            disabled={!active || !trimmed[0].samples.length || !trimmed[1].samples.length}
          />
          <p className="gp-small">
            Воспроизведение закончится вместе с более коротким дублем. Сначала сравните начало ноты, затем
            послушайте паузы. Сдвиг старта не изменяет исходник.
          </p>
        </div>
      )}
      <p className="gp-small">
        Подойдут и два файла до 3 минут и 32 МБ каждый. По умолчанию показана дата изменения файла. Файлы
        открываются в памяти этой страницы. Записи остаются на вашем устройстве и не входят в перенос прогресса.
      </p>
    </section>
  );
}
