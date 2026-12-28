import { useEffect, useMemo, useState } from 'react';
import { formatNote, frequency } from '../music/guitar';
import {
  fundamental,
  harmonics,
  nearestPitch,
  nodes,
  requiredForce,
  shape,
  waveSpeed,
  type Experiment,
  type Harmonic,
} from '../music/string-physics';
import { fromGuide, isNylon, type Wire } from '../music/string-catalog';
import { fmt, Gauge, MassEditor, MaterialSelect, Slider, wireLabel } from './string-fields';
import { useStringAudio } from './string-audio';

export type Trial = Experiment & { wire: Wire };
export function trial(wire: Wire, mm: number, force: number): Trial {
  return {
    wire,
    mm,
    force,
    mass: wire.mass,
    sensor: 0.15,
    pluck: 0.2,
    observation: isNylon(wire.kind) ? 'optical' : 'magnetic',
  };
}
const original = fromGuide('NW', 36);
export const initial = trial(original, 647.7, requiredForce(647.7, original.mass, frequency(45)));
export const experiments = [
  {
    title: 'Октава',
    a: initial,
    b: { ...initial, mm: initial.mm / 2 },
    solo: 0,
    text: 'B вдвое короче A. Сравните частоты. Затем верните длину A и проверьте, какая нота получилась.',
  },
  {
    title: 'Щипок в центре',
    a: initial,
    b: { ...initial, pluck: 0.5 },
    solo: 2,
    text: 'Вторая гармоника исчезла из движения струны. Сместите щипок на 40% и проследите, как она вернётся.',
  },
  {
    title: 'Узел над датчиком',
    a: initial,
    b: { ...initial, sensor: 0.5 },
    solo: 2,
    text: 'Струна колеблется, но в середине у второй гармоники узел. Сдвиньте только датчик на 35%.',
  },
  {
    title: 'У подставки',
    a: initial,
    b: { ...initial, pluck: 0.05 },
    solo: 0,
    text: 'Послушайте A и B. У B та же нота, но больше верхних гармоник. Найдите на спектре те, которые появились.',
  },
];
const pitch = (x: Experiment) => fundamental(x.mm, x.mass, x.force);
const observation = (x: Experiment) => (x.observation === 'optical' ? 'оптика' : 'магнит');
const path = (ys: Float64Array) => {
  let d = '';
  for (let i = 0; i < ys.length; i++)
    d +=
      (i ? ' L' : 'M') + (20 + (i * 620) / (ys.length - 1)).toFixed(1) + ' ' + (108 - ys[i]! * 76).toFixed(2);
  return d;
};

function Scope({
  x,
  parts,
  solo,
  comparison,
}: {
  x: Trial;
  parts: Harmonic[];
  solo: number;
  comparison: Trial;
}) {
  const [running, toggle] = useState(false);
  const [phase, setPhase] = useState(0);
  const base = pitch(x);
  const current = solo ? parts[solo - 1] : undefined;
  const n = solo || 1;
  const internal = solo ? nodes(solo) : [];
  const speed = Math.max(pitch(comparison), base) * n;
  // Same time scale for A and B, rounded to an easy-to-read factor.
  const slower = 50 * Math.max(1, Math.ceil(speed / (0.65 * 50)));
  const points = useMemo(() => shape(parts, solo), [parts, solo]);
  const guide = useMemo(() => {
    if (!solo) return '';
    return path(Float64Array.from({ length: 241 }, (_, i) => Math.sin((Math.PI * solo * i) / 240)));
  }, [solo]);
  const d = path(points(phase / n));
  const pluck = 20 + 620 * x.pluck;
  const sensor = 20 + 620 * x.sensor;
  const silent = current?.displacement === 0;
  const t = phase / (base * n);
  useEffect(() => {
    if (!running || silent) return;
    let frame = 0;
    let last = performance.now();
    function paint(now: number) {
      const elapsed = now - last;
      if (elapsed >= 1000 / 40) {
        last = now;
        setPhase((prev) => (prev + ((elapsed / 1000) * base * n) / slower) % 1);
      }
      frame = requestAnimationFrame(paint);
    }
    const visibility = () => {
      if (document.hidden) toggle(false);
    };
    frame = requestAnimationFrame(paint);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [running, base, n, slower, silent]);
  useEffect(() => {
    setPhase(0);
    if (silent) toggle(false);
  }, [solo, silent]);
  return (
    <section className="sl-scope dark" aria-label="Форма колебания">
      <div className="sl-pitch">
        <div>
          <span className="label">B · {current ? 'Гармоника № ' + n : 'Основной тон'}</span>
          <strong>
            {fmt(base * n, 2)} <small>Гц</small>
          </strong>
        </div>
        <div>
          <span className="label">Ближайшая нота</span>
          <strong>
            <Pitch hz={base * n} />
          </strong>
        </div>
      </div>
      <div className="sl-ends">
        <span>Подставка</span>
        <span>{fmt(x.mm, 2)} мм</span>
        <span>Порожек</span>
      </div>
      <svg
        className="sl-scope-svg"
        viewBox="0 0 660 220"
        role="img"
        aria-label={
          `Струна. Щипок в ${fmt(x.pluck * x.mm)} мм от подставки, датчик в ${fmt(x.sensor * x.mm)} мм. ` +
          (current
            ? `Гармоника № ${n}. Внутренних узлов ${internal.length}. ${silent ? 'Колебание не возбуждено.' : ''}`
            : 'Сумма 48 гармоник.')
        }
      >
        <g stroke="#424442" strokeWidth="1" vectorEffect="non-scaling-stroke">
          {[0, 1, 2, 3, 4].map((v) => (
            <path d={`M20 ${32 + 38 * v}h620`} key={v} />
          ))}
          {Array.from({ length: 11 }, (_, i) => (
            <path d={`M${20 + 62 * i} 15v188`} key={i} />
          ))}
        </g>
        <path stroke="#a39f98" strokeDasharray="5 7" d="M20 108h620" strokeWidth="1.5" />
        {solo !== 0 && (
          <g fill="none" stroke="#aaa79c" strokeWidth="1.5" strokeDasharray="4 6">
            <path d={guide} />
            <path d={guide} transform="translate(0 216)scale(1 -1)" />
          </g>
        )}
        <g fill="var(--orange)" transform={`translate(${pluck})`}>
          <path d="M-9 3H9Q12 3 10 8L2 22Q0 25-2 22L-10 8Q-12 3-9 3" />
          <path
            d="M0 30V188"
            stroke="currentColor"
            strokeWidth="2"
            color="var(--orange)"
            strokeDasharray="3 5"
          />
        </g>
        <g transform={`translate(${sensor})`}>
          <path d="M0 32V185" stroke="var(--lime)" strokeDasharray="4 6" strokeWidth="2" />
          <rect x="-17" y="191" width="34" height="20" rx="5" fill="var(--lime)" />
          <circle cy="201" r="5" fill="var(--black)" />
        </g>
        <path
          className="sl-wave"
          d={d}
          stroke="var(--yellow)"
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
        {[0, 1].map((r) => (
          <g key={r} transform={`translate(${20 + 620 * r} 108)`}>
            <rect x="-6" y="-26" width="12" height="52" rx="4" fill="#e8e3d8" />
            <circle r="4" fill="#151515" />
          </g>
        ))}
        {internal.map((r) => (
          <circle key={r} cx={20 + 620 * r} cy="108" r="6.5" fill="#151515" stroke="white" strokeWidth="3" />
        ))}
      </svg>
      <div className="sl-legends">
        <span>Щипок · {fmt(x.pluck * x.mm)} мм</span>
        <span>Датчик · {fmt(x.sensor * x.mm)} мм</span>
        {!!internal.length && <span>Узлы · {internal.length}</span>}
      </div>
      <div className="dm-options sl-slow">
        <button type="button" disabled={silent} aria-pressed={running} onClick={() => toggle(!running)}>
          {running ? 'Пауза' : 'В движении'} · 1/{slower}
        </button>
        <button
          type="button"
          disabled={silent}
          onClick={() => {
            toggle(false);
            setPhase((phase + 0.125) % 1);
          }}
        >
          Шаг ⅛
        </button>
        <button
          type="button"
          onClick={() => {
            toggle(false);
            setPhase(0);
          }}
        >
          К началу
        </button>
        <span aria-live="off">{fmt(t * 1000, 3)} мс</span>
      </div>
      <p>
        {current
          ? silent
            ? 'Эта гармоника не возбуждена. Пунктиром показана её возможная форма.'
            : 'Показана одна гармоника с увеличенной амплитудой.' +
              (internal.length ? ' Белые кольца отмечают внутренние узлы.' : '')
          : 'Один период без затухания. Длина занимает всю шкалу, амплитуда увеличена.'}
      </p>
      {!!internal.length && <p>Узлы от подставки, мм — {internal.map((r) => fmt(r * x.mm)).join(' · ')}.</p>}
    </section>
  );
}

function Pitch({ hz }: { hz: number }) {
  const nearest = nearestPitch(hz);
  if (!nearest) return <>—</>;
  return (
    <>
      {formatNote(nearest.midi)}{' '}
      <small>
        {nearest.cents > 0 ? '+' : ''}
        {nearest.cents} ¢
      </small>
    </>
  );
}

function Spectrum({
  parts,
  solo,
  focus,
  listen,
  playing,
}: {
  parts: Harmonic[];
  solo: number;
  focus: (n: number) => void;
  listen: () => void;
  playing: boolean;
}) {
  const bars = parts.slice(0, 8);
  const selected = solo ? parts[solo - 1] : undefined;
  const max = Math.max(...parts.map((h) => Math.abs(h.signal)));
  const relative = (h: Harmonic) => Math.abs(h.signal) / max;
  return (
    <section className="sl-spectrum">
      <div className="dm-row">
        <h3>Спектр датчика</h3>
        <div className="dm-options">
          <button type="button" aria-pressed={!solo} onClick={() => focus(0)}>
            Все гармоники
          </button>
        </div>
      </div>
      <div className="sl-bars" role="group" aria-label="Показать отдельную гармонику">
        {bars.map((h) => (
          <button
            type="button"
            key={h.n}
            aria-pressed={h.n === solo}
            onClick={() => focus(h.n === solo ? 0 : h.n)}
          >
            <span className="sl-percent" aria-hidden="true">
              {h.signal ? (relative(h) < 0.01 ? '<1%' : Math.round(relative(h) * 100) + '%') : '—'}
            </span>
            <span className="sl-meter">
              <span style={{ height: relative(h) * 100 + '%' }} />
            </span>
            <b>
              <span className="sl-sr">Гармоника </span>
              {h.n}
              <span className="sl-sr">
                , {fmt(h.hz, 2)} Гц, {fmt(relative(h) * 100)}% амплитуды
              </span>
            </b>
          </button>
        ))}
      </div>
      {selected ? (
        <div className="sl-mode-detail">
          <strong>
            № {selected.n} · {fmt(selected.hz, 2)} Гц · {fmt(relative(selected) * 100)}%
          </strong>
          <p>
            {selected.displacement === 0
              ? 'Щипок пришёлся на узел. Эта гармоника не возникла.'
              : !selected.sampling
                ? 'Датчик стоит над узлом. Гармоника есть на струне, но на выходе её нет.'
                : !selected.inBand
                  ? 'Частота выше полосы цифровой модели. Она видна на схеме и исключена из звука.'
                  : selected.n === 1
                    ? 'Это основной тон. Он задаёт частоту повторения всей формы.'
                    : `Это обертон № ${selected.n - 1}. За один период основного тона число полных колебаний равно ${selected.n}.`}
          </p>
          <div className="dm-options">
            <button
              type="button"
              disabled={!selected.inBand || !selected.signal || selected.hz < 20}
              onClick={listen}
              aria-pressed={playing}
            >
              Слушать только № {selected.n}
            </button>
          </div>
        </div>
      ) : (
        <p className="dm-caption">
          Первые 8 из 48 гармоник. Высота столбца — амплитуда относительно самой сильной гармоники. Выберите
          номер, чтобы увидеть узлы и послушать её отдельно.
        </p>
      )}
    </section>
  );
}

function TrialReadout({ x, name }: { x: Trial; name: string }) {
  return (
    <p>
      <b>
        {name} · {fmt(pitch(x), 2)} Гц
      </b>{' '}
      {wireLabel(x.wire)} · {fmt(x.mm, 2)} мм · {fmt(x.force, 2)} Н · {fmt(x.mass, 4)} г/м
      {' · '}щипок {fmt(x.pluck * 100)}% · {observation(x)} {fmt(x.sensor * 100)}%
    </p>
  );
}

export type Pair = { a: Trial; b: Trial; solo: number; exercise?: number };
type WaveProps = { pair: Pair; update: (next: Pair) => void; example: (n: number) => void };

export function Wave({ pair, update, example }: WaveProps) {
  const { a, b, solo, exercise } = pair;
  const sound = useStringAudio(a, b, solo);
  const parts = useMemo(() => harmonics(b, sound.rate), [b, sound.rate]);
  const hz = pitch(b);
  const nylon = isNylon(b.wire.kind);
  const audible = (v: Trial) => pitch(v) >= 20 && pitch(v) <= 5000;
  function edit(part: Partial<Trial>) {
    update({ ...pair, b: { ...b, ...part } });
  }
  function replace(wire: Wire) {
    edit({ wire, mass: wire.mass, observation: isNylon(wire.kind) ? 'optical' : b.observation });
  }
  return (
    <>
      <div className="sl-examples">
        <h2>Быстрые опыты</h2>
        <div className="dm-options" role="group" aria-label="Выбрать опыт">
          {experiments.map((v, i) => (
            <button type="button" key={v.title} aria-pressed={exercise === i} onClick={() => example(i)}>
              {v.title}
            </button>
          ))}
        </div>
      </div>
      <p className="sl-instruction">
        {exercise !== undefined
          ? experiments[exercise]!.text
          : 'Меняйте настройки B и сравнивайте с образцом A. Все расстояния отсчитываем от подставки.'}
      </p>
      <div className="sl-work">
        <div className="sl-monitor">
          <Scope x={b} parts={parts} solo={solo} comparison={a} />
          <section className="sl-listen">
            <h3>Сравните на слух</h3>
            <div className="dm-options" role="group" aria-label="Проиграть образцы">
              <button
                type="button"
                disabled={!audible(a)}
                aria-pressed={sound.playing === 'a'}
                onClick={() => sound.play('a')}
              >
                Слушать A
              </button>
              <button
                type="button"
                disabled={!audible(b)}
                aria-pressed={sound.playing === 'b'}
                onClick={() => sound.play('b')}
              >
                Слушать B
              </button>
              <button
                type="button"
                className="sl-play"
                disabled={!audible(a) || !audible(b)}
                aria-pressed={sound.playing === 'pair'}
                onClick={() => sound.play('pair')}
              >
                A → B
              </button>
              <button type="button" disabled={!sound.playing} onClick={sound.stop}>
                Стоп
              </button>
            </div>
            <p role="status" className="sl-audio-state">
              {sound.error ||
                (!audible(a) || !audible(b)
                  ? 'Воспроизведение образца доступно при основном тоне от 20 до 5000 Гц.'
                  : sound.playing
                    ? {
                        a: 'Звучит A',
                        b: 'Звучит B',
                        pair: 'Сначала A, затем B',
                        solo: 'Звучит отдельная гармоника B',
                      }[sound.playing]
                    : 'Полный спектр, одинаковое затухание и среднеквадратичный уровень. Начните с малой громкости.')}
            </p>
            <div className="sl-readouts">
              <TrialReadout x={a} name="A" />
              <TrialReadout x={b} name="B" />
            </div>
            <div className="dm-options">
              <button type="button" onClick={() => update({ a: b, b, solo })}>
                Запомнить B как A
              </button>
              <button type="button" onClick={() => update({ a, b: a, solo })}>
                Вернуть A
              </button>
            </div>
          </section>
          <Spectrum
            parts={parts}
            solo={solo}
            focus={(n) => update({ ...pair, solo: n })}
            listen={() => sound.play('solo')}
            playing={sound.playing === 'solo'}
          />
        </div>
        <section className="sl-setup" aria-label="Параметры струны B">
          <div className="dm-row">
            <h3>Настройки B</h3>
            <button
              type="button"
              className="dm-under"
              onClick={() => update({ a: initial, b: initial, solo: 0 })}
            >
              Сбросить опыт
            </button>
          </div>
          <div className="sl-stat">
            <div>
              <small>Основной тон</small>
              <b>{fmt(hz, 2)} Гц</b>
            </div>
            <div>
              <small>Период</small>
              <b>{fmt(1000 / hz, 2)} мс</b>
            </div>
            <div>
              <small>Скорость волны</small>
              <b>{fmt(waveSpeed(b.mass, b.force))} м/с</b>
            </div>
          </div>
          <Slider
            label="Звучащая длина, мм"
            suffix="мм"
            min={200}
            max={900}
            step={0.1}
            value={b.mm}
            change={(mm) => edit({ mm })}
          />
          <Slider
            label="Натяжение, Н"
            suffix="Н"
            min={5}
            max={200}
            step={0.1}
            value={b.force}
            change={(force) => edit({ force })}
          />
          <div className="sl-pair sl-string-choice">
            <MaterialSelect wire={b.wire} change={replace} />
            <Gauge wire={b.wire} change={replace} />
          </div>
          <MassEditor wire={b.wire} change={replace} />
          <div className="sl-divider" />
          <Slider
            label="Место щипка, %"
            suffix="%"
            min={2}
            max={98}
            step={1}
            digits={1}
            value={b.pluck * 100}
            change={(p) => edit({ pluck: p / 100 })}
          />
          <Slider
            label="Положение датчика, %"
            suffix="%"
            min={2}
            max={98}
            step={1}
            digits={1}
            value={b.sensor * 100}
            change={(q) => edit({ sensor: q / 100 })}
          />
          <div className="dm-options" role="group" aria-label="Тип датчика">
            <button
              type="button"
              disabled={nylon}
              aria-pressed={b.observation === 'magnetic'}
              onClick={() => edit({ observation: 'magnetic' })}
            >
              Магнитный
            </button>
            <button
              type="button"
              aria-pressed={b.observation === 'optical'}
              onClick={() => edit({ observation: 'optical' })}
            >
              Оптический
            </button>
          </div>
          <p className="dm-caption">
            {nylon
              ? 'Для нейлона выбран оптический датчик. У этой струны нет ферромагнитного сердечника.'
              : b.observation === 'magnetic'
                ? 'Точечный магнитный датчик реагирует на скорость струны. Он сильнее выделяет верхние гармоники.'
                : 'Оптический датчик в этой модели считывает смещение струны. Сравните спектр с магнитным.'}
          </p>
        </section>
      </div>
    </>
  );
}
