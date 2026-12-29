import { Steps } from '../access/Steps';
import { describeBar } from '../access/notation';
import { useState, useMemo, useRef, useEffect } from 'react';
import { Staff } from '../../academy/Figure';
import type { Player } from '../../academy/usePlayer';
import { useAudio } from '../drills/audio';
import { levels, meters, beatsIn, locate, makeReading, practiceAudio, type Meter } from './phrase';
import './reading.css';
const idle = { index: -2, mark: 0, event: -1 };
export function Reading({ chapter = 1, player }: { chapter?: number; player?: Player }) {
  const [seed, next] = useState(4821 + chapter * 340);
  const [level, choose] = useState(chapter < 6 ? 0 : chapter < 12 ? 1 : 2);
  const [meter, setMeter] = useState<Meter>(
    chapter === 10 ? '3/4' : chapter === 11 ? '6/8' : chapter === 17 ? '7/8' : '4/4',
  );
  const [tempo, speed] = useState(chapter === 17 ? 168 : chapter === 11 ? 60 : 64),
    [volume, adjust] = useState(50);
  const [open, reveal] = useState(false),
    [tested, evaluate] = useState(false);
  const [errors, record] = useState<number[]>([]);
  const row = useMemo(() => makeReading(seed, level, meter), [seed, level, meter]);
  const { play, stop, playing, fault } = useAudio(volume);
  const [where, show] = useState(idle),
    [solo, pick] = useState(-1);
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    if (player?.cursor.key) stop();
  }, [player?.cursor.key, stop]);
  useEffect(() => {
    if (!playing) show(idle);
  }, [playing]);
  useEffect(() => {
    if (location.hash === '#sight') root.current?.scrollIntoView({ block: 'start' });
  }, []);
  const current = where.index < 0 ? where.index : solo >= 0 ? solo : where.index;
  useEffect(() => {
    const section = root.current;
    if (!playing || !section) return;
    const timing = section.querySelector('.sight-timing');
    const measures = section.querySelectorAll<HTMLElement>('figure');
    const target = measures[current < 0 ? Math.max(0, solo) : current];
    if (!target || !timing) return;
    const box = target.getBoundingClientRect();
    const top = timing.getBoundingClientRect().top;
    const end = measures[measures.length - 1].getBoundingClientRect().bottom;
    if (current < 0 && (top < 80 || end > innerHeight - 12) && end - top < innerHeight - 112) {
      timing.scrollIntoView({ block: 'start' });
    } else if (box.top < 80 || box.bottom > innerHeight - 12) {
      target.scrollIntoView({ block: 'center' });
    }
  }, [playing, current, solo, open]);
  function playRow(notes: boolean, index = -1) {
    player?.stop();
    pick(index);
    const run = index < 0 ? row : [row[index]];
    show({ index: -1, mark: 1, event: -1 });
    void play({
      label: notes ? 'Проверка по записи' : 'Чтение под метроном',
      render: (rate) => practiceAudio(run, tempo, rate, notes),
      frame: (ms) => {
        const c = locate(run, tempo, ms);
        show((p) => (c.index === p.index && c.event === p.event && c.mark === p.mark ? p : c));
      },
      finish: () => {
        if (index < 0) evaluate(true);
      },
    });
  }
  function reset() {
    stop();
    show(idle);
    reveal(false);
    evaluate(false);
    record([]);
    pick(-1);
  }
  return (
    <section id="sight" ref={root} className="sight" aria-label="Чтение с листа">
      <div className="sight-title">
        <b>Пюпитр</b>
        <span>4 такта · № {seed}</span>
      </div>
      <h3>Сыграйте с первого взгляда</h3>
      <p>
        Найдите первую ноту и самый трудный переход. Сыграйте после такта отсчёта. Если сбились, продолжите со
        следующей сильной доли. Образец и аппликатура помогут проверить себя.
      </p>
      <div className="sight-controls">
        <label>
          Сложность
          <select
            value={level}
            onChange={(e) => {
              reset();
              choose(Number(e.target.value));
            }}
          >
            {levels.map((name, i) => (
              <option key={i} value={i}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Размер
          <select
            value={meter}
            onChange={(e) => {
              reset();
              if (e.target.value === '7/8') speed(Math.min(240, tempo * 2));
              if (meter === '7/8') speed(Math.max(40, Math.round(tempo / 2)));
              setMeter(e.target.value as Meter);
            }}
          >
            {meters.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
        <label>
          {meter === '6/8' ? 'Четверть с точкой' : meter === '7/8' ? 'Восьмая' : 'Четверть'} · {tempo}
          <input
            aria-label="Темп"
            type="range"
            min={40}
            max={meter === '7/8' ? 240 : 136}
            value={tempo}
            onChange={(e) => {
              stop();
              speed(+e.target.value);
            }}
          />
        </label>
        <label>
          Громкость · {volume}%
          <input
            aria-label="Громкость пюпитра"
            type="range"
            min={0}
            max={100}
            value={volume}
            onChange={(e) => adjust(+e.target.value)}
          />
        </label>
      </div>
      <div className="sight-buttons">
        {playing ? (
          <button className="run" onClick={stop}>
            Стоп
          </button>
        ) : (
          <button className="run" onClick={() => playRow(false)}>
            Играть под метроном
          </button>
        )}
        <button disabled={!!playing} onClick={() => playRow(true)}>
          Услышать образец
        </button>
        <button aria-pressed={open} onClick={() => reveal(!open)}>
          {open ? 'Скрыть табулатуру' : 'Сверить с табулатурой'}
        </button>
        <button
          onClick={() => {
            reset();
            next((seed + 1 + Math.floor(Math.random() * 80000)) % 1000000);
          }}
        >
          Новая строка ↻
        </button>
      </div>
      {meter === '7/8' && <p>Группы 2 + 2 + 3. Метроном считает восьмые с опорами на 1, 3 и 5.</p>}
      <div className="sight-timing">
        <b aria-live="polite">
          {!playing
            ? tested
              ? 'Строка пройдена'
              : 'Приготовьтесь'
            : current < 0
              ? 'Отсчёт'
              : 'Такт ' + (current + 1)}
        </b>
        <div aria-hidden="true">
          {Array.from({ length: beatsIn(row[0]) }, (_, k) => (
            <i key={k} className={where.mark === k + 1 ? 'lit' : ''}>
              {k + 1}
            </i>
          ))}
        </div>
      </div>
      {fault && <p role="alert">{fault}</p>}
      <div className="sight-page">
        {row.map((bar, j) => (
          <figure key={j} className={'press-plate' + (j === current ? ' active' : '')}>
            <figcaption>
              <span>{bar.name}</span>
              <button
                disabled={!!playing && j !== current}
                aria-label={
                  playing && j === current ? 'Остановить воспроизведение' : 'Послушать такт ' + (j + 1)
                }
                onClick={() => (playing ? stop() : playRow(true, j))}
              >
                {playing && j === current ? '■' : '▶'}
              </button>
            </figcaption>
            <Staff bar={bar} only={!open} active={current === j ? where.event : -1} hide={open ? '' : 'tab'} />
            <Steps
              description={describeBar(bar, open ? '' : 'tab', !open)}
              active={current === j ? where.event : -1}
            />
          </figure>
        ))}
      </div>
      {tested && (
        <div className="sight-feedback">
          <h4>Где пришлось остановиться?</h4>
          <div className="sight-buttons">
            {row.map((bar, j) => (
              <button
                key={j}
                aria-pressed={errors.includes(j)}
                onClick={() => record(errors.includes(j) ? errors.filter((i) => i !== j) : [...errors, j])}
              >
                {bar.name}
              </button>
            ))}
          </div>
          <p>
            {errors.length
              ? 'По очереди прослушайте отмеченные такты кнопкой ▶. Повторите в темпе ' +
                Math.max(40, tempo - 10) +
                ', затем сыграйте всю строку без паузы.'
              : 'Если пульс сохранился, проверьте выбор струн и попробуйте новую строку в том же темпе.'}
          </p>
        </div>
      )}
    </section>
  );
}
